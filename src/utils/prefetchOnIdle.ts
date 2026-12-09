/**
 * Schedules background module prefetching during browser idle time so lazy-loaded
 * 3D cutscenes and modals open instantly once a player enters a game room.
 */
const prefetchedKeys = new Set<string>();

type IdleWindow = Window & {
  requestIdleCallback?: (
    cb: () => void,
    options?: { timeout: number }
  ) => number;
  cancelIdleCallback?: (id: number) => void;
};

export function prefetchOnIdle(
  key: string,
  loaders: Array<() => Promise<unknown>>,
  delayMs = 900
): () => void {
  if (typeof window === 'undefined' || prefetchedKeys.has(key)) {
    return () => undefined;
  }

  let cancelled = false;
  let timerId = 0;
  let idleId = 0;
  const win = window as IdleWindow;

  const runLoaders = () => {
    if (cancelled || prefetchedKeys.has(key)) return;
    prefetchedKeys.add(key);
    for (const load of loaders) {
      void load().catch(() => {
        // Allow retry later if transient network error occurred
        prefetchedKeys.delete(key);
      });
    }
  };

  timerId = window.setTimeout(() => {
    if (cancelled) return;
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(runLoaders, { timeout: 2500 });
    } else {
      runLoaders();
    }
  }, delayMs);

  return () => {
    cancelled = true;
    if (timerId) window.clearTimeout(timerId);
    if (idleId && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleId);
    }
  };
}
