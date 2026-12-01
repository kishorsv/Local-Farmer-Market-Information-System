import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CloudRain,
  Droplets,
  MapPin,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ResilientImage from '../components/ResilientImage';
import { api } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { Crop, PlatformStats } from '../types';

const LandingSmartMandiSection = lazy(() => import('../components/LandingSmartMandiSection'));
const LandingKrishiAiSection = lazy(() => import('../components/LandingKrishiAiSection'));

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
  dailyForecast?: Array<{
    date: string;
    tempMaxC: number;
    tempMinC: number;
    rainfallMm: number;
    rainProbabilityPct: number;
    windMaxKmh: number;
    conditionLabel: string;
  }>;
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

interface HeroOptimizerSnap {
  bestOption: {
    mandiName: string;
    district: string;
    distanceKm: number;
    breakdown: {
      netReturn: number;
    };
  } | null;
}

const COMMODITIES = ['Tomato', 'Onion', 'Ragi', 'Banana', 'Paddy', 'Turmeric'];
const WEATHER_DISTRICTS = ['Mysuru', 'Mandya', 'Hassan', 'Chamarajanagar', 'Bengaluru'];

const INTELLIGENCE_CARDS = [
  {
    id: 'market-intelligence',
    kicker: 'Market Intelligence',
    title: 'Multi-Mandi Modal Spreads',
    desc: 'Track auction rates, arrival volume pressure, and seasonal patterns across Karnataka APMCs with transparent source provenance.',
    image: '/src/assets/images/cinematic_onion_vegetable_crates_1796098816364.jpg',
    alt: 'Freshly harvested red onions, tomatoes, and green chilies in woven baskets at a morning South Indian mandi',
    to: '/intelligence',
    span: 'lg:col-span-7',
    aspect: 'aspect-[16/10]',
  },
  {
    id: 'price-forecasting',
    kicker: 'AI Price Forecasting',
    title: 'Probabilistic Horizon Bands',
    desc: 'Time-split 7, 14, and 30-day trend forecasts with 80%–95% uncertainty bands and honest MAE/RMSE validation.',
    image: '/src/assets/images/cinematic_smart_agritech_drone_1796098815930.jpg',
    alt: 'Agricultural survey drone flying over verdant green terraced Indian crop fields at sunrise',
    to: '/intelligence?tab=forecast',
    span: 'lg:col-span-5',
    aspect: 'aspect-[16/10] lg:aspect-[4/3]',
  },
  {
    id: 'smart-mandi',
    kicker: 'Smart Mandi Optimization',
    title: 'Net-Return Route Ranking',
    desc: 'Rank selling destinations after freight, loading, commission, and transit distance—not sticker price alone.',
    image: '/src/assets/images/krishi_mandi_market_1796096413826.jpg',
    alt: 'Active Karnataka APMC produce market stalls with sorted agricultural harvests',
    to: '/optimizer',
    span: 'lg:col-span-4',
    aspect: 'aspect-[4/3]',
  },
  {
    id: 'weather-intelligence',
    kicker: 'Weather Intelligence',
    title: 'Field & Harvest Risk Watch',
    desc: 'Distinguishes live meteorological observations from 7-day forecasts and actionable crop protection steps.',
    image: '/src/assets/images/crop_fresh_greens_1795954538277.jpg',
    alt: 'Dew-covered fresh green farm produce harvested in early morning field light',
    to: '/intelligence?tab=weather',
    span: 'lg:col-span-4',
    aspect: 'aspect-[4/3]',
  },
  {
    id: 'profit-calculator',
    kicker: 'Crop Profit Calculator',
    title: 'Sell Today vs Hold Scenarios',
    desc: 'Model storage expenses, perishability shrinkage, and downside/upside bands before dispatching a truck.',
    image: '/src/assets/images/crop_basmati_grains_1795954538550.jpg',
    alt: 'Harvested golden agricultural grains prepared for regional market transport',
    to: '/optimizer',
    span: 'lg:col-span-4',
    aspect: 'aspect-[4/3]',
  },
  {
    id: 'krishi-ai-assistant',
    kicker: 'KRISHI AI Assistant',
    title: 'Speak in Kannada, English & More',
    desc: 'Tool-grounded chat, regional voice dictation, and real-time voice guidance built for rapid field decisions.',
    image: '/src/assets/images/cinematic_farmer_smartphone_1796098812352.jpg',
    alt: 'Indian farmer standing in a sunlit green crop field checking agricultural market analytics on a smartphone',
    to: '/krishi-ai',
    span: 'lg:col-span-12',
    aspect: 'aspect-[16/9] lg:aspect-[21/8]',
  },
];

