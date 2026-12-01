import type { Request, Response, NextFunction } from 'express';
import zlib from 'node:zlib';
import os from 'node:os';
import crypto from 'node:crypto';
import { monitorEventLoopDelay } from 'node:perf_hooks';

// ============================================================================
// Structured JSON Logger (Non-blocking, concise)
// ============================================================================
export function logStructured(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, unknown> = {}
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...meta,
  };
  if (level === 'error') {
    console.error(JSON.stringify(payload));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(payload));
  } else {
    console.log(JSON.stringify(payload));
  }
}

// ============================================================================
// Public-Only Bounded LRU + TTL Cache
// NEVER store user-private data in this cache.
// ============================================================================
interface CacheEntry<T> {
  value: T;
  storedAt: number;
  expiresAt: number;
  staleUntil: number;
}

export class TtlCache<T = unknown> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private hits = 0;
  private misses = 0;
  private sets = 0;
  private evictions = 0;
  private invalidations = 0;

  constructor(maxEntries = 300) {
    this.maxEntries = maxEntries;
  }

  get(key: string): { value: T; ageSeconds: number; isStale: boolean } | null {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    const now = Date.now();
    if (now > entry.staleUntil) {
      this.store.delete(key);
      this.misses += 1;
      return null;
    }
    // Refresh LRU position
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return {
      value: entry.value,
      ageSeconds: Math.max(0, Math.round((now - entry.storedAt) / 1000)),
      isStale: now > entry.expiresAt,
    };
  }

  set(key: string, value: T, ttlMs: number, staleGraceMs = 0): void {
    const now = Date.now();
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
        this.evictions += 1;
      }
    }
    this.store.set(key, {
      value,
      storedAt: now,
      expiresAt: now + ttlMs,
      staleUntil: now + ttlMs + Math.max(0, staleGraceMs),
    });
    this.sets += 1;
  }

  invalidatePrefix(prefix: string): number {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    this.invalidations += removed;
    return removed;
  }

  clear(): void {
    this.invalidations += this.store.size;
    this.store.clear();
  }

  getStats() {
    const totalLookups = this.hits + this.misses;
    return {
      entries: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      hitRatePct: totalLookups > 0 ? Number(((this.hits / totalLookups) * 100).toFixed(1)) : 0,
      sets: this.sets,
      evictions: this.evictions,
      invalidations: this.invalidations,
    };
  }
}

export const publicApiCache = new TtlCache<unknown>(400);

// ============================================================================
// Circuit Breaker + Exponential Backoff with Jitter
// ============================================================================
export type BreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreaker {
  public readonly name: string;
  private state: BreakerState = 'CLOSED';
  private consecutiveFailures = 0;
  private openedAt = 0;
  private totalCalls = 0;
  private totalFailures = 0;
  private lastFailureAt: string | null = null;
  private lastError = '';
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;

  constructor(name: string, failureThreshold = 4, resetTimeoutMs = 30_000) {
    this.name = name;
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
  }

  canExecute(): boolean {
    if (this.state === 'CLOSED') return true;
    if (this.state === 'OPEN') {
      if (Date.now() - this.openedAt >= this.resetTimeoutMs) {
        this.state = 'HALF_OPEN';
        return true;
      }
      return false;
    }
    return true;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.canExecute()) {
      const waitSec = Math.max(
        1,
        Math.ceil((this.resetTimeoutMs - (Date.now() - this.openedAt)) / 1000)
      );
      throw new Error(`Circuit breaker OPEN for ${this.name}; retry in ~${waitSec}s`);
    }
    this.totalCalls += 1;
    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure(err);
      throw err;
    }
  }

  private onSuccess(): void {
    this.consecutiveFailures = 0;
    this.state = 'CLOSED';
  }

  private onFailure(err: unknown): void {
    this.totalFailures += 1;
    this.consecutiveFailures += 1;
    this.lastFailureAt = new Date().toISOString();
    this.lastError = err instanceof Error ? err.message.slice(0, 180) : String(err).slice(0, 180);
    if (this.consecutiveFailures >= this.failureThreshold || this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      this.openedAt = Date.now();
    }
  }

  getSnapshot() {
    return {
      name: this.name,
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      totalCalls: this.totalCalls,
      totalFailures: this.totalFailures,
      lastFailureAt: this.lastFailureAt,
      lastError: this.lastError,
    };
  }
}

