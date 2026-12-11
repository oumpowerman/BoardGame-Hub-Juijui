import {
  ACTIVE_ROOM_SESSION_CHANGED_EVENT,
  hasActiveRoomSession,
} from './activeRoomPersistence';
import { computeJitterMs } from './sharedWifiThrottle';

export const AUTO_UPDATE_RELOAD_STORAGE_KEY = 'tn_auto_reloaded_version';
export const CHUNK_RECOVERY_TIMESTAMP_KEY = 'tn_chunk_recovery_at';
const CHUNK_RECOVERY_COOLDOWN_MS = 30_000;

export interface VersionManifestPayload {
  version?: string;
  builtAt?: string;
}

export function shouldReloadForRemoteVersion(
  currentVersion: string,
  remoteVersion: string | null | undefined,
  alreadyReloadedVersion: string | null | undefined
): boolean {
  const cur = String(currentVersion || '').trim();
  const rem = String(remoteVersion || '').trim();
  const prev = String(alreadyReloadedVersion || '').trim();
  if (!cur || !rem) return false;
  if (cur === rem) return false;
  if (prev && prev === rem) return false;
  return true;
}

export async function fetchLatestRemoteVersion(
  fetcher: typeof fetch = fetch
): Promise<string | null> {
  try {
    const resp = await fetcher(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as VersionManifestPayload | null;
    const version = typeof data?.version === 'string' ? data.version.trim() : '';
    return version || null;
  } catch {
    return null;
  }
}

async function clearRuntimeCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await window.caches.keys();
    await Promise.all(keys.map((key) => window.caches.delete(key)));
  } catch {
    // Ignore Cache Storage permission errors in private browsing
  }
}

async function unregisterAllServiceWorkers(): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    typeof navigator.serviceWorker.getRegistrations !== 'function'
  ) {
    return;
  }
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((reg) => reg.unregister().catch(() => false)));
  } catch {
    // Ignore SW permission errors in restricted/private contexts
  }
}

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
      ? error
      : String(error || '');
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('chunkloaderror') ||
    lower.includes('unable to preload css') ||
    lower.includes('expected a javascript-or-wasm module script')
  );
}

/**
 * Clears all PWA runtime/precache storage and unregisters stale Service Workers
 * before performing a clean reload so clients fetch fresh index.html and JS chunks.
 */
export async function clearPwaCachesAndReload(): Promise<void> {
  if (typeof window === 'undefined') return;
  await Promise.allSettled([
    clearRuntimeCaches(),
    unregisterAllServiceWorkers(),
  ]);
  window.location.reload();
}

/**
 * Automatically clears PWA caches and reloads once (guarded by a 30s cooldown)
 * when a lazy-loaded route chunk fails to load after a fresh Vercel deployment.
 */
export function attemptAutoRecoverChunkError(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const lastAttemptRaw = window.sessionStorage.getItem(
      CHUNK_RECOVERY_TIMESTAMP_KEY
    );
    const lastAttempt = lastAttemptRaw ? Number(lastAttemptRaw) : 0;
    if (
      Number.isFinite(lastAttempt) &&
      lastAttempt > 0 &&
      Date.now() - lastAttempt < CHUNK_RECOVERY_COOLDOWN_MS
    ) {
      return false;
    }
    window.sessionStorage.setItem(
      CHUNK_RECOVERY_TIMESTAMP_KEY,
      String(Date.now())
    );
  } catch {
    // Proceed even if sessionStorage is restricted
  }

  showUpdatingToast('กำลังล้างแคชและโหลดหน้าเวอร์ชันล่าสุด...');
  void clearPwaCachesAndReload();
  return true;
}

export function shouldDeferAutoReload(isInActiveGameRoom: boolean): boolean {
  return Boolean(isInActiveGameRoom);
}

function removeUpdateBanner(): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('tn-auto-update-banner');
  if (existing) {
    existing.remove();
  }
}

