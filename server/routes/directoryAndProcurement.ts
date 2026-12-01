import type { Express, Request, Response } from 'express';
import { db } from '../db.ts';
import { requireAuth, requireRole, verifyToken, type AuthedRequest } from '../auth.ts';
import { publicApiCache } from '../services/runtimeInfra.ts';
import { recordAuditLog } from '../services/alertEngine.ts';
import { INDIA_STATES_AND_UTS, MAJOR_TALUKS_BY_DISTRICT } from '../data/indiaDirectoryData.ts';

function getOptionalUser(req: Request) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return verifyToken(auth.slice(7).trim());
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function computeCropCompleteness(row: Record<string, unknown>, varietyCount: number, hasMarketPrice: boolean) {
  const guide = safeJsonParse<Record<string, unknown>>(row.cultivation_guide_json, {});
  const hasTaxonomy = Boolean(row.name && row.category_slug && row.scientific_name);
  const hasMultilingual = Boolean(row.kannada_name || row.hindi_name);
  const hasVarieties = varietyCount > 0;
  const hasVerifiedImage = row.image_status === 'verified_image' || row.image_status === 'admin_approved';
  const hasGuide = Boolean(guide.soil || guide.climate || guide.harvesting || guide.irrigation);
  const checks = [hasTaxonomy, hasMultilingual, hasVarieties, hasVerifiedImage, hasGuide, hasMarketPrice];
  const score = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  return {
    hasTaxonomy,
    hasMultilingual,
    hasVarieties,
    hasVerifiedImage,
    hasGuide,
    hasMarketPrice,
    scorePct: score,
  };
}

