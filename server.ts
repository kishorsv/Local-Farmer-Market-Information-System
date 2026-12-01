import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import dotenv from 'dotenv';
import {
  db,
  initializeDatabase,
  getDbHealthStats,
  checkpointDatabase,
  createSafeDatabaseBackup,
} from './server/db.ts';
import {
  hashPassword,
  verifyPassword,
  safeStringCompare,
  signToken,
  verifyToken,
  verifyFirebaseIdToken,
  revokeToken,
  requireAuth,
  requireRole,
  sanitizeUser,
  type AuthedRequest,
} from './server/auth.ts';
import { registerDirectoryAndProcurementRoutes } from './server/routes/directoryAndProcurement.ts';
import {
  queryMarketIntelligence,
  normalizeWeightUnit,
  buildFarmerKnowledgeGraph,
} from './server/services/marketBrain.ts';
import { generateAndPersistForecast } from './server/services/forecastEngine.ts';
import { optimizeMandiSelection, buildProfitScenarios } from './server/services/mandiOptimizer.ts';
import {
  getWeatherIntelligence,
  syncAgmarknetMarketFeed,
  getProviderStatuses,
} from './server/services/providers.ts';
import {
  recordAuditLog,
  evaluateAlertsForUser,
} from './server/services/alertEngine.ts';
import {
  runKrishiCopilotChat,
  streamKrishiCopilotChat,
  analyzeCropImageAsync,
  getPaginatedConversations,
  runSearchGroundedQuery,
  runMapsGroundedQuery,
  transcribeFarmerAudio,
  generateOrEditAgriImage,
  generateAgriVideo,
  generateAgriMusic,
  attachLiveVoiceWebSocket,
} from './server/services/geminiService.ts';
import {
  publicApiCache,
  aiJobQueue,
  metricsCollector,
  createCompressionMiddleware,
  createTieredRateLimiter,
  logStructured,
} from './server/services/runtimeInfra.ts';

dotenv.config();
initializeDatabase();

const SERVER_STARTED_AT = new Date().toISOString();
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const FIREBASE_PROJECT_ID = (() => {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return parsed.projectId || 'savvy-yucca-r4dh4';
  } catch {
    return 'savvy-yucca-r4dh4';
  }
})();

const ALLOWED_CROP_IMAGES = new Set([
  '/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg',
  '/src/assets/images/crop_basmati_grains_1795954538550.jpg',
  '/src/assets/images/crop_fresh_greens_1795954538277.jpg',
  '/src/assets/images/crop_orchard_mangoes_1795954539327.jpg',
  '/src/assets/images/cinematic_onion_vegetable_crates_1796098816364.jpg',
]);

function isValidImagePath(imgPath: string): boolean {
  if (!imgPath || typeof imgPath !== 'string') return false;
  if (ALLOWED_CROP_IMAGES.has(imgPath)) return true;
  if (imgPath.startsWith('/uploads/')) {
    const fileName = path.basename(imgPath);
    const resolved = path.resolve(UPLOADS_DIR, fileName);
    return resolved.startsWith(UPLOADS_DIR + path.sep) && /^[a-zA-Z0-9._-]+$/.test(fileName);
  }
  return false;
}

function detectImageExtension(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  // WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

const app = express();
app.set('trust proxy', 1);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  const appUrl = process.env.APP_URL?.trim();
  const host = req.headers.host;
  const allowed =
    !origin ||
    (host && (origin === `https://${host}` || origin === `http://${host}`)) ||
    (appUrl && origin === appUrl) ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:');

  if (allowed && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(metricsCollector.middleware);
app.use(createCompressionMiddleware(1024));
app.use(express.json({ limit: '16mb' }));

const aiRateLimiter = createTieredRateLimiter({
  windowMs: 60_000,
  maxRequests: Number(process.env.AI_RATE_LIMIT_PER_MIN) || 30,
  keyPrefix: 'ai',
  message: 'AI rate limit reached for this minute. Please wait briefly before sending another AI request.',
});
const authRateLimiter = createTieredRateLimiter({
  windowMs: 60_000,
  maxRequests: 35,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts. Please wait one minute before retrying.',
});

function getOptionalUser(req: Request): { sub: number; role: string; email: string } | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  return payload ? { sub: payload.sub, role: payload.role, email: payload.email } : null;
}

function mapGeminiError(err: unknown): { status: number; message: string; requiresPaidKey: boolean } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('billing') ||
    lower.includes('quota') ||
    lower.includes('429') ||
    lower.includes('not found')
  ) {
    return {
      status: lower.includes('429') ? 429 : 403,
      message:
        'This advanced model requires a billing-enabled Gemini API key or available quota. You can switch to gemini-4-hydrogen (free tier) or configure a paid key in Settings > Secrets.',
      requiresPaidKey: true,
    };
  }
  return { status: 500, message: raw || 'AI service temporarily unavailable.', requiresPaidKey: false };
}

app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    next();
  },
  express.static(UPLOADS_DIR, { maxAge: '1d' })
);

// Public platform stats (cached 45s — strictly non-sensitive aggregate counts)
app.get('/api/stats', (_req: Request, res: Response) => {
  const cacheKey = 'stats:public';
  const hit = publicApiCache.get(cacheKey);
  if (hit) {
    res.setHeader('X-Cache', hit.isStale ? 'STALE' : 'HIT');
    res.setHeader('X-Data-Age-Seconds', String(hit.ageSeconds));
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json(hit.value);
    return;
  }

  const qStart = process.hrtime.bigint();
  const farmers = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'farmer' AND is_active = 1")
    .get() as { count: number };
  const activeCrops = db
    .prepare("SELECT COUNT(*) AS count FROM crops WHERE availability_status IN ('available', 'limited')")
    .get() as { count: number };
  const districts = db
    .prepare(
      "SELECT COUNT(DISTINCT district) AS count FROM crops WHERE availability_status IN ('available', 'limited')"
    )
    .get() as { count: number };
  const enquiries = db.prepare('SELECT COUNT(*) AS count FROM enquiries').get() as { count: number };
  const categories = db
    .prepare(
      `SELECT category, COUNT(*) AS count
       FROM crops
       WHERE availability_status IN ('available', 'limited')
       GROUP BY category
       ORDER BY count DESC`
    )
    .all();
  metricsCollector.recordDbQuery('GET /api/stats', Number(process.hrtime.bigint() - qStart) / 1_000_000);

  const payload = {
    totalFarmers: farmers.count,
    activeCrops: activeCrops.count,
    districtsServed: districts.count,
    totalEnquiries: enquiries.count,
    categories,
  };

  publicApiCache.set(cacheKey, payload, 45_000, 30_000);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Data-Age-Seconds', '0');
  res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  res.json(payload);
});

// Admin bootstrap status & one-time setup
app.get('/api/admin/bootstrap-status', (_req: Request, res: Response) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE role = 'admin' AND password_hash IS NOT NULL LIMIT 1")
    .get() as { id: number } | undefined;

  res.json({
    envConfigured,
    claimed: Boolean(existingAdmin),
    requiresBootstrap: !envConfigured && !existingAdmin,
  });
});

