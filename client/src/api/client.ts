import { ApiClientError, isApiErrorEnvelope } from '../utils/errors';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const LOCK_KEY = 'queuecare_refresh_lock';
const CHANNEL_NAME = 'queuecare_auth';

let inMemoryToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;
let onTokenRefreshed: ((token: string) => void) | null = null;
let onRemoteLogout: (() => void) | null = null;

type AuthBroadcastMessage =
  | { type: 'TOKEN_REFRESHED'; accessToken: string }
  | { type: 'LOGOUT' };

const authChannel: BroadcastChannel | null =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel(CHANNEL_NAME)
    : null;

if (authChannel) {
  authChannel.onmessage = (event: MessageEvent<AuthBroadcastMessage>) => {
    const msg = event.data;
    if (!msg) return;
    if (msg.type === 'TOKEN_REFRESHED' && msg.accessToken) {
      inMemoryToken = msg.accessToken;
      onTokenRefreshed?.(msg.accessToken);
    } else if (msg.type === 'LOGOUT') {
      inMemoryToken = null;
      onRemoteLogout?.();
    }
  };
}

export function setAccessToken(token: string | null) {
  inMemoryToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryToken;
}

export function setOnSessionExpired(handler: (() => void) | null) {
  onSessionExpired = handler;
}

export function setOnTokenRefreshed(handler: ((token: string) => void) | null) {
  onTokenRefreshed = handler;
}

export function setOnRemoteLogout(handler: (() => void) | null) {
  onRemoteLogout = handler;
}

export function broadcastLogout() {
  authChannel?.postMessage({ type: 'LOGOUT' } satisfies AuthBroadcastMessage);
}

export function broadcastToken(accessToken: string) {
  authChannel?.postMessage({ type: 'TOKEN_REFRESHED', accessToken } satisfies AuthBroadcastMessage);
}

export function apiUrl(path: string): string {
  return `${BASE_URL}${path}`;
}

function waitForRemoteTokenOrLockRelease(maxWaitMs = 4000): Promise<string | null> {
  return new Promise(resolve => {
    const started = Date.now();
    const initialToken = inMemoryToken;

    const cleanup = () => {
      window.clearInterval(poll);
      authChannel?.removeEventListener('message', onMsg);
    };

    const onMsg = (event: MessageEvent<AuthBroadcastMessage>) => {
      if (event.data?.type === 'TOKEN_REFRESHED' && event.data.accessToken) {
        cleanup();
        resolve(event.data.accessToken);
      } else if (event.data?.type === 'LOGOUT') {
        cleanup();
        resolve(null);
      }
    };

    authChannel?.addEventListener('message', onMsg);

    const poll = window.setInterval(() => {
      if (inMemoryToken && inMemoryToken !== initialToken) {
        cleanup();
        resolve(inMemoryToken);
        return;
      }
      const lockRaw = (() => {
        try {
          return window.localStorage.getItem(LOCK_KEY);
        } catch {
          return null;
        }
      })();
      const lockExpires = lockRaw ? Number(lockRaw) : 0;
      if (!lockRaw || Number.isNaN(lockExpires) || Date.now() > lockExpires || Date.now() - started > maxWaitMs) {
        cleanup();
        resolve(null);
      }
    }, 60);
  });
}

async function performHttpRefresh(): Promise<string | null> {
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
  onTokenRefreshed?.(data.accessToken);
  broadcastToken(data.accessToken);
  return data.accessToken;
}

/** Single-flight refresh across both concurrent in-tab requests and multiple browser tabs. */
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const myLockUntil = String(Date.now() + 5000);
    let acquiredLock = false;

    try {
      const existingRaw = window.localStorage.getItem(LOCK_KEY);
      const existingUntil = existingRaw ? Number(existingRaw) : 0;
      if (existingRaw && !Number.isNaN(existingUntil) && existingUntil > Date.now()) {
        const remoteToken = await waitForRemoteTokenOrLockRelease();
        if (remoteToken) return remoteToken;
      }
      window.localStorage.setItem(LOCK_KEY, myLockUntil);
      acquiredLock = true;
    } catch {
      // localStorage unavailable; proceed with in-tab single-flight
    }

    try {
      return await performHttpRefresh();
    } catch {
      return null;
    } finally {
      if (acquiredLock) {
        try {
          if (window.localStorage.getItem(LOCK_KEY) === myLockUntil) {
            window.localStorage.removeItem(LOCK_KEY);
          }
        } catch {
          // ignore
        }
      }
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