export default function HomePage() {
  const { t } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroImageY = useTransform(heroScroll, [0, 1], ['0%', '16%']);
  const heroContentOpacity = useTransform(heroScroll, [0, 0.85], [1, 0.25]);

  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [marketCommodity, setMarketCommodity] = useState('Tomato');
  const [marketDays, setMarketDays] = useState<14 | 30 | 45>(30);
  const [marketData, setMarketData] = useState<HomeMarketPreview | null>(null);
  const [marketLoading, setMarketLoading] = useState(true);
  const [heroOptSnap, setHeroOptSnap] = useState<HeroOptimizerSnap | null>(null);

  const [weatherDistrict, setWeatherDistrict] = useState('Mysuru');
  const [weatherData, setWeatherData] = useState<HomeWeatherPreview | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<PlatformStats>('/stats'),
      api.get<{ crops: Crop[] }>('/crops', { params: { limit: 4 } }),
      api.post<HeroOptimizerSnap>('/intelligence/optimize-mandi', {
        commodity: 'Tomato',
        originDistrict: 'Mysuru',
        quantity: 15,
        quantityUnit: 'quintal',
        transportRatePerKmPerQuintal: 2.8,
      }),
    ])
      .then(([statsRes, cropsRes, optRes]) => {
        if (!active) return;
        setStats(statsRes.data);
        setCrops(cropsRes.data.crops || []);
        setHeroOptSnap(optRes.data);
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
    setMarketLoading(true);
    api
      .get<HomeMarketPreview>('/intelligence/markets', {
        params: { commodity: marketCommodity, days: marketDays, unit: 'quintal' },
      })
      .then((res) => {
        if (active) setMarketData(res.data);
      })
      .catch(() => {
        // Retain prior valid market preview on transient failure
      })
      .finally(() => {
        if (active) setMarketLoading(false);
      });
    return () => {
      active = false;
    };
  }, [marketCommodity, marketDays]);

  useEffect(() => {
    let active = true;
    setWeatherLoading(true);
    api
      .get<HomeWeatherPreview>('/intelligence/weather', {
        params: { district: weatherDistrict, commodity: marketCommodity },
      })
      .then((res) => {
        if (active) setWeatherData(res.data);
      })
      .catch(() => {
        // Non-blocking weather fetch
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });
    return () => {
      active = false;
    };
  }, [weatherDistrict, marketCommodity]);

  const latestPrice =
    marketData?.timeSeries?.[marketData.timeSeries.length - 1]?.modalPrice ?? 0;

  const topMandiComparison = (marketData?.marketComparison || []).slice(0, 5).map((m) => ({
    name: m.mandiName.replace(' APMC', ''),
    modalPrice: Math.round(m.modalPrice),
    arrivalTonnes: Math.round(m.arrivalTonnes),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-[#071A13] text-[#F4F8F5]">
      <Navbar transparentOverHero />

      <main className="flex-1">
        {/* ============================================================
            SECTION 1 — CINEMATIC FULL-VIEWPORT HERO
           ============================================================ */}
        <section
          ref={heroRef}
          className="relative min-h-screen flex flex-col justify-end lg:justify-center overflow-hidden pt-24 pb-14 lg:py-28"
        >
          {/* Full-Bleed Sunrise Aerial Farmland Backdrop */}
          <motion.div
            style={shouldReduceMotion ? undefined : { y: heroImageY }}
            className="absolute inset-0 -top-6 -bottom-16"
          >
            <ResilientImage
              src="/src/assets/images/krishi_mysuru_hero_1796096412502.jpg"
              alt="Aerial sunrise panorama over lush irrigated green agricultural terraces in Mysuru, Karnataka"
              priority
              className="w-full h-full object-cover ks-ken-burns"
            />
            {/* Editorial Midnight Forest Atmospheric Scrim */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#071A13]/95 via-[#071A13]/72 to-[#071A13]/38" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071A13] via-transparent to-[#071A13]/50" />
          </motion.div>

          <motion.div
            style={shouldReduceMotion ? undefined : { opacity: heroContentOpacity }}
            className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-end lg:items-center">
              {/* Primary Hero Narrative */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-8 space-y-6"
              >
                <p className="text-xs font-mono uppercase tracking-[0.24em] text-[#8CE6B4]">
                  KRISHI SENSE AI · Mysuru, Karnataka
                </p>

                <h1 className="font-display text-4xl sm:text-6xl lg:text-[4.65rem] font-bold tracking-[-0.03em] text-[#F4F8F5] leading-[1.02]">
                  {t.heroTitle}
                </h1>

                <p className="text-base sm:text-lg lg:text-[19px] text-[#B6C8BD] max-w-2xl leading-relaxed font-normal">
                  {t.heroSubtitle}
                </p>

                {/* Hero CTAs */}
                <div className="flex flex-wrap items-center gap-4 pt-3">
                  <Link
                    to="/intelligence"
                    className="group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#42D392] text-[#071A13] text-sm font-display font-semibold hover:bg-[#8CE6B4] transition-all shadow-[0_14px_34px_-12px_rgba(66,211,146,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42D392]"
                  >
                    <span>{t.ctaIntelligence}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>

                  <Link
                    to="/krishi-ai"
                    className="group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#102B20]/80 backdrop-blur-md text-[#F4F8F5] border border-[#8CE6B4]/28 text-sm font-display font-semibold hover:border-[#42D392] hover:bg-[#102B20] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42D392]"
                  >
                    <Sparkles className="w-4 h-4 text-[#D7B878]" />
                    <span>{t.ctaMeetAi}</span>
                    <ArrowUpRight className="w-4 h-4 text-[#8CE6B4] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                </div>

                {/* Transparent Live Feed Provenance Strip */}
                <div className="pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#B6C8BD]">
                  <span>
                    Market Source:{' '}
                    <strong className="text-[#F4F8F5] font-medium">
                      {marketData?.trustMetadata.isVerifiedLive
                        ? 'AGMARKNET Daily Sync'
                        : 'Karnataka APMC Reference Baseline'}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span>
                    Weather:{' '}
                    <strong className="text-[#8CE6B4] font-medium">
                      {weatherData?.trustMetadata.isVerifiedLive
                        ? 'Open-Meteo Live'
                        : 'Seasonal Baseline'}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span className="tabular-nums">
                    Direct Network:{' '}
                    <strong className="text-[#D7B878] font-medium">
                      {stats ? `${stats.totalFarmers} Farmers · ${stats.activeCrops} Active Lots` : 'Karnataka Corridor'}
                    </strong>
                  </span>
                </div>
              </motion.div>

              {/* Floating Editorial AI Market Insight Card */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-4"
              >
                <div className="rounded-2xl bg-[#0B2118]/88 backdrop-blur-md border border-[#8CE6B4]/20 p-6 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.85)] space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/10">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#D7B878]">
                        Mysuru Corridor Brief
                      </p>
                      <p className="font-display text-base font-semibold text-[#F4F8F5] mt-0.5">
                        {marketCommodity} Market Signal
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-[#8CE6B4]">
                      {marketData?.trustMetadata.observationDate || 'Latest'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[11px] text-[#B6C8BD]">Modal Reference</p>
                      <p className="font-display text-2xl font-bold text-[#F4F8F5] tabular-nums mt-0.5">
                        {latestPrice > 0 ? `₹${Math.round(latestPrice).toLocaleString('en-IN')}` : '—'}
                      </p>
                      <p className="text-[11px] text-[#B6C8BD]/75">per quintal</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#B6C8BD]">7-Day Movement</p>
                      <p
                        className={`font-display text-2xl font-bold tabular-nums mt-0.5 ${
                          (marketData?.volatility.pctChange7d ?? 0) >= 0
                            ? 'text-[#42D392]'
                            : 'text-[#D7B878]'
                        }`}
                      >
                        {(marketData?.volatility.pctChange7d ?? 0) >= 0 ? '+' : ''}
                        {marketData?.volatility.pctChange7d ?? 0}%
                      </p>
                      <p className="text-[11px] text-[#B6C8BD]/75 capitalize">
                        {marketData?.volatility.riskBand || 'moderate'} volatility
                      </p>
                    </div>
                  </div>

                  {heroOptSnap?.bestOption && (
                    <div className="rounded-xl bg-[#071A13]/90 border border-[#42D392]/22 p-4 space-y-1">
                      <p className="text-[11px] font-mono uppercase tracking-wider text-[#42D392]">
                        Top Net Return · 15 qtl from Mysuru
                      </p>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-display text-sm font-semibold text-[#F4F8F5] truncate">
                          {heroOptSnap.bestOption.mandiName}
                        </p>
                        <p className="font-display text-sm font-bold text-[#42D392] tabular-nums shrink-0">
                          ₹{Math.round(heroOptSnap.bestOption.breakdown.netReturn).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <p className="text-[11px] text-[#B6C8BD]/80 tabular-nums">
                        {heroOptSnap.bestOption.distanceKm} km haul · after freight & mandi fees
                      </p>
                    </div>
                  )}

                  <Link
                    to="/optimizer"
                    className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#102B20] hover:bg-[#143528] border border-white/8 text-xs font-display font-semibold text-[#F4F8F5] transition-colors"
                  >
                    <span>Compare All Karnataka Mandis</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#42D392]" />
                  </Link>
                </div>
              </motion.div>
            </div>
          </motion.div>

          {/* Subtle Scroll Indicator */}
          <a
            href="#brand-story"
            aria-label="Scroll to brand story"
            className="hidden sm:inline-flex flex-col items-center gap-2 absolute bottom-6 left-1/2 -translate-x-1/2 z-10 text-[11px] font-mono uppercase tracking-[0.2em] text-[#B6C8BD]/75 hover:text-[#42D392] transition-colors"
          >
            <span>Scroll</span>
            <ArrowDown className="w-3.5 h-3.5" />
          </a>
        </section>

        {/* ============================================================
            SECTION 2 — CINEMATIC BRAND STORY
           ============================================================ */}
        <section
          id="brand-story"
          className="py-24 lg:py-32 bg-[#071A13] border-t border-[#8CE6B4]/12"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 lg:space-y-28">
            {/* Editorial Opening Statement */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.65 }}
              className="max-w-3xl space-y-4"
            >
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D7B878]">
                Why KRISHI SENSE AI Exists
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F4F8F5] leading-[1.08]">
                Every Harvest Has a Story. Every Decision Has a Future.
              </h2>
            </motion.div>

            {/* Story Beat 1 — Left Visual, Right Copy */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.7 }}
                className="lg:col-span-7 overflow-hidden rounded-3xl border border-[#8CE6B4]/14 bg-[#102B20]"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <ResilientImage
                    src="/src/assets/images/cinematic_story_harvest_hands_1796098814450.jpg"
                    alt="Indian farmer hands examining healthy green crop leaves and rich fertile soil in morning sunlight"
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-700"
                  />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.65, delay: 0.1 }}
                className="lg:col-span-5 space-y-6"
              >
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#42D392]">
                  01 · From Field Effort to Market Clarity
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F8F5] leading-tight">
                  Months of careful cultivation shouldn’t end in guesswork at the mandi gate.
                </h3>
                <p className="text-base text-[#B6C8BD] leading-relaxed">
                  Across Mysuru and the Cauvery basin, price differences between neighbouring APMCs,
                  sudden arrival spikes, and unseasonable showers can reshape a season’s earnings in
                  a single morning.
                </p>
                <div className="pt-5 border-t border-[#8CE6B4]/16 grid grid-cols-2 gap-6">
                  <div>
                    <p className="font-display text-lg font-semibold text-[#F4F8F5]">
                      Net-Return First
                    </p>
                    <p className="text-xs text-[#B6C8BD] mt-1 leading-relaxed">
                      Every mandi comparison subtracts freight, loading, and commission honestly.
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-lg font-semibold text-[#F4F8F5]">
                      Zero Guesswork
                    </p>
                    <p className="text-xs text-[#B6C8BD] mt-1 leading-relaxed">
                      Forecasts display error bounds and clearly tag baseline vs live feeds.
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Story Beat 2 — Left Copy, Right Visual */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.65 }}
                className="lg:col-span-5 order-2 lg:order-1 space-y-6"
              >
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#D7B878]">
                  02 · Intelligence That Speaks Your Language
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F8F5] leading-tight">
                  Built for real growers, traders, and agricultural advisors—not data analysts.
                </h3>
                <p className="text-base text-[#B6C8BD] leading-relaxed">
                  KRISHI SENSE AI unites regional mandi analytics, live weather telemetry, direct
                  buyer discovery, and multilingual Gemini voice assistance into one calm,
                  dependable platform designed for Indian agriculture.
                </p>
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-sm font-display font-semibold text-[#42D392] hover:text-[#8CE6B4] transition-colors"
                >
                  <span>Read Our Data Trust & Methodology</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.7, delay: 0.08 }}
                className="lg:col-span-7 order-1 lg:order-2 overflow-hidden rounded-3xl border border-[#8CE6B4]/14 bg-[#102B20]"
              >
                <div className="aspect-[16/10] overflow-hidden">
                  <ResilientImage
                    src="/src/assets/images/hero_farm_harvest_1795954538392.jpg"
                    alt="Lush sunlit Indian farmland harvest vista stretching across fertile plains"
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-700"
                  />
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 3 — INTELLIGENCE SHOWCASE (6 EDITORIAL PHOTO CARDS)
           ============================================================ */}
        <section className="py-24 lg:py-32 bg-[#0B2118] border-y border-[#8CE6B4]/12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.6 }}
              className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14"
            >
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#42D392]">
                  Agricultural Intelligence Ecosystem
                </p>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F4F8F5] leading-[1.08]">
                  See Beyond Today’s Market.
                </h2>
              </div>
              <p className="text-sm sm:text-base text-[#B6C8BD] max-w-md leading-relaxed">
                Six connected decision systems—each backed by live APIs, transparent assumptions,
                and real regional agricultural data.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
              {INTELLIGENCE_CARDS.map((card, index) => (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-60px' }}
                  transition={{ duration: 0.55, delay: (index % 3) * 0.08 }}
                  className={card.span}
                >
                  <Link
                    to={card.to}
                    className="group relative block h-full rounded-3xl overflow-hidden bg-[#102B20] border border-[#8CE6B4]/14 hover:border-[#42D392]/45 transition-all duration-500 shadow-[0_22px_54px_-24px_rgba(0,0,0,0.8)]"
                  >
                    <div className={`${card.aspect} w-full overflow-hidden`}>
                      <ResilientImage
                        src={card.image}
                        alt={card.alt}
                        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    </div>

                    {/* Cinematic Editorial Scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071A13] via-[#071A13]/62 to-transparent" />

                    <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7 flex flex-col justify-end gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#8CE6B4]">
                          {card.kicker}
                        </span>
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 backdrop-blur-sm text-[#F4F8F5] group-hover:bg-[#42D392] group-hover:text-[#071A13] transition-colors">
                          <ArrowUpRight className="w-4 h-4" />
                        </span>
                      </div>
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F8F5] tracking-tight">
                        {card.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#B6C8BD] max-w-xl leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 4 — INTERACTIVE MARKET INTELLIGENCE EXPERIENCE
           ============================================================ */}
        <section id="market-insights" className="py-24 lg:py-32 bg-[#071A13]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.6 }}
              className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10"
            >
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#42D392]">
                  Live Market Brain Preview
                </p>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F4F8F5] leading-[1.08]">
                  Inspect Real Price Movements Across Karnataka Mandis.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {([14, 30, 45] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setMarketDays(days)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-mono transition-colors ${
                      marketDays === days
                        ? 'bg-[#42D392] text-[#071A13] font-semibold'
                        : 'bg-[#102B20] text-[#B6C8BD] border border-[#8CE6B4]/16 hover:border-[#42D392]/45'
                    }`}
                  >
                    {days}D Window
                  </button>
                ))}
              </div>
            </motion.div>

            {/* Commodity Selector Tabs */}
            <div className="flex flex-wrap items-center gap-2.5 mb-8">
              {COMMODITIES.map((crop) => (
                <button
                  key={crop}
                  type="button"
                  onClick={() => setMarketCommodity(crop)}
                  className={`px-4 py-2.5 rounded-xl text-sm font-display font-medium transition-all ${
                    marketCommodity === crop
                      ? 'bg-[#102B20] text-[#42D392] border border-[#42D392]/55 shadow-[0_0_0_1px_rgba(66,211,146,0.2)]'
                      : 'bg-[#0B2118] text-[#B6C8BD] border border-white/8 hover:text-[#F4F8F5] hover:border-[#8CE6B4]/30'
                  }`}
                >
                  {crop}
                </button>
              ))}
            </div>

            {/* Key Market Telemetry Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/14 p-5">
                <p className="text-xs text-[#B6C8BD]">Latest Modal Price</p>
                <p className="font-display text-3xl font-bold text-[#F4F8F5] tabular-nums mt-1.5">
                  {latestPrice > 0 ? `₹${Math.round(latestPrice).toLocaleString('en-IN')}` : '—'}
                </p>
                <p className="text-xs text-[#8CE6B4] mt-1">per quintal · {marketCommodity}</p>
              </div>

              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/14 p-5">
                <p className="text-xs text-[#B6C8BD]">Period Mean Price</p>
                <p className="font-display text-3xl font-bold text-[#F4F8F5] tabular-nums mt-1.5">
                  {marketData?.volatility.mean
                    ? `₹${Math.round(marketData.volatility.mean).toLocaleString('en-IN')}`
                    : '—'}
                </p>
                <p className="text-xs text-[#B6C8BD] mt-1">{marketDays}-day regional average</p>
              </div>

              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/14 p-5">
                <p className="text-xs text-[#B6C8BD]">7-Day Direction</p>
                <p
                  className={`font-display text-3xl font-bold tabular-nums mt-1.5 ${
                    (marketData?.volatility.pctChange7d ?? 0) >= 0
                      ? 'text-[#42D392]'
                      : 'text-[#D7B878]'
                  }`}
                >
                  {(marketData?.volatility.pctChange7d ?? 0) >= 0 ? '+' : ''}
                  {marketData?.volatility.pctChange7d ?? 0}%
                </p>
                <p className="text-xs text-[#B6C8BD] capitalize mt-1">
                  {marketData?.volatility.trendDirection || 'stable'} trend ·{' '}
                  {marketData?.volatility.riskBand || 'low'} risk
                </p>
              </div>

              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/14 p-5">
                <p className="text-xs text-[#B6C8BD]">Data Provenance</p>
                <p className="font-display text-base font-semibold text-[#D7B878] mt-2 leading-snug">
                  {marketData?.trustMetadata.isVerifiedLive
                    ? 'Verified AGMARKNET Sync'
                    : 'APMC Reference Baseline'}
                </p>
                <p className="text-xs text-[#B6C8BD] mt-1.5 tabular-nums">
                  Observed: {marketData?.trustMetadata.observationDate || 'Loading…'}
                </p>
              </div>
            </div>

            {/* Dual Visual Charts: Modal Price Trend + Mandi Price Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/14 p-6">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#F4F8F5]">
                      {marketCommodity} Modal Price Trajectory
                    </h3>
                    <p className="text-xs text-[#B6C8BD]">
                      Daily regional modal rates (₹ / quintal) over the last {marketDays} days
                    </p>
                  </div>
                  <Link
                    to="/intelligence"
                    className="text-xs font-display font-semibold text-[#42D392] hover:text-[#8CE6B4] transition-colors whitespace-nowrap"
                  >
                    Full Analytics →
                  </Link>
                </div>

                <div className="h-72 w-full">
                  {marketLoading && !marketData ? (
                    <div className="h-full rounded-xl bg-[#071A13]/60 flex items-center justify-center text-xs text-[#B6C8BD]">
                      Loading regional modal series…
                    </div>
                  ) : marketData && marketData.timeSeries.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={marketData.timeSeries}
                        margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="ksEmeraldArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#42D392" stopOpacity={0.42} />
                            <stop offset="95%" stopColor="#42D392" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(140,230,180,0.1)" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(v: string) => v.slice(5)}
                          tick={{ fill: '#B6C8BD', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: '#B6C8BD', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          domain={['auto', 'auto']}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#071A13',
                            borderColor: 'rgba(66,211,146,0.45)',
                            borderRadius: 12,
                            fontSize: 12,
                            color: '#F4F8F5',
                          }}
                          formatter={(value: unknown) => [
                            `₹${Number(value).toLocaleString('en-IN')}/qtl`,
                            'Modal Price',
                          ]}
                        />
                        <Area
                          type="monotone"
                          dataKey="modalPrice"
                          stroke="#42D392"
                          strokeWidth={2.5}
                          fill="url(#ksEmeraldArea)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full rounded-xl bg-[#071A13]/60 flex items-center justify-center text-xs text-[#B6C8BD]">
                      No recent records available for this window.
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/14 p-6 flex flex-col">
                <div className="mb-5">
                  <h3 className="font-display text-lg font-semibold text-[#F4F8F5]">
                    Mandi Price Spread
                  </h3>
                  <p className="text-xs text-[#B6C8BD]">
                    Latest reported modal prices across Karnataka APMCs (₹/qtl)
                  </p>
                </div>

                <div className="h-72 w-full flex-1">
                  {topMandiComparison.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={topMandiComparison}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(140,230,180,0.08)"
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          tick={{ fill: '#B6C8BD', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={102}
                          tick={{ fill: '#F4F8F5', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#071A13',
                            borderColor: 'rgba(215,184,120,0.45)',
                            borderRadius: 12,
                            fontSize: 12,
                            color: '#F4F8F5',
                          }}
                          formatter={(value: unknown) => [
                            `₹${Number(value).toLocaleString('en-IN')}/qtl`,
                            'Modal Rate',
                          ]}
                        />
                        <Bar
                          dataKey="modalPrice"
                          fill="#D7B878"
                          radius={[0, 8, 8, 0]}
                          barSize={22}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full rounded-xl bg-[#071A13]/60 flex items-center justify-center text-xs text-[#B6C8BD]">
                      Loading mandi comparison…
                    </div>
                  )}
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs text-[#B6C8BD]/70 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-[#8CE6B4]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Source: {marketData?.trustMetadata.source || 'Karnataka APMC Reference Dataset'}
              </span>
              <span>·</span>
              <span>
                {marketData?.trustMetadata.isVerifiedLive
                  ? 'Daily official auction report'
                  : 'Reference baseline dataset (not a fabricated intraday ticker)'}
              </span>
            </p>
          </div>
        </section>

        {/* ============================================================
            SECTION 5 — SMART MANDI EXPERIENCE (INTERACTIVE + GOOGLE MAPS)
           ============================================================ */}
        <Suspense
          fallback={
            <section className="py-24 bg-[#0B2118] border-y border-[#8CE6B4]/12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="h-[520px] rounded-3xl bg-[#102B20] border border-[#8CE6B4]/14 animate-pulse" />
              </div>
            </section>
          }
        >
          <LandingSmartMandiSection />
        </Suspense>

        {/* ============================================================
            SECTION 6 — WEATHER INTELLIGENCE (MONSOON BACKDROP)
           ============================================================ */}
        <section
          id="weather-intelligence"
          className="relative py-24 lg:py-32 overflow-hidden border-b border-[#8CE6B4]/12"
        >
          {/* Cinematic Monsoon Weather Backdrop */}
          <div className="absolute inset-0">
            <ResilientImage
              src="/src/assets/images/krishi_monsoon_weather_1796096414407.jpg"
              alt="Monsoon rain clouds moving across verdant green Karnataka agricultural plains"
              className="w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#071A13] via-[#071A13]/80 to-[#071A13]" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.6 }}
              className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10"
            >
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#8CE6B4]">
                  Climate & Agricultural Risk Intelligence
                </p>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F4F8F5] leading-[1.08]">
                  Stay Ahead of Changing Conditions.
                </h2>
                <p className="text-base text-[#B6C8BD] leading-relaxed">
                  Real-time district weather observations separated cleanly from 7-day forecasts and
                  crop-specific harvest protection advisories.
                </p>
              </div>

              {/* District Switcher */}
              <div className="flex flex-wrap gap-2">
                {WEATHER_DISTRICTS.map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => setWeatherDistrict(dist)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                      weatherDistrict === dist
                        ? 'bg-[#42D392] text-[#071A13] font-semibold'
                        : 'bg-[#0B2118]/90 text-[#B6C8BD] border border-[#8CE6B4]/20 hover:border-[#42D392]/50 hover:text-[#F4F8F5]'
                    }`}
                  >
                    {dist}
                  </button>
                ))}
              </div>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Current Observations Card */}
              <div className="lg:col-span-5 rounded-2xl bg-[#0B2118]/92 backdrop-blur-md border border-[#8CE6B4]/20 p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#8CE6B4]">
                    <MapPin className="w-3.5 h-3.5 text-[#42D392]" />
                    {weatherDistrict}, Karnataka
                  </span>
                  <span className="text-[11px] font-mono text-[#D7B878]">
                    {weatherData?.trustMetadata.isVerifiedLive
                      ? 'Open-Meteo Live'
                      : 'Seasonal Baseline'}
                  </span>
                </div>

                {weatherLoading && !weatherData ? (
                  <p className="text-sm text-[#B6C8BD]">Loading meteorological telemetry…</p>
                ) : weatherData ? (
                  <>
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="font-display text-5xl sm:text-6xl font-bold text-[#F4F8F5] tabular-nums tracking-tight">
                          {weatherData.current.temperatureC}°C
                        </p>
                        <p className="text-sm text-[#8CE6B4] mt-1 font-medium">
                          {weatherData.current.conditionLabel}
                        </p>
                      </div>
                      <CloudRain className="w-10 h-10 text-[#42D392]/80" />
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10 text-xs">
                      <div className="rounded-xl bg-[#071A13]/80 p-3">
                        <span className="inline-flex items-center gap-1 text-[#B6C8BD]">
                          <Droplets className="w-3.5 h-3.5 text-[#8CE6B4]" /> Humidity
                        </span>
                        <p className="font-display text-base font-semibold text-[#F4F8F5] tabular-nums mt-1">
                          {weatherData.current.humidityPct}%
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#071A13]/80 p-3">
                        <span className="inline-flex items-center gap-1 text-[#B6C8BD]">
                          <CloudRain className="w-3.5 h-3.5 text-[#42D392]" /> Rain
                        </span>
                        <p className="font-display text-base font-semibold text-[#F4F8F5] tabular-nums mt-1">
                          {weatherData.current.rainfallMm} mm
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#071A13]/80 p-3">
                        <span className="inline-flex items-center gap-1 text-[#B6C8BD]">
                          <Wind className="w-3.5 h-3.5 text-[#D7B878]" /> Wind
                        </span>
                        <p className="font-display text-base font-semibold text-[#F4F8F5] tabular-nums mt-1">
                          {weatherData.current.windSpeedKmh} km/h
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-[#B6C8BD]">Weather data temporarily unavailable.</p>
                )}
              </div>

              {/* 5-Day Forecast & Crop Advisory */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                {/* Forecast Strip */}
                <div className="rounded-2xl bg-[#0B2118]/92 backdrop-blur-md border border-[#8CE6B4]/20 p-6">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#8CE6B4]">
                      Upcoming Multi-Day Forecast
                    </p>
                    <Link
                      to="/intelligence?tab=weather"
                      className="text-xs font-display font-semibold text-[#42D392] hover:text-[#8CE6B4]"
                    >
                      Full 7-Day View →
                    </Link>
                  </div>

                  {weatherData?.dailyForecast && weatherData.dailyForecast.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {weatherData.dailyForecast.slice(0, 5).map((day) => (
                        <div
                          key={day.date}
                          className="rounded-xl bg-[#071A13]/80 border border-white/8 p-3.5 space-y-1.5"
                        >
                          <p className="text-[11px] font-mono text-[#B6C8BD]">{day.date.slice(5)}</p>
                          <p className="font-display text-base font-bold text-[#F4F8F5] tabular-nums">
                            {Math.round(day.tempMaxC)}°{' '}
                            <span className="text-xs font-normal text-[#B6C8BD]">
                              / {Math.round(day.tempMinC)}°
                            </span>
                          </p>
                          <p className="text-[11px] text-[#8CE6B4] tabular-nums">
                            Rain {day.rainProbabilityPct}% · {day.rainfallMm}mm
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#B6C8BD]">Loading regional forecast horizon…</p>
                  )}
                </div>

                {/* Crop Advisory */}
                <div className="rounded-2xl bg-[#102B20]/95 border border-[#8CE6B4]/18 p-6 flex-1 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#D7B878] inline-flex items-center gap-1.5">
                      <Thermometer className="w-3.5 h-3.5" />
                      Field & Harvest Advisory ({marketCommodity})
                    </p>
                    <span className="text-[11px] text-[#B6C8BD]">Rule-based risk notice</span>
                  </div>

                  {weatherData?.cropRisks && weatherData.cropRisks.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {weatherData.cropRisks.slice(0, 2).map((risk) => (
                        <div
                          key={risk.title}
                          className="rounded-xl bg-[#071A13]/85 border border-white/8 p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-display text-sm font-semibold text-[#F4F8F5]">
                              {risk.title}
                            </p>
                            <span className="text-[11px] font-mono uppercase text-[#D7B878]">
                              {risk.severity}
                            </span>
                          </div>
                          <p className="text-xs text-[#B6C8BD] leading-relaxed">{risk.advisory}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#B6C8BD]">
                      Conditions appear steady for field operations. Verify morning rain updates
                      before open-truck dispatch.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 7 — KRISHI AI LIVE INTERACTIVE PREVIEW
           ============================================================ */}
        <Suspense
          fallback={
            <section className="py-24 bg-[#071A13] border-b border-[#8CE6B4]/12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="h-[460px] rounded-3xl bg-[#102B20] border border-[#8CE6B4]/14 animate-pulse" />
              </div>
            </section>
          }
        >
          <LandingKrishiAiSection />
        </Suspense>

        {/* ============================================================
            SECTION 8 — REAL FARMER STORYTELLING & DIRECT MARKETPLACE
           ============================================================ */}
        <section className="py-24 lg:py-32 bg-[#0B2118] border-b border-[#8CE6B4]/12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
            {/* Authentic Farmer Storytelling Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.65 }}
                className="lg:col-span-6 space-y-6"
              >
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D7B878]">
                  Grounded in Real Agriculture
                </p>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F4F8F5] leading-[1.08]">
                  Technology Should Reach Every Field. Intelligence Should Reach Every Farmer.
                </h2>
                <p className="text-base text-[#B6C8BD] leading-relaxed">
                  We don’t make inflated profit promises or publish fabricated testimonials.
                  Instead, we give growers clear tools to check regional APMC spreads, compare
                  transport costs transparently, monitor rainfall windows, and list harvests
                  directly for verified local buyers.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/14 p-5 space-y-2">
                    <p className="font-display text-base font-semibold text-[#F4F8F5]">
                      For Farmers & FPOs
                    </p>
                    <p className="text-xs text-[#B6C8BD] leading-relaxed">
                      Publish harvest lots directly, receive buyer enquiries without brokerage fees,
                      and save net-return mandi scenarios to your account.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/14 p-5 space-y-2">
                    <p className="font-display text-base font-semibold text-[#F4F8F5]">
                      For Traders & Buyers
                    </p>
                    <p className="text-xs text-[#B6C8BD] leading-relaxed">
                      Discover fresh district harvests directly from farms, inspect quality grades,
                      and communicate transparently with growers.
                    </p>
                  </div>
                </div>
              </motion.div>

              {/* Editorial Documentary Photo Composition (Distinct Assets) */}
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.7 }}
                className="lg:col-span-6 space-y-4"
              >
                <div className="rounded-3xl overflow-hidden border border-[#8CE6B4]/16 aspect-[16/10] bg-[#102B20]">
                  <ResilientImage
                    src="/src/assets/images/cinematic_farmer_community_field_1796098817628.jpg"
                    alt="Indian farmers walking together along lush irrigated farmland in warm golden afternoon light"
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-700"
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="rounded-2xl overflow-hidden border border-white/10 aspect-[4/3] bg-[#102B20]">
                    <ResilientImage
                      src="/src/assets/images/farmer_portrait_harvest_1795954539551.jpg"
                      alt="Indian farmer smiling in sunlit agricultural harvest field"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-2xl overflow-hidden border border-white/10 aspect-[4/3] bg-[#102B20]">
                    <ResilientImage
                      src="/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg"
                      alt="Freshly harvested heirloom tomatoes from Karnataka farms"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-2xl overflow-hidden border border-white/10 aspect-[4/3] bg-[#102B20]">
                    <ResilientImage
                      src="/src/assets/images/crop_orchard_mangoes_1795954539327.jpg"
                      alt="Fresh orchard mangoes harvested directly from growers"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Preserved Direct Farm-to-Buyer Marketplace Strip */}
            <div className="pt-12 border-t border-[#8CE6B4]/14">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#42D392]">
                    Direct Farm-to-Buyer Marketplace
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F8F5] mt-1">
                    Fresh Farmer-Listed Harvests
                  </h3>
                </div>
                <Link
                  to="/marketplace"
                  className="inline-flex items-center gap-2 text-sm font-display font-semibold text-[#42D392] hover:text-[#8CE6B4] transition-colors"
                >
                  <span>Explore All Farm Listings</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {crops.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {crops.map((crop) => (
                    <Link
                      key={crop.id}
                      to={`/crops/${crop.id}`}
                      className="group rounded-2xl overflow-hidden bg-[#102B20] border border-[#8CE6B4]/14 hover:border-[#42D392]/50 transition-all flex flex-col"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-[#071A13]">
                        <ResilientImage
                          src={crop.image_path}
                          alt={crop.crop_name}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-mono uppercase tracking-wider text-[#8CE6B4]">
                            {crop.category} · {crop.district}
                          </p>
                          <h4 className="font-display text-base font-semibold text-[#F4F8F5] mt-1 group-hover:text-[#42D392] transition-colors line-clamp-1">
                            {crop.crop_name}
                          </h4>
                          <p className="text-xs text-[#B6C8BD] mt-1 line-clamp-1">
                            {crop.farm_name || crop.farmer_name || 'Verified Direct Farm'}
                          </p>
                        </div>
                        <div className="pt-3 border-t border-white/8 flex items-baseline justify-between">
                          <span className="font-display text-base font-bold text-[#42D392] tabular-nums">
                            ₹{Number(crop.price).toLocaleString('en-IN')}
                            <span className="text-xs font-normal text-[#B6C8BD]">
                              /{crop.price_unit}
                            </span>
                          </span>
                          <span className="text-xs text-[#B6C8BD] tabular-nums">
                            {crop.quantity} {crop.quantity_unit}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#102B20] border border-white/8 p-8 text-center text-sm text-[#B6C8BD]">
                  Loading live farmer harvest listings…
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 9 — FINAL CALL TO ACTION
           ============================================================ */}
        <section className="relative py-28 lg:py-36 overflow-hidden">
          <div className="absolute inset-0">
            <ResilientImage
              src="/src/assets/images/cinematic_golden_field_cta_1796098813774.jpg"
              alt="Golden sunrise illuminating expansive green Indian paddy and sugarcane farmland with distant misty hills"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#05120D] via-[#071A13]/78 to-[#071A13]/65" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.7 }}
            className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6"
          >
            <p className="text-xs font-mono uppercase tracking-[0.24em] text-[#D7B878]">
              KRISHI SENSE AI · Grow Smarter. Harvest Better.
            </p>
            <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F4F8F5] leading-[1.06]">
              The Future of Farming Is a Smarter Decision Away.
            </h2>
            <p className="text-base sm:text-lg text-[#B6C8BD] max-w-2xl mx-auto leading-relaxed">
              Discover agricultural intelligence designed to help every farmer move forward with
              confidence.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
              <Link
                to="/optimizer"
                className="group inline-flex items-center gap-2.5 px-8 py-4 rounded-xl bg-[#42D392] text-[#071A13] text-sm font-display font-bold hover:bg-[#8CE6B4] transition-all shadow-[0_16px_40px_-12px_rgba(66,211,146,0.5)]"
              >
                <span>Launch KRISHI SENSE AI</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/intelligence"
                className="inline-flex items-center gap-2.5 px-8 py-4 rounded-xl bg-[#0B2118]/85 backdrop-blur-md text-[#F4F8F5] border border-[#8CE6B4]/30 text-sm font-display font-semibold hover:border-[#42D392] hover:bg-[#102B20] transition-all"
              >
                <span>Explore Market Intelligence</span>
              </Link>
            </div>
          </motion.div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
