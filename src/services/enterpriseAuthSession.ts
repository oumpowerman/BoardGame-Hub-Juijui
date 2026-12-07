import { auth } from '../firebase/config';

// Held strictly in JS memory (never localStorage/sessionStorage)
let inMemoryEnterpriseToken: string | null = null;

export interface EnterpriseServerStatus {
  databaseMode: 'supabase-postgres' | 'hybrid-local';
  schemaV2Ready?: boolean;
  wsEnabled: boolean;
  pinAuth: {
    pinManagedByEnv: boolean;
    hasPinConfigured: boolean;
    requiresInitialClaim: boolean;
  };
}

export function setInMemoryEnterpriseToken(token: string | null): void {
  inMemoryEnterpriseToken = token;
}

export function hasInMemoryEnterpriseToken(): boolean {
  return Boolean(inMemoryEnterpriseToken);
}

export function clearInMemoryEnterpriseToken(): void {
  inMemoryEnterpriseToken = null;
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
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    }
  } catch {
    // Proceed unauthenticated if Firebase user token unavailable
  }

  return headers;
}

export async function enterpriseFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const authHeaders = await getEnterpriseAuthHeaders();
  const res = await fetch(path, {
    ...options,
    headers: {
      ...authHeaders,
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { error: text };
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string; message?: string; requiresInitialClaim?: boolean } | null;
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
  uid: string;
  accountName: string;
  email?: string;
  avatarUrl?: string;
}): Promise<{ token: string; isSuperAdmin: boolean } | null> {
  try {
    let firebaseIdToken: string | undefined;
    if (auth.currentUser) {
      firebaseIdToken = await auth.currentUser.getIdToken().catch(() => undefined);
    }
    const res = await enterpriseFetch<{
      token: string;
      isSuperAdmin: boolean;
    }>('/api/enterprise/auth/session', {
      method: 'POST',
      body: JSON.stringify({
        firebaseIdToken,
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
  error?: string;
  profile?: { uid: string; email?: string; accountName: string };
}> {
  try {
    const res = await enterpriseFetch<{
      ok: boolean;
      token: string;
      profile: { uid: string; email?: string; accountName: string };
    }>('/api/enterprise/auth/admin-pin', {
      method: 'POST',
      body: JSON.stringify({ email, pin }),
    });
    if (res.token) {
      setInMemoryEnterpriseToken(res.token);
    }
    return { ok: true, profile: res.profile };
  } catch (err) {
    const e = err as Error & { data?: { requiresInitialClaim?: boolean } };
    return {
      ok: false,
      requiresInitialClaim: Boolean(e.data?.requiresInitialClaim),
      error: e.message || 'เข้าสู่ระบบ Super Admin ไม่สำเร็จ',
    };
  }
}

export async function claimSuperAdminPinServer(
  email: string,
  pin: string
): Promise<{
  ok: boolean;
  error?: string;
  profile?: { uid: string; email?: string; accountName: string };
}> {
  try {
    const res = await enterpriseFetch<{
      ok: boolean;
      token: string;
      profile: { uid: string; email?: string; accountName: string };
    }>('/api/enterprise/auth/admin-pin/claim', {
      method: 'POST',
      body: JSON.stringify({ email, pin }),
    });
    if (res.token) {
      setInMemoryEnterpriseToken(res.token);
    }
    return { ok: true, profile: res.profile };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'ตั้งรหัส PIN ไม่สำเร็จ',
    };
  }
}
