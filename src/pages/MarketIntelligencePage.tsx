import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  CloudRain,
  Info,
  ShieldCheck,
  TrendingUp,
  Wind,
  Droplets,
  Thermometer,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import MarketTrends from '../components/MarketTrends';
import { api } from '../services/api';

interface MarketResponse {
  selectedCommodity: string;
  unit: 'kg' | 'quintal' | 'ton';
  trustMetadata: {
    source: string;
    observationDate: string;
    retrievedAt: string;
    geographicCoverage: string;
    commodity: string;
    unit: string;
    validationStatus: string;
    freshness: string;
    isVerifiedLive: boolean;
    confidenceLimitations: string;
  };
  volatility: {
    mean: number;
    stdDev: number;
    coefficientOfVariation: number;
    pctChange7d: number;
    trendDirection: 'upward' | 'downward' | 'stable';
    riskBand: 'low' | 'moderate' | 'high';
  };
  arrivalCorrelation: number;
  timeSeries: Array<{
    date: string;
    modalPrice: number;
    minPrice: number;
    maxPrice: number;
    arrivalTonnes: number;
  }>;
  marketComparison: Array<{
    mandiName: string;
    district: string;
    modalPrice: number;
    minPrice: number;
    maxPrice: number;
    arrivalTonnes: number;
    observationDate: string;
  }>;
  districtBreakdown: Array<{
    district: string;
    avgPrice: number;
    totalArrivalsTonnes: number;
    mandiCount: number;
  }>;
  seasonalByWeekday: Array<{
    day: string;
    avgPrice: number;
    avgArrivalTonnes: number;
  }>;
  commoditySummary: Array<{
    id: number;
    name: string;
    localNameKn: string;
    category: string;
    latestPrice: number;
    change7dPct: number;
    unit: string;
    perishabilityDays: number;
    latestDate: string;
  }>;
  availableFilters: {
    commodities: string[];
    districts: string[];
    states: string[];
    mandis: Array<{ id: number; name: string; district: string; state: string }>;
  };
}

interface ForecastResponse {
  status: 'ok' | 'insufficient_data';
  reason?: string;
  commodity: string;
  mandi: string;
  horizonDays: number;
  unit: string;
  modelVersion: string;
  selectedModel: string;
  dataPointsUsed: number;
  lastObservationDate: string;
  lastObservedPrice: number;
  expectedChangePct: number;
  evaluations: Array<{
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
  }>;
  historical: Array<{ date: string; price: number }>;
  forecast: Array<{
    date: string;
    predictedPrice: number;
    lowerBound80: number;
    upperBound80: number;
    lowerBound95: number;
    upperBound95: number;
  }>;
  uncertaintyNotice: string;
  dataTrustLabel: string;
}

interface WeatherResponse {
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  current: {
    observationTime: string;
    temperatureC: number;
    humidityPct: number;
    rainfallMm: number;
    windSpeedKmh: number;
    conditionLabel: string;
  };
  dailyForecast: Array<{
    date: string;
    tempMaxC: number;
    tempMinC: number;
    rainfallMm: number;
    rainProbabilityPct: number;
    windMaxKmh: number;
    conditionLabel: string;
  }>;
  cropRisks: Array<{
    category: string;
    severity: 'low' | 'moderate' | 'high';
    title: string;
    advisory: string;
    basis: string;
  }>;
  trustMetadata: {
    source: string;
    isVerifiedLive: boolean;
    retrievedAt: string;
    distinctionNotice: string;
  };
}