export const circuitBreakers = {
  openMeteo: new CircuitBreaker('open_meteo', 4, 30_000),
  agmarknet: new CircuitBreaker('agmarknet', 3, 45_000),
  gemini: new CircuitBreaker('gemini', 5, 25_000),
};

export async function withRetryAndJitter<T>(
  fn: () => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
    shouldRetry?: (err: unknown) => boolean;
  } = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 250;
  const maxDelayMs = options.maxDelayMs ?? 2000;
  const shouldRetry =
    options.shouldRetry ??
    ((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (/400|401|403|404|429|RESOURCE_EXHAUSTED|Circuit breaker OPEN/i.test(msg)) return false;
      return true;
    });

  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt >= maxAttempts || !shouldRetry(err)) {
        throw err;
      }
      const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      const jitter = Math.round(Math.random() * (exp * 0.35));
      await new Promise((resolve) => setTimeout(resolve, exp + jitter));
    }
  }
  throw lastErr;
}

// ============================================================================
// Bounded Asynchronous Background Job Queue (AI Image Analysis / Generation)
// Keeps heavy AI work off the main HTTP request/response critical path.
// ============================================================================
export type AsyncJobStatus = 'queued' | 'running' | 'completed' | 'failed';

export interface AsyncJobRecord {
  id: string;
  type: 'crop_image_analysis' | 'agri_image_generation';
  status: AsyncJobStatus;
  userId: number | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  waitMs: number | null;
  runMs: number | null;
  result?: unknown;
  error?: string;
}

interface QueuedTask {
  record: AsyncJobRecord;
  enqueuedAtMs: number;
  runner: () => Promise<unknown>;
}

export class AsyncJobQueue {
  private readonly jobs = new Map<string, AsyncJobRecord>();
  private readonly queue: QueuedTask[] = [];
  private running = 0;
  private completedCount = 0;
  private failedCount = 0;
  private totalWaitMs = 0;
  private totalRunMs = 0;
  private readonly maxConcurrency: number;
  private readonly maxQueueSize: number;
  private readonly maxStoredJobs: number;

  constructor(maxConcurrency = 2, maxQueueSize = 25, maxStoredJobs = 120) {
    this.maxConcurrency = maxConcurrency;
    this.maxQueueSize = maxQueueSize;
    this.maxStoredJobs = maxStoredJobs;
  }

  enqueue(
    type: AsyncJobRecord['type'],
    userId: number | null,
    runner: () => Promise<unknown>
  ): AsyncJobRecord {
    if (this.queue.length >= this.maxQueueSize) {
      throw new Error('Background AI queue is currently at capacity. Please retry in a few seconds.');
    }
    const id = `job_${crypto.randomBytes(6).toString('hex')}`;
    const record: AsyncJobRecord = {
      id,
      type,
      status: 'queued',
      userId,
      createdAt: new Date().toISOString(),
      startedAt: null,
      finishedAt: null,
      waitMs: null,
      runMs: null,
    };

    if (this.jobs.size >= this.maxStoredJobs) {
      const oldestKey = this.jobs.keys().next().value;
      if (oldestKey) this.jobs.delete(oldestKey);
    }
    this.jobs.set(id, record);
    this.queue.push({ record, enqueuedAtMs: Date.now(), runner });
    this.drain();
    return { ...record };
  }

  getJob(id: string): AsyncJobRecord | null {
    const job = this.jobs.get(id);
    return job ? { ...job } : null;
  }

