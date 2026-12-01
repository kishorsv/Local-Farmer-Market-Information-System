import { db } from '../db.ts';

export interface SeriesObservation {
  date: string;
  price: number;
}

export interface ModelEvaluation {
  modelName: string;
  version: string;
  mae: number;
  rmse: number;
  mape: number;
  coverage80: number;
  directionalAccuracy: number;
  trainSamples: number;
  valSamples: number;
  testSamples: number;
}

export interface ForecastPoint {
  date: string;
  predictedPrice: number;
  lowerBound80: number;
  upperBound80: number;
  lowerBound95: number;
  upperBound95: number;
}

export interface ForecastResult {
  status: 'ok' | 'insufficient_data';
  reason?: string;
  commodity: string;
  mandi: string;
  horizonDays: number;
  unit: 'quintal';
  modelVersion: string;
  selectedModel: string;
  dataPointsUsed: number;
  lastObservationDate: string;
  lastObservedPrice: number;
  expectedChangePct: number;
  evaluations: ModelEvaluation[];
  historical: SeriesObservation[];
  forecast: ForecastPoint[];
  uncertaintyNotice: string;
  dataTrustLabel: string;
}

/**
 * Minimum historical daily observations required per horizon to prevent misleading extrapolation.
 */
export function minRequiredPointsForHorizon(horizonDays: number): number {
  if (horizonDays <= 7) return 14;
  if (horizonDays <= 14) return 28;
  return 45;
}

/**
 * Strict chronological train/validation/test split with zero future data leakage.
 */
export function splitTimeSeriesChronologically(values: number[]): {
  train: number[];
  val: number[];
  test: number[];
} {
  const n = values.length;
  const trainEnd = Math.max(5, Math.floor(n * 0.65));
  const valEnd = Math.max(trainEnd + 2, Math.floor(n * 0.82));
  return {
    train: values.slice(0, trainEnd),
    val: values.slice(trainEnd, valEnd),
    test: values.slice(valEnd),
  };
}

function predictMovingAverage(history: number[], steps: number, window = 7): number[] {
  const buf = [...history];
  const out: number[] = [];
  for (let i = 0; i < steps; i++) {
    const slice = buf.slice(-Math.min(window, buf.length));
    const avg = slice.reduce((s, v) => s + v, 0) / Math.max(1, slice.length);
    out.push(avg);
    buf.push(avg);
  }
  return out;
}

function predictHoltExponentialSmoothing(
  history: number[],
  steps: number,
  alpha = 0.42,
  beta = 0.12,
  damping = 0.85
): number[] {
  if (history.length < 2) {
    return Array.from({ length: steps }, () => history[0] || 0);
  }
  let level = history[0];
  let trend = history[1] - history[0];
  for (let i = 1; i < history.length; i++) {
    const prevLevel = level;
    level = alpha * history[i] + (1 - alpha) * (level + damping * trend);
    trend = beta * (level - prevLevel) + (1 - beta) * damping * trend;
  }
  const out: number[] = [];
  let phiSum = 0;
  for (let h = 1; h <= steps; h++) {
    phiSum += Math.pow(damping, h);
    out.push(Math.max(1, level + phiSum * trend));
  }
  return out;
}

function predictSeasonalNaive(history: number[], steps: number, seasonLength = 7): number[] {
  const out: number[] = [];
  for (let h = 0; h < steps; h++) {
    const idx = history.length - seasonLength + (h % seasonLength);
    const val = idx >= 0 ? history[idx] : history[history.length - 1] || 0;
    out.push(val);
  }
  return out;
}

/**
 * Ridge-regularized linear trend + 7-day Fourier seasonality regression trained strictly on past points.
 */
