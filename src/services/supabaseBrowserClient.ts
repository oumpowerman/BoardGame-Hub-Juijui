import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { setLegacyFirebaseEnabledHint } from './legacyFirebaseLoader';

export interface BrowserSupabaseConfig {
  url: string;
  anonKey: string;
  authEnabled: boolean;
  realtimeEnabled: boolean;
  realtimeMode: 'supabase-realtime' | 'local-ws' | 'polling';
  wsEnabled: boolean;
  legacyFirebaseEnabled: boolean;
}

export interface ActiveSupabaseAuthSession {
  accessToken: string;
  uid: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfig: BrowserSupabaseConfig | null = null;
let configLoadPromise: Promise<BrowserSupabaseConfig> | null = null;
const memoryStorageFallback = new Map<string, string>();

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function getSafeAuthStorage() {
  return {
    getItem(key: string): string | null {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage.getItem(key);
        }
      } catch {
        // Ignore restricted third-party iframe storage errors
      }
      return memoryStorageFallback.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      memoryStorageFallback.set(key, value);
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore restricted third-party iframe storage errors
      }
    },
    removeItem(key: string): void {
      memoryStorageFallback.delete(key);
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore restricted third-party iframe storage errors
      }
    },
  };
}

function readEnvSupabaseConfig(): { url: string; anonKey: string } {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const validUrl = url.length > 0 && /^https?:\/\//i.test(url);
  const validKey = anonKey.length > 20;
  return {
    url: validUrl ? url : '',
    anonKey: validKey ? anonKey : '',
  };
}

export async function loadBrowserSupabaseConfig(
  force = false
): Promise<BrowserSupabaseConfig> {
  if (!force && cachedConfig) return cachedConfig;
  if (!force && configLoadPromise) return configLoadPromise;

  configLoadPromise = (async () => {
    const envCfg = readEnvSupabaseConfig();
    let url = envCfg.url;
    let anonKey = envCfg.anonKey;
    let authEnabled = Boolean(url && anonKey);
    let realtimeEnabled = Boolean(url && anonKey);
    let wsEnabled = false;
    let realtimeMode: 'supabase-realtime' | 'local-ws' | 'polling' = realtimeEnabled
      ? 'supabase-realtime'
      : 'polling';
    let legacyFirebaseEnabled =
      String(import.meta.env.VITE_DISABLE_LEGACY_FIREBASE || '').toLowerCase() !==
      'true';

    if (typeof window !== 'undefined') {
      try {
        const resp = await fetch(
          force ? '/api/enterprise/status?force=1' : '/api/enterprise/status',
          force ? { cache: 'no-store' } : undefined
        );
        if (resp.ok) {
          const data = (await resp.json()) as {
            wsEnabled?: boolean;
            realtimeMode?: 'supabase-realtime' | 'local-ws' | 'polling';
            legacyFirebaseEnabled?: boolean;
            supabase?: {
              url?: string;
              anonKey?: string;
              authEnabled?: boolean;
              realtimeEnabled?: boolean;
            };
          };
          wsEnabled = data.wsEnabled === true;
          if (typeof data.legacyFirebaseEnabled === 'boolean') {
            legacyFirebaseEnabled = data.legacyFirebaseEnabled;
          }
          if (data.supabase?.url && data.supabase?.anonKey) {
            url = data.supabase.url;
            anonKey = data.supabase.anonKey;
            authEnabled = Boolean(data.supabase.authEnabled);
            realtimeEnabled = Boolean(data.supabase.realtimeEnabled);
          }
          if (data.realtimeMode) {
            realtimeMode = data.realtimeMode;
          } else {
            realtimeMode = realtimeEnabled
              ? 'supabase-realtime'
              : wsEnabled
              ? 'local-ws'
              : 'polling';
          }
        }
      } catch {
        // Keep Vite env fallback
      }
    }

    setLegacyFirebaseEnabledHint(legacyFirebaseEnabled);

    const resolved: BrowserSupabaseConfig = {
      url,
      anonKey,
      authEnabled,
      realtimeEnabled,
      realtimeMode,
      wsEnabled,
      legacyFirebaseEnabled,
    };
    cachedConfig = resolved;
    return resolved;
  })().finally(() => {
    configLoadPromise = null;
  });

  return configLoadPromise;
}

export function getCachedSupabaseBrowserClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const envCfg = readEnvSupabaseConfig();
  if (envCfg.url && envCfg.anonKey) {
    cachedClient = createClient(envCfg.url, envCfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: getSafeAuthStorage(),
      },
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    });
    return cachedClient;
  }
  return null;
}

export async function getSupabaseBrowserClient(): Promise<SupabaseClient | null> {
  if (cachedClient) return cachedClient;
  const cfg = await loadBrowserSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: getSafeAuthStorage(),
      },
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    });
  }
  return cachedClient;
}

export async function getActiveSupabaseSession(): Promise<ActiveSupabaseAuthSession | null> {
  const sb = await getSupabaseBrowserClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb.auth.getSession();
    if (error || !data.session?.access_token || !data.session.user?.id) {
      return null;
    }
    const user = data.session.user;
    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    return {
      accessToken: data.session.access_token,
      uid: user.id,
      email: user.email || null,
      displayName:
        typeof meta.full_name === 'string'
          ? meta.full_name
          : typeof meta.name === 'string'
          ? meta.name
          : null,
      avatarUrl:
        typeof meta.avatar_url === 'string'
          ? meta.avatar_url
          : typeof meta.picture === 'string'
          ? meta.picture
          : null,
    };
  } catch {
    return null;
  }
}

export interface GoogleOAuthLaunchResult {
  redirected: boolean;
  url?: string;
}

export async function signInWithSupabaseGoogle(): Promise<GoogleOAuthLaunchResult> {
  const sb = await getSupabaseBrowserClient();
  if (!sb) {
    throw new Error(
      'ยังไม่ได้ตั้งค่า SUPABASE_ANON_KEY สำหรับเข้าสู่ระบบด้วย Google กรุณาเพิ่มค่าใน Vercel Environment Variables หรือใช้รหัส PIN 4 หลักแทน'
    );
  }
  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : undefined;

  const inIframe = isRunningInIframe();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: inIframe,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    throw new Error(error.message || 'ไม่สามารถเชื่อมต่อ Supabase Google Login ได้');
  }

  if (inIframe) {
    if (!data?.url) {
      throw new Error(
        'ไม่สามารถเปิดหน้า Google Login ในกรอบ iframe ได้ กรุณาเปิดแอปในแท็บใหม่หรือใช้ชื่อบัญชี + PIN 4 หลักแทน'
      );
    }
    return { redirected: false, url: data.url };
  }

  return { redirected: true, url: data?.url };
}

export async function signOutSupabaseSession(): Promise<void> {
  const sb = cachedClient || (await getSupabaseBrowserClient().catch(() => null));
  if (!sb) return;
  try {
    await sb.auth.signOut();
  } catch {
    // Ignore sign-out errors
  }
}
