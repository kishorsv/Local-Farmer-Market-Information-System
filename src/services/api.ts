import axios, { type InternalAxiosRequestConfig } from 'axios';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retryCount?: number;
}

const SAFE_RETRY_POST_PATHS = new Set([
  '/intelligence/optimize-mandi',
  '/intelligence/profit-scenarios',
]);

export const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config as RetryableConfig | undefined;
    if (!config) {
      return Promise.reject(error);
    }

    const method = (config.method || 'get').toLowerCase();
    const urlPath = config.url || '';
    const isIdempotent = method === 'get' || (method === 'post' && SAFE_RETRY_POST_PATHS.has(urlPath));

    const status = error?.response?.status as number | undefined;
    const isTransient =
      !error?.response ||
      error?.code === 'ERR_NETWORK' ||
      error?.code === 'ECONNABORTED' ||
      status === 502 ||
      status === 503 ||
      status === 504;

    const retryCount = config._retryCount ?? 0;
    if (isIdempotent && isTransient && retryCount < 2) {
      config._retryCount = retryCount + 1;
      const delayMs = retryCount === 0 ? 350 : 900;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return api.request(config);
    }

    return Promise.reject(error);
  }
);

export function extractApiError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string; message?: string } | undefined;
    if (data?.error) return data.error;
    if (data?.message) return data.message;
    if (!err.response || err.code === 'ERR_NETWORK') {
      return 'Unable to reach the server right now. Please check your connection and try again.';
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