export default function MarketIntelligencePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab =
    searchParams.get('tab') === 'forecast'
      ? 'forecast'
      : searchParams.get('tab') === 'weather'
      ? 'weather'
      : 'market';

  const [activeTab, setActiveTab] = useState<'market' | 'forecast' | 'weather'>(initialTab);

  // Market filters
  const [commodity, setCommodity] = useState('Tomato');
  const [district, setDistrict] = useState('All');
  const [mandi, setMandi] = useState('All');
  const [days, setDays] = useState(45);
  const [unit, setUnit] = useState<'quintal' | 'kg' | 'ton'>('quintal');

  // Forecast filters
  const [forecastMandi, setForecastMandi] = useState('Mysuru Bandipalya APMC');
  const [horizon, setHorizon] = useState<7 | 14 | 30>(7);

  // Weather filters
  const [weatherDistrict, setWeatherDistrict] = useState('Mysuru');

  const [marketData, setMarketData] = useState<MarketResponse | null>(null);
  const [forecastData, setForecastData] = useState<ForecastResponse | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const nextTab =
      tabParam === 'forecast' ? 'forecast' : tabParam === 'weather' ? 'weather' : 'market';
    setActiveTab(nextTab);
  }, [searchParams]);

  const switchTab = (tab: 'market' | 'forecast' | 'weather') => {
    setActiveTab(tab);
    setFetchError(null);
    setSearchParams(tab === 'market' ? {} : { tab });
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFetchError(null);
    api
      .get<MarketResponse>('/intelligence/markets', {
        params: { commodity, district, mandi, days, unit },
      })
      .then((res) => {
        if (active) setMarketData(res.data);
      })
      .catch(() => {
        if (active) {
          setFetchError('Market intelligence service is temporarily unreachable. Please retry.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [commodity, district, mandi, days, unit, retryTick]);

  useEffect(() => {
    if (activeTab !== 'forecast') return;
    let active = true;
    setFetchError(null);
    api
      .get<ForecastResponse>('/intelligence/forecast', {
        params: { commodity, mandi: forecastMandi, horizon },
      })
      .then((res) => {
        if (active) setForecastData(res.data);
      })
      .catch(() => {
        if (active) {
          setFetchError('Forecast engine is temporarily unreachable. Please retry.');
        }
      });
    return () => {
      active = false;
    };
  }, [activeTab, commodity, forecastMandi, horizon, retryTick]);

  useEffect(() => {
    if (activeTab !== 'weather') return;
    let active = true;
    setFetchError(null);
    api
      .get<WeatherResponse>('/intelligence/weather', {
        params: { district: weatherDistrict, commodity },
      })
      .then((res) => {
        if (active) setWeatherData(res.data);
      })
      .catch(() => {
        if (active) {
          setFetchError('Weather intelligence feed is temporarily unreachable. Please retry.');
        }
      });
    return () => {
      active = false;
    };
  }, [activeTab, weatherDistrict, commodity, retryTick]);

  const combinedForecastSeries = forecastData
    ? [
        ...forecastData.historical.slice(-20).map((h) => ({
          date: h.date,
          actual: h.price,
          predicted: null as number | null,
          lower80: null as number | null,
          upper80: null as number | null,
        })),
        ...forecastData.forecast.map((f) => ({
          date: f.date,
          actual: null as number | null,
          predicted: f.predictedPrice,
          lower80: f.lowerBound80,
          upper80: f.upperBound80,
        })),
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#071A13] text-white">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header & Pillar Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#8CE6B4]/16">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8CE6B4]">
              KRISHI MARKET BRAIN · MYSURU & KARNATAKA APMC NETWORK
            </p>
            <h1 className="font-display text-3xl font-bold text-white tracking-tight mt-1">
              Market Intelligence, Predictive AI & Climate Risk
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'market' as const, label: 'Market Intelligence', icon: BarChart3 },
              { id: 'forecast' as const, label: 'Predictive AI Forecast', icon: TrendingUp },
              { id: 'weather' as const, label: 'Climate & Crop Risk', icon: CloudRain },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#42D392] text-[#071A13]'
                      : 'bg-[#102B20] text-emerald-100/80 border border-emerald-500/25 hover:border-emerald-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {fetchError && (
          <div
            role="alert"
            className="rounded-xl bg-[#102B20] border border-[#D7B878]/40 px-4 py-3 flex items-center justify-between gap-4 text-xs text-[#F4F8F5]"
          >
            <span>{fetchError}</span>
            <button
              type="button"
              onClick={() => setRetryTick((prev) => prev + 1)}
              className="px-3 py-1.5 rounded-lg bg-[#42D392] text-[#071A13] font-semibold hover:bg-[#8CE6B4] transition-colors shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* TAB 1: MARKET INTELLIGENCE */}
        {activeTab === 'market' && (
          <div className="space-y-6">
            {/* Filters Bar */}
            <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  Commodity
                </label>
                <select
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  {(marketData?.availableFilters.commodities || ['Tomato', 'Onion', 'Potato', 'Ragi', 'Paddy', 'Banana', 'Turmeric', 'Coconut']).map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  District
                </label>
                <select
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    setMandi('All');
                  }}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  <option value="All">All Karnataka Districts</option>
                  {(marketData?.availableFilters.districts || ['Mysuru', 'Mandya', 'Bengaluru', 'Hassan', 'Chamarajanagar']).map(
                    (d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  APMC Mandi
                </label>
                <select
                  value={mandi}
                  onChange={(e) => setMandi(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  <option value="All">All Mandis</option>
                  {(marketData?.availableFilters.mandis || [])
                    .filter((m) => district === 'All' || m.district === district)
                    .map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  History Window
                </label>
                <select
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  <option value={14}>Last 14 Days</option>
                  <option value={30}>Last 30 Days</option>
                  <option value={45}>Last 45 Days</option>
                  <option value={60}>Last 60 Days</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  Normalized Unit
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as 'quintal' | 'kg' | 'ton')}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  <option value="quintal">₹ per Quintal (100 kg)</option>
                  <option value="kg">₹ per Kilogram (1 kg)</option>
                  <option value="ton">₹ per Tonne (1,000 kg)</option>
                </select>
              </div>
            </div>

            {/* Data Trust Provenance Strip */}
            {marketData && (
              <div className="rounded-xl bg-[#102B20] border border-cyan-400/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-100/80">
                <div className="flex items-start sm:items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#8CE6B4] shrink-0 mt-0.5 sm:mt-0" />
                  <span>
                    <strong className="text-white">Data Provenance:</strong>{' '}
                    {marketData.trustMetadata.source} · Coverage: {marketData.trustMetadata.geographicCoverage} ·
                    Latest Observation: {marketData.trustMetadata.observationDate} ·{' '}
                    <span className="text-[#8CE6B4]">{marketData.trustMetadata.freshness}</span>
                  </span>
                </div>
                <span className="font-mono text-[11px] text-emerald-300 shrink-0">
                  Normalized: ₹/{marketData.unit}
                </span>
              </div>
            )}

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5">
                <p className="text-xs text-emerald-100/65">Period Mean Modal Price</p>
                <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                  ₹{marketData ? marketData.volatility.mean.toLocaleString('en-IN') : '—'}
                </p>
                <p className="text-xs text-emerald-100/55 mt-1">per {unit}</p>
              </div>
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5">
                <p className="text-xs text-emerald-100/65">7-Day Momentum</p>
                <p
                  className={`font-display text-2xl font-bold tabular-nums mt-1 ${
                    (marketData?.volatility.pctChange7d || 0) >= 0 ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {(marketData?.volatility.pctChange7d || 0) >= 0 ? '+' : ''}
                  {marketData?.volatility.pctChange7d ?? 0}%
                </p>
                <p className="text-xs text-emerald-100/55 mt-1 capitalize">
                  Trend: {marketData?.volatility.trendDirection || 'stable'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5">
                <p className="text-xs text-emerald-100/65">Price Volatility (CoV)</p>
                <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                  {marketData?.volatility.coefficientOfVariation ?? 0}%
                </p>
                <p className="text-xs text-emerald-100/55 mt-1 capitalize">
                  Risk band: {marketData?.volatility.riskBand || 'low'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5">
                <p className="text-xs text-emerald-100/65">Arrival vs Price Corr. (r)</p>
                <p className="font-display text-2xl font-bold text-[#8CE6B4] tabular-nums mt-1">
                  {marketData?.arrivalCorrelation ?? 0}
                </p>
                <p className="text-xs text-emerald-100/55 mt-1">
                  {(marketData?.arrivalCorrelation || 0) < -0.2
                    ? 'Higher arrivals soften prices'
                    : 'Supply-demand balanced'}
                </p>
              </div>
            </div>

            {/* Charts Grid */}
            <div className="space-y-6 mb-6">
              <MarketTrends commodity={commodity} district={district} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-white">
                    Historical Price & Arrival Volume ({commodity})
                  </h2>
                  {loading && <span className="text-xs text-[#8CE6B4]">Updating...</span>}
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={marketData?.timeSeries || []}
                      margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#13382A" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(v: string) => v.slice(5)}
                        tick={{ fill: '#8FB9A8', fontSize: 11 }}
                      />
                      <YAxis
                        yAxisId="left"
                        tick={{ fill: '#8FB9A8', fontSize: 11 }}
                        domain={['auto', 'auto']}
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        tick={{ fill: '#67E8F9', fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#071A13',
                          borderColor: '#10B981',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar
                        yAxisId="right"
                        dataKey="arrivalTonnes"
                        name="Arrivals (Tonnes)"
                        fill="#22D3EE"
                        fillOpacity={0.28}
                        radius={[4, 4, 0, 0]}
                      />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="modalPrice"
                        name={`Modal Price (₹/${unit})`}
                        stroke="#10B981"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="maxPrice"
                        name="Max Price"
                        stroke="#6EE7B7"
                        strokeWidth={1.2}
                        strokeDasharray="4 4"
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-white">
                  Mandi Price Comparison (Latest ₹/{unit})
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={(marketData?.marketComparison || []).slice(0, 7)}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#13382A" horizontal={false} />
                      <XAxis type="number" tick={{ fill: '#8FB9A8', fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="mandiName"
                        width={120}
                        tickFormatter={(v: string) => v.replace(' APMC', '')}
                        tick={{ fill: '#E2F5EE', fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#071A13',
                          borderColor: '#10B981',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                        formatter={(val: unknown) => [`₹${Number(val).toLocaleString('en-IN')}/${unit}`, 'Modal Price']}
                      />
                      <Bar dataKey="modalPrice" fill="#10B981" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Seasonal Pattern + Cross-Commodity Table */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-white">
                  Weekly Auction Pattern ({commodity})
                </h2>
                <p className="text-xs text-emerald-100/65">
                  Average modal price by weekday across the selected window to identify stronger auction days.
                </p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={marketData?.seasonalByWeekday || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#13382A" vertical={false} />
                      <XAxis dataKey="day" tick={{ fill: '#8FB9A8', fontSize: 11 }} />
                      <YAxis tick={{ fill: '#8FB9A8', fontSize: 11 }} domain={['auto', 'auto']} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#071A13',
                          borderColor: '#22D3EE',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="avgPrice" name={`Avg ₹/${unit}`} fill="#22D3EE" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-3 overflow-x-auto">
                <h2 className="font-display text-lg font-bold text-white">
                  Karnataka Commodity Performance Board
                </h2>
                <table className="w-full text-sm text-left">
                  <thead className="text-xs font-mono uppercase text-emerald-100/55 border-b border-[#8CE6B4]/16">
                    <tr>
                      <th className="py-2 pr-3">Commodity</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3 text-right">Latest (₹/{unit})</th>
                      <th className="py-2 px-3 text-right">7d Change</th>
                      <th className="py-2 pl-3 text-right">Shelf Life</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-500/10">
                    {(marketData?.commoditySummary || []).map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => setCommodity(row.name)}
                        className={`cursor-pointer hover:bg-[#42D392]/10 transition-colors ${
                          row.name === commodity ? 'bg-[#42D392]/15' : ''
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-semibold text-white">
                          {row.name}{' '}
                          {row.localNameKn && (
                            <span className="text-xs font-normal text-emerald-100/55">
                              {row.localNameKn}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-emerald-100/70">{row.category}</td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-white">
                          ₹{row.latestPrice.toLocaleString('en-IN')}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                            row.change7dPct >= 0 ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {row.change7dPct >= 0 ? '+' : ''}
                          {row.change7dPct}%
                        </td>
                        <td className="py-2.5 pl-3 text-right text-emerald-100/70 tabular-nums">
                          ~{row.perishabilityDays}d
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PREDICTIVE AI ENGINE */}
        {activeTab === 'forecast' && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  Commodity
                </label>
                <select
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  {(marketData?.availableFilters.commodities || ['Tomato', 'Onion', 'Potato', 'Ragi', 'Paddy', 'Banana', 'Turmeric', 'Coconut']).map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  Target APMC Mandi
                </label>
                <select
                  value={forecastMandi}
                  onChange={(e) => setForecastMandi(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  {(marketData?.availableFilters.mandis || [{ id: 1, name: 'Mysuru Bandipalya APMC' }]).map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  Forecast Horizon
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([7, 14, 30] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizon(h)}
                      className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                        horizon === h
                          ? 'bg-[#42D392] text-[#071A13]'
                          : 'bg-[#071A13] text-emerald-100/80 border border-emerald-500/25'
                      }`}
                    >
                      {h} Days
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {forecastData?.status === 'insufficient_data' ? (
              <div className="rounded-2xl bg-amber-950/40 border border-amber-400/35 p-6 space-y-2">
                <h2 className="font-display text-lg font-bold text-amber-200">
                  Forecasting Automatically Disabled — Insufficient Historical Coverage
                </h2>
                <p className="text-sm text-amber-100/85">{forecastData.reason}</p>
                <p className="text-xs text-amber-100/70">{forecastData.uncertaintyNotice}</p>
              </div>
            ) : forecastData ? (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5">
                    <p className="text-xs text-emerald-100/60">Selected Winning Model</p>
                    <p className="font-display text-base font-bold text-[#8CE6B4] mt-1">
                      {forecastData.selectedModel}
                    </p>
                    <p className="text-xs text-emerald-100/55 mt-1 font-mono">
                      v{forecastData.modelVersion} · {forecastData.dataPointsUsed} obs
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5">
                    <p className="text-xs text-emerald-100/60">Last Observed Modal</p>
                    <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                      ₹{forecastData.lastObservedPrice.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-emerald-100/55 mt-1">{forecastData.lastObservationDate}</p>
                  </div>
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5">
                    <p className="text-xs text-emerald-100/60">Projected {horizon}-Day Shift</p>
                    <p
                      className={`font-display text-2xl font-bold tabular-nums mt-1 ${
                        forecastData.expectedChangePct >= 0 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {forecastData.expectedChangePct >= 0 ? '+' : ''}
                      {forecastData.expectedChangePct}%
                    </p>
                    <p className="text-xs text-emerald-100/55 mt-1">Probabilistic AI estimate</p>
                  </div>
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5">
                    <p className="text-xs text-emerald-100/60">Held-Out Test RMSE / MAE</p>
                    <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                      ₹{forecastData.evaluations[0]?.rmse ?? 0}
                    </p>
                    <p className="text-xs text-emerald-100/55 mt-1 tabular-nums">
                      MAE ₹{forecastData.evaluations[0]?.mae ?? 0} · 80% Cov:{' '}
                      {forecastData.evaluations[0]?.coverage80 ?? 0}%
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-white">
                        {commodity} at {forecastMandi} — {horizon}-Day Probabilistic Forecast (₹/quintal)
                      </h2>
                      <p className="text-xs text-emerald-100/65">
                        Solid emerald: historical observations · Cyan dashed: AI forecast · Shaded band: 80% prediction interval
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[#8CE6B4]">{forecastData.dataTrustLabel}</span>
                  </div>

                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={combinedForecastSeries} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#13382A" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(v: string) => v.slice(5)}
                          tick={{ fill: '#8FB9A8', fontSize: 11 }}
                        />
                        <YAxis tick={{ fill: '#8FB9A8', fontSize: 11 }} domain={['auto', 'auto']} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#071A13',
                            borderColor: '#22D3EE',
                            borderRadius: 10,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Area
                          type="monotone"
                          dataKey="upper80"
                          name="Upper 80% Bound"
                          stroke="none"
                          fill="#22D3EE"
                          fillOpacity={0.18}
                        />
                        <Area
                          type="monotone"
                          dataKey="lower80"
                          name="Lower 80% Bound"
                          stroke="none"
                          fill="#0B241B"
                          fillOpacity={0.95}
                        />
                        <Line
                          type="monotone"
                          dataKey="actual"
                          name="Historical Modal (₹/qtl)"
                          stroke="#10B981"
                          strokeWidth={2.5}
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="predicted"
                          name="AI Forecast (₹/qtl)"
                          stroke="#22D3EE"
                          strokeWidth={2.5}
                          strokeDasharray="6 4"
                          dot={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="rounded-xl bg-[#071A13] border border-amber-400/25 p-3.5 flex items-start gap-2.5 text-xs text-amber-100/85">
                    <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <p>{forecastData.uncertaintyNotice}</p>
                  </div>
                </div>

                {/* Model Evaluation Benchmark Table */}
                <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 overflow-x-auto space-y-3">
                  <h3 className="font-display text-base font-bold text-white">
                    Chronological Hold-Out Model Benchmark (Zero Data Leakage)
                  </h3>
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs font-mono uppercase text-emerald-100/55 border-b border-[#8CE6B4]/16">
                      <tr>
                        <th className="py-2 pr-3">Model</th>
                        <th className="py-2 px-3 text-right">MAE (₹)</th>
                        <th className="py-2 px-3 text-right">RMSE (₹)</th>
                        <th className="py-2 px-3 text-right">MAPE (%)</th>
                        <th className="py-2 px-3 text-right">80% Band Cov.</th>
                        <th className="py-2 pl-3 text-right">Split (Tr/Val/Te)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-500/10">
                      {forecastData.evaluations.map((ev, idx) => (
                        <tr key={ev.modelName} className={idx === 0 ? 'bg-[#42D392]/10' : ''}>
                          <td className="py-2.5 pr-3 font-semibold text-white">
                            {ev.modelName}{' '}
                            {idx === 0 && (
                              <span className="text-[11px] font-mono text-emerald-300 ml-1">SELECTED</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">₹{ev.mae}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#8CE6B4]">
                            ₹{ev.rmse}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{ev.mape}%</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{ev.coverage80}%</td>
                          <td className="py-2.5 pl-3 text-right font-mono text-xs text-emerald-100/70">
                            {ev.trainSamples}/{ev.valSamples}/{ev.testSamples}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="text-sm text-emerald-100/65">Running time-split forecasting pipeline...</p>
            )}
          </div>
        )}

        {/* TAB 3: CLIMATE & AGRICULTURAL RISK INTELLIGENCE */}
        {activeTab === 'weather' && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  Karnataka District
                </label>
                <select
                  value={weatherDistrict}
                  onChange={(e) => setWeatherDistrict(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  {['Mysuru', 'Mandya', 'Nanjangud', 'Chamarajanagar', 'Hassan', 'Bengaluru', 'Kodagu', 'Tumakuru'].map(
                    (d) => (
                      <option key={d} value={d}>
                        {d}, Karnataka
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-emerald-100/60 mb-1">
                  Crop Risk Context
                </label>
                <select
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  {['Tomato', 'Onion', 'Potato', 'Ragi', 'Paddy', 'Banana', 'Turmeric', 'Coconut'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {weatherData ? (
              <>
                <div className="rounded-xl bg-[#102B20] border border-cyan-400/25 px-4 py-3 text-xs text-emerald-100/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span>
                    <strong className="text-white">Source:</strong> {weatherData.trustMetadata.source} ·{' '}
                    {weatherData.trustMetadata.distinctionNotice}
                  </span>
                  <span className="font-mono text-emerald-300 shrink-0">
                    {weatherData.latitude.toFixed(3)}°N, {weatherData.longitude.toFixed(3)}°E
                  </span>
                </div>

                {/* Current Observed Weather */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-1">
                    <p className="text-xs text-emerald-100/60 inline-flex items-center gap-1.5">
                      <Thermometer className="w-3.5 h-3.5 text-emerald-400" /> Temperature
                    </p>
                    <p className="font-display text-3xl font-bold text-white tabular-nums">
                      {weatherData.current.temperatureC}°C
                    </p>
                    <p className="text-xs text-[#8CE6B4]">{weatherData.current.conditionLabel}</p>
                  </div>
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-1">
                    <p className="text-xs text-emerald-100/60 inline-flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5 text-[#8CE6B4]" /> Humidity
                    </p>
                    <p className="font-display text-3xl font-bold text-white tabular-nums">
                      {weatherData.current.humidityPct}%
                    </p>
                    <p className="text-xs text-emerald-100/55">Measured observation</p>
                  </div>
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-1">
                    <p className="text-xs text-emerald-100/60 inline-flex items-center gap-1.5">
                      <CloudRain className="w-3.5 h-3.5 text-[#8CE6B4]" /> Current Rainfall
                    </p>
                    <p className="font-display text-3xl font-bold text-white tabular-nums">
                      {weatherData.current.rainfallMm} mm
                    </p>
                    <p className="text-xs text-emerald-100/55">Observed precipitation</p>
                  </div>
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-1">
                    <p className="text-xs text-emerald-100/60 inline-flex items-center gap-1.5">
                      <Wind className="w-3.5 h-3.5 text-emerald-400" /> Wind Speed
                    </p>
                    <p className="font-display text-3xl font-bold text-white tabular-nums">
                      {weatherData.current.windSpeedKmh} km/h
                    </p>
                    <p className="text-xs text-emerald-100/55">10m surface wind</p>
                  </div>
                </div>

                {/* 7-Day Forecast Strip */}
                <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-4">
                  <h2 className="font-display text-lg font-bold text-white">
                    7-Day Numerical Weather Forecast — {weatherData.district}
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                    {weatherData.dailyForecast.map((day) => (
                      <div
                        key={day.date}
                        className="rounded-xl bg-[#071A13] border border-emerald-500/15 p-3.5 space-y-1.5"
                      >
                        <p className="text-xs font-mono text-[#8CE6B4]">{day.date.slice(5)}</p>
                        <p className="text-xs text-emerald-100/80 line-clamp-1">{day.conditionLabel}</p>
                        <p className="font-display text-base font-bold text-white tabular-nums">
                          {day.tempMaxC}° / <span className="text-emerald-100/55">{day.tempMinC}°</span>
                        </p>
                        <p className="text-[11px] text-emerald-100/65 tabular-nums">
                          Rain: {day.rainfallMm}mm ({day.rainProbabilityPct}%)
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Crop-Specific Risk Advisories */}
                <div className="space-y-3">
                  <h2 className="font-display text-lg font-bold text-white">
                    Crop-Specific Risk Advisories ({commodity} · {weatherData.district})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {weatherData.cropRisks.map((risk) => (
                      <div
                        key={risk.title}
                        className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono uppercase text-[#8CE6B4]">{risk.basis}</span>
                          <span
                            className={`font-semibold uppercase ${
                              risk.severity === 'high'
                                ? 'text-red-300'
                                : risk.severity === 'moderate'
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                            }`}
                          >
                            {risk.severity} risk
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-white">{risk.title}</h3>
                        <p className="text-xs text-emerald-100/75 leading-relaxed">{risk.advisory}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-emerald-100/65">Loading live Mysuru weather intelligence...</p>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
