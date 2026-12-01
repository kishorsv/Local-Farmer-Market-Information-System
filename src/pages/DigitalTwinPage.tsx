import { useEffect, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, Layers, MapPin, Navigation, ShieldCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ThreeAgriTwin from '../components/ThreeAgriTwin';
import { api } from '../services/api';

interface MandiPoint {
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
  breakdown: {
    netReturn: number;
    transportCost: number;
  };
}

interface RouteOverlayProps {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number } | null;
  onRouteInfo: (info: { distanceText: string; durationText: string } | null) => void;
}

/**
 * Computes and draws a real road route polyline using the modern Google Maps Routes API
 * (`routesLib.Route.computeRoutes`), never legacy DirectionsService.
 */
function ModernRouteOverlay({ origin, destination, onRouteInfo }: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  useEffect(() => {
    if (!map || !routesLib || !destination) {
      onRouteInfo(null);
      return;
    }

    interface MapPolylineHandle {
      setMap: (m: unknown) => void;
    }

    let cancelled = false;
    let polylines: MapPolylineHandle[] = [];

    async function computeModernRoute() {
      try {
        const RouteClass = (routesLib as unknown as {
          Route?: {
            computeRoutes: (req: Record<string, unknown>) => Promise<{
              routes?: Array<{
                distanceMeters?: number;
                durationMillis?: number;
                localizedValues?: {
                  distance?: { text?: string };
                  duration?: { text?: string };
                };
                createPolylines?: (opts?: Record<string, unknown>) => MapPolylineHandle[];
              }>;
            }>;
          };
        }).Route;

        if (!RouteClass?.computeRoutes) return;

        const { routes } = await RouteClass.computeRoutes({
          origin,
          destination,
          travelMode: 'DRIVING',
          fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
        });

        if (cancelled || !routes || routes.length === 0) return;
        const best = routes[0];
        if (best.createPolylines) {
          polylines = best.createPolylines({
            polylineOptions: {
              strokeColor: '#10B981',
              strokeOpacity: 0.9,
              strokeWeight: 5,
            },
          });
          polylines.forEach((pl) => pl.setMap(map));
        }

        const km = best.distanceMeters ? `${(best.distanceMeters / 1000).toFixed(1)} km` : '';
        const mins = best.durationMillis ? `${Math.round(best.durationMillis / 60000)} mins` : '';
        onRouteInfo({
          distanceText: best.localizedValues?.distance?.text || km,
          durationText: best.localizedValues?.duration?.text || mins,
        });
      } catch {
        // Fallback silently to straight/road-factor Haversine estimate shown in panel
        if (!cancelled) onRouteInfo(null);
      }
    }

    void computeModernRoute();

    return () => {
      cancelled = true;
      polylines.forEach((pl) => pl.setMap(null));
    };
  }, [map, routesLib, origin, destination, onRouteInfo]);

  return null;
}

const MYSURU_ORIGIN = { lat: 12.2958, lng: 76.6394 };

