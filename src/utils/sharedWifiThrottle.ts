/**
 * Shared-WiFi traffic-smoothing utilities:
 * - In-flight request coalescing + short freshness cache to eliminate duplicate simultaneous fetches
 * - Wake-up resync cooldown & random jitter to spread reconnect bursts across 10–30+ devices on 1 NAT IP
 */

export function computeJitterMs(
  minMs: number,
  maxMs: number,
  rng: () => number = Math.random
): number {
  const low = Math.max(0, Math.floor(minMs));
  const high = Math.max(low, Math.floor(maxMs));
  if (low === high) return low;
  const r = Math.min(0.999999, Math.max(0, rng()));
  return low + Math.floor(r * (high - low + 1));
}

export interface WakeResyncOptions {
  /** Minimum time the tab must have been hidden before visibilitychange triggers a resync (ms). */
  minHiddenMs?: number;
  /** Minimum gap between two wake-up resyncs (ms). */
  cooldownMs?: number;
  /** True when triggered by browser `online` event (bypasses minHiddenMs check). */
  isOnlineEvent?: boolean;
}

export function shouldTriggerWakeResync(
  lastHiddenAt: number,
  lastResyncAt: number,
  now: number,
  options: WakeResyncOptions = {}
): boolean {
  const minHiddenMs = options.minHiddenMs ?? 2_000;
  const cooldownMs = options.cooldownMs ?? 5_000;

  if (lastResyncAt > 0 && now - lastResyncAt < cooldownMs) {
    return false;
  }

  if (options.isOnlineEvent) {
    return true;
  }

  if (lastHiddenAt > 0 && now - lastHiddenAt < minHiddenMs) {
    return false;
  }

  return true;
}

export interface RequestCoalescer<T> {
  run: (
    key: string,
    fetcher: () => Promise<T>,
    options?: { force?: boolean }
  ) => Promise<T>;
  invalidate: (key?: string) => void;
}

export function createRequestCoalescer<T>(
  freshWindowMs: number,
  nowFn: () => number = () => Date.now()
): RequestCoalescer<T> {
  const inFlight = new Map<string, Promise<T>>();
  const recentCache = new Map<string, { value: T; expiresAt: number }>();

  return {
    run(
      key: string,
      fetcher: () => Promise<T>,
      options?: { force?: boolean }
    ): Promise<T> {
      const force = Boolean(options?.force);
      const now = nowFn();

      if (!force) {
        const cached = recentCache.get(key);
        if (cached && cached.expiresAt > now) {
          return Promise.resolve(cached.value);
        }
        const existing = inFlight.get(key);
        if (existing) {
          return existing;
        }
      }

      const promise = fetcher()
        .then((value) => {
          if (freshWindowMs > 0) {
            recentCache.set(key, {
              value,
              expiresAt: nowFn() + freshWindowMs,
            });
          }
          return value;
        })
        .finally(() => {
          if (inFlight.get(key) === promise) {
            inFlight.delete(key);
          }
        });

      inFlight.set(key, promise);
      return promise;
    },

    invalidate(key?: string): void {
      if (key === undefined) {
        recentCache.clear();
        return;
      }
      recentCache.delete(key);
    },
  };
}
