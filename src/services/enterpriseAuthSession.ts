import { getActiveSupabaseSession } from './supabaseBrowserClient';
import { computeJitterMs } from '../utils/sharedWifiThrottle';

const SESSION_TOKEN_KEY = 'tabletop_enterprise_session_token';
let rateLimitBackoffUntilMs = 0;

export function isRateLimitOrCheckpointResponse(
  status: number,
  bodyText: string
): boolean {
  if (status === 429 || status === 503) return true;
  if (
    bodyText.includes('Vercel Security Checkpoint') ||
    bodyText.includes('cf-browser-verification')
  ) {
    return true;
  }
  return false;
}

export function getEnterpriseBackoffRemainingMs(now = Date.now()): number {
  return Math.max(0, rateLimitBackoffUntilMs - now);
}

export function resetEnterpriseBackoffForTests(): void {
  rateLimitBackoffUntilMs = 0;
}

function parseRetryAfterMs(headerVal: string | null): number {
  if (!headerVal) return computeJitterMs(2_000, 4_000);
  const seconds = Number(headerVal);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(10_000, Math.max(1_000, Math.round(seconds * 1_000)));
  }
  return computeJitterMs(2_000, 4_000);
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readInitialSessionToken(): string | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

let inMemoryEnterpriseToken: string | null = readInitialSessionToken();

export interface EnterpriseServerStatus {
  databaseMode: 'supabase-postgres' | 'hybrid-local';
  schemaV2Ready?: boolean;
  schemaV3Ready?: boolean;
  wsEnabled: boolean;
  realtimeMode?: 'supabase-realtime' | 'local-ws' | 'polling';
  legacyFirebaseEnabled?: boolean;
  supabase?: {
    url: string;
    anonKey: string;
    authEnabled: boolean;
    realtimeEnabled: boolean;
  };
  pinAuth: {
    pinManagedByEnv: boolean;
    hasPinConfigured: boolean;
    requiresInitialClaim: boolean;
  };
}