function predictRidgeTrendSeasonal(history: number[], steps: number, lambda = 2.0): number[] {
  const n = history.length;
  if (n < 7) return predictMovingAverage(history, steps);

  // Build design matrix X: [1, t_norm, sin(2pi*t/7), cos(2pi*t/7)]
  const p = 4;
  const xtx: number[][] = Array.from({ length: p }, () => Array(p).fill(0));
  const xty: number[] = Array(p).fill(0);

  for (let t = 0; t < n; t++) {
    const tNorm = (t - n / 2) / Math.max(1, n);
    const angle = (2 * Math.PI * t) / 7;
    const row = [1, tNorm, Math.sin(angle), Math.cos(angle)];
    const y = history[t];
    for (let i = 0; i < p; i++) {
      xty[i] += row[i] * y;
      for (let j = 0; j < p; j++) {
        xtx[i][j] += row[i] * row[j];
      }
    }
  }
  // Ridge penalty on non-intercept weights
  for (let i = 1; i < p; i++) {
    xtx[i][i] += lambda;
  }

  // Gaussian elimination for 4x4 system
  const aug = xtx.map((r, idx) => [...r, xty[idx]]);
  for (let col = 0; col < p; col++) {
    let pivot = col;
    for (let r = col + 1; r < p; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const div = aug[col][col] || 1e-8;
    for (let c = col; c <= p; c++) aug[col][c] /= div;
    for (let r = 0; r < p; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = col; c <= p; c++) aug[r][c] -= factor * aug[col][c];
    }
  }
  const beta = aug.map((r) => r[p]);

  const out: number[] = [];
  for (let h = 0; h < steps; h++) {
    const t = n + h;
    const tNorm = (t - n / 2) / Math.max(1, n);
    const angle = (2 * Math.PI * t) / 7;
    const pred = beta[0] + beta[1] * tNorm + beta[2] * Math.sin(angle) + beta[3] * Math.cos(angle);
    out.push(Math.max(1, pred));
  }
  return out;
}

function evaluateModel(
  modelName: string,
  version: string,
  train: number[],
  val: number[],
  test: number[],
  predictor: (hist: number[], steps: number) => number[]
): { evalMetrics: ModelEvaluation; residualStd: number } {
  // Fit on train, evaluate on val to get residual std; then fit on train+val, evaluate on held-out test
  const valPreds = predictor(train, val.length);
  const valResiduals = val.map((actual, i) => actual - (valPreds[i] ?? actual));
  const residualStd = Math.sqrt(
    valResiduals.reduce((s, r) => s + r * r, 0) / Math.max(1, valResiduals.length)
  );

  const combinedTrainVal = [...train, ...val];
  const testPreds = predictor(combinedTrainVal, test.length);

  let absErr = 0;
  let sqErr = 0;
  let pctErr = 0;
  let inside80 = 0;
  let dirMatches = 0;
  const lastKnown = combinedTrainVal[combinedTrainVal.length - 1] || 1;

  for (let i = 0; i < test.length; i++) {
    const actual = test[i];
    const pred = testPreds[i] ?? lastKnown;
    const err = Math.abs(actual - pred);
    absErr += err;
    sqErr += err * err;
    pctErr += actual > 0 ? (err / actual) * 100 : 0;

    const halfWidth80 = Math.max(actual * 0.03, 1.28 * residualStd * Math.sqrt(1 + i * 0.12));
    if (Math.abs(actual - pred) <= halfWidth80) inside80 += 1;

    const prevActual = i === 0 ? lastKnown : test[i - 1];
    const prevPred = i === 0 ? lastKnown : testPreds[i - 1];
    if (Math.sign(actual - prevActual) === Math.sign(pred - prevPred)) {
      dirMatches += 1;
    }
  }

  const m = Math.max(1, test.length);
  return {
    residualStd: Math.max(residualStd, lastKnown * 0.025),
    evalMetrics: {
      modelName,
      version,
      mae: Number((absErr / m).toFixed(2)),
      rmse: Number(Math.sqrt(sqErr / m).toFixed(2)),
      mape: Number((pctErr / m).toFixed(2)),
      coverage80: Number(((inside80 / m) * 100).toFixed(1)),
      directionalAccuracy: Number(((dirMatches / m) * 100).toFixed(1)),
      trainSamples: train.length,
      valSamples: val.length,
      testSamples: test.length,
    },
  };
}

