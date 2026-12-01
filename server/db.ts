import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const rawDbPath = process.env.DATABASE_PATH?.trim() || path.resolve(process.cwd(), 'market.db');
const dbDir = path.dirname(rawDbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db = new DatabaseSync(rawDbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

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
  `);

  seedInitialData();
  seedSearchLogs();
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
