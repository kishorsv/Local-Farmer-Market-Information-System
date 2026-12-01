import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Compass,
  Crosshair,
  Layers,
  MapPin,
  Navigation,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { api } from '../services/api';

// Lazy-load Three.js Digital Twin so WebGL/Three vendor bundle only downloads when 3D tab is selected.
const ThreeAgriTwin = lazy(() => import('../components/ThreeAgriTwin'));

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

interface NearbyFacility {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

interface RouteOverlayProps {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number } | null;
  onRouteInfo: (info: { distanceText: string; durationText: string; cached?: boolean } | null) => void;
}

interface CachedRouteEntry {
  distanceText: string;
  durationText: string;
  path: Array<{ lat: number; lng: number }>;
}

// Session-only in-memory route cache prevents duplicate billable Routes API calls when toggling mandis.
const SESSION_ROUTE_CACHE = new Map<string, CachedRouteEntry>();
const SESSION_NEARBY_CACHE = new Map<string, NearbyFacility[]>();

/**
 * Computes and draws a real road route polyline using the modern Google Maps Routes API
 * (`routesLib.Route.computeRoutes`), cached per origin/destination pair in-session.
 */
function ModernRouteOverlay({ origin, destination, onRouteInfo }: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !routesLib || !destination) {
      onRouteInfo(null);
      return;
    }

    const cacheKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${destination.lat.toFixed(
      4
    )},${destination.lng.toFixed(4)}`;

    interface MapPolylineHandle {
      setMap: (m: unknown) => void;
    }

    let cancelled = false;
    let polylines: MapPolylineHandle[] = [];

    const cached = SESSION_ROUTE_CACHE.get(cacheKey);
    if (cached) {
      if (mapsLib && cached.path.length > 1) {
        const PolylineCtor = (mapsLib as unknown as {
          Polyline?: new (opts: Record<string, unknown>) => MapPolylineHandle;
        }).Polyline;
        if (PolylineCtor) {
          const pl = new PolylineCtor({
            path: cached.path,
            strokeColor: '#42D392',
            strokeOpacity: 0.9,
            strokeWeight: 5,
            map,
          });
          polylines = [pl];
        }
      }
      onRouteInfo({
        distanceText: cached.distanceText,
        durationText: cached.durationText,
        cached: true,
      });
      return () => {
        polylines.forEach((pl) => pl.setMap(null));
      };
    }

    async function computeModernRoute() {
      try {
        const RouteClass = (routesLib as unknown as {
          Route?: {
            computeRoutes: (req: Record<string, unknown>) => Promise<{
              routes?: Array<{
                distanceMeters?: number;
                durationMillis?: number;
                path?: Array<{ lat: () => number; lng: () => number } | { lat: number; lng: number }>;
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
              strokeColor: '#42D392',
              strokeOpacity: 0.9,
              strokeWeight: 5,
            },
          });
          polylines.forEach((pl) => pl.setMap(map));
        }

        const km = best.distanceMeters ? `${(best.distanceMeters / 1000).toFixed(1)} km` : '';
        const mins = best.durationMillis ? `${Math.round(best.durationMillis / 60000)} mins` : '';
        const distanceText = best.localizedValues?.distance?.text || km;
        const durationText = best.localizedValues?.duration?.text || mins;

        const extractedPath: Array<{ lat: number; lng: number }> = (best.path || [])
          .map((pt) => {
            if (typeof (pt as { lat: unknown }).lat === 'function') {
              const fnPt = pt as { lat: () => number; lng: () => number };
              return { lat: fnPt.lat(), lng: fnPt.lng() };
            }
            const rawPt = pt as { lat: number; lng: number };
            return { lat: rawPt.lat, lng: rawPt.lng };
          })
          .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));

        SESSION_ROUTE_CACHE.set(cacheKey, {
          distanceText,
          durationText,
          path: extractedPath,
        });

        onRouteInfo({
          distanceText,
          durationText,
          cached: false,
        });
      } catch {
        // Fallback silently to road-factor Haversine estimate shown in side panel
        if (!cancelled) onRouteInfo(null);
      }
    }

    void computeModernRoute();

    return () => {
      cancelled = true;
      polylines.forEach((pl) => pl.setMap(null));
    };
  }, [map, routesLib, mapsLib, origin, destination, onRouteInfo]);

  return null;
}

/**
 * On-demand Nearby Agricultural Support / Logistics Discovery using modern Places API (New)
 * (`placesLib.Place.searchNearby`). Never runs automatically — only fires when explicitly requested.
 */
function OnDemandPlacesFinder({
  origin,
  searchToken,
  onResults,
  onStatus,
}: {
  origin: { lat: number; lng: number };
  searchToken: number;
  onResults: (places: NearbyFacility[]) => void;
  onStatus: (msg: string) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const lastHandledTokenRef = useRef(0);

  useEffect(() => {
    if (searchToken === 0 || searchToken === lastHandledTokenRef.current || !placesLib) return;
    lastHandledTokenRef.current = searchToken;

    const cacheKey = `${origin.lat.toFixed(2)},${origin.lng.toFixed(2)}`;
    const cached = SESSION_NEARBY_CACHE.get(cacheKey);
    if (cached) {
      onResults(cached);
      onStatus(`Showing ${cached.length} cached nearby support centers (0 extra API calls).`);
      return;
    }

    let cancelled = false;
    async function runNearbySearch() {
      onStatus('Searching nearby agricultural & rural support centers...');
      try {
        const PlaceClass = (placesLib as unknown as {
          Place?: {
            searchNearby: (req: Record<string, unknown>) => Promise<{
              places?: Array<{
                id?: string;
                displayName?: string;
                formattedAddress?: string;
                location?: { lat: () => number; lng: () => number } | { lat: number; lng: number };
              }>;
            }>;
          };
        }).Place;

        if (!PlaceClass?.searchNearby) {
          onStatus('Places API (New) library unavailable for this key.');
          return;
        }

        const { places } = await PlaceClass.searchNearby({
          fields: ['displayName', 'location', 'formattedAddress'],
          locationRestriction: {
            center: origin,
            radius: 15000,
          },
          includedPrimaryTypes: ['farm', 'storage', 'warehouse_store', 'market'],
          maxResultCount: 5,
        });

        if (cancelled) return;
        const normalized: NearbyFacility[] = (places || [])
          .map((p, idx) => {
            const loc = p.location;
            const lat =
              loc && typeof (loc as { lat: unknown }).lat === 'function'
                ? (loc as { lat: () => number }).lat()
                : Number((loc as { lat?: number } | undefined)?.lat);
            const lng =
              loc && typeof (loc as { lng: unknown }).lng === 'function'
                ? (loc as { lng: () => number }).lng()
                : Number((loc as { lng?: number } | undefined)?.lng);
            return {
              id: p.id || `nearby_${idx}`,
              name: p.displayName || 'Agri Support Center',
              address: p.formattedAddress || 'Karnataka Corridor',
              lat,
              lng,
            };
          })
          .filter((f) => Number.isFinite(f.lat) && Number.isFinite(f.lng));

        SESSION_NEARBY_CACHE.set(cacheKey, normalized);
        onResults(normalized);
        onStatus(
          normalized.length > 0
            ? `Found ${normalized.length} nearby agri-support / storage locations within 15 km.`
            : 'No additional Places entries returned within 15 km; APMC mandi markers remain active.'
        );
      } catch {
        if (!cancelled) {
          onStatus('Nearby Places lookup unavailable or quota-limited; APMC directory remains active.');
        }
      }
    }

    void runNearbySearch();
    return () => {
      cancelled = true;
    };
  }, [searchToken, placesLib, origin, onResults, onStatus]);

  return null;
}

const DISTRICT_ORIGINS: Record<string, { lat: number; lng: number }> = {
  Mysuru: { lat: 12.2958, lng: 76.6394 },
  Mandya: { lat: 12.5218, lng: 76.8951 },
  Nanjangud: { lat: 12.1173, lng: 76.6836 },
  Hassan: { lat: 13.0033, lng: 76.1004 },
  Chamarajanagar: { lat: 11.9261, lng: 76.9437 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
};

export default function DigitalTwinPage() {
  const [viewMode, setViewMode] = useState<'maps' | '3d'>('maps');
  const [commodity, setCommodity] = useState('Tomato');
  const [originDistrict, setOriginDistrict] = useState('Mysuru');
  const [farmerOrigin, setFarmerOrigin] = useState<{ lat: number; lng: number }>(
    DISTRICT_ORIGINS.Mysuru
  );
  const [originSourceLabel, setOriginSourceLabel] = useState('Mysuru District Center');
  const [geoStatus, setGeoStatus] = useState('');
  const [mandis, setMandis] = useState<MandiPoint[]>([]);
  const [selectedMandi, setSelectedMandi] = useState<MandiPoint | null>(null);
  const [routeInfo, setRouteInfo] = useState<{
    distanceText: string;
    durationText: string;
    cached?: boolean;
  } | null>(null);
  const [weatherSummary, setWeatherSummary] = useState({ tempC: 27.4, humidityPct: 64 });

  // On-demand Places (New) discovery state
  const [nearbySearchToken, setNearbySearchToken] = useState(0);
  const [nearbyFacilities, setNearbyFacilities] = useState<NearbyFacility[]>([]);
  const [nearbyStatus, setNearbyStatus] = useState('');
  const [selectedFacility, setSelectedFacility] = useState<NearbyFacility | null>(null);

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const handleDistrictChange = (nextDistrict: string) => {
    setOriginDistrict(nextDistrict);
    const coord = DISTRICT_ORIGINS[nextDistrict] || DISTRICT_ORIGINS.Mysuru;
    setFarmerOrigin(coord);
    setOriginSourceLabel(`${nextDistrict} District Center`);
    setGeoStatus('');
    setNearbyFacilities([]);
    setNearbyStatus('');
  };

  // Explicit, revocable farmer browser geolocation
  const handleUseMyLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoStatus('Browser geolocation is unavailable on this device. Select your district or click the map.');
      return;
    }
    setGeoStatus('Requesting location permission from your browser...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setFarmerOrigin({ lat, lng });
        setOriginSourceLabel(`GPS Location (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
        setGeoStatus('Using your live browser coordinates. You can reset to a district anytime.');
      },
      (err) => {
        setGeoStatus(
          err.code === 1
            ? 'Location permission declined. Continuing with selected district origin (you can also click anywhere on the map).'
            : 'Could not determine GPS fix. Continuing with selected district origin.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120_000 }
    );
  };

  const handleResetOrigin = () => {
    const coord = DISTRICT_ORIGINS[originDistrict] || DISTRICT_ORIGINS.Mysuru;
    setFarmerOrigin(coord);
    setOriginSourceLabel(`${originDistrict} District Center`);
    setGeoStatus('Reset origin back to district center.');
  };

  const stableRouteCallback = useCallback(
    (info: { distanceText: string; durationText: string; cached?: boolean } | null) => {
      setRouteInfo(info);
    },
    []
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      api.post<{ rankedMandis: MandiPoint[] }>('/intelligence/optimize-mandi', {
        commodity,
        originDistrict,
        originLat: farmerOrigin.lat,
        originLng: farmerOrigin.lng,
        quantity: 15,
        quantityUnit: 'quintal',
        transportRatePerKmPerQuintal: 2.8,
      }),
      api.get<{ current: { temperatureC: number; humidityPct: number } }>('/intelligence/weather', {
        params: { district: originDistrict, commodity },
      }),
    ])
      .then(([optRes, wRes]) => {
        if (!active) return;
        const list = optRes.data.rankedMandis || [];
        setMandis(list);
        setSelectedMandi((prev) => {
          if (prev) {
            const match = list.find((m) => m.mandiId === prev.mandiId);
            if (match) return match;
          }
          return list[0] || null;
        });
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
  }, [commodity, originDistrict, farmerOrigin.lat, farmerOrigin.lng]);

  return (
    <div className="min-h-screen flex flex-col bg-[#071A13] text-white">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#8CE6B4]/16">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8CE6B4]">
              PILLAR D · SPATIAL DECISION-SUPPORT & 3D DIGITAL TWIN
            </p>
            <h1 className="font-display text-3xl font-bold text-white tracking-tight mt-1">
              Mysuru & Karnataka Market Map + 3D Agricultural Twin
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Origin district"
              value={originDistrict}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className="rounded-lg bg-[#102B20] border border-emerald-500/30 px-3 py-2 text-sm text-white"
            >
              {Object.keys(DISTRICT_ORIGINS).map((d) => (
                <option key={d} value={d}>
                  Origin: {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Commodity overlay"
              value={commodity}
              onChange={(e) => setCommodity(e.target.value)}
              className="rounded-lg bg-[#102B20] border border-emerald-500/30 px-3 py-2 text-sm text-white"
            >
              {['Tomato', 'Onion', 'Potato', 'Ragi', 'Paddy', 'Banana', 'Turmeric', 'Coconut'].map(
                (c) => (
                  <option key={c} value={c}>
                    Overlay: {c}
                  </option>
                )
              )}
            </select>

            <button
              type="button"
              onClick={() => setViewMode('maps')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                viewMode === 'maps'
                  ? 'bg-[#42D392] text-[#071A13]'
                  : 'bg-[#102B20] text-emerald-100/80 border border-emerald-500/25'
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
                  ? 'bg-[#42D392] text-[#071A13]'
                  : 'bg-[#102B20] text-emerald-100/80 border border-emerald-500/25'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>3D Mysuru Basin Twin</span>
            </button>
          </div>
        </div>

        {/* Location Controls + Cost-Controlled Places Bar */}
        <div className="rounded-xl bg-[#102B20] border border-[#8CE6B4]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[#8CE6B4]">Origin: {originSourceLabel}</span>
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#071A13] border border-[#42D392]/40 text-[#42D392] font-semibold hover:bg-[#42D392] hover:text-[#071A13] transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Use My Location</span>
            </button>
            <button
              type="button"
              onClick={handleResetOrigin}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#071A13] border border-white/10 text-[#B6C8BD] hover:text-white transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          {viewMode === 'maps' && mapsApiKey && (
            <button
              type="button"
              onClick={() => setNearbySearchToken((t) => t + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#071A13] border border-[#D7B878]/45 text-[#D7B878] font-semibold hover:bg-[#D7B878]/15 transition-colors"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Find Nearby Agri Support (On-Demand)</span>
            </button>
          )}
        </div>

        {(geoStatus || nearbyStatus) && (
          <div className="rounded-xl bg-[#0B2118] border border-[#8CE6B4]/20 px-4 py-2.5 text-xs text-[#B6C8BD] space-y-1">
            {geoStatus && <p>{geoStatus}</p>}
            {nearbyStatus && <p className="text-[#D7B878]">{nearbyStatus}</p>}
          </div>
        )}

        {/* Honesty / Transparency Label */}
        <div className="rounded-xl bg-[#102B20] border border-cyan-400/25 px-4 py-3 text-xs text-emerald-100/80 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#8CE6B4] shrink-0 mt-0.5" />
          <p>
            <strong className="text-white">Market & Geographic Decision-Support Visualization:</strong>{' '}
            Displays verified APMC mandi coordinates, session-cached Google Maps Routes driving
            corridors, and net-return overlays. Click anywhere on the map to set a custom farm
            pickup origin. This interface does not fabricate live satellite NDVI or ground IoT soil
            readings.
          </p>
        </div>

        {viewMode === 'maps' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Map Canvas */}
            <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-emerald-500/25 bg-[#102B20]">
              <div className="w-full h-[540px] relative">
                {mapsApiKey ? (
                  <APIProvider apiKey={mapsApiKey}>
                    <GoogleMap
                      defaultCenter={farmerOrigin}
                      defaultZoom={8.5}
                      mapId="DEMO_MAP_ID"
                      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                      gestureHandling="greedy"
                      className="w-full h-full"
                      onClick={(ev) => {
                        const latLng = ev.detail?.latLng;
                        if (latLng && Number.isFinite(latLng.lat) && Number.isFinite(latLng.lng)) {
                          setFarmerOrigin({
                            lat: Number(latLng.lat.toFixed(5)),
                            lng: Number(latLng.lng.toFixed(5)),
                          });
                          setOriginSourceLabel(
                            `Custom Farm Pin (${latLng.lat.toFixed(3)}, ${latLng.lng.toFixed(3)})`
                          );
                          setGeoStatus('Recomputed net-return mandi rankings from your custom map pin.');
                        }
                      }}
                    >
                      {/* Farmer Origin Pin */}
                      <AdvancedMarker position={farmerOrigin} title={originSourceLabel}>
                        <Pin background="#D7B878" borderColor="#071A13" glyphColor="#071A13" />
                      </AdvancedMarker>

                      {/* Karnataka APMC Markers */}
                      {mandis.map((m, idx) => (
                        <AdvancedMarker
                          key={m.mandiId}
                          position={{ lat: m.latitude, lng: m.longitude }}
                          title={m.mandiName}
                          onClick={() => {
                            setSelectedFacility(null);
                            setSelectedMandi(m);
                          }}
                        >
                          <Pin
                            background={idx === 0 ? '#42D392' : '#0F766E'}
                            borderColor="#FFFFFF"
                            glyphColor={idx === 0 ? '#071A13' : '#FFFFFF'}
                            glyph={String(idx + 1)}
                          />
                        </AdvancedMarker>
                      ))}

                      {/* On-Demand Nearby Agricultural Support Markers */}
                      {nearbyFacilities.map((fac) => (
                        <AdvancedMarker
                          key={fac.id}
                          position={{ lat: fac.lat, lng: fac.lng }}
                          title={fac.name}
                          onClick={() => {
                            setSelectedMandi(null);
                            setSelectedFacility(fac);
                          }}
                        >
                          <Pin background="#38BDF8" borderColor="#071A13" glyphColor="#071A13" />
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
                              {commodity}: ₹
                              {Math.round(selectedMandi.modalPricePerQuintal).toLocaleString('en-IN')}
                              /qtl
                            </p>
                            <p className="text-xs">
                              Est. Net Return (15 qtl):{' '}
                              <strong>
                                ₹{Math.round(selectedMandi.breakdown.netReturn).toLocaleString('en-IN')}
                              </strong>
                            </p>
                            <p className="text-[11px] text-[#66756B]">
                              {routeInfo
                                ? `Route: ${routeInfo.distanceText} (${routeInfo.durationText})${
                                    routeInfo.cached ? ' · Cached' : ''
                                  }`
                                : `Est. Road Haul: ${selectedMandi.distanceKm} km (~${selectedMandi.estimatedDriveMinutes} min)`}
                            </p>
                          </div>
                        </InfoWindow>
                      )}

                      {selectedFacility && (
                        <InfoWindow
                          position={{ lat: selectedFacility.lat, lng: selectedFacility.lng }}
                          onCloseClick={() => setSelectedFacility(null)}
                        >
                          <div className="text-[#17251D] p-1 max-w-xs space-y-1">
                            <p className="font-bold text-sm">{selectedFacility.name}</p>
                            <p className="text-xs text-[#66756B]">{selectedFacility.address}</p>
                            <p className="text-[11px] text-[#075B42] font-semibold">
                              Nearby Agri Support (Places API)
                            </p>
                          </div>
                        </InfoWindow>
                      )}

                      <ModernRouteOverlay
                        origin={farmerOrigin}
                        destination={
                          selectedMandi
                            ? { lat: selectedMandi.latitude, lng: selectedMandi.longitude }
                            : null
                        }
                        onRouteInfo={stableRouteCallback}
                      />

                      <OnDemandPlacesFinder
                        origin={farmerOrigin}
                        searchToken={nearbySearchToken}
                        onResults={setNearbyFacilities}
                        onStatus={setNearbyStatus}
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
                      Configure `VITE_GOOGLE_MAPS_API_KEY` to render the interactive Google Maps
                      Platform layer. You can still inspect the 3D Mysuru Basin Twin tab or compare
                      ranked mandis from the directory alongside.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Side Mandi Directory & Corridor Details */}
            <div className="lg:col-span-4 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white inline-flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-[#8CE6B4]" />
                  <span>Karnataka APMC Corridors</span>
                </h2>
                <span className="text-xs font-mono text-emerald-300">15 qtl {commodity}</span>
              </div>

              {selectedMandi && routeInfo && (
                <div className="rounded-xl bg-[#071A13] border border-emerald-400/35 p-3.5 text-xs space-y-1">
                  <p className="font-mono uppercase text-[#8CE6B4] text-[10px]">
                    Google Maps Routes API {routeInfo.cached ? '· Session Cache Hit' : '· Live Route'}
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
                    onClick={() => {
                      setSelectedFacility(null);
                      setSelectedMandi(m);
                    }}
                    className={`w-full text-left rounded-xl p-3 border transition-colors ${
                      selectedMandi?.mandiId === m.mandiId
                        ? 'bg-[#42D392]/15 border-emerald-400/60'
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
          <Suspense
            fallback={
              <div className="h-[520px] rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 flex items-center justify-center text-sm text-[#8CE6B4] animate-pulse">
                Loading 3D Mysuru Basin Agricultural Twin...
              </div>
            }
          >
            <ThreeAgriTwin
              selectedCommodity={commodity}
              latestModalPrice={mandis[0]?.modalPricePerQuintal || 2550}
              temperatureC={weatherSummary.tempC}
              humidityPct={weatherSummary.humidityPct}
            />
          </Suspense>
        )}
      </main>

      <Footer />
    </div>
  );
}
