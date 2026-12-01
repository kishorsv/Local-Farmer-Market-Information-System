import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CloudRain,
  Compass,
  Globe2,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { motion } from 'motion/react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CropCard from '../components/CropCard';
import { api } from '../services/api';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';
import type { Crop, PlatformStats } from '../types';

interface HomeMarketPreview {
  selectedCommodity: string;
  trustMetadata: {
    source: string;
    observationDate: string;
    freshness: string;
    isVerifiedLive: boolean;
  };
  volatility: {
    mean: number;
    pctChange7d: number;
    trendDirection: string;
    riskBand: string;
  };
  timeSeries: Array<{ date: string; modalPrice: number; arrivalTonnes: number }>;
  marketComparison: Array<{
    mandiName: string;
    district: string;
    modalPrice: number;
    arrivalTonnes: number;
  }>;
}

interface HomeWeatherPreview {
  district: string;
  current: {
    temperatureC: number;
    humidityPct: number;
    rainfallMm: number;
    windSpeedKmh: number;
    conditionLabel: string;
    observationTime: string;
  };
  cropRisks: Array<{
    title: string;
    advisory: string;
    severity: string;
    basis: string;
  }>;
  trustMetadata: {
    source: string;
    isVerifiedLive: boolean;
  };
}

interface HomeOptimizerPreview {
  bestOption: {
    mandiName: string;
    district: string;
    distanceKm: number;
    modalPricePerQuintal: number;
    explanation: string;
    breakdown: {
      grossRevenue: number;
      transportCost: number;
      totalExpenses: number;
      netReturn: number;
    };
  } | null;
  rankedMandis: Array<{
    rank: number;
    mandiName: string;
    district: string;
    distanceKm: number;
    modalPricePerQuintal: number;
    breakdown: { netReturn: number; transportCost: number };
  }>;
}

