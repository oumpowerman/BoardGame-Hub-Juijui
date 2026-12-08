import { useCallback, useEffect, useState } from 'react';

export type CheeseThiefDisplayMode = '3d' | '2d';

const STORAGE_KEY = 'cheesethief_display_mode_v1';

let cachedWebGLSupport: boolean | null = null;

export function checkWebGLSupport(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGLSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    cachedWebGLSupport = Boolean(gl);
    return cachedWebGLSupport;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

export function useCheeseThief3DMode() {
  const [webglAvailable, setWebglAvailable] = useState<boolean>(() =>
    checkWebGLSupport()
  );

  const [displayMode, setDisplayModeState] = useState<CheeseThiefDisplayMode>(
    () => {
      if (!checkWebGLSupport()) return '2d';
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === '2d' || stored === '3d') return stored;
      } catch {
        // Ignore storage read errors in private browsing
      }
      // Default to 3D on mobile/phone play as requested by the user
      return '3d';
    }
  );

  useEffect(() => {
    const ok = checkWebGLSupport();
    setWebglAvailable(ok);
    if (!ok) setDisplayModeState('2d');
  }, []);

  const setDisplayMode = useCallback(
    (nextMode: CheeseThiefDisplayMode) => {
      if (nextMode === '3d' && !webglAvailable) return;
      setDisplayModeState(nextMode);
      try {
        window.localStorage.setItem(STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage write errors
      }
    },
    [webglAvailable]
  );

  const handleWebGLFallback = useCallback(() => {
    setDisplayModeState('2d');
  }, []);

  return {
    displayMode,
    is3DEnabled: displayMode === '3d' && webglAvailable,
    webglAvailable,
    setDisplayMode,
    handleWebGLFallback,
  };
}
