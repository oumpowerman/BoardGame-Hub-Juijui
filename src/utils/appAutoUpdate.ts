export const AUTO_UPDATE_RELOAD_STORAGE_KEY = 'tn_auto_reloaded_version';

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

function showUpdatingToast(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('tn-auto-update-banner')) return;

  const banner = document.createElement('div');
  banner.id = 'tn-auto-update-banner';
  banner.setAttribute('role', 'status');
  banner.className =
    'fixed bottom-4 right-4 z-[9999] flex items-center gap-2.5 rounded-xl border border-amber-300 bg-stone-900 px-4 py-3 text-xs font-semibold text-amber-50 shadow-xl';

  const dot = document.createElement('span');
  dot.className = 'inline-block h-2 w-2 rounded-full bg-amber-400 animate-pulse';

  const text = document.createElement('span');
  text.textContent = 'พบเวอร์ชันใหม่ กำลังอัปเดตหน้าเว็บ...';

  banner.appendChild(dot);
  banner.appendChild(text);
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
  const POLL_INTERVAL_MS = 60_000;
  const MIN_CHECK_GAP_MS = 15_000;

  let lastCheckAt = 0;
  let isReloading = false;
  let swRegistration: ServiceWorkerRegistration | undefined;
  let triggerSwReload: ((reloadPage?: boolean) => Promise<void>) | null = null;

  const applyUpdateAndReload = async (targetVersion: string) => {
    if (isReloading) return;
    isReloading = true;

    try {
      window.sessionStorage.setItem(AUTO_UPDATE_RELOAD_STORAGE_KEY, targetVersion);
    } catch {
      // Ignore storage quota / private mode
    }

    showUpdatingToast();
    await clearRuntimeCaches();

    window.setTimeout(() => {
      if (triggerSwReload) {
        void triggerSwReload(true).finally(() => {
          window.location.reload();
        });
      } else {
        window.location.reload();
      }
    }, 650);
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
      await applyUpdateAndReload(remoteVersion!);
    }
  };

  // Register Vite PWA Service Worker with auto-update hook
  void import('virtual:pwa-register')
    .then(({ registerSW }) => {
      triggerSwReload = registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          swRegistration = registration;
        },
        onNeedRefresh() {
          void applyUpdateAndReload(`sw-${Date.now()}`);
        },
      });
    })
    .catch(() => {
      // Proceed with /version.json polling even if SW is unavailable
    });

  // Check periodically & when user returns to tab or regains network
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkForNewVersion(false);
    }
  }, POLL_INTERVAL_MS);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForNewVersion(false);
    }
  });

  window.addEventListener('online', () => {
    void checkForNewVersion(true);
  });

  // Initial check shortly after mount
  window.setTimeout(() => {
    void checkForNewVersion(true);
  }, 5000);
}