export default function HomePage() {
  const { language, setLanguage, t } = useLanguage();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [marketPreview, setMarketPreview] = useState<HomeMarketPreview | null>(null);
  const [weatherPreview, setWeatherPreview] = useState<HomeWeatherPreview | null>(null);
  const [optimizerPreview, setOptimizerPreview] = useState<HomeOptimizerPreview | null>(null);
  const [previewCommodity, setPreviewCommodity] = useState('Tomato');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<PlatformStats>('/stats'),
      api.get<{ crops: Crop[] }>('/crops', { params: { limit: 4 } }),
      api.get<HomeWeatherPreview>('/intelligence/weather', {
        params: { district: 'Mysuru', commodity: 'Tomato' },
      }),
    ])
      .then(([statsRes, cropsRes, weatherRes]) => {
        if (!active) return;
        setStats(statsRes.data);
        setCrops(cropsRes.data.crops);
        setWeatherPreview(weatherRes.data);
      })
      .catch(() => {
        // Non-blocking initial load
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<HomeMarketPreview>('/intelligence/markets', {
        params: { commodity: previewCommodity, days: 21, unit: 'quintal' },
      }),
      api.post<HomeOptimizerPreview>('/intelligence/optimize-mandi', {
        commodity: previewCommodity,
        originDistrict: 'Mysuru',
        quantity: 15,
        quantityUnit: 'quintal',
        transportRatePerKmPerQuintal: 2.8,
      }),
    ])
      .then(([mktRes, optRes]) => {
        if (!active) return;
        setMarketPreview(mktRes.data);
        setOptimizerPreview(optRes.data);
      })
      .catch(() => {
        // Ignore transient failure
      });
    return () => {
      active = false;
    };
  }, [previewCommodity]);

  const latestPrice =
    marketPreview?.timeSeries[marketPreview.timeSeries.length - 1]?.modalPrice || 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#071A13] text-white">
      <Navbar />

      <main className="flex-1">
        {/* 1. CINEMATIC HERO SECTION */}
        <section className="relative overflow-hidden border-b border-emerald-500/20">
          <div className="absolute inset-0">
            <img
              src="/src/assets/images/krishi_mysuru_hero_1796096412502.jpg"
              alt="Aerial view of irrigated Mysuru agricultural terraces at sunrise"
              className="w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#05120D] via-[#071A13]/92 to-[#071A13]/65" />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55 }}
                className="lg:col-span-7 space-y-6"
              >
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-cyan-300">
                  MYSURU, KARNATAKA LAUNCH HUB · {t.brandTagline}
                </p>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.06]">
                  {t.heroTitle}
                </h1>

                <p className="text-base sm:text-lg text-emerald-100/80 max-w-2xl leading-relaxed">
                  {t.heroSubtitle}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <Link
                    to="/optimizer"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-emerald-500 text-[#071A13] text-sm font-bold hover:bg-emerald-400 transition-colors"
                  >
                    <span>{t.ctaOptimizer}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/intelligence"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#0B241B] text-white border border-emerald-500/35 text-sm font-semibold hover:border-emerald-400 transition-colors"
                  >
                    <span>{t.ctaIntelligence}</span>
                  </Link>
                  <Link
                    to="/krishi-ai"
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg text-cyan-200 hover:text-white text-sm font-semibold transition-colors"
                  >
                    <span>Ask KRISHI AI</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                {/* 2. VERIFIED DATA-STATUS STRIP */}
                <div className="pt-4 border-t border-emerald-500/20 flex flex-wrap gap-x-6 gap-y-2 text-xs text-emerald-100/70">
                  <span>
                    Weather Feed:{' '}
                    <strong className="text-emerald-300">
                      {weatherPreview?.trustMetadata.isVerifiedLive
                        ? 'Open-Meteo Live Verified'
                        : 'Seasonal Fallback'}
                    </strong>
                  </span>
                  <span>
                    Mandi Pricing:{' '}
                    <strong className="text-cyan-300">
                      {marketPreview?.trustMetadata.isVerifiedLive
                        ? 'AGMARKNET Daily Sync'
                        : 'Karnataka APMC Reference Baseline'}
                    </strong>
                  </span>
                  <span>
                    Direct Growers:{' '}
                    <strong className="text-white tabular-nums">
                      {stats ? `${stats.totalFarmers} Farmers · ${stats.activeCrops} Active Lots` : 'Active Marketplace'}
                    </strong>
                  </span>
                </div>
              </motion.div>

              {/* 3. LIVE INTELLIGENCE PREVIEW PANEL */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.1 }}
                className="lg:col-span-5"
              >
                <div className="rounded-2xl bg-[#0A1E17]/92 border border-emerald-500/25 p-5 sm:p-6 space-y-5 shadow-2xl">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                        Mysuru Corridor Signal
                      </p>
                      <h2 className="font-display text-lg font-bold text-white mt-0.5">
                        {previewCommodity} · 21-Day Modal Trend
                      </h2>
                    </div>
                    <select
                      aria-label="Select preview commodity"
                      value={previewCommodity}
                      onChange={(e) => setPreviewCommodity(e.target.value)}
                      className="rounded-lg bg-[#071A13] border border-emerald-500/30 text-xs font-semibold text-white px-3 py-1.5 focus:outline-none focus:border-emerald-400"
                    >
                      {['Tomato', 'Onion', 'Ragi', 'Banana', 'Paddy', 'Turmeric'].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#071A13] border border-emerald-500/15 p-3">
                      <p className="text-[11px] text-emerald-100/60">Avg Modal</p>
                      <p className="font-display text-lg font-bold text-white tabular-nums mt-0.5">
                        ₹{Math.round(latestPrice).toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-emerald-100/50">per quintal</p>
                    </div>
                    <div className="rounded-xl bg-[#071A13] border border-emerald-500/15 p-3">
                      <p className="text-[11px] text-emerald-100/60">7-Day Move</p>
                      <p
                        className={`font-display text-lg font-bold tabular-nums mt-0.5 ${
                          (marketPreview?.volatility.pctChange7d || 0) >= 0
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {(marketPreview?.volatility.pctChange7d || 0) >= 0 ? '+' : ''}
                        {marketPreview?.volatility.pctChange7d ?? 0}%
                      </p>
                      <p className="text-[11px] text-emerald-100/50 capitalize">
                        {marketPreview?.volatility.riskBand || 'low'} volatility
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#071A13] border border-emerald-500/15 p-3">
                      <p className="text-[11px] text-emerald-100/60">Top Net Mandi</p>
                      <p className="font-display text-sm font-bold text-cyan-300 leading-tight mt-1 line-clamp-2">
                        {optimizerPreview?.bestOption?.mandiName.replace(' APMC', '') || 'Bandipalya'}
                      </p>
                    </div>
                  </div>

                  <div className="h-44 w-full">
                    {marketPreview && marketPreview.timeSeries.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={marketPreview.timeSeries} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                          <defs>
                            <linearGradient id="krishiArea" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                              <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#13382A" vertical={false} />
                          <XAxis
                            dataKey="date"
                            tickFormatter={(v: string) => v.slice(5)}
                            tick={{ fill: '#8FB9A8', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fill: '#8FB9A8', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            domain={['auto', 'auto']}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#071A13',
                              borderColor: '#10B981',
                              borderRadius: 10,
                              fontSize: 12,
                              color: '#fff',
                            }}
                            formatter={(val: unknown) => [`₹${Number(val).toLocaleString('en-IN')}/qtl`, 'Modal Price']}
                          />
                          <Area
                            type="monotone"
                            dataKey="modalPrice"
                            stroke="#10B981"
                            strokeWidth={2.2}
                            fill="url(#krishiArea)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-emerald-100/50">
                        Loading Mysuru market series...
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-emerald-100/60 leading-relaxed">
                    Source: {marketPreview?.trustMetadata.source || 'AGMARKNET Reference Baseline'} ·{' '}
                    {marketPreview?.trustMetadata.isVerifiedLive
                      ? 'Official Daily Report'
                      : 'Reference Baseline (Not a live intraday ticker)'}
                  </p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 4. FIVE PILLARS OF AGRICULTURAL INTELLIGENCE */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-18">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              Five-Pillar Architecture
            </p>
            <h2 className="font-display text-3xl font-bold text-white tracking-tight mt-1">
              Built for Real Farm-Gate Profit Decisions
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              {
                icon: BarChart3,
                pillar: 'Pillar A',
                title: 'Market Intelligence',
                desc: 'Multi-mandi modal spreads, arrival vs price correlation, and normalized kg/quintal/ton series.',
                to: '/intelligence',
              },
              {
                icon: TrendingUp,
                pillar: 'Pillar B',
                title: 'Predictive AI',
                desc: 'Time-split 7/14/30-day forecasts with honest MAE/RMSE error metrics and 80%–95% bands.',
                to: '/intelligence?tab=forecast',
              },
              {
                icon: Calculator,
                pillar: 'Pillar C',
                title: 'Profit Optimizer',
                desc: 'Ranks Karnataka APMCs by Net Return after freight, loading, commission, and spoilage risk.',
                to: '/optimizer',
              },
              {
                icon: Compass,
                pillar: 'Pillar D',
                title: 'Climate & Digital Twin',
                desc: 'Live Open-Meteo Mysuru weather risks, Google Maps routes, and a 3D basin digital twin.',
                to: '/digital-twin',
              },
              {
                icon: MessageSquareText,
                pillar: 'Pillar E',
                title: 'Multilingual KRISHI AI',
                desc: 'Tool-grounded Copilot, Search & Maps grounding, real-time live voice, and agri media studio.',
                to: '/krishi-ai',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.to}
                  className="group rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-5 flex flex-col justify-between gap-4 hover:border-emerald-400/60 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Icon className="w-5 h-5 text-emerald-400" />
                      <span className="text-[11px] font-mono text-emerald-100/55">{item.pillar}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-white group-hover:text-emerald-300 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-emerald-100/70 leading-relaxed">{item.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">
                    Explore <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 5 & 6. AI RECOMMENDATION + SMART MANDI COMPARISON PREVIEW */}
        <section className="border-y border-emerald-500/15 bg-[#0A1F17]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-18 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                Smart Mandi Optimization Demo · 15 Quintals from Mysuru
              </p>
              <h2 className="font-display text-3xl font-bold text-white tracking-tight">
                Highest Sticker Price Isn’t Always Highest Profit
              </h2>
              <p className="text-sm text-emerald-100/75 leading-relaxed">
                A distant market may quote ₹300/quintal higher, yet fuel, loading, commission, and
                transit shrinkage can erase that advantage. KRISHI SENSE AI ranks mandis strictly by
                estimated Net Return.
              </p>

              {optimizerPreview?.bestOption && (
                <div className="rounded-xl bg-[#071A13] border border-emerald-400/35 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono uppercase text-emerald-300">
                      #1 Ranked Net Return ({previewCommodity})
                    </span>
                    <span className="text-xs text-emerald-100/60 tabular-nums">
                      {optimizerPreview.bestOption.distanceKm} km haul
                    </span>
                  </div>
                  <p className="font-display text-xl font-bold text-white">
                    {optimizerPreview.bestOption.mandiName}
                  </p>
                  <p className="text-2xl font-display font-extrabold text-emerald-400 tabular-nums">
                    ₹{Math.round(optimizerPreview.bestOption.breakdown.netReturn).toLocaleString('en-IN')}{' '}
                    <span className="text-xs font-normal text-emerald-100/70">est. net return</span>
                  </p>
                  <p className="text-xs text-emerald-100/75 leading-relaxed">
                    {optimizerPreview.bestOption.explanation}
                  </p>
                </div>
              )}

              <Link
                to="/optimizer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-[#071A13] text-sm font-bold hover:bg-emerald-400 transition-colors"
              >
                <span>Customize Transport & Cost Sliders</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl overflow-hidden border border-emerald-500/20 bg-[#071A13]">
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <img
                      src="/src/assets/images/krishi_mandi_market_1796096413826.jpg"
                      alt="Karnataka APMC produce market stalls"
                      className="w-full h-full min-h-48 object-cover"
                    />
                  </div>
                  <div className="sm:col-span-7 p-5 space-y-3">
                    <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                      Live Net-Return Leaderboard ({previewCommodity})
                    </p>
                    <div className="divide-y divide-emerald-500/15">
                      {(optimizerPreview?.rankedMandis || []).slice(0, 4).map((m) => (
                        <div key={m.mandiName} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              #{m.rank} {m.mandiName}
                            </p>
                            <p className="text-xs text-emerald-100/60 tabular-nums">
                              {m.district} · {m.distanceKm} km · Freight ₹
                              {Math.round(m.breakdown.transportCost).toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-bold text-emerald-300 tabular-nums">
                              ₹{Math.round(m.breakdown.netReturn).toLocaleString('en-IN')}
                            </p>
                            <p className="text-[11px] text-emerald-100/55 tabular-nums">
                              ₹{Math.round(m.modalPricePerQuintal)}/qtl
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 7. WEATHER INTELLIGENCE PREVIEW */}
              <div className="rounded-2xl overflow-hidden border border-emerald-500/20 bg-[#071A13] grid grid-cols-1 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <img
                    src="/src/assets/images/krishi_monsoon_weather_1796096414407.jpg"
                    alt="Monsoon clouds over Karnataka farmland"
                    className="w-full h-full min-h-44 object-cover"
                  />
                </div>
                <div className="sm:col-span-7 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono uppercase tracking-wider text-cyan-300 inline-flex items-center gap-1.5">
                      <CloudRain className="w-3.5 h-3.5" />
                      <span>Mysuru Climate Risk</span>
                    </p>
                    <span className="text-[11px] text-emerald-300">
                      {weatherPreview?.trustMetadata.isVerifiedLive ? 'Live Open-Meteo' : 'Baseline'}
                    </span>
                  </div>
                  {weatherPreview ? (
                    <>
                      <div className="flex items-baseline gap-4">
                        <p className="font-display text-3xl font-bold text-white tabular-nums">
                          {weatherPreview.current.temperatureC}°C
                        </p>
                        <p className="text-sm text-emerald-100/80">
                          {weatherPreview.current.conditionLabel} · Humidity{' '}
                          {weatherPreview.current.humidityPct}% · Wind{' '}
                          {weatherPreview.current.windSpeedKmh} km/h
                        </p>
                      </div>
                      {weatherPreview.cropRisks[0] && (
                        <p className="text-xs text-emerald-100/75 leading-relaxed">
                          <strong className="text-white">{weatherPreview.cropRisks[0].title}:</strong>{' '}
                          {weatherPreview.cropRisks[0].advisory}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-emerald-100/60">Fetching Mysuru meteorological conditions...</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8 & 9. MULTILINGUAL SUPPORT + DATA TRANSPARENCY */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-18 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-mono uppercase tracking-wider">
              <Globe2 className="w-4 h-4" />
              <span>Multilingual Farmer Access</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Speak & Read in Kannada, English, Hindi, Tamil, or Telugu
            </h2>
            <p className="text-sm text-emerald-100/75 leading-relaxed">
              Switch the interface and KRISHI AI Copilot (text, dictation, and real-time live voice)
              into your regional language instantly.
            </p>
            <div className="flex flex-wrap gap-2">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    language === lang.code
                      ? 'bg-emerald-500 text-[#071A13]'
                      : 'bg-[#071A13] text-emerald-100 border border-emerald-500/25 hover:border-emerald-400'
                  }`}
                >
                  {lang.nativeLabel}{' '}
                  <span className="text-xs opacity-70">({lang.label})</span>
                </button>
              ))}
            </div>
            <div className="rounded-xl bg-[#071A13] border border-emerald-500/20 p-4 space-y-2">
              <p className="text-[11px] font-mono uppercase text-cyan-300">Sample Copilot Query</p>
              <p className="text-sm text-white">{t.sampleAsk}</p>
              <Link
                to="/krishi-ai"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                Ask in KRISHI AI Copilot <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>Data Trust & Provenance Framework</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Zero Fake Live Feeds. Zero Guaranteed Profit Claims.
            </h2>
            <p className="text-sm text-emerald-100/75 leading-relaxed">
              Every market chart, forecast, and recommendation displays its exact data origin,
              observation date, unit normalization, and confidence boundaries.
            </p>
            <ul className="space-y-3 text-sm text-emerald-100/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Daily Reports vs Live Feeds:</strong> AGMARKNET
                  records are clearly labeled as daily auction reports or Reference Baseline mode
                  when an external API key is not supplied.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Honest Forecasting:</strong> Strictly evaluated on
                  chronological hold-out splits with MAE, RMSE, and 80%–95% bands—automatically
                  disabled if history is too short.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CloudRain className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Weather Distinction:</strong> Separates live
                  Open-Meteo observations, numerical forecasts, and AI crop advisories.
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* 10. PRESERVED DIRECT FARM-TO-BUYER MARKETPLACE SECTION */}
        <section className="bg-[#FAF9F4] text-[#17251D] border-t border-[#E3EAE3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-18">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#075B42]">
                  Preserved Direct Commerce · Zero Middlemen
                </p>
                <h2 className="font-display text-3xl font-bold text-[#123B2A] tracking-tight mt-1">
                  Fresh Farmer-Listed Harvests
                </h2>
                <p className="text-sm text-[#66756B] mt-1">
                  All existing direct crop listings, farmer enquiries, and marketplace workflows remain fully integrated.
                </p>
              </div>
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#075B42] hover:text-[#123B2A]"
              >
                <span>Browse All Listings</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {crops.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {crops.map((crop) => (
                  <CropCard key={crop.id} crop={crop} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#66756B]">Loading farmer listings...</p>
            )}
          </div>
        </section>

        {/* 11. FINAL CALL TO ACTION */}
        <section className="bg-[#0B241B] border-t border-emerald-500/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                KRISHI SENSE AI · Mysuru & Karnataka
              </p>
              <h2 className="font-display text-3xl font-bold text-white">
                Turn Your Next Harvest Into an Informed Decision
              </h2>
              <p className="text-sm text-emerald-100/75">
                Sign in with Google for cloud-synced scenarios and price alerts, or start optimizing
                mandi net returns immediately.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/optimizer"
                className="px-6 py-3 rounded-lg bg-emerald-500 text-[#071A13] text-sm font-bold hover:bg-emerald-400 transition-colors"
              >
                Launch Mandi Optimizer
              </Link>
              <Link
                to="/register?role=farmer"
                className="px-6 py-3 rounded-lg bg-[#071A13] text-white border border-emerald-500/35 text-sm font-semibold hover:border-emerald-400 transition-colors"
              >
                Register as a Farmer
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
