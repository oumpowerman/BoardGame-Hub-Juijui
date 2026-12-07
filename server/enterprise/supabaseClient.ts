import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let initialized = false;

export function isSupabaseConfigured(): boolean {
  const url = (process.env.SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return (
    url.length > 0 &&
    serviceKey.length > 0 &&
    /^https?:\/\//i.test(url) &&
    !url.includes('MY_SUPABASE')
  );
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
    const url = process.env.SUPABASE_URL!.trim();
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
