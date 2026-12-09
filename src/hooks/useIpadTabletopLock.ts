import React, { useCallback, useEffect, useState } from 'react';

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export function detectStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as NavigatorWithStandalone;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    nav.standalone === true
  );
}

export function detectIOSOrIpadOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return (
    /iphone|ipad|ipod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1)
  );
}

function getActiveFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as WebkitDocument;
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

export function useBrowserFullscreen() {
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState<boolean>(() =>
    Boolean(getActiveFullscreenElement())
  );
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    detectStandaloneDisplayMode()
  );
  const [isIOSOrIpadOS] = useState<boolean>(() => detectIOSOrIpadOS());

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const handleFullscreenChange = () => {
      setIsBrowserFullscreen(Boolean(getActiveFullscreenElement()));
    };
    const mqStandalone = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = () => {
      setIsStandalone(detectStandaloneDisplayMode());
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    mqStandalone.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener(
        'webkitfullscreenchange',
        handleFullscreenChange
      );
      mqStandalone.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const supportsBrowserFullscreen =
    typeof document !== 'undefined' &&
    Boolean(
      document.documentElement.requestFullscreen ||
        (document.documentElement as WebkitElement).webkitRequestFullscreen
    );

  const toggleBrowserFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return;
    const doc = document as WebkitDocument;
    const rootEl = document.documentElement as WebkitElement;

    try {
      if (!getActiveFullscreenElement()) {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        }
      } else if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } catch {
      setIsBrowserFullscreen((prev) => !prev);
    }
  }, []);

  return {
    isBrowserFullscreen,
    isStandalone,
    isIOSOrIpadOS,
    supportsBrowserFullscreen,
    toggleBrowserFullscreen,
  };
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/**
 * Locks html/body scrolling, prevents iPadOS Safari rubber-band bounce & swipe-down
 * fullscreen dismissal via native non-passive touch listeners, blocks browser-level
 * pinch zoom, and maintains Screen Wake Lock while the iPad tabletop board is active.
 */
export function useIpadTabletopLock(
  containerRef: React.RefObject<HTMLDivElement | null>
) {
  const [isWakeLockActive, setIsWakeLockActive] = useState<boolean>(false);

  // 1. Lock html/body viewport & restore scroll position cleanly on exit
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const prevScrollY = window.scrollY;
    const htmlEl = document.documentElement;
    const bodyEl = document.body;

    htmlEl.classList.add('ipad-tabletop-locked');
    bodyEl.classList.add('ipad-tabletop-locked');

    return () => {
      htmlEl.classList.remove('ipad-tabletop-locked');
      bodyEl.classList.remove('ipad-tabletop-locked');
      window.scrollTo(0, prevScrollY);
    };
  }, []);

  // 2. Native non-passive touchmove & Safari gesture guard
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let startY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        startY = e.touches[0].clientY;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isEditableTarget(e.target)) return;

      // Always block multi-touch page zoom/gestures (3D arenas handle their own pointer pinch)
      if (e.touches.length > 1) {
        e.preventDefault();
        return;
      }

      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      const scrollableHost = targetEl?.closest<HTMLElement>(
        '[data-ipad-scrollable="true"]'
      );

      if (!scrollableHost) {
        e.preventDefault();
        return;
      }

      const currentY = e.touches[0]?.clientY ?? startY;
      const deltaY = currentY - startY;
      const atTop = scrollableHost.scrollTop <= 0;
      const atBottom =
        scrollableHost.scrollTop + scrollableHost.clientHeight >=
        scrollableHost.scrollHeight - 1;
      const canScrollVertically =
        scrollableHost.scrollHeight > scrollableHost.clientHeight + 1;

      if (!canScrollVertically || (atTop && deltaY > 0) || (atBottom && deltaY < 0)) {
        e.preventDefault();
      }
    };

    const preventSafariGesture = (e: Event) => {
      e.preventDefault();
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('gesturestart', preventSafariGesture, { passive: false });
    el.addEventListener('gesturechange', preventSafariGesture, { passive: false });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('gesturestart', preventSafariGesture);
      el.removeEventListener('gesturechange', preventSafariGesture);
    };
  }, [containerRef]);

  // 3. Screen Wake Lock so the iPad screen never dims or sleeps mid-game
  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      typeof document === 'undefined' ||
      !('wakeLock' in navigator) ||
      !navigator.wakeLock
    ) {
      return;
    }

    let sentinel: WakeLockSentinel | null = null;
    let isCancelled = false;

    const acquireWakeLock = async () => {
      if (isCancelled || document.visibilityState !== 'visible') return;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (isCancelled) {
          void lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
        setIsWakeLockActive(true);
        lock.addEventListener('release', () => {
          if (!isCancelled) setIsWakeLockActive(false);
        });
      } catch {
        if (!isCancelled) setIsWakeLockActive(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };

    void acquireWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      setIsWakeLockActive(false);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => {});
      }
    };
  }, []);

  return { isWakeLockActive };
}