app.post('/api/admin/bootstrap', (req: Request, res: Response) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  if (envConfigured) {
    res.status(403).json({
      error: 'Administrator passcode is managed via server environment configuration.',
    });
    return;
  }

  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE role = 'admin' AND password_hash IS NOT NULL LIMIT 1")
    .get() as { id: number } | undefined;

  if (existingAdmin) {
    res.status(409).json({ error: 'Administrator account has already been claimed.' });
    return;
  }

  const { full_name, email, phone, password } = req.body as Record<string, string>;
  if (!full_name?.trim() || !email?.trim() || !password || password.length < 8) {
    res.status(400).json({
      error: 'Full name, valid email, and a password of at least 8 characters are required.',
    });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const duplicate = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(normalizedEmail);
  if (duplicate) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (full_name, email, phone, password_hash, role, district, state, is_active)
       VALUES (?, ?, ?, ?, 'admin', 'Platform HQ', 'National', 1)`
    )
    .run(full_name.trim(), normalizedEmail, (phone || '+91 00000 00000').trim(), passwordHash);

  const adminId = Number(result.lastInsertRowid);
  const adminRow = db.prepare('SELECT * FROM users WHERE id = ?').get(adminId) as Record<
    string,
    unknown
  >;
  const token = signToken({ sub: adminId, role: 'admin', email: normalizedEmail });

  res.status(201).json({
    message: 'Administrator account initialized.',
    token,
    user: sanitizeUser(adminRow),
  });
});

// Authentication Routes
app.post('/api/auth/register', (req: Request, res: Response) => {
  const {
    full_name,
    email,
    phone,
    password,
    role,
    farm_name,
    address,
    village,
    district,
    state,
    pincode,
  } = req.body as Record<string, string>;

  if (!full_name?.trim() || !email?.trim() || !phone?.trim() || !password) {
    res.status(400).json({ error: 'Full name, email, mobile number, and password are required.' });
    return;
  }

  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const cleanRole = role === 'farmer' ? 'farmer' : role === 'consumer' ? 'consumer' : null;
  if (!cleanRole) {
    res.status(400).json({ error: 'Account type must be either farmer or consumer.' });
    return;
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE lower(email) = ? OR phone = ?')
    .get(cleanEmail, phone.trim()) as { id: number } | undefined;

  if (existing) {
    res.status(409).json({ error: 'An account with this email or mobile number already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (
        full_name, email, phone, password_hash, role, farm_name,
        address, village, district, state, pincode, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      full_name.trim(),
      cleanEmail,
      phone.trim(),
      passwordHash,
      cleanRole,
      (farm_name || '').trim(),
      (address || '').trim(),
      (village || '').trim(),
      (district || '').trim(),
      (state || '').trim(),
      (pincode || '').trim()
    );

  const userId = Number(result.lastInsertRowid);
  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<
    string,
    unknown
  >;
  const token = signToken({ sub: userId, role: cleanRole, email: cleanEmail });

  res.status(201).json({
    message: 'Registration completed successfully.',
    token,
    user: sanitizeUser(created),
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { identifier, email, password, rememberMe, loginAsAdmin } = req.body as {
    identifier?: string;
    email?: string;
    password?: string;
    rememberMe?: boolean;
    loginAsAdmin?: boolean;
  };

  const loginId = (identifier || email || '').trim();
  if (!password) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }

  const envAdminPasscode = process.env.ADMIN_PASSCODE?.trim();
  const expiresIn = rememberMe ? 7 * 86400 : 86400;

  // Server-side ADMIN_PASSCODE override check when signing into Admin console
  if (loginAsAdmin && envAdminPasscode) {
    if (!safeStringCompare(password, envAdminPasscode)) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    const adminEmail = (loginId || 'admin@localfarmermarket.org').toLowerCase();
    let adminUser = db
      .prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1")
      .get() as Record<string, unknown> | undefined;

    if (!adminUser) {
      const insertRes = db
        .prepare(
          `INSERT INTO users (full_name, email, phone, password_hash, role, district, state, is_active)
           VALUES ('Platform Administrator', ?, '+91 00000 00000', NULL, 'admin', 'Platform HQ', 'National', 1)`
        )
        .run(adminEmail);
      adminUser = db
        .prepare('SELECT * FROM users WHERE id = ?')
        .get(Number(insertRes.lastInsertRowid)) as Record<string, unknown>;
    }

    const token = signToken(
      { sub: Number(adminUser.id), role: 'admin', email: String(adminUser.email) },
      expiresIn
    );
    res.json({
      message: 'Administrator signed in.',
      token,
      user: sanitizeUser(adminUser),
    });
    return;
  }

  if (!loginId) {
    res.status(400).json({ error: 'Email address or mobile number is required.' });
    return;
  }

  const user = db
    .prepare('SELECT * FROM users WHERE lower(email) = lower(?) OR phone = ?')
    .get(loginId, loginId) as Record<string, unknown> | undefined;

  if (!user) {
    res.status(401).json({ error: 'Invalid credentials. Please check your email/phone and password.' });
    return;
  }

  if (Number(user.is_active) !== 1) {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  if (user.role === 'admin' && envAdminPasscode) {
    if (!safeStringCompare(password, envAdminPasscode)) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
  } else if (!verifyPassword(password, (user.password_hash as string | null) ?? null)) {
    res.status(401).json({
      error:
        'Invalid credentials. If you are viewing a showcase profile, please create a new account on the Register page.',
    });
    return;
  }

  const token = signToken(
    {
      sub: Number(user.id),
      role: user.role as 'farmer' | 'consumer' | 'admin',
      email: String(user.email),
    },
    expiresIn
  );

  res.json({
    message: 'Signed in successfully.',
    token,
    user: sanitizeUser(user),
  });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    revokeToken(authHeader.slice(7).trim());
  }
  res.json({ message: 'Signed out successfully.' });
});

app.get('/api/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as Record<
    string,
    unknown
  >;
  res.json({ user: sanitizeUser(user) });
});

app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const { full_name, phone, farm_name, address, village, district, state, pincode } =
    req.body as Record<string, string>;

  if (!full_name?.trim() || !phone?.trim()) {
    res.status(400).json({ error: 'Full name and mobile number are required.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET full_name = ?, phone = ?, farm_name = ?, address = ?, village = ?, district = ?, state = ?, pincode = ?
     WHERE id = ?`
  ).run(
    full_name.trim(),
    phone.trim(),
    (farm_name || '').trim(),
    (address || '').trim(),
    (village || '').trim(),
    (district || '').trim(),
    (state || '').trim(),
    (pincode || '').trim(),
    req.user!.sub
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as Record<
    string,
    unknown
  >;
  res.json({ message: 'Profile updated successfully.', user: sanitizeUser(updated) });
});

// Secure Crop Image Upload
app.post(
  '/api/upload',
  requireAuth,
  requireRole('farmer', 'admin'),
  upload.single('image'),
  (req: AuthedRequest, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please select a JPEG, PNG, or WebP image (max 4 MB).' });
      return;
    }
    const ext = detectImageExtension(req.file.buffer);
    if (!ext) {
      res.status(400).json({ error: 'Unsupported image format. Upload JPEG, PNG, or WebP.' });
      return;
    }

    const fileName = `crop_${req.user!.sub}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
    const destPath = path.resolve(UPLOADS_DIR, fileName);
    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, req.file.buffer);
    res.status(201).json({ image_path: `/uploads/${fileName}` });
  }
);

// Crops Marketplace & Management (Public catalog cached 30s — invalidated on any crop write)
app.get('/api/crops', (req: Request, res: Response) => {
  const search = String(req.query.search || '').trim();
  const category = String(req.query.category || '').trim();
  const district = String(req.query.district || '').trim();
  const state = String(req.query.state || '').trim();
  const availability = String(req.query.availability || '').trim();
  const minPrice = req.query.min_price ? Number(req.query.min_price) : null;
  const maxPrice = req.query.max_price ? Number(req.query.max_price) : null;
  const sort = String(req.query.sort || 'latest');
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const offset = (page - 1) * limit;

  const cacheKey = `crops:list:${search.toLowerCase()}|${category}|${district}|${state}|${availability}|${minPrice ?? ''}|${maxPrice ?? ''}|${sort}|${page}|${limit}`;
  const cached = publicApiCache.get(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', cached.isStale ? 'STALE' : 'HIT');
    res.setHeader('X-Data-Age-Seconds', String(cached.ageSeconds));
    res.setHeader('Cache-Control', 'public, max-age=20, stale-while-revalidate=40');
    res.json(cached.value);
    return;
  }

  const qStart = process.hrtime.bigint();
  const conditions: string[] = ["c.availability_status != 'draft'", 'u.is_active = 1'];
  const params: Array<string | number> = [];

  if (search) {
    conditions.push(
      '(lower(c.crop_name) LIKE ? OR lower(c.description) LIKE ? OR lower(u.full_name) LIKE ? OR lower(c.district) LIKE ?)'
    );
    const term = `%${search.toLowerCase()}%`;
    params.push(term, term, term, term);
  }
  if (category && category !== 'All') {
    conditions.push('c.category = ?');
    params.push(category);
  }
  if (district && district !== 'All') {
    conditions.push('c.district = ?');
    params.push(district);
  }
  if (state && state !== 'All') {
    conditions.push('c.state = ?');
    params.push(state);
  }
  if (availability && availability !== 'all') {
    conditions.push('c.availability_status = ?');
    params.push(availability);
  } else {
    conditions.push("c.availability_status IN ('available', 'limited', 'unavailable')");
  }
  if (minPrice !== null && !Number.isNaN(minPrice)) {
    conditions.push('c.price >= ?');
    params.push(minPrice);
  }
  if (maxPrice !== null && !Number.isNaN(maxPrice)) {
    conditions.push('c.price <= ?');
    params.push(maxPrice);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  let orderClause = 'ORDER BY c.created_at DESC, c.id DESC';
  if (sort === 'price_asc') orderClause = 'ORDER BY c.price ASC, c.id DESC';
  else if (sort === 'price_desc') orderClause = 'ORDER BY c.price DESC, c.id DESC';

  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM crops c
       JOIN users u ON c.farmer_id = u.id
       ${whereClause}`
    )
    .get(...params) as { total: number };

  const items = db
    .prepare(
      `SELECT c.*, u.full_name AS farmer_name, u.farm_name, u.phone AS farmer_phone, u.email AS farmer_email
       FROM crops c
       JOIN users u ON c.farmer_id = u.id
       ${whereClause}
       ${orderClause}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const filterMeta = {
    categories: db
      .prepare("SELECT DISTINCT category FROM crops WHERE availability_status != 'draft' ORDER BY category")
      .all()
      .map((r) => (r as { category: string }).category),
    districts: db
      .prepare("SELECT DISTINCT district FROM crops WHERE availability_status != 'draft' ORDER BY district")
      .all()
      .map((r) => (r as { district: string }).district),
    states: db
      .prepare("SELECT DISTINCT state FROM crops WHERE availability_status != 'draft' ORDER BY state")
      .all()
      .map((r) => (r as { state: string }).state),
  };
  metricsCollector.recordDbQuery('GET /api/crops', Number(process.hrtime.bigint() - qStart) / 1_000_000);

  const payload = {
    crops: items,
    pagination: {
      total: countRow.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
    },
    filters: filterMeta,
  };

  publicApiCache.set(cacheKey, payload, 30_000, 30_000);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Data-Age-Seconds', '0');
  res.setHeader('Cache-Control', 'public, max-age=20, stale-while-revalidate=40');
  res.json(payload);
});

app.get('/api/crops/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid crop ID.' });
    return;
  }

  const crop = db
    .prepare(
      `SELECT c.*, u.full_name AS farmer_name, u.farm_name, u.phone AS farmer_phone,
              u.email AS farmer_email, u.address AS farmer_address, u.village AS farmer_village,
              u.district AS farmer_district, u.state AS farmer_state, u.pincode AS farmer_pincode,
              u.avatar_url AS farmer_avatar
       FROM crops c
       JOIN users u ON c.farmer_id = u.id
       WHERE c.id = ?`
    )
    .get(id);

  if (!crop) {
    res.status(404).json({ error: 'Crop listing not found.' });
    return;
  }

  res.json({ crop });
});

app.post('/api/crops', requireAuth, requireRole('farmer', 'admin'), (req: AuthedRequest, res: Response) => {
  const {
    crop_name,
    category,
    variety,
    grade,
    is_sowing_seed,
    seed_certification,
    delivery_mode,
    description,
    image_path,
    price,
    price_unit,
    quantity,
    quantity_unit,
    harvest_date,
    quality,
    village,
    district,
    state,
    availability_status,
  } = req.body as Record<string, unknown>;

  if (
    typeof crop_name !== 'string' ||
    !crop_name.trim() ||
    typeof category !== 'string' ||
    !category.trim() ||
    typeof description !== 'string' ||
    !description.trim() ||
    typeof harvest_date !== 'string' ||
    !harvest_date.trim() ||
    typeof village !== 'string' ||
    !village.trim() ||
    typeof district !== 'string' ||
    !district.trim() ||
    typeof state !== 'string' ||
    !state.trim()
  ) {
    res.status(400).json({ error: 'Please complete all required crop, harvest, and location fields.' });
    return;
  }

  const numericPrice = Number(price);
  const numericQty = Number(quantity);
  if (Number.isNaN(numericPrice) || numericPrice <= 0 || Number.isNaN(numericQty) || numericQty < 0) {
    res.status(400).json({ error: 'Price must be positive and quantity must be zero or greater.' });
    return;
  }

  const chosenImg =
    typeof image_path === 'string' && isValidImagePath(image_path)
      ? image_path
      : '/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg';

  const statusVal =
    availability_status === 'limited' ||
    availability_status === 'unavailable' ||
    availability_status === 'draft'
      ? availability_status
      : numericQty === 0
      ? 'unavailable'
      : 'available';

  const result = db
    .prepare(
      `INSERT INTO crops (
        farmer_id, crop_name, category, variety, grade, is_sowing_seed, seed_certification, delivery_mode,
        description, image_path, price, price_unit, quantity, quantity_unit, harvest_date,
        quality, village, district, state, availability_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.sub,
      crop_name.trim(),
      category.trim(),
      typeof variety === 'string' ? variety.trim().slice(0, 80) : '',
      typeof grade === 'string' && grade.trim() ? grade.trim().slice(0, 40) : 'Grade A',
      is_sowing_seed ? 1 : 0,
      typeof seed_certification === 'string' ? seed_certification.trim().slice(0, 80) : '',
      typeof delivery_mode === 'string' && delivery_mode.trim() ? delivery_mode.trim().slice(0, 40) : 'pickup_or_delivery',
      description.trim(),
      chosenImg,
      numericPrice,
      typeof price_unit === 'string' && price_unit.trim() ? price_unit.trim() : 'kg',
      numericQty,
      typeof quantity_unit === 'string' && quantity_unit.trim() ? quantity_unit.trim() : 'kg',
      harvest_date.trim(),
      typeof quality === 'string' && quality.trim() ? quality.trim() : 'Grade A',
      village.trim(),
      district.trim(),
      state.trim(),
      statusVal
    );

  const created = db.prepare('SELECT * FROM crops WHERE id = ?').get(Number(result.lastInsertRowid));
  publicApiCache.invalidatePrefix('crops:');
  publicApiCache.invalidatePrefix('stats:');
  res.status(201).json({ message: 'Crop listing saved successfully.', crop: created });
});