  private drain(): void {
    while (this.running < this.maxConcurrency && this.queue.length > 0) {
      const task = this.queue.shift()!;
      this.running += 1;
      const startMs = Date.now();
      task.record.status = 'running';
      task.record.startedAt = new Date(startMs).toISOString();
      task.record.waitMs = startMs - task.enqueuedAtMs;
      this.totalWaitMs += task.record.waitMs;

      task
        .runner()
        .then((result) => {
          const endMs = Date.now();
          task.record.status = 'completed';
          task.record.finishedAt = new Date(endMs).toISOString();
          task.record.runMs = endMs - startMs;
          task.record.result = result;
          this.completedCount += 1;
          this.totalRunMs += task.record.runMs;
        })
        .catch((err: unknown) => {
          const endMs = Date.now();
          task.record.status = 'failed';
          task.record.finishedAt = new Date(endMs).toISOString();
          task.record.runMs = endMs - startMs;
          task.record.error = err instanceof Error ? err.message : 'Background job failed';
          this.failedCount += 1;
          this.totalRunMs += task.record.runMs;
        })
        .finally(() => {
          this.running -= 1;
          this.drain();
        });
    }
  }

  getStats() {
    const finished = this.completedCount + this.failedCount;
    return {
      queued: this.queue.length,
      running: this.running,
      completed: this.completedCount,
      failed: this.failedCount,
      maxConcurrency: this.maxConcurrency,
      maxQueueSize: this.maxQueueSize,
      avgWaitMs: finished + this.running > 0 ? Math.round(this.totalWaitMs / (finished + this.running)) : 0,
      avgRunMs: finished > 0 ? Math.round(this.totalRunMs / finished) : 0,
    };
  }
}

export const aiJobQueue = new AsyncJobQueue(2, 25, 120);

// ============================================================================
// Real-Time Server Telemetry, Overload Protection & Graceful Drain
// ============================================================================
interface SlowQueryEntry {
  label: string;
  durationMs: number;
  at: string;
}

class RuntimeMetricsCollector {
  public readonly startedAt = new Date();
  private draining = false;
  private activeRequests = 0;
  private peakActiveRequests = 0;
  private totalRequests = 0;
  private totalErrors4xx = 0;
  private totalErrors5xx = 0;
  private overloadRejected503 = 0;
  private timedOutRequests = 0;
  private rateLimitHits = 0;
  private aiRequests = 0;
  private aiQuotaErrors = 0;
  private aiStreamingActive = 0;
  private externalApiFailures = 0;
  private dbQueriesTotal = 0;
  private dbTotalDurationMs = 0;
  private readonly slowQueries: SlowQueryEntry[] = [];
  private readonly latencyRing: number[] = [];
  private readonly maxLatencySamples = 1500;
  private readonly recentTimestamps: number[] = [];
  private readonly eventLoopHistogram = monitorEventLoopDelay({ resolution: 20 });

  private lastCpuUsage = process.cpuUsage();
  private lastCpuSampleMs = Date.now();
  private cachedCpuPct = 0;

  constructor() {
    this.eventLoopHistogram.enable();
  }

  setDraining(val: boolean): void {
    this.draining = val;
  }

  isDraining(): boolean {
    return this.draining;
  }

  getActiveRequests(): number {
    return this.activeRequests;
  }

  recordRateLimitHit(): void {
    this.rateLimitHits += 1;
  }

  recordAiRequest(): void {
    this.aiRequests += 1;
  }

  recordAiQuotaError(): void {
    this.aiQuotaErrors += 1;
  }

  incrementStreaming(delta: 1 | -1): void {
    this.aiStreamingActive = Math.max(0, this.aiStreamingActive + delta);
  }

  recordExternalFailure(): void {
    this.externalApiFailures += 1;
  }

