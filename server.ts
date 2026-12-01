import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import dotenv from 'dotenv';
import { db, initializeDatabase } from './server/db.ts';
import {
  hashPassword,
  verifyPassword,
  safeStringCompare,
  signToken,
  revokeToken,
  requireAuth,
  requireRole,
  sanitizeUser,
  type AuthedRequest,
} from './server/auth.ts';

dotenv.config();
initializeDatabase();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_CROP_IMAGES = new Set([
  '/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg',
  '/src/assets/images/crop_basmati_grains_1795954538550.jpg',
  '/src/assets/images/crop_fresh_greens_1795954538277.jpg',
  '/src/assets/images/crop_orchard_mangoes_1795954539327.jpg',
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

app.use(express.json({ limit: '1mb' }));

app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(UPLOADS_DIR)
);

// Public platform stats
app.get('/api/stats', (_req: Request, res: Response) => {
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

  res.json({
    totalFarmers: farmers.count,
    activeCrops: activeCrops.count,
    districtsServed: districts.count,
    totalEnquiries: enquiries.count,
    categories,
  });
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

// Crops Marketplace & Management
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

  res.json({
    crops: items,
    pagination: {
      total: countRow.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
    },
    filters: filterMeta,
  });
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
        farmer_id, crop_name, category, description, image_path,
        price, price_unit, quantity, quantity_unit, harvest_date,
        quality, village, district, state, availability_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.sub,
      crop_name.trim(),
      category.trim(),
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

  db.prepare(
    `UPDATE crops
     SET crop_name = ?, category = ?, description = ?, image_path = ?,
         price = ?, price_unit = ?, quantity = ?, quantity_unit = ?,
         harvest_date = ?, quality = ?, village = ?, district = ?, state = ?,
         availability_status = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    crop_name,
    category,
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

// Vite / Static Frontend Hosting
async function startServer() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Local Farmer Market Information System listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
