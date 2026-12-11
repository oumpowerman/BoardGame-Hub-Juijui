import { useEffect } from 'react';

/**
 * Keeps mobile/tablet screens awake while a player is inside an active tabletop game room.
 * Prevents iOS/Android auto-lock disconnects during discussions and avoids mass wake-up
 * reconnect storms when 10–30+ players share one Wi-Fi router.
 * Gracefully no-ops on unsupported browsers or low-power mode rejections.
 */
export function useScreenWakeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const wakeLockApi = navigator.wakeLock;
    if (!wakeLockApi || typeof wakeLockApi.request !== 'function') {
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinel | null = null;

    const releaseCurrent = async () => {
      const current = sentinel;
      sentinel = null;
      if (current && !current.released) {
        try {
          await current.release();
        } catch {
          // Ignore release failures when already released by OS
        }
      }
    };

    const requestLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (sentinel && !sentinel.released) return;
      try {
        const acquired = await wakeLockApi.request('screen');
        if (cancelled) {
          void acquired.release().catch(() => undefined);
          return;
        }
        sentinel = acquired;
      } catch {
        // Silently ignore (battery saver, restricted iframe, or browser policy)
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };

    void requestLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseCurrent();
    };
  }, [enabled]);
}
