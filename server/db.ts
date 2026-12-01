import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { INDIA_STATES_AND_UTS, MAJOR_TALUKS_BY_DISTRICT } from './data/indiaDirectoryData.ts';
import { MASTER_19_CATEGORIES, buildMasterCropRecords } from './data/cropMasterTaxonomy.ts';

const rawDbPath = process.env.DATABASE_PATH?.trim() || path.resolve(process.cwd(), 'market.db');
const dbDir = path.dirname(rawDbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const dbPath = rawDbPath;
export const db = new DatabaseSync(rawDbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA temp_store = MEMORY;');
db.exec('PRAGMA cache_size = -32000;');
db.exec('PRAGMA mmap_size = 134217728;');
db.exec('PRAGMA busy_timeout = 5000;');

export function getDbHealthStats() {
  const started = process.hrtime.bigint();
  const ping = db.prepare('SELECT 1 AS ok').get() as { ok: number };
  const pingMs = Number((Number(process.hrtime.bigint() - started) / 1_000_000).toFixed(2));
  const journalModeRow = db.prepare('PRAGMA journal_mode;').get() as Record<string, unknown>;
  const journalMode = String(Object.values(journalModeRow || {})[0] || 'unknown');

  let fileSizeBytes = 0;
  let walSizeBytes = 0;
  try {
    fileSizeBytes = fs.statSync(rawDbPath).size;
  } catch {
    fileSizeBytes = 0;
  }
  try {
    walSizeBytes = fs.statSync(`${rawDbPath}-wal`).size;
  } catch {
    walSizeBytes = 0;
  }

  const counts = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM crops) AS crops,
        (SELECT COUNT(*) FROM market_prices) AS marketPrices,
        (SELECT COUNT(*) FROM enquiries) AS enquiries,
        (SELECT COUNT(*) FROM conversations) AS conversations`
    )
    .get() as Record<string, number>;

  return {
    connected: ping?.ok === 1,
    pingMs,
    journalMode,
    fileSizeMb: Number((fileSizeBytes / (1024 * 1024)).toFixed(2)),
    walSizeMb: Number((walSizeBytes / (1024 * 1024)).toFixed(2)),
    counts,
  };
}

export function checkpointDatabase(): void {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Best-effort checkpoint during shutdown
  }
}

export function createSafeDatabaseBackup(): { backupFile: string; sizeMb: number } {
  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupsDir, `market-backup-${stamp}.db`);
  // Safe parameterized-free filename generated strictly from ISO timestamp (no user input)
  const escaped = backupFile.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}';`);
  const sizeBytes = fs.existsSync(backupFile) ? fs.statSync(backupFile).size : 0;
  return {
    backupFile: path.basename(backupFile),
    sizeMb: Number((sizeBytes / (1024 * 1024)).toFixed(2)),
  };
}

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT,
      role TEXT NOT NULL CHECK(role IN ('farmer', 'consumer', 'admin')),
      farm_name TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      village TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT '',
      pincode TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS crops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      crop_name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      image_path TEXT NOT NULL,
      price REAL NOT NULL CHECK(price >= 0),
      price_unit TEXT NOT NULL DEFAULT 'kg',
      quantity REAL NOT NULL CHECK(quantity >= 0),
      quantity_unit TEXT NOT NULL DEFAULT 'kg',
      harvest_date TEXT NOT NULL,
      quality TEXT NOT NULL DEFAULT 'Grade A',
      village TEXT NOT NULL,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      availability_status TEXT NOT NULL DEFAULT 'available'
        CHECK(availability_status IN ('available', 'limited', 'unavailable', 'draft')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      consumer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      crop_id INTEGER NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
      requested_quantity REAL NOT NULL CHECK(requested_quantity > 0),
      quantity_unit TEXT NOT NULL DEFAULT 'kg',
      message TEXT NOT NULL,
      farmer_reply TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending', 'responded', 'resolved', 'declined')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS search_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      search_term TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_crops_farmer ON crops(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_crops_category ON crops(category);
    CREATE INDEX IF NOT EXISTS idx_crops_district ON crops(district);
    CREATE INDEX IF NOT EXISTS idx_crops_status ON crops(availability_status);
    CREATE INDEX IF NOT EXISTS idx_enquiries_consumer ON enquiries(consumer_id);
    CREATE INDEX IF NOT EXISTS idx_enquiries_farmer ON enquiries(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_enquiries_crop ON enquiries(crop_id);
    CREATE INDEX IF NOT EXISTS idx_search_logs_category ON search_logs(category);

    -- KRISHI SENSE AI Additive Intelligence Schema
    CREATE TABLE IF NOT EXISTS farmer_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      primary_district TEXT NOT NULL DEFAULT 'Mysuru',
      primary_state TEXT NOT NULL DEFAULT 'Karnataka',
      latitude REAL NOT NULL DEFAULT 12.2958,
      longitude REAL NOT NULL DEFAULT 76.6394,
      land_area_acres REAL NOT NULL DEFAULT 3.5,
      irrigation_type TEXT NOT NULL DEFAULT 'Canal & Borewell',
      primary_commodities TEXT NOT NULL DEFAULT 'Tomato,Onion,Ragi',
      firebase_uid TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS commodities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      local_name_kn TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      standard_unit TEXT NOT NULL DEFAULT 'quintal',
      perishability_days INTEGER NOT NULL DEFAULT 7,
      storage_cost_per_quintal_day REAL NOT NULL DEFAULT 18,
      spoilage_rate_per_day REAL NOT NULL DEFAULT 0.035,
      seasonality_peak_months TEXT NOT NULL DEFAULT '10,11,12',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mandis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      commission_pct REAL NOT NULL DEFAULT 2.0,
      loading_fee_per_quintal REAL NOT NULL DEFAULT 35,
      unloading_fee_per_quintal REAL NOT NULL DEFAULT 30,
      has_cold_storage INTEGER NOT NULL DEFAULT 0,
      enam_enabled INTEGER NOT NULL DEFAULT 1,
      trading_hours TEXT NOT NULL DEFAULT '06:00 - 14:00 IST',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS market_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
      mandi_id INTEGER NOT NULL REFERENCES mandis(id) ON DELETE CASCADE,
      observation_date TEXT NOT NULL,
      min_price REAL NOT NULL,
      max_price REAL NOT NULL,
      modal_price REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'quintal',
      price_per_kg REAL NOT NULL,
      grade TEXT NOT NULL DEFAULT 'FAQ',
      source TEXT NOT NULL,
      is_verified_live INTEGER NOT NULL DEFAULT 0,
      validation_status TEXT NOT NULL DEFAULT 'validated',
      freshness_label TEXT NOT NULL DEFAULT 'reference_baseline',
      retrieved_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(commodity_id, mandi_id, observation_date, grade)
    );

    CREATE TABLE IF NOT EXISTS market_arrivals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
      mandi_id INTEGER NOT NULL REFERENCES mandis(id) ON DELETE CASCADE,
      observation_date TEXT NOT NULL,
      arrival_tonnes REAL NOT NULL,
      source TEXT NOT NULL,
      retrieved_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(commodity_id, mandi_id, observation_date)
    );

    CREATE TABLE IF NOT EXISTS forecast_models (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      model_name TEXT NOT NULL,
      version TEXT NOT NULL,
      commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
      mandi_id INTEGER NOT NULL REFERENCES mandis(id) ON DELETE CASCADE,
      horizon_days INTEGER NOT NULL,
      train_samples INTEGER NOT NULL,
      val_samples INTEGER NOT NULL,
      test_samples INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      trained_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(model_name, version, commodity_id, mandi_id, horizon_days)
    );

    CREATE TABLE IF NOT EXISTS forecast_evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      model_id INTEGER NOT NULL REFERENCES forecast_models(id) ON DELETE CASCADE,
      mae REAL NOT NULL,
      rmse REAL NOT NULL,
      mape REAL NOT NULL,
      coverage_80 REAL NOT NULL,
      directional_accuracy REAL NOT NULL,
      evaluated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS forecasts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      model_id INTEGER NOT NULL REFERENCES forecast_models(id) ON DELETE CASCADE,
      commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
      mandi_id INTEGER NOT NULL REFERENCES mandis(id) ON DELETE CASCADE,
      target_date TEXT NOT NULL,
      predicted_price REAL NOT NULL,
      lower_bound REAL NOT NULL,
      upper_bound REAL NOT NULL,
      confidence_level REAL NOT NULL DEFAULT 0.8,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS weather_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      district TEXT NOT NULL,
      state TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      observation_time TEXT NOT NULL,
      temperature_c REAL NOT NULL,
      humidity_pct REAL NOT NULL,
      rainfall_mm REAL NOT NULL,
      wind_speed_kmh REAL NOT NULL,
      weather_code INTEGER NOT NULL DEFAULT 0,
      forecast_json TEXT NOT NULL DEFAULT '[]',
      source TEXT NOT NULL,
      is_verified_live INTEGER NOT NULL DEFAULT 1,
      retrieved_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      commodity_name TEXT NOT NULL,
      origin_district TEXT NOT NULL,
      recommended_mandi TEXT NOT NULL,
      estimated_net_return REAL NOT NULL,
      confidence_note TEXT NOT NULL,
      reasoning TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      commodity_name TEXT NOT NULL,
      mandi_name TEXT NOT NULL,
      quantity_quintal REAL NOT NULL,
      transport_cost REAL NOT NULL DEFAULT 0,
      loading_cost REAL NOT NULL DEFAULT 0,
      unloading_cost REAL NOT NULL DEFAULT 0,
      commission_cost REAL NOT NULL DEFAULT 0,
      packaging_cost REAL NOT NULL DEFAULT 0,
      other_cost REAL NOT NULL DEFAULT 0,
      gross_revenue REAL NOT NULL,
      net_return REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK(category IN ('price_alert', 'weather_risk', 'harvest_timing', 'opportunity', 'system')),
      severity TEXT NOT NULL DEFAULT 'info' CHECK(severity IN ('info', 'warning', 'critical')),
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      commodity_name TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT 'Mysuru',
      dedup_key TEXT NOT NULL UNIQUE,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS alert_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      commodity_name TEXT NOT NULL,
      district TEXT NOT NULL DEFAULT 'Mysuru',
      target_price_per_quintal REAL NOT NULL,
      direction TEXT NOT NULL DEFAULT 'above' CHECK(direction IN ('above', 'below')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      session_key TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      model_used TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      provenance_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS data_sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_key TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'healthy',
      mode TEXT NOT NULL DEFAULT 'reference_baseline',
      last_sync_at TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_key TEXT NOT NULL,
      status TEXT NOT NULL,
      records_processed INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      resource TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_market_prices_lookup ON market_prices(commodity_id, mandi_id, observation_date);
    CREATE INDEX IF NOT EXISTS idx_market_prices_date ON market_prices(observation_date);
    CREATE INDEX IF NOT EXISTS idx_market_prices_comp_date_mandi ON market_prices(commodity_id, observation_date DESC, mandi_id);
    CREATE INDEX IF NOT EXISTS idx_market_arrivals_lookup ON market_arrivals(commodity_id, mandi_id, observation_date);
    CREATE INDEX IF NOT EXISTS idx_weather_district ON weather_records(district, retrieved_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_crops_status_created ON crops(availability_status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_crops_category_status ON crops(category, availability_status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_conversations_session_created ON conversations(session_key, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_conversations_user_created ON conversations(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_recommendations_created ON recommendations(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_enquiries_farmer_status ON enquiries(farmer_id, status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_enquiries_consumer_created ON enquiries(consumer_id, created_at DESC);

    -- All-India Administrative Location Directory (LGD / IGOD reference)
    CREATE TABLE IF NOT EXISTS india_states (
      lgd_code TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      entity_type TEXT NOT NULL CHECK(entity_type IN ('State', 'Union Territory')),
      region TEXT NOT NULL DEFAULT 'India',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS india_districts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      state_lgd_code TEXT NOT NULL REFERENCES india_states(lgd_code) ON DELETE CASCADE,
      state_name TEXT NOT NULL,
      name TEXT NOT NULL,
      lgd_district_code TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      UNIQUE(state_lgd_code, name)
    );

    CREATE TABLE IF NOT EXISTS india_taluks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      district_id INTEGER NOT NULL REFERENCES india_districts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      UNIQUE(district_id, name)
    );

    -- All-India 19-Category Universal Crop & Commodity Taxonomy
    CREATE TABLE IF NOT EXISTS product_categories (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      domain TEXT NOT NULL DEFAULT 'Biological Crops',
      description TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 100,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS catalog_crops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category_slug TEXT NOT NULL REFERENCES product_categories(slug) ON DELETE RESTRICT,
      subcategory TEXT NOT NULL DEFAULT '',
      record_kind TEXT NOT NULL DEFAULT 'biological_crop'
        CHECK(record_kind IN ('biological_crop', 'planting_material', 'agroforestry_product', 'processed_commodity')),
      scientific_name TEXT NOT NULL DEFAULT '',
      kannada_name TEXT NOT NULL DEFAULT '',
      hindi_name TEXT NOT NULL DEFAULT '',
      aliases_json TEXT NOT NULL DEFAULT '[]',
      default_unit TEXT NOT NULL DEFAULT 'quintal',
      seasons TEXT NOT NULL DEFAULT 'Seasonal',
      suitable_states_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT NOT NULL DEFAULT '',
      image_status TEXT NOT NULL DEFAULT 'placeholder'
        CHECK(image_status IN ('verified_image', 'admin_approved', 'licensed_external', 'placeholder', 'missing_image')),
      source_crop_name TEXT NOT NULL DEFAULT '',
      market_commodity_mapping TEXT NOT NULL DEFAULT '',
      cultivation_guide_json TEXT NOT NULL DEFAULT '{}',
      source_reference TEXT NOT NULL DEFAULT 'e-NAM / ICAR Starting Reference Taxonomy',
      verification_status TEXT NOT NULL DEFAULT 'catalog_seeded'
        CHECK(verification_status IN ('verified_reference', 'catalog_seeded', 'needs_review')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS catalog_varieties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      crop_id INTEGER NOT NULL REFERENCES catalog_crops(id) ON DELETE CASCADE,
      variety_name TEXT NOT NULL,
      grade_notes TEXT NOT NULL DEFAULT 'FAQ / Grade A',
      UNIQUE(crop_id, variety_name)
    );

    -- Farmer-to-Company B2B Procurement Network
    CREATE TABLE IF NOT EXISTS procurement_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      company_name TEXT NOT NULL,
      buyer_type TEXT NOT NULL DEFAULT 'Food Processing',
      verification_tier TEXT NOT NULL DEFAULT 'registered_company'
        CHECK(verification_tier IN ('registered_company', 'verification_pending', 'verified_company', 'active_buyer')),
      commodity TEXT NOT NULL,
      category_slug TEXT NOT NULL DEFAULT 'vegetables',
      variety TEXT NOT NULL DEFAULT '',
      quality_grade TEXT NOT NULL DEFAULT 'Grade A / FAQ',
      quantity REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'quintal',
      target_min_price REAL NOT NULL DEFAULT 0,
      target_max_price REAL NOT NULL DEFAULT 0,
      delivery_state TEXT NOT NULL,
      delivery_district TEXT NOT NULL,
      required_by_date TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'evaluating', 'awarded', 'fulfilled', 'closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS procurement_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES procurement_requests(id) ON DELETE CASCADE,
      farmer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      farmer_name TEXT NOT NULL,
      farm_district TEXT NOT NULL,
      farm_state TEXT NOT NULL DEFAULT 'Karnataka',
      offered_quantity REAL NOT NULL,
      offered_unit TEXT NOT NULL DEFAULT 'quintal',
      price_per_unit REAL NOT NULL,
      delivery_included INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted', 'shortlisted', 'accepted', 'rejected', 'dispatched', 'delivered')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Marketplace Buyer Offers & Negotiation
    CREATE TABLE IF NOT EXISTS marketplace_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      crop_id INTEGER NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
      buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      farmer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requested_quantity REAL NOT NULL,
      quantity_unit TEXT NOT NULL DEFAULT 'kg',
      offered_price REAL NOT NULL,
      price_unit TEXT NOT NULL DEFAULT 'kg',
      delivery_preference TEXT NOT NULL DEFAULT 'pickup',
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'countered', 'rejected', 'completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_india_districts_state ON india_districts(state_lgd_code, name);
    CREATE INDEX IF NOT EXISTS idx_india_districts_name ON india_districts(name);
    CREATE INDEX IF NOT EXISTS idx_catalog_crops_cat ON catalog_crops(category_slug, name);
    CREATE INDEX IF NOT EXISTS idx_catalog_crops_name ON catalog_crops(name);
    CREATE INDEX IF NOT EXISTS idx_catalog_varieties_crop ON catalog_varieties(crop_id);
    CREATE INDEX IF NOT EXISTS idx_procurement_loc ON procurement_requests(status, delivery_state, delivery_district);
    CREATE INDEX IF NOT EXISTS idx_procurement_quotes_req ON procurement_quotes(request_id, status);
    CREATE INDEX IF NOT EXISTS idx_offers_crop ON marketplace_offers(crop_id, status);
    CREATE INDEX IF NOT EXISTS idx_offers_farmer ON marketplace_offers(farmer_user_id, created_at DESC);
  `);

  // Safe non-destructive column extensions on crops table
  const extraCropColumns = [
    "ALTER TABLE crops ADD COLUMN variety TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE crops ADD COLUMN grade TEXT NOT NULL DEFAULT 'Grade A'",
    "ALTER TABLE crops ADD COLUMN is_sowing_seed INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE crops ADD COLUMN seed_certification TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE crops ADD COLUMN delivery_mode TEXT NOT NULL DEFAULT 'pickup_or_delivery'",
  ];
  for (const stmt of extraCropColumns) {
    try {
      db.exec(stmt);
    } catch {
      // Column already exists
    }
  }

  seedInitialData();
  seedSearchLogs();
  seedKrishiIntelligenceData();
  seedAllIndiaDirectoryAndCatalog();
}

function seedSearchLogs(): void {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM search_logs').get() as { count: number };
  if (existing.count > 0) return;

  const insertSearch = db.prepare(
    'INSERT INTO search_logs (category, search_term, district) VALUES (?, ?, ?)'
  );
  const sampleSearches: Array<[string, string, string]> = [
    ['Vegetables', 'heirloom tomatoes', 'Satara'],
    ['Vegetables', 'red onions', 'Pune'],
    ['Vegetables', 'tomatoes', 'Satara'],
    ['Vegetables', 'organic tomatoes', 'Pune'],
    ['Vegetables', 'garlic', 'Mumbai'],
    ['Vegetables', 'fresh vegetables', 'Bengaluru'],
    ['Vegetables', 'salad onions', 'Pune'],
    ['Leafy Greens', 'spinach', 'Bengaluru'],
    ['Leafy Greens', 'tuscan kale', 'Bengaluru'],
    ['Leafy Greens', 'kale', 'Mandya'],
    ['Leafy Greens', 'baby spinach', 'Bengaluru'],
    ['Leafy Greens', 'organic greens', 'Mysuru'],
    ['Grains & Pulses', 'basmati rice', 'Jalandhar'],
    ['Grains & Pulses', 'sharbati wheat', 'Ludhiana'],
    ['Grains & Pulses', 'aged basmati', 'Chandigarh'],
    ['Grains & Pulses', 'whole wheat', 'Jalandhar'],
    ['Fruits', 'alphonso mangoes', 'Ratnagiri'],
    ['Fruits', 'mangoes', 'Pune'],
    ['Fruits', 'orchard mangoes', 'Mumbai'],
    ['Spices & Herbs', 'black pepper', 'Ratnagiri'],
    ['Spices & Herbs', 'fresh mint', 'Bengaluru'],
  ];

  for (const [cat, term, dist] of sampleSearches) {
    insertSearch.run(cat, term, dist);
  }
}

function seedInitialData(): void {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (countRow.count > 0) {
    return;
  }

  const insertUser = db.prepare(`
    INSERT INTO users (
      full_name, email, phone, password_hash, role, farm_name,
      address, village, district, state, pincode, avatar_url, is_active
    ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const f1 = Number(
    insertUser.run(
      'Ramesh Kulkarni',
      'ramesh@greenvalleyorchards.example',
      '+91 98230 44112',
      'farmer',
      'Green Valley Natural Farms',
      'Plot 14, Riverbank Road',
      'Panchgani',
      'Satara',
      'Maharashtra',
      '412805',
      '/src/assets/images/farmer_portrait_harvest_1795954539551.jpg'
    ).lastInsertRowid
  );

  const f2 = Number(
    insertUser.run(
      'Harpreet Singh Gill',
      'harpreet@doabaorganics.example',
      '+91 98140 77290',
      'farmer',
      'Doaba Heritage Grain Collective',
      'Khasra 82, Canal Link',
      'Nurmahal',
      'Jalandhar',
      'Punjab',
      '144039',
      ''
    ).lastInsertRowid
  );

  const f3 = Number(
    insertUser.run(
      'Lakshmi Narayana',
      'lakshmi@cauverygreens.example',
      '+91 94480 61823',
      'farmer',
      'Cauvery Basin Agro Growers',
      'Survey 29, East Meadow',
      'Srirangapatna',
      'Mandya',
      'Karnataka',
      '571438',
      ''
    ).lastInsertRowid
  );

  const f4 = Number(
    insertUser.run(
      'Meera Deshmukh',
      'meera@konkanorchards.example',
      '+91 97654 20391',
      'farmer',
      'Konkan Coastal Orchards',
      'Hillside Terrace 7',
      'Dapoli',
      'Ratnagiri',
      'Maharashtra',
      '415712',
      ''
    ).lastInsertRowid
  );

  const c1 = Number(
    insertUser.run(
      'Ananya Sharma',
      'ananya.sharma@freshbuyer.example',
      '+91 98201 55320',
      'consumer',
      '',
      '402 Parkview Residences',
      'Kothrud',
      'Pune',
      'Maharashtra',
      '411038',
      ''
    ).lastInsertRowid
  );

  const c2 = Number(
    insertUser.run(
      'Vikram Mehta',
      'vikram.mehta@kitchenco.example',
      '+91 99102 38471',
      'consumer',
      '',
      '18 Indiranagar 2nd Stage',
      'Indiranagar',
      'Bengaluru',
      'Karnataka',
      '560038',
      ''
    ).lastInsertRowid
  );

  const insertCrop = db.prepare(`
    INSERT INTO crops (
      farmer_id, crop_name, category, description, image_path,
      price, price_unit, quantity, quantity_unit, harvest_date,
      quality, village, district, state, availability_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const crop1 = Number(
    insertCrop.run(
      f1,
      'Vine-Ripened Heirloom Tomatoes',
      'Vegetables',
      'Sun-ripened heirloom tomatoes grown in mineral-rich volcanic loam using zero synthetic pesticides. Harvested at dawn for maximum sweetness and firm culinary texture.',
      '/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg',
      48,
      'kg',
      420,
      'kg',
      '2026-11-27',
      'Organic Grade A',
      'Panchgani',
      'Satara',
      'Maharashtra',
      'available'
    ).lastInsertRowid
  );

  const crop2 = Number(
    insertCrop.run(
      f2,
      'Aged Traditional Basmati Rice',
      'Grains & Pulses',
      'Twelve-month aged extra-long grain aromatic basmati rice cultivated in alluvial canal-irrigated fields. Naturally milled to retain delicate fragrance and non-sticky grain separation.',
      '/src/assets/images/crop_basmati_grains_1795954538550.jpg',
      115,
      'kg',
      18,
      'quintal',
      '2026-11-18',
      'Export Grade A+',
      'Nurmahal',
      'Jalandhar',
      'Punjab',
      'available'
    ).lastInsertRowid
  );

  const crop3 = Number(
    insertCrop.run(
      f3,
      'Tuscan Kale & Baby Spinach Bundles',
      'Leafy Greens',
      'Crisp morning-cut Tuscan lacinato kale, tender spinach, and culinary herbs bunched with natural twine. Pre-cooled within 45 minutes of harvest for restaurant and household kitchens.',
      '/src/assets/images/crop_fresh_greens_1795954538277.jpg',
      65,
      'kg',
      160,
      'kg',
      '2026-11-28',
      'Farm Fresh Certified',
      'Srirangapatna',
      'Mandya',
      'Karnataka',
      'available'
    ).lastInsertRowid
  );

  const crop4 = Number(
    insertCrop.run(
      f4,
      'Ratnagiri Orchard Mangoes & Stone Fruit',
      'Fruits',
      'Hand-picked orchard mangoes and early-season coastal stone fruits cured in natural paddy straw crates without carbide ripening. Rich aroma and balanced brix sweetness.',
      '/src/assets/images/crop_orchard_mangoes_1795954539327.jpg',
      190,
      'kg',
      95,
      'kg',
      '2026-11-26',
      'GI Tagged Grade A',
      'Dapoli',
      'Ratnagiri',
      'Maharashtra',
      'limited'
    ).lastInsertRowid
  );

  insertCrop.run(
    f2,
    'Sharbati Whole Golden Wheat',
    'Grains & Pulses',
    'High-protein stone-cleaned Sharbati wheat harvested from rain-fed winter plots. Ideal for traditional whole-grain flour milling with sweet nutty flavour.',
    '/src/assets/images/crop_basmati_grains_1795954538550.jpg',
    3400,
    'quintal',
    32,
    'quintal',
    '2026-11-12',
    'Grade A',
    'Nurmahal',
    'Jalandhar',
    'Punjab',
    'available'
  );

  insertCrop.run(
    f1,
    'Hilltop Red Salad Onions & Garlic',
    'Vegetables',
    'Cured red shallots and pungent hillside garlic bulbs dried naturally on bamboo racks for extended pantry shelf life.',
    '/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg',
    42,
    'kg',
    650,
    'kg',
    '2026-11-22',
    'Grade A',
    'Panchgani',
    'Satara',
    'Maharashtra',
    'available'
  );

  insertCrop.run(
    f3,
    'Fresh Coriander, Mint & Rosemary',
    'Spices & Herbs',
    'Aromatic herb bundles harvested daily from drip-irrigated raised beds. Packed in breathable crates for direct wholesale or retail pickup.',
    '/src/assets/images/crop_fresh_greens_1795954538277.jpg',
    85,
    'kg',
    45,
    'kg',
    '2026-11-29',
    'Organic Grade A',
    'Srirangapatna',
    'Mandya',
    'Karnataka',
    'limited'
  );

  insertCrop.run(
    f4,
    'Sun-Dried Konkan Black Pepper & Kokum',
    'Spices & Herbs',
    'Single-estate shade-grown Malabar peppercorn harvested at full berry maturity and sun-dried on clean slate terraces.',
    '/src/assets/images/crop_orchard_mangoes_1795954539327.jpg',
    620,
    'kg',
    70,
    'kg',
    '2026-11-15',
    'Estate Reserve',
    'Dapoli',
    'Ratnagiri',
    'Maharashtra',
    'available'
  );

  const insertEnquiry = db.prepare(`
    INSERT INTO enquiries (
      consumer_id, farmer_id, crop_id, requested_quantity,
      quantity_unit, message, farmer_reply, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertEnquiry.run(
    c1,
    f1,
    crop1,
    40,
    'kg',
    'Looking for 40 kg weekly supply of heirloom tomatoes for our neighborhood cooperative in Kothrud. Can we arrange Tuesday morning pickup?',
    'Yes, we harvest every Monday evening and can pack 40 kg in ventilated crates ready by 7:00 AM Tuesday.',
    'responded'
  );

  insertEnquiry.run(
    c2,
    f3,
    crop3,
    25,
    'kg',
    'Interested in 25 kg of Tuscan kale and spinach bundles for our farm-to-table kitchen in Bengaluru. Please share transport options.',
    '',
    'pending'
  );

  insertEnquiry.run(
    c1,
    f4,
    crop4,
    15,
    'kg',
    'Would like to reserve 15 kg of orchard mangoes for a family gathering this weekend.',
    'Reserved 15 kg crate from Batch #14. Confirmed for Saturday dispatch.',
    'resolved'
  );
}

function seedKrishiIntelligenceData(): void {
  // 1. Seed Data Sources registry
  const upsertSource = db.prepare(`
    INSERT OR IGNORE INTO data_sources (provider_key, display_name, category, status, mode, last_sync_at, notes)
    VALUES (?, ?, ?, 'healthy', ?, datetime('now'), ?)
  `);
  upsertSource.run(
    'agmarknet_data_gov',
    'AGMARKNET / data.gov.in Market Feed',
    'MarketProvider',
    process.env.DATA_GOV_API_KEY?.trim() ? 'verified_live' : 'reference_baseline',
    process.env.DATA_GOV_API_KEY?.trim()
      ? 'Official data.gov.in API key detected; ready for daily Karnataka mandi sync.'
      : 'Operating transparently on Mysuru & Karnataka APMC Reference Historical Baseline (set DATA_GOV_API_KEY for live daily sync).'
  );
  upsertSource.run(
    'weather_open_meteo',
    'Open-Meteo Meteorological Feed',
    'WeatherProvider',
    'verified_live',
    'Live verified weather observations & 7-day numerical forecasts for Karnataka coordinates.'
  );
  upsertSource.run(
    'enam_reference',
    'e-NAM Karnataka Mandi Directory',
    'GovernmentDataProvider',
    'reference_baseline',
    'Structured APMC coordinates, fee schedules, and e-NAM status for southern Karnataka.'
  );
  upsertSource.run(
    'google_maps_geospatial',
    'Google Maps Platform Routes & Geocoding',
    'GeospatialProvider',
    'verified_live',
    'Real road corridors and mandi spatial overlays via @vis.gl/react-google-maps.'
  );
  upsertSource.run(
    'farmer_marketplace_db',
    'Farmer Listings & Portfolio Ledger',
    'FarmerDataProvider',
    'verified_live',
    'Direct farmer crop inventory, enquiries, and Firestore-synced portfolios.'
  );

  // 2. Ensure Mysuru showcase farmer & crop exist without disturbing original data
  const mysuruFarmer = db
    .prepare("SELECT id FROM users WHERE email = 'siddharth@mysuruagro.example'")
    .get() as { id: number } | undefined;
  if (!mysuruFarmer) {
    const mfId = Number(
      db
        .prepare(
          `INSERT INTO users (
            full_name, email, phone, password_hash, role, farm_name,
            address, village, district, state, pincode, avatar_url, is_active
          ) VALUES (?, ?, ?, NULL, 'farmer', ?, ?, ?, 'Mysuru', 'Karnataka', '570008', '', 1)`
        )
        .run(
          'Siddharth Gowda',
          'siddharth@mysuruagro.example',
          '+91 98451 22914',
          'Chamundi Foothills Collective',
          'Survey 41, Bandipalya Link Road',
          'Hinkal',
        ).lastInsertRowid
    );

    db.prepare(
      `INSERT INTO crops (
        farmer_id, crop_name, category, description, image_path,
        price, price_unit, quantity, quantity_unit, harvest_date,
        quality, village, district, state, availability_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      mfId,
      'Mysuru Nanjanagudu Rasabale Banana & Farm Tomatoes',
      'Fruits',
      'Locally cultivated Mysuru basin produce harvested at optimal maturity near Bandipalya APMC corridor for wholesale and direct buyer pickup.',
      '/src/assets/images/crop_orchard_mangoes_1795954539327.jpg',
      62,
      'kg',
      380,
      'kg',
      '2026-11-29',
      'GI Heritage Grade A',
      'Hinkal',
      'Mysuru',
      'Karnataka',
      'available'
    );
  }

  // 3. Seed Commodities
  const existingCommodities = db
    .prepare('SELECT COUNT(*) AS count FROM commodities')
    .get() as { count: number };

  if (existingCommodities.count === 0) {
    const insertCommodity = db.prepare(`
      INSERT INTO commodities (
        name, local_name_kn, category, standard_unit, perishability_days,
        storage_cost_per_quintal_day, spoilage_rate_per_day, seasonality_peak_months
      ) VALUES (?, ?, ?, 'quintal', ?, ?, ?, ?)
    `);

    const commoditiesSeed: Array<[string, string, string, number, number, number, string]> = [
      ['Tomato', 'ಟೊಮೆಟೊ', 'Vegetables', 5, 24, 0.045, '10,11,12,1'],
      ['Onion', 'ಈರುಳ್ಳಿ', 'Vegetables', 28, 12, 0.012, '11,12,1,2'],
      ['Potato', 'ಆಲೂಗಡ್ಡೆ', 'Vegetables', 25, 14, 0.014, '1,2,3,11'],
      ['Ragi', 'ರಾಗಿ', 'Grains & Pulses', 180, 6, 0.002, '11,12,1'],
      ['Paddy', 'ಭತ್ತ', 'Grains & Pulses', 150, 7, 0.003, '11,12,5'],
      ['Banana', 'ಬಾಳೆಹಣ್ಣು', 'Fruits', 6, 22, 0.042, '9,10,11,12'],
      ['Turmeric', 'ಅರಿಶಿನ', 'Spices & Herbs', 240, 8, 0.002, '2,3,4'],
      ['Coconut', 'ತೆಂಗಿನಕಾಯಿ', 'Fruits', 45, 10, 0.006, '3,4,5,10'],
    ];

    for (const c of commoditiesSeed) {
      insertCommodity.run(...c);
    }
  }

  // 4. Seed Mysuru & Karnataka APMCs
  const existingMandis = db
    .prepare('SELECT COUNT(*) AS count FROM mandis')
    .get() as { count: number };

  if (existingMandis.count === 0) {
    const insertMandi = db.prepare(`
      INSERT INTO mandis (
        name, code, district, state, latitude, longitude,
        commission_pct, loading_fee_per_quintal, unloading_fee_per_quintal,
        has_cold_storage, enam_enabled, trading_hours
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const mandisSeed: Array<
      [string, string, string, string, number, number, number, number, number, number, number, string]
    > = [
      ['Mysuru Bandipalya APMC', 'KA-MYS-01', 'Mysuru', 'Karnataka', 12.2486, 76.6491, 2.0, 35, 30, 1, 1, '05:30 - 14:00 IST'],
      ['Nanjangud APMC', 'KA-MYS-02', 'Mysuru', 'Karnataka', 12.1194, 76.6806, 1.8, 30, 28, 0, 1, '06:00 - 13:30 IST'],
      ['Hunsur APMC', 'KA-MYS-03', 'Mysuru', 'Karnataka', 12.3071, 76.2886, 1.8, 30, 28, 0, 1, '06:30 - 13:30 IST'],
      ['K.R. Nagar APMC', 'KA-MYS-04', 'Mysuru', 'Karnataka', 12.4414, 76.3822, 1.75, 28, 25, 0, 1, '06:30 - 13:00 IST'],
      ['Mandya APMC', 'KA-MDY-01', 'Mandya', 'Karnataka', 12.5218, 76.8951, 2.0, 32, 30, 1, 1, '06:00 - 14:00 IST'],
      ['Maddur APMC', 'KA-MDY-02', 'Mandya', 'Karnataka', 12.5842, 77.0439, 1.9, 32, 28, 0, 1, '06:00 - 13:30 IST'],
      ['Chamarajanagar APMC', 'KA-CMN-01', 'Chamarajanagar', 'Karnataka', 11.9261, 76.9437, 1.75, 28, 26, 0, 1, '06:30 - 13:30 IST'],
      ['Hassan APMC', 'KA-HSN-01', 'Hassan', 'Karnataka', 13.0068, 76.1004, 2.0, 34, 30, 1, 1, '06:00 - 14:00 IST'],
      ['Bengaluru Yeshwanthpur APMC', 'KA-BLR-01', 'Bengaluru', 'Karnataka', 13.0285, 77.5409, 2.5, 48, 42, 1, 1, '04:30 - 15:00 IST'],
    ];

    for (const m of mandisSeed) {
      insertMandi.run(...m);
    }
  }

  // 5. Seed 60-day traceable Reference Historical Baseline prices & arrivals
  const existingPrices = db
    .prepare('SELECT COUNT(*) AS count FROM market_prices')
    .get() as { count: number };

  if (existingPrices.count === 0) {
    const commodities = db
      .prepare('SELECT id, name FROM commodities ORDER BY id ASC')
      .all() as Array<{ id: number; name: string }>;
    const mandis = db
      .prepare('SELECT id, name, district FROM mandis ORDER BY id ASC')
      .all() as Array<{ id: number; name: string; district: string }>;

    const basePriceMap: Record<string, { base: number; vol: number; trend: number; arrBase: number }> = {
      Tomato: { base: 2450, vol: 260, trend: 6.8, arrBase: 82 },
      Onion: { base: 3150, vol: 210, trend: 4.5, arrBase: 110 },
      Potato: { base: 2180, vol: 120, trend: 2.1, arrBase: 74 },
      Ragi: { base: 3890, vol: 95, trend: 3.2, arrBase: 55 },
      Paddy: { base: 2420, vol: 80, trend: 2.6, arrBase: 135 },
      Banana: { base: 3350, vol: 190, trend: 5.4, arrBase: 64 },
      Turmeric: { base: 13400, vol: 420, trend: 14.0, arrBase: 28 },
      Coconut: { base: 3600, vol: 130, trend: 3.8, arrBase: 90 },
    };

    const mandiPremiumMap: Record<string, number> = {
      'Bengaluru Yeshwanthpur APMC': 1.13,
      'Mysuru Bandipalya APMC': 1.03,
      'Mandya APMC': 1.01,
      'Hassan APMC': 0.99,
      'Maddur APMC': 1.02,
      'Nanjangud APMC': 0.97,
      'Chamarajanagar APMC': 0.96,
      'Hunsur APMC': 0.98,
      'K.R. Nagar APMC': 0.95,
    };

    const insertPrice = db.prepare(`
      INSERT OR IGNORE INTO market_prices (
        commodity_id, mandi_id, observation_date, min_price, max_price, modal_price,
        unit, price_per_kg, grade, source, is_verified_live, validation_status, freshness_label
      ) VALUES (?, ?, ?, ?, ?, ?, 'quintal', ?, 'FAQ', 'AGMARKNET Reference Baseline (Demo Dataset)', 0, 'validated', 'reference_baseline')
    `);

    const insertArrival = db.prepare(`
      INSERT OR IGNORE INTO market_arrivals (
        commodity_id, mandi_id, observation_date, arrival_tonnes, source
      ) VALUES (?, ?, ?, ?, 'AGMARKNET Reference Baseline (Demo Dataset)')
    `);

    const today = new Date();
    const totalDays = 60;

    db.exec('BEGIN TRANSACTION;');
    try {
      for (let cIdx = 0; cIdx < commodities.length; cIdx++) {
        const comm = commodities[cIdx];
        const profile = basePriceMap[comm.name] || { base: 2500, vol: 150, trend: 2, arrBase: 60 };

        for (let mIdx = 0; mIdx < mandis.length; mIdx++) {
          const mandi = mandis[mIdx];
          const premium = mandiPremiumMap[mandi.name] || 1.0;

          for (let d = totalDays - 1; d >= 0; d--) {
            const dt = new Date(today.getTime() - d * 86400 * 1000);
            const dateStr = dt.toISOString().slice(0, 10);
            const t = totalDays - 1 - d;

            // Deterministic seasonal + weekly auction cycle + mandi-specific supply wave (no random drift across restarts)
            const weeklyWave = Math.sin((2 * Math.PI * (t + mIdx)) / 7) * (profile.vol * 0.42);
            const mediumWave = Math.cos((2 * Math.PI * (t + cIdx * 3)) / 21) * (profile.vol * 0.58);
            const drift = t * profile.trend;
            const rawModal = (profile.base + drift + weeklyWave + mediumWave) * premium;
            const modalPrice = Math.max(400, Math.round(rawModal / 10) * 10);
            const spread = Math.round(modalPrice * 0.085);
            const minPrice = Math.max(200, modalPrice - spread);
            const maxPrice = modalPrice + spread;
            const pricePerKg = Number((modalPrice / 100).toFixed(2));

            // Arrivals inversely correlated with price wave
            const arrivalScale = mandi.district === 'Bengaluru' ? 2.1 : mandi.district === 'Mysuru' ? 1.25 : 0.85;
            const arrivalTonnes = Number(
              Math.max(
                6,
                profile.arrBase * arrivalScale * (1 - (weeklyWave + mediumWave) / (profile.base * 1.6))
              ).toFixed(1)
            );

            insertPrice.run(comm.id, mandi.id, dateStr, minPrice, maxPrice, modalPrice, pricePerKg);
            insertArrival.run(comm.id, mandi.id, dateStr, arrivalTonnes);
          }
        }
      }
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }

    db.prepare(
      `INSERT INTO sync_logs (provider_key, status, records_processed, duration_ms, message)
       VALUES ('agmarknet_data_gov', 'baseline_seeded', ?, 42, 'Initialized 60-day Karnataka/Mysuru APMC Reference Baseline dataset')`
    ).run(commodities.length * mandis.length * totalDays);
  }
}

export function seedAllIndiaDirectoryAndCatalog(): {
  statesLoaded: number;
  utsLoaded: number;
  districtsLoaded: number;
  categoriesLoaded: number;
  cropsLoaded: number;
  varietiesLoaded: number;
} {
  const existingStates = db.prepare('SELECT COUNT(*) AS count FROM india_states').get() as { count: number };
  if (existingStates.count < 36) {
    const insState = db.prepare(
      `INSERT OR IGNORE INTO india_states (lgd_code, name, entity_type, region) VALUES (?, ?, ?, ?)`
    );
    const insDist = db.prepare(
      `INSERT OR IGNORE INTO india_districts (state_lgd_code, state_name, name, lgd_district_code) VALUES (?, ?, ?, ?)`
    );
    const getDistId = db.prepare(
      `SELECT id FROM india_districts WHERE state_lgd_code = ? AND name = ?`
    );
    const insTaluk = db.prepare(
      `INSERT OR IGNORE INTO india_taluks (district_id, name) VALUES (?, ?)`
    );

    db.exec('BEGIN TRANSACTION;');
    try {
      for (const st of INDIA_STATES_AND_UTS) {
        insState.run(st.lgdCode, st.name, st.type, st.region);
        st.districts.forEach((distName, idx) => {
          const distCode = `${st.lgdCode}${String(idx + 1).padStart(2, '0')}`;
          insDist.run(st.lgdCode, st.name, distName, distCode);
          const taluks = MAJOR_TALUKS_BY_DISTRICT[distName];
          if (taluks && taluks.length > 0) {
            const row = getDistId.get(st.lgdCode, distName) as { id: number } | undefined;
            if (row) {
              for (const tName of taluks) {
                insTaluk.run(row.id, tName);
              }
            }
          }
        });
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  const existingCats = db.prepare('SELECT COUNT(*) AS count FROM product_categories').get() as { count: number };
  if (existingCats.count < MASTER_19_CATEGORIES.length) {
    const insCat = db.prepare(
      `INSERT OR IGNORE INTO product_categories (slug, name, domain, description, display_order) VALUES (?, ?, ?, ?, ?)`
    );
    db.exec('BEGIN TRANSACTION;');
    try {
      for (const cat of MASTER_19_CATEGORIES) {
        insCat.run(cat.slug, cat.name, cat.domain, cat.description, cat.displayOrder);
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  const masterCrops = buildMasterCropRecords();
  const existingCrops = db.prepare('SELECT COUNT(*) AS count FROM catalog_crops').get() as { count: number };
  if (existingCrops.count < masterCrops.length) {
    const insCrop = db.prepare(`
      INSERT OR IGNORE INTO catalog_crops (
        slug, name, category_slug, subcategory, record_kind, scientific_name,
        kannada_name, hindi_name, aliases_json, default_unit, seasons,
        suitable_states_json, image_url, image_status, source_crop_name,
        market_commodity_mapping, cultivation_guide_json, source_reference, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const getCropId = db.prepare('SELECT id FROM catalog_crops WHERE slug = ?');
    const insVar = db.prepare(
      'INSERT OR IGNORE INTO catalog_varieties (crop_id, variety_name) VALUES (?, ?)'
    );

    db.exec('BEGIN TRANSACTION;');
    try {
      for (const c of masterCrops) {
        insCrop.run(
          c.slug,
          c.name,
          c.categorySlug,
          c.subcategory,
          c.recordKind,
          c.scientificName,
          c.kannadaName,
          c.hindiName,
          JSON.stringify(c.aliases),
          c.defaultUnit,
          c.seasons,
          JSON.stringify(c.suitableStates),
          c.imageUrl,
          c.imageStatus,
          c.sourceCropName,
          c.marketCommodityMapping,
          JSON.stringify(c.cultivationGuide || {}),
          c.sourceReference,
          c.verificationStatus
        );
        const row = getCropId.get(c.slug) as { id: number } | undefined;
        if (row && c.varieties.length > 0) {
          for (const v of c.varieties) {
            insVar.run(row.id, v);
          }
        }
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  const statesCount = (db.prepare("SELECT COUNT(*) AS c FROM india_states WHERE entity_type = 'State'").get() as { c: number }).c;
  const utsCount = (db.prepare("SELECT COUNT(*) AS c FROM india_states WHERE entity_type = 'Union Territory'").get() as { c: number }).c;
  const districtsCount = (db.prepare('SELECT COUNT(*) AS c FROM india_districts').get() as { c: number }).c;
  const categoriesCount = (db.prepare('SELECT COUNT(*) AS c FROM product_categories').get() as { c: number }).c;
  const cropsCount = (db.prepare('SELECT COUNT(*) AS c FROM catalog_crops').get() as { c: number }).c;
  const varietiesCount = (db.prepare('SELECT COUNT(*) AS c FROM catalog_varieties').get() as { c: number }).c;

  return {
    statesLoaded: statesCount,
    utsLoaded: utsCount,
    districtsLoaded: districtsCount,
    categoriesLoaded: categoriesCount,
    cropsLoaded: cropsCount,
    varietiesLoaded: varietiesCount,
  };
}


