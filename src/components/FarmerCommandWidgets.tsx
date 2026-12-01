import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CloudRain, Compass, Plus, TrendingUp } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';

interface KnowledgeGraphData {
  originDistrict: string;
  contextualRecommendations: Array<{
    crop: string;
    bestMandi: string;
    district: string;
    modalPriceQuintal: number;
    trend7dPct: number;
    rationale: string;
    dataLabel: string;
  }>;
}

interface WeatherBrief {
  district: string;
  current: {
    temperatureC: number;
    humidityPct: number;
    conditionLabel: string;
    rainfallMm: number;
  };
  cropRisks: Array<{ title: string; advisory: string; severity: string }>;
  trustMetadata: { isVerifiedLive: boolean };
}

interface NotificationItem {
  id: number;
  category: string;
  severity: string;
  title: string;
  body: string;
  commodity_name: string;
  is_read: number;
  created_at: string;
}

interface AlertRuleItem {
  id: number;
  commodity_name: string;
  district: string;
  target_price_per_quintal: number;
  direction: 'above' | 'below';
}

export default function FarmerCommandWidgets({ district }: { district: string }) {
  const { showToast } = useToast();
  const activeDistrict = district?.trim() || 'Mysuru';

  const [kg, setKg] = useState<KnowledgeGraphData | null>(null);
  const [weather, setWeather] = useState<WeatherBrief | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [rules, setRules] = useState<AlertRuleItem[]>([]);

  const [alertCommodity, setAlertCommodity] = useState('Tomato');
  const [alertPrice, setAlertPrice] = useState('2800');
  const [alertDir, setAlertDir] = useState<'above' | 'below'>('above');
  const [creatingRule, setCreatingRule] = useState(false);

  const loadWidgets = () => {
    Promise.all([
      api.get<KnowledgeGraphData>('/intelligence/knowledge-graph', {
        params: { district: activeDistrict },
      }),
      api.get<WeatherBrief>('/intelligence/weather', {
        params: { district: activeDistrict, commodity: 'Tomato' },
      }),
      api.get<{ notifications: NotificationItem[]; rules: AlertRuleItem[] }>('/notifications', {
        params: { district: activeDistrict },
      }),
    ])
      .then(([kgRes, wRes, nRes]) => {
        setKg(kgRes.data);
        setWeather(wRes.data);
        setNotifications(nRes.data.notifications || []);
        setRules(nRes.data.rules || []);
      })
      .catch(() => {
        // Non-blocking
      });
  };

  useEffect(() => {
    loadWidgets();
  }, [activeDistrict]);

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingRule(true);
    try {
      const res = await api.post<{ notifications: NotificationItem[] }>('/notifications/rules', {
        commodity_name: alertCommodity,
        district: activeDistrict,
        target_price_per_quintal: Number(alertPrice),
        direction: alertDir,
      });
      setNotifications(res.data.notifications || []);
      showToast('Price alert threshold activated.', 'success');
      loadWidgets();
    } catch (err) {
      showToast(extractApiError(err, 'Could not create alert rule.'), 'error');
    } finally {
      setCreatingRule(false);
    }
  };

  const markRead = async (id: number) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Command Center Top Row: Live Weather + Knowledge Graph Top Opportunity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl bg-[#071A13] text-white border border-emerald-500/25 p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase text-cyan-300 inline-flex items-center gap-1.5">
              <CloudRain className="w-3.5 h-3.5" /> {activeDistrict} Live Weather
            </span>
            <span className="text-emerald-300">
              {weather?.trustMetadata.isVerifiedLive ? 'Open-Meteo Verified' : 'Baseline'}
            </span>
          </div>
          {weather ? (
            <>
              <div className="flex items-baseline gap-3">
                <p className="font-display text-3xl font-bold tabular-nums">
                  {weather.current.temperatureC}°C
                </p>
                <p className="text-xs text-emerald-100/80">
                  {weather.current.conditionLabel} · {weather.current.humidityPct}% RH ·{' '}
                  {weather.current.rainfallMm}mm rain
                </p>
              </div>
              {weather.cropRisks[0] && (
                <p className="text-xs text-emerald-100/75 leading-relaxed">
                  <strong className="text-white">{weather.cropRisks[0].title}:</strong>{' '}
                  {weather.cropRisks[0].advisory}
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-emerald-100/60">Loading regional weather...</p>
          )}
          <div className="flex flex-wrap gap-3 pt-1 text-xs">
            <Link to="/optimizer" className="font-semibold text-emerald-300 hover:underline">
              Open Mandi Optimizer →
            </Link>
            <Link to="/krishi-ai" className="font-semibold text-cyan-300 hover:underline">
              Ask KRISHI AI →
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl bg-white border border-[#E3EAE3] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#123B2A] inline-flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#075B42]" />
              <span>Farmer Knowledge Graph · Contextual Market Opportunities</span>
            </h3>
            <Link to="/intelligence" className="text-xs font-semibold text-[#075B42] hover:underline">
              Full Market Brain →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(kg?.contextualRecommendations || []).slice(0, 2).map((rec) => (
              <div
                key={rec.crop}
                className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#123B2A]">{rec.crop}</span>
                  <span className="font-mono text-[#075B42] inline-flex items-center gap-1 tabular-nums">
                    <TrendingUp className="w-3 h-3" /> {rec.trend7dPct >= 0 ? '+' : ''}
                    {rec.trend7dPct}%
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#17251D]">
                  {rec.bestMandi} · ₹{rec.modalPriceQuintal.toLocaleString('en-IN')}/qtl
                </p>
                <p className="text-[11px] text-[#66756B] leading-relaxed">{rec.rationale}</p>
                <p className="text-[10px] font-mono text-[#66756B]">{rec.dataLabel}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alert & Opportunity Radar */}
      <div className="rounded-xl bg-white border border-[#E3EAE3] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#123B2A] inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#075B42]" />
              <span>Alert & Opportunity Radar</span>
            </h3>
            <p className="text-xs text-[#66756B]">
              Real database-backed threshold alerts and Karnataka inter-mandi spread opportunities.
            </p>
          </div>

          <form onSubmit={handleCreateRule} className="flex flex-wrap items-center gap-2">
            <select
              value={alertCommodity}
              onChange={(e) => setAlertCommodity(e.target.value)}
              className="rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] px-2.5 py-1.5 text-xs"
            >
              {['Tomato', 'Onion', 'Potato', 'Ragi', 'Paddy', 'Banana', 'Turmeric', 'Coconut'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={alertDir}
              onChange={(e) => setAlertDir(e.target.value as 'above' | 'below')}
              className="rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] px-2.5 py-1.5 text-xs"
            >
              <option value="above">Above</option>
              <option value="below">Below</option>
            </select>
            <input
              type="number"
              min={100}
              value={alertPrice}
              onChange={(e) => setAlertPrice(e.target.value)}
              className="w-24 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] px-2.5 py-1.5 text-xs tabular-nums"
              placeholder="₹/qtl"
            />
            <button
              type="submit"
              disabled={creatingRule}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#123B2A] text-white text-xs font-semibold hover:bg-[#075B42]"
            >
              <Plus className="w-3.5 h-3.5" /> Add Alert
            </button>
          </form>
        </div>

        {rules.length > 0 && (
          <div className="flex flex-wrap gap-2 text-[11px] text-[#075B42]">
            {rules.map((r) => (
              <span key={r.id} className="px-2.5 py-1 rounded-md bg-[#E8F0E8] font-mono">
                Rule: {r.commodity_name} {r.direction} ₹{r.target_price_per_quintal}/qtl ({r.district})
              </span>
            ))}
          </div>
        )}

        <div className="divide-y divide-[#E3EAE3]">
          {notifications.slice(0, 5).map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#17251D]">
                  {n.title}{' '}
                  {n.is_read === 0 && (
                    <span className="text-[10px] font-mono uppercase text-[#075B42] ml-1">NEW</span>
                  )}
                </p>
                <p className="text-xs text-[#66756B] leading-relaxed">{n.body}</p>
              </div>
              {n.is_read === 0 && (
                <button
                  type="button"
                  onClick={() => void markRead(n.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#075B42] hover:underline shrink-0"
                >
                  <Check className="w-3.5 h-3.5" /> Read
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