  recordDbQuery(label: string, durationMs: number): void {
    this.dbQueriesTotal += 1;
    this.dbTotalDurationMs += durationMs;
    if (durationMs >= 30) {
      this.slowQueries.unshift({
        label,
        durationMs: Number(durationMs.toFixed(2)),
        at: new Date().toISOString(),
      });
      if (this.slowQueries.length > 25) this.slowQueries.pop();
    }
  }

  private sampleCpuPct(): number {
    const now = Date.now();
    const elapsedMs = now - this.lastCpuSampleMs;
    if (elapsedMs >= 1000) {
      const diff = process.cpuUsage(this.lastCpuUsage);
      const totalCpuMs = (diff.user + diff.system) / 1000;
      const cores = Math.max(1, os.cpus().length);
      this.cachedCpuPct = Number(
        Math.min(100, (totalCpuMs / (elapsedMs * cores)) * 100).toFixed(1)
      );
      this.lastCpuUsage = process.cpuUsage();
      this.lastCpuSampleMs = now;
    }
    return this.cachedCpuPct;
  }

  private percentile(sorted: number[], p: number): number {
    if (sorted.length === 0) return 0;
    const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return Number(sorted[idx].toFixed(2));
  }

  middleware = (req: Request, res: Response, next: NextFunction): void => {
    // Only apply API overload & latency tracking to /api/* routes (never block static assets)
    if (!req.path.startsWith('/api')) {
      next();
      return;
    }

    // Always allow health probe even while draining
    if (req.path === '/api/health') {
      next();
      return;
    }

    if (this.draining) {
      res.setHeader('Retry-After', '5');
      res.status(503).json({ error: 'Server is gracefully restarting. Please retry shortly.' });
      return;
    }

    const maxInFlight = Math.max(50, Number(process.env.MAX_IN_FLIGHT_REQUESTS) || 600);
    if (this.activeRequests >= maxInFlight) {
      this.overloadRejected503 += 1;
      res.setHeader('Retry-After', '2');
      res.status(503).json({
        error: 'High traffic spike detected. Overload protection engaged — please retry in 2 seconds.',
      });
      return;
    }

    const startNs = process.hrtime.bigint();
    const nowMs = Date.now();
    this.activeRequests += 1;
    if (this.activeRequests > this.peakActiveRequests) {
      this.peakActiveRequests = this.activeRequests;
    }
    this.totalRequests += 1;
    this.recentTimestamps.push(nowMs);
    const cutoff = nowMs - 60_000;
    while (this.recentTimestamps.length > 0 && this.recentTimestamps[0] < cutoff) {
      this.recentTimestamps.shift();
    }

    // Request timeout guard (exempt streaming & long media generation routes)
    const isLongRunningAi =
      req.path.startsWith('/api/ai/chat/stream') ||
      req.path.startsWith('/api/ai/video') ||
      req.path.startsWith('/api/ai/music');
    const timeoutMs = Math.max(5000, Number(process.env.REQUEST_TIMEOUT_MS) || 25_000);
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

    if (!isLongRunningAi) {
      timeoutHandle = setTimeout(() => {
        if (!res.headersSent) {
          this.timedOutRequests += 1;
          res.status(504).json({
            error: 'Request timed out while waiting for backend processing. Please retry.',
          });
        }
      }, timeoutMs);
    }

    let finalized = false;
    const finalize = () => {
      if (finalized) return;
      finalized = true;
      if (timeoutHandle) clearTimeout(timeoutHandle);
      this.activeRequests = Math.max(0, this.activeRequests - 1);

      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      this.latencyRing.push(durationMs);
      if (this.latencyRing.length > this.maxLatencySamples) {
        this.latencyRing.shift();
      }

      if (res.statusCode >= 500) {
        this.totalErrors5xx += 1;
      } else if (res.statusCode >= 400) {
        this.totalErrors4xx += 1;
      }
    };

    res.on('finish', finalize);
    res.on('close', finalize);
    next();
  };