export function runTimeSeriesForecast(
  observations: SeriesObservation[],
  horizonDays: number,
  meta: { commodity: string; mandi: string; isVerifiedLive: boolean }
): ForecastResult {
  const sorted = [...observations].sort((a, b) => a.date.localeCompare(b.date));
  const minRequired = minRequiredPointsForHorizon(horizonDays);
  const lastObs = sorted[sorted.length - 1];

  if (sorted.length < minRequired || !lastObs) {
    return {
      status: 'insufficient_data',
      reason: `Forecasting for a ${horizonDays}-day horizon requires at least ${minRequired} historical observations. Only ${sorted.length} records are available.`,
      commodity: meta.commodity,
      mandi: meta.mandi,
      horizonDays,
      unit: 'quintal',
      modelVersion: 'krishi-ts-v1.2',
      selectedModel: 'disabled',
      dataPointsUsed: sorted.length,
      lastObservationDate: lastObs?.date || '',
      lastObservedPrice: lastObs?.price || 0,
      expectedChangePct: 0,
      evaluations: [],
      historical: sorted,
      forecast: [],
      uncertaintyNotice:
        'Forecasting is automatically disabled when historical coverage is insufficient to prevent unreliable price guidance.',
      dataTrustLabel: meta.isVerifiedLive ? 'Verified Daily Market Data' : 'Reference Historical Baseline',
    };
  }

  const values = sorted.map((o) => o.price);
  const { train, val, test } = splitTimeSeriesChronologically(values);

  const candidates: Array<{
    name: string;
    fn: (hist: number[], steps: number) => number[];
  }> = [
    { name: 'Moving Average (7d)', fn: (h, s) => predictMovingAverage(h, s, 7) },
    { name: 'Damped Holt Exponential Smoothing', fn: (h, s) => predictHoltExponentialSmoothing(h, s) },
    { name: 'Seasonal Naive (7d)', fn: (h, s) => predictSeasonalNaive(h, s, 7) },
    { name: 'Ridge Trend + Seasonality', fn: (h, s) => predictRidgeTrendSeasonal(h, s) },
  ];

  // Add weighted ensemble combining Holt + Ridge + Moving Average
  const ensembleFn = (h: number[], s: number[]) => {
    const pHolt = predictHoltExponentialSmoothing(h, s.length);
    const pRidge = predictRidgeTrendSeasonal(h, s.length);
    const pMa = predictMovingAverage(h, s.length, 7);
    return pHolt.map((v, i) => 0.45 * v + 0.35 * pRidge[i] + 0.2 * pMa[i]);
  };
  candidates.push({
    name: 'Krishi Ensemble (Holt + Ridge + MA)',
    fn: (h, steps) => ensembleFn(h, Array(steps).fill(0)),
  });

  const version = 'krishi-ts-v1.2';
  const evaluated = candidates.map((c) => {
    const res = evaluateModel(c.name, version, train, val, test, c.fn);
    return { candidate: c, ...res };
  });

  // Select best model by lowest held-out RMSE
  evaluated.sort((a, b) => a.evalMetrics.rmse - b.evalMetrics.rmse);
  const winner = evaluated[0];
  const rawForecast = winner.candidate.fn(values, horizonDays);

  const lastDate = new Date(lastObs.date + 'T00:00:00Z');
  const forecast: ForecastPoint[] = rawForecast.map((pred, idx) => {
    const dt = new Date(lastDate.getTime() + (idx + 1) * 86400 * 1000);
    const horizonGrowth = Math.sqrt(1 + (idx + 1) * 0.16);
    const sigma = winner.residualStd * horizonGrowth;
    const predictedPrice = Number(pred.toFixed(2));
    return {
      date: dt.toISOString().slice(0, 10),
      predictedPrice,
      lowerBound80: Number(Math.max(50, predictedPrice - 1.28 * sigma).toFixed(2)),
      upperBound80: Number((predictedPrice + 1.28 * sigma).toFixed(2)),
      lowerBound95: Number(Math.max(50, predictedPrice - 1.96 * sigma).toFixed(2)),
      upperBound95: Number((predictedPrice + 1.96 * sigma).toFixed(2)),
    };
  });

  const endPrice = forecast[forecast.length - 1]?.predictedPrice || lastObs.price;
  const expectedChangePct =
    lastObs.price > 0 ? Number((((endPrice - lastObs.price) / lastObs.price) * 100).toFixed(2)) : 0;

  return {
    status: 'ok',
    commodity: meta.commodity,
    mandi: meta.mandi,
    horizonDays,
    unit: 'quintal',
    modelVersion: version,
    selectedModel: winner.evalMetrics.modelName,
    dataPointsUsed: sorted.length,
    lastObservationDate: lastObs.date,
    lastObservedPrice: Number(lastObs.price.toFixed(2)),
    expectedChangePct,
    evaluations: evaluated.map((e) => e.evalMetrics),
    historical: sorted.slice(-30),
    forecast,
    uncertaintyNotice:
      'Forecasts are probabilistic AI estimates derived from historical price patterns. Sudden rainfall, mandi strikes, or policy shifts can move actual auction prices outside the 80%–95% prediction bands.',
    dataTrustLabel: meta.isVerifiedLive ? 'Verified Daily Market Data' : 'Reference Historical Baseline',
  };
}