export function registerDirectoryAndProcurementRoutes(app: Express): void {
  // ---------------------------------------------------------------------------
  // 1. ALL-INDIA GEOGRAPHY & 19-CATEGORY CROP DIRECTORY
  // ---------------------------------------------------------------------------

  app.get('/api/directory/summary', (_req: Request, res: Response) => {
    const cacheKey = 'dir:summary';
    const hit = publicApiCache.get(cacheKey);
    if (hit) {
      res.json(hit.value);
      return;
    }

    const stateCount = (
      db.prepare("SELECT COUNT(*) AS c FROM india_states WHERE entity_type = 'State'").get() as { c: number }
    ).c;
    const utCount = (
      db.prepare("SELECT COUNT(*) AS c FROM india_states WHERE entity_type = 'Union Territory'").get() as { c: number }
    ).c;
    const districtCount = (
      db.prepare('SELECT COUNT(*) AS c FROM india_districts WHERE is_active = 1').get() as { c: number }
    ).c;
    const talukCount = (db.prepare('SELECT COUNT(*) AS c FROM india_taluks').get() as { c: number }).c;
    const categoryCount = (
      db.prepare('SELECT COUNT(*) AS c FROM product_categories WHERE is_active = 1').get() as { c: number }
    ).c;
    const cropCount = (
      db.prepare('SELECT COUNT(*) AS c FROM catalog_crops WHERE is_active = 1').get() as { c: number }
    ).c;
    const varietyCount = (db.prepare('SELECT COUNT(*) AS c FROM catalog_varieties').get() as { c: number }).c;
    const verifiedImageCount = (
      db
        .prepare("SELECT COUNT(*) AS c FROM catalog_crops WHERE is_active = 1 AND image_status IN ('verified_image','admin_approved')")
        .get() as { c: number }
    ).c;
    const placeholderImageCount = (
      db
        .prepare("SELECT COUNT(*) AS c FROM catalog_crops WHERE is_active = 1 AND image_status IN ('placeholder','missing_image')")
        .get() as { c: number }
    ).c;
    const openProcurementCount = (
      db.prepare("SELECT COUNT(*) AS c FROM procurement_requests WHERE status IN ('open','evaluating')").get() as { c: number }
    ).c;
    const activeListingsCount = (
      db.prepare("SELECT COUNT(*) AS c FROM crops WHERE availability_status IN ('available','limited')").get() as { c: number }
    ).c;

    const recordKinds = db
      .prepare(
        `SELECT record_kind, COUNT(*) AS count
         FROM catalog_crops
         WHERE is_active = 1
         GROUP BY record_kind`
      )
      .all() as Array<{ record_kind: string; count: number }>;

    const payload = {
      country: 'India',
      states: stateCount,
      unionTerritories: utCount,
      totalStatesAndUTs: stateCount + utCount,
      districts: districtCount,
      taluks: talukCount,
      categories: categoryCount,
      catalogCrops: cropCount,
      varieties: varietyCount,
      verifiedImages: verifiedImageCount,
      placeholderImages: placeholderImageCount,
      openProcurementRequests: openProcurementCount,
      activeMarketplaceListings: activeListingsCount,
      recordKinds,
      officialGeoReferences: [
        { name: 'Local Government Directory (LGD)', url: 'https://lgdirectory.gov.in/' },
        { name: 'Integrated Government Online Directory (IGOD)', url: 'https://igod.gov.in/sg/district/states' },
      ],
    };

    publicApiCache.set(cacheKey, payload, 120_000, 120_000);
    res.json(payload);
  });

  app.get('/api/directory/states', (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const entityType = String(req.query.entity_type || '').trim();
    const cacheKey = `dir:states:${entityType}|${q}`;
    const hit = publicApiCache.get(cacheKey);
    if (hit) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(hit.value);
      return;
    }

    const conditions: string[] = [];
    const params: Array<string | number> = [];
    if (entityType === 'State' || entityType === 'Union Territory') {
      conditions.push('s.entity_type = ?');
      params.push(entityType);
    }
    if (q) {
      conditions.push('(lower(s.name) LIKE ? OR lower(s.lgd_code) LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const states = db
      .prepare(
        `SELECT s.lgd_code, s.name, s.entity_type, s.region,
                COUNT(d.id) AS district_count
         FROM india_states s
         LEFT JOIN india_districts d ON d.state_lgd_code = s.lgd_code AND d.is_active = 1
         ${whereSql}
         GROUP BY s.lgd_code
         ORDER BY s.entity_type ASC, s.name ASC`
      )
      .all(...params);

    const payload = {
      country: 'India',
      total: states.length,
      states,
    };
    publicApiCache.set(cacheKey, payload, 300_000, 300_000);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(payload);
  });

  app.get('/api/directory/districts', (req: Request, res: Response) => {
    const state = String(req.query.state || '').trim();
    const stateLgdCode = String(req.query.state_lgd_code || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    const cacheKey = `dir:districts:${stateLgdCode}|${state.toLowerCase()}|${q}`;
    const hit = publicApiCache.get(cacheKey);
    if (hit) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(hit.value);
      return;
    }

    const conditions: string[] = ['d.is_active = 1'];
    const params: Array<string | number> = [];

    if (stateLgdCode) {
      conditions.push('d.state_lgd_code = ?');
      params.push(stateLgdCode);
    } else if (state && state.toLowerCase() !== 'all') {
      conditions.push('lower(d.state_name) = ?');
      params.push(state.toLowerCase());
    }
    if (q) {
      conditions.push('(lower(d.name) LIKE ? OR lower(d.state_name) LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }

    const limit = state || stateLgdCode ? 200 : 120;
    const rows = db
      .prepare(
        `SELECT d.id, d.state_lgd_code, d.state_name, d.name, d.lgd_district_code
         FROM india_districts d
         WHERE ${conditions.join(' AND ')}
         ORDER BY d.name ASC
         LIMIT ?`
      )
      .all(...params, limit) as Array<{
      id: number;
      state_lgd_code: string;
      state_name: string;
      name: string;
      lgd_district_code: string;
    }>;

    const talukStmt = db.prepare('SELECT name FROM india_taluks WHERE district_id = ? ORDER BY name ASC');
    const districts = rows.map((row) => {
      const dbTaluks = (talukStmt.all(row.id) as Array<{ name: string }>).map((t) => t.name);
      const fallbackTaluks = MAJOR_TALUKS_BY_DISTRICT[row.name] || [];
      const taluks = dbTaluks.length > 0 ? dbTaluks : fallbackTaluks;
      return {
        ...row,
        taluks,
      };
    });

    const payload = {
      state: state || (districts[0]?.state_name ?? ''),
      total: districts.length,
      districts,
    };
    publicApiCache.set(cacheKey, payload, 300_000, 300_000);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(payload);
  });

  app.get('/api/directory/categories', (_req: Request, res: Response) => {
    const cacheKey = 'dir:categories';
    const hit = publicApiCache.get(cacheKey);
    if (hit) {
      res.setHeader('Cache-Control', 'public, max-age=180');
      res.json(hit.value);
      return;
    }

    const categories = db
      .prepare(
        `SELECT pc.slug, pc.name, pc.domain, pc.description, pc.display_order,
                COUNT(DISTINCT cc.id) AS crop_count,
                COUNT(DISTINCT cv.id) AS variety_count
         FROM product_categories pc
         LEFT JOIN catalog_crops cc ON cc.category_slug = pc.slug AND cc.is_active = 1
         LEFT JOIN catalog_varieties cv ON cv.crop_id = cc.id
         WHERE pc.is_active = 1
         GROUP BY pc.slug
         ORDER BY pc.display_order ASC, pc.name ASC`
      )
      .all();

    const payload = { total: categories.length, categories };
    publicApiCache.set(cacheKey, payload, 180_000, 180_000);
    res.setHeader('Cache-Control', 'public, max-age=180');
    res.json(payload);
  });

  app.get('/api/directory/crops', (req: Request, res: Response) => {
    const category = String(req.query.category || '').trim().toLowerCase();
    const q = String(req.query.q || '').trim().toLowerCase();
    const letter = String(req.query.letter || '').trim().toUpperCase();
    const recordKind = String(req.query.record_kind || '').trim();
    const state = String(req.query.state || '').trim().toLowerCase();
    const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const conditions: string[] = ['cc.is_active = 1'];
    const params: Array<string | number> = [];

    if (category && category !== 'all') {
      conditions.push('(lower(cc.category_slug) = ? OR lower(pc.name) = ?)');
      params.push(category, category);
    }
    if (recordKind && recordKind !== 'all') {
      conditions.push('cc.record_kind = ?');
      params.push(recordKind);
    }
    if (letter && /^[A-Z]$/.test(letter)) {
      conditions.push('upper(substr(cc.name, 1, 1)) = ?');
      params.push(letter);
    }
    if (state && state !== 'all') {
      conditions.push('(lower(cc.suitable_states_json) LIKE ? OR lower(cc.suitable_states_json) LIKE ?)');
      params.push(`%${state}%`, '%pan-india%');
    }
    if (q) {
      conditions.push(
        `(lower(cc.name) LIKE ? OR lower(cc.scientific_name) LIKE ? OR lower(cc.kannada_name) LIKE ?
          OR lower(cc.hindi_name) LIKE ? OR lower(cc.aliases_json) LIKE ? OR lower(cc.subcategory) LIKE ?
          OR EXISTS (SELECT 1 FROM catalog_varieties cv2 WHERE cv2.crop_id = cc.id AND lower(cv2.variety_name) LIKE ?))`
      );
      const likeQ = `%${q}%`;
      params.push(likeQ, likeQ, likeQ, likeQ, likeQ, likeQ, likeQ);
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const totalRow = db
      .prepare(
        `SELECT COUNT(*) AS c
         FROM catalog_crops cc
         JOIN product_categories pc ON pc.slug = cc.category_slug
         ${whereSql}`
      )
      .get(...params) as { c: number };

    const rows = db
      .prepare(
        `SELECT cc.*, pc.name AS category_name, pc.domain AS category_domain
         FROM catalog_crops cc
         JOIN product_categories pc ON pc.slug = cc.category_slug
         ${whereSql}
         ORDER BY pc.display_order ASC, cc.name ASC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    const varStmt = db.prepare('SELECT variety_name, grade_notes FROM catalog_varieties WHERE crop_id = ? ORDER BY variety_name ASC');
    const marketCommodities = new Set(
      (db.prepare('SELECT lower(name) AS n FROM commodities').all() as Array<{ n: string }>).map((r) => r.n)
    );

    const crops = rows.map((row) => {
      const varieties = varStmt.all(Number(row.id)) as Array<{ variety_name: string; grade_notes: string }>;
      const mapping = String(row.market_commodity_mapping || row.name).toLowerCase();
      const hasMarketPrice = marketCommodities.has(mapping);
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        category_slug: row.category_slug,
        category_name: row.category_name,
        category_domain: row.category_domain,
        subcategory: row.subcategory,
        record_kind: row.record_kind,
        scientific_name: row.scientific_name,
        kannada_name: row.kannada_name,
        hindi_name: row.hindi_name,
        aliases: safeJsonParse<string[]>(row.aliases_json, []),
        default_unit: row.default_unit,
        seasons: row.seasons,
        suitable_states: safeJsonParse<string[]>(row.suitable_states_json, []),
        image_url: row.image_url,
        image_status: row.image_status,
        source_crop_name: row.source_crop_name,
        market_commodity_mapping: row.market_commodity_mapping,
        source_reference: row.source_reference,
        verification_status: row.verification_status,
        varieties: varieties.map((v) => v.variety_name),
        variety_count: varieties.length,
        completeness: computeCropCompleteness(row, varieties.length, hasMarketPrice),
      };
    });

    res.json({
      total: totalRow.c,
      limit,
      offset,
      crops,
    });
  });

  app.get('/api/directory/crops/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const row = db
      .prepare(
        `SELECT cc.*, pc.name AS category_name, pc.domain AS category_domain, pc.description AS category_description
         FROM catalog_crops cc
         JOIN product_categories pc ON pc.slug = cc.category_slug
         WHERE lower(cc.slug) = ? AND cc.is_active = 1`
      )
      .get(slug) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Crop guide record not found in directory.' });
      return;
    }

    const varieties = db
      .prepare('SELECT id, variety_name, grade_notes FROM catalog_varieties WHERE crop_id = ? ORDER BY variety_name ASC')
      .all(Number(row.id)) as Array<{ id: number; variety_name: string; grade_notes: string }>;

    const commodityKey = String(row.market_commodity_mapping || row.name).split('/')[0].trim();

    const latestPrices = db
      .prepare(
        `SELECT mp.observation_date, mp.min_price, mp.max_price, mp.modal_price, mp.price_per_kg,
                mp.grade, mp.source, mp.is_verified_live, mp.freshness_label, mp.retrieved_at,
                c.name AS commodity_name, m.name AS mandi_name, m.district, m.state
         FROM market_prices mp
         JOIN commodities c ON c.id = mp.commodity_id
         JOIN mandis m ON m.id = mp.mandi_id
         WHERE lower(c.name) = lower(?) OR lower(c.name) LIKE ?
         ORDER BY mp.observation_date DESC, mp.modal_price DESC
         LIMIT 10`
      )
      .all(commodityKey, `%${commodityKey.toLowerCase()}%`) as Array<Record<string, unknown>>;

    const matchingListings = db
      .prepare(
        `SELECT c.id, c.crop_name, c.category, c.variety, c.price, c.price_unit, c.quantity, c.quantity_unit,
                c.district, c.state, c.quality, c.availability_status, c.image_path, u.full_name AS farmer_name, u.farm_name
         FROM crops c
         JOIN users u ON u.id = c.farmer_id
         WHERE c.availability_status IN ('available', 'limited')
           AND (lower(c.crop_name) LIKE ? OR lower(c.category) LIKE ?)
         ORDER BY c.created_at DESC
         LIMIT 8`
      )
      .all(`%${commodityKey.toLowerCase()}%`, `%${String(row.category_name || '').toLowerCase()}%`);

    const matchingProcurement = db
      .prepare(
        `SELECT id, company_name, buyer_type, verification_tier, commodity, variety, quantity, unit,
                target_min_price, target_max_price, delivery_state, delivery_district, required_by_date, status
         FROM procurement_requests
         WHERE status IN ('open', 'evaluating')
           AND (lower(commodity) LIKE ? OR lower(category_slug) = ?)
         ORDER BY created_at DESC
         LIMIT 6`
      )
      .all(`%${commodityKey.toLowerCase()}%`, String(row.category_slug));

    res.json({
      crop: {
        id: row.id,
        slug: row.slug,
        name: row.name,
        category_slug: row.category_slug,
        category_name: row.category_name,
        category_domain: row.category_domain,
        category_description: row.category_description,
        subcategory: row.subcategory,
        record_kind: row.record_kind,
        scientific_name: row.scientific_name,
        kannada_name: row.kannada_name,
        hindi_name: row.hindi_name,
        aliases: safeJsonParse<string[]>(row.aliases_json, []),
        default_unit: row.default_unit,
        seasons: row.seasons,
        suitable_states: safeJsonParse<string[]>(row.suitable_states_json, []),
        image_url: row.image_url,
        image_status: row.image_status,
        source_crop_name: row.source_crop_name,
        market_commodity_mapping: row.market_commodity_mapping,
        cultivation_guide: safeJsonParse<Record<string, unknown>>(row.cultivation_guide_json, {}),
        source_reference: row.source_reference,
        verification_status: row.verification_status,
        varieties,
        completeness: computeCropCompleteness(row, varieties.length, latestPrices.length > 0),
      },
      latestPrices,
      matchingListings,
      matchingProcurement,
    });
  });

  app.get('/api/directory/search', (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) {
      res.json({ query: '', catalogCrops: [], listings: [], locations: [], procurement: [] });
      return;
    }
    const likeQ = `%${q}%`;

    const catalogCrops = db
      .prepare(
        `SELECT cc.slug, cc.name, cc.category_slug, pc.name AS category_name, cc.record_kind,
                cc.kannada_name, cc.hindi_name, cc.scientific_name, cc.image_url, cc.image_status
         FROM catalog_crops cc
         JOIN product_categories pc ON pc.slug = cc.category_slug
         WHERE cc.is_active = 1
           AND (lower(cc.name) LIKE ? OR lower(cc.scientific_name) LIKE ?
                OR lower(cc.kannada_name) LIKE ? OR lower(cc.hindi_name) LIKE ?
                OR lower(cc.aliases_json) LIKE ?)
         ORDER BY CASE WHEN lower(cc.name) LIKE ? THEN 0 ELSE 1 END, cc.name ASC
         LIMIT 12`
      )
      .all(likeQ, likeQ, likeQ, likeQ, likeQ, `${q}%`);

    const listings = db
      .prepare(
        `SELECT c.id, c.crop_name, c.category, c.price, c.price_unit, c.district, c.state, c.image_path, u.farm_name
         FROM crops c
         JOIN users u ON u.id = c.farmer_id
         WHERE c.availability_status IN ('available', 'limited')
           AND (lower(c.crop_name) LIKE ? OR lower(c.category) LIKE ? OR lower(c.district) LIKE ? OR lower(c.state) LIKE ?)
         ORDER BY c.created_at DESC
         LIMIT 8`
      )
      .all(likeQ, likeQ, likeQ, likeQ);

    const locations = db
      .prepare(
        `SELECT d.name AS district, d.state_name AS state, s.entity_type, s.lgd_code
         FROM india_districts d
         JOIN india_states s ON s.lgd_code = d.state_lgd_code
         WHERE d.is_active = 1 AND (lower(d.name) LIKE ? OR lower(d.state_name) LIKE ?)
         ORDER BY CASE WHEN lower(d.name) LIKE ? THEN 0 ELSE 1 END, d.name ASC
         LIMIT 10`
      )
      .all(likeQ, likeQ, `${q}%`);

    const procurement = db
      .prepare(
        `SELECT id, company_name, commodity, quantity, unit, delivery_state, delivery_district, status
         FROM procurement_requests
         WHERE status IN ('open', 'evaluating')
           AND (lower(commodity) LIKE ? OR lower(company_name) LIKE ? OR lower(delivery_district) LIKE ? OR lower(delivery_state) LIKE ?)
         ORDER BY created_at DESC
         LIMIT 6`
      )
      .all(likeQ, likeQ, likeQ, likeQ);

    res.json({ query: q, catalogCrops, listings, locations, procurement });
  });

  app.get('/api/directory/location-hub', (req: Request, res: Response) => {
    const state = String(req.query.state || '').trim();
    const district = String(req.query.district || '').trim();

    let listings: Array<Record<string, unknown>> = [];
    let isFallbackNearby = false;

    if (district && district.toLowerCase() !== 'all') {
      listings = db
        .prepare(
          `SELECT c.*, u.full_name AS farmer_name, u.farm_name, u.phone AS farmer_phone
           FROM crops c
           JOIN users u ON u.id = c.farmer_id
           WHERE c.availability_status IN ('available', 'limited') AND lower(c.district) = lower(?)
           ORDER BY c.created_at DESC
           LIMIT 24`
        )
        .all(district) as Array<Record<string, unknown>>;
    }

    if (listings.length === 0 && state && state.toLowerCase() !== 'all') {
      listings = db
        .prepare(
          `SELECT c.*, u.full_name AS farmer_name, u.farm_name, u.phone AS farmer_phone
           FROM crops c
           JOIN users u ON u.id = c.farmer_id
           WHERE c.availability_status IN ('available', 'limited') AND lower(c.state) = lower(?)
           ORDER BY c.created_at DESC
           LIMIT 24`
        )
        .all(state) as Array<Record<string, unknown>>;
      if (district && district.toLowerCase() !== 'all' && listings.length > 0) {
        isFallbackNearby = true;
      }
    }

    if (listings.length === 0) {
      listings = db
        .prepare(
          `SELECT c.*, u.full_name AS farmer_name, u.farm_name, u.phone AS farmer_phone
           FROM crops c
           JOIN users u ON u.id = c.farmer_id
           WHERE c.availability_status IN ('available', 'limited')
           ORDER BY c.created_at DESC
           LIMIT 12`
        )
        .all() as Array<Record<string, unknown>>;
      if (state || district) {
        isFallbackNearby = true;
      }
    }

    // Official Mandi Prices (with transparent source, date, freshness & ₹/kg conversion)
    const mandiWhere: string[] = [];
    const mandiParams: string[] = [];
    if (district && district.toLowerCase() !== 'all') {
      mandiWhere.push('lower(m.district) = lower(?)');
      mandiParams.push(district);
    } else if (state && state.toLowerCase() !== 'all') {
      mandiWhere.push('lower(m.state) = lower(?)');
      mandiParams.push(state);
    }

    let marketPrices = db
      .prepare(
        `SELECT mp.observation_date, mp.min_price, mp.max_price, mp.modal_price,
                ROUND(mp.modal_price / 100.0, 2) AS price_per_kg,
                mp.unit, mp.grade, mp.source, mp.is_verified_live, mp.freshness_label,
                c.name AS commodity, m.name AS mandi_name, m.district, m.state
         FROM market_prices mp
         JOIN commodities c ON c.id = mp.commodity_id
         JOIN mandis m ON m.id = mp.mandi_id
         INNER JOIN (
           SELECT commodity_id, mandi_id, MAX(observation_date) AS max_date
           FROM market_prices
           GROUP BY commodity_id, mandi_id
         ) latest ON latest.commodity_id = mp.commodity_id
                 AND latest.mandi_id = mp.mandi_id
                 AND latest.max_date = mp.observation_date
         ${mandiWhere.length > 0 ? `WHERE ${mandiWhere.join(' AND ')}` : ''}
         ORDER BY mp.observation_date DESC, c.name ASC
         LIMIT 20`
      )
      .all(...mandiParams) as Array<Record<string, unknown>>;

    let isMandiRegionalReference = false;
    if (marketPrices.length === 0) {
      isMandiRegionalReference = true;
      marketPrices = db
        .prepare(
          `SELECT mp.observation_date, mp.min_price, mp.max_price, mp.modal_price,
                  ROUND(mp.modal_price / 100.0, 2) AS price_per_kg,
                  mp.unit, mp.grade, mp.source, mp.is_verified_live, mp.freshness_label,
                  c.name AS commodity, m.name AS mandi_name, m.district, m.state
           FROM market_prices mp
           JOIN commodities c ON c.id = mp.commodity_id
           JOIN mandis m ON m.id = mp.mandi_id
           INNER JOIN (
             SELECT commodity_id, mandi_id, MAX(observation_date) AS max_date
             FROM market_prices
             GROUP BY commodity_id, mandi_id
           ) latest ON latest.commodity_id = mp.commodity_id
                   AND latest.mandi_id = mp.mandi_id
                   AND latest.max_date = mp.observation_date
           ORDER BY mp.observation_date DESC, c.name ASC
           LIMIT 12`
        )
        .all() as Array<Record<string, unknown>>;
    }

    // Government vs Seller vs Buyer Price Comparison
    const sellerAvgByCrop = db
      .prepare(
        `SELECT lower(crop_name) AS name,
                ROUND(AVG(CASE WHEN lower(price_unit) = 'quintal' THEN price / 100.0 ELSE price END), 2) AS avg_seller_kg,
                COUNT(*) AS listing_count
         FROM crops
         WHERE availability_status IN ('available', 'limited')
         GROUP BY lower(crop_name)`
      )
      .all() as Array<{ name: string; avg_seller_kg: number; listing_count: number }>;

    const buyerAvgByCrop = db
      .prepare(
        `SELECT lower(c.crop_name) AS name,
                ROUND(AVG(CASE WHEN lower(o.price_unit) = 'quintal' THEN o.offered_price / 100.0 ELSE o.offered_price END), 2) AS avg_buyer_kg,
                COUNT(*) AS offer_count
         FROM marketplace_offers o
         JOIN crops c ON c.id = o.crop_id
         GROUP BY lower(c.crop_name)`
      )
      .all() as Array<{ name: string; avg_buyer_kg: number; offer_count: number }>;

    const comparisonMap = new Map<string, Record<string, unknown>>();
    for (const mp of marketPrices) {
      const key = String(mp.commodity || '').toLowerCase();
      if (comparisonMap.has(key)) continue;
      const officialKg = Number(mp.price_per_kg || 0);
      const sellerMatch = sellerAvgByCrop.find((s) => s.name.includes(key) || key.includes(s.name));
      const buyerMatch = buyerAvgByCrop.find((b) => b.name.includes(key) || key.includes(b.name));
      const sellerKg = sellerMatch ? sellerMatch.avg_seller_kg : null;
      const spreadPct =
        sellerKg !== null && officialKg > 0
          ? Number((((sellerKg - officialKg) / officialKg) * 100).toFixed(1))
          : null;
      comparisonMap.set(key, {
        commodity: mp.commodity,
        mandiName: mp.mandi_name,
        district: mp.district,
        state: mp.state,
        officialModalQuintal: Number(mp.modal_price),
        officialPricePerKg: officialKg,
        sellerAvgPricePerKg: sellerKg,
        buyerAvgOfferPerKg: buyerMatch ? buyerMatch.avg_buyer_kg : null,
        spreadVsMandiPct: spreadPct,
        observationDate: mp.observation_date,
        source: mp.source,
        freshnessLabel: mp.freshness_label,
        isVerifiedLive: Number(mp.is_verified_live) === 1,
      });
    }

    const procWhere: string[] = ["status IN ('open', 'evaluating')"];
    const procParams: string[] = [];
    if (state && state.toLowerCase() !== 'all') {
      procWhere.push('lower(delivery_state) = lower(?)');
      procParams.push(state);
    }
    const procurementRequests = db
      .prepare(
        `SELECT * FROM procurement_requests
         WHERE ${procWhere.join(' AND ')}
         ORDER BY created_at DESC
         LIMIT 8`
      )
      .all(...procParams);

    res.json({
      location: { state: state || 'All India', district: district || 'All Districts' },
      isFallbackNearby,
      isMandiRegionalReference,
      listings,
      marketPrices,
      priceComparisons: Array.from(comparisonMap.values()),
      procurementRequests,
    });
  });

  app.get('/api/directory/export', (req: Request, res: Response) => {
    const format = String(req.query.format || 'csv').toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();

    const where = category && category !== 'all' ? 'WHERE cc.is_active = 1 AND lower(cc.category_slug) = ?' : 'WHERE cc.is_active = 1';
    const params = category && category !== 'all' ? [category] : [];

    const rows = db
      .prepare(
        `SELECT cc.id, cc.name, pc.name AS category_name, cc.subcategory, cc.record_kind,
                cc.scientific_name, cc.kannada_name, cc.hindi_name, cc.aliases_json,
                cc.default_unit, cc.seasons, cc.suitable_states_json, cc.image_status, cc.source_reference
         FROM catalog_crops cc
         JOIN product_categories pc ON pc.slug = cc.category_slug
         ${where}
         ORDER BY pc.display_order ASC, cc.name ASC`
      )
      .all(...params) as Array<Record<string, unknown>>;

    const varStmt = db.prepare('SELECT variety_name FROM catalog_varieties WHERE crop_id = ? ORDER BY variety_name ASC');

    const headers = [
      'Crop Name',
      'Category',
      'Subcategory',
      'Record Kind',
      'Scientific Name',
      'Kannada Name',
      'Hindi Name',
      'Aliases',
      'Varieties',
      'Default Unit',
      'Seasons',
      'Suitable States',
      'Image Status',
      'Source Reference',
    ];

    const csvLines = [headers.map(escapeCsvCell).join(',')];
    for (const r of rows) {
      const varieties = (varStmt.all(Number(r.id)) as Array<{ variety_name: string }>)
        .map((v) => v.variety_name)
        .join('; ');
      const aliases = safeJsonParse<string[]>(r.aliases_json, []).join('; ');
      const states = safeJsonParse<string[]>(r.suitable_states_json, []).join('; ');
      csvLines.push(
        [
          r.name,
          r.category_name,
          r.subcategory,
          r.record_kind,
          r.scientific_name,
          r.kannada_name,
          r.hindi_name,
          aliases,
          varieties,
          r.default_unit,
          r.seasons,
          states,
          r.image_status,
          r.source_reference,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    // UTF-8 BOM so Microsoft Excel opens Kannada/Hindi Devanagari cleanly
    const csvPayload = '\uFEFF' + csvLines.join('\r\n');
    const filename =
      format === 'excel' ? 'krishi-sense-all-india-crops-excel.csv' : 'krishi-sense-all-india-crops.csv';
    res.setHeader(
      'Content-Type',
      format === 'excel' ? 'application/vnd.ms-excel; charset=utf-8' : 'text/csv; charset=utf-8'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvPayload);
  });

  // Admin Catalog & LGD Geo Sync Endpoints
  app.post(
    '/api/admin/directory/categories',
    requireAuth,
    requireRole('admin'),
    (req: AuthedRequest, res: Response) => {
      const { name, domain, description, display_order } = req.body as Record<string, unknown>;
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const slug = slugify(name.trim());
      if (!slug) {
        res.status(400).json({ error: 'Invalid category name.' });
        return;
      }
      db.prepare(
        `INSERT INTO product_categories (slug, name, domain, description, display_order, is_active)
         VALUES (?, ?, ?, ?, ?, 1)
         ON CONFLICT(slug) DO UPDATE SET name = excluded.name, domain = excluded.domain, description = excluded.description`
      ).run(
        slug,
        name.trim(),
        typeof domain === 'string' && domain.trim() ? domain.trim() : 'Biological Crops',
        typeof description === 'string' ? description.trim() : '',
        Number(display_order) || 200
      );
      publicApiCache.invalidatePrefix('dir:');
      recordAuditLog(req.user!.sub, 'upsert_category', 'product_categories', name.trim(), req.ip || '');
      res.status(201).json({ message: 'Category saved.', slug });
    }
  );

  app.post(
    '/api/admin/directory/crops',
    requireAuth,
    requireRole('admin'),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const categorySlug = typeof body.category_slug === 'string' ? body.category_slug.trim() : '';
      if (!name || !categorySlug) {
        res.status(400).json({ error: 'Crop name and category_slug are required.' });
        return;
      }

      const catExists = db
        .prepare('SELECT slug FROM product_categories WHERE slug = ?')
        .get(categorySlug) as { slug: string } | undefined;
      if (!catExists) {
        res.status(400).json({ error: 'Selected category does not exist.' });
        return;
      }

      const slug = slugify(name);
      const allowedKinds = new Set([
        'biological_crop',
        'planting_material',
        'agroforestry_product',
        'processed_commodity',
      ]);
      const recordKind =
        typeof body.record_kind === 'string' && allowedKinds.has(body.record_kind)
          ? body.record_kind
          : 'biological_crop';

      const aliases = Array.isArray(body.aliases)
        ? body.aliases.map((a) => String(a).trim()).filter(Boolean)
        : typeof body.aliases === 'string'
        ? body.aliases
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean)
        : [];
      const suitableStates = Array.isArray(body.suitable_states)
        ? body.suitable_states.map((s) => String(s).trim()).filter(Boolean)
        : ['Pan-India'];
      const varieties = Array.isArray(body.varieties)
        ? body.varieties.map((v) => String(v).trim()).filter(Boolean)
        : typeof body.varieties === 'string'
        ? body.varieties
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
        : [];

      db.prepare(
        `INSERT INTO catalog_crops (
          slug, name, category_slug, subcategory, record_kind, scientific_name,
          kannada_name, hindi_name, aliases_json, default_unit, seasons,
          suitable_states_json, image_url, image_status, source_crop_name,
          market_commodity_mapping, source_reference, verification_status, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'placeholder', ?, ?, ?, 'verified_reference', 1)
        ON CONFLICT(slug) DO UPDATE SET
          name = excluded.name,
          category_slug = excluded.category_slug,
          subcategory = excluded.subcategory,
          record_kind = excluded.record_kind,
          scientific_name = excluded.scientific_name,
          kannada_name = excluded.kannada_name,
          hindi_name = excluded.hindi_name,
          aliases_json = excluded.aliases_json,
          seasons = excluded.seasons,
          updated_at = datetime('now')`
      ).run(
        slug,
        name,
        categorySlug,
        typeof body.subcategory === 'string' ? body.subcategory.trim() : '',
        recordKind,
        typeof body.scientific_name === 'string' ? body.scientific_name.trim() : '',
        typeof body.kannada_name === 'string' ? body.kannada_name.trim() : '',
        typeof body.hindi_name === 'string' ? body.hindi_name.trim() : '',
        JSON.stringify(aliases),
        typeof body.default_unit === 'string' && body.default_unit.trim() ? body.default_unit.trim() : 'quintal',
        typeof body.seasons === 'string' && body.seasons.trim() ? body.seasons.trim() : 'Kharif / Rabi',
        JSON.stringify(suitableStates),
        name,
        name,
        typeof body.source_reference === 'string' && body.source_reference.trim()
          ? body.source_reference.trim()
          : 'Admin Verified Agricultural Record'
      );

      const saved = db.prepare('SELECT id, slug, name FROM catalog_crops WHERE slug = ?').get(slug) as {
        id: number;
        slug: string;
        name: string;
      };
      if (varieties.length > 0) {
        const insVar = db.prepare(
          'INSERT OR IGNORE INTO catalog_varieties (crop_id, variety_name, grade_notes) VALUES (?, ?, ?)'
        );
        for (const v of varieties) {
          insVar.run(saved.id, v, 'FAQ / Grade A');
        }
      }

      publicApiCache.invalidatePrefix('dir:');
      recordAuditLog(req.user!.sub, 'upsert_catalog_crop', 'catalog_crops', `${name} (${categorySlug})`, req.ip || '');
      res.status(201).json({ message: 'Catalog crop saved.', crop: saved });
    }
  );

  app.post(
    '/api/admin/directory/sync-lgd',
    requireAuth,
    requireRole('admin'),
    (req: AuthedRequest, res: Response) => {
      const insState = db.prepare(
        `INSERT INTO india_states (lgd_code, name, entity_type, region, updated_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(lgd_code) DO UPDATE SET name = excluded.name, entity_type = excluded.entity_type, updated_at = datetime('now')`
      );
      const insDistrict = db.prepare(
        `INSERT OR IGNORE INTO india_districts (state_lgd_code, state_name, name, lgd_district_code, is_active)
         VALUES (?, ?, ?, ?, 1)`
      );
      let districtSynced = 0;
      for (const st of INDIA_STATES_AND_UTS) {
        insState.run(st.lgdCode, st.name, st.type, st.region);
        st.districts.forEach((d, idx) => {
          insDistrict.run(st.lgdCode, st.name, d, `${st.lgdCode}-${String(idx + 1).padStart(2, '0')}`);
          districtSynced += 1;
        });
      }
      publicApiCache.invalidatePrefix('dir:');
      recordAuditLog(
        req.user!.sub,
        'sync_lgd_directory',
        'india_states',
        `Synchronized ${INDIA_STATES_AND_UTS.length} States/UTs and ${districtSynced} districts from LGD baseline.`,
        req.ip || ''
      );
      res.json({
        message: 'LGD All-India geographical directory synchronized.',
        statesAndUTs: INDIA_STATES_AND_UTS.length,
        districts: districtSynced,
        syncedAt: new Date().toISOString(),
      });
    }
  );

  // ---------------------------------------------------------------------------
  // 2. FARMER-TO-COMPANY B2B PROCUREMENT NETWORK
  // ---------------------------------------------------------------------------

  app.get('/api/procurement/requests', (req: Request, res: Response) => {
    const state = String(req.query.state || '').trim();
    const district = String(req.query.district || '').trim();
    const commodity = String(req.query.commodity || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const status = String(req.query.status || '').trim().toLowerCase();
    const mine = String(req.query.mine || '') === '1';

    const user = getOptionalUser(req);
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (mine && user) {
      conditions.push('pr.buyer_user_id = ?');
      params.push(user.sub);
    }
    if (state && state.toLowerCase() !== 'all') {
      conditions.push('lower(pr.delivery_state) = lower(?)');
      params.push(state);
    }
    if (district && district.toLowerCase() !== 'all') {
      conditions.push('lower(pr.delivery_district) = lower(?)');
      params.push(district);
    }
    if (commodity) {
      conditions.push('(lower(pr.commodity) LIKE ? OR lower(pr.variety) LIKE ? OR lower(pr.company_name) LIKE ?)');
      params.push(`%${commodity}%`, `%${commodity}%`, `%${commodity}%`);
    }
    if (category && category !== 'all') {
      conditions.push('lower(pr.category_slug) = ?');
      params.push(category);
    }
    if (status && status !== 'all') {
      conditions.push('lower(pr.status) = ?');
      params.push(status);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const requests = db
      .prepare(
        `SELECT pr.*,
                (SELECT COUNT(*) FROM procurement_quotes pq WHERE pq.request_id = pr.id) AS quote_count,
                (SELECT COUNT(*) FROM crops c
                 WHERE c.availability_status IN ('available','limited')
                   AND (lower(c.crop_name) LIKE '%' || lower(pr.commodity) || '%'
                        OR lower(pr.commodity) LIKE '%' || lower(c.crop_name) || '%')) AS matched_listings_count
         FROM procurement_requests pr
         ${whereSql}
         ORDER BY CASE WHEN pr.status = 'open' THEN 0 WHEN pr.status = 'evaluating' THEN 1 ELSE 2 END, pr.created_at DESC
         LIMIT 60`
      )
      .all(...params);

    res.json({ requests });
  });

  app.post('/api/procurement/requests', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const company_name = typeof body.company_name === 'string' ? body.company_name.trim() : '';
    const commodity = typeof body.commodity === 'string' ? body.commodity.trim() : '';
    const delivery_state = typeof body.delivery_state === 'string' ? body.delivery_state.trim() : '';
    const delivery_district = typeof body.delivery_district === 'string' ? body.delivery_district.trim() : '';
    const quantity = Number(body.quantity);
    const target_min_price = Number(body.target_min_price || 0);
    const target_max_price = Number(body.target_max_price || 0);

    if (!company_name || !commodity || !delivery_state || !delivery_district) {
      res.status(400).json({ error: 'Company name, commodity, delivery state, and district are required.' });
      return;
    }
    if (Number.isNaN(quantity) || quantity <= 0) {
      res.status(400).json({ error: 'Required quantity must be greater than zero.' });
      return;
    }
    if (target_min_price < 0 || target_max_price < 0 || (target_max_price > 0 && target_min_price > target_max_price)) {
      res.status(400).json({ error: 'Target price range is invalid.' });
      return;
    }

    const allowedTiers = new Set(['registered_company', 'verification_pending', 'active_buyer']);
    const verification_tier =
      req.user!.role === 'admin' && body.verification_tier === 'verified_company'
        ? 'verified_company'
        : typeof body.verification_tier === 'string' && allowedTiers.has(body.verification_tier)
        ? body.verification_tier
        : 'registered_company';

    const ins = db
      .prepare(
        `INSERT INTO procurement_requests (
          buyer_user_id, company_name, buyer_type, verification_tier, commodity, category_slug,
          variety, quality_grade, quantity, unit, target_min_price, target_max_price,
          delivery_state, delivery_district, required_by_date, notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`
      )
      .run(
        req.user!.sub,
        company_name.slice(0, 120),
        typeof body.buyer_type === 'string' && body.buyer_type.trim() ? body.buyer_type.trim().slice(0, 60) : 'Food Processing',
        verification_tier,
        commodity.slice(0, 100),
        typeof body.category_slug === 'string' && body.category_slug.trim() ? body.category_slug.trim() : 'vegetables',
        typeof body.variety === 'string' ? body.variety.trim().slice(0, 80) : '',
        typeof body.quality_grade === 'string' && body.quality_grade.trim() ? body.quality_grade.trim().slice(0, 60) : 'Grade A / FAQ',
        quantity,
        typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim().slice(0, 24) : 'quintal',
        target_min_price,
        target_max_price,
        delivery_state.slice(0, 80),
        delivery_district.slice(0, 80),
        typeof body.required_by_date === 'string' ? body.required_by_date.trim().slice(0, 32) : '',
        typeof body.notes === 'string' ? body.notes.trim().slice(0, 1200) : ''
      );

    const created = db
      .prepare('SELECT * FROM procurement_requests WHERE id = ?')
      .get(Number(ins.lastInsertRowid));
    publicApiCache.invalidatePrefix('dir:');
    recordAuditLog(req.user!.sub, 'create_procurement_request', 'procurement_requests', `${company_name} -> ${commodity}`, req.ip || '');
    res.status(201).json({ message: 'Procurement requirement published.', request: created });
  });

  app.get('/api/procurement/requests/:id/matches', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const pr = db.prepare('SELECT * FROM procurement_requests WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!pr) {
      res.status(404).json({ error: 'Procurement request not found.' });
      return;
    }

    const commodity = String(pr.commodity || '').toLowerCase();
    const state = String(pr.delivery_state || '').toLowerCase();
    const district = String(pr.delivery_district || '').toLowerCase();

    const listings = db
      .prepare(
        `SELECT c.id, c.farmer_id, c.crop_name, c.category, c.variety, c.price, c.price_unit,
                c.quantity, c.quantity_unit, c.quality, c.district, c.state, c.harvest_date,
                u.full_name AS farmer_name, u.farm_name
         FROM crops c
         JOIN users u ON u.id = c.farmer_id
         WHERE c.availability_status IN ('available', 'limited') AND u.is_active = 1`
      )
      .all() as Array<Record<string, unknown>>;

    const ranked = listings
      .map((l) => {
        const cropName = String(l.crop_name || '').toLowerCase();
        const lState = String(l.state || '').toLowerCase();
        const lDistrict = String(l.district || '').toLowerCase();
        const matchReasons: string[] = [];
        let score = 0;

        if (cropName.includes(commodity) || commodity.includes(cropName)) {
          score += 55;
          matchReasons.push('Exact commodity match');
        } else if (String(l.category || '').toLowerCase().includes(String(pr.category_slug || '').toLowerCase().split('-')[0])) {
          score += 20;
          matchReasons.push('Same product category');
        }

        if (lDistrict === district) {
          score += 30;
          matchReasons.push(`Same district (${l.district})`);
        } else if (lState === state) {
          score += 18;
          matchReasons.push(`Same state (${l.state})`);
        }

        if (Number(l.quantity) > 0) {
          score += 10;
          matchReasons.push(`Ready stock: ${l.quantity} ${l.quantity_unit}`);
        }

        return {
          ...l,
          matchScore: score,
          matchReasons,
        };
      })
      .filter((m) => m.matchScore >= 20)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 12);

    res.json({ requestId: id, matches: ranked });
  });

  app.get('/api/procurement/requests/:id/quotes', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const pr = db.prepare('SELECT id, buyer_user_id FROM procurement_requests WHERE id = ?').get(id) as
      | { id: number; buyer_user_id: number | null }
      | undefined;
    if (!pr) {
      res.status(404).json({ error: 'Procurement request not found.' });
      return;
    }

    const canSeeAll = req.user!.role === 'admin' || pr.buyer_user_id === req.user!.sub;
    const quotes = canSeeAll
      ? db
          .prepare('SELECT * FROM procurement_quotes WHERE request_id = ? ORDER BY price_per_unit ASC, created_at DESC')
          .all(id)
      : db
          .prepare('SELECT * FROM procurement_quotes WHERE request_id = ? AND farmer_user_id = ? ORDER BY created_at DESC')
          .all(id, req.user!.sub);

    res.json({ quotes });
  });

  app.post(
    '/api/procurement/requests/:id/quotes',
    requireAuth,
    requireRole('farmer', 'admin'),
    (req: AuthedRequest, res: Response) => {
      const requestId = Number(req.params.id);
      const pr = db.prepare('SELECT id, status FROM procurement_requests WHERE id = ?').get(requestId) as
        | { id: number; status: string }
        | undefined;
      if (!pr) {
        res.status(404).json({ error: 'Procurement request not found.' });
        return;
      }
      if (pr.status === 'closed' || pr.status === 'fulfilled') {
        res.status(400).json({ error: 'This procurement request is no longer accepting quotations.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const offered_quantity = Number(body.offered_quantity);
      const price_per_unit = Number(body.price_per_unit);
      if (Number.isNaN(offered_quantity) || offered_quantity <= 0 || Number.isNaN(price_per_unit) || price_per_unit <= 0) {
        res.status(400).json({ error: 'Offered quantity and price per unit must be positive numbers.' });
        return;
      }

      const farmerRow = db
        .prepare('SELECT full_name, district, state FROM users WHERE id = ?')
        .get(req.user!.sub) as { full_name: string; district: string; state: string };

      const ins = db
        .prepare(
          `INSERT INTO procurement_quotes (
            request_id, farmer_user_id, farmer_name, farm_district, farm_state,
            offered_quantity, offered_unit, price_per_unit, delivery_included, notes, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')`
        )
        .run(
          requestId,
          req.user!.sub,
          farmerRow.full_name,
          typeof body.farm_district === 'string' && body.farm_district.trim()
            ? body.farm_district.trim()
            : farmerRow.district || 'Mysuru',
          typeof body.farm_state === 'string' && body.farm_state.trim()
            ? body.farm_state.trim()
            : farmerRow.state || 'Karnataka',
          offered_quantity,
          typeof body.offered_unit === 'string' && body.offered_unit.trim() ? body.offered_unit.trim() : 'quintal',
          price_per_unit,
          body.delivery_included ? 1 : 0,
          typeof body.notes === 'string' ? body.notes.trim().slice(0, 800) : ''
        );

      const quote = db.prepare('SELECT * FROM procurement_quotes WHERE id = ?').get(Number(ins.lastInsertRowid));
      res.status(201).json({ message: 'Supply quotation submitted to company.', quote });
    }
  );

  app.patch('/api/procurement/quotes/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const quoteId = Number(req.params.id);
    const quote = db
      .prepare(
        `SELECT pq.*, pr.buyer_user_id
         FROM procurement_quotes pq
         JOIN procurement_requests pr ON pr.id = pq.request_id
         WHERE pq.id = ?`
      )
      .get(quoteId) as
      | { id: number; request_id: number; farmer_user_id: number; buyer_user_id: number | null; status: string }
      | undefined;

    if (!quote) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }

    const nextStatus = String((req.body as { status?: string }).status || '').trim();
    const isBuyerOrAdmin = req.user!.role === 'admin' || quote.buyer_user_id === req.user!.sub;
    const isFarmerOwner = quote.farmer_user_id === req.user!.sub;

    const buyerStatuses = new Set(['shortlisted', 'accepted', 'rejected', 'delivered']);
    if (isBuyerOrAdmin && buyerStatuses.has(nextStatus)) {
      db.prepare("UPDATE procurement_quotes SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
        nextStatus,
        quoteId
      );
      if (nextStatus === 'shortlisted') {
        db.prepare("UPDATE procurement_requests SET status = 'evaluating', updated_at = datetime('now') WHERE id = ? AND status = 'open'").run(
          quote.request_id
        );
      } else if (nextStatus === 'accepted') {
        db.prepare("UPDATE procurement_requests SET status = 'awarded', updated_at = datetime('now') WHERE id = ?").run(
          quote.request_id
        );
      } else if (nextStatus === 'delivered') {
        db.prepare("UPDATE procurement_requests SET status = 'fulfilled', updated_at = datetime('now') WHERE id = ?").run(
          quote.request_id
        );
      }
      const updated = db.prepare('SELECT * FROM procurement_quotes WHERE id = ?').get(quoteId);
      res.json({ message: `Quotation marked as ${nextStatus}.`, quote: updated });
      return;
    }

    if (isFarmerOwner && nextStatus === 'dispatched' && quote.status === 'accepted') {
      db.prepare("UPDATE procurement_quotes SET status = 'dispatched', updated_at = datetime('now') WHERE id = ?").run(
        quoteId
      );
      const updated = db.prepare('SELECT * FROM procurement_quotes WHERE id = ?').get(quoteId);
      res.json({ message: 'Dispatch status updated.', quote: updated });
      return;
    }

    res.status(403).json({ error: 'Not authorized to apply this quotation status transition.' });
  });

  // ---------------------------------------------------------------------------
  // 3. MARKETPLACE BUYER OFFERS & NEGOTIATION
  // ---------------------------------------------------------------------------

  app.get('/api/offers', requireAuth, (req: AuthedRequest, res: Response) => {
    let offers;
    if (req.user!.role === 'admin') {
      offers = db
        .prepare(
          `SELECT o.*, c.crop_name, c.price AS asking_price, c.price_unit AS asking_unit,
                  b.full_name AS buyer_name, f.full_name AS farmer_name, f.farm_name
           FROM marketplace_offers o
           JOIN crops c ON c.id = o.crop_id
           JOIN users b ON b.id = o.buyer_user_id
           JOIN users f ON f.id = o.farmer_user_id
           ORDER BY o.created_at DESC
           LIMIT 100`
        )
        .all();
    } else {
      offers = db
        .prepare(
          `SELECT o.*, c.crop_name, c.price AS asking_price, c.price_unit AS asking_unit,
                  b.full_name AS buyer_name, f.full_name AS farmer_name, f.farm_name
           FROM marketplace_offers o
           JOIN crops c ON c.id = o.crop_id
           JOIN users b ON b.id = o.buyer_user_id
           JOIN users f ON f.id = o.farmer_user_id
           WHERE o.buyer_user_id = ? OR o.farmer_user_id = ?
           ORDER BY o.created_at DESC
           LIMIT 100`
        )
        .all(req.user!.sub, req.user!.sub);
    }
    res.json({ offers });
  });

  app.post('/api/offers', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const cropId = Number(body.crop_id);
    const requestedQty = Number(body.requested_quantity);
    const offeredPrice = Number(body.offered_price);

    if (Number.isNaN(cropId) || Number.isNaN(requestedQty) || requestedQty <= 0 || Number.isNaN(offeredPrice) || offeredPrice <= 0) {
      res.status(400).json({ error: 'Valid crop, positive quantity, and positive offered price are required.' });
      return;
    }

    const crop = db.prepare('SELECT id, farmer_id, quantity_unit, price_unit FROM crops WHERE id = ?').get(cropId) as
      | { id: number; farmer_id: number; quantity_unit: string; price_unit: string }
      | undefined;

    if (!crop) {
      res.status(404).json({ error: 'Crop listing not found.' });
      return;
    }
    if (crop.farmer_id === req.user!.sub) {
      res.status(400).json({ error: 'You cannot submit a buyer offer on your own listing.' });
      return;
    }

    const ins = db
      .prepare(
        `INSERT INTO marketplace_offers (
          crop_id, buyer_user_id, farmer_user_id, requested_quantity, quantity_unit,
          offered_price, price_unit, delivery_preference, message, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      )
      .run(
        crop.id,
        req.user!.sub,
        crop.farmer_id,
        requestedQty,
        typeof body.quantity_unit === 'string' && body.quantity_unit.trim() ? body.quantity_unit.trim() : crop.quantity_unit,
        offeredPrice,
        typeof body.price_unit === 'string' && body.price_unit.trim() ? body.price_unit.trim() : crop.price_unit,
        typeof body.delivery_preference === 'string' && body.delivery_preference.trim() ? body.delivery_preference.trim() : 'pickup',
        typeof body.message === 'string' ? body.message.trim().slice(0, 800) : ''
      );

    const created = db.prepare('SELECT * FROM marketplace_offers WHERE id = ?').get(Number(ins.lastInsertRowid));
    res.status(201).json({ message: 'Offer submitted to farmer.', offer: created });
  });

  app.patch('/api/offers/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const offer = db.prepare('SELECT * FROM marketplace_offers WHERE id = ?').get(id) as
      | { id: number; farmer_user_id: number; buyer_user_id: number }
      | undefined;
    if (!offer) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && offer.farmer_user_id !== req.user!.sub) {
      res.status(403).json({ error: 'Only the listing farmer or an admin can update this offer.' });
      return;
    }
    const status = String((req.body as { status?: string }).status || '').trim();
    const valid = new Set(['accepted', 'countered', 'rejected', 'completed']);
    if (!valid.has(status)) {
      res.status(400).json({ error: 'Invalid offer status.' });
      return;
    }
    db.prepare("UPDATE marketplace_offers SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
    const updated = db.prepare('SELECT * FROM marketplace_offers WHERE id = ?').get(id);
    res.json({ message: `Offer marked as ${status}.`, offer: updated });
  });
}