  getSnapshot() {
    const nowMs = Date.now();
    const cutoff = nowMs - 60_000;
    while (this.recentTimestamps.length > 0 && this.recentTimestamps[0] < cutoff) {
      this.recentTimestamps.shift();
    }

    const sortedLat = [...this.latencyRing].sort((a, b) => a - b);
    const avgMs =
      sortedLat.length > 0
        ? Number((sortedLat.reduce((acc, v) => acc + v, 0) / sortedLat.length).toFixed(2))
        : 0;

    const mem = process.memoryUsage();
    const totalErrors = this.totalErrors4xx + this.totalErrors5xx;
    const errorRatePct =
      this.totalRequests > 0 ? Number(((totalErrors / this.totalRequests) * 100).toFixed(2)) : 0;
    const serverErrorRatePct =
      this.totalRequests > 0
        ? Number(((this.totalErrors5xx / this.totalRequests) * 100).toFixed(2))
        : 0;

    const uptimeSec = Math.max(1, Math.round(process.uptime()));
    const rpsWindowSec = Math.min(60, uptimeSec);
    const rps = Number((this.recentTimestamps.length / rpsWindowSec).toFixed(2));

    const elMeanMs = Number((this.eventLoopHistogram.mean / 1_000_000).toFixed(2));
    const elP95Ms = Number((this.eventLoopHistogram.percentile(95) / 1_000_000).toFixed(2));

    return {
      uptimeSeconds: uptimeSec,
      startedAt: this.startedAt.toISOString(),
      draining: this.draining,
      requests: {
        active: this.activeRequests,
        peakActive: this.peakActiveRequests,
        total: this.totalRequests,
        rpsLast60s: rps,
        errors4xx: this.totalErrors4xx,
        errors5xx: this.totalErrors5xx,
        errorRatePct,
        serverErrorRatePct,
        overloadRejected503: this.overloadRejected503,
        timedOutRequests: this.timedOutRequests,
      },
      latencyMs: {
        samples: sortedLat.length,
        avg: avgMs,
        p50: this.percentile(sortedLat, 50),
        p95: this.percentile(sortedLat, 95),
        p99: this.percentile(sortedLat, 99),
      },
      system: {
        cpuCount: os.cpus().length,
        cpuUsagePct: this.sampleCpuPct(),
        loadAvg: os.loadavg().map((v) => Number(v.toFixed(2))),
        rssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
        heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
        heapTotalMb: Number((mem.heapTotal / (1024 * 1024)).toFixed(1)),
        systemFreeMb: Number((os.freemem() / (1024 * 1024)).toFixed(0)),
        systemTotalMb: Number((os.totalmem() / (1024 * 1024)).toFixed(0)),
        eventLoopLagMeanMs: Number.isFinite(elMeanMs) ? elMeanMs : 0,
        eventLoopLagP95Ms: Number.isFinite(elP95Ms) ? elP95Ms : 0,
      },
      databaseMetrics: {
        trackedQueries: this.dbQueriesTotal,
        avgQueryMs:
          this.dbQueriesTotal > 0
            ? Number((this.dbTotalDurationMs / this.dbQueriesTotal).toFixed(2))
            : 0,
        slowQueries: this.slowQueries,
      },
      ai: {
        totalRequests: this.aiRequests,
        quotaErrors: this.aiQuotaErrors,
        activeStreams: this.aiStreamingActive,
        jobQueue: aiJobQueue.getStats(),
      },
      resilience: {
        rateLimitHits: this.rateLimitHits,
        externalApiFailures: this.externalApiFailures,
        circuitBreakers: [
          circuitBreakers.openMeteo.getSnapshot(),
          circuitBreakers.agmarknet.getSnapshot(),
          circuitBreakers.gemini.getSnapshot(),
        ],
      },
      cache: publicApiCache.getStats(),
    };
  }
}

export const metricsCollector = new RuntimeMetricsCollector();

