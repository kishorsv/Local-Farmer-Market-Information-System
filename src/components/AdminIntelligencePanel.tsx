import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Database,
  HardDriveDownload,
  RefreshCw,
  Server,
  ShieldAlert,
  Zap,
} from 'lucide-react';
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

interface RuntimeMonitoringData {
  service: string;
  environment: string;
  generatedAt: string;
  runtime: {
    uptimeSeconds: number;
    draining: boolean;
    requests: {
      active: number;
      peakActive: number;
      total: number;
      rpsLast60s: number;
      errors4xx: number;
      errors5xx: number;
      errorRatePct: number;
      serverErrorRatePct: number;
      overloadRejected503: number;
      timedOutRequests: number;
    };
    latencyMs: {
      samples: number;
      avg: number;
      p50: number;
      p95: number;
      p99: number;
    };
    system: {
      cpuCount: number;
      cpuUsagePct: number;
      loadAvg: number[];
      rssMb: number;
      heapUsedMb: number;
      heapTotalMb: number;
      systemFreeMb: number;
      systemTotalMb: number;
      eventLoopLagMeanMs: number;
      eventLoopLagP95Ms: number;
    };
    databaseMetrics: {
      trackedQueries: number;
      avgQueryMs: number;
      slowQueries: Array<{ label: string; durationMs: number; at: string }>;
    };
    ai: {
      totalRequests: number;
      quotaErrors: number;
      activeStreams: number;
      jobQueue: {
        queued: number;
        running: number;
        completed: number;
        failed: number;
        maxConcurrency: number;
        maxQueueSize: number;
        avgWaitMs: number;
        avgRunMs: number;
      };
    };
    resilience: {
      rateLimitHits: number;
      externalApiFailures: number;
      circuitBreakers: Array<{
        name: string;
        state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
        consecutiveFailures: number;
        totalCalls: number;
        totalFailures: number;
        lastFailureAt: string | null;
        lastError: string;
      }>;
    };
    cache: {
      entries: number;
      maxEntries: number;
      hits: number;
      misses: number;
      hitRatePct: number;
      invalidations: number;
    };
  };
  database: {
    connected: boolean;
    pingMs: number;
    journalMode: string;
    fileSizeMb: number;
    walSizeMb: number;
  };
  readiness: {
    healthy: boolean;
    geminiConfigured: boolean;
    agmarknetLiveConfigured: boolean;
    mapsKeyConfigured: boolean;
  };
}

