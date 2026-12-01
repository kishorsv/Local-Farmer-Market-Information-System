import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

const RUNTIME_SECRET = process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const revokedTokens = new Set<string>();

export interface AuthPayload {
  sub: number;
  role: 'farmer' | 'consumer' | 'admin';
  email: string;
  jti: string;
  iat: number;
  exp: number;
}

export interface AuthedRequest extends Request {
  user?: AuthPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) {
    return false;
  }
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function safeStringCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signToken(
  payload: Omit<AuthPayload, 'jti' | 'iat' | 'exp'>,
  expiresInSeconds = 86400
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: AuthPayload = {
    ...payload,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: now,
    exp: now + expiresInSeconds,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = base64UrlEncode(crypto.createHmac('sha256', RUNTIME_SECRET).update(data).digest());
  return `${data}.${sig}`;
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const data = `${headerB64}.${payloadB64}`;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', RUNTIME_SECRET).update(data).digest()
    );
    if (!safeStringCompare(sigB64, expectedSig)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(payloadB64)) as AuthPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (revokedTokens.has(decoded.jti)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function revokeToken(token: string): void {
  const decoded = verifyToken(token);
  if (decoded?.jti) {
    revokedTokens.add(decoded.jti);
  }
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }

  const user = db
    .prepare('SELECT id, role, email, is_active FROM users WHERE id = ?')
    .get(payload.sub) as { id: number; role: string; email: string; is_active: number } | undefined;

  if (!user || user.is_active !== 1) {
    res.status(403).json({ error: 'Account is inactive or unavailable.' });
    return;
  }

  req.user = {
    ...payload,
    role: user.role as AuthPayload['role'],
    email: user.email,
  };
  next();
}

export function requireRole(...roles: Array<'farmer' | 'consumer' | 'admin'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

export function sanitizeUser(row: Record<string, unknown> | undefined) {
  if (!row) return null;
  const { password_hash: _removed, ...safe } = row;
  return safe;
}