export default function DigitalTwinPage() {
  const [viewMode, setViewMode] = useState<'maps' | '3d'>('maps');
  const [commodity, setCommodity] = useState('Tomato');
  const [mandis, setMandis] = useState<MandiPoint[]>([]);
  const [selectedMandi, setSelectedMandi] = useState<MandiPoint | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ distanceText: string; durationText: string } | null>(
    null
  );
  const [weatherSummary, setWeatherSummary] = useState({ tempC: 27.4, humidityPct: 64 });

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  useEffect(() => {
    let active = true;
    Promise.all([
      api.post<{ rankedMandis: MandiPoint[] }>('/intelligence/optimize-mandi', {
        commodity,
        originDistrict: 'Mysuru',
        quantity: 15,
        quantityUnit: 'quintal',
        transportRatePerKmPerQuintal: 2.8,
      }),
      api.get<{ current: { temperatureC: number; humidityPct: number } }>('/intelligence/weather', {
        params: { district: 'Mysuru', commodity },
      }),
    ])
      .then(([optRes, wRes]) => {
        if (!active) return;
        const list = optRes.data.rankedMandis || [];
        setMandis(list);
        if (list.length > 0) {
          setSelectedMandi(list[0]);
        }
        if (wRes.data?.current) {
          setWeatherSummary({
            tempC: wRes.data.current.temperatureC,
            humidityPct: wRes.data.current.humidityPct,
          });
        }
      })
      .catch(() => {
        // Keep previous state
      });
    return () => {
      active = false;
    };
  }, [commodity]);

  return (
    <div className="min-h-screen flex flex-col bg-[#071A13] text-white">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-emerald-500/20">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              PILLAR D · SPATIAL DECISION-SUPPORT & 3D DIGITAL TWIN
            </p>
            <h1 className="font-display text-3xl font-bold text-white tracking-tight mt-1">
              Mysuru & Karnataka Market Map + 3D Agricultural Twin
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Commodity overlay"
              value={commodity}
              onChange={(e) => setCommodity(e.target.value)}
              className="rounded-lg bg-[#0B241B] border border-emerald-500/30 px-3 py-2 text-sm text-white"
            >
              {['Tomato', 'Onion', 'Potato', 'Ragi', 'Paddy', 'Banana', 'Turmeric', 'Coconut'].map((c) => (
                <option key={c} value={c}>
                  Overlay: {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setViewMode('maps')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                viewMode === 'maps'
                  ? 'bg-emerald-500 text-[#071A13]'
                  : 'bg-[#0B241B] text-emerald-100/80 border border-emerald-500/25'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Google Maps Mandi Network</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                viewMode === '3d'
                  ? 'bg-emerald-500 text-[#071A13]'
                  : 'bg-[#0B241B] text-emerald-100/80 border border-emerald-500/25'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>3D Mysuru Basin Twin</span>
            </button>
          </div>
        </div>

        {/* Honesty / Transparency Label */}
        <div className="rounded-xl bg-[#0B241B] border border-cyan-400/25 px-4 py-3 text-xs text-emerald-100/80 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
          <p>
            <strong className="text-white">Market & Geographic Decision-Support Visualization:</strong>{' '}
            Displays verified APMC mandi coordinates, live Google Maps driving corridors, and net-return overlays.
            This interface does not simulate or fabricate live satellite NDVI or ground IoT soil sensor readings.
          </p>
        </div>

        {viewMode === 'maps' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Map Canvas */}
            <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-emerald-500/25 bg-[#0B241B]">
              <div className="w-full h-[540px] relative">
                {mapsApiKey ? (
                  <APIProvider apiKey={mapsApiKey}>
                    <GoogleMap
                      defaultCenter={{ lat: 12.48, lng: 76.85 }}
                      defaultZoom={8.5}
                      mapId="DEMO_MAP_ID"
                      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                      gestureHandling="greedy"
                      className="w-full h-full"
                    >
                      {/* Mysuru Origin Pin */}
                      <AdvancedMarker position={MYSURU_ORIGIN} title="Mysuru Farmer Origin">
                        <Pin background="#22D3EE" borderColor="#071A13" glyphColor="#071A13" />
                      </AdvancedMarker>

                      {/* Karnataka APMC Markers */}
                      {mandis.map((m, idx) => (
                        <AdvancedMarker
                          key={m.mandiId}
                          position={{ lat: m.latitude, lng: m.longitude }}
                          title={m.mandiName}
                          onClick={() => setSelectedMandi(m)}
                        >
                          <Pin
                            background={idx === 0 ? '#10B981' : '#0F766E'}
                            borderColor="#FFFFFF"
                            glyphColor="#FFFFFF"
                          />
                        </AdvancedMarker>
                      ))}

                      {selectedMandi && (
                        <InfoWindow
                          position={{ lat: selectedMandi.latitude, lng: selectedMandi.longitude }}
                          onCloseClick={() => setSelectedMandi(null)}
                        >
                          <div className="text-[#17251D] p-1 max-w-xs space-y-1">
                            <p className="font-bold text-sm">{selectedMandi.mandiName}</p>
                            <p className="text-xs text-[#66756B]">
                              {selectedMandi.district}, {selectedMandi.state}
                            </p>
                            <p className="text-xs font-semibold text-[#075B42]">
                              {commodity}: ₹{Math.round(selectedMandi.modalPricePerQuintal).toLocaleString('en-IN')}/qtl
                            </p>
                            <p className="text-xs">
                              Est. Net Return (15 qtl):{' '}
                              <strong>
                                ₹{Math.round(selectedMandi.breakdown.netReturn).toLocaleString('en-IN')}
                              </strong>
                            </p>
                            <p className="text-[11px] text-[#66756B]">
                              {routeInfo
                                ? `Route: ${routeInfo.distanceText} (${routeInfo.durationText})`
                                : `Est. Road Haul: ${selectedMandi.distanceKm} km (~${selectedMandi.estimatedDriveMinutes} min)`}
                            </p>
                          </div>
                        </InfoWindow>
                      )}

                      <ModernRouteOverlay
                        origin={MYSURU_ORIGIN}
                        destination={
                          selectedMandi
                            ? { lat: selectedMandi.latitude, lng: selectedMandi.longitude }
                            : null
                        }
                        onRouteInfo={setRouteInfo}
                      />
                    </GoogleMap>
                  </APIProvider>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
                    <MapPin className="w-8 h-8 text-emerald-400" />
                    <p className="font-display text-lg font-bold text-white">
                      Google Maps Key Pending in Environment
                    </p>
                    <p className="text-xs text-emerald-100/70 max-w-md">
                      Provision `VITE_GOOGLE_MAPS_API_KEY` to render the interactive Google Maps Platform layer.
                      You can inspect the 3D Mysuru Basin Twin tab or select mandis from the directory alongside.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Side Mandi Directory & Corridor Details */}
            <div className="lg:col-span-4 rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white inline-flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-cyan-300" />
                  <span>Karnataka APMC Corridors</span>
                </h2>
                <span className="text-xs font-mono text-emerald-300">15 qtl {commodity}</span>
              </div>

              {selectedMandi && routeInfo && (
                <div className="rounded-xl bg-[#071A13] border border-emerald-400/35 p-3.5 text-xs space-y-1">
                  <p className="font-mono uppercase text-cyan-300 text-[10px]">
                    Google Maps Routes API · Mysuru Origin
                  </p>
                  <p className="font-semibold text-white">{selectedMandi.mandiName}</p>
                  <p className="text-emerald-300 tabular-nums">
                    Driving Distance: {routeInfo.distanceText} · Est. Drive: {routeInfo.durationText}
                  </p>
                </div>
              )}

              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {mandis.map((m, idx) => (
                  <button
                    key={m.mandiId}
                    type="button"
                    onClick={() => setSelectedMandi(m)}
                    className={`w-full text-left rounded-xl p-3 border transition-colors ${
                      selectedMandi?.mandiId === m.mandiId
                        ? 'bg-emerald-500/15 border-emerald-400/60'
                        : 'bg-[#071A13] border-emerald-500/15 hover:border-emerald-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        #{idx + 1} {m.mandiName}
                      </span>
                      <span className="text-xs font-bold text-emerald-400 tabular-nums">
                        ₹{Math.round(m.breakdown.netReturn).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-100/65 mt-0.5 tabular-nums">
                      {m.district} · {m.distanceKm} km · ₹{Math.round(m.modalPricePerQuintal)}/qtl ·{' '}
                      {m.enamEnabled ? 'e-NAM' : 'APMC'}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <ThreeAgriTwin
            selectedCommodity={commodity}
            latestModalPrice={mandis[0]?.modalPricePerQuintal || 2550}
            temperatureC={weatherSummary.tempC}
            humidityPct={weatherSummary.humidityPct}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}
