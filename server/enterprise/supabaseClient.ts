import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let initialized = false;
const pendingBroadcasts = new Set<Promise<void>>();

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
  authEnabled: boolean;
  realtimeEnabled: boolean;
}

export function isSupabaseConfigured(): boolean {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return (
    url.length > 0 &&
    serviceKey.length > 0 &&
    /^https?:\/\//i.test(url) &&
    !url.includes('MY_SUPABASE')
  );
}

/**
 * Returns ONLY public, browser-safe Supabase settings (URL + Anon Key).
 * Never exposes SUPABASE_SERVICE_ROLE_KEY.
 */
export function getSupabasePublicConfig(): SupabasePublicConfig {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const validUrl =
    url.length > 0 && /^https?:\/\//i.test(url) && !url.includes('MY_SUPABASE');
  const validAnon = anonKey.length > 20 && !anonKey.includes('MY_SUPABASE');
  const ready = validUrl && validAnon;
  return {
    url: ready ? url : '',
    anonKey: ready ? anonKey : '',
    authEnabled: ready,
    realtimeEnabled: ready && isSupabaseConfigured(),
  };
}

/**
 * Lazily returns a server-side Supabase client configured with the Service Role Key.
 * Returns null if SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not yet provided,
 * allowing zero-downtime fallback to the server's built-in persistent engine.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!initialized) {
    const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    cachedClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    initialized = true;
  }
  return cachedClient;
}

/**
 * Publishes a sanitized realtime broadcast message to Supabase Realtime over HTTP REST
 * so Vercel Serverless Functions can push instant updates to all connected clients
 * while keeping every PostgreSQL table locked behind strict RLS.
 */
export function publishSupabaseRealtimeBroadcast(
  topic: string,
  event: string,
  payload: unknown
): void {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceKey) return;

  const task = (async () => {
    const ch = sb.channel(topic);
    try {
      await ch.httpSend(event, payload as Record<string, unknown>, {
        timeout: 3500,
      });
    } catch {
      // Fallback to batch broadcast REST API for older Realtime server versions
      try {
        await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
          method: 'POST',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messages: [
              {
                topic,
                event,
                payload,
              },
            ],
          }),
          signal: AbortSignal.timeout(3500),
        });
      } catch {
        // Non-blocking: clients reconcile via HTTP on reconnect
      }
    } finally {
      try {
        await sb.removeChannel(ch);
      } catch {
        // Ignore cleanup failure
      }
    }
  })();

  pendingBroadcasts.add(task);
  void task.finally(() => {
    pendingBroadcasts.delete(task);
  });
}

/**
 * Ensures in-flight Supabase Realtime HTTP broadcasts finish before a Vercel
 * Serverless invocation freezes after sending its HTTP response.
 */
export async function flushPendingSupabaseBroadcasts(
  timeoutMs = 500
): Promise<void> {
  if (pendingBroadcasts.size === 0) return;
  const snapshot = Array.from(pendingBroadcasts);
  await Promise.race([
    Promise.allSettled(snapshot).then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}