export function setInMemoryEnterpriseToken(token: string | null): void {
  inMemoryEnterpriseToken = token;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (token) {
        window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
      } else {
        window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

export function hasInMemoryEnterpriseToken(): boolean {
  return Boolean(inMemoryEnterpriseToken);
}

export function clearInMemoryEnterpriseToken(): void {
  setInMemoryEnterpriseToken(null);
}

export async function getEnterpriseAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (inMemoryEnterpriseToken) {
    headers.Authorization = `Bearer ${inMemoryEnterpriseToken}`;
    return headers;
  }

  try {
    const sbSession = await getActiveSupabaseSession();
    if (sbSession?.accessToken) {
      headers.Authorization = `Bearer ${sbSession.accessToken}`;
    }
  } catch {
    // Proceed unauthenticated if Supabase Auth session is unavailable
  }

  return headers;
}

export async function enterpriseFetch<T>(
  path: string,
  options: RequestInit = {},
  attempt = 0
): Promise<T> {
  const method = String(options.method || 'GET').toUpperCase();
  const isReadRequest = method === 'GET' || method === 'HEAD';

  if (isReadRequest) {
    const waitMs = getEnterpriseBackoffRemainingMs();
    if (waitMs > 0) {
      await sleepMs(Math.min(5_000, waitMs) + computeJitterMs(100, 450));
    }
  }

  const authHeaders = await getEnterpriseAuthHeaders();
  const res = await fetch(path, {
    ...options,
    headers: {
      ...authHeaders,
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  const isCheckpointHtml = text.includes('Vercel Security Checkpoint');

  if (!res.ok && isRateLimitOrCheckpointResponse(res.status, text)) {
    const backoffMs = parseRetryAfterMs(res.headers.get('Retry-After'));
    rateLimitBackoffUntilMs = Math.max(
      rateLimitBackoffUntilMs,
      Date.now() + backoffMs
    );

    if (isReadRequest && !isCheckpointHtml && attempt < 1) {
      await sleepMs(backoffMs + computeJitterMs(150, 500));
      return enterpriseFetch<T>(path, options, attempt + 1);
    }
  }

  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    const trimmed = text.trim();
    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
      if (isCheckpointHtml) {
        parsed = {
          error:
            'ถูกกั้นโดย Vercel Security Checkpoint ชั่วคราว กรุณาเปิดแอปโดยตรงในแท็บใหม่ หรือรอสักครู่แล้วลองใหม่อีกครั้ง',
        };
      } else {
        parsed = { error: `เซิร์ฟเวอร์ตอบกลับผิดพลาด (HTTP ${res.status})` };
      }
    } else {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    const errObj = parsed as {
      error?: string;
      message?: string;
      requiresInitialClaim?: boolean;
    } | null;
    const err = new Error(
      errObj?.error || errObj?.message || `HTTP ${res.status}`
    ) as Error & { status?: number; data?: unknown };
    err.status = res.status;
    err.data = parsed;
    throw err;
  }
  return parsed as T;
}

export async function fetchEnterpriseStatus(
  force = false
): Promise<EnterpriseServerStatus> {
  return enterpriseFetch<EnterpriseServerStatus>(
    force ? '/api/enterprise/status?force=1' : '/api/enterprise/status'
  );
}

export async function exchangeEnterpriseSession(params: {
  uid?: string;
  accountName?: string;
  email?: string;
  avatarUrl?: string;
  supabaseAccessToken?: string;
  firebaseIdToken?: string;
}): Promise<{
  token: string;
  isSuperAdmin: boolean;
  profile?: Record<string, unknown>;
} | null> {
  try {
    let supabaseAccessToken = params.supabaseAccessToken;
    if (!supabaseAccessToken && !params.firebaseIdToken) {
      const sbSession = await getActiveSupabaseSession().catch(() => null);
      if (sbSession?.accessToken) {
        supabaseAccessToken = sbSession.accessToken;
      }
    }

    const res = await enterpriseFetch<{
      token: string;
      isSuperAdmin: boolean;
      profile?: Record<string, unknown>;
    }>('/api/enterprise/auth/session', {
      method: 'POST',
      body: JSON.stringify({
        supabaseAccessToken,
        firebaseIdToken: params.firebaseIdToken,
        uid: params.uid,
        accountName: params.accountName,
        email: params.email,
        avatarUrl: params.avatarUrl,
      }),
    });
    if (res.token) {
      setInMemoryEnterpriseToken(res.token);
    }
    return res;
  } catch {
    return null;
  }
}

export async function loginSuperAdminWithPinServer(
  email: string,
  pin: string
): Promise<{
  ok: boolean;
  requiresInitialClaim?: boolean;
  token?: string;
  error?: string;
}> {
  try {
    const res = await enterpriseFetch<{
      ok: boolean;
      token: string;
      profile: unknown;
    }>('/api/enterprise/auth/admin-pin', {
      method: 'POST',
      body: JSON.stringify({ email, pin }),
    });
    if (res.token) {
      setInMemoryEnterpriseToken(res.token);
    }
    return { ok: true, token: res.token };
  } catch (err) {
    const e = err as Error & { data?: { requiresInitialClaim?: boolean } };
    return {
      ok: false,
      requiresInitialClaim: Boolean(e.data?.requiresInitialClaim),
      error: e.message,
    };
  }
}

export async function claimSuperAdminPinServer(
  email: string,
  pin: string
): Promise<{ ok: boolean; token?: string; error?: string }> {
  try {
    const res = await enterpriseFetch<{ ok: boolean; token: string }>(
      '/api/enterprise/auth/admin-pin/claim',
      {
        method: 'POST',
        body: JSON.stringify({ email, pin }),
      }
    );
    if (res.token) {
      setInMemoryEnterpriseToken(res.token);
    }
    return { ok: true, token: res.token };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'ไม่สามารถตั้งรหัส PIN ได้',
    };
  }
}
