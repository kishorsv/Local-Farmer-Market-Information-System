import { useEffect, useState } from 'react';
import { Activity, Database, RefreshCw, ShieldAlert } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';

interface AdminIntelData {
  totals: {
    marketPriceRecords: number;
    mandisTracked: number;
    commoditiesTracked: number;
    recommendationsGenerated: number;
    aiTurnsLogged: number;
    activeAlerts: number;
  };
  providers: Array<{
    providerKey: string;
    displayName: string;
    category: string;
    status: string;
    mode: string;
    lastSyncAt: string | null;
    retryCount: number;
    notes: string;
  }>;
  syncLogs: Array<{
    id: number;
    provider_key: string;
    status: string;
    records_processed: number;
    duration_ms: number;
    message: string;
    created_at: string;
  }>;
  forecastEvaluations: Array<{
    id: number;
    model_name: string;
    version: string;
    commodity_name: string;
    mandi_name: string;
    horizon_days: number;
    mae: number;
    rmse: number;
    mape: number;
    coverage_80: number;
    evaluated_at: string;
  }>;
  auditLogs: Array<{
    id: number;
    actor_email: string | null;
    action: string;
    resource: string;
    details: string;
    created_at: string;
  }>;
  readiness: {
    geminiApiConfigured: boolean;
    agmarknetKeyConfigured: boolean;
    serverStartedAt: string;
  };
}

export default function AdminIntelligencePanel() {
  const { showToast } = useToast();
  const [data, setData] = useState<AdminIntelData | null>(null);
  const [syncing, setSyncing] = useState(false);

  const loadData = () => {
    api
      .get<AdminIntelData>('/admin/intelligence')
      .then((res) => setData(res.data))
      .catch(() => {
        // Admin auth handled by parent
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const res = await api.post<{ market: { message: string } }>('/intelligence/sync');
      showToast(res.data.market.message, 'success');
      loadData();
    } catch (err) {
      showToast(extractApiError(err, 'Sync failed.'), 'error');
    } finally {
      setSyncing(false);
    }
  };

  if (!data) {
    return <p className="text-sm text-[#66756B]">Loading KRISHI SENSE AI governance metrics...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          { label: 'Market Price Rows', value: data.totals.marketPriceRecords },
          { label: 'Mandis Tracked', value: data.totals.mandisTracked },
          { label: 'Commodities', value: data.totals.commoditiesTracked },
          { label: 'Optimizer Runs', value: data.totals.recommendationsGenerated },
          { label: 'KRISHI AI Turns', value: data.totals.aiTurnsLogged },
          { label: 'Unread Alerts', value: data.totals.activeAlerts },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl bg-white border border-[#E3EAE3] p-4">
            <p className="text-xs text-[#66756B]">{kpi.label}</p>
            <p className="font-display text-xl font-bold text-[#123B2A] tabular-nums mt-1">
              {kpi.value.toLocaleString('en-IN')}
            </p>
          </div>
        ))}
      </div>

      {/* Provider Health & Manual Sync */}
      <div className="rounded-xl bg-white border border-[#E3EAE3] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#123B2A] inline-flex items-center gap-2">
              <Database className="w-4 h-4 text-[#075B42]" />
              <span>Data Intelligence Fabric · Provider Health</span>
            </h3>
            <p className="text-xs text-[#66756B]">
              Gemini API: {data.readiness.geminiApiConfigured ? 'Configured' : 'Missing'} ·
              AGMARKNET Live Key:{' '}
              {data.readiness.agmarknetKeyConfigured
                ? 'Configured'
                : 'Reference Baseline Mode'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleManualSync()}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#123B2A] text-white text-xs font-semibold hover:bg-[#075B42] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing Feeds...' : 'Trigger Live Weather & Market Sync'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.providers.map((p) => (
            <div key={p.providerKey} className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#123B2A]">{p.displayName}</span>
                <span
                  className={`font-mono uppercase text-[10px] font-semibold ${
                    p.status === 'healthy' ? 'text-[#075B42]' : 'text-amber-700'
                  }`}
                >
                  {p.status}
                </span>
              </div>
              <p className="text-[11px] font-mono text-[#66756B]">
                {p.category} · {p.mode}
              </p>
              <p className="text-xs text-[#17251D] leading-relaxed">{p.notes}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Forecast Model Evaluations */}
      <div className="rounded-xl bg-white border border-[#E3EAE3] p-5 space-y-3 overflow-x-auto">
        <h3 className="font-display text-base font-bold text-[#123B2A] inline-flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#075B42]" />
          <span>Predictive AI Model Evaluation History</span>
        </h3>
        {data.forecastEvaluations.length === 0 ? (
          <p className="text-xs text-[#66756B]">
            Run any forecast on the Intelligence page to log live chronological hold-out MAE/RMSE metrics here.
          </p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="font-mono uppercase text-[#66756B] border-b border-[#E3EAE3]">
              <tr>
                <th className="py-2 pr-3">Commodity / Mandi</th>
                <th className="py-2 px-2">Selected Model</th>
                <th className="py-2 px-2 text-right">Horizon</th>
                <th className="py-2 px-2 text-right">MAE</th>
                <th className="py-2 px-2 text-right">RMSE</th>
                <th className="py-2 pl-2 text-right">80% Cov.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE3]">
              {data.forecastEvaluations.map((fe) => (
                <tr key={fe.id}>
                  <td className="py-2 pr-3 font-semibold text-[#17251D]">
                    {fe.commodity_name} · {fe.mandi_name}
                  </td>
                  <td className="py-2 px-2 text-[#66756B]">
                    {fe.model_name} ({fe.version})
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">{fe.horizon_days}d</td>
                  <td className="py-2 px-2 text-right tabular-nums">₹{fe.mae}</td>
                  <td className="py-2 px-2 text-right tabular-nums font-semibold">₹{fe.rmse}</td>
                  <td className="py-2 pl-2 text-right tabular-nums">{fe.coverage_80}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Sync Logs & Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-white border border-[#E3EAE3] p-5 space-y-2.5">
          <h3 className="font-display text-sm font-bold text-[#123B2A]">Recent Data Sync Logs</h3>
          <div className="divide-y divide-[#E3EAE3] max-h-64 overflow-y-auto text-xs">
            {data.syncLogs.map((log) => (
              <div key={log.id} className="py-2 space-y-0.5">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="font-semibold text-[#123B2A]">{log.provider_key}</span>
                  <span className="text-[#075B42]">
                    {log.status} · {log.records_processed} recs · {log.duration_ms}ms
                  </span>
                </div>
                <p className="text-[#66756B]">{log.message}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#E3EAE3] p-5 space-y-2.5">
          <h3 className="font-display text-sm font-bold text-[#123B2A] inline-flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-[#075B42]" /> Security & Action Audit Log
          </h3>
          <div className="divide-y divide-[#E3EAE3] max-h-64 overflow-y-auto text-xs">
            {data.auditLogs.length === 0 ? (
              <p className="text-[#66756B] py-2">No security audit events recorded yet.</p>
            ) : (
              data.auditLogs.map((a) => (
                <div key={a.id} className="py-2 space-y-0.5">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-[#123B2A]">{a.action}</span>
                    <span className="text-[#66756B]">{a.created_at}</span>
                  </div>
                  <p className="text-[#66756B]">
                    {a.actor_email || 'system'} · {a.resource} — {a.details}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
