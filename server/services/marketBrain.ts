import { db } from '../db.ts';

export type WeightUnit = 'kg' | 'quintal' | 'ton';

export const UNIT_TO_KG: Record<WeightUnit, number> = {
  kg: 1,
  quintal: 100,
  ton: 1000,
};

export function normalizeWeightUnit(raw?: string): WeightUnit {
  const clean = (raw || 'quintal').trim().toLowerCase();
  if (clean === 'kg' || clean === 'kilogram' || clean === 'kgs') return 'kg';
  if (clean === 'ton' || clean === 'tonne' || clean === 'mt' || clean === 'tonnes') return 'ton';
  return 'quintal';
}

export function convertQuantity(value: number, fromUnit: WeightUnit, toUnit: WeightUnit): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error('Quantity must be a non-negative finite number.');
  }
  const kg = value * UNIT_TO_KG[fromUnit];
  return Number((kg / UNIT_TO_KG[toUnit]).toFixed(4));
}

export function convertPricePerUnit(price: number, fromUnit: WeightUnit, toUnit: WeightUnit): number {
  if (!Number.isFinite(price) || price < 0) {
    throw new Error('Price must be a non-negative finite number.');
  }
  const pricePerKg = price / UNIT_TO_KG[fromUnit];
  return Number((pricePerKg * UNIT_TO_KG[toUnit]).toFixed(2));
}

export interface PriceSeriesPoint {
  date: string;
  modalPrice: number;
  minPrice: number;
  maxPrice: number;
  arrivalTonnes: number;
  source: string;
  isVerifiedLive: boolean;
}

export function computeVolatilityMetrics(prices: number[]): {
  mean: number;
  stdDev: number;
  coefficientOfVariation: number;
  pctChange7d: number;
  trendDirection: 'upward' | 'downward' | 'stable';
  riskBand: 'low' | 'moderate' | 'high';
} {
  if (prices.length === 0) {
    return {
      mean: 0,
      stdDev: 0,
      coefficientOfVariation: 0,
      pctChange7d: 0,
      trendDirection: 'stable',
      riskBand: 'low',
    };
  }
  const mean = prices.reduce((acc, v) => acc + v, 0) / prices.length;
  const variance =
    prices.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / Math.max(1, prices.length);
  const stdDev = Math.sqrt(variance);
  const cov = mean > 0 ? (stdDev / mean) * 100 : 0;

  const recentIdx = prices.length - 1;
  const lookbackIdx = Math.max(0, prices.length - 8);
  const base = prices[lookbackIdx] || 1;
  const pctChange7d = ((prices[recentIdx] - base) / base) * 100;

  const trendDirection =
    pctChange7d > 2.2 ? 'upward' : pctChange7d < -2.2 ? 'downward' : 'stable';
  const riskBand = cov >= 12 ? 'high' : cov >= 6 ? 'moderate' : 'low';

  return {
    mean: Number(mean.toFixed(2)),
    stdDev: Number(stdDev.toFixed(2)),
    coefficientOfVariation: Number(cov.toFixed(2)),
    pctChange7d: Number(pctChange7d.toFixed(2)),
    trendDirection,
    riskBand,
  };
}

export function computeArrivalPriceCorrelation(arrivals: number[], prices: number[]): number {
  const n = Math.min(arrivals.length, prices.length);
  if (n < 3) return 0;
  const meanA = arrivals.slice(0, n).reduce((s, v) => s + v, 0) / n;
  const meanP = prices.slice(0, n).reduce((s, v) => s + v, 0) / n;

  let num = 0;
  let denA = 0;
  let denP = 0;
  for (let i = 0; i < n; i++) {
    const da = arrivals[i] - meanA;
    const dp = prices[i] - meanP;
    num += da * dp;
    denA += da * da;
    denP += dp * dp;
  }
  const denom = Math.sqrt(denA * denP);
  if (denom === 0) return 0;
  return Number((num / denom).toFixed(3));
}

export interface MarketFilterParams {
  state?: string;
  district?: string;
  mandi?: string;
  commodity?: string;
  days?: number;
  unit?: WeightUnit;
  minPrice?: number | null;
  maxPrice?: number | null;
}

