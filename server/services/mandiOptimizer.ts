import { db } from '../db.ts';
import { convertQuantity, type WeightUnit, normalizeWeightUnit, computeVolatilityMetrics } from './marketBrain.ts';
import { generateAndPersistForecast } from './forecastEngine.ts';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export const KARNATAKA_DISTRICTS: Record<string, GeoPoint> = {
  Mysuru: { lat: 12.2958, lng: 76.6394 },
  Mandya: { lat: 12.5218, lng: 76.8951 },
  Nanjangud: { lat: 12.1194, lng: 76.6806 },
  Chamarajanagar: { lat: 11.9261, lng: 76.9437 },
  Hassan: { lat: 13.0068, lng: 76.1004 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Kodagu: { lat: 12.3375, lng: 75.8069 },
  Tumakuru: { lat: 13.3379, lng: 77.1173 },
};

export function haversineRoadKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const straight = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  // Karnataka rural/highway road winding factor ~1.22
  return Number(Math.max(4, straight * 1.22).toFixed(1));
}

export interface NetReturnInput {
  quantityQuintals: number;
  sellingPricePerQuintal: number;
  distanceKm: number;
  transportRatePerKmPerQuintal: number;
  loadingPerQuintal: number;
  unloadingPerQuintal: number;
  commissionPct: number;
  packagingPerQuintal: number;
  otherCostTotal: number;
}

export interface NetReturnBreakdown {
  grossRevenue: number;
  transportCost: number;
  loadingCost: number;
  unloadingCost: number;
  commissionCost: number;
  packagingCost: number;
  otherCost: number;
  totalExpenses: number;
  netReturn: number;
  netPricePerQuintal: number;
  netPricePerKg: number;
  profitMarginPct: number;
}

