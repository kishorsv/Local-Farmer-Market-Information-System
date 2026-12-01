/**
 * KRISHI SENSE AI — Master 19-Category India Crop & Commodity Taxonomy
 * Hierarchical Model:
 *   Domain -> Category (19) -> Subcategory -> Biological Crop / Planting Material / Processed Commodity
 *   -> Varieties -> Regional Names (EN/KN/HI/Aliases) -> Cultivation Guide -> Market Mapping -> Completeness
 *
 * IMPORTANT: Starting reference taxonomy derived from e-NAM & ICAR public lists;
 * not a claim that every Indian species or cultivar has been enumerated.
 * Admins can add/edit categories, crops, and varieties without code changes.
 */

export type RecordKind =
  | 'biological_crop'
  | 'planting_material'
  | 'agroforestry_product'
  | 'processed_commodity';

export type ImageStatus =
  | 'verified_image'
  | 'admin_approved'
  | 'licensed_external'
  | 'placeholder'
  | 'missing_image';

export interface MasterCategory {
  slug: string;
  name: string;
  domain: 'Biological Crops' | 'Planting Materials' | 'Agroforestry & Tree Products' | 'Processed & Market Products';
  description: string;
  displayOrder: number;
}

export interface CompactCropInput {
  name: string;
  sub: string;
  sci?: string;
  kn?: string;
  hi?: string;
  aliases?: string[];
  vars?: string[];
  unit?: string;
  seasons?: string;
  states?: string[];
  img?: string;
  srcCrop?: string; // For processed commodities linked to biological crop
  guide?: {
    climate: string;
    soil: string;
    soilPh: string;
    tempC: string;
    water: string;
    sowing: string;
    pests: string;
    harvest: string;
    storage: string;
    source: string;
    refUrl: string;
  };
  marketMap?: string; // Official AGMARKNET / e-NAM commodity mapping
}

export interface NormalizedCropRecord {
  slug: string;
  name: string;
  categorySlug: string;
  subcategory: string;
  recordKind: RecordKind;
  scientificName: string;
  kannadaName: string;
  hindiName: string;
  aliases: string[];
  varieties: string[];
  defaultUnit: string;
  seasons: string;
  suitableStates: string[];
  imageUrl: string;
  imageStatus: ImageStatus;
  sourceCropName: string;
  marketCommodityMapping: string;
  cultivationGuide: CompactCropInput['guide'] | null;
  sourceReference: string;
  verificationStatus: 'verified_reference' | 'catalog_seeded' | 'needs_review';
}