function showUpdatingToast(
  message: string = 'พบเวอร์ชันใหม่ กำลังอัปเดตหน้าเว็บ...'
): void {
  if (typeof document === 'undefined') return;
  removeUpdateBanner();

  const banner = document.createElement('div');
  banner.id = 'tn-auto-update-banner';
  banner.setAttribute('role', 'status');
  banner.className =
    'fixed bottom-4 right-4 z-[9999] flex items-center gap-2.5 rounded-xl border border-amber-300 bg-stone-900 px-4 py-3 text-xs font-semibold text-amber-50 shadow-xl';

  const dot = document.createElement('span');
  dot.className = 'inline-block h-2 w-2 rounded-full bg-amber-400 animate-pulse';

  const text = document.createElement('span');
  text.setAttribute('data-update-label', 'true');
  text.textContent = message;

  banner.appendChild(dot);
  banner.appendChild(text);
  document.body.appendChild(banner);
}

function showDeferredUpdatePrompt(
  onApplyNow: () => void,
  onDismiss: () => void
): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('tn-auto-update-banner')?.dataset.mode === 'deferred') {
    return;
  }
  removeUpdateBanner();

  const banner = document.createElement('div');
  banner.id = 'tn-auto-update-banner';
  banner.dataset.mode = 'deferred';
  banner.setAttribute('role', 'status');
  banner.className =
    'fixed bottom-4 right-4 z-[9999] flex flex-wrap items-center gap-2.5 rounded-xl border border-amber-300/80 bg-stone-900/95 px-4 py-3 text-xs text-amber-50 shadow-xl max-w-[calc(100vw-2rem)]';

  const dot = document.createElement('span');
  dot.className = 'inline-block h-2 w-2 shrink-0 rounded-full bg-amber-400';

  const text = document.createElement('span');
  text.className = 'font-medium text-amber-50';
  text.textContent = 'มีเวอร์ชันใหม่พร้อมใช้งาน (รออัปเดตหลังจบเกม)';

  const actions = document.createElement('div');
  actions.className = 'flex items-center gap-1.5 ml-auto';

  const applyBtn = document.createElement('button');
  applyBtn.type = 'button';
  applyBtn.className =
    'px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-[11px] cursor-pointer transition-colors';
  applyBtn.textContent = 'อัปเดตเลย';
  applyBtn.addEventListener('click', () => {
    onApplyNow();
  });

  const laterBtn = document.createElement('button');
  laterBtn.type = 'button';
  laterBtn.className =
    'px-2 py-1 rounded-lg border border-stone-600 hover:bg-stone-800 text-stone-300 font-semibold text-[11px] cursor-pointer transition-colors';
  laterBtn.textContent = 'ไว้ทีหลัง';
  laterBtn.addEventListener('click', () => {
    removeUpdateBanner();
    onDismiss();
  });

  actions.appendChild(applyBtn);
  actions.appendChild(laterBtn);
  banner.appendChild(dot);
  banner.appendChild(text);
  banner.appendChild(actions);
  document.body.appendChild(banner);
}

let updaterStarted = false;