export function generateAndPersistForecast(
  commodityName: string,
  mandiName: string,
  horizonDays: number
): ForecastResult {
  const validHorizon = horizonDays === 14 ? 14 : horizonDays === 30 ? 30 : 7;

  const commodity =
    (db
      .prepare('SELECT id, name FROM commodities WHERE lower(name) = lower(?)')
      .get(commodityName) as { id: number; name: string } | undefined) ||
    (db.prepare('SELECT id, name FROM commodities ORDER BY id ASC LIMIT 1').get() as {
      id: number;
      name: string;
    });

  const mandi =
    (db
      .prepare('SELECT id, name FROM mandis WHERE lower(name) = lower(?)')
      .get(mandiName) as { id: number; name: string } | undefined) ||
    (db.prepare("SELECT id, name FROM mandis WHERE district = 'Mysuru' LIMIT 1").get() as {
      id: number;
      name: string;
    });

  const rows = db
    .prepare(
      `SELECT observation_date, modal_price, is_verified_live
       FROM market_prices
       WHERE commodity_id = ? AND mandi_id = ?
       ORDER BY observation_date ASC`
    )
    .all(commodity.id, mandi.id) as Array<{
    observation_date: string;
    modal_price: number;
    is_verified_live: number;
  }>;

  const observations: SeriesObservation[] = rows.map((r) => ({
    date: r.observation_date,
    price: Number(r.modal_price),
  }));

  const result = runTimeSeriesForecast(observations, validHorizon, {
    commodity: commodity.name,
    mandi: mandi.name,
    isVerifiedLive: rows.some((r) => r.is_verified_live === 1),
  });

  if (result.status === 'ok' && result.evaluations.length > 0) {
    const winner = result.evaluations[0];
    db.prepare(
      `INSERT INTO forecast_models (
        model_name, version, commodity_id, mandi_id, horizon_days,
        train_samples, val_samples, test_samples, is_active, trained_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
      ON CONFLICT(model_name, version, commodity_id, mandi_id, horizon_days)
      DO UPDATE SET train_samples = excluded.train_samples,
                    val_samples = excluded.val_samples,
                    test_samples = excluded.test_samples,
                    trained_at = datetime('now')`
    ).run(
      winner.modelName,
      winner.version,
      commodity.id,
      mandi.id,
      validHorizon,
      winner.trainSamples,
      winner.valSamples,
      winner.testSamples
    );

    const modelRow = db
      .prepare(
        `SELECT id FROM forecast_models
         WHERE model_name = ? AND version = ? AND commodity_id = ? AND mandi_id = ? AND horizon_days = ?`
      )
      .get(winner.modelName, winner.version, commodity.id, mandi.id, validHorizon) as { id: number };

    db.prepare(
      `INSERT INTO forecast_evaluations (model_id, mae, rmse, mape, coverage_80, directional_accuracy)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      modelRow.id,
      winner.mae,
      winner.rmse,
      winner.mape,
      winner.coverage80,
      winner.directionalAccuracy
    );

    db.prepare('DELETE FROM forecasts WHERE model_id = ?').run(modelRow.id);
    const insForecast = db.prepare(
      `INSERT INTO forecasts (model_id, commodity_id, mandi_id, target_date, predicted_price, lower_bound, upper_bound, confidence_level)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0.8)`
    );
    for (const pt of result.forecast) {
      insForecast.run(
        modelRow.id,
        commodity.id,
        mandi.id,
        pt.date,
        pt.predictedPrice,
        pt.lowerBound80,
        pt.upperBound80
      );
    }
  }

  return result;
}