export const MASTER_19_CATEGORIES: MasterCategory[] = [
  { slug: 'cereals-millets', name: 'Cereals & Millets', domain: 'Biological Crops', description: 'Paddy, rice, wheat, barley, maize, sorghum, pearl millet, ragi, and nutri-cereals', displayOrder: 1 },
  { slug: 'pulses-legumes', name: 'Pulses & Legumes', domain: 'Biological Crops', description: 'Pigeon pea, chickpea, green gram, black gram, lentil, horse gram, cowpea, and beans', displayOrder: 2 },
  { slug: 'vegetables', name: 'Vegetables', domain: 'Biological Crops', description: 'Fruiting, root/tuber, bulb, leafy, brassica, pod, mushroom, and specialty vegetables', displayOrder: 3 },
  { slug: 'fruits', name: 'Fruits', domain: 'Biological Crops', description: 'Major orchard, tropical/exotic, regional indigenous fruits, banana and mango cultivars', displayOrder: 4 },
  { slug: 'oilseeds', name: 'Oilseeds', domain: 'Biological Crops', description: 'Groundnut, soybean, sunflower, mustard, sesame, castor, linseed, and oil-bearing seeds', displayOrder: 5 },
  { slug: 'spices-condiments', name: 'Spices & Condiments', domain: 'Biological Crops', description: 'Turmeric, ginger, pepper, cardamom, chillies, cumin, coriander, saffron, and culinary spices', displayOrder: 6 },
  { slug: 'fibre-crops', name: 'Fibre Crops', domain: 'Biological Crops', description: 'Cotton, jute, mesta, sunn hemp, flax, ramie, sisal, and natural plant fibres', displayOrder: 7 },
  { slug: 'sugar-starch', name: 'Sugar & Starch Crops', domain: 'Biological Crops', description: 'Sugarcane, sugar beet, sweet sorghum, cassava, sago palm, and starch tubers', displayOrder: 8 },
  { slug: 'plantation-crops', name: 'Plantation Crops', domain: 'Biological Crops', description: 'Tea, coffee, coconut, arecanut, cashew, cocoa, rubber, oil palm, and betel vine', displayOrder: 9 },
  { slug: 'flowers-ornamentals', name: 'Flowers & Ornamentals', domain: 'Biological Crops', description: 'Cut flowers, loose garland flowers, orchids, jasmine, marigold, rose, and floriculture', displayOrder: 10 },
  { slug: 'medicinal-plants', name: 'Medicinal Plants', domain: 'Biological Crops', description: 'Ashwagandha, tulsi, aloe vera, shatavari, isabgol, brahmi, neem, and Ayurvedic herbs', displayOrder: 11 },
  { slug: 'aromatic-crops', name: 'Aromatic Crops', domain: 'Biological Crops', description: 'Lemongrass, citronella, palmarosa, vetiver, mint, lavender, davana, and essential-oil crops', displayOrder: 12 },
  { slug: 'fodder-forage', name: 'Fodder & Forage', domain: 'Biological Crops', description: 'Hybrid napier, berseem, lucerne, fodder maize/sorghum, guinea grass, and livestock forage', displayOrder: 13 },
  { slug: 'green-manure', name: 'Green Manure', domain: 'Biological Crops', description: 'Dhaincha, sunn hemp, sesbania, glyricidia, cover crops, and nitrogen-fixing legumes', displayOrder: 14 },
  { slug: 'nuts-dry-fruits', name: 'Nuts & Dry Fruits', domain: 'Biological Crops', description: 'Almond, cashew nut, walnut, pistachio, chironji, raisins, dates, and dried orchard fruits', displayOrder: 15 },
  { slug: 'agroforestry', name: 'Agroforestry', domain: 'Agroforestry & Tree Products', description: 'Tree-based timber and forest produce (requires applicable legal/source compliance)', displayOrder: 16 },
  { slug: 'aquatic-crops', name: 'Aquatic Crops', domain: 'Biological Crops', description: 'Wetland crops including makhana, water chestnut, lotus, water spinach, and azolla (distinct from aquaculture)', displayOrder: 17 },
  { slug: 'seeds-nursery', name: 'Seeds & Nursery', domain: 'Planting Materials', description: 'Certified sowing seeds, grafted saplings, tissue culture plants, and seedlings (distinct from food-grade)', displayOrder: 18 },
  { slug: 'processed-commodities', name: 'Processed Commodities', domain: 'Processed & Market Products', description: 'Value-added agricultural products (jaggery, flours, cold-pressed oils, spice powders) linked to source crops', displayOrder: 19 },
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const RAW_TAXONOMY: Record<string, { kind: RecordKind; items: CompactCropInput[] }> = {
  'cereals-millets': {
    kind: 'biological_crop',
    items: [
      {
        name: 'Rice / Paddy',
        sub: 'Major Cereals',
        sci: 'Oryza sativa',
        kn: 'ಭತ್ತ / ಅಕ್ಕಿ',
        hi: 'धान / चावल',
        aliases: ['paddy', 'rice', 'dhan', 'chawal', 'bhatta', 'akki'],
        vars: ['Basmati Rice', 'Sona Masuri Rice', 'Ponni Rice', 'Black Rice (Chakhao)', 'Red Rice', 'Brown Rice', 'Mushk Budji Rice', 'Katarni Rice', 'Jaya Rice', 'IR64 Rice'],
        unit: 'quintal',
        seasons: 'Kharif & Rabi',
        states: ['Karnataka', 'Punjab', 'West Bengal', 'Uttar Pradesh', 'Andhra Pradesh', 'Tamil Nadu', 'Telangana', 'Odisha'],
        img: '/src/assets/images/crop_basmati_grains_1795954538550.jpg',
        marketMap: 'Paddy',
        guide: {
          climate: 'Warm humid tropical/subtropical climate',
          soil: 'Clayey loam and alluvial soils with good water retention',
          soilPh: '5.5 – 6.8',
          tempC: '20°C – 35°C',
          water: '1,100 – 1,400 mm (transplanted); 800 mm under SRI',
          sowing: 'Kharif: June–July; Rabi/Summer: Dec–Jan. Transplant 21–25 day seedlings at 20×15 cm.',
          pests: 'Stem borer, brown planthopper (BPH), blast, bacterial leaf blight — monitor via pheromone traps & IPM.',
          harvest: 'Harvest at 80–85% straw-colored panicles (20–22% grain moisture); dry to 12–14% before storage.',
          storage: 'Store clean dry paddy in aerated moisture-proof gunny/hermetic bags at <14% moisture.',
          source: 'ICAR-NRRI / UAS Bengaluru Package of Practices',
          refUrl: 'https://icar-nrri.in/',
        },
      },
      {
        name: 'Wheat',
        sub: 'Major Cereals',
        sci: 'Triticum aestivum',
        kn: 'ಗೋಧಿ',
        hi: 'गेहूँ',
        aliases: ['gehu', 'godhi', 'durum wheat', 'sharbati'],
        vars: ['Durum Wheat (T. durum)', 'Sharbati', 'HD-2967', 'Lokwan', 'Khapli Emmer'],
        unit: 'quintal',
        seasons: 'Rabi',
        states: ['Uttar Pradesh', 'Madhya Pradesh', 'Punjab', 'Haryana', 'Rajasthan', 'Bihar', 'Karnataka'],
        marketMap: 'Wheat',
        guide: {
          climate: 'Cool dry winter during vegetative phase; warm dry weather at grain filling',
          soil: 'Well-drained fertile loam and clay loam',
          soilPh: '6.0 – 7.5',
          tempC: '10°C – 25°C',
          water: '450 – 650 mm (4–6 critical irrigations starting at CRI stage 21 DAS)',
          sowing: 'Optimal window: Nov 1–25. Seed rate 100 kg/ha at 20–22.5 cm row spacing.',
          pests: 'Yellow/brown rust, aphids, termites — prefer rust-resistant ICAR varieties.',
          harvest: 'Harvest when grain moisture drops to 14–16% and culms turn golden yellow.',
          storage: 'Sun-dry to <12% moisture and store in clean, rodent-proof bins.',
          source: 'ICAR-IIWBR Karnal Advisories',
          refUrl: 'https://iiwbr.icar.gov.in/',
        },
      },
      { name: 'Barley', sub: 'Major Cereals', sci: 'Hordeum vulgare', kn: 'ಬಾರ್ಲಿ', hi: 'जौ', aliases: ['jau'], vars: ['Malting Grade', 'Feed Grade', 'Hulless'], unit: 'quintal', seasons: 'Rabi', states: ['Rajasthan', 'Uttar Pradesh', 'Madhya Pradesh', 'Haryana'], marketMap: 'Barley' },
      { name: 'Maize / Corn', sub: 'Coarse Cereals', sci: 'Zea mays', kn: 'ಮೆಕ್ಕೆಜೋಳ', hi: 'मक्का', aliases: ['makka', 'corn', 'mekkejola'], vars: ['Yellow Hybrid', 'Sweet Corn', 'Baby Corn', 'Popcorn', 'Quality Protein Maize'], unit: 'quintal', seasons: 'Kharif, Rabi & Zaid', states: ['Karnataka', 'Madhya Pradesh', 'Maharashtra', 'Bihar', 'Telangana', 'Tamil Nadu'], marketMap: 'Maize' },
      { name: 'Sorghum / Jowar', sub: 'Millets', sci: 'Sorghum bicolor', kn: 'ಜೋಳ', hi: 'ज्वार', aliases: ['jowar', 'jola'], vars: ['Maldandi (M 35-1)', 'CSH-16', 'White Jowar', 'Yellow Jowar'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Maharashtra', 'Karnataka', 'Rajasthan', 'Tamil Nadu'], marketMap: 'Jowar' },
      { name: 'Pearl Millet / Bajra', sub: 'Millets', sci: 'Pennisetum glaucum', kn: 'ಸಜ್ಜೆ', hi: 'बाजरा', aliases: ['bajra', 'sajje'], vars: ['Desi Bajra', 'HHB-67 Improved', 'ICTP-8203'], unit: 'quintal', seasons: 'Kharif', states: ['Rajasthan', 'Uttar Pradesh', 'Haryana', 'Gujarat', 'Maharashtra'], marketMap: 'Bajra' },
      {
        name: 'Finger Millet / Ragi',
        sub: 'Nutri-Millets',
        sci: 'Eleusine coracana',
        kn: 'ರಾಗಿ',
        hi: 'रागी / मंडुआ',
        aliases: ['ragi', 'nachni', 'mandua'],
        vars: ['GPU-28', 'ML-365', 'Indaf-5', 'KMR-301'],
        unit: 'quintal',
        seasons: 'Kharif & Summer',
        states: ['Karnataka', 'Tamil Nadu', 'Uttarakhand', 'Maharashtra', 'Andhra Pradesh'],
        marketMap: 'Ragi',
        guide: {
          climate: 'Hardy tropical rainfed crop thriving in semi-arid regions',
          soil: 'Red loamy, sandy loam, and black soils with good drainage',
          soilPh: '5.0 – 8.2',
          tempC: '20°C – 32°C',
          water: '500 – 750 mm rainfall; highly drought tolerant',
          sowing: 'Kharif: July–Aug. Line sow or transplant at 22.5×10 cm; seed rate 5–10 kg/ha.',
          pests: 'Neck & finger blast (use GPU-28 tolerant cultivar), pink stem borer.',
          harvest: 'Harvest 110–120 DAS when earheads turn brown and grains feel hard.',
          storage: 'Ragi stores exceptionally well for 2–3 years in dry airtight containers at <11% moisture.',
          source: 'UAS Bengaluru & ICAR-IIMR',
          refUrl: 'https://www.millets.res.in/',
        },
      },
      { name: 'Foxtail Millet', sub: 'Small Millets', sci: 'Setaria italica', kn: 'ನವಣೆ', hi: 'कंगनी', aliases: ['navane', 'kangni', 'korra'], vars: ['SIA-3085', 'HMT-100-1'], unit: 'quintal', seasons: 'Kharif', states: ['Karnataka', 'Andhra Pradesh', 'Telangana', 'Tamil Nadu'] },
      { name: 'Little Millet', sub: 'Small Millets', sci: 'Panicum sumatrense', kn: 'ಸಾಮೆ', hi: 'कुटकी', aliases: ['same', 'kutki', 'samai'], vars: ['OLM-203', 'DHLM-36-3'], unit: 'quintal', seasons: 'Kharif', states: ['Karnataka', 'Madhya Pradesh', 'Odisha', 'Tamil Nadu'] },
      { name: 'Kodo Millet', sub: 'Small Millets', sci: 'Paspalum scrobiculatum', kn: 'ಹಾರಕ', hi: 'कोदो', aliases: ['haraka', 'kodo', 'varagu'], vars: ['RK-390-25', 'TNAU-86'], unit: 'quintal', seasons: 'Kharif', states: ['Madhya Pradesh', 'Chhattisgarh', 'Karnataka', 'Tamil Nadu'] },
      { name: 'Proso Millet', sub: 'Small Millets', sci: 'Panicum miliaceum', kn: 'ಬರಗು', hi: 'चेना', aliases: ['baragu', 'chena', 'panivaragu'], vars: ['TNAU-151', 'GPUP-21'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Karnataka', 'Bihar', 'Maharashtra', 'Tamil Nadu'] },
      { name: 'Barnyard Millet', sub: 'Small Millets', sci: 'Echinochloa frumentacea', kn: 'ಊದಲು', hi: 'साँवा / झंगोरा', aliases: ['oodalu', 'sanwa', 'jhangora'], vars: ['VL-207', 'DHBM-93-3'], unit: 'quintal', seasons: 'Kharif', states: ['Uttarakhand', 'Tamil Nadu', 'Karnataka', 'Madhya Pradesh'] },
      { name: 'Browntop Millet', sub: 'Small Millets', sci: 'Urochloa ramosa', kn: 'ಕೊರಲೆ', hi: 'हरी कंगनी', aliases: ['korale', 'andukorralu'], vars: ['Local Korale'], unit: 'quintal', seasons: 'Kharif', states: ['Karnataka', 'Andhra Pradesh'] },
      { name: 'Buckwheat', sub: 'Pseudocereals', sci: 'Fagopyrum esculentum', kn: 'ಬಕ್‌ವೀಟ್', hi: 'कुट्टू', aliases: ['kuttu'], vars: ['Himpriya', 'VL-7'], unit: 'quintal', seasons: 'Kharif (Hills)', states: ['Himachal Pradesh', 'Uttarakhand', 'Jammu and Kashmir', 'Sikkim'] },
      { name: 'Amaranth / Rajgira', sub: 'Pseudocereals', sci: 'Amaranthus cruentus', kn: 'ರಾಜಗಿರಿ', hi: 'राजगीरा / रामदाना', aliases: ['rajgira', 'ramdana'], vars: ['Suvarna', 'Annapurna'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Karnataka', 'Maharashtra', 'Gujarat', 'Uttarakhand'] },
      { name: 'Oats', sub: 'Temperate Cereals', sci: 'Avena sativa', kn: 'ಓಟ್ಸ್', hi: 'जई', aliases: ['jai'], vars: ['Kent', 'JHO-822'], unit: 'quintal', seasons: 'Rabi', states: ['Punjab', 'Haryana', 'Uttar Pradesh', 'Himachal Pradesh'] },
      { name: "Job's Tears", sub: 'Regional Grains', sci: 'Coix lacryma-jobi', kn: 'ಮಣಿಧಾನ್ಯ', hi: 'गरहेडुआ', aliases: ['adlay', 'coix'], vars: ['Local Hill Landrace'], unit: 'quintal', seasons: 'Kharif', states: ['Nagaland', 'Manipur', 'Meghalaya', 'Arunachal Pradesh'] },
      { name: 'Triticale', sub: 'Hybrid Cereals', sci: '× Triticosecale', kn: 'ಟ್ರಿಟಿಕೇಲ್', hi: 'ट्रिटिकेल', aliases: ['wheat-rye hybrid'], vars: ['TL-2908'], unit: 'quintal', seasons: 'Rabi', states: ['Himachal Pradesh', 'Punjab', 'Uttarakhand'] },
      { name: 'Rye', sub: 'Temperate Cereals', sci: 'Secale cereale', kn: 'ರೈ ಧಾನ್ಯ', hi: 'राई अनाज', aliases: ['cereal rye'], vars: ['Highland Rye'], unit: 'quintal', seasons: 'Rabi', states: ['Himachal Pradesh', 'Ladakh', 'Jammu and Kashmir'] },
      { name: 'Quinoa', sub: 'Pseudocereals', sci: 'Chenopodium quinoa', kn: 'ಕ್ವಿನೋವಾ', hi: 'क्विनोआ', aliases: ['white quinoa', 'red quinoa'], vars: ['White Quinoa', 'Red Quinoa'], unit: 'quintal', seasons: 'Rabi', states: ['Andhra Pradesh', 'Rajasthan', 'Karnataka', 'Telangana'] },
    ],
  },

  'pulses-legumes': {
    kind: 'biological_crop',
    items: [
      { name: 'Pigeon Pea / Tur / Arhar', sub: 'Major Pulses', sci: 'Cajanus cajan', kn: 'ತೊಗರಿ', hi: 'अरहर / तूर', aliases: ['tur', 'toor', 'arhar', 'togari'], vars: ['TS-3R (Kalaburagi)', 'Maruti (ICP-8863)', 'BSMR-736', 'White Tur'], unit: 'quintal', seasons: 'Kharif', states: ['Karnataka', 'Maharashtra', 'Madhya Pradesh', 'Uttar Pradesh', 'Gujarat'], marketMap: 'Tur' },
      { name: 'Bengal Gram / Chickpea / Chana', sub: 'Major Pulses', sci: 'Cicer arietinum', kn: 'ಕಡಲೆಕಾಳು', hi: 'चना', aliases: ['chana', 'gram', 'kadalekalu'], vars: ['Desi Chana', 'Kabuli Chana', 'Annigeri-1', 'JG-11'], unit: 'quintal', seasons: 'Rabi', states: ['Madhya Pradesh', 'Maharashtra', 'Rajasthan', 'Karnataka', 'Uttar Pradesh'], marketMap: 'Bengal Gram' },
      { name: 'Green Gram / Moong', sub: 'Major Pulses', sci: 'Vigna radiata', kn: 'ಹೆಸರುಕಾಳು', hi: 'मूँग', aliases: ['moong', 'hesarukalu'], vars: ['IPM-2-3', 'SML-668', 'Shiny Green'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Rajasthan', 'Karnataka', 'Maharashtra', 'Madhya Pradesh', 'Odisha'], marketMap: 'Moong' },
      { name: 'Black Gram / Urad', sub: 'Major Pulses', sci: 'Vigna mungo', kn: 'ಉದ್ದು', hi: 'उड़द', aliases: ['urad', 'uddu'], vars: ['TAU-1', 'LBG-752', 'PU-31'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Madhya Pradesh', 'Uttar Pradesh', 'Andhra Pradesh', 'Tamil Nadu', 'Karnataka'], marketMap: 'Urad' },
      { name: 'Red Lentil / Masoor', sub: 'Major Pulses', sci: 'Lens culinaris', kn: 'ಮಸೂರ್ ಬೇಳೆ', hi: 'मसूर', aliases: ['masoor', 'lentil'], vars: ['PL-406', 'IPL-316', 'Bold Masoor'], unit: 'quintal', seasons: 'Rabi', states: ['Madhya Pradesh', 'Uttar Pradesh', 'Bihar', 'West Bengal'], marketMap: 'Masoor' },
      { name: 'Horse Gram / Kulthi', sub: 'Dryland Pulses', sci: 'Macrotyloma uniflorum', kn: 'ಹುರುಳಿ', hi: 'कुलथी', aliases: ['kulthi', 'huruli'], vars: ['PHG-9', 'CRIDA-18R'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Odisha'] },
      { name: 'Cowpea / Lobia', sub: 'Pulses', sci: 'Vigna unguiculata', kn: 'ಅಲಸಂದೆ', hi: 'लोबिया', aliases: ['lobia', 'alasande', 'chawli'], vars: ['C-152', 'KBC-9', 'Pusa Komal'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Karnataka', 'Rajasthan', 'Gujarat', 'Maharashtra'] },
      { name: 'Moth Bean', sub: 'Arid Pulses', sci: 'Vigna aconitifolia', kn: 'ಮಟ್ಕಿ', hi: 'मोठ', aliases: ['matki', 'moth'], vars: ['RMO-40', 'CAZRI Moth-2'], unit: 'quintal', seasons: 'Kharif', states: ['Rajasthan', 'Gujarat', 'Maharashtra'] },
      { name: 'Peas (Field, Garden, White & Dry)', sub: 'Peas', sci: 'Pisum sativum', kn: 'ಬಟಾಣಿ', hi: 'मटर', aliases: ['matar', 'batani', 'field pea', 'garden pea', 'white peas', 'dry peas'], vars: ['Field Pea', 'Garden Pea (Arkel)', 'White Peas', 'Dry Peas'], unit: 'quintal', seasons: 'Rabi', states: ['Uttar Pradesh', 'Madhya Pradesh', 'Punjab', 'Himachal Pradesh', 'Jharkhand'] },
      { name: 'Kidney Bean / Rajma', sub: 'Beans', sci: 'Phaseolus vulgaris', kn: 'ರಾಜ್ಮಾ', hi: 'राजमा', aliases: ['rajma', 'chitra rajma', 'french bean dry'], vars: ['Jammu Red', 'Chitra Rajma', 'PDR-14'], unit: 'quintal', seasons: 'Kharif (Hills) & Rabi', states: ['Jammu and Kashmir', 'Himachal Pradesh', 'Uttarakhand', 'Maharashtra'] },
      { name: 'Hyacinth Bean / Avarekalu', sub: 'Regional Beans', sci: 'Lablab purpureus', kn: 'ಅವರೆಕಾಳು', hi: 'सेम', aliases: ['avarekalu', 'sem', 'wal', 'field bean'], vars: ['HA-3', 'HA-4', 'Local Mani Avare'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Karnataka', 'Tamil Nadu', 'Maharashtra', 'Gujarat'] },
      { name: 'Lima Bean', sub: 'Beans', sci: 'Phaseolus lunatus', kn: 'ಡಬಲ್ ಬೀನ್ಸ್', hi: 'सेम फली', aliases: ['double beans'], vars: ['Bush Lima', 'Pole Lima'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Maharashtra', 'Karnataka', 'Tamil Nadu'] },
      { name: 'Broad Bean', sub: 'Beans', sci: 'Vicia faba', kn: 'ಚಪ್ಪರದವರೆ', hi: 'बाकला', aliases: ['bakla', 'fava bean'], vars: ['Pusa Sumeet'], unit: 'quintal', seasons: 'Rabi', states: ['Bihar', 'Uttar Pradesh', 'Manipur', 'Himachal Pradesh'] },
      { name: 'Rice Bean', sub: 'Regional Pulses', sci: 'Vigna umbellata', kn: 'ಅಕ್ಕಿ ಬೀನ್ಸ್', hi: 'नवरंगी दाल', aliases: ['navrangi', 'rbl'], vars: ['RBL-1', 'PRR-2'], unit: 'quintal', seasons: 'Kharif', states: ['Uttarakhand', 'Manipur', 'Nagaland', 'Meghalaya'] },
      { name: 'Winged Bean', sub: 'Regional Beans', sci: 'Psophocarpus tetragonolobus', kn: 'ರೆಕ್ಕೆ ಅವರೆ', hi: 'चौकोर सेम', aliases: ['goa bean'], vars: ['AKWB-1'], unit: 'kg', seasons: 'Kharif', states: ['Goa', 'Kerala', 'Assam', 'Manipur'] },
      { name: 'Grass Pea / Khesari', sub: 'Pulses', sci: 'Lathyrus sativus', kn: 'ಕೇಸರಿ ಬೇಳೆ', hi: 'खेसारी', aliases: ['khesari', 'teora'], vars: ['Ratan (Bio L-212 low-ODAP)', 'Prateek'], unit: 'quintal', seasons: 'Rabi', states: ['Chhattisgarh', 'Bihar', 'West Bengal', 'Madhya Pradesh'] },
      { name: 'Bambara Groundnut', sub: 'Legumes', sci: 'Vigna subterranea', kn: 'ಬಂಬಾರ ಶೇಂಗಾ', hi: 'बंबारा मूँगफली', aliases: ['earth pea'], vars: ['Regional Selection'], unit: 'quintal', seasons: 'Kharif', states: ['Odisha', 'Jharkhand', 'Andhra Pradesh'] },
      { name: 'Velvet Bean', sub: 'Legumes', sci: 'Mucuna pruriens', kn: 'ನಸುಗುನ್ನಿ', hi: 'कौंच', aliases: ['kaunch', 'mucuna'], vars: ['Arka Dhanvantari', 'Arka Ashwini'], unit: 'quintal', seasons: 'Kharif', states: ['Karnataka', 'Madhya Pradesh', 'Kerala'] },
      { name: 'Cluster Bean / Guar', sub: 'Industrial Legumes', sci: 'Cyamopsis tetragonoloba', kn: 'ಗೋರಿಕಾಯಿ', hi: 'ग्वार', aliases: ['guar', 'gawar', 'gorikayi'], vars: ['RGC-936', 'HG-563', 'Pusa Navbahar'], unit: 'quintal', seasons: 'Kharif', states: ['Rajasthan', 'Haryana', 'Gujarat', 'Karnataka'] },
    ],
  },

  vegetables: {
    kind: 'biological_crop',
    items: [
      // A. Fruiting Vegetables
      {
        name: 'Tomato',
        sub: 'Fruiting Vegetables',
        sci: 'Solanum lycopersicum',
        kn: 'ಟೊಮೆಟೊ',
        hi: 'टमाटर',
        aliases: ['tamatar', 'nati tomato', 'hybrid tomato'],
        vars: ['Arka Rakshak', 'Arka Samrat', 'Nati Local', 'Hybrid Saaho', 'Heirloom'],
        unit: 'quintal',
        seasons: 'Year-round (Kharif, Rabi, Summer)',
        states: ['Karnataka', 'Andhra Pradesh', 'Madhya Pradesh', 'Maharashtra', 'Gujarat', 'Odisha'],
        img: '/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg',
        marketMap: 'Tomato',
        guide: {
          climate: 'Warm sunny climate; extreme heat (>38°C) reduces fruit set',
          soil: 'Well-drained sandy loam to rich clay loam with organic matter',
          soilPh: '6.0 – 7.0',
          tempC: '18°C – 30°C',
          water: 'Drip irrigation 400–600 mm; avoid erratic watering to prevent blossom-end rot',
          sowing: 'Transplant 25-day seedlings on raised beds at 90×45 cm with staking and mulching.',
          pests: 'Early/late blight, tomato leaf curl virus (whitefly vector), fruit borer (Tuta absoluta).',
          harvest: 'Harvest at breaker to pink stage for distant mandis (Bengaluru/Mysuru), red-ripe for local markets.',
          storage: 'Sort into ventilated plastic crates; cool to 12–15°C to extend shelf life 7–10 days.',
          source: 'ICAR-IIHR Hessaraghatta Bengaluru',
          refUrl: 'https://www.iihr.res.in/',
        },
      },
      { name: 'Brinjal / Eggplant', sub: 'Fruiting Vegetables', sci: 'Solanum melongena', kn: 'ಬದನೆಕಾಯಿ', hi: 'बैंगन', aliases: ['baingan', 'eggplant', 'badanekayi', 'mattigulla'], vars: ['Mattigulla GI', 'Purple Round', 'Green Long', 'Arka Harshitha'], unit: 'quintal', seasons: 'Year-round', states: ['West Bengal', 'Odisha', 'Gujarat', 'Karnataka', 'Bihar'], marketMap: 'Brinjal' },
      { name: 'Chilli (Green & Red Fresh)', sub: 'Fruiting Vegetables', sci: 'Capsicum annuum', kn: 'ಮೆಣಸಿನಕಾಯಿ', hi: 'मिर्च', aliases: ['green chilli', 'red chilli', 'hari mirch', 'mirchi'], vars: ['G4', 'Teja S17', 'Byadagi', 'Arka Meghana'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Andhra Pradesh', 'Telangana', 'Karnataka', 'Madhya Pradesh', 'Maharashtra'], marketMap: 'Green Chilli' },
      { name: 'Capsicum / Bell Pepper', sub: 'Fruiting Vegetables', sci: 'Capsicum annuum var. grossum', kn: 'ದೊಣ್ಣ ಮೆಣಸಿನಕಾಯಿ', hi: 'शिमला मिर्च', aliases: ['bell pepper', 'sweet pepper', 'shimla mirch'], vars: ['Green Indra', 'Red Bomby', 'Yellow Orobelle'], unit: 'quintal', seasons: 'Rabi & Polyhouse Year-round', states: ['Karnataka', 'Himachal Pradesh', 'Maharashtra', 'Haryana'], marketMap: 'Capsicum' },
      { name: 'Okra / Bhindi', sub: 'Fruiting Vegetables', sci: 'Abelmoschus esculentus', kn: 'ಬೆಂಡೆಕಾಯಿ', hi: 'भिंडी', aliases: ['bhindi', 'ladies finger', 'bendekayi'], vars: ['Arka Anamika', 'Kashi Kranti', 'Hybrid Green'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Gujarat', 'West Bengal', 'Bihar', 'Karnataka', 'Maharashtra'], marketMap: 'Bhindi' },
      { name: 'Cucumber', sub: 'Fruiting Vegetables', sci: 'Cucumis sativus', kn: 'ಸೌತೆಕಾಯಿ', hi: 'खीरा', aliases: ['kheera', 'soutekayi'], vars: ['Green Long', 'Mangalore Southe', 'Polyhouse Seedless'], unit: 'quintal', seasons: 'Summer & Kharif', states: ['Karnataka', 'Haryana', 'Madhya Pradesh', 'Andhra Pradesh'], marketMap: 'Cucumber' },
      { name: 'Gherkin', sub: 'Fruiting Vegetables', sci: 'Cucumis sativus', kn: 'ಘರ್ಕಿನ್', hi: 'घर्किन', aliases: ['pickling cucumber'], vars: ['Ajax', 'Calypso'], unit: 'quintal', seasons: 'Year-round (Contract Export)', states: ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh'] },
      { name: 'Ivy Gourd', sub: 'Fruiting Vegetables', sci: 'Coccinia grandis', kn: 'ತೊಂಡೆಕಾಯಿ', hi: 'कुंदरू', aliases: ['tindora', 'kundru', 'tondekayi'], vars: ['Sulabha', 'Arka Neelachal Sabuja'], unit: 'quintal', seasons: 'Perennial', states: ['Karnataka', 'Maharashtra', 'Gujarat', 'Kerala'] },
      { name: 'Pointed Gourd', sub: 'Fruiting Vegetables', sci: 'Trichosanthes dioica', kn: 'ಪರ್ವಲ್', hi: 'परवल', aliases: ['parwal', 'potol'], vars: ['Swarna Rekha', 'Swarna Alaukik'], unit: 'quintal', seasons: 'Summer & Kharif', states: ['Bihar', 'West Bengal', 'Uttar Pradesh', 'Odisha'] },
      { name: 'Bitter Gourd', sub: 'Fruiting Vegetables', sci: 'Momordica charantia', kn: 'ಹಾಗಲಕಾಯಿ', hi: 'करेला', aliases: ['karela', 'hagalakayi'], vars: ['Arka Harit', 'Pusa Do Mausami', 'White Local'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Karnataka', 'Maharashtra', 'Uttar Pradesh', 'Bihar'] },
      { name: 'Bottle Gourd', sub: 'Fruiting Vegetables', sci: 'Lagenaria siceraria', kn: 'ಸೋರೆಕಾಯಿ', hi: 'लौकी', aliases: ['lauki', 'dudhi', 'sorekayi'], vars: ['Arka Bahar', 'Pusa Naveen'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Uttar Pradesh', 'Bihar', 'Maharashtra', 'Karnataka'] },
      { name: 'Ridge Gourd', sub: 'Fruiting Vegetables', sci: 'Luffa acutangula', kn: 'ಹೀರೆಕಾಯಿ', hi: 'तोरई', aliases: ['turai', 'heerekayi'], vars: ['Arka Prasan', 'Arka Sumeet'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Karnataka', 'Andhra Pradesh', 'Maharashtra', 'Tamil Nadu'] },
      { name: 'Sponge Gourd', sub: 'Fruiting Vegetables', sci: 'Luffa cylindrica', kn: 'ತುಪ್ಪದ ಹೀರೆಕಾಯಿ', hi: 'गिलकी / नेनुआ', aliases: ['gilki', 'nenua'], vars: ['Pusa Chikni', 'Kashi Divya'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Uttar Pradesh', 'Bihar', 'Madhya Pradesh'] },
      { name: 'Snake Gourd', sub: 'Fruiting Vegetables', sci: 'Trichosanthes cucumerina', kn: 'ಪಡವಲಕಾಯಿ', hi: 'चिचिंडा', aliases: ['padavalakayi', 'chichinda'], vars: ['KAUM-1', 'CO-2'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Kerala', 'Tamil Nadu', 'Karnataka'] },
      { name: 'Ash Gourd / Safed Petha', sub: 'Fruiting Vegetables', sci: 'Benincasa hispida', kn: 'ಬೂದು ಕುಂಬಳಕಾಯಿ', hi: 'सफेद पेठा', aliases: ['petha', 'winter melon', 'budu kumbalakayi'], vars: ['Kashi Dhawal', 'CO-2'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Uttar Pradesh', 'Tamil Nadu', 'Karnataka', 'Kerala'] },
      { name: 'Pumpkin', sub: 'Fruiting Vegetables', sci: 'Cucurbita moschata', kn: 'ಸಿಹಿ ಕುಂಬಳಕಾಯಿ', hi: 'कद्दू', aliases: ['kaddu', 'kumbalakayi'], vars: ['Arka Suryamukhi', 'Arka Chandan'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['Odisha', 'Madhya Pradesh', 'Uttar Pradesh', 'Karnataka'] },
      { name: 'Round Gourd / Tinda', sub: 'Fruiting Vegetables', sci: 'Praecitrullus fistulosus', kn: 'ಟಿಂಡಾ', hi: 'टिंडा', aliases: ['tinda', 'apple gourd'], vars: ['Arka Tinda', 'Punjab Tinda-1'], unit: 'quintal', seasons: 'Summer & Kharif', states: ['Punjab', 'Rajasthan', 'Haryana', 'Uttar Pradesh'] },
      { name: 'Zucchini', sub: 'Fruiting Vegetables', sci: 'Cucurbita pepo', kn: 'ಜುಕಿನಿ', hi: 'जुकिनी', aliases: ['courgette'], vars: ['Green Zucchini', 'Yellow Zucchini'], unit: 'kg', seasons: 'Rabi & Cool Hills', states: ['Karnataka', 'Maharashtra', 'Himachal Pradesh'] },
      { name: 'Chayote / Chow Chow', sub: 'Fruiting Vegetables', sci: 'Sechium edule', kn: 'ಸೀಮೆ ಬದನೆಕಾಯಿ', hi: 'स्क्वाश', aliases: ['chow chow', 'seeme badanekayi', 'iskus'], vars: ['Green Smooth', 'Light Green'], unit: 'quintal', seasons: 'Perennial Hills', states: ['Karnataka', 'Tamil Nadu', 'Sikkim', 'West Bengal'] },
      // B. Root & Tuber Vegetables
      { name: 'Potato', sub: 'Root & Tuber Vegetables', sci: 'Solanum tuberosum', kn: 'ಆಲೂಗಡ್ಡೆ', hi: 'आलू', aliases: ['aloo', 'batata', 'alugadde'], vars: ['Kufri Jyoti', 'Kufri Pukhraj', 'Kufri Chipsona-1', 'Kufri Bahar'], unit: 'quintal', seasons: 'Rabi & Kharif (Hassan/Hills)', states: ['Uttar Pradesh', 'West Bengal', 'Bihar', 'Gujarat', 'Karnataka', 'Punjab'], marketMap: 'Potato' },
      { name: 'Sweet Potato', sub: 'Root & Tuber Vegetables', sci: 'Ipomoea batatas', kn: 'ಗೆಣಸು', hi: 'शकरकंद', aliases: ['shakarkand', 'genasu'], vars: ['Sree Arun', 'Sree Bhadra', 'Orange Flesh'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Odisha', 'Kerala', 'West Bengal', 'Karnataka'] },
      { name: 'Tapioca / Cassava', sub: 'Root & Tuber Vegetables', sci: 'Manihot esculenta', kn: 'ಮರಗೆಣಸು', hi: 'साबूदाना कंद', aliases: ['cassava', 'maragenasu', 'kappa'], vars: ['Sree Jaya', 'H-226', 'Mulluvadi'], unit: 'quintal', seasons: 'Annual (8–10 months)', states: ['Tamil Nadu', 'Kerala', 'Andhra Pradesh', 'Nagaland'] },
      { name: 'Carrot', sub: 'Root & Tuber Vegetables', sci: 'Daucus carota', kn: 'ಕ್ಯಾರೆಟ್', hi: 'गाजर', aliases: ['gajar', 'purple carrot'], vars: ['Ooty Orange', 'Nantes', 'Kuroda', 'Purple Carrot (Pusa Asita)'], unit: 'quintal', seasons: 'Rabi & Hills Year-round', states: ['Haryana', 'Punjab', 'Tamil Nadu', 'Karnataka', 'Uttar Pradesh'] },
      { name: 'Radish', sub: 'Root & Tuber Vegetables', sci: 'Raphanus sativus', kn: 'ಮೂಲಂಗಿ', hi: 'मूली', aliases: ['mooli', 'mulangi'], vars: ['Pusa Chetki', 'Japanese White', 'Arka Nishant'], unit: 'quintal', seasons: 'Year-round', states: ['West Bengal', 'Haryana', 'Punjab', 'Karnataka'] },
      { name: 'Beetroot', sub: 'Root & Tuber Vegetables', sci: 'Beta vulgaris', kn: 'ಬೀಟ್‌ರೂಟ್', hi: 'चुकंदर', aliases: ['chukandar'], vars: ['Crimson Globe', 'Detroit Dark Red'], unit: 'quintal', seasons: 'Rabi & Cool Plateau', states: ['Karnataka', 'Tamil Nadu', 'Maharashtra', 'Haryana'] },
      { name: 'Turnip', sub: 'Root & Tuber Vegetables', sci: 'Brassica rapa', kn: 'ನವಿಲುಕೋಸು ಮೂಲ', hi: 'शलजम', aliases: ['shalgam'], vars: ['Purple Top White Globe', 'Pusa Sweti'], unit: 'quintal', seasons: 'Rabi', states: ['Punjab', 'Himachal Pradesh', 'Jammu and Kashmir', 'Uttar Pradesh'] },
      { name: 'Elephant Foot Yam / Suran', sub: 'Root & Tuber Vegetables', sci: 'Amorphophallus paeoniifolius', kn: 'ಸುವರ್ಣಗಡ್ಡೆ', hi: 'सूरन / जिमीकंद', aliases: ['suran', 'jimikand', 'suvarnagadde', 'yam'], vars: ['Gajendra', 'Sree Padma'], unit: 'quintal', seasons: 'Annual', states: ['Andhra Pradesh', 'Kerala', 'West Bengal', 'Bihar', 'Karnataka'] },
      { name: 'Lesser Yam & Greater Yam', sub: 'Root & Tuber Vegetables', sci: 'Dioscorea alata', kn: 'ಹೆಗ್ಗಣಸು', hi: 'रतालू', aliases: ['ratalu', 'kachil'], vars: ['Sree Keerthi', 'Sree Latha'], unit: 'quintal', seasons: 'Kharif', states: ['Kerala', 'Odisha', 'Tamil Nadu', 'Assam'] },
      { name: 'Colocasia / Taro', sub: 'Root & Tuber Vegetables', sci: 'Colocasia esculenta', kn: 'ಕೆಸುವಿನ ಗಡ್ಡೆ', hi: 'अरबी', aliases: ['arbi', 'taro', 'kesuvina gadde'], vars: ['Muktakeshi', 'Sree Rashmi'], unit: 'quintal', seasons: 'Kharif', states: ['Uttar Pradesh', 'Bihar', 'Kerala', 'Karnataka'] },
      { name: 'Arrowroot', sub: 'Root & Tuber Vegetables', sci: 'Maranta arundinacea', kn: 'ಕೂವೆ ಹಿಟ್ಟು ಗಡ್ಡೆ', hi: 'अरारोट', aliases: ['koova'], vars: ['Local Tropical'], unit: 'quintal', seasons: 'Kharif', states: ['Kerala', 'Karnataka', 'Tamil Nadu', 'West Bengal'] },
      { name: 'Lotus Root & Stem', sub: 'Root & Tuber Vegetables', sci: 'Nelumbo nucifera', kn: 'ತಾವರೆ ದಂಟು', hi: 'कमल ककड़ी / नदरू', aliases: ['kamal kakdi', 'nadru', 'lotus stem'], vars: ['Kashmiri Nadru', 'Wetland Local'], unit: 'kg', seasons: 'Post-Monsoon', states: ['Jammu and Kashmir', 'Uttar Pradesh', 'Bihar', 'Punjab'] },
      { name: 'Jerusalem Artichoke & Parsnip', sub: 'Root & Tuber Vegetables', sci: 'Helianthus tuberosus', kn: 'ಹಾತಿಚಕ್', hi: 'हाथीचक', aliases: ['parsnip', 'sunchoke'], vars: ['White Tuber', 'Hill Parsnip'], unit: 'kg', seasons: 'Rabi / Hills', states: ['Himachal Pradesh', 'Uttarakhand', 'Nilgiris (Tamil Nadu)'] },
      // C. Bulb Vegetables
      {
        name: 'Onion',
        sub: 'Bulb Vegetables',
        sci: 'Allium cepa',
        kn: 'ಈರುಳ್ಳಿ',
        hi: 'प्याज',
        aliases: ['pyaz', 'kanda', 'eerulli', 'red onion', 'white onion', 'shallots', 'spring onion'],
        vars: ['Nashik Red', 'Bellary Red', 'Bhima Super', 'White Onion', 'Arka Kalyan', 'Sambar Shallots', 'Spring Onion'],
        unit: 'quintal',
        seasons: 'Kharif, Late Kharif & Rabi',
        states: ['Maharashtra', 'Karnataka', 'Madhya Pradesh', 'Gujarat', 'Rajasthan', 'Andhra Pradesh'],
        img: '/src/assets/images/cinematic_onion_vegetable_crates_1796098816364.jpg',
        marketMap: 'Onion',
        guide: {
          climate: 'Mild cool weather for bulb initiation; dry sunny harvest window',
          soil: 'Friable sandy loam to silt loam without waterlogging',
          soilPh: '6.0 – 7.5',
          tempC: '15°C – 30°C',
          water: 'Frequent light irrigation; stop 12–15 days before harvest for better storability',
          sowing: 'Transplant 45-day seedlings at 15×10 cm spacing.',
          pests: 'Thrips, purple blotch, Stemphylium blight — use blue sticky traps and timely drainage.',
          harvest: 'Harvest at 50–75% neck fall; field-cure 4–5 days in shade before neck trimming.',
          storage: 'Store cured Rabi bulbs in ventilated chawls at 65–70% RH for 4–6 months.',
          source: 'ICAR-DOGR Rajgurunagar',
          refUrl: 'https://dogr.icar.gov.in/',
        },
      },
      { name: 'Garlic', sub: 'Bulb Vegetables', sci: 'Allium sativum', kn: 'ಬೆಳ್ಳುಳ್ಳಿ', hi: 'लहसुन', aliases: ['lahsun', 'bellulli'], vars: ['Ooty-1 Bold', 'G-282', 'Bhima Omkar', 'Yamuna Safed'], unit: 'quintal', seasons: 'Rabi', states: ['Madhya Pradesh', 'Rajasthan', 'Uttar Pradesh', 'Gujarat', 'Tamil Nadu'], marketMap: 'Garlic' },
      { name: 'Leek', sub: 'Bulb Vegetables', sci: 'Allium porrum', kn: 'ಲೀಕ್', hi: 'लीक', aliases: ['garden leek'], vars: ['Palam Paushtik'], unit: 'kg', seasons: 'Rabi / Hills', states: ['Himachal Pradesh', 'Karnataka', 'Maharashtra'] },
      // D. Leafy Vegetables
      { name: 'Spinach (Palak)', sub: 'Leafy Vegetables', sci: 'Spinacia oleracea', kn: 'ಪಾಲಕ್ ಸೊಪ್ಪು', hi: 'पालक', aliases: ['palak', 'soppu'], vars: ['All Green', 'Pusa Bharati', 'Arka Anupama'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Maharashtra', 'Uttar Pradesh', 'Punjab'], img: '/src/assets/images/crop_fresh_greens_1795954538277.jpg' },
      { name: 'Amaranthus (Red & Green)', sub: 'Leafy Vegetables', sci: 'Amaranthus tricolor', kn: 'ದಂಟಿನ ಸೊಪ್ಪು / ಹರಿವೆ', hi: 'चौलाई', aliases: ['chaulai', 'dantina soppu', 'red amaranthus', 'green amaranthus', 'amaranthus stems'], vars: ['Arka Arunima (Red)', 'Arka Suguna (Green)', 'Stem Amaranthus'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Kerala', 'Tamil Nadu', 'Andhra Pradesh'] },
      { name: 'Fenugreek Leaves (Methi)', sub: 'Leafy Vegetables', sci: 'Trigonella foenum-graecum', kn: 'ಮೆಂತ್ಯ ಸೊಪ್ಪು', hi: 'मेथी पत्ता', aliases: ['methi', 'menthya soppu'], vars: ['Pusa Early Bunching', 'Kasuri Methi'], unit: 'kg', seasons: 'Rabi & Year-round', states: ['Maharashtra', 'Karnataka', 'Rajasthan', 'Gujarat'] },
      { name: 'Mustard Greens (Sarson Saag)', sub: 'Leafy Vegetables', sci: 'Brassica juncea', kn: 'ಸಾಸಿವೆ ಸೊಪ್ಪು', hi: 'सरसों का साग', aliases: ['sarson saag'], vars: ['Pusa Saag'], unit: 'kg', seasons: 'Rabi', states: ['Punjab', 'Haryana', 'Uttar Pradesh', 'Himachal Pradesh'] },
      { name: 'Coriander Leaves', sub: 'Leafy Vegetables', sci: 'Coriandrum sativum', kn: 'ಕೊತ್ತಂಬರಿ ಸೊಪ್ಪು', hi: 'हरा धनिया', aliases: ['dhaniya patta', 'kottambari soppu'], vars: ['Arka Isha', 'Multi-cut Local'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Maharashtra', 'Tamil Nadu', 'Madhya Pradesh'] },
      { name: 'Mint (Pudina)', sub: 'Leafy Vegetables', sci: 'Mentha spicata', kn: 'ಪುದೀನಾ', hi: 'पुदीना', aliases: ['pudina'], vars: ['Desi Pudina', 'Spearmint'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Uttar Pradesh', 'Maharashtra', 'Tamil Nadu'] },
      { name: 'Curry Leaves', sub: 'Leafy Vegetables', sci: 'Murraya koenigii', kn: 'ಕರಿಬೇವು', hi: 'कड़ी पत्ता', aliases: ['kadi patta', 'karibevu'], vars: ['DWD-1 (Suwasini)', 'Senkambu'], unit: 'kg', seasons: 'Perennial', states: ['Tamil Nadu', 'Karnataka', 'Andhra Pradesh', 'Kerala'] },
      { name: 'Lettuce, Kale & Celery', sub: 'Leafy Vegetables', sci: 'Lactuca sativa', kn: 'ಲೆಟ್ಯೂಸ್ / ಕೇಲ್', hi: 'सलाद पत्ता / केल', aliases: ['lettuce', 'kale', 'celery', 'dill leaves', 'bathua', 'purslane', 'chenopodium greens'], vars: ['Iceberg Lettuce', 'Romaine', 'Tuscan Kale', 'Dill (Sabsige)', 'Bathua'], unit: 'kg', seasons: 'Rabi & Hydroponic', states: ['Karnataka', 'Maharashtra', 'Himachal Pradesh', 'Delhi'] },
      { name: 'Malabar Spinach, Gongura & Drumstick Leaves', sub: 'Leafy Vegetables', sci: 'Basella alba', kn: 'ಬಸಳೆ / ಪುಂಡಿ / ನುಗ್ಗೆ ಸೊಪ್ಪು', hi: 'पोई / गोंगूरा / सहजन पत्ता', aliases: ['basale', 'gongura', 'drumstick leaves', 'moringa leaf'], vars: ['Malabar Red/Green', 'Guntur Gongura', 'PKM-1 Moringa Leaf'], unit: 'kg', seasons: 'Year-round', states: ['Andhra Pradesh', 'Telangana', 'Karnataka', 'Tamil Nadu'] },
      // E. Cabbage Family (Brassicas)
      { name: 'Cabbage', sub: 'Cabbage Family', sci: 'Brassica oleracea var. capitata', kn: 'ಎಲೆಕೋಸು', hi: 'पत्ता गोभी', aliases: ['patta gobhi', 'red cabbage', 'chinese cabbage'], vars: ['Green Express', 'Red Cabbage', 'Chinese Cabbage'], unit: 'quintal', seasons: 'Rabi & Cool Plateau', states: ['West Bengal', 'Odisha', 'Karnataka', 'Maharashtra', 'Bihar'], marketMap: 'Cabbage' },
      { name: 'Cauliflower', sub: 'Cabbage Family', sci: 'Brassica oleracea var. botrytis', kn: 'ಹೂಕೋಸು', hi: 'फूल गोभी', aliases: ['phool gobhi', 'hukosu'], vars: ['Pusa Snowball', 'Pusa Katki'], unit: 'quintal', seasons: 'Rabi & Year-round Hills', states: ['West Bengal', 'Bihar', 'Madhya Pradesh', 'Karnataka'], marketMap: 'Cauliflower' },
      { name: 'Broccoli, Knol Khol & Brussels Sprouts', sub: 'Cabbage Family', sci: 'Brassica oleracea var. italica', kn: 'ಬ್ರೊಕೊಲಿ / ನವಿಲುಕೋಸು', hi: 'ब्रोकली / गांठ गोभी', aliases: ['broccoli', 'knol khol', 'kohlrabi', 'brussels sprouts'], vars: ['Green Magic Broccoli', 'White Vienna Knol Khol', 'Brussels Sprouts'], unit: 'quintal', seasons: 'Rabi & Cool Hills', states: ['Karnataka', 'Himachal Pradesh', 'Maharashtra', 'Jammu and Kashmir'] },
      // F. Beans & Pods
      { name: 'French Beans & Specialty Pods', sub: 'Beans & Pods', sci: 'Phaseolus vulgaris', kn: 'ಹುರುಳಿಕಾಯಿ', hi: 'फरास बीन', aliases: ['french beans', 'ring beans', 'snow peas', 'sugar snap peas', 'cowpea pods'], vars: ['Arka Komal', 'Ring Beans', 'Snow Peas', 'Sugar Snap Peas', 'Yardlong Cowpea'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Karnataka', 'Himachal Pradesh', 'Maharashtra', 'Tamil Nadu'] },
      // G. Other Vegetables
      { name: 'Drumstick Pods (Moringa)', sub: 'Other Vegetables', sci: 'Moringa oleifera', kn: 'ನುಗ್ಗೆಕಾಯಿ', hi: 'सहजन फली', aliases: ['moringa', 'sahjan', 'nuggekayi'], vars: ['PKM-1', 'PKM-2', 'Bhagya'], unit: 'quintal', seasons: 'Perennial', states: ['Tamil Nadu', 'Andhra Pradesh', 'Karnataka', 'Maharashtra'] },
      { name: 'Mushrooms (Edible Cultivated)', sub: 'Other Vegetables', sci: 'Agaricus bisporus', kn: 'ಅಣಬೆ', hi: 'मशरूम / खुंबी', aliases: ['button mushroom', 'oyster mushroom', 'shiitake mushroom', 'milky mushroom', 'enoki mushroom'], vars: ['Button Mushroom', 'Oyster Mushroom', 'Milky Mushroom', 'Shiitake', 'Enoki'], unit: 'kg', seasons: 'Controlled Indoor Year-round', states: ['Bihar', 'Maharashtra', 'Odisha', 'Haryana', 'Karnataka', 'Himachal Pradesh'] },
      { name: 'Bamboo Shoots, Banana Stem & Blossom', sub: 'Other Vegetables', sci: 'Bambusa vulgaris', kn: 'ಬಿದಿರು ಕಳಲೆ / ಬಾಳೆ ದಿಂಡು', hi: 'बांस कोपल / केले का फूल', aliases: ['bamboo shoots', 'banana blossom', 'banana stem', 'colocasia leaves'], vars: ['Tender Bamboo Shoot', 'Banana Blossom (Bale Huvu)', 'Banana Stem (Bale Dindu)'], unit: 'kg', seasons: 'Monsoon & Year-round', states: ['Karnataka', 'Kerala', 'Assam', 'Nagaland', 'Manipur'] },
    ],
  },

  fruits: {
    kind: 'biological_crop',
    items: [
      {
        name: 'Mango',
        sub: 'Major Fruits & Mango Varieties',
        sci: 'Mangifera indica',
        kn: 'ಮಾವಿನಹಣ್ಣು',
        hi: 'आम',
        aliases: ['aam', 'mavinahannu', 'alphonso', 'badami', 'kesar', 'raspuri', 'banganapalli', 'totapuri', 'dasheri', 'langra', 'chausa', 'mallika', 'amrapali'],
        vars: ['Alphonso', 'Banganapalli', 'Totapuri', 'Kesar', 'Dasheri', 'Langra', 'Chausa', 'Neelam', 'Mallika', 'Amrapali', 'Imam Pasand', 'Malgova', 'Raspuri', 'Badami', 'Himayat'],
        unit: 'quintal',
        seasons: 'Summer (March – July)',
        states: ['Uttar Pradesh', 'Andhra Pradesh', 'Karnataka', 'Telangana', 'Bihar', 'Maharashtra', 'Gujarat'],
        img: '/src/assets/images/crop_orchard_mangoes_1795954539327.jpg',
        marketMap: 'Mango',
        guide: {
          climate: 'Tropical/subtropical with dry frost-free flowering period',
          soil: 'Deep well-drained alluvial or red loamy soil',
          soilPh: '5.5 – 7.5',
          tempC: '24°C – 32°C',
          water: 'Withhold irrigation before flowering; resume at pea-size fruit stage',
          sowing: 'Plant certified grafts at 10×10 m (or 5×5 m high-density Amrapali).',
          pests: 'Mango hopper, powdery mildew, fruit fly (install methyl eugenol traps).',
          harvest: 'Harvest at physiological maturity (specific gravity 1.01–1.02) with 1–2 cm stalk to prevent sap burn.',
          storage: 'Ripen naturally in ethylene-regulated chambers (never calcium carbide); store at 12–13°C.',
          source: 'ICAR-CISH Lucknow & ICAR-IIHR',
          refUrl: 'https://cish.icar.gov.in/',
        },
      },
      {
        name: 'Banana',
        sub: 'Major Fruits & Banana Varieties',
        sci: 'Musa acuminata',
        kn: 'ಬಾಳೆಹಣ್ಣು',
        hi: 'केला',
        aliases: ['kela', 'balehannu', 'yelakki', 'nendran', 'robusta', 'grand naine', 'mysore banana', 'red banana', 'poovan', 'rasthali', 'monthan', 'karpuravalli', 'ney poovan'],
        vars: ['Mysore Banana', 'Nanjangud Rasabale GI', 'Red Banana', 'Nendran', 'Robusta', 'Grand Naine (G9)', 'Poovan', 'Rasthali', 'Yelakki (Ney Poovan)', 'Monthan', 'Karpuravalli', 'Lady Finger Banana', 'Baji Banana'],
        unit: 'quintal',
        seasons: 'Year-round (11–14 month cycle)',
        states: ['Andhra Pradesh', 'Maharashtra', 'Gujarat', 'Tamil Nadu', 'Karnataka', 'Uttar Pradesh', 'Kerala'],
        marketMap: 'Banana',
        guide: {
          climate: 'Warm humid tropical climate protected from high winds',
          soil: 'Deep rich well-drained loamy soil',
          soilPh: '6.0 – 7.5',
          tempC: '20°C – 35°C',
          water: 'High water demand — drip fertigation saves 40% water and improves bunch weight',
          sowing: 'Use disease-free tissue-culture G9 or Yelakki plants at 1.8×1.8 m spacing.',
          pests: 'Sigatoka leaf spot, Panama wilt (Fusarium), rhizome weevil.',
          harvest: 'Harvest at 75–85% maturity (disappearance of fruit angles) for long-distance transport.',
          storage: 'Transport cushioned bunches; ripen at 16–18°C.',
          source: 'ICAR-NRCB Tiruchirappalli',
          refUrl: 'https://nrcb.icar.gov.in/',
        },
      },
      { name: 'Apple', sub: 'Major Fruits', sci: 'Malus domestica', kn: 'ಸೇಬು', hi: 'सेब', aliases: ['seb'], vars: ['Royal Delicious', 'Red Delicious', 'Kinnaur', 'Ambri', 'Gala'], unit: 'quintal', seasons: 'Aug – Nov', states: ['Jammu and Kashmir', 'Himachal Pradesh', 'Uttarakhand', 'Arunachal Pradesh'], marketMap: 'Apple' },
      { name: 'Grapes', sub: 'Major Fruits', sci: 'Vitis vinifera', kn: 'ದ್ರಾಕ್ಷಿ', hi: 'अंगूर', aliases: ['angoor', 'drakshi'], vars: ['Thompson Seedless', 'Sonaka', 'Sharad Seedless', 'Bangalore Blue'], unit: 'quintal', seasons: 'Jan – May', states: ['Maharashtra', 'Karnataka', 'Tamil Nadu', 'Mizoram'], marketMap: 'Grapes' },
      { name: 'Citrus (Orange, Sweet Lime, Lemon & Pomelo)', sub: 'Major Fruits', sci: 'Citrus reticulata', kn: 'ಕಿತ್ತಳೆ / ಮೋಸಂಬಿ / ನಿಂಬೆ', hi: 'संतरा / मौसमी / नींबू', aliases: ['orange', 'sweet orange', 'mosambi', 'sweet lime', 'lemon', 'lime', 'kinnow', 'pomelo', 'grapefruit'], vars: ['Nagpur Mandarin', 'Coorg Mandarin', 'Kinnow', 'Sathgudi Mosambi', 'Kagzi Lime', 'Devanahalli Pomelo'], unit: 'quintal', seasons: 'Winter & Monsoon', states: ['Maharashtra', 'Andhra Pradesh', 'Madhya Pradesh', 'Punjab', 'Karnataka', 'Rajasthan'] },
      { name: 'Guava', sub: 'Major Fruits', sci: 'Psidium guajava', kn: 'ಸೀಬೆಹಣ್ಣು', hi: 'अमरूद', aliases: ['amrood', 'seebehannu'], vars: ['Allahabad Safeda', 'Lucknow-49', 'Arka Kiran', 'Taiwan Pink'], unit: 'quintal', seasons: 'Winter & Rainy', states: ['Uttar Pradesh', 'Madhya Pradesh', 'Bihar', 'Karnataka', 'Maharashtra'] },
      { name: 'Papaya', sub: 'Major Fruits', sci: 'Carica papaya', kn: 'ಪಪ್ಪಾಯಿ', hi: 'पपीता', aliases: ['papita'], vars: ['Red Lady 786', 'Arka Surya', 'Arka Prabhath', 'Coorg Honey Dew'], unit: 'quintal', seasons: 'Year-round', states: ['Andhra Pradesh', 'Gujarat', 'Karnataka', 'Madhya Pradesh', 'Maharashtra'] },
      { name: 'Pineapple', sub: 'Major Fruits', sci: 'Ananas comosus', kn: 'ಅನಾನಸ್', hi: 'अनानास', aliases: ['ananas'], vars: ['Vazhakulam Mauritius', 'Kew', 'Queen'], unit: 'quintal', seasons: 'Year-round', states: ['West Bengal', 'Assam', 'Karnataka', 'Kerala', 'Tripura', 'Meghalaya'] },
      { name: 'Pomegranate', sub: 'Major Fruits', sci: 'Punica granatum', kn: 'ದಾಳಿಂಬೆ', hi: 'अनार', aliases: ['anar', 'dalimbe'], vars: ['Bhagwa', 'Super Bhagwa', 'Ganesh', 'Arakta'], unit: 'quintal', seasons: 'Bahar Regulated', states: ['Maharashtra', 'Gujarat', 'Karnataka', 'Rajasthan', 'Andhra Pradesh'] },
      { name: 'Watermelon & Muskmelon', sub: 'Major Fruits', sci: 'Citrullus lanatus', kn: 'ಕಲ್ಲಂಗಡಿ / ಕರ್ಬೂಜ', hi: 'तरबूज / खरबूजा', aliases: ['watermelon', 'muskmelon', 'tarbooj', 'kharbooja'], vars: ['Sugar Baby', 'Kiran', 'Arka Manik', 'Hara Madhu Muskmelon'], unit: 'quintal', seasons: 'Summer', states: ['Uttar Pradesh', 'Andhra Pradesh', 'Karnataka', 'Tamil Nadu', 'Maharashtra'] },
      { name: 'Sapota / Chikoo', sub: 'Major Fruits', sci: 'Manilkara zapota', kn: 'ಸಪೋಟ', hi: 'चीकू', aliases: ['chikoo', 'sapota'], vars: ['Kalipatti', 'Cricket Ball', 'DHS-1'], unit: 'quintal', seasons: 'Year-round', states: ['Karnataka', 'Gujarat', 'Maharashtra', 'Tamil Nadu', 'Andhra Pradesh'] },
      { name: 'Jackfruit', sub: 'Major Fruits', sci: 'Artocarpus heterophyllus', kn: 'ಹಲಸಿನಹಣ್ಣು', hi: 'कटहल', aliases: ['kathal', 'halasinahannu'], vars: ['Siddu Red', 'Gumless', 'Chandra Halasu'], unit: 'quintal', seasons: 'March – July', states: ['Kerala', 'Karnataka', 'Odisha', 'Assam', 'West Bengal', 'Tripura'] },
      { name: 'Amla / Indian Gooseberry', sub: 'Major Fruits', sci: 'Phyllanthus emblica', kn: 'ನೆಲ್ಲಿಕಾಯಿ', hi: 'आँवला', aliases: ['amla', 'nellikayi'], vars: ['NA-7', 'Chakaiya', 'Kanchan'], unit: 'quintal', seasons: 'Nov – Feb', states: ['Uttar Pradesh', 'Madhya Pradesh', 'Tamil Nadu', 'Gujarat'] },
      { name: 'Litchi', sub: 'Major Fruits', sci: 'Litchi chinensis', kn: 'ಲಿಚಿ', hi: 'लीची', aliases: ['lychee'], vars: ['Shahi Litchi', 'China', 'Rose Scented'], unit: 'quintal', seasons: 'May – June', states: ['Bihar', 'West Bengal', 'Jharkhand', 'Uttarakhand', 'Punjab'] },
      { name: 'Temperate Stone Fruits (Peach, Pear, Plum, Apricot, Cherry & Strawberry)', sub: 'Major Fruits', sci: 'Prunus persica', kn: 'ಪೀಚ್ / ಪೇರ್ / ಸ್ಟ್ರಾಬೆರಿ', hi: 'आड़ू / नाशपाती / चेरी / स्ट्रॉबेरी', aliases: ['peach', 'pear', 'plum', 'apricot', 'cherry', 'strawberry'], vars: ['Shan-e-Punjab Peach', 'Bartlett Pear', 'Santa Rosa Plum', 'Mahabaleshwar Strawberry', 'Kashmir Cherry'], unit: 'kg', seasons: 'Spring & Summer', states: ['Himachal Pradesh', 'Jammu and Kashmir', 'Uttarakhand', 'Maharashtra', 'Ladakh'] },
      // B. Tropical & Exotic Fruits
      { name: 'Dragon Fruit (Kamalam)', sub: 'Tropical & Exotic Fruits', sci: 'Selenicereus undatus', kn: 'ಡ್ರ್ಯಾಗನ್ ಫ್ರೂಟ್', hi: 'कमलम / ड्रैगन फ्रूट', aliases: ['kamalam', 'pitaya'], vars: ['Red Flesh', 'White Flesh', 'Pink Jumbo'], unit: 'kg', seasons: 'June – Nov', states: ['Gujarat', 'Karnataka', 'Maharashtra', 'Andhra Pradesh', 'West Bengal'] },
      { name: 'Avocado', sub: 'Tropical & Exotic Fruits', sci: 'Persea americana', kn: 'ಬೆಣ್ಣೆ ಹಣ್ಣು', hi: 'एवोकाडो', aliases: ['butter fruit', 'benne hannu'], vars: ['Hass', 'Arka Supreme', 'Coorg Green'], unit: 'kg', seasons: 'July – Oct', states: ['Karnataka', 'Tamil Nadu', 'Kerala', 'Sikkim'] },
      { name: 'Kiwi, Passion Fruit & Persimmon', sub: 'Tropical & Exotic Fruits', sci: 'Actinidia deliciosa', kn: 'ಕಿವಿ / ಪ್ಯಾಶನ್ ಫ್ರೂಟ್', hi: 'कीवी / पैशन फ्रूट', aliases: ['kiwi', 'passion fruit', 'persimmon', 'tamarillo'], vars: ['Hayward Kiwi', 'Kaveri Passion Fruit', 'Fuyu Persimmon'], unit: 'kg', seasons: 'Oct – Dec', states: ['Arunachal Pradesh', 'Himachal Pradesh', 'Nagaland', 'Mizoram', 'Karnataka'] },
      { name: 'Rambutan, Mangosteen, Durian & Longan', sub: 'Tropical & Exotic Fruits', sci: 'Nephelium lappaceum', kn: 'ರಂಬುಟಾನ್ / ಮ್ಯಾಂಗೋಸ್ಟೀನ್', hi: 'रामबुतान / मैंगोस्टीन', aliases: ['rambutan', 'mangosteen', 'durian', 'longan', 'soursop', 'breadfruit'], vars: ['N18 Rambutan', 'Purple Mangosteen', 'Soursop (Hanuman Phal)'], unit: 'kg', seasons: 'June – Sept', states: ['Kerala', 'Karnataka', 'Tamil Nadu', 'Andaman and Nicobar Islands'] },
      { name: 'Custard Apple, Fig & Mulberry', sub: 'Tropical & Exotic Fruits', sci: 'Annona squamosa', kn: 'ಸೀತಾಫಲ / ಅಂಜೂರ', hi: 'सीताफल / अंजीर / शहतूत', aliases: ['custard apple', 'sugar apple', 'cherimoya', 'fig', 'mulberry', 'star fruit', 'carambola', 'wax apple', 'rose apple', 'bilimbi', 'jabuticaba'], vars: ['Balanagar Custard Apple', 'NMK-1 Golden', 'Poona Fig', 'Arka Sahan'], unit: 'quintal', seasons: 'Aug – Dec', states: ['Maharashtra', 'Karnataka', 'Andhra Pradesh', 'Madhya Pradesh', 'Rajasthan'] },
      // C. Regional & Indigenous Fruits
      { name: 'Jamun, Ber, Bael & Wood Apple', sub: 'Regional & Indigenous Fruits', sci: 'Syzygium cumini', kn: 'ನೇರಳೆ / ಬೋರೆ / ಬೇಲದ ಹಣ್ಣು', hi: 'जामुन / बेर / बेल / कैथा', aliases: ['jamun', 'ber', 'indian jujube', 'bael', 'wood apple', 'karonda', 'phalsa', 'lasoda'], vars: ['Goma Priyanka Jamun', 'Gola Ber', 'NB-5 Bael', 'Thar Gaurav Wood Apple'], unit: 'quintal', seasons: 'Seasonal', states: ['Uttar Pradesh', 'Rajasthan', 'Karnataka', 'Maharashtra', 'Gujarat'] },
      { name: 'Kokum, Ice Apple & Indigenous Forest Fruits', sub: 'Regional & Indigenous Fruits', sci: 'Garcinia indica', kn: 'ಪುನರ್ಪುಳಿ / ತಾಳೆ ಹಣ್ಣು', hi: 'कोकम / ताड़गोला / महुआ', aliases: ['kokum', 'garcinia', 'ice apple', 'nungu', 'palmyra fruit', 'toddy palm fruit', 'mahua fruit', 'elephant apple', 'wild mango', 'indian olive', 'monkey jack', 'indian wild pear'], vars: ['Konkan Amruta Kokum', 'Nungu Ice Apple', 'Chalta Elephant Apple', 'Hebbalasu Monkey Jack'], unit: 'kg', seasons: 'Summer & Monsoon', states: ['Maharashtra', 'Goa', 'Karnataka', 'Tamil Nadu', 'Assam', 'Chhattisgarh'] },
    ],
  },

  oilseeds: {
    kind: 'biological_crop',
    items: [
      { name: 'Groundnut / Peanut', sub: 'Edible Oilseeds', sci: 'Arachis hypogaea', kn: 'ಶೇಂಗಾ / ಕಡಲೆಕಾಯಿ', hi: 'मूँगफली', aliases: ['peanut', 'shenga', 'mungfali', 'kadalekayi'], vars: ['TMV-2', 'G-20', 'GPBD-4', 'Kadiri-6'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Gujarat', 'Rajasthan', 'Tamil Nadu', 'Andhra Pradesh', 'Karnataka'], marketMap: 'Groundnut' },
      { name: 'Soybean', sub: 'Edible Oilseeds', sci: 'Glycine max', kn: 'ಸೋಯಾಬೀನ್', hi: 'सोयाबीन', aliases: ['soya'], vars: ['JS-335', 'JS-9560', 'DSb-21'], unit: 'quintal', seasons: 'Kharif', states: ['Madhya Pradesh', 'Maharashtra', 'Rajasthan', 'Karnataka'], marketMap: 'Soybean' },
      { name: 'Sunflower', sub: 'Edible Oilseeds', sci: 'Helianthus annuus', kn: 'ಸೂರ್ಯಕಾಂತಿ', hi: 'सूरजमुखी', aliases: ['suryakanti', 'surajmukhi'], vars: ['KBSH-44', 'KBSH-53', 'DRSH-1'], unit: 'quintal', seasons: 'Kharif, Rabi & Summer', states: ['Karnataka', 'Odisha', 'Haryana', 'Maharashtra', 'Andhra Pradesh'], marketMap: 'Sunflower' },
      { name: 'Mustard & Rapeseed', sub: 'Edible Oilseeds', sci: 'Brassica juncea', kn: 'ಸಾಸಿವೆ', hi: 'सरसों / तोरिया', aliases: ['sarson', 'rapeseed', 'toria', 'rai'], vars: ['Pusa Bold', 'RH-749', 'Giriraj'], unit: 'quintal', seasons: 'Rabi', states: ['Rajasthan', 'Madhya Pradesh', 'Haryana', 'Uttar Pradesh', 'West Bengal'], marketMap: 'Mustard' },
      { name: 'Sesame / Til', sub: 'Edible Oilseeds', sci: 'Sesamum indicum', kn: 'ಎಳ್ಳು', hi: 'तिल', aliases: ['til', 'ellu', 'gingelly'], vars: ['GT-10', 'RT-351', 'White Bold'], unit: 'quintal', seasons: 'Kharif & Summer', states: ['West Bengal', 'Madhya Pradesh', 'Rajasthan', 'Uttar Pradesh', 'Gujarat'], marketMap: 'Sesamum' },
      { name: 'Castor', sub: 'Industrial Oilseeds', sci: 'Ricinus communis', kn: 'ಹರಳು', hi: 'अरंडी', aliases: ['arandi', 'haralu'], vars: ['GCH-7', 'DCH-519'], unit: 'quintal', seasons: 'Kharif', states: ['Gujarat', 'Rajasthan', 'Andhra Pradesh', 'Telangana'], marketMap: 'Castor Seed' },
      { name: 'Linseed / Flaxseed', sub: 'Oilseeds', sci: 'Linum usitatissimum', kn: 'ಅಗಸೆ ಬೀಜ', hi: 'अलसी', aliases: ['alsi', 'flaxseed', 'agase'], vars: ['T-397', 'JLS-66'], unit: 'quintal', seasons: 'Rabi', states: ['Madhya Pradesh', 'Jharkhand', 'Uttar Pradesh', 'Karnataka'] },
      { name: 'Niger Seed, Safflower & Perilla', sub: 'Minor Oilseeds', sci: 'Guizotia abyssinica', kn: 'ಹುಚ್ಚೆಳ್ಳು / ಕುಸುಬೆ', hi: 'रामतिल / कुसुम', aliases: ['niger seed', 'ramtil', 'safflower', 'kusum', 'perilla', 'rice bran', 'cotton seed'], vars: ['IGP-76 Niger', 'A-1 Safflower', 'Manipur Perilla'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Odisha', 'Maharashtra', 'Karnataka', 'Madhya Pradesh', 'Manipur'] },
      { name: 'Tree-Borne Oilseeds (Neem, Pongamia, Mahua, Sal, Karanja, Jatropha)', sub: 'Tree Oilseeds', sci: 'Pongamia pinnata', kn: 'ಬೇವು / ಹೊಂಗೆ / ಇಪ್ಪೆ ಬೀಜ', hi: 'नीम / करंज / महुआ / जटरोफा', aliases: ['neem seed', 'pongamia', 'honge', 'mahua seed', 'sal seed', 'karanja', 'jatropha', 'oil palm'], vars: ['Honge Seed', 'Neem Kernel', 'Oil Palm FFB'], unit: 'quintal', seasons: 'Perennial', states: ['Karnataka', 'Andhra Pradesh', 'Chhattisgarh', 'Odisha', 'Jharkhand'] },
    ],
  },

  'spices-condiments': {
    kind: 'biological_crop',
    items: [
      {
        name: 'Turmeric',
        sub: 'Rhizome Spices',
        sci: 'Curcuma longa',
        kn: 'ಅರಿಶಿನ',
        hi: 'हल्दी',
        aliases: ['haldi', 'arishina', 'erode turmeric', 'lakadong'],
        vars: ['Salem Finger', 'Erode Finger', 'Chamarajanagar Local', 'Sangli Rajapuri', 'Lakadong (High Curcumin)'],
        unit: 'quintal',
        seasons: 'Kharif (8–9 months)',
        states: ['Maharashtra', 'Telangana', 'Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Meghalaya'],
        marketMap: 'Turmeric',
        guide: {
          climate: 'Warm humid tropical climate',
          soil: 'Well-drained fertile loamy or alluvial soil',
          soilPh: '5.5 – 7.5',
          tempC: '20°C – 35°C',
          water: '1,200 – 1,500 mm rainfall or assured drip irrigation',
          sowing: 'Plant healthy seed rhizomes (2,500 kg/ha) in May–June on raised beds.',
          pests: 'Rhizome rot (ensure drainage + Trichoderma treatment), leaf blotch, shoot borer.',
          harvest: 'Harvest at 7–9 months when leaves dry completely; cure, boil, dry, and polish carefully.',
          storage: 'Store dried fingers at <10% moisture in dry gunny bags.',
          source: 'ICAR-IISR Kozhikode',
          refUrl: 'https://spices.res.in/',
        },
      },
      { name: 'Ginger (Fresh & Dry)', sub: 'Rhizome Spices', sci: 'Zingiber officinale', kn: 'ಶುಂಠಿ / ಒಣ ಶುಂಠಿ', hi: 'अदरक / सोंठ', aliases: ['adrak', 'sonth', 'shunti', 'dry ginger'], vars: ['Rio-de-Janeiro', 'Maran', 'Nadia', 'Himachal'], unit: 'quintal', seasons: 'Kharif (8 months)', states: ['Madhya Pradesh', 'Karnataka', 'Assam', 'West Bengal', 'Odisha', 'Kerala'], marketMap: 'Ginger' },
      { name: 'Black Pepper & White Pepper', sub: 'Berry Spices', sci: 'Piper nigrum', kn: 'ಕಾಳುಮೆಣಸು', hi: 'काली मिर्च / सफेद मिर्च', aliases: ['kali mirch', 'kalumenasu', 'white pepper', 'long pepper', 'sichuan pepper', 'allspice'], vars: ['Panniyur-1', 'Malabar Garbled (MG1)', 'Tellicherry Bold (TGSEB)', 'White Pepper'], unit: 'quintal', seasons: 'Perennial (Dec – Mar harvest)', states: ['Karnataka', 'Kerala', 'Tamil Nadu', 'Assam'], marketMap: 'Black Pepper' },
      { name: 'Cardamom (Green & Large)', sub: 'Seed/Pod Spices', sci: 'Elettaria cardamomum', kn: 'ಏಲಕ್ಕಿ', hi: 'छोटी / बड़ी इलायची', aliases: ['elaichi', 'elakki', 'green cardamom', 'large cardamom'], vars: ['8mm Bold Green', 'Alleppey Green', 'Sikkim Large Cardamom'], unit: 'kg', seasons: 'Perennial', states: ['Kerala', 'Karnataka', 'Tamil Nadu', 'Sikkim', 'Arunachal Pradesh'], marketMap: 'Cardamom' },
      { name: 'Dry Red Chilli (Byadagi, Guntur & Bird Eye)', sub: 'Chilli Spices', sci: 'Capsicum annuum', kn: 'ಬ್ಯಾಡಗಿ / ಒಣ ಮೆಣಸಿನಕಾಯಿ', hi: 'सूखी लाल मिर्च', aliases: ['byadagi chilli', 'guntur chilli', 'birds eye chilli', 'lal mirch'], vars: ['Byadagi Dabbi GI', 'Byadagi Kaddi', 'Guntur Sannam S4', 'Teja S17', 'Mizo Bird Eye Chilli'], unit: 'quintal', seasons: 'Kharif & Rabi', states: ['Andhra Pradesh', 'Telangana', 'Karnataka', 'Madhya Pradesh', 'Mizoram'], marketMap: 'Dry Chillies' },
      { name: 'Cloves, Cinnamon, Cassia, Nutmeg & Mace', sub: 'Tree Spices', sci: 'Syzygium aromaticum', kn: 'ಲವಂಗ / ದಾಲ್ಚಿನ್ನಿ / ಜಾಯಿಕಾಯಿ', hi: 'लौंग / दालचीनी / जायफल / जावित्री', aliases: ['cloves', 'cinnamon', 'cassia', 'nutmeg', 'mace', 'star anise', 'bay leaf', 'tej patta'], vars: ['Kanyakumari Clove', 'Malabar Cinnamon', 'Konkan Nutmeg & Mace', 'Tej Patta'], unit: 'kg', seasons: 'Perennial', states: ['Tamil Nadu', 'Kerala', 'Karnataka', 'Meghalaya', 'Arunachal Pradesh'] },
      { name: 'Cumin, Coriander, Fennel, Fenugreek & Ajwain', sub: 'Seed Spices', sci: 'Cuminum cyminum', kn: 'ಜೀರಿಗೆ / ಕೊತ್ತಂಬರಿ / ಸೋಂಪು / ಮೆಂತ್ಯ / ಓಮ', hi: 'जीरा / धनिया / सौंफ / मेथी / अजवाइन', aliases: ['cumin', 'jeera', 'coriander seed', 'fennel', 'saunf', 'fenugreek seed', 'ajwain', 'carom seed', 'dill seed', 'celery seed', 'kalonji', 'nigella', 'poppy seed'], vars: ['Unjha Bold Jeera', 'Eagle Coriander', 'RF-205 Fennel', 'Kalonji Nigella'], unit: 'quintal', seasons: 'Rabi', states: ['Gujarat', 'Rajasthan', 'Madhya Pradesh', 'Uttar Pradesh'], marketMap: 'Cummin Seed(Jeera)' },
      { name: 'Saffron, Vanilla, Tamarind & Asafoetida (Hing)', sub: 'Specialty Spices', sci: 'Crocus sativus', kn: 'ಕೇಸರಿ / ವೆನಿಲ್ಲಾ / ಹುಣಸೆಹಣ್ಣು / ಇಂಗು', hi: 'केसर / वनीला / इमली / हींग', aliases: ['saffron', 'kesar', 'vanilla', 'tamarind', 'imli', 'asafoetida', 'hing'], vars: ['Kashmir Mongra Saffron GI', 'Karnataka Bourbon Vanilla', 'Seedless Tamarind', 'Lahaul Hing'], unit: 'kg', seasons: 'Specialty', states: ['Jammu and Kashmir', 'Karnataka', 'Tamil Nadu', 'Himachal Pradesh'] },
    ],
  },

  'fibre-crops': {
    kind: 'biological_crop',
    items: [
      { name: 'Cotton (Desi & Bt)', sub: 'Seed Fibres', sci: 'Gossypium hirsutum', kn: 'ಹತ್ತಿ', hi: 'कपास', aliases: ['kapas', 'hatti', 'desi cotton', 'bt cotton'], vars: ['Shankar-6', 'DCH-32 Extra Long Staple', 'Desi Jayadhar', 'Bt Hybrids'], unit: 'quintal', seasons: 'Kharif', states: ['Gujarat', 'Maharashtra', 'Telangana', 'Karnataka', 'Rajasthan', 'Haryana'], marketMap: 'Cotton' },
      { name: 'Jute (White & Tossa) & Mesta', sub: 'Bast Fibres', sci: 'Corchorus olitorius', kn: 'ಸೆಣಬು', hi: 'जूट / पटसन', aliases: ['jute', 'white jute', 'tossa jute', 'mesta', 'roselle fibre'], vars: ['JRO-524 Tossa', 'JRC-321 White Jute', 'Mesta'], unit: 'quintal', seasons: 'Kharif', states: ['West Bengal', 'Bihar', 'Assam', 'Odisha', 'Andhra Pradesh'], marketMap: 'Jute' },
      { name: 'Sunn Hemp, Flax, Kenaf, Ramie & Sisal', sub: 'Natural Fibres', sci: 'Crotalaria juncea', kn: 'ಸಣಬು / ಅಗಸೆ ನಾರು', hi: 'सनई / फ्लैक्स / रेमी / सिसल', aliases: ['sunn hemp', 'flax', 'kenaf', 'ramie', 'sisal', 'bamboo fibre', 'coir coconut'], vars: ['K-12 Sunn Hemp', 'R-67-34 Ramie', 'Agave Sisalana'], unit: 'quintal', seasons: 'Kharif / Perennial', states: ['Assam', 'Odisha', 'Uttar Pradesh', 'Kerala', 'Tamil Nadu'] },
    ],
  },

  'sugar-starch': {
    kind: 'biological_crop',
    items: [
      { name: 'Sugarcane', sub: 'Sugar Crops', sci: 'Saccharum officinarum', kn: 'ಕಬ್ಬು', hi: 'गन्ना', aliases: ['ganna', 'kabbu'], vars: ['CO-86032', 'CO-0238', 'CO-62175', 'SNK-09227'], unit: 'tonne', seasons: 'Annual (12–14 months)', states: ['Uttar Pradesh', 'Maharashtra', 'Karnataka', 'Tamil Nadu', 'Gujarat', 'Bihar'] },
      { name: 'Sugar Beet & Sweet Sorghum', sub: 'Sugar Crops', sci: 'Beta vulgaris', kn: 'ಶುಗರ್ ಬೀಟ್ / ಸಿಹಿ ಜೋಳ', hi: 'चुकंदर चीनी / मीठी ज्वार', aliases: ['sugar beet', 'sweet sorghum'], vars: ['Cauvery Sugar Beet', 'SSV-84 Sweet Sorghum'], unit: 'tonne', seasons: 'Rabi / Kharif', states: ['Punjab', 'Maharashtra', 'Karnataka'] },
      { name: 'Sago Palm & Starch Tubers', sub: 'Starch Crops', sci: 'Metroxylon sagu', kn: 'ಸಾಬೂದಾನಿ / ಗೆಣಸು', hi: 'साबूदाना / कंद स्टार्च', aliases: ['sago palm', 'cassava starch'], vars: ['Industrial Starch Tapioca', 'Sago Palm'], unit: 'quintal', seasons: 'Perennial', states: ['Tamil Nadu', 'Kerala', 'Andhra Pradesh'] },
    ],
  },

  'plantation-crops': {
    kind: 'biological_crop',
    items: [
      { name: 'Coffee (Arabica & Robusta)', sub: 'Beverage Plantations', sci: 'Coffea arabica', kn: 'ಕಾಫಿ', hi: 'कॉफ़ी', aliases: ['arabica coffee', 'robusta coffee', 'chikmagalur coffee', 'coorg coffee'], vars: ['Arabica Selection-9', 'Arabica Parchment', 'Robusta CxR', 'Robusta Cherry'], unit: 'quintal', seasons: 'Perennial (Nov – Mar harvest)', states: ['Karnataka', 'Kerala', 'Tamil Nadu', 'Andhra Pradesh', 'Odisha'] },
      { name: 'Tea', sub: 'Beverage Plantations', sci: 'Camellia sinensis', kn: 'ಚಹಾ', hi: 'चाय', aliases: ['assam tea', 'darjeeling tea', 'nilgiri tea'], vars: ['Assam CTC', 'Darjeeling Orthodox', 'Nilgiri Green', 'Kangra Tea'], unit: 'kg', seasons: 'Perennial', states: ['Assam', 'West Bengal', 'Tamil Nadu', 'Kerala', 'Himachal Pradesh', 'Tripura'] },
      { name: 'Coconut', sub: 'Palm Plantations', sci: 'Cocos nucifera', kn: 'ತೆಂಗಿನಕಾಯಿ', hi: 'नारियल', aliases: ['nariyal', 'tenginakayi', 'tender coconut', 'copra'], vars: ['Tiptur Tall', 'West Coast Tall', 'Chowghat Orange Dwarf', 'Maddur Tender'], unit: 'quintal', seasons: 'Perennial', states: ['Karnataka', 'Tamil Nadu', 'Kerala', 'Andhra Pradesh', 'Odisha', 'Goa'], marketMap: 'Coconut' },
      { name: 'Arecanut / Betel Nut', sub: 'Palm Plantations', sci: 'Areca catechu', kn: 'ಅಡಿಕೆ', hi: 'सुपारी', aliases: ['supari', 'adike', 'betel nut'], vars: ['Mangala', 'Sumangala', 'Sirsi Rashi', 'Chali White'], unit: 'quintal', seasons: 'Perennial', states: ['Karnataka', 'Kerala', 'Assam', 'Meghalaya', 'West Bengal'], marketMap: 'Arecanut' },
      { name: 'Cashew', sub: 'Nut Plantations', sci: 'Anacardium occidentale', kn: 'ಗೋಡಂಬಿ', hi: 'काजू', aliases: ['kaju', 'godambi', 'raw cashew nut'], vars: ['Vengurla-4', 'Ullal-3', 'Bhaskara'], unit: 'quintal', seasons: 'Perennial (Feb – May)', states: ['Maharashtra', 'Andhra Pradesh', 'Odisha', 'Karnataka', 'Kerala', 'Goa'] },
      { name: 'Cocoa, Rubber & Betel Vine', sub: 'Industrial Plantations', sci: 'Theobroma cacao', kn: 'ಕೋಕೋ / ರಬ್ಬರ್ / ವೀಳ್ಯದೆಲೆ', hi: 'कोको / रबर / पान', aliases: ['cocoa', 'rubber', 'betel vine', 'paan', 'mysuru betel leaf'], vars: ['Forastero Cocoa', 'RRII-105 Natural Rubber', 'Mysuru Betel Leaf GI'], unit: 'kg', seasons: 'Perennial', states: ['Kerala', 'Karnataka', 'Tripura', 'Andhra Pradesh', 'West Bengal'] },
    ],
  },

  'flowers-ornamentals': {
    kind: 'biological_crop',
    items: [
      { name: 'Jasmine (Mysuru Mallige & Madurai Malli)', sub: 'Loose Garland Flowers', sci: 'Jasminum sambac', kn: 'ಮೈಸೂರು ಮಲ್ಲಿಗೆ', hi: 'चमेली / मोगरा', aliases: ['jasmine', 'mallige', 'mogra', 'chameli'], vars: ['Mysuru Mallige GI', 'Udupi Mallige GI', 'Madurai Malli GI', 'Kakada'], unit: 'kg', seasons: 'Year-round (Peak Mar – Oct)', states: ['Tamil Nadu', 'Karnataka', 'Andhra Pradesh', 'West Bengal'] },
      { name: 'Rose', sub: 'Cut & Loose Flowers', sci: 'Rosa hybrida', kn: 'ಗುಲಾಬಿ', hi: 'गुलाब', aliases: ['gulab', 'dutch rose', 'button rose'], vars: ['Taj Mahal Dutch Red', 'Panner Rose', 'Button Rose'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Tamil Nadu', 'Maharashtra', 'West Bengal', 'Uttar Pradesh'] },
      { name: 'Marigold', sub: 'Loose Garland Flowers', sci: 'Tagetes erecta', kn: 'ಚೆಂಡು ಹೂವು', hi: 'गेंदा', aliases: ['genda', 'chendu huvu'], vars: ['Arka Bangara', 'African Orange', 'French Yellow'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Madhya Pradesh', 'West Bengal', 'Gujarat', 'Tamil Nadu'] },
      { name: 'Chrysanthemum, Tuberose, Crossandra & Aster', sub: 'Traditional Floriculture', sci: 'Chrysanthemum morifolium', kn: 'ಸೇವಂತಿಗೆ / ಸುಗಂಧರಾಜ / ಕನಕಾಂಬರ', hi: 'गुलदाउदी / रजनीगंधा / एस्टर', aliases: ['chrysanthemum', 'sevanthi', 'tuberose', 'rajnigandha', 'crossandra', 'kanakambara', 'aster', 'gaillardia', 'calendula', 'celosia', 'hibiscus'], vars: ['Poornima White', 'Prajwal Tuberose', 'Arka Shravya Crossandra'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'West Bengal', 'Maharashtra'] },
      { name: 'Protected Cut Flowers (Gerbera, Carnation, Gladiolus, Lily, Orchid, Anthurium)', sub: 'Commercial Cut Flowers', sci: 'Gerbera jamesonii', kn: 'ಜರ್ಬೆರಾ / ಆರ್ಕಿಡ್ / ಲಿಲಿ', hi: 'जरबेरा / ऑर्किड / लिली / ट्यूलिप', aliases: ['gerbera', 'carnation', 'gladiolus', 'lily', 'tulip', 'orchid', 'anthurium', 'dahlia', 'zinnia', 'petunia', 'bougainvillea', 'bird of paradise', 'lisianthus', 'gypsophila', 'limonium', 'statice', 'heliconia'], vars: ['Polyhouse Gerbera', 'Dendrobium Orchid', 'Asiatic Lily', 'Kashmir Tulip'], unit: 'bunch', seasons: 'Polyhouse Year-round', states: ['Karnataka', 'Maharashtra', 'Sikkim', 'Himachal Pradesh', 'Uttarakhand', 'Jammu and Kashmir'] },
    ],
  },

  'medicinal-plants': {
    kind: 'biological_crop',
    items: [
      { name: 'Ashwagandha', sub: 'Root Medicinal Crops', sci: 'Withania somnifera', kn: 'ಅಶ್ವಗಂಧ', hi: 'अश्वगंधा', aliases: ['winter cherry'], vars: ['JA-20', 'Poshita', 'NMITLI-118'], unit: 'quintal', seasons: 'Kharif / Late Kharif', states: ['Madhya Pradesh', 'Rajasthan', 'Gujarat', 'Karnataka'] },
      { name: 'Tulsi (Holy Basil)', sub: 'Leaf Medicinal Crops', sci: 'Ocimum tenuiflorum', kn: 'ತುಳಸಿ', hi: 'तुलसी', aliases: ['holy basil'], vars: ['Rama Tulsi', 'Krishna Tulsi', 'CIM-Ayu'], unit: 'kg', seasons: 'Year-round', states: ['Uttar Pradesh', 'Madhya Pradesh', 'Karnataka', 'Rajasthan'] },
      { name: 'Aloe Vera', sub: 'Succulent Medicinal Crops', sci: 'Aloe barbadensis miller', kn: 'ಲೋಳೆಸರ', hi: 'एलोवेरा / घृतकुमारी', aliases: ['ghritkumari', 'lolesara'], vars: ['IC-111271', 'Sweet Aloe'], unit: 'quintal', seasons: 'Perennial', states: ['Rajasthan', 'Gujarat', 'Maharashtra', 'Karnataka'] },
      { name: 'Isabgol, Senna & Stevia', sub: 'Commercial Medicinal Crops', sci: 'Plantago ovata', kn: 'ಇಸಬ್ಗೋಲ್ / ಸೋನಾಮುಖಿ / ಸ್ಟೀವಿಯಾ', hi: 'ईसबगोल / सनाय / स्टीविया', aliases: ['isabgol', 'psyllium', 'senna', 'stevia', 'kalmegh', 'coleus'], vars: ['GI-2 Isabgol', 'Tinnevelly Senna', 'Sweet Leaf Stevia'], unit: 'quintal', seasons: 'Rabi / Perennial', states: ['Rajasthan', 'Gujarat', 'Tamil Nadu', 'Karnataka', 'Madhya Pradesh'] },
      { name: 'Ayurvedic Roots & Vines (Shatavari, Safed Musli, Giloy, Brahmi, Sarpagandha, Liquorice)', sub: 'Ayurvedic Herbs', sci: 'Asparagus racemosus', kn: 'ಶತಾವರಿ / ಅಮೃತಬಳ್ಳಿ / ಬ್ರಾಹ್ಮಿ', hi: 'शतावरी / सफेद मूसली / गिलोय / ब्राह्मी', aliases: ['safed musli', 'shatavari', 'sarpagandha', 'giloy', 'guduchi', 'brahmi', 'mandukaparni', 'vasaka', 'arjuna', 'periwinkle', 'guggul', 'chirata', 'haritaki', 'bibhitaki', 'liquorice', 'mulethi', 'dioscorea', 'acorus', 'belladonna', 'nux vomica'], vars: ['CIM-Shakti Shatavari', 'Vallabh Giloy', 'CIM-Jagriti Brahmi'], unit: 'kg', seasons: 'Perennial / Kharif', states: ['Madhya Pradesh', 'Uttarakhand', 'Chhattisgarh', 'Kerala', 'Karnataka'] },
    ],
  },

  'aromatic-crops': {
    kind: 'biological_crop',
    items: [
      { name: 'Lemongrass, Citronella & Palmarosa', sub: 'Aromatic Grasses', sci: 'Cymbopogon flexuosus', kn: 'ನಿಂಬೆ ಹುಲ್ಲು / ಸಿಟ್ರೊನೆಲ್ಲಾ', hi: 'लेमनग्रास / सिट्रोनेला / पामारोजा', aliases: ['lemongrass', 'citronella', 'palmarosa', 'cymbopogon'], vars: ['Krishna Lemongrass', 'CIM-Shikhar', 'Bio-13 Citronella', 'Trishna Palmarosa'], unit: 'kg', seasons: 'Perennial', states: ['Kerala', 'Karnataka', 'Assam', 'Uttar Pradesh', 'Maharashtra'] },
      { name: 'Vetiver / Khus & Patchouli', sub: 'Root & Leaf Oils', sci: 'Chrysopogon zizanioides', kn: 'ಲಾವಂಚ / ಪಚೌಲಿ', hi: 'खस / पचौली', aliases: ['vetiver', 'khus', 'lavancha', 'patchouli', 'sweet flag'], vars: ['CIM-Vridhi Vetiver', 'Johore Patchouli'], unit: 'kg', seasons: 'Perennial', states: ['Uttar Pradesh', 'Karnataka', 'Tamil Nadu', 'Assam'] },
      { name: 'Mint Oils (Japanese, Peppermint & Spearmint)', sub: 'Menthol Crops', sci: 'Mentha arvensis', kn: 'ಮೆಂಥಾ ಪುದೀನಾ', hi: 'मेंथा / पिपरमिंट', aliases: ['japanese mint', 'peppermint', 'spearmint', 'mentha'], vars: ['Kosi', 'CIM-Kranti', 'Kukrail Peppermint'], unit: 'kg', seasons: 'Zaid (Feb – June)', states: ['Uttar Pradesh', 'Punjab', 'Bihar', 'Madhya Pradesh'] },
      { name: 'Davana, Geranium, Lavender & Culinary Aromatic Herbs', sub: 'High-Value Essential Oils', sci: 'Artemisia pallens', kn: 'ದವನ / ಜಿರೇನಿಯಂ / ರೋಸ್ಮರಿ', hi: 'दवना / लैवेंडर / रोज़मेरी / कैमोमाइल', aliases: ['davana', 'geranium', 'lavender', 'basil', 'rosemary', 'thyme', 'oregano', 'sage', 'chamomile', 'ylang-ylang'], vars: ['Mysuru Davana', 'Kashmir Purple Lavender', 'Bourbon Geranium', 'German Chamomile'], unit: 'kg', seasons: 'Rabi / Hills', states: ['Karnataka', 'Jammu and Kashmir', 'Himachal Pradesh', 'Uttarakhand', 'Tamil Nadu'] },
    ],
  },

  'fodder-forage': {
    kind: 'biological_crop',
    items: [
      { name: 'Hybrid Napier & Perennial Grasses', sub: 'Perennial Green Fodder', sci: 'Pennisetum purpureum × glaucum', kn: 'ಹೈಬ್ರಿಡ್ ನೇಪಿಯರ್ ಹುಲ್ಲು', hi: 'हाइब्रिड नेपियर घास', aliases: ['napier grass', 'super napier', 'co-5', 'guinea grass', 'para grass', 'setaria', 'rhodes grass', 'dinanath grass'], vars: ['CO-5', 'Super Napier (Pakchong-1)', 'DHN-6', 'Guinea Grass'], unit: 'tonne', seasons: 'Perennial', states: ['Karnataka', 'Tamil Nadu', 'Maharashtra', 'Punjab', 'Gujarat'] },
      { name: 'Fodder Maize, Sorghum, Bajra & Oats', sub: 'Cereal Fodder', sci: 'Zea mays (Forage)', kn: 'ಮೇವಿನ ಜೋಳ / ಮೆಕ್ಕೆಜೋಳ', hi: 'चारा मक्का / ज्वार / जई', aliases: ['fodder sorghum', 'fodder maize', 'fodder bajra', 'fodder oats', 'sudan grass', 'fodder beet'], vars: ['African Tall Maize', 'SSG-59-3 Sudan Grass', 'Kent Fodder Oats'], unit: 'tonne', seasons: 'Kharif & Rabi', states: ['Punjab', 'Haryana', 'Uttar Pradesh', 'Karnataka', 'Rajasthan'] },
      { name: 'Berseem, Lucerne (Alfalfa), Stylo & Legume Fodder', sub: 'Legume Fodder', sci: 'Trifolium alexandrinum', kn: 'ಲೂಸರ್ನ್ / ಸ್ಟೈಲೋ ಮೇವು', hi: 'बरसीम / रिजका / लोबिया चारा', aliases: ['berseem', 'lucerne', 'alfalfa', 'fodder cowpea', 'stylo', 'hedge lucerne', 'cluster bean fodder', 'subabul'], vars: ['Wardan Berseem', 'RL-88 Lucerne', 'Stylo Hamata', 'Hedge Lucerne (Velimasal)'], unit: 'tonne', seasons: 'Rabi / Perennial', states: ['Punjab', 'Haryana', 'Gujarat', 'Maharashtra', 'Karnataka'] },
    ],
  },

  'green-manure': {
    kind: 'biological_crop',
    items: [
      { name: 'Dhaincha & Sesbania', sub: 'In-Situ Green Manure', sci: 'Sesbania aculeata', kn: 'ಡಯಾಂಚ / ಅಗಸೆ ಗೊಬ್ಬರ', hi: 'ढैंचा / सेस्बेनिया', aliases: ['dhaincha', 'sesbania', 'daincha'], vars: ['Sesbania aculeata', 'Sesbania rostrata'], unit: 'kg', seasons: 'Pre-Kharif (45 days)', states: ['Punjab', 'Uttar Pradesh', 'Karnataka', 'Tamil Nadu', 'Andhra Pradesh'] },
      { name: 'Sunn Hemp, Pillipesara & Glyricidia', sub: 'Green Leaf Manure & Cover Crops', sci: 'Crotalaria juncea', kn: 'ಸಣಬು / ಗ್ಲಿರಿಸಿಡಿಯಾ', hi: 'सनई / ग्लिरिसिडिया', aliases: ['sunn hemp', 'pillipesara', 'glyricidia', 'calopogonium', 'stylosanthes', 'clover', 'vetch'], vars: ['Sunn Hemp Green Manure', 'Glyricidia sepium Bund Crop', 'Pillipesara'], unit: 'kg', seasons: 'Kharif / Perennial', states: ['Karnataka', 'Andhra Pradesh', 'Tamil Nadu', 'Maharashtra', 'Kerala'] },
    ],
  },

  'nuts-dry-fruits': {
    kind: 'biological_crop',
    items: [
      { name: 'Almond, Walnut & Pistachio', sub: 'Temperate Tree Nuts', sci: 'Prunus dulcis', kn: 'ಬಾದಾಮಿ / ಆಕ್ರೋಟ್', hi: 'बादाम / अखरोट / पिस्ता', aliases: ['almond', 'badam', 'walnut', 'akhrot', 'pistachio', 'pecan', 'hazelnut', 'pine nut', 'chilgoza'], vars: ['Kashmir Kagzi Almond', 'Kashmir Paper-Shell Walnut', 'Kinnaur Chilgoza Pine Nut'], unit: 'kg', seasons: 'Aug – Oct', states: ['Jammu and Kashmir', 'Himachal Pradesh', 'Uttarakhand'] },
      { name: 'Cashew Kernel, Raisins, Dates & Chironji', sub: 'Dry Fruits & Kernels', sci: 'Anacardium occidentale', kn: 'ಗೋಡಂಬಿ / ಒಣ ದ್ರಾಕ್ಷಿ / ಖರ್ಜೂರ', hi: 'काजू / किशमिश / खजूर / चिरौंजी', aliases: ['cashew nut', 'raisins', 'kishmish', 'dates', 'chironji', 'dried fig', 'dried apricot', 'dried amla', 'dried ber'], vars: ['W240 Cashew Kernel', 'W320 Cashew', 'Sangli Green Raisins', 'Kutch Barhee Dates', 'Ladakh Dried Apricot'], unit: 'kg', seasons: 'Seasonal / Year-round', states: ['Maharashtra', 'Gujarat', 'Karnataka', 'Goa', 'Ladakh', 'Chhattisgarh'] },
    ],
  },

  agroforestry: {
    kind: 'agroforestry_product',
    items: [
      { name: 'Sandalwood & Red Sanders (Regulated Agroforestry)', sub: 'Regulated High-Value Timber', sci: 'Santalum album', kn: 'ಶ್ರೀಗಂಧ / ರಕ್ತಚಂದನ', hi: 'चंदन / लाल चंदन', aliases: ['sandalwood', 'red sanders', 'agarwood'], vars: ['Mysuru Santalum album (Licensed Farm Grown)', 'Red Sanders (Regulated)', 'Assam Agarwood'], unit: 'kg', seasons: 'Perennial (Legal Permit Required)', states: ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Assam'] },
      { name: 'Teak, Bamboo, Eucalyptus, Poplar & Casuarina', sub: 'Farm Forestry & Pulpwood', sci: 'Tectona grandis', kn: 'ತೇಗ / ಬಿದಿರು / ನೀಲಗಿರಿ', hi: 'सागौन / बाँस / यूकेलिप्टस / पॉपुलर', aliases: ['teak', 'bamboo', 'eucalyptus', 'poplar', 'casuarina', 'acacia', 'prosopis', 'neem timber', 'subabul'], vars: ['Nilambur Teak', 'Bambusa balcooa (Beema Bamboo)', 'Wimco Poplar', 'Casuarina Clone'], unit: 'tonne', seasons: 'Perennial Agroforestry', states: ['Karnataka', 'Kerala', 'Punjab', 'Haryana', 'Uttar Pradesh', 'Assam', 'Tamil Nadu'] },
    ],
  },

  'aquatic-crops': {
    kind: 'biological_crop',
    items: [
      { name: 'Makhana / Fox Nut', sub: 'Wetland Seed Crops', sci: 'Euryale ferox', kn: 'ಮಖಾನಾ', hi: 'मखाना', aliases: ['fox nut', 'gorgon nut', 'mithila makhana'], vars: ['Swarna Vaidehi', 'Sabour Makhana-1', 'Mithila GI'], unit: 'quintal', seasons: 'Feb – Oct (Pond Crop)', states: ['Bihar', 'West Bengal', 'Assam', 'Manipur', 'Madhya Pradesh'] },
      { name: 'Water Chestnut / Singhara', sub: 'Wetland Fruit Crops', sci: 'Trapa natans', kn: 'ಸಿಂಘಾಡಾ', hi: 'सिंघाड़ा', aliases: ['singhara', 'water caltrop'], vars: ['Green Spineless', 'Red Spined'], unit: 'quintal', seasons: 'Monsoon – Winter', states: ['Uttar Pradesh', 'Bihar', 'Madhya Pradesh', 'West Bengal', 'Odisha'] },
      { name: 'Water Spinach, Azolla, Duckweed & Aquatic Taro', sub: 'Aquatic Greens & Bio-Forage', sci: 'Ipomoea aquatica', kn: 'ಅಜೋಲ್ಲಾ / ಜಲ ಸೊಪ್ಪು', hi: 'कलमी साग / अजोला', aliases: ['water spinach', 'kalmi saag', 'azolla', 'duckweed', 'water lily', 'aquatic taro'], vars: ['Azolla pinnata (Bio-feed)', 'Kalmi Saag'], unit: 'kg', seasons: 'Perennial Wetland', states: ['West Bengal', 'Assam', 'Bihar', 'Kerala', 'Karnataka'] },
    ],
  },

  'seeds-nursery': {
    kind: 'planting_material',
    items: [
      { name: 'Certified Cereal & Millet Sowing Seeds', sub: 'Certified Field Crop Seeds', sci: 'Planting Material (Certified)', kn: 'ಪ್ರಮಾಣೀಕೃತ ಧಾನ್ಯ ಬಿತ್ತನೆ ಬೀಜ', hi: 'प्रमाणित अनाज बुवाई बीज', aliases: ['paddy seeds', 'wheat seeds', 'maize seeds', 'millet seeds', 'certified seeds', 'foundation seeds', 'breeder seeds'], vars: ['Paddy Sona Masuri Certified', 'Wheat HD-2967 Certified', 'Ragi GPU-28 Blue Tag', 'Hybrid Maize Seed'], unit: 'kg', seasons: 'Pre-Kharif & Pre-Rabi', states: ['Karnataka', 'Andhra Pradesh', 'Telangana', 'Punjab', 'Maharashtra'] },
      { name: 'Certified Pulse & Oilseed Sowing Seeds', sub: 'Certified Field Crop Seeds', sci: 'Planting Material (Certified)', kn: 'ಬೇಳೆಕಾಳು ಮತ್ತು ಎಣ್ಣೆಕಾಳು ಬಿತ್ತನೆ ಬೀಜ', hi: 'दाल व तिलहन बुवाई बीज', aliases: ['pulse seeds', 'oilseed seeds', 'groundnut sowing seed', 'soybean seed', 'open-pollinated seeds'], vars: ['Groundnut TMV-2 Certified', 'Tur TS-3R Certified', 'Soybean JS-335 Certified'], unit: 'kg', seasons: 'Pre-Kharif & Pre-Rabi', states: ['Karnataka', 'Gujarat', 'Madhya Pradesh', 'Maharashtra'] },
      { name: 'Vegetable, Flower & Medicinal Seeds & Seedlings', sub: 'Horticultural Seedlings', sci: 'Planting Material (Nursery)', kn: 'ತರಕಾರಿ ಮತ್ತು ಹೂವಿನ ಸಸಿಗಳು', hi: 'सब्जी व फूल पौध / बीज', aliases: ['vegetable seeds', 'vegetable seedlings', 'flower seedlings', 'medicinal plant seedlings', 'hybrid seeds'], vars: ['Arka Rakshak Tomato Seedlings', 'Pro-tray Chilli Seedlings', 'F1 Marigold Seedlings'], unit: 'piece', seasons: 'Year-round Nursery', states: ['Karnataka', 'Maharashtra', 'Tamil Nadu', 'Andhra Pradesh'] },
      { name: 'Grafted Fruit Saplings, Tissue Culture Banana & Plantation Seedlings', sub: 'Orchard & Plantation Nursery', sci: 'Planting Material (Grafted/TC)', kn: 'ಕಸಿ ಹಣ್ಣಿನ ಸಸಿಗಳು / ಅಂಗಾಂಶ ಕೃಷಿ ಬಾಳೆ', hi: 'कलमी फल पौधे / टिश्यू कल्चर केला', aliases: ['fruit saplings', 'grafted mango plants', 'banana suckers', 'tissue culture banana plants', 'coconut seedlings', 'arecanut seedlings', 'coffee seedlings', 'tea plants', 'pepper vines', 'cardamom seedlings', 'forestry saplings'], vars: ['Grafted Alphonso Mango', 'G9 Tissue Culture Banana', 'Tiptur Tall Coconut Seedling', 'Panniyur-1 Rooted Pepper Vine'], unit: 'piece', seasons: 'Monsoon Planting Window', states: ['Karnataka', 'Maharashtra', 'Kerala', 'Tamil Nadu', 'Andhra Pradesh'] },
    ],
  },

  'processed-commodities': {
    kind: 'processed_commodity',
    items: [
      { name: 'Jaggery / Gur, Khandsari & Sugar', sub: 'Sweeteners (Processed)', kn: 'ಬೆಲ್ಲ / ಸಕ್ಕರೆ', hi: 'गुड़ / खांडसारी / चीनी', aliases: ['jaggery', 'gur', 'bella', 'khandsari', 'sugar', 'mandya jaggery'], vars: ['Mandya Bucket Jaggery', 'Organic Jaggery Powder', 'Sulphur-Free Khandsari'], unit: 'quintal', seasons: 'Nov – May Milling', states: ['Uttar Pradesh', 'Maharashtra', 'Karnataka', 'Tamil Nadu'], srcCrop: 'Sugarcane', marketMap: 'Jaggery' },
      { name: 'Milled Grain Flours (Atta, Besan, Ragi & Millet Flour)', sub: 'Flours & Splits (Processed)', kn: 'ಗೋಧಿ ಹಿಟ್ಟು / ರಾಗಿ ಹಿಟ್ಟು / ಕಡಲೆ ಹಿಟ್ಟು', hi: 'आटा / बेसन / रागी आटा / सत्तू', aliases: ['wheat flour', 'atta', 'maida', 'semolina', 'rava', 'besan', 'chana sattu', 'rice flour', 'corn flour', 'millet flour', 'ragi flour'], vars: ['Stone-Ground Wheat Atta', 'Sprouted Ragi Flour', 'Chana Besan', 'Roasted Chana Sattu', 'Foxtail Millet Flour'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Maharashtra', 'Uttar Pradesh', 'Madhya Pradesh', 'Bihar'], srcCrop: 'Wheat' },
      { name: 'Cold-Pressed & Edible Agricultural Oils', sub: 'Edible Oils (Processed)', kn: 'ಗಾಣದ ಎಣ್ಣೆಗಳು', hi: 'कच्ची घानी तेल', aliases: ['mustard oil', 'groundnut oil', 'coconut oil', 'sesame oil', 'soybean oil', 'sunflower oil', 'rice bran oil'], vars: ['Wood-Pressed Groundnut Oil', 'Kachi Ghani Mustard Oil', 'Virgin Coconut Oil', 'Cold-Pressed Sesame Oil'], unit: 'litre', seasons: 'Year-round', states: ['Karnataka', 'Gujarat', 'Rajasthan', 'Kerala', 'Tamil Nadu'], srcCrop: 'Groundnut / Peanut' },
      { name: 'Ground Spice Powders & Tamarind Paste', sub: 'Processed Spices', kn: 'ಅರಿಶಿನ ಪುಡಿ / ಮೆಣಸಿನ ಪುಡಿ / ಹುಣಸೆ ಪೇಸ್ಟ್', hi: 'हल्दी पाउडर / मिर्च पाउडर / इमली पेस्ट', aliases: ['dried turmeric', 'turmeric powder', 'chilli powder', 'coriander powder', 'cumin powder', 'tamarind paste'], vars: ['High-Curcumin Turmeric Powder', 'Byadagi Chilli Powder', 'Roasted Cumin Powder', 'Seedless Tamarind Paste'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Andhra Pradesh', 'Maharashtra', 'Rajasthan', 'Tamil Nadu'], srcCrop: 'Turmeric' },
      { name: 'Raw Honey, Popped Makhana, Silk Cocoons & Coir Products', sub: 'Allied & Value-Added Goods', kn: 'ಜೇನುತುಪ್ಪ / ರೇಷ್ಮೆ ಗೂಡು / ತೆಂಗಿನ ನಾರು', hi: 'कच्चा शहद / भुना मखाना / रेशम कोकून / कॉयर', aliases: ['raw honey', 'popped makhana', 'coffee beans roasted', 'tea leaves processed', 'cocoa beans fermented', 'silk cocoons', 'raw jute', 'coir products'], vars: ['Coorg Forest Raw Honey', 'Popped Mithila Makhana', 'Ramanagara Bivoltine Silk Cocoons', 'Coir Pith Blocks'], unit: 'kg', seasons: 'Year-round', states: ['Karnataka', 'Bihar', 'Kerala', 'Tamil Nadu', 'West Bengal'], srcCrop: 'Makhana / Fox Nut' },
    ],
  },
};

export function buildMasterCropRecords(): NormalizedCropRecord[] {
  const records: NormalizedCropRecord[] = [];
  for (const [categorySlug, group] of Object.entries(RAW_TAXONOMY)) {
    for (const item of group.items) {
      const slug = slugify(`${item.name}`);
      const hasImg = Boolean(item.img);
      const hasGuide = Boolean(item.guide);
      records.push({
        slug,
        name: item.name,
        categorySlug,
        subcategory: item.sub,
        recordKind: group.kind,
        scientificName: item.sci || '',
        kannadaName: item.kn || '',
        hindiName: item.hi || '',
        aliases: item.aliases || [],
        varieties: item.vars || [],
        defaultUnit: item.unit || 'quintal',
        seasons: item.seasons || 'Seasonal',
        suitableStates: item.states || ['Karnataka'],
        imageUrl: item.img || '',
        imageStatus: hasImg ? 'verified_image' : 'placeholder',
        sourceCropName: item.srcCrop || '',
        marketCommodityMapping: item.marketMap || '',
        cultivationGuide: item.guide || null,
        sourceReference: item.guide?.source || 'e-NAM / ICAR Starting Reference Taxonomy',
        verificationStatus: hasImg && hasGuide ? 'verified_reference' : 'catalog_seeded',
      });
    }
  }
  return records;
}