export function startAppAutoUpdater(): void {
  if (updaterStarted || typeof window === 'undefined') return;
  updaterStarted = true;

  // Avoid interrupting local Vite dev sessions
  if (import.meta.env.DEV) return;

  const currentVersion =
    typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';
  const POLL_INTERVAL_MS = 5 * 60_000; // 5 minutes to avoid shared-WiFi polling spikes
  const MIN_CHECK_GAP_MS = 60_000;

  let lastCheckAt = 0;
  let isReloading = false;
  let pendingUpdateVersion: string | null = null;
  let userDismissedDeferredPrompt = false;
  let swRegistration: ServiceWorkerRegistration | undefined;
  let triggerSwReload: ((reloadPage?: boolean) => Promise<void>) | null = null;

  const applyUpdateAndReload = async (targetVersion: string, jitterMaxMs = 0) => {
    if (isReloading) return;
    isReloading = true;

    try {
      window.sessionStorage.setItem(AUTO_UPDATE_RELOAD_STORAGE_KEY, targetVersion);
    } catch {
      // Ignore storage quota / private mode
    }

    showUpdatingToast();
    const spreadDelayMs = jitterMaxMs > 0 ? computeJitterMs(450, jitterMaxMs) : 650;
    await clearRuntimeCaches();

    window.setTimeout(() => {
      if (triggerSwReload) {
        void triggerSwReload(true).finally(() => {
          window.location.reload();
        });
      } else {
        window.location.reload();
      }
    }, spreadDelayMs);
  };

  const handleDetectedUpdate = (targetVersion: string) => {
    if (isReloading) return;
    pendingUpdateVersion = targetVersion;

    if (shouldDeferAutoReload(hasActiveRoomSession())) {
      if (!userDismissedDeferredPrompt) {
        showDeferredUpdatePrompt(
          () => {
            void applyUpdateAndReload(targetVersion, 0);
          },
          () => {
            userDismissedDeferredPrompt = true;
          }
        );
      }
      return;
    }

    // Spread lobby reloads across 0.45–5.5s so 10–30 devices on 1 Wi-Fi don't burst together
    void applyUpdateAndReload(targetVersion, 5_500);
  };

  const checkForNewVersion = async (force = false) => {
    if (isReloading) return;
    const now = Date.now();
    if (!force && now - lastCheckAt < MIN_CHECK_GAP_MS) return;
    lastCheckAt = now;

    if (swRegistration) {
      void swRegistration.update().catch(() => undefined);
    }

    const remoteVersion = await fetchLatestRemoteVersion();
    let alreadyReloaded: string | null = null;
    try {
      alreadyReloaded = window.sessionStorage.getItem(
        AUTO_UPDATE_RELOAD_STORAGE_KEY
      );
    } catch {
      alreadyReloaded = null;
    }

    if (shouldReloadForRemoteVersion(currentVersion, remoteVersion, alreadyReloaded)) {
      handleDetectedUpdate(remoteVersion!);
    }
  };

  // Register Vite PWA Service Worker with active-game-safe update hook
  void import('virtual:pwa-register')
    .then(({ registerSW }) => {
      triggerSwReload = registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          swRegistration = registration;
        },
        onNeedRefresh() {
          handleDetectedUpdate(`sw-${Date.now()}`);
        },
      });
    })
    .catch(() => {
      // Proceed with /version.json polling even if SW is unavailable
    });

  // When a player exits an active game room and a deferred update is waiting, apply smoothly
  window.addEventListener(ACTIVE_ROOM_SESSION_CHANGED_EVENT, () => {
    if (
      pendingUpdateVersion &&
      !userDismissedDeferredPrompt &&
      !hasActiveRoomSession()
    ) {
      const target = pendingUpdateVersion;
      window.setTimeout(() => {
        if (!hasActiveRoomSession() && !isReloading) {
          void applyUpdateAndReload(target, 2_500);
        }
      }, 1_000);
    }
  });

  // Check periodically with random jitter so devices on shared Wi-Fi stay desynchronized
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          void checkForNewVersion(false);
        }
      }, computeJitterMs(0, 30_000));
    }
  }, POLL_INTERVAL_MS);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          void checkForNewVersion(false);
        }
      }, computeJitterMs(800, 4_000));
    }
  });

  window.addEventListener('online', () => {
    window.setTimeout(() => {
      void checkForNewVersion(false);
    }, computeJitterMs(1_000, 5_000));
  });

  // Auto-recover immediately when Vite fails to preload a stale chunk after a new deploy
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    attemptAutoRecoverChunkError();
  });

  // Staggered initial check (8–45s after mount) so 15 phones scanning QR simultaneously don't spike
  window.setTimeout(() => {
    void checkForNewVersion(true);
  }, computeJitterMs(8_000, 45_000));
}
