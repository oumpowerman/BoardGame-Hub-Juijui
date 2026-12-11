import { useState, useRef, useCallback, useEffect } from 'react';

export interface UseLongPressOptions {
  /**
   * Milliseconds the user must hold still to trigger the long press.
   * Default: 650ms.
   */
  thresholdMs?: number;
  /**
   * Pixel distance tolerance before cancelling long press (e.g. user is scrolling).
   * Default: 10px.
   */
  moveThresholdPx?: number;
  /**
   * Callback fired when the threshold is reached.
   */
  onLongPress: () => void;
  /**
   * Optional callback fired when released before the threshold (standard tap/click).
   */
  onClick?: () => void;
  /**
   * Disable the long press detector.
   */
  disabled?: boolean;
}

export interface UseLongPressResult {
  isPressing: boolean;
  progress: number; // 0.0 to 1.0
  hasLongPressed: boolean;
  handlers: {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerMove: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
    onPointerCancel: (e: React.PointerEvent) => void;
    onContextMenu: (e: React.MouseEvent) => void;
  };
  reset: () => void;
}

export function useLongPress({
  thresholdMs = 650,
  moveThresholdPx = 10,
  onLongPress,
  onClick,
  disabled = false,
}: UseLongPressOptions): UseLongPressResult {
  const [isPressing, setIsPressing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [hasLongPressed, setHasLongPressed] = useState(false);

  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const didTriggerRef = useRef<boolean>(false);
  const onLongPressRef = useRef(onLongPress);
  const onClickRef = useRef(onClick);

  useEffect(() => {
    onLongPressRef.current = onLongPress;
    onClickRef.current = onClick;
  }, [onLongPress, onClick]);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setIsPressing(false);
    setProgress(0);
    startPointRef.current = null;
  }, []);

  const reset = useCallback(() => {
    cleanup();
    didTriggerRef.current = false;
    setHasLongPressed(false);
  }, [cleanup]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  const updateProgress = useCallback(() => {
    if (!startTimeRef.current) return;
    const elapsed = performance.now() - startTimeRef.current;
    const currentProgress = Math.min(1, elapsed / thresholdMs);
    setProgress(currentProgress);

    if (currentProgress < 1) {
      animFrameRef.current = requestAnimationFrame(updateProgress);
    }
  }, [thresholdMs]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (disabled || e.button !== 0) return;

      // Reset any previous state
      if (timerRef.current) clearTimeout(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

      didTriggerRef.current = false;
      setHasLongPressed(false);
      startPointRef.current = { x: e.clientX, y: e.clientY };
      startTimeRef.current = performance.now();
      setIsPressing(true);
      setProgress(0);

      // Start progress animation loop
      animFrameRef.current = requestAnimationFrame(updateProgress);

      // Set timeout for threshold completion
      timerRef.current = setTimeout(() => {
        didTriggerRef.current = true;
        setHasLongPressed(true);
        setIsPressing(false);
        setProgress(1);

        if (animFrameRef.current) {
          cancelAnimationFrame(animFrameRef.current);
          animFrameRef.current = null;
        }

        // Haptic feedback if supported on mobile
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(40);
          } catch {
            // Ignore if vibration is blocked by browser policy
          }
        }

        onLongPressRef.current();
      }, thresholdMs);
    },
    [disabled, thresholdMs, updateProgress]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!startPointRef.current || !isPressing) return;

      const deltaX = Math.abs(e.clientX - startPointRef.current.x);
      const deltaY = Math.abs(e.clientY - startPointRef.current.y);
      const distance = Math.hypot(deltaX, deltaY);

      // If user moved finger/mouse past threshold (scrolling), cancel long press
      if (distance > moveThresholdPx) {
        cleanup();
      }
    },
    [isPressing, moveThresholdPx, cleanup]
  );

  const onPointerUp = useCallback(
    (_e: React.PointerEvent) => {
      const wasTriggered = didTriggerRef.current;
      cleanup();

      if (!wasTriggered) {
        // Quick tap: trigger regular click
        if (onClickRef.current) {
          onClickRef.current();
        }
      } else {
        // After long press fired, reset flag after microtask to prevent click pass-through
        setTimeout(() => {
          didTriggerRef.current = false;
          setHasLongPressed(false);
        }, 100);
      }
    },
    [cleanup]
  );

  const onPointerCancel = useCallback(
    (_e: React.PointerEvent) => {
      cleanup();
      didTriggerRef.current = false;
      setHasLongPressed(false);
    },
    [cleanup]
  );

  const onContextMenu = useCallback(
    (e: React.MouseEvent) => {
      // Prevent browser default context menu from interrupting long press
      if (isPressing || didTriggerRef.current) {
        e.preventDefault();
      }
    },
    [isPressing]
  );

  return {
    isPressing,
    progress,
    hasLongPressed,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onContextMenu,
    },
    reset,
  };
}