app.put('/api/crops/:id', requireAuth, requireRole('farmer', 'admin'), (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM crops WHERE id = ?').get(id) as
    | { id: number; farmer_id: number; availability_status: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Crop listing not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.farmer_id !== req.user!.sub) {
    res.status(403).json({ error: 'You can only update your own crop listings.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const curr = db.prepare('SELECT * FROM crops WHERE id = ?').get(id) as Record<string, unknown>;

  const crop_name = typeof body.crop_name === 'string' ? body.crop_name.trim() : String(curr.crop_name);
  const category = typeof body.category === 'string' ? body.category.trim() : String(curr.category);
  const description =
    typeof body.description === 'string' ? body.description.trim() : String(curr.description);
  const image_path =
    typeof body.image_path === 'string' && isValidImagePath(body.image_path)
      ? body.image_path
      : String(curr.image_path);
  const price = body.price !== undefined ? Number(body.price) : Number(curr.price);
  const price_unit =
    typeof body.price_unit === 'string' && body.price_unit.trim()
      ? body.price_unit.trim()
      : String(curr.price_unit);
  const quantity = body.quantity !== undefined ? Number(body.quantity) : Number(curr.quantity);
  const quantity_unit =
    typeof body.quantity_unit === 'string' && body.quantity_unit.trim()
      ? body.quantity_unit.trim()
      : String(curr.quantity_unit);
  const harvest_date =
    typeof body.harvest_date === 'string' && body.harvest_date.trim()
      ? body.harvest_date.trim()
      : String(curr.harvest_date);
  const quality =
    typeof body.quality === 'string' && body.quality.trim()
      ? body.quality.trim()
      : String(curr.quality);
  const village =
    typeof body.village === 'string' && body.village.trim()
      ? body.village.trim()
      : String(curr.village);
  const district =
    typeof body.district === 'string' && body.district.trim()
      ? body.district.trim()
      : String(curr.district);
  const state =
    typeof body.state === 'string' && body.state.trim() ? body.state.trim() : String(curr.state);

  const validStatuses = new Set(['available', 'limited', 'unavailable', 'draft']);
  const availability_status =
    typeof body.availability_status === 'string' && validStatuses.has(body.availability_status)
      ? body.availability_status
      : String(curr.availability_status);

  if (Number.isNaN(price) || price <= 0 || Number.isNaN(quantity) || quantity < 0) {
    res.status(400).json({ error: 'Invalid price or quantity value.' });
    return;
  }

  const variety = typeof body.variety === 'string' ? body.variety.trim().slice(0, 80) : String(curr.variety || '');
  const grade = typeof body.grade === 'string' && body.grade.trim() ? body.grade.trim().slice(0, 40) : String(curr.grade || 'Grade A');
  const is_sowing_seed = body.is_sowing_seed !== undefined ? (body.is_sowing_seed ? 1 : 0) : Number(curr.is_sowing_seed || 0);
  const seed_certification =
    typeof body.seed_certification === 'string' ? body.seed_certification.trim().slice(0, 80) : String(curr.seed_certification || '');
  const delivery_mode =
    typeof body.delivery_mode === 'string' && body.delivery_mode.trim()
      ? body.delivery_mode.trim().slice(0, 40)
      : String(curr.delivery_mode || 'pickup_or_delivery');

  db.prepare(
    `UPDATE crops
     SET crop_name = ?, category = ?, variety = ?, grade = ?, is_sowing_seed = ?, seed_certification = ?, delivery_mode = ?,
         description = ?, image_path = ?,
         price = ?, price_unit = ?, quantity = ?, quantity_unit = ?,
         harvest_date = ?, quality = ?, village = ?, district = ?, state = ?,
         availability_status = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    crop_name,
    category,
    variety,
    grade,
    is_sowing_seed,
    seed_certification,
    delivery_mode,
    description,
    image_path,
    price,
    price_unit,
    quantity,
    quantity_unit,
    harvest_date,
    quality,
    village,
    district,
    state,
    availability_status,
    id
  );

  const updated = db.prepare('SELECT * FROM crops WHERE id = ?').get(id);
  publicApiCache.invalidatePrefix('crops:');
  publicApiCache.invalidatePrefix('stats:');
  res.json({ message: 'Crop listing updated successfully.', crop: updated });
});

app.delete('/api/crops/:id', requireAuth, requireRole('farmer', 'admin'), (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, farmer_id FROM crops WHERE id = ?').get(id) as
    | { id: number; farmer_id: number }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Crop listing not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.farmer_id !== req.user!.sub) {
    res.status(403).json({ error: 'You can only delete your own crop listings.' });
    return;
  }

  db.prepare('DELETE FROM crops WHERE id = ?').run(id);
  publicApiCache.invalidatePrefix('crops:');
  publicApiCache.invalidatePrefix('stats:');
  res.json({ message: 'Crop listing deleted.' });
});

// Farmer Management
app.get('/api/farmers', (_req: Request, res: Response) => {
  const farmers = db
    .prepare(
      `SELECT u.id, u.full_name, u.farm_name, u.village, u.district, u.state, u.avatar_url, u.created_at,
              COUNT(c.id) AS crop_count
       FROM users u
       LEFT JOIN crops c ON c.farmer_id = u.id AND c.availability_status IN ('available', 'limited')
       WHERE u.role = 'farmer' AND u.is_active = 1
       GROUP BY u.id
       ORDER BY crop_count DESC, u.created_at DESC`
    )
    .all();
  res.json({ farmers });
});

// Must come BEFORE /api/farmers/:id
app.get(
  '/api/farmers/my-crops',
  requireAuth,
  requireRole('farmer', 'admin'),
  (req: AuthedRequest, res: Response) => {
    const crops = db
      .prepare('SELECT * FROM crops WHERE farmer_id = ? ORDER BY updated_at DESC, id DESC')
      .all(req.user!.sub);
    res.json({ crops });
  }
);

app.get('/api/farmers/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid farmer ID.' });
    return;
  }

  const farmer = db
    .prepare(
      `SELECT id, full_name, farm_name, email, phone, village, district, state, pincode, avatar_url, created_at
       FROM users WHERE id = ? AND role = 'farmer' AND is_active = 1`
    )
    .get(id);

  if (!farmer) {
    res.status(404).json({ error: 'Farmer profile not found.' });
    return;
  }

  const crops = db
    .prepare("SELECT * FROM crops WHERE farmer_id = ? AND availability_status != 'draft' ORDER BY created_at DESC")
    .all(id);

  res.json({ farmer, crops });
});

// Consumer Profile
app.get('/api/consumers/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as Record<
    string,
    unknown
  >;
  res.json({ user: sanitizeUser(user) });
});

app.put('/api/consumers/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const { full_name, phone, address, village, district, state, pincode } = req.body as Record<
    string,
    string
  >;

  if (!full_name?.trim() || !phone?.trim()) {
    res.status(400).json({ error: 'Full name and mobile number are required.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET full_name = ?, phone = ?, address = ?, village = ?, district = ?, state = ?, pincode = ?
     WHERE id = ?`
  ).run(
    full_name.trim(),
    phone.trim(),
    (address || '').trim(),
    (village || '').trim(),
    (district || '').trim(),
    (state || '').trim(),
    (pincode || '').trim(),
    req.user!.sub
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as Record<
    string,
    unknown
  >;
  res.json({ message: 'Consumer profile updated.', user: sanitizeUser(updated) });
});

// Enquiries
app.post('/api/enquiries', requireAuth, (req: AuthedRequest, res: Response) => {
  const { crop_id, requested_quantity, message } = req.body as {
    crop_id?: number;
    requested_quantity?: number;
    message?: string;
  };

  const cropId = Number(crop_id);
  const reqQty = Number(requested_quantity);

  if (!Number.isInteger(cropId) || cropId <= 0) {
    res.status(400).json({ error: 'Valid crop ID is required.' });
    return;
  }
  if (Number.isNaN(reqQty) || reqQty <= 0) {
    res.status(400).json({ error: 'Requested quantity must be greater than zero.' });
    return;
  }
  if (!message?.trim()) {
    res.status(400).json({ error: 'Please include a message for the farmer.' });
    return;
  }

  const crop = db
    .prepare('SELECT id, farmer_id, quantity_unit, availability_status FROM crops WHERE id = ?')
    .get(cropId) as
    | { id: number; farmer_id: number; quantity_unit: string; availability_status: string }
    | undefined;

  if (!crop) {
    res.status(404).json({ error: 'Crop listing not found.' });
    return;
  }
  if (crop.farmer_id === req.user!.sub) {
    res.status(400).json({ error: 'You cannot send an enquiry on your own crop listing.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO enquiries (consumer_id, farmer_id, crop_id, requested_quantity, quantity_unit, message, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(req.user!.sub, crop.farmer_id, crop.id, reqQty, crop.quantity_unit, message.trim());

  const created = db
    .prepare(
      `SELECT e.*, c.crop_name, c.price, c.price_unit, c.image_path,
              f.full_name AS farmer_name, f.phone AS farmer_phone, f.district AS farmer_district,
              cu.full_name AS consumer_name, cu.phone AS consumer_phone, cu.email AS consumer_email
       FROM enquiries e
       JOIN crops c ON e.crop_id = c.id
       JOIN users f ON e.farmer_id = f.id
       JOIN users cu ON e.consumer_id = cu.id
       WHERE e.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ message: 'Enquiry sent to farmer.', enquiry: created });
});

app.get('/api/enquiries', requireAuth, (req: AuthedRequest, res: Response) => {
  const baseSelect = `
    SELECT e.*, c.crop_name, c.price, c.price_unit, c.image_path, c.category,
           f.full_name AS farmer_name, f.farm_name, f.phone AS farmer_phone, f.email AS farmer_email,
           f.district AS farmer_district, f.state AS farmer_state,
           cu.full_name AS consumer_name, cu.phone AS consumer_phone, cu.email AS consumer_email,
           cu.district AS consumer_district
    FROM enquiries e
    JOIN crops c ON e.crop_id = c.id
    JOIN users f ON e.farmer_id = f.id
    JOIN users cu ON e.consumer_id = cu.id
  `;

  let enquiries;
  if (req.user!.role === 'admin') {
    enquiries = db.prepare(`${baseSelect} ORDER BY e.updated_at DESC, e.id DESC`).all();
  } else if (req.user!.role === 'farmer') {
    enquiries = db
      .prepare(`${baseSelect} WHERE e.farmer_id = ? ORDER BY e.updated_at DESC, e.id DESC`)
      .all(req.user!.sub);
  } else {
    enquiries = db
      .prepare(`${baseSelect} WHERE e.consumer_id = ? ORDER BY e.updated_at DESC, e.id DESC`)
      .all(req.user!.sub);
  }

  res.json({ enquiries });
});

app.get('/api/enquiries/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const enquiry = db
    .prepare(
      `SELECT e.*, c.crop_name, c.price, c.price_unit,
              f.full_name AS farmer_name, cu.full_name AS consumer_name
       FROM enquiries e
       JOIN crops c ON e.crop_id = c.id
       JOIN users f ON e.farmer_id = f.id
       JOIN users cu ON e.consumer_id = cu.id
       WHERE e.id = ?`
    )
    .get(id) as { id: number; farmer_id: number; consumer_id: number } | undefined;

  if (!enquiry) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  if (
    req.user!.role !== 'admin' &&
    enquiry.farmer_id !== req.user!.sub &&
    enquiry.consumer_id !== req.user!.sub
  ) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  res.json({ enquiry });
});

app.put('/api/enquiries/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id) as
    | { id: number; farmer_id: number; consumer_id: number; status: string; farmer_reply: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.farmer_id !== req.user!.sub) {
    res.status(403).json({ error: 'Only the receiving farmer or an administrator can update this enquiry.' });
    return;
  }

  const { status, farmer_reply } = req.body as { status?: string; farmer_reply?: string };
  const validStatuses = new Set(['pending', 'responded', 'resolved', 'declined']);
  const nextStatus = status && validStatuses.has(status) ? status : existing.status;
  const nextReply = typeof farmer_reply === 'string' ? farmer_reply.trim() : existing.farmer_reply;

  db.prepare(
    `UPDATE enquiries
     SET status = ?, farmer_reply = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, nextReply, id);

  const updated = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id);
  res.json({ message: 'Enquiry updated.', enquiry: updated });
});

// Consumer Search Analytics Tracking
app.post('/api/analytics/search', (req: Request, res: Response) => {
  const { category, search_term, district } = req.body as {
    category?: string;
    search_term?: string;
    district?: string;
  };

  const cleanTerm = typeof search_term === 'string' ? search_term.trim().slice(0, 100) : '';
  const cleanDistrict = typeof district === 'string' && district !== 'All' ? district.trim().slice(0, 80) : '';
  let resolvedCategory =
    typeof category === 'string' && category.trim() && category !== 'All'
      ? category.trim().slice(0, 60)
      : '';

  if (!resolvedCategory && cleanTerm) {
    const matched = db
      .prepare(
        `SELECT category FROM crops
         WHERE availability_status != 'draft'
           AND (lower(crop_name) LIKE ? OR lower(description) LIKE ? OR lower(category) LIKE ?)
         LIMIT 1`
      )
      .get(
        `%${cleanTerm.toLowerCase()}%`,
        `%${cleanTerm.toLowerCase()}%`,
        `%${cleanTerm.toLowerCase()}%`
      ) as { category: string } | undefined;
    resolvedCategory = matched?.category || 'General Search';
  }

  if (!resolvedCategory) {
    res.status(204).end();
    return;
  }

  db.prepare('INSERT INTO search_logs (category, search_term, district) VALUES (?, ?, ?)').run(
    resolvedCategory,
    cleanTerm.toLowerCase(),
    cleanDistrict
  );

  res.status(201).json({ recorded: true, category: resolvedCategory });
});

app.get(
  '/api/analytics/demand',
  requireAuth,
  requireRole('farmer', 'admin'),
  (_req: AuthedRequest, res: Response) => {
    const searchCategoryDemand = db
      .prepare(
        `SELECT category,
                COUNT(*) AS search_count,
                COUNT(DISTINCT NULLIF(search_term, '')) AS unique_terms
         FROM search_logs
         GROUP BY category
         ORDER BY search_count DESC, category ASC`
      )
      .all();

    const categorySupply = db
      .prepare(
        `SELECT category, COUNT(*) AS count, ROUND(AVG(price), 2) AS avg_price
         FROM crops
         WHERE availability_status IN ('available', 'limited')
         GROUP BY category
         ORDER BY count DESC`
      )
      .all();

    const topSearchTerms = db
      .prepare(
        `SELECT search_term, category, COUNT(*) AS count
         FROM search_logs
         WHERE search_term != ''
         GROUP BY search_term, category
         ORDER BY count DESC, search_term ASC
         LIMIT 6`
      )
      .all();

    res.json({ searchCategoryDemand, categorySupply, topSearchTerms });
  }
);

// Admin Routes
app.get('/api/admin/dashboard', requireAuth, requireRole('admin'), (_req: AuthedRequest, res: Response) => {
  const totalUsers = (db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }).count;
  const totalFarmers = (
    db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'farmer'").get() as { count: number }
  ).count;
  const totalConsumers = (
    db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'consumer'").get() as { count: number }
  ).count;
  const totalCrops = (db.prepare('SELECT COUNT(*) AS count FROM crops').get() as { count: number }).count;
  const activeCrops = (
    db
      .prepare("SELECT COUNT(*) AS count FROM crops WHERE availability_status IN ('available', 'limited')")
      .get() as { count: number }
  ).count;
  const totalEnquiries = (db.prepare('SELECT COUNT(*) AS count FROM enquiries').get() as { count: number })
    .count;
  const totalContacts = (
    db.prepare('SELECT COUNT(*) AS count FROM contact_messages').get() as { count: number }
  ).count;

  const categoryBreakdown = db
    .prepare(
      `SELECT category, COUNT(*) AS count, ROUND(AVG(price), 2) AS avg_price
       FROM crops
       GROUP BY category
       ORDER BY count DESC`
    )
    .all();

  const searchCategoryDemand = db
    .prepare(
      `SELECT category,
              COUNT(*) AS search_count,
              COUNT(DISTINCT NULLIF(search_term, '')) AS unique_terms
       FROM search_logs
       GROUP BY category
       ORDER BY search_count DESC, category ASC`
    )
    .all();

  const topSearchTerms = db
    .prepare(
      `SELECT search_term, category, COUNT(*) AS count
       FROM search_logs
       WHERE search_term != ''
       GROUP BY search_term, category
       ORDER BY count DESC, search_term ASC
       LIMIT 6`
    )
    .all();

  const enquiryStats = db
    .prepare('SELECT status, COUNT(*) AS count FROM enquiries GROUP BY status')
    .all();

  res.json({
    metrics: {
      totalUsers,
      totalFarmers,
      totalConsumers,
      totalCrops,
      activeCrops,
      totalEnquiries,
      totalContacts,
    },
    categoryBreakdown,
    searchCategoryDemand,
    topSearchTerms,
    enquiryStats,
  });
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), (_req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT id, full_name, email, phone, role, farm_name, village, district, state, pincode, is_active, created_at
       FROM users ORDER BY created_at DESC, id DESC`
    )
    .all();
  res.json({ users: rows });
});

app.patch(
  '/api/admin/users/:id/status',
  requireAuth,
  requireRole('admin'),
  (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (id === req.user!.sub) {
      res.status(400).json({ error: 'You cannot deactivate your own administrator account.' });
      return;
    }
    const user = db.prepare('SELECT id, role, is_active FROM users WHERE id = ?').get(id) as
      | { id: number; role: string; is_active: number }
      | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const nextActive = user.is_active === 1 ? 0 : 1;
    db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(nextActive, id);
    publicApiCache.invalidatePrefix('crops:');
    publicApiCache.invalidatePrefix('stats:');
    res.json({ message: 'User status updated.', is_active: nextActive });
  }
);

app.get('/api/admin/crops', requireAuth, requireRole('admin'), (_req: AuthedRequest, res: Response) => {
  const crops = db
    .prepare(
      `SELECT c.*, u.full_name AS farmer_name, u.farm_name, u.email AS farmer_email
       FROM crops c
       JOIN users u ON c.farmer_id = u.id
       ORDER BY c.created_at DESC, c.id DESC`
    )
    .all();
  res.json({ crops });
});

app.delete(
  '/api/admin/crops/:id',
  requireAuth,
  requireRole('admin'),
  (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM crops WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Crop listing not found.' });
      return;
    }
    db.prepare('DELETE FROM crops WHERE id = ?').run(id);
    publicApiCache.invalidatePrefix('crops:');
    publicApiCache.invalidatePrefix('stats:');
    res.json({ message: 'Crop listing removed by administrator.' });
  }
);

app.get('/api/admin/enquiries', requireAuth, requireRole('admin'), (_req: AuthedRequest, res: Response) => {
  const enquiries = db
    .prepare(
      `SELECT e.*, c.crop_name, f.full_name AS farmer_name, cu.full_name AS consumer_name, cu.email AS consumer_email
       FROM enquiries e
       JOIN crops c ON e.crop_id = c.id
       JOIN users f ON e.farmer_id = f.id
       JOIN users cu ON e.consumer_id = cu.id
       ORDER BY e.created_at DESC, e.id DESC`
    )
    .all();
  res.json({ enquiries });
});

app.get('/api/admin/contacts', requireAuth, requireRole('admin'), (_req: AuthedRequest, res: Response) => {
  const contacts = db
    .prepare('SELECT * FROM contact_messages ORDER BY created_at DESC, id DESC')
    .all();
  res.json({ contacts });
});

// Public Contact Form
app.post('/api/contact', (req: Request, res: Response) => {
  const { name, email, subject, message } = req.body as Record<string, string>;
  if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'All contact fields are required.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO contact_messages (name, email, subject, message)
       VALUES (?, ?, ?, ?)`
    )
    .run(name.trim(), email.trim().toLowerCase(), subject.trim(), message.trim());

  res.status(201).json({
    message: 'Your message has been received. Our agricultural support team will follow up shortly.',
    id: Number(result.lastInsertRowid),
  });
});

// =========================================================================
// KRISHI SENSE AI — HEALTH, INTELLIGENCE FABRIC, FORECASTING, OPTIMIZER & AI
// =========================================================================

app.get('/api/health', (_req: Request, res: Response) => {
  const mem = process.memoryUsage();
  res.json({
    status: metricsCollector.isDraining() ? 'draining' : 'ok',
    service: 'KRISHI SENSE AI',
    startedAt: SERVER_STARTED_AT,
    uptimeSeconds: Math.round(process.uptime()),
    activeRequests: metricsCollector.getActiveRequests(),
    memoryRssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/ready', (_req: Request, res: Response) => {
  if (metricsCollector.isDraining()) {
    res.status(503).json({
      ready: false,
      reason: 'Server is draining connections for graceful shutdown',
      timestamp: new Date().toISOString(),
    });
    return;
  }
  try {
    const dbStats = getDbHealthStats();
    const dbCheck = db.prepare('SELECT COUNT(*) AS count FROM mandis').get() as { count: number };
    res.json({
      ready: dbStats.connected,
      database: dbStats.connected ? 'connected' : 'error',
      dbPingMs: dbStats.pingMs,
      journalMode: dbStats.journalMode,
      mandisLoaded: dbCheck.count,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      agmarknetLiveConfigured: Boolean(process.env.DATA_GOV_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      ready: false,
      error: err instanceof Error ? err.message : 'Database readiness check failed',
    });
  }
});

// Real-Time Infrastructure, Performance & Resilience Monitoring (Admin Only)
app.get(
  '/api/admin/monitoring',
  requireAuth,
  requireRole('admin'),
  (_req: AuthedRequest, res: Response) => {
    const runtime = metricsCollector.getSnapshot();
    const database = getDbHealthStats();
    res.json({
      service: 'KRISHI SENSE AI',
      environment: IS_PROD ? 'production' : 'development',
      runtime,
      database,
      readiness: {
        healthy: !runtime.draining && database.connected,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        agmarknetLiveConfigured: Boolean(process.env.DATA_GOV_API_KEY?.trim()),
        mapsKeyConfigured: Boolean(
          process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || process.env.GOOGLE_MAPS_SERVER_API_KEY?.trim()
        ),
      },
      generatedAt: new Date().toISOString(),
    });
  }
);

app.post(
  '/api/admin/backup',
  requireAuth,
  requireRole('admin'),
  (req: AuthedRequest, res: Response) => {
    try {
      const backup = createSafeDatabaseBackup();
      recordAuditLog(
        req.user!.sub,
        'database_backup',
        'sqlite',
        `Created backup ${backup.backupFile} (${backup.sizeMb} MB)`,
        req.ip || ''
      );
      res.status(201).json({
        message: 'Safe SQLite backup created successfully.',
        ...backup,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Backup failed.',
      });
    }
  }
);

// Sync Firebase Google Sign-In user seamlessly into local SQLite session (verified via Firebase ID token signature)
app.post('/api/auth/firebase-sync', authRateLimiter, async (req: Request, res: Response) => {
  const { id_token, role } = req.body as {
    id_token?: string;
    role?: string;
  };

  if (!id_token || typeof id_token !== 'string' || !id_token.trim()) {
    res.status(401).json({ error: 'Verified Firebase ID token is required for Google sign-in.' });
    return;
  }

  const verified = await verifyFirebaseIdToken(id_token.trim(), FIREBASE_PROJECT_ID);
  if (!verified || !verified.email) {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
    return;
  }

  const cleanEmail = verified.email;
  let userRow = db
    .prepare('SELECT * FROM users WHERE lower(email) = ?')
    .get(cleanEmail) as Record<string, unknown> | undefined;

  if (!userRow) {
    const assignedRole =
      cleanEmail === 'kishukishorsv123@gmail.com' && verified.emailVerified
        ? 'admin'
        : role === 'consumer'
        ? 'consumer'
        : 'farmer';
    const ins = db
      .prepare(
        `INSERT INTO users (
          full_name, email, phone, password_hash, role, farm_name,
          village, district, state, avatar_url, is_active
        ) VALUES (?, ?, '+91 90000 00000', NULL, ?, '', 'Mysuru', 'Mysuru', 'Karnataka', ?, 1)`
      )
      .run(verified.name.trim(), cleanEmail, assignedRole, verified.picture || '');
    userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(ins.lastInsertRowid)) as Record<
      string,
      unknown
    >;
  }

  if (Number(userRow.is_active) !== 1) {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  const userId = Number(userRow.id);
  db.prepare(
    `INSERT INTO farmer_profiles (user_id, firebase_uid, primary_district, primary_state)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET firebase_uid = excluded.firebase_uid, updated_at = datetime('now')`
  ).run(
    userId,
    verified.uid,
    String(userRow.district || 'Mysuru'),
    String(userRow.state || 'Karnataka')
  );

  const token = signToken(
    {
      sub: userId,
      role: userRow.role as 'farmer' | 'consumer' | 'admin',
      email: cleanEmail,
    },
    7 * 86400
  );

  recordAuditLog(userId, 'firebase_google_signin', 'auth', `Synced verified Google profile ${cleanEmail}`, req.ip || '');

  res.json({
    message: 'Signed in with Google.',
    token,
    user: sanitizeUser(userRow),
  });
});

// Data Intelligence Fabric Providers & Sync
app.get('/api/intelligence/providers', (_req: Request, res: Response) => {
  res.json({
    providers: getProviderStatuses(),
    recentSyncs: db
      .prepare('SELECT * FROM sync_logs ORDER BY id DESC LIMIT 15')
      .all(),
  });
});

app.post(
  '/api/intelligence/sync',
  requireAuth,
  requireRole('admin', 'farmer'),
  async (req: AuthedRequest, res: Response) => {
    const marketResult = await syncAgmarknetMarketFeed();
    const weatherResult = await getWeatherIntelligence('Mysuru', 'Tomato');
    publicApiCache.invalidatePrefix('intel:');
    recordAuditLog(
      req.user!.sub,
      'trigger_data_sync',
      'intelligence_providers',
      `Market: ${marketResult.mode}, Weather live: ${weatherResult.trustMetadata.isVerifiedLive}`,
      req.ip || ''
    );
    res.json({
      market: marketResult,
      weather: {
        district: weatherResult.district,
        isVerifiedLive: weatherResult.trustMetadata.isVerifiedLive,
        source: weatherResult.trustMetadata.source,
      },
      providers: getProviderStatuses(),
    });
  }
);

// Pillar A: Krishi Market Brain (Public market telemetry cached 60s + 60s stale grace)
app.get('/api/intelligence/markets', (req: Request, res: Response) => {
  const commodity = String(req.query.commodity || 'Tomato').trim();
  const state = String(req.query.state || 'All').trim();
  const district = String(req.query.district || 'All').trim();
  const mandi = String(req.query.mandi || 'All').trim();
  const days = Number(req.query.days) || 45;
  const unit = normalizeWeightUnit(String(req.query.unit || 'quintal'));
  const minPrice = req.query.min_price ? Number(req.query.min_price) : null;
  const maxPrice = req.query.max_price ? Number(req.query.max_price) : null;

  const cacheKey = `intel:markets:${commodity.toLowerCase()}|${state}|${district}|${mandi}|${days}|${unit}|${minPrice ?? ''}|${maxPrice ?? ''}`;
  const hit = publicApiCache.get(cacheKey);
  if (hit) {
    res.setHeader('X-Cache', hit.isStale ? 'STALE' : 'HIT');
    res.setHeader('X-Data-Age-Seconds', String(hit.ageSeconds));
    res.setHeader('Cache-Control', 'public, max-age=45, stale-while-revalidate=90');
    res.json(hit.value);
    return;
  }

  const qStart = process.hrtime.bigint();
  const data = queryMarketIntelligence({
    commodity,
    state,
    district,
    mandi,
    days,
    unit,
    minPrice: minPrice !== null && !Number.isNaN(minPrice) ? minPrice : null,
    maxPrice: maxPrice !== null && !Number.isNaN(maxPrice) ? maxPrice : null,
  });
  metricsCollector.recordDbQuery('GET /api/intelligence/markets', Number(process.hrtime.bigint() - qStart) / 1_000_000);

  publicApiCache.set(cacheKey, data, 60_000, 60_000);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Data-Age-Seconds', '0');
  res.setHeader('Cache-Control', 'public, max-age=45, stale-while-revalidate=90');
  res.json(data);
});

app.get('/api/intelligence/mandis', (_req: Request, res: Response) => {
  const cacheKey = 'intel:mandis:all';
  const hit = publicApiCache.get(cacheKey);
  if (hit) {
    res.setHeader('X-Cache', hit.isStale ? 'STALE' : 'HIT');
    res.setHeader('X-Data-Age-Seconds', String(hit.ageSeconds));
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    res.json(hit.value);
    return;
  }

  const qStart = process.hrtime.bigint();
  const mandis = db
    .prepare(
      `SELECT m.*,
              (SELECT COUNT(DISTINCT commodity_id) FROM market_prices mp WHERE mp.mandi_id = m.id) AS commodities_tracked,
              (SELECT MAX(observation_date) FROM market_prices mp WHERE mp.mandi_id = m.id) AS latest_observation_date
       FROM mandis m
       ORDER BY CASE WHEN m.district = 'Mysuru' THEN 0 ELSE 1 END, m.district ASC, m.name ASC`
    )
    .all();
  metricsCollector.recordDbQuery('GET /api/intelligence/mandis', Number(process.hrtime.bigint() - qStart) / 1_000_000);

  const payload = { mandis };
  publicApiCache.set(cacheKey, payload, 180_000, 120_000);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Data-Age-Seconds', '0');
  res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
  res.json(payload);
});

// Pillar B: Predictive AI Engine (Public forecast cached 120s)
app.get('/api/intelligence/forecast', (req: Request, res: Response) => {
  const commodity = String(req.query.commodity || 'Tomato').trim();
  const mandi = String(req.query.mandi || 'Mysuru Bandipalya APMC').trim();
  const horizon = Number(req.query.horizon) || 7;

  const cacheKey = `intel:forecast:${commodity.toLowerCase()}|${mandi.toLowerCase()}|${horizon}`;
  const hit = publicApiCache.get(cacheKey);
  if (hit) {
    res.setHeader('X-Cache', hit.isStale ? 'STALE' : 'HIT');
    res.setHeader('X-Data-Age-Seconds', String(hit.ageSeconds));
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.json(hit.value);
    return;
  }

  const qStart = process.hrtime.bigint();
  const result = generateAndPersistForecast(commodity, mandi, horizon);
  metricsCollector.recordDbQuery('GET /api/intelligence/forecast', Number(process.hrtime.bigint() - qStart) / 1_000_000);

  publicApiCache.set(cacheKey, result, 120_000, 120_000);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Data-Age-Seconds', '0');
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  res.json(result);
});

// Pillar C: Smart Mandi Optimizer & 3-Scenario Profit Calculator (Cached computation; avoids DB write lock on anonymous spikes)
app.post('/api/intelligence/optimize-mandi', (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const normalizedInput = {
      commodity: String(body.commodity || 'Tomato'),
      originDistrict: String(body.originDistrict || 'Mysuru'),
      originLat: body.originLat !== undefined ? Number(body.originLat) : undefined,
      originLng: body.originLng !== undefined ? Number(body.originLng) : undefined,
      quantity: Number(body.quantity) || 10,
      quantityUnit: normalizeWeightUnit(String(body.quantityUnit || 'quintal')),
      grade: typeof body.grade === 'string' ? body.grade : 'FAQ',
      transportRatePerKmPerQuintal:
        body.transportRatePerKmPerQuintal !== undefined
          ? Number(body.transportRatePerKmPerQuintal)
          : 2.8,
      packagingPerQuintal:
        body.packagingPerQuintal !== undefined ? Number(body.packagingPerQuintal) : 45,
      loadingOverride:
        body.loadingOverride !== undefined && body.loadingOverride !== null
          ? Number(body.loadingOverride)
          : null,
      unloadingOverride:
        body.unloadingOverride !== undefined && body.unloadingOverride !== null
          ? Number(body.unloadingOverride)
          : null,
      commissionOverridePct:
        body.commissionOverridePct !== undefined && body.commissionOverridePct !== null
          ? Number(body.commissionOverridePct)
          : null,
      otherCostTotal: body.otherCostTotal !== undefined ? Number(body.otherCostTotal) : 150,
    };

    const cacheKey = `intel:opt:${JSON.stringify(normalizedInput)}`;
    const hit = publicApiCache.get(cacheKey);
    if (hit) {
      res.setHeader('X-Cache', hit.isStale ? 'STALE' : 'HIT');
      res.setHeader('X-Data-Age-Seconds', String(hit.ageSeconds));
      res.json(hit.value);
      return;
    }

    const qStart = process.hrtime.bigint();
    const result = optimizeMandiSelection(normalizedInput);
    metricsCollector.recordDbQuery('POST /api/intelligence/optimize-mandi', Number(process.hrtime.bigint() - qStart) / 1_000_000);

    // Only persist recommendations for authenticated users to prevent anonymous write amplification under load spikes
    const user = getOptionalUser(req);
    if (user && result.bestOption) {
      db.prepare(
        `INSERT INTO recommendations (
          user_id, commodity_name, origin_district, recommended_mandi,
          estimated_net_return, confidence_note, reasoning
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        user.sub,
        result.commodity,
        result.originDistrict,
        result.bestOption.mandiName,
        result.bestOption.breakdown.netReturn,
        result.bestOption.freshnessLabel,
        result.bestOption.explanation
      );
    }

    publicApiCache.set(cacheKey, result, 60_000, 60_000);
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('X-Data-Age-Seconds', '0');
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Invalid optimizer parameters.',
    });
  }
});

app.post('/api/intelligence/profit-scenarios', (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const result = buildProfitScenarios({
      commodity: String(body.commodity || 'Tomato'),
      originDistrict: String(body.originDistrict || 'Mysuru'),
      quantity: Number(body.quantity) || 10,
      quantityUnit: normalizeWeightUnit(String(body.quantityUnit || 'quintal')),
      grade: typeof body.grade === 'string' ? body.grade : 'FAQ',
      transportRatePerKmPerQuintal:
        body.transportRatePerKmPerQuintal !== undefined
          ? Number(body.transportRatePerKmPerQuintal)
          : 2.8,
      packagingPerQuintal:
        body.packagingPerQuintal !== undefined ? Number(body.packagingPerQuintal) : 45,
      otherCostTotal: body.otherCostTotal !== undefined ? Number(body.otherCostTotal) : 150,
      waitDays: body.waitDays !== undefined ? Number(body.waitDays) : 7,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Invalid profit scenario parameters.',
    });
  }
});

// Pillar D: Climate & Agricultural Risk Intelligence (Public weather cached 180s in memory + 30m SQLite)
app.get('/api/intelligence/weather', async (req: Request, res: Response) => {
  const district = String(req.query.district || 'Mysuru').trim();
  const commodity = String(req.query.commodity || 'Tomato').trim();
  const lat = req.query.lat ? Number(req.query.lat) : undefined;
  const lng = req.query.lng ? Number(req.query.lng) : undefined;

  const cacheKey = `intel:weather:${district.toLowerCase()}|${commodity.toLowerCase()}|${lat ?? ''}|${lng ?? ''}`;
  const hit = publicApiCache.get(cacheKey);
  if (hit) {
    res.setHeader('X-Cache', hit.isStale ? 'STALE' : 'HIT');
    res.setHeader('X-Data-Age-Seconds', String(hit.ageSeconds));
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=180');
    res.json(hit.value);
    return;
  }

  const weather = await getWeatherIntelligence(district, commodity, lat, lng);
  publicApiCache.set(cacheKey, weather, 180_000, 120_000);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Data-Age-Seconds', '0');
  res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=180');
  res.json(weather);
});

// Farmer Knowledge Graph
app.get('/api/intelligence/knowledge-graph', (req: Request, res: Response) => {
  const user = getOptionalUser(req);
  let district = String(req.query.district || 'Mysuru').trim();
  let crops: string[] = [];

  if (user) {
    const userRow = db.prepare('SELECT district FROM users WHERE id = ?').get(user.sub) as
      | { district: string }
      | undefined;
    if (userRow?.district) district = userRow.district;
    const myCrops = db
      .prepare("SELECT crop_name FROM crops WHERE farmer_id = ? AND availability_status != 'draft' LIMIT 4")
      .all(user.sub) as Array<{ crop_name: string }>;
    crops = myCrops.map((c) => c.crop_name);
  }

  if (crops.length === 0) {
    const queryCrops = String(req.query.crops || 'Tomato,Onion,Ragi')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    crops = queryCrops;
  }

  res.json(buildFarmerKnowledgeGraph(district, crops));
});

// Alert & Opportunity Radar
app.get('/api/notifications', (req: Request, res: Response) => {
  const user = getOptionalUser(req);
  const district = String(req.query.district || 'Mysuru').trim();
  const notifications = evaluateAlertsForUser(user?.sub ?? null, district);
  const rules = user
    ? db.prepare('SELECT * FROM alert_rules WHERE user_id = ? ORDER BY id DESC').all(user.sub)
    : [];
  res.json({ notifications, rules });
});

app.post('/api/notifications/rules', requireAuth, (req: AuthedRequest, res: Response) => {
  const { commodity_name, district, target_price_per_quintal, direction } = req.body as {
    commodity_name?: string;
    district?: string;
    target_price_per_quintal?: number;
    direction?: string;
  };
  const target = Number(target_price_per_quintal);
  if (!commodity_name?.trim() || Number.isNaN(target) || target <= 0) {
    res.status(400).json({ error: 'Valid commodity name and positive target price (₹/quintal) are required.' });
    return;
  }
  const dir = direction === 'below' ? 'below' : 'above';
  const ins = db
    .prepare(
      `INSERT INTO alert_rules (user_id, commodity_name, district, target_price_per_quintal, direction, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`
    )
    .run(req.user!.sub, commodity_name.trim(), (district || 'Mysuru').trim(), target, dir);

  const notifications = evaluateAlertsForUser(req.user!.sub, (district || 'Mysuru').trim());
  const rule = db.prepare('SELECT * FROM alert_rules WHERE id = ?').get(Number(ins.lastInsertRowid));
  res.status(201).json({ message: 'Price alert rule created.', rule, notifications });
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND (user_id = ? OR user_id IS NULL)').run(
    id,
    req.user!.sub
  );
  res.json({ updated: true });
});

// Enhanced Admin Intelligence & Governance Metrics
app.get(
  '/api/admin/intelligence',
  requireAuth,
  requireRole('admin'),
  (_req: AuthedRequest, res: Response) => {
    const providers = getProviderStatuses();
    const syncLogs = db.prepare('SELECT * FROM sync_logs ORDER BY id DESC LIMIT 20').all();
    const forecastEvaluations = db
      .prepare(
        `SELECT fe.*, fm.model_name, fm.version, fm.horizon_days, fm.train_samples, fm.val_samples, fm.test_samples,
                c.name AS commodity_name, m.name AS mandi_name
         FROM forecast_evaluations fe
         JOIN forecast_models fm ON fe.model_id = fm.id
         JOIN commodities c ON fm.commodity_id = c.id
         JOIN mandis m ON fm.mandi_id = m.id
         ORDER BY fe.id DESC
         LIMIT 20`
      )
      .all();
    const auditLogs = db
      .prepare(
        `SELECT a.*, u.email AS actor_email
         FROM audit_logs a
         LEFT JOIN users u ON a.actor_user_id = u.id
         ORDER BY a.id DESC
         LIMIT 25`
      )
      .all();

    const totals = {
      marketPriceRecords: (db.prepare('SELECT COUNT(*) AS c FROM market_prices').get() as { c: number }).c,
      mandisTracked: (db.prepare('SELECT COUNT(*) AS c FROM mandis').get() as { c: number }).c,
      commoditiesTracked: (db.prepare('SELECT COUNT(*) AS c FROM commodities').get() as { c: number }).c,
      recommendationsGenerated: (
        db.prepare('SELECT COUNT(*) AS c FROM recommendations').get() as { c: number }
      ).c,
      aiTurnsLogged: (db.prepare('SELECT COUNT(*) AS c FROM conversations').get() as { c: number }).c,
      activeAlerts: (
        db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0').get() as { c: number }
      ).c,
    };

    res.json({
      totals,
      providers,
      syncLogs,
      forecastEvaluations,
      auditLogs,
      readiness: {
        geminiApiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        agmarknetKeyConfigured: Boolean(process.env.DATA_GOV_API_KEY?.trim()),
        serverStartedAt: SERVER_STARTED_AT,
      },
    });
  }
);

// Pillar E: KRISHI AI Copilot & Multimodal Studio (Strictly Server-Side Gemini SDK)
app.post('/api/ai/chat', aiRateLimiter, async (req: Request, res: Response) => {
  try {
    const { messages, language, model, district, sessionKey } = req.body as {
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      language?: string;
      model?: string;
      district?: string;
      sessionKey?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const user = getOptionalUser(req);
    const result = await runKrishiCopilotChat({
      messages,
      language,
      model,
      district,
      userId: user?.sub ?? null,
    });

    const lastUserMsg = messages[messages.length - 1]?.content || '';
    const key = (sessionKey || `sess_${Date.now()}`).slice(0, 64);
    db.prepare(
      `INSERT INTO conversations (user_id, session_key, language, model_used, role, content, provenance_json)
       VALUES (?, ?, ?, ?, 'user', ?, '[]')`
    ).run(user?.sub ?? null, key, result.language, result.modelUsed, lastUserMsg.slice(0, 4000));
    db.prepare(
      `INSERT INTO conversations (user_id, session_key, language, model_used, role, content, provenance_json)
       VALUES (?, ?, ?, ?, 'assistant', ?, ?)`
    ).run(
      user?.sub ?? null,
      key,
      result.language,
      result.modelUsed,
      result.reply.slice(0, 8000),
      JSON.stringify(result.provenance)
    );

    res.json(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, requiresPaidKey: mapped.requiresPaidKey });
  }
});

app.post('/api/ai/search', aiRateLimiter, async (req: Request, res: Response) => {
  try {
    const { query, language } = req.body as { query?: string; language?: string };
    if (!query?.trim()) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }
    const result = await runSearchGroundedQuery(query.trim(), language || 'en');
    res.json(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, requiresPaidKey: mapped.requiresPaidKey });
  }
});

app.post('/api/ai/maps-grounding', aiRateLimiter, async (req: Request, res: Response) => {
  try {
    const { query, latitude, longitude, language } = req.body as {
      query?: string;
      latitude?: number;
      longitude?: number;
      language?: string;
    };
    if (!query?.trim()) {
      res.status(400).json({ error: 'Location query is required.' });
      return;
    }
    const result = await runMapsGroundedQuery(
      query.trim(),
      typeof latitude === 'number' ? latitude : 12.2958,
      typeof longitude === 'number' ? longitude : 76.6394,
      language || 'en'
    );
    res.json(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, requiresPaidKey: mapped.requiresPaidKey });
  }
});

app.post('/api/ai/transcribe', aiRateLimiter, async (req: Request, res: Response) => {
  try {
    const { audioBase64, mimeType, language } = req.body as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
    };
    if (!audioBase64?.trim()) {
      res.status(400).json({ error: 'Audio payload is required.' });
      return;
    }
    const result = await transcribeFarmerAudio(audioBase64, mimeType || 'audio/webm', language || 'en');
    res.json(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, requiresPaidKey: mapped.requiresPaidKey });
  }
});

app.post('/api/ai/image', aiRateLimiter, async (req: Request, res: Response) => {
  try {
    const { prompt, aspectRatio, referenceImageBase64, referenceMimeType } = req.body as {
      prompt?: string;
      aspectRatio?: string;
      referenceImageBase64?: string;
      referenceMimeType?: string;
    };
    if (!prompt?.trim()) {
      res.status(400).json({ error: 'Image prompt is required.' });
      return;
    }
    const result = await generateOrEditAgriImage({
      prompt: prompt.trim(),
      aspectRatio,
      referenceImageBase64,
      referenceMimeType,
    });
    res.json(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, requiresPaidKey: mapped.requiresPaidKey });
  }
});

app.post('/api/ai/video', aiRateLimiter, async (req: Request, res: Response) => {
  try {
    const { prompt, aspectRatio, imageBase64, imageMimeType } = req.body as {
      prompt?: string;
      aspectRatio?: '16:9' | '9:16';
      imageBase64?: string;
      imageMimeType?: string;
    };
    if (!prompt?.trim()) {
      res.status(400).json({ error: 'Video prompt is required.' });
      return;
    }
    const result = await generateAgriVideo({
      prompt: prompt.trim(),
      aspectRatio,
      imageBase64,
      imageMimeType,
    });
    res.json(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, requiresPaidKey: mapped.requiresPaidKey });
  }
});

// Streaming SSE KRISHI AI Copilot with AbortController cancellation
app.post('/api/ai/chat/stream', aiRateLimiter, async (req: Request, res: Response) => {
  const { messages, language, model, district, sessionKey } = req.body as {
    messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
    language?: string;
    model?: string;
    district?: string;
    sessionKey?: string;
  };

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'At least one message is required.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const abortController = new AbortController();
  const sendEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  req.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  metricsCollector.incrementStreaming(1);
  const user = getOptionalUser(req);

  try {
    const result = await streamKrishiCopilotChat(
      {
        messages,
        language,
        model,
        district,
        userId: user?.sub ?? null,
        signal: abortController.signal,
      },
      {
        onStatus: (status) => sendEvent({ type: 'status', status }),
        onChunk: (text) => sendEvent({ type: 'chunk', text }),
      }
    );

    if (!abortController.signal.aborted) {
      const lastUserMsg = messages[messages.length - 1]?.content || '';
      const key = (sessionKey || `sess_${Date.now()}`).slice(0, 64);
      db.prepare(
        `INSERT INTO conversations (user_id, session_key, language, model_used, role, content, provenance_json)
         VALUES (?, ?, ?, ?, 'user', ?, '[]')`
      ).run(user?.sub ?? null, key, result.language, result.modelUsed, lastUserMsg.slice(0, 4000));
      db.prepare(
        `INSERT INTO conversations (user_id, session_key, language, model_used, role, content, provenance_json)
         VALUES (?, ?, ?, ?, 'assistant', ?, ?)`
      ).run(
        user?.sub ?? null,
        key,
        result.language,
        result.modelUsed,
        result.reply.slice(0, 8000),
        JSON.stringify(result.provenance)
      );

      sendEvent({
        type: 'done',
        modelUsed: result.modelUsed,
        language: result.language,
        toolsCalled: result.toolsCalled,
        provenance: result.provenance,
      });
    }
  } catch (err) {
    if (!abortController.signal.aborted) {
      const mapped = mapGeminiError(err);
      sendEvent({
        type: 'error',
        error: mapped.message,
        status: mapped.status,
        requiresPaidKey: mapped.requiresPaidKey,
      });
    }
  } finally {
    metricsCollector.incrementStreaming(-1);
    if (!res.writableEnded) {
      res.end();
    }
  }
});

// Paginated KRISHI AI Conversation History
app.get('/api/ai/conversations', (req: Request, res: Response) => {
  const user = getOptionalUser(req);
  const sessionKey = typeof req.query.sessionKey === 'string' ? req.query.sessionKey : undefined;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;

  const data = getPaginatedConversations({
    userId: user?.sub ?? null,
    sessionKey,
    page,
    limit,
  });
  res.json(data);
});

// Async Background AI Job Queue (Non-blocking Image Analysis & Visual Generation)
app.post('/api/ai/jobs', aiRateLimiter, (req: Request, res: Response) => {
  const user = getOptionalUser(req);
  const body = req.body as {
    type?: 'crop_image_analysis' | 'agri_image_generation';
    imageBase64?: string;
    mimeType?: string;
    prompt?: string;
    aspectRatio?: string;
    language?: string;
    district?: string;
    referenceImageBase64?: string;
    referenceMimeType?: string;
  };

  if (body.type === 'crop_image_analysis') {
    if (!body.imageBase64?.trim() || body.imageBase64.length > 6_000_000) {
      res.status(400).json({ error: 'A compressed crop image (under 4 MB) is required.' });
      return;
    }
    try {
      const job = aiJobQueue.enqueue('crop_image_analysis', user?.sub ?? null, () =>
        analyzeCropImageAsync({
          imageBase64: body.imageBase64!,
          mimeType: body.mimeType || 'image/webp',
          prompt: body.prompt,
          language: body.language,
          district: body.district,
        })
      );
      res.status(202).json({ job });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Background queue full.',
      });
    }
    return;
  }

  if (body.type === 'agri_image_generation') {
    if (!body.prompt?.trim()) {
      res.status(400).json({ error: 'Prompt is required for background image generation.' });
      return;
    }
    try {
      const job = aiJobQueue.enqueue('agri_image_generation', user?.sub ?? null, () =>
        generateOrEditAgriImage({
          prompt: body.prompt!.trim(),
          aspectRatio: body.aspectRatio,
          referenceImageBase64: body.referenceImageBase64,
          referenceMimeType: body.referenceMimeType,
        })
      );
      res.status(202).json({ job });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Background queue full.',
      });
    }
    return;
  }

  res.status(400).json({ error: 'Unsupported async job type.' });
});

app.get('/api/ai/jobs/:id', (req: Request, res: Response) => {
  const jobId = String(req.params.id || '').trim();
  const job = aiJobQueue.getJob(jobId);
  if (!job) {
    res.status(404).json({ error: 'Background job not found or expired.' });
    return;
  }
  const user = getOptionalUser(req);
  if (job.userId !== null && user?.sub !== job.userId && user?.role !== 'admin') {
    res.status(403).json({ error: 'Access denied for this background job.' });
    return;
  }
  res.json({ job });
});

app.post('/api/ai/music', aiRateLimiter, async (req: Request, res: Response) => {
  try {
    const { prompt, mode } = req.body as { prompt?: string; mode?: 'clip' | 'pro' };
    if (!prompt?.trim()) {
      res.status(400).json({ error: 'Music prompt is required.' });
      return;
    }
    const result = await generateAgriMusic({
      prompt: prompt.trim(),
      mode: mode === 'pro' ? 'pro' : 'clip',
    });
    res.json(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, requiresPaidKey: mapped.requiresPaidKey });
  }
});

// Mount All-India Directory, 19-Category Crop Catalog, Company Procurement & Marketplace Offer Routes
registerDirectoryAndProcurementRoutes(app);

// Vite / Static Frontend Hosting + Live Voice WebSocket Server + Graceful Shutdown
async function startServer() {
  const httpServer = http.createServer(app);
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
  attachLiveVoiceWebSocket(httpServer);

  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    // Long-lived immutable caching for content-hashed Vite bundles
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(
      '/src/assets',
      express.static(path.join(distDir, 'src/assets'), {
        maxAge: '7d',
      })
    );
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    logStructured('info', 'server_started', {
      service: 'KRISHI SENSE AI',
      port: PORT,
      mode: IS_PROD ? 'production' : 'development',
    });
  });

  // Graceful shutdown: stop accepting new connections, drain active requests, WAL checkpoint SQLite
  let shuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    metricsCollector.setDraining(true);
    logStructured('warn', 'graceful_shutdown_started', {
      signal,
      activeRequests: metricsCollector.getActiveRequests(),
    });

    const forceTimer = setTimeout(() => {
      checkpointDatabase();
      logStructured('warn', 'graceful_shutdown_forced', { signal });
      process.exit(0);
    }, 8000);
    forceTimer.unref();

    httpServer.close(() => {
      checkpointDatabase();
      logStructured('info', 'graceful_shutdown_complete', { signal });
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer();