// ============================================================================
// Native Node zlib Compression Middleware (Brotli / Gzip)
// Zero extra dependencies; compresses JSON/text/JS/CSS payloads >= 1024 bytes.
// ============================================================================
const COMPRESSIBLE_CONTENT_TYPE =
  /^(application\/json|text\/|application\/javascript|image\/svg\+xml)/i;

export function createCompressionMiddleware(thresholdBytes = 1024) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'HEAD' || req.path.startsWith('/api/ai/chat/stream')) {
      next();
      return;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const useBrotli = /\bbr\b/i.test(acceptEncoding);
    const useGzip = !useBrotli && /\bgzip\b/i.test(acceptEncoding);
    if (!useBrotli && !useGzip) {
      next();
      return;
    }

    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const jsonStr = JSON.stringify(body);
      const buf = Buffer.from(jsonStr, 'utf8');
      if (buf.length < thresholdBytes || res.getHeader('Content-Encoding')) {
        return originalJson(body);
      }

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Vary', 'Accept-Encoding');

      if (useBrotli) {
        zlib.brotliCompress(
          buf,
          { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
          (err, compressed) => {
            if (err || res.headersSent) {
              if (!res.headersSent) res.send(buf);
              return;
            }
            res.setHeader('Content-Encoding', 'br');
            res.setHeader('Content-Length', compressed.length);
            res.end(compressed);
          }
        );
      } else {
        zlib.gzip(buf, { level: 6 }, (err, compressed) => {
          if (err || res.headersSent) {
            if (!res.headersSent) res.send(buf);
            return;
          }
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Length', compressed.length);
          res.end(compressed);
        });
      }
      return res;
    }) as Response['json'];

    // Also compress large text/JS/CSS responses sent via res.send
    const originalSend = res.send.bind(res);
    res.send = ((body?: unknown) => {
      if (
        res.headersSent ||
        res.getHeader('Content-Encoding') ||
        (typeof body !== 'string' && !Buffer.isBuffer(body))
      ) {
        return originalSend(body);
      }
      const contentType = String(res.getHeader('Content-Type') || '');
      if (contentType && !COMPRESSIBLE_CONTENT_TYPE.test(contentType)) {
        return originalSend(body);
      }
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8');
      if (buf.length < thresholdBytes) {
        return originalSend(body);
      }

      res.setHeader('Vary', 'Accept-Encoding');
      if (useBrotli) {
        zlib.brotliCompress(
          buf,
          { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
          (err, compressed) => {
            if (err || res.headersSent) {
              if (!res.headersSent) originalSend(buf);
              return;
            }
            res.setHeader('Content-Encoding', 'br');
            res.setHeader('Content-Length', compressed.length);
            res.end(compressed);
          }
        );
      } else {
        zlib.gzip(buf, { level: 6 }, (err, compressed) => {
          if (err || res.headersSent) {
            if (!res.headersSent) originalSend(buf);
            return;
          }
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Length', compressed.length);
          res.end(compressed);
        });
      }
      return res;
    }) as Response['send'];

    next();
  };
}

// ============================================================================
// Per-User / Per-IP Sliding Window Rate Limiter with Bounded Memory Cleanup
// ============================================================================
export function createTieredRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message: string;
}) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  // Periodic cleanup prevents unbounded memory growth under DDoS or high churn
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, b] of buckets.entries()) {
      if (now >= b.resetAt) buckets.delete(k);
    }
  }, Math.max(30_000, options.windowMs));
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const authUser = (req as Request & { user?: { id?: number } }).user;
    const identity = authUser?.id
      ? `u:${authUser.id}`
      : `ip:${req.ip || req.socket.remoteAddress || 'unknown'}`;
    const key = `${options.keyPrefix}:${identity}`;
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - 1)));
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      metricsCollector.recordRateLimitHit();
      const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({ error: options.message, retryAfterSeconds: retrySec });
      return;
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, options.maxRequests - existing.count))
    );
    next();
  };
}