export function calculateNetReturn(input: NetReturnInput): NetReturnBreakdown {
  if (input.quantityQuintals <= 0 || input.sellingPricePerQuintal < 0) {
    throw new Error('Quantity must be greater than zero and selling price must be non-negative.');
  }
  const grossRevenue = input.quantityQuintals * input.sellingPricePerQuintal;
  const transportCost = input.distanceKm * input.transportRatePerKmPerQuintal * input.quantityQuintals;
  const loadingCost = input.loadingPerQuintal * input.quantityQuintals;
  const unloadingCost = input.unloadingPerQuintal * input.quantityQuintals;
  const commissionCost = grossRevenue * (input.commissionPct / 100);
  const packagingCost = input.packagingPerQuintal * input.quantityQuintals;
  const otherCost = Math.max(0, input.otherCostTotal);
  const totalExpenses =
    transportCost + loadingCost + unloadingCost + commissionCost + packagingCost + otherCost;
  const netReturn = grossRevenue - totalExpenses;
  const netPricePerQuintal = netReturn / input.quantityQuintals;
  const netPricePerKg = netPricePerQuintal / 100;
  const profitMarginPct = grossRevenue > 0 ? (netReturn / grossRevenue) * 100 : 0;

  return {
    grossRevenue: Number(grossRevenue.toFixed(2)),
    transportCost: Number(transportCost.toFixed(2)),
    loadingCost: Number(loadingCost.toFixed(2)),
    unloadingCost: Number(unloadingCost.toFixed(2)),
    commissionCost: Number(commissionCost.toFixed(2)),
    packagingCost: Number(packagingCost.toFixed(2)),
    otherCost: Number(otherCost.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netReturn: Number(netReturn.toFixed(2)),
    netPricePerQuintal: Number(netPricePerQuintal.toFixed(2)),
    netPricePerKg: Number(netPricePerKg.toFixed(2)),
    profitMarginPct: Number(profitMarginPct.toFixed(1)),
  };
}

export interface OptimizeMandiRequest {
  commodity: string;
  originDistrict?: string;
  originLat?: number;
  originLng?: number;
  quantity: number;
  quantityUnit?: WeightUnit;
  grade?: string;
  transportRatePerKmPerQuintal?: number;
  packagingPerQuintal?: number;
  loadingOverride?: number | null;
  unloadingOverride?: number | null;
  commissionOverridePct?: number | null;
  otherCostTotal?: number;
}

export interface RankedMandiOption {
  rank: number;
  mandiId: number;
  mandiName: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  estimatedDriveMinutes: number;
  modalPricePerQuintal: number;
  minPricePerQuintal: number;
  maxPricePerQuintal: number;
  observationDate: string;
  enamEnabled: boolean;
  hasColdStorage: boolean;
  volatilityCoV: number;
  freshnessLabel: string;
  isVerifiedLive: boolean;
  dataQualityScore: number;
  compositeScore: number;
  breakdown: NetReturnBreakdown;
  explanation: string;
}

const GRADE_MULTIPLIER: Record<string, number> = {
  'Grade A+': 1.06,
  'Grade A': 1.02,
  FAQ: 1.0,
  'Grade B': 0.94,
};

export function optimizeMandiSelection(req: OptimizeMandiRequest): {
  commodity: string;
  originDistrict: string;
  originCoords: GeoPoint;
  quantityQuintals: number;
  grade: string;
  bestOption: RankedMandiOption | null;
  rankedMandis: RankedMandiOption[];
  warningNote: string;
} {
  const unit = normalizeWeightUnit(req.quantityUnit || 'quintal');
  const quantityQuintals = convertQuantity(Math.max(0.1, Number(req.quantity) || 10), unit, 'quintal');
  const originDistrict = req.originDistrict || 'Mysuru';
  const defaultOrigin = KARNATAKA_DISTRICTS[originDistrict] || KARNATAKA_DISTRICTS.Mysuru;
  const originCoords: GeoPoint = {
    lat: typeof req.originLat === 'number' && Number.isFinite(req.originLat) ? req.originLat : defaultOrigin.lat,
    lng: typeof req.originLng === 'number' && Number.isFinite(req.originLng) ? req.originLng : defaultOrigin.lng,
  };
  const grade = req.grade && GRADE_MULTIPLIER[req.grade] ? req.grade : 'FAQ';
  const gradeFactor = GRADE_MULTIPLIER[grade];

  const transportRate = Math.max(0, Number(req.transportRatePerKmPerQuintal ?? 2.8));
  const packagingPerQuintal = Math.max(0, Number(req.packagingPerQuintal ?? 45));
  const otherCostTotal = Math.max(0, Number(req.otherCostTotal ?? 150));

  const commodityRow =
    (db
      .prepare('SELECT * FROM commodities WHERE lower(name) = lower(?)')
      .get(req.commodity || 'Tomato') as Record<string, unknown> | undefined) ||
    (db.prepare('SELECT * FROM commodities ORDER BY id ASC LIMIT 1').get() as Record<string, unknown>);

  const mandis = db.prepare('SELECT * FROM mandis ORDER BY id ASC').all() as Array<Record<string, unknown>>;

  const scored: Omit<RankedMandiOption, 'rank'>[] = [];

  for (const m of mandis) {
    const mId = Number(m.id);
    const recentRows = db
      .prepare(
        `SELECT observation_date, min_price, max_price, modal_price, is_verified_live, freshness_label
         FROM market_prices
         WHERE commodity_id = ? AND mandi_id = ?
         ORDER BY observation_date DESC
         LIMIT 14`
      )
      .all(Number(commodityRow.id), mId) as Array<{
      observation_date: string;
      min_price: number;
      max_price: number;
      modal_price: number;
      is_verified_live: number;
      freshness_label: string;
    }>;

    if (recentRows.length === 0) continue;
    const latest = recentRows[0];
    const adjustedModal = Number((latest.modal_price * gradeFactor).toFixed(2));
    const distanceKm = haversineRoadKm(originCoords, {
      lat: Number(m.latitude),
      lng: Number(m.longitude),
    });
    const estimatedDriveMinutes = Math.round((distanceKm / 42) * 60);

    const loadingPerQuintal =
      req.loadingOverride !== null && req.loadingOverride !== undefined
        ? Math.max(0, Number(req.loadingOverride))
        : Number(m.loading_fee_per_quintal);
    const unloadingPerQuintal =
      req.unloadingOverride !== null && req.unloadingOverride !== undefined
        ? Math.max(0, Number(req.unloadingOverride))
        : Number(m.unloading_fee_per_quintal);
    const commissionPct =
      req.commissionOverridePct !== null && req.commissionOverridePct !== undefined
        ? Math.max(0, Number(req.commissionOverridePct))
        : Number(m.commission_pct);

    const breakdown = calculateNetReturn({
      quantityQuintals,
      sellingPricePerQuintal: adjustedModal,
      distanceKm,
      transportRatePerKmPerQuintal: transportRate,
      loadingPerQuintal,
      unloadingPerQuintal,
      commissionPct,
      packagingPerQuintal,
      otherCostTotal,
    });

    const vol = computeVolatilityMetrics(recentRows.map((r) => r.modal_price).reverse());
    const dataQualityScore = latest.is_verified_live === 1 ? 94 : 82;

    scored.push({
      mandiId: mId,
      mandiName: String(m.name),
      district: String(m.district),
      state: String(m.state),
      latitude: Number(m.latitude),
      longitude: Number(m.longitude),
      distanceKm,
      estimatedDriveMinutes,
      modalPricePerQuintal: adjustedModal,
      minPricePerQuintal: Number((latest.min_price * gradeFactor).toFixed(2)),
      maxPricePerQuintal: Number((latest.max_price * gradeFactor).toFixed(2)),
      observationDate: latest.observation_date,
      enamEnabled: Number(m.enam_enabled) === 1,
      hasColdStorage: Number(m.has_cold_storage) === 1,
      volatilityCoV: vol.coefficientOfVariation,
      freshnessLabel: latest.is_verified_live === 1 ? 'Verified Daily Feed' : 'Reference Baseline',
      isVerifiedLive: latest.is_verified_live === 1,
      dataQualityScore,
      compositeScore: 0,
      breakdown,
      explanation: '',
    });
  }

  // Compute multi-factor composite score anchored primarily on Net Return (65%) + Stability (15%) + Distance/Perishability (10%) + Data Quality (10%)
  const maxNet = Math.max(...scored.map((s) => s.breakdown.netReturn), 1);
  const minNet = Math.min(...scored.map((s) => s.breakdown.netReturn), 0);
  const netSpan = Math.max(1, maxNet - minNet);

  for (const s of scored) {
    const netScore = ((s.breakdown.netReturn - minNet) / netSpan) * 100;
    const stabilityScore = Math.max(0, 100 - s.volatilityCoV * 4.5);
    const proximityScore = Math.max(0, 100 - s.distanceKm * 0.45);
    s.compositeScore = Number(
      (0.65 * netScore + 0.15 * stabilityScore + 0.1 * proximityScore + 0.1 * s.dataQualityScore).toFixed(1)
    );
  }

  // Primary ranking by Net Return (tie-break on composite score) so farmer profit always leads
  scored.sort((a, b) => {
    if (Math.abs(b.breakdown.netReturn - a.breakdown.netReturn) > 1) {
      return b.breakdown.netReturn - a.breakdown.netReturn;
    }
    return b.compositeScore - a.compositeScore;
  });

  const localBaseline =
    scored.find((s) => s.district.toLowerCase() === originDistrict.toLowerCase()) || scored[scored.length - 1];

  const rankedMandis: RankedMandiOption[] = scored.map((item, idx) => {
    const delta = localBaseline ? item.breakdown.netReturn - localBaseline.breakdown.netReturn : 0;
    const explanation =
      idx === 0
        ? delta > 100
          ? `Highest estimated net return: +₹${Math.round(delta).toLocaleString('en-IN')} above ${localBaseline.mandiName} even after ₹${Math.round(item.breakdown.transportCost).toLocaleString('en-IN')} freight (${item.distanceKm} km).`
          : `Best net realization at ₹${Math.round(item.breakdown.netReturn).toLocaleString('en-IN')} with ${item.distanceKm} km haul and ${item.volatilityCoV}% price volatility.`
        : `Estimated net return ₹${Math.round(item.breakdown.netReturn).toLocaleString('en-IN')} (${item.distanceKm} km haul, transport ₹${Math.round(item.breakdown.transportCost).toLocaleString('en-IN')}).`;

    return {
      rank: idx + 1,
      ...item,
      explanation,
    };
  });

  return {
    commodity: String(commodityRow.name),
    originDistrict,
    originCoords,
    quantityQuintals: Number(quantityQuintals.toFixed(2)),
    grade,
    bestOption: rankedMandis[0] || null,
    rankedMandis,
    warningNote:
      'Net returns are decision-support estimates based on reported modal prices and your entered freight/handling assumptions. Always confirm live auction rates and mandi arrival queues before dispatch.',
  };
}

export function buildProfitScenarios(req: OptimizeMandiRequest & { waitDays?: number }) {
  const opt = optimizeMandiSelection(req);
  const waitDays = Math.min(14, Math.max(3, Number(req.waitDays ?? 7)));

  const commodityRow = db
    .prepare('SELECT * FROM commodities WHERE lower(name) = lower(?)')
    .get(opt.commodity) as
    | {
        perishability_days: number;
        storage_cost_per_quintal_day: number;
        spoilage_rate_per_day: number;
      }
    | undefined;

  const perishabilityDays = commodityRow?.perishability_days ?? 7;
  const storagePerQDay = commodityRow?.storage_cost_per_quintal_day ?? 18;
  const spoilagePerDay = commodityRow?.spoilage_rate_per_day ?? 0.03;

  const localMandi =
    opt.rankedMandis.find((m) => m.district.toLowerCase() === opt.originDistrict.toLowerCase()) ||
    opt.rankedMandis[0];
  const altMandi =
    opt.rankedMandis.find((m) => m.mandiId !== localMandi?.mandiId) || opt.rankedMandis[0];

  if (!localMandi || !altMandi) {
    return {
      commodity: opt.commodity,
      quantityQuintals: opt.quantityQuintals,
      scenarios: [],
    };
  }

  const forecast = generateAndPersistForecast(opt.commodity, opt.bestOption?.mandiName || localMandi.mandiName, waitDays <= 7 ? 7 : 14);
  const targetForecastPt =
    forecast.status === 'ok' && forecast.forecast.length > 0
      ? forecast.forecast[Math.min(waitDays - 1, forecast.forecast.length - 1)]
      : null;

  const expectedFuturePrice = targetForecastPt
    ? targetForecastPt.predictedPrice
    : localMandi.modalPricePerQuintal;
  const lowerFuturePrice = targetForecastPt
    ? targetForecastPt.lowerBound80
    : localMandi.modalPricePerQuintal * 0.92;
  const upperFuturePrice = targetForecastPt
    ? targetForecastPt.upperBound80
    : localMandi.modalPricePerQuintal * 1.08;

  const storageCost = storagePerQDay * waitDays * opt.quantityQuintals;
  const effectiveSpoilageRate = Math.min(0.45, spoilagePerDay * waitDays);
  const sellableQtyAfterWait = Math.max(0.1, opt.quantityQuintals * (1 - effectiveSpoilageRate));

  const waitBreakdown = calculateNetReturn({
    quantityQuintals: sellableQtyAfterWait,
    sellingPricePerQuintal: expectedFuturePrice,
    distanceKm: localMandi.distanceKm,
    transportRatePerKmPerQuintal: Number(req.transportRatePerKmPerQuintal ?? 2.8),
    loadingPerQuintal: localMandi.breakdown.loadingCost / opt.quantityQuintals,
    unloadingPerQuintal: localMandi.breakdown.unloadingCost / opt.quantityQuintals,
    commissionPct: 2.0,
    packagingPerQuintal: Number(req.packagingPerQuintal ?? 45),
    otherCostTotal: Number(req.otherCostTotal ?? 150) + storageCost,
  });

  const downsideNet = Number(
    (
      sellableQtyAfterWait * lowerFuturePrice -
      waitBreakdown.totalExpenses
    ).toFixed(2)
  );
  const upsideNet = Number(
    (
      sellableQtyAfterWait * upperFuturePrice -
      waitBreakdown.totalExpenses
    ).toFixed(2)
  );

  const highSpoilageWarning = waitDays > perishabilityDays;

  return {
    commodity: opt.commodity,
    quantityQuintals: opt.quantityQuintals,
    waitDays,
    perishabilityDays,
    scenarios: [
      {
        id: 'sell_now_local',
        title: `Scenario 1: Sell Now at ${localMandi.mandiName}`,
        subtitle: `Immediate dispatch · ${localMandi.distanceKm} km`,
        estimatedNetReturn: localMandi.breakdown.netReturn,
        grossRevenue: localMandi.breakdown.grossRevenue,
        totalExpenses: localMandi.breakdown.totalExpenses,
        riskLevel: 'Low Execution Risk',
        dataTag: localMandi.freshnessLabel,
        notes: `Avoids storage & spoilage loss. Realizes ~₹${localMandi.breakdown.netPricePerKg}/kg net after mandi fees.`,
      },
      {
        id: 'alternative_mandi',
        title: `Scenario 2: Dispatch to ${altMandi.mandiName}`,
        subtitle: `Higher-price corridor · ${altMandi.distanceKm} km (${altMandi.estimatedDriveMinutes} min)`,
        estimatedNetReturn: altMandi.breakdown.netReturn,
        grossRevenue: altMandi.breakdown.grossRevenue,
        totalExpenses: altMandi.breakdown.totalExpenses,
        riskLevel: altMandi.distanceKm > 90 ? 'Moderate Transit Risk' : 'Low-Moderate Risk',
        dataTag: altMandi.freshnessLabel,
        notes: `Net difference vs local mandi: ${altMandi.breakdown.netReturn >= localMandi.breakdown.netReturn ? '+' : ''}₹${Math.round(altMandi.breakdown.netReturn - localMandi.breakdown.netReturn).toLocaleString('en-IN')}. Includes ₹${Math.round(altMandi.breakdown.transportCost).toLocaleString('en-IN')} freight.`,
      },
      {
        id: 'wait_forecast',
        title: `Scenario 3: Hold ${waitDays} Days (AI Forecast)`,
        subtitle: `Projected price ₹${expectedFuturePrice}/qtl · Est. ${(effectiveSpoilageRate * 100).toFixed(1)}% weight/spoilage loss`,
        estimatedNetReturn: waitBreakdown.netReturn,
        grossRevenue: waitBreakdown.grossRevenue,
        totalExpenses: waitBreakdown.totalExpenses,
        downsideNetReturn: downsideNet,
        upsideNetReturn: upsideNet,
        storageCost: Number(storageCost.toFixed(2)),
        spoilagePct: Number((effectiveSpoilageRate * 100).toFixed(1)),
        riskLevel: highSpoilageWarning ? 'High Spoilage & Forecast Risk' : 'Moderate Forecast Uncertainty',
        dataTag: 'AI Estimate (Probabilistic)',
        notes: highSpoilageWarning
          ? `WARNING: ${waitDays} days exceeds typical ${perishabilityDays}-day shelf life for ${opt.commodity} without cold storage. 80% outcome range: ₹${Math.round(downsideNet).toLocaleString('en-IN')} to ₹${Math.round(upsideNet).toLocaleString('en-IN')}.`
          : `Includes ₹${Math.round(storageCost).toLocaleString('en-IN')} storage cost. 80% confidence net return band: ₹${Math.round(downsideNet).toLocaleString('en-IN')} – ₹${Math.round(upsideNet).toLocaleString('en-IN')}.`,
      },
    ],
  };
}