export function queryMarketIntelligence(filters: MarketFilterParams) {
  const unit = filters.unit || 'quintal';
  const days = Math.min(90, Math.max(7, filters.days || 45));

  const commodityRows = db
    .prepare('SELECT * FROM commodities ORDER BY name ASC')
    .all() as Array<Record<string, unknown>>;
  const mandiRows = db
    .prepare('SELECT * FROM mandis ORDER BY district ASC, name ASC')
    .all() as Array<Record<string, unknown>>;

  const selectedCommodity =
    commodityRows.find(
      (c) => String(c.name).toLowerCase() === (filters.commodity || 'Tomato').toLowerCase()
    ) || commodityRows[0];

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (selectedCommodity) {
    conditions.push('mp.commodity_id = ?');
    params.push(Number(selectedCommodity.id));
  }
  if (filters.state && filters.state !== 'All') {
    conditions.push('m.state = ?');
    params.push(filters.state);
  }
  if (filters.district && filters.district !== 'All') {
    conditions.push('m.district = ?');
    params.push(filters.district);
  }
  if (filters.mandi && filters.mandi !== 'All') {
    conditions.push('m.name = ?');
    params.push(filters.mandi);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rawRows = db
    .prepare(
      `SELECT mp.*, m.name AS mandi_name, m.district, m.state, m.latitude, m.longitude,
              c.name AS commodity_name, c.local_name_kn, c.category AS commodity_category,
              COALESCE(ma.arrival_tonnes, 0) AS arrival_tonnes
       FROM market_prices mp
       JOIN mandis m ON mp.mandi_id = m.id
       JOIN commodities c ON mp.commodity_id = c.id
       LEFT JOIN market_arrivals ma
         ON ma.commodity_id = mp.commodity_id
        AND ma.mandi_id = mp.mandi_id
        AND ma.observation_date = mp.observation_date
       ${where}
       ORDER BY mp.observation_date DESC
       LIMIT ?`
    )
    .all(...params, days * 10) as Array<Record<string, unknown>>;

  // Filter by unit-converted price bounds if supplied
  const normalizedRows = rawRows
    .map((r) => {
      const srcUnit = normalizeWeightUnit(String(r.unit || 'quintal'));
      const modal = convertPricePerUnit(Number(r.modal_price), srcUnit, unit);
      const minP = convertPricePerUnit(Number(r.min_price), srcUnit, unit);
      const maxP = convertPricePerUnit(Number(r.max_price), srcUnit, unit);
      return {
        id: Number(r.id),
        commodity: String(r.commodity_name),
        localNameKn: String(r.local_name_kn || ''),
        category: String(r.commodity_category),
        mandiId: Number(r.mandi_id),
        mandiName: String(r.mandi_name),
        district: String(r.district),
        state: String(r.state),
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
        observationDate: String(r.observation_date),
        modalPrice: modal,
        minPrice: minP,
        maxPrice: maxP,
        unit,
        grade: String(r.grade || 'FAQ'),
        arrivalTonnes: Number(r.arrival_tonnes || 0),
        source: String(r.source),
        isVerifiedLive: Number(r.is_verified_live) === 1,
        validationStatus: String(r.validation_status),
        freshnessLabel: String(r.freshness_label),
        retrievedAt: String(r.retrieved_at),
      };
    })
    .filter((row) => {
      if (filters.minPrice !== null && filters.minPrice !== undefined && row.modalPrice < filters.minPrice) {
        return false;
      }
      if (filters.maxPrice !== null && filters.maxPrice !== undefined && row.modalPrice > filters.maxPrice) {
        return false;
      }
      return true;
    });

  // Aggregate daily time series across matched mandis
  const byDate = new Map<
    string,
    { sumModal: number; sumMin: number; sumMax: number; sumArr: number; count: number; isLive: boolean; source: string }
  >();
  for (const row of normalizedRows) {
    const existing = byDate.get(row.observationDate) || {
      sumModal: 0,
      sumMin: 0,
      sumMax: 0,
      sumArr: 0,
      count: 0,
      isLive: row.isVerifiedLive,
      source: row.source,
    };
    existing.sumModal += row.modalPrice;
    existing.sumMin += row.minPrice;
    existing.sumMax += row.maxPrice;
    existing.sumArr += row.arrivalTonnes;
    existing.count += 1;
    byDate.set(row.observationDate, existing);
  }

  const timeSeries: PriceSeriesPoint[] = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-days)
    .map(([date, agg]) => ({
      date,
      modalPrice: Number((agg.sumModal / agg.count).toFixed(2)),
      minPrice: Number((agg.sumMin / agg.count).toFixed(2)),
      maxPrice: Number((agg.sumMax / agg.count).toFixed(2)),
      arrivalTonnes: Number(agg.sumArr.toFixed(1)),
      source: agg.source,
      isVerifiedLive: agg.isLive,
    }));

  // Latest snapshot per mandi for market comparison
  const latestByMandi = new Map<string, (typeof normalizedRows)[number]>();
  for (const row of normalizedRows) {
    const prev = latestByMandi.get(row.mandiName);
    if (!prev || row.observationDate > prev.observationDate) {
      latestByMandi.set(row.mandiName, row);
    }
  }
  const marketComparison = Array.from(latestByMandi.values()).sort(
    (a, b) => b.modalPrice - a.modalPrice
  );

  // District aggregation
  const byDistrict = new Map<string, { sum: number; arr: number; count: number }>();
  for (const m of marketComparison) {
    const cur = byDistrict.get(m.district) || { sum: 0, arr: 0, count: 0 };
    cur.sum += m.modalPrice;
    cur.arr += m.arrivalTonnes;
    cur.count += 1;
    byDistrict.set(m.district, cur);
  }
  const districtBreakdown = Array.from(byDistrict.entries())
    .map(([district, v]) => ({
      district,
      avgPrice: Number((v.sum / v.count).toFixed(2)),
      totalArrivalsTonnes: Number(v.arr.toFixed(1)),
      mandiCount: v.count,
    }))
    .sort((a, b) => b.avgPrice - a.avgPrice);

  // Cross-commodity performance table (latest modal price + 7d change)
  const commoditySummary = commodityRows.map((c) => {
    const cPrices = db
      .prepare(
        `SELECT observation_date, AVG(modal_price) AS avg_modal
         FROM market_prices
         WHERE commodity_id = ?
         GROUP BY observation_date
         ORDER BY observation_date DESC
         LIMIT 10`
      )
      .all(Number(c.id)) as Array<{ observation_date: string; avg_modal: number }>;

    const latest = cPrices[0] ? convertPricePerUnit(cPrices[0].avg_modal, 'quintal', unit) : 0;
    const weekAgo = cPrices[Math.min(7, cPrices.length - 1)]
      ? convertPricePerUnit(cPrices[Math.min(7, cPrices.length - 1)].avg_modal, 'quintal', unit)
      : latest;
    const changePct = weekAgo > 0 ? Number((((latest - weekAgo) / weekAgo) * 100).toFixed(2)) : 0;

    return {
      id: Number(c.id),
      name: String(c.name),
      localNameKn: String(c.local_name_kn || ''),
      category: String(c.category),
      latestPrice: latest,
      change7dPct: changePct,
      unit,
      perishabilityDays: Number(c.perishability_days),
      latestDate: cPrices[0]?.observation_date || '',
    };
  });

  const modalArray = timeSeries.map((p) => p.modalPrice);
  const arrivalArray = timeSeries.map((p) => p.arrivalTonnes);
  const volatility = computeVolatilityMetrics(modalArray);
  const arrivalCorrelation = computeArrivalPriceCorrelation(arrivalArray, modalArray);

  // Seasonal pattern summary (weekday / weekly bucket index)
  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const byWeekday = weekdayNames.map((day, idx) => {
    const pts = timeSeries.filter((p) => new Date(p.date + 'T00:00:00Z').getUTCDay() === idx);
    const avg = pts.length > 0 ? pts.reduce((s, p) => s + p.modalPrice, 0) / pts.length : volatility.mean;
    const avgArr = pts.length > 0 ? pts.reduce((s, p) => s + p.arrivalTonnes, 0) / pts.length : 0;
    return {
      day,
      avgPrice: Number(avg.toFixed(2)),
      avgArrivalTonnes: Number(avgArr.toFixed(1)),
    };
  });

  const latestRecord = normalizedRows[0];
  const trustMetadata = {
    source: latestRecord?.source || 'AGMARKNET Reference Baseline (Demo Dataset)',
    observationDate: latestRecord?.observationDate || '',
    retrievedAt: latestRecord?.retrievedAt || new Date().toISOString(),
    geographicCoverage:
      filters.district && filters.district !== 'All'
        ? `${filters.district}, Karnataka`
        : 'Mysuru & Southern Karnataka APMC Network',
    commodity: selectedCommodity ? String(selectedCommodity.name) : 'Tomato',
    unit,
    validationStatus: latestRecord?.validationStatus || 'validated',
    freshness: latestRecord?.isVerifiedLive
      ? 'Verified Official Daily Report (Not Live Tick Feed)'
      : 'Reference Historical Baseline (Demo Mode — Configure DATA_GOV_API_KEY for Live Daily Sync)',
    isVerifiedLive: Boolean(latestRecord?.isVerifiedLive),
    confidenceLimitations:
      'Daily modal prices reflect reported APMC auction averages and vary by lot grade, moisture, and intraday auction timing.',
  };

  return {
    selectedCommodity: selectedCommodity ? String(selectedCommodity.name) : 'Tomato',
    unit,
    trustMetadata,
    volatility,
    arrivalCorrelation,
    timeSeries,
    marketComparison,
    districtBreakdown,
    seasonalByWeekday: byWeekday,
    commoditySummary,
    availableFilters: {
      commodities: commodityRows.map((c) => String(c.name)),
      districts: Array.from(new Set(mandiRows.map((m) => String(m.district)))),
      states: Array.from(new Set(mandiRows.map((m) => String(m.state)))),
      mandis: mandiRows.map((m) => ({
        id: Number(m.id),
        name: String(m.name),
        district: String(m.district),
        state: String(m.state),
      })),
    },
  };
}

