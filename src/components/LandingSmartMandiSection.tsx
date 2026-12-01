import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
} from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  Compass,
  MapPin,
  Navigation,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../services/api';

interface RankedMandi {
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
  enamEnabled: boolean;
  hasColdStorage: boolean;
  freshnessLabel: string;
  explanation: string;
  breakdown: {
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
    profitMarginPct: number;
  };
}

interface OptimizerPreviewResponse {
  commodity: string;
  originDistrict: string;
  quantityQuintals: number;
  bestOption: RankedMandi | null;
  rankedMandis: RankedMandi[];
}

const DISTRICTS = ['Mysuru', 'Mandya', 'Nanjangud', 'Hassan', 'Chamarajanagar'];
const CROPS = ['Tomato', 'Onion', 'Ragi', 'Banana', 'Paddy', 'Turmeric'];

const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  Mysuru: { lat: 12.2958, lng: 76.6394 },
  Mandya: { lat: 12.5218, lng: 76.8951 },
  Nanjangud: { lat: 12.1173, lng: 76.6836 },
  Hassan: { lat: 13.0033, lng: 76.1004 },
  Chamarajanagar: { lat: 11.9261, lng: 76.9437 },
};

export default function LandingSmartMandiSection() {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [originDistrict, setOriginDistrict] = useState('Mysuru');
  const [commodity, setCommodity] = useState('Tomato');
  const [quantity, setQuantity] = useState(15);
  const [transportRate, setTransportRate] = useState(2.8);
  const [data, setData] = useState<OptimizerPreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMandiId, setSelectedMandiId] = useState<number | null>(null);
  const [infoMandiId, setInfoMandiId] = useState<number | null>(null);
  const [mapEnabled, setMapEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .post<OptimizerPreviewResponse>('/intelligence/optimize-mandi', {
          commodity,
          originDistrict,
          quantity,
          quantityUnit: 'quintal',
          transportRatePerKmPerQuintal: transportRate,
        })
        .then((res) => {
          if (!active) return;
          setData(res.data);
          setSelectedMandiId((prev) => {
            if (prev && res.data.rankedMandis.some((m) => m.mandiId === prev)) {
              return prev;
            }
            return res.data.bestOption?.mandiId ?? null;
          });
        })
        .catch(() => {
          // Preserve last valid response if transient network error occurs
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [commodity, originDistrict, quantity, transportRate]);

  const ranked = data?.rankedMandis || [];
  const activeMandi =
    ranked.find((m) => m.mandiId === selectedMandiId) || data?.bestOption || null;
  const infoMandi = ranked.find((m) => m.mandiId === infoMandiId) || null;
  const originCoord = DISTRICT_COORDS[originDistrict] || DISTRICT_COORDS.Mysuru;

  return (
    <section
      id="smart-mandi"
      className="relative py-24 lg:py-32 bg-[#0B2118] border-y border-[#8CE6B4]/12 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12"
        >
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D7B878]">
              Smart Mandi Optimization · Net-Return Engine
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F4F8F5] leading-[1.08]">
              Don’t Just Find a Market. Find Your Best Opportunity.
            </h2>
            <p className="text-base text-[#B6C8BD] leading-relaxed">
              A higher quoted auction rate can disappear in diesel, loading, and commission fees.
              Adjust your harvest load and transport rate to rank Karnataka APMCs strictly by
              estimated net return.
            </p>
          </div>
          <Link
            to="/optimizer"
            className="inline-flex items-center gap-2 text-sm font-display font-semibold text-[#42D392] hover:text-[#8CE6B4] transition-colors shrink-0"
          >
            <span>Open Full Profit & Wait-vs-Sell Scenarios</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>

        {/* Interactive Parameter Strip */}
        <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 sm:p-6 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <label
              htmlFor="landing-origin"
              className="block text-[11px] font-mono uppercase tracking-wider text-[#8CE6B4] mb-2"
            >
              Origin District
            </label>
            <select
              id="landing-origin"
              value={originDistrict}
              onChange={(e) => setOriginDistrict(e.target.value)}
              className="w-full rounded-xl bg-[#071A13] border border-[#8CE6B4]/20 px-3.5 py-2.5 text-sm text-[#F4F8F5] focus:outline-none focus:border-[#42D392]"
            >
              {DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}, Karnataka
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="landing-crop"
              className="block text-[11px] font-mono uppercase tracking-wider text-[#8CE6B4] mb-2"
            >
              Harvest Commodity
            </label>
            <select
              id="landing-crop"
              value={commodity}
              onChange={(e) => setCommodity(e.target.value)}
              className="w-full rounded-xl bg-[#071A13] border border-[#8CE6B4]/20 px-3.5 py-2.5 text-sm text-[#F4F8F5] focus:outline-none focus:border-[#42D392]"
            >
              {CROPS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#8CE6B4] mb-2">
              <label htmlFor="landing-qty">Harvest Load</label>
              <span className="text-[#F4F8F5] tabular-nums">{quantity} quintals</span>
            </div>
            <input
              id="landing-qty"
              type="range"
              min={5}
              max={60}
              step={5}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full accent-[#42D392] cursor-pointer mt-2"
            />
            <div className="flex justify-between text-[11px] text-[#B6C8BD]/60 mt-1 tabular-nums">
              <span>5 qtl</span>
              <span>30 qtl</span>
              <span>60 qtl</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#8CE6B4] mb-2">
              <label htmlFor="landing-freight" className="inline-flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3" />
                Freight Rate
              </label>
              <span className="text-[#F4F8F5] tabular-nums">₹{transportRate.toFixed(1)}/km/qtl</span>
            </div>
            <input
              id="landing-freight"
              type="range"
              min={1.5}
              max={6}
              step={0.1}
              value={transportRate}
              onChange={(e) => setTransportRate(Number(e.target.value))}
              className="w-full accent-[#D7B878] cursor-pointer mt-2"
            />
            <div className="flex justify-between text-[11px] text-[#B6C8BD]/60 mt-1 tabular-nums">
              <span>₹1.5</span>
              <span>₹3.5</span>
              <span>₹6.0</span>
            </div>
          </div>
        </div>

        {/* Main 12-Column Split: Ranked Mandi Cards + Live Google Maps Corridor Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Ranked Mandis & Transparent Breakdown */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/8">
                <p className="text-xs font-mono uppercase tracking-wider text-[#8CE6B4]">
                  Ranked Selling Destinations
                </p>
                <span className="text-xs text-[#B6C8BD] tabular-nums">
                  {loading ? 'Recalculating…' : `${ranked.length} Mandis`}
                </span>
              </div>

              <div className="divide-y divide-white/8 mt-1">
                {ranked.slice(0, 4).map((mandi) => {
                  const isSelected = activeMandi?.mandiId === mandi.mandiId;
                  const isTop = mandi.rank === 1;
                  return (
                    <motion.button
                      key={mandi.mandiId}
                      layout
                      type="button"
                      onClick={() => {
                        setSelectedMandiId(mandi.mandiId);
                        setInfoMandiId(mandi.mandiId);
                      }}
                      className={`w-full text-left py-4 px-3 -mx-1 rounded-xl transition-all flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#071A13] ring-1 ring-[#42D392]/45'
                          : 'hover:bg-[#071A13]/55'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-mono font-semibold tabular-nums ${
                              isTop ? 'text-[#42D392]' : 'text-[#B6C8BD]'
                            }`}
                          >
                            #{mandi.rank}
                          </span>
                          <p className="font-display text-sm sm:text-base font-semibold text-[#F4F8F5] truncate">
                            {mandi.mandiName}
                          </p>
                        </div>
                        <p className="text-xs text-[#B6C8BD] mt-1 tabular-nums">
                          {mandi.district} · {mandi.distanceKm} km · Freight ₹
                          {Math.round(mandi.breakdown.transportCost).toLocaleString('en-IN')}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`font-display text-base font-bold tabular-nums ${
                            isTop ? 'text-[#42D392]' : 'text-[#F4F8F5]'
                          }`}
                        >
                          ₹{Math.round(mandi.breakdown.netReturn).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] text-[#B6C8BD]/80 tabular-nums">
                          ₹{Math.round(mandi.modalPricePerQuintal).toLocaleString('en-IN')}/qtl
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Active Mandi Cost Math */}
              <AnimatePresence mode="wait">
                {activeMandi && (
                  <motion.div
                    key={`${activeMandi.mandiId}-${quantity}-${transportRate}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="mt-auto pt-4 border-t border-[#8CE6B4]/16 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono uppercase tracking-wider text-[#D7B878]">
                        Transparent Cost Breakdown
                      </span>
                      <span className="text-[#8CE6B4] tabular-nums">
                        {activeMandi.estimatedDriveMinutes} min haul
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 text-xs">
                      <div className="rounded-xl bg-[#071A13] p-3 border border-white/6">
                        <p className="text-[#B6C8BD]/75">Gross Value</p>
                        <p className="font-display font-semibold text-[#F4F8F5] tabular-nums mt-1">
                          ₹{Math.round(activeMandi.breakdown.grossRevenue).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#071A13] p-3 border border-white/6">
                        <p className="text-[#B6C8BD]/75">Transport</p>
                        <p className="font-display font-semibold text-[#D7B878] tabular-nums mt-1">
                          -₹{Math.round(activeMandi.breakdown.transportCost).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#071A13] p-3 border border-white/6">
                        <p className="text-[#B6C8BD]/75">Fees & Pack</p>
                        <p className="font-display font-semibold text-[#B6C8BD] tabular-nums mt-1">
                          -₹
                          {Math.round(
                            activeMandi.breakdown.totalExpenses - activeMandi.breakdown.transportCost
                          ).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#B6C8BD] leading-relaxed">
                      {activeMandi.explanation}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right: Live Google Maps Corridor Preview */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="rounded-2xl overflow-hidden bg-[#102B20] border border-[#8CE6B4]/16 flex-1 flex flex-col min-h-[420px]">
              <div className="px-5 py-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#42D392]" />
                  <span className="font-display text-sm font-semibold text-[#F4F8F5]">
                    Karnataka APMC Corridor Map
                  </span>
                  <span className="text-xs text-[#B6C8BD]">· {originDistrict} Origin</span>
                </div>
                <Link
                  to="/digital-twin"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8CE6B4] hover:text-[#42D392] transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Full Route & 3D Twin</span>
                </Link>
              </div>

              <div className="relative flex-1 min-h-[340px] bg-[#071A13]">
                {mapsApiKey && mapEnabled ? (
                  <APIProvider apiKey={mapsApiKey}>
                    <GoogleMap
                      defaultCenter={originCoord}
                      center={
                        activeMandi && activeMandi.latitude && activeMandi.longitude
                          ? { lat: activeMandi.latitude, lng: activeMandi.longitude }
                          : originCoord
                      }
                      defaultZoom={8}
                      mapId="DEMO_MAP_ID"
                      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                      gestureHandling="cooperative"
                      disableDefaultUI={false}
                      className="w-full h-full min-h-[340px]"
                    >
                      {/* Origin District Marker */}
                      <AdvancedMarker position={originCoord} title={`${originDistrict} Farm Origin`}>
                        <Pin background="#D7B878" borderColor="#071A13" glyphColor="#071A13" />
                      </AdvancedMarker>

                      {/* Ranked APMC Mandis */}
                      {ranked.slice(0, 6).map((m) =>
                        m.latitude && m.longitude ? (
                          <AdvancedMarker
                            key={m.mandiId}
                            position={{ lat: m.latitude, lng: m.longitude }}
                            title={`${m.mandiName} — Net ₹${Math.round(m.breakdown.netReturn).toLocaleString('en-IN')}`}
                            onClick={() => {
                              setSelectedMandiId(m.mandiId);
                              setInfoMandiId(m.mandiId);
                            }}
                          >
                            <Pin
                              background={
                                m.rank === 1
                                  ? '#42D392'
                                  : m.mandiId === selectedMandiId
                                  ? '#8CE6B4'
                                  : '#102B20'
                              }
                              borderColor="#F4F8F5"
                              glyphColor={m.rank === 1 ? '#071A13' : '#F4F8F5'}
                              glyph={String(m.rank)}
                            />
                          </AdvancedMarker>
                        ) : null
                      )}

                      {infoMandi && infoMandi.latitude && infoMandi.longitude && (
                        <InfoWindow
                          position={{ lat: infoMandi.latitude, lng: infoMandi.longitude }}
                          onCloseClick={() => setInfoMandiId(null)}
                        >
                          <div className="text-[#071A13] p-1 min-w-[180px] space-y-1">
                            <p className="font-display font-bold text-sm">
                              #{infoMandi.rank} {infoMandi.mandiName}
                            </p>
                            <p className="text-xs text-[#17251D]/80">
                              {infoMandi.district} · {infoMandi.distanceKm} km
                            </p>
                            <p className="text-sm font-bold text-[#075B42] tabular-nums">
                              Est. Net: ₹{Math.round(infoMandi.breakdown.netReturn).toLocaleString('en-IN')}
                            </p>
                            <p className="text-[11px] text-[#17251D]/70 tabular-nums">
                              Modal ₹{Math.round(infoMandi.modalPricePerQuintal)}/qtl
                            </p>
                          </div>
                        </InfoWindow>
                      )}
                    </GoogleMap>
                  </APIProvider>
                ) : (
                  <div className="h-full min-h-[340px] p-6 flex flex-col justify-between bg-gradient-to-br from-[#071A13] via-[#0B2118] to-[#102B20]">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 max-w-md">
                        <p className="text-xs font-mono uppercase tracking-wider text-[#D7B878]">
                          Lightweight Corridor Overview · Zero Idle Map Load
                        </p>
                        <p className="text-sm text-[#B6C8BD]">
                          Inspect ranked APMC road corridors from {originDistrict} instantly, or load
                          the interactive Google Maps view on demand.
                        </p>
                      </div>
                      {mapsApiKey ? (
                        <button
                          type="button"
                          onClick={() => setMapEnabled(true)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#42D392] text-[#071A13] text-xs font-display font-bold hover:bg-[#8CE6B4] transition-colors shrink-0"
                        >
                          <Compass className="w-4 h-4" />
                          <span>Load Interactive Google Map</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-[#B6C8BD]/70">
                          Maps key not set · Corridor view active
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-5">
                      {ranked.slice(0, 6).map((m) => {
                        const isSelected = activeMandi?.mandiId === m.mandiId;
                        return (
                          <button
                            key={m.mandiId}
                            type="button"
                            onClick={() => setSelectedMandiId(m.mandiId)}
                            className={`text-left rounded-xl p-3.5 border transition-colors flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-[#102B20] border-[#42D392]/60'
                                : 'bg-[#071A13]/85 border-[#8CE6B4]/16 hover:border-[#42D392]/40'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F4F8F5] truncate">
                                #{m.rank} {m.mandiName}
                              </p>
                              <p className="text-[11px] text-[#B6C8BD] inline-flex items-center gap-1 mt-0.5 tabular-nums">
                                <MapPin className="w-3 h-3 text-[#42D392]" />
                                {m.distanceKm} km · {m.estimatedDriveMinutes} min
                              </p>
                            </div>
                            <span className="text-xs font-display font-bold text-[#42D392] tabular-nums">
                              ₹{Math.round(m.breakdown.netReturn).toLocaleString('en-IN')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Map Legend Strip */}
              <div className="px-5 py-3 bg-[#071A13]/90 border-t border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs text-[#B6C8BD]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D7B878]" />
                    Origin ({originDistrict})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#42D392]" />
                    #1 Highest Net Return
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#8CE6B4]" />
                    Click pins to inspect costs
                  </span>
                </div>
                <span className="text-[11px] text-[#B6C8BD]/70">
                  Estimates use regional APMC modal rates & road distance
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
