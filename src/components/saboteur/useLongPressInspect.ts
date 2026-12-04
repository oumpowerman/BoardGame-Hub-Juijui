import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

interface UseLongPressInspectOptions {
  holdDelayMs?: number;
  moveCancelPx?: number;
}

export interface LongPressCardHandlers {
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

export interface UseLongPressInspectReturn {
  inspectedCardId: string | null;
  dismissInspect: () => void;
  getCardHoldHandlers: (cardId: string) => LongPressCardHandlers;
  consumeLongPressSuppression: () => boolean;
}

/**
 * Press-and-hold card inspection gesture hook.
 * - Opens preview after `holdDelayMs` (default 280ms) if pointer stays within `moveCancelPx` (10px).
 * - Dismisses automatically on any global pointerup / pointercancel / touchend / touchcancel / blur,
 *   guaranteeing the overlay can never get stuck open even if the finger drifts off the card.
 * - Suppresses the trailing click event after a completed long-press so inspecting never mis-selects.
 */
export function useLongPressInspect({
  holdDelayMs = 280,
  moveCancelPx = 10,
}: UseLongPressInspectOptions = {}): UseLongPressInspectReturn {
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const isHoldingRef = useRef<boolean>(false);
  const suppressClickUntilRef = useRef<number>(0);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  }, []);

  const dismissInspect = useCallback(() => {
    clearPendingTimer();
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      suppressClickUntilRef.current = Date.now() + 360;
    }
    setInspectedCardId(null);
  }, [clearPendingTimer]);

  // Global release safety listeners so releasing outside the card hitbox always closes cleanly
  useEffect(() => {
    const handleGlobalRelease = () => {
      if (timerRef.current !== null || isHoldingRef.current) {
        dismissInspect();
      }
    };

    window.addEventListener('pointerup', handleGlobalRelease, { passive: true });
    window.addEventListener('pointercancel', handleGlobalRelease, {
      passive: true,
    });
    window.addEventListener('touchend', handleGlobalRelease, { passive: true });
    window.addEventListener('touchcancel', handleGlobalRelease, {
      passive: true,
    });
    window.addEventListener('blur', handleGlobalRelease);

    return () => {
      clearPendingTimer();
      window.removeEventListener('pointerup', handleGlobalRelease);
      window.removeEventListener('pointercancel', handleGlobalRelease);
      window.removeEventListener('touchend', handleGlobalRelease);
      window.removeEventListener('touchcancel', handleGlobalRelease);
      window.removeEventListener('blur', handleGlobalRelease);
    };
  }, [clearPendingTimer, dismissInspect]);

  const getCardHoldHandlers = useCallback(
    (cardId: string): LongPressCardHandlers => ({
      onPointerDown: (e: React.PointerEvent) => {
        // Ignore secondary mouse buttons (right-click)
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        clearPendingTimer();
        startPosRef.current = { x: e.clientX, y: e.clientY };

        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          isHoldingRef.current = true;
          setInspectedCardId(cardId);
          try {
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
              navigator.vibrate(12);
            }
          } catch {
            // Haptic feedback optional
          }
        }, holdDelayMs);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (timerRef.current === null || !startPosRef.current) return;
        const dx = e.clientX - startPosRef.current.x;
        const dy = e.clientY - startPosRef.current.y;
        if (Math.hypot(dx, dy) > moveCancelPx) {
          clearPendingTimer();
        }
      },
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault();
      },
    }),
    [clearPendingTimer, holdDelayMs, moveCancelPx]
  );

  const consumeLongPressSuppression = useCallback((): boolean => {
    if (isHoldingRef.current) {
      return true;
    }
    if (Date.now() < suppressClickUntilRef.current) {
      suppressClickUntilRef.current = 0;
      return true;
    }
    return false;
  }, []);

  return {
    inspectedCardId,
    dismissInspect,
    getCardHoldHandlers,
    consumeLongPressSuppression,
  };
}