export function buildFarmerKnowledgeGraph(farmerDistrict = 'Mysuru', cropNames: string[] = ['Tomato', 'Ragi']) {
  const district = farmerDistrict || 'Mysuru';
  const normalizedCrops = cropNames.length > 0 ? cropNames : ['Tomato', 'Ragi'];

  const nodes: Array<{ id: string; type: string; label: string; meta: string }> = [
    { id: 'loc', type: 'Location', label: `${district}, Karnataka`, meta: 'Origin farming zone' },
  ];
  const edges: Array<{ from: string; to: string; relation: string }> = [];
  const contextualRecommendations: Array<{
    crop: string;
    bestMandi: string;
    district: string;
    modalPriceQuintal: number;
    trend7dPct: number;
    rationale: string;
    dataLabel: string;
  }> = [];

  for (const crop of normalizedCrops.slice(0, 4)) {
    const matchedCommodity = db
      .prepare('SELECT * FROM commodities WHERE lower(name) LIKE ? LIMIT 1')
      .get(`%${crop.toLowerCase().split(' ')[0]}%`) as Record<string, unknown> | undefined;

    const commodityRow =
      matchedCommodity ||
      (db.prepare("SELECT * FROM commodities WHERE name = 'Tomato' LIMIT 1").get() as Record<string, unknown>);

    if (!commodityRow) continue;
    const cId = Number(commodityRow.id);
    const cName = String(commodityRow.name);

    nodes.push({ id: `crop_${cId}`, type: 'Commodity', label: cName, meta: String(commodityRow.category) });
    edges.push({ from: 'loc', to: `crop_${cId}`, relation: 'CULTIVATES' });

    const topMandi = db
      .prepare(
        `SELECT mp.modal_price, mp.observation_date, mp.is_verified_live, m.id AS mandi_id, m.name AS mandi_name, m.district
         FROM market_prices mp
         JOIN mandis m ON mp.mandi_id = m.id
         WHERE mp.commodity_id = ?
           AND mp.observation_date = (SELECT MAX(observation_date) FROM market_prices WHERE commodity_id = ?)
         ORDER BY mp.modal_price DESC
         LIMIT 1`
      )
      .get(cId, cId) as
      | {
          modal_price: number;
          observation_date: string;
          is_verified_live: number;
          mandi_id: number;
          mandi_name: string;
          district: string;
        }
      | undefined;

    if (topMandi) {
      const mNodeId = `mandi_${topMandi.mandi_id}`;
      if (!nodes.some((n) => n.id === mNodeId)) {
        nodes.push({ id: mNodeId, type: 'Mandi', label: topMandi.mandi_name, meta: topMandi.district });
      }
      edges.push({ from: `crop_${cId}`, to: mNodeId, relation: 'TOP_REALIZATION' });

      const recent = db
        .prepare(
          `SELECT modal_price FROM market_prices
           WHERE commodity_id = ? AND mandi_id = ?
           ORDER BY observation_date DESC LIMIT 8`
        )
        .all(cId, topMandi.mandi_id) as Array<{ modal_price: number }>;

      const oldest = recent[recent.length - 1]?.modal_price || topMandi.modal_price;
      const trend = oldest > 0 ? Number((((topMandi.modal_price - oldest) / oldest) * 100).toFixed(1)) : 0;

      contextualRecommendations.push({
        crop: cName,
        bestMandi: topMandi.mandi_name,
        district: topMandi.district,
        modalPriceQuintal: Number(topMandi.modal_price),
        trend7dPct: trend,
        rationale:
          trend > 2
            ? `${topMandi.mandi_name} shows +${trend}% 7-day price momentum for ${cName}; compare transport cost before dispatch.`
            : `${topMandi.mandi_name} leads recent modal realization at ₹${topMandi.modal_price}/quintal; verify net return after freight.`,
        dataLabel: topMandi.is_verified_live === 1 ? 'Verified Daily Market Data' : 'Reference Baseline Data',
      });
    }
  }

  return {
    originDistrict: district,
    nodes,
    edges,
    contextualRecommendations,
  };
}
