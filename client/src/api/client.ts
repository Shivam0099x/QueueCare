import { ApiClientError, isApiErrorEnvelope } from '../utils/errors';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

let inMemoryToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  inMemoryToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryToken;
}

export function setOnSessionExpired(handler: (() => void) | null) {
  onSessionExpired = handler;
}

export function apiUrl(path: string): string {
  return `${BASE_URL}${path}`;
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Refresh-Request': '1',
          'X-Request-Id': crypto.randomUUID(),
        },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        inMemoryToken = null;
        return null;
      }
      const data = (await res.json()) as { accessToken: string };
      inMemoryToken = data.accessToken;
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  retryOn401?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    headers = {},
    auth = true,
    retryOn401 = true,
    signal,
  } = options;

  const requestHeaders: Record<string, string> = {
    'X-Request-Id': crypto.randomUUID(),
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (auth && inMemoryToken) {
    requestHeaders['Authorization'] = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(apiUrl(path), {
    method,
    credentials: 'include',
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 401 && auth && retryOn401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiRequest<T>(path, { ...options, retryOn401: false });
    }
    onSessionExpired?.();
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    if (isApiErrorEnvelope(parsed)) {
      throw new ApiClientError(
        res.status,
        parsed.error.code,
        parsed.error.message,
        parsed.error.details,
        parsed.requestId ?? res.headers.get('X-Request-Id') ?? undefined
      );
    }
    throw new ApiClientError(
      res.status,
      res.status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN_ERROR',
      `Request failed (${res.status})`,
      undefined,
      res.headers.get('X-Request-Id') ?? undefined
    );
  }

  return parsed as T;
}
