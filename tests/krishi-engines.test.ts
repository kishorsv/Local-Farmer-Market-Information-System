import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeDatabase } from '../server/db.ts';
import {
  convertPricePerUnit,
  convertQuantity,
  computeVolatilityMetrics,
  computeArrivalPriceCorrelation,
} from '../server/services/marketBrain.ts';
import {
  calculateNetReturn,
  optimizeMandiSelection,
  buildProfitScenarios,
} from '../server/services/mandiOptimizer.ts';
import {
  runTimeSeriesForecast,
  splitTimeSeriesChronologically,
  minRequiredPointsForHorizon,
} from '../server/services/forecastEngine.ts';

initializeDatabase();

test('Unit conversions accurately normalize kg, quintal, and ton without drift', () => {
  assert.equal(convertQuantity(15, 'quintal', 'kg'), 1500);
  assert.equal(convertQuantity(2, 'ton', 'quintal'), 20);
  assert.equal(convertPricePerUnit(2500, 'quintal', 'kg'), 25);
  assert.equal(convertPricePerUnit(25, 'kg', 'ton'), 25000);
  assert.throws(() => convertQuantity(-5, 'kg', 'quintal'));
});

test('Net return calculator computes itemized selling expenses and profit accurately', () => {
  const res = calculateNetReturn({
    quantityQuintals: 10,
    sellingPricePerQuintal: 3000,
    distanceKm: 50,
    transportRatePerKmPerQuintal: 3,
    loadingPerQuintal: 35,
    unloadingPerQuintal: 30,
    commissionPct: 2,
    packagingPerQuintal: 45,
    otherCostTotal: 150,
  });

  // Gross = 30,000; Transport = 1,500; Load = 350; Unload = 300; Comm = 600; Pack = 450; Other = 150 => Expenses = 3,350
  assert.equal(res.grossRevenue, 30000);
  assert.equal(res.transportCost, 1500);
  assert.equal(res.commissionCost, 600);
  assert.equal(res.totalExpenses, 3350);
  assert.equal(res.netReturn, 26650);
  assert.equal(res.netPricePerKg, 26.65);
  assert.throws(() =>
    calculateNetReturn({
      quantityQuintals: 0,
      sellingPricePerQuintal: 2000,
      distanceKm: 10,
      transportRatePerKmPerQuintal: 2,
      loadingPerQuintal: 0,
      unloadingPerQuintal: 0,
      commissionPct: 0,
      packagingPerQuintal: 0,
      otherCostTotal: 0,
    })
  );
});

test('Smart Mandi Optimizer ranks mandis strictly by Net Return and adapts to transport rate', () => {
  const lowFreight = optimizeMandiSelection({
    commodity: 'Tomato',
    originDistrict: 'Mysuru',
    quantity: 20,
    quantityUnit: 'quintal',
    transportRatePerKmPerQuintal: 0.8,
  });

  const highFreight = optimizeMandiSelection({
    commodity: 'Tomato',
    originDistrict: 'Mysuru',
    quantity: 20,
    quantityUnit: 'quintal',
    transportRatePerKmPerQuintal: 7.5,
  });

  assert.ok(lowFreight.rankedMandis.length >= 5);
  assert.ok(lowFreight.rankedMandis[0].breakdown.netReturn >= lowFreight.rankedMandis[1].breakdown.netReturn);
  assert.ok(highFreight.rankedMandis[0].breakdown.netReturn >= highFreight.rankedMandis[1].breakdown.netReturn);
  // Under high freight cost, closer Mysuru-area mandi must outperform distant Bengaluru
  assert.ok(highFreight.bestOption!.distanceKm < 60);
});

test('3-scenario profit comparison includes storage, spoilage, and 80% uncertainty range', () => {
  const result = buildProfitScenarios({
    commodity: 'Tomato',
    originDistrict: 'Mysuru',
    quantity: 12,
    quantityUnit: 'quintal',
    waitDays: 7,
  });
  assert.equal(result.scenarios.length, 3);
  const waitScenario = result.scenarios[2];
  assert.equal(waitScenario.id, 'wait_forecast');
  assert.ok(typeof waitScenario.downsideNetReturn === 'number');
  assert.ok(typeof waitScenario.upsideNetReturn === 'number');
  assert.ok(waitScenario.upsideNetReturn! >= waitScenario.downsideNetReturn!);
});

test('Forecast engine enforces chronological split without leakage and disables when history is insufficient', () => {
  const shortObs = Array.from({ length: 10 }, (_, i) => ({
    date: `2026-11-${String(i + 1).padStart(2, '0')}`,
    price: 2200 + i * 20,
  }));

  const disabled = runTimeSeriesForecast(shortObs, 7, {
    commodity: 'Tomato',
    mandi: 'Mysuru Bandipalya APMC',
    isVerifiedLive: false,
  });
  assert.equal(disabled.status, 'insufficient_data');
  assert.equal(disabled.forecast.length, 0);
  assert.equal(minRequiredPointsForHorizon(30), 45);

  const series60 = Array.from({ length: 60 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10),
    price: 2400 + i * 5 + Math.sin((2 * Math.PI * i) / 7) * 90,
  }));

  const split = splitTimeSeriesChronologically(series60.map((s) => s.price));
  assert.equal(split.train.length + split.val.length + split.test.length, 60);
  assert.ok(split.test.length > 0);

  const okForecast = runTimeSeriesForecast(series60, 7, {
    commodity: 'Tomato',
    mandi: 'Mysuru Bandipalya APMC',
    isVerifiedLive: false,
  });
  assert.equal(okForecast.status, 'ok');
  assert.equal(okForecast.forecast.length, 7);
  assert.ok(okForecast.evaluations.length >= 4);
  assert.ok(okForecast.forecast[0].upperBound80 > okForecast.forecast[0].lowerBound80);
});

test('Volatility and arrival-price correlation metrics compute expected direction', () => {
  const vol = computeVolatilityMetrics([2000, 2050, 2100, 2150, 2200, 2260, 2300, 2400]);
  assert.equal(vol.trendDirection, 'upward');
  assert.ok(vol.pctChange7d > 10);

  const corr = computeArrivalPriceCorrelation([100, 90, 80, 70, 60], [2000, 2100, 2200, 2300, 2400]);
  assert.equal(corr, -1);
});