export default function AdminIntelligencePanel() {
  const { showToast } = useToast();
  const [data, setData] = useState<AdminIntelData | null>(null);
  const [monitoring, setMonitoring] = useState<RuntimeMonitoringData | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loadData = useCallback(() => {
    Promise.all([
      api.get<AdminIntelData>('/admin/intelligence'),
      api.get<RuntimeMonitoringData>('/admin/monitoring'),
    ])
      .then(([intelRes, monRes]) => {
        setData(intelRes.data);
        setMonitoring(monRes.data);
      })
      .catch(() => {
        // Admin auth handled by parent
      });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      api
        .get<RuntimeMonitoringData>('/admin/monitoring')
        .then((res) => setMonitoring(res.data))
        .catch(() => {});
    }, 10_000);
    return () => clearInterval(timer);
  }, [autoRefresh]);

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

  const handleSafeBackup = async () => {
    setBackingUp(true);
    try {
      const res = await api.post<{ backupFile: string; sizeMb: number }>('/admin/backup');
      showToast(`Backup created: ${res.data.backupFile} (${res.data.sizeMb} MB)`, 'success');
      loadData();
    } catch (err) {
      showToast(extractApiError(err, 'Database backup failed.'), 'error');
    } finally {
      setBackingUp(false);
    }
  };

  if (!data) {
    return <p className="text-sm text-[#66756B]">Loading KRISHI SENSE AI governance & telemetry...</p>;
  }

  return (
    <div className="space-y-6">
      {/* Real-Time Infrastructure & Performance Monitoring */}
      {monitoring && (
        <div className="rounded-xl bg-white border border-[#E3EAE3] p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E3EAE3]">
            <div>
              <h3 className="font-display text-base font-bold text-[#123B2A] inline-flex items-center gap-2">
                <Server className="w-4 h-4 text-[#075B42]" />
                <span>Real-Time Server, Database & Resilience Telemetry</span>
              </h3>
              <p className="text-xs text-[#66756B]">
                Live measured host metrics · Uptime {monitoring.runtime.uptimeSeconds}s · Env:{' '}
                {monitoring.environment} · Last sampled{' '}
                {new Date(monitoring.generatedAt).toLocaleTimeString()}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                  autoRefresh
                    ? 'bg-[#EAF5EE] border-[#075B42]/40 text-[#075B42]'
                    : 'bg-[#FAF9F4] border-[#E3EAE3] text-[#66756B]'
                }`}
              >
                {autoRefresh ? 'Auto-Refresh: 10s ON' : 'Auto-Refresh: OFF'}
              </button>
              <button
                type="button"
                onClick={loadData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-xs font-semibold text-[#123B2A] hover:bg-[#EAF5EE]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSafeBackup()}
                disabled={backingUp}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#123B2A] text-white text-xs font-semibold hover:bg-[#075B42] disabled:opacity-60"
              >
                <HardDriveDownload className="w-3.5 h-3.5" />
                <span>{backingUp ? 'Backing up...' : 'Safe SQLite Backup'}</span>
              </button>
            </div>
          </div>

          {/* Live Runtime Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5">
              <p className="text-[11px] font-mono uppercase text-[#66756B]">Traffic & Active Load</p>
              <p className="font-display text-lg font-bold text-[#123B2A] tabular-nums mt-1">
                {monitoring.runtime.requests.active} active · {monitoring.runtime.requests.rpsLast60s}{' '}
                req/s
              </p>
              <p className="text-[11px] text-[#66756B] tabular-nums">
                Peak {monitoring.runtime.requests.peakActive} · Total{' '}
                {monitoring.runtime.requests.total.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5">
              <p className="text-[11px] font-mono uppercase text-[#66756B]">API Latency (ms)</p>
              <p className="font-display text-lg font-bold text-[#123B2A] tabular-nums mt-1">
                p50 {monitoring.runtime.latencyMs.p50}ms · p95 {monitoring.runtime.latencyMs.p95}ms
              </p>
              <p className="text-[11px] text-[#66756B] tabular-nums">
                Avg {monitoring.runtime.latencyMs.avg}ms · p99 {monitoring.runtime.latencyMs.p99}ms
              </p>
            </div>

            <div className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5">
              <p className="text-[11px] font-mono uppercase text-[#66756B] inline-flex items-center gap-1">
                <Cpu className="w-3 h-3" /> CPU, RAM & Event Loop
              </p>
              <p className="font-display text-lg font-bold text-[#123B2A] tabular-nums mt-1">
                {monitoring.runtime.system.cpuUsagePct}% CPU · {monitoring.runtime.system.rssMb} MB RSS
              </p>
              <p className="text-[11px] text-[#66756B] tabular-nums">
                Heap {monitoring.runtime.system.heapUsedMb} MB · EL p95{' '}
                {monitoring.runtime.system.eventLoopLagP95Ms}ms
              </p>
            </div>

            <div className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5">
              <p className="text-[11px] font-mono uppercase text-[#66756B] inline-flex items-center gap-1">
                <Zap className="w-3 h-3" /> Public Cache & Errors
              </p>
              <p className="font-display text-lg font-bold text-[#075B42] tabular-nums mt-1">
                {monitoring.runtime.cache.hitRatePct}% Hit ({monitoring.runtime.cache.entries} keys)
              </p>
              <p className="text-[11px] text-[#66756B] tabular-nums">
                5xx {monitoring.runtime.requests.serverErrorRatePct}% · 503 Shed{' '}
                {monitoring.runtime.requests.overloadRejected503} · 429{' '}
                {monitoring.runtime.resilience.rateLimitHits}
              </p>
            </div>
          </div>

          {/* DB, AI Queue & Circuit Breakers Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            <div className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5 space-y-1.5">
              <p className="font-bold text-[#123B2A]">SQLite Storage & Query Performance</p>
              <p className="text-[#17251D] tabular-nums">
                Status: {monitoring.database.connected ? 'Connected' : 'Error'} ({monitoring.database.journalMode.toUpperCase()}) · Ping{' '}
                {monitoring.database.pingMs}ms
              </p>
              <p className="text-[#66756B] tabular-nums">
                DB {monitoring.database.fileSizeMb} MB · WAL {monitoring.database.walSizeMb} MB · Avg
                tracked query {monitoring.runtime.databaseMetrics.avgQueryMs}ms
              </p>
              <p className="text-[#66756B]">
                Slow queries (&gt;=30ms): {monitoring.runtime.databaseMetrics.slowQueries.length}
              </p>
            </div>

            <div className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5 space-y-1.5">
              <p className="font-bold text-[#123B2A]">KRISHI AI Usage & Background Job Queue</p>
              <p className="text-[#17251D] tabular-nums">
                AI Calls: {monitoring.runtime.ai.totalRequests} · Active Streams:{' '}
                {monitoring.runtime.ai.activeStreams} · Quota Errors:{' '}
                {monitoring.runtime.ai.quotaErrors}
              </p>
              <p className="text-[#66756B] tabular-nums">
                Async Queue: {monitoring.runtime.ai.jobQueue.queued} queued /{' '}
                {monitoring.runtime.ai.jobQueue.running} running /{' '}
                {monitoring.runtime.ai.jobQueue.completed} done
              </p>
              <p className="text-[#66756B] tabular-nums">
                Worker cap: {monitoring.runtime.ai.jobQueue.maxConcurrency} concurrent · Avg run{' '}
                {monitoring.runtime.ai.jobQueue.avgRunMs}ms
              </p>
            </div>

            <div className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-3.5 space-y-1.5">
              <p className="font-bold text-[#123B2A]">External API Circuit Breakers</p>
              <div className="space-y-1">
                {monitoring.runtime.resilience.circuitBreakers.map((cb) => (
                  <div key={cb.name} className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[#17251D]">{cb.name}</span>
                    <span
                      className={
                        cb.state === 'CLOSED'
                          ? 'text-[#075B42] font-semibold'
                          : cb.state === 'HALF_OPEN'
                          ? 'text-amber-700 font-semibold'
                          : 'text-red-700 font-semibold'
                      }
                    >
                      {cb.state} ({cb.totalFailures}/{cb.totalCalls} err)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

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
