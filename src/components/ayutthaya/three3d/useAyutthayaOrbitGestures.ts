import React, { useCallback, useRef } from 'react';
import * as THREE from 'three';

export interface AyutthayaOrbitState {
  targetAzimuth: number;
  currentAzimuth: number;
  targetPolar: number;
  currentPolar: number;
  targetDist: number;
  currentDist: number;
  targetPanX: number;
  currentPanX: number;
  targetPanZ: number;
  currentPanZ: number;
}

export interface UseAyutthayaOrbitOptions {
  defaultAzimuth?: number;
  defaultPolar?: number;
  defaultDist?: number;
  minPolar?: number;
  maxPolar?: number;
  minDist?: number;
  maxDist?: number;
  maxPanX?: number;
  maxPanZ?: number;
  isPanModeRef: React.MutableRefObject<boolean>;
  onUserInteract?: () => void;
  onTap?: (clientX: number, clientY: number) => void;
}

interface ActivePointer {
  x: number;
  y: number;
}

export interface AyutthayaTapReleaseCheck {
  eventType: string;
  wasTracked: boolean;
  remainingPointers: number;
  moved: boolean;
  wasMultiTouch: boolean;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export function evaluateAyutthayaTapRelease(
  check: AyutthayaTapReleaseCheck
): boolean {
  if (check.eventType === 'pointercancel') return false;
  if (!check.wasTracked || check.remainingPointers !== 0) return false;
  if (check.moved || check.wasMultiTouch) return false;
  return Math.hypot(check.endX - check.startX, check.endY - check.startY) <= 10;
}

/**
 * Shared multi-touch 360° spherical orbit + vertical pitch + high-overhead pan
 * + 2-finger pinch zoom + mouse wheel zoom + <10px Euclidean tap guard for Ayutthaya 3D.
 */
export function useAyutthayaOrbitGestures(options: UseAyutthayaOrbitOptions) {
  const {
    defaultAzimuth = 0,
    defaultPolar = 0.78,
    defaultDist = 13.0,
    minPolar = 0.36,
    maxPolar = 1.24,
    minDist = 8.4,
    maxDist = 20.5,
    maxPanX = 4.4,
    maxPanZ = 4.2,
    isPanModeRef,
    onUserInteract,
    onTap,
  } = options;

  const onUserInteractRef = useRef(onUserInteract);
  onUserInteractRef.current = onUserInteract;
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

  const orbitRef = useRef<AyutthayaOrbitState>({
    targetAzimuth: defaultAzimuth,
    currentAzimuth: defaultAzimuth,
    targetPolar: defaultPolar,
    currentPolar: defaultPolar,
    targetDist: defaultDist,
    currentDist: defaultDist,
    targetPanX: 0,
    currentPanX: 0,
    targetPanZ: 0,
    currentPanZ: 0,
  });

  const pointersRef = useRef<Map<number, ActivePointer>>(new Map());
  const tapGuardRef = useRef<{
    primaryId: number | null;
    startX: number;
    startY: number;
    moved: boolean;
    wasMultiTouch: boolean;
  }>({
    primaryId: null,
    startX: 0,
    startY: 0,
    moved: false,
    wasMultiTouch: false,
  });
  const pinchPrevDistRef = useRef<number | null>(null);

  const zoomBy = useCallback(
    (delta: number) => {
      const st = orbitRef.current;
      st.targetDist = THREE.MathUtils.clamp(
        st.targetDist + delta,
        minDist,
        maxDist
      );
      onUserInteractRef.current?.();
    },
    [minDist, maxDist]
  );

  const resetCamera = useCallback(() => {
    const st = orbitRef.current;
    st.targetAzimuth = defaultAzimuth;
    st.targetPolar = defaultPolar;
    st.targetDist = defaultDist;
    st.targetPanX = 0;
    st.targetPanZ = 0;
    onUserInteractRef.current?.();
  }, [defaultAzimuth, defaultPolar, defaultDist]);

  const canRegisterTap = useCallback((): boolean => {
    const tg = tapGuardRef.current;
    return !tg.moved && !tg.wasMultiTouch;
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const tg = tapGuardRef.current;
      if (pointersRef.current.size === 1) {
        tg.primaryId = e.pointerId;
        tg.startX = e.clientX;
        tg.startY = e.clientY;
        tg.moved = false;
        tg.wasMultiTouch = false;
        pinchPrevDistRef.current = null;
      } else {
        tg.wasMultiTouch = true;
        tg.moved = true;
        const pts = Array.from(pointersRef.current.values()) as ActivePointer[];
        pinchPrevDistRef.current = Math.hypot(
          pts[0].x - pts[1].x,
          pts[0].y - pts[1].y
        );
        onUserInteractRef.current?.();
      }
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const prev = pointersRef.current.get(e.pointerId);
      if (!prev) return;

      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const st = orbitRef.current;
      const tg = tapGuardRef.current;

      if (pointersRef.current.size >= 2) {
        const pts = Array.from(pointersRef.current.values()) as ActivePointer[];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinchPrevDistRef.current !== null) {
          const delta = pinchPrevDistRef.current - dist;
          st.targetDist = THREE.MathUtils.clamp(
            st.targetDist + delta * 0.025,
            minDist,
            maxDist
          );
          onUserInteractRef.current?.();
        }
        pinchPrevDistRef.current = dist;
        return;
      }

      if (tg.primaryId === e.pointerId && !tg.moved) {
        if (Math.hypot(e.clientX - tg.startX, e.clientY - tg.startY) > 10) {
          tg.moved = true;
        }
      }
      if (!tg.moved) return;

      onUserInteractRef.current?.();

      if (isPanModeRef.current) {
        // High overhead mode: 1-finger pans intuitively along the camera-facing XZ axes
        const cosA = Math.cos(st.currentAzimuth);
        const sinA = Math.sin(st.currentAzimuth);
        const panSpeed = 0.015 * (st.currentDist / defaultDist);
        const moveRight = -dx * panSpeed;
        const moveDown = -dy * panSpeed;
        st.targetPanX = THREE.MathUtils.clamp(
          st.targetPanX + moveRight * cosA + moveDown * sinA,
          -maxPanX,
          maxPanX
        );
        st.targetPanZ = THREE.MathUtils.clamp(
          st.targetPanZ - moveRight * sinA + moveDown * cosA,
          -maxPanZ,
          maxPanZ
        );
      } else {
        // Tilted 3D mode: full unbounded 360° horizontal orbit + clamped vertical pitch
        st.targetAzimuth -= dx * 0.0085;
        st.targetPolar = THREE.MathUtils.clamp(
          st.targetPolar - dy * 0.0065,
          minPolar,
          maxPolar
        );
      }
    },
    [
      defaultDist,
      isPanModeRef,
      maxDist,
      maxPanX,
      maxPanZ,
      maxPolar,
      minDist,
      minPolar,
    ]
  );

  const handlePointerUpOrCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const wasTracked = pointersRef.current.has(e.pointerId);
      pointersRef.current.delete(e.pointerId);

      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      const tg = tapGuardRef.current;
      if (
        evaluateAyutthayaTapRelease({
          eventType: e.type,
          wasTracked,
          remainingPointers: pointersRef.current.size,
          moved: tg.moved,
          wasMultiTouch: tg.wasMultiTouch,
          startX: tg.startX,
          startY: tg.startY,
          endX: e.clientX,
          endY: e.clientY,
        })
      ) {
        onTapRef.current?.(e.clientX, e.clientY);
      }

      if (pointersRef.current.size < 2) {
        pinchPrevDistRef.current = null;
      }
      if (pointersRef.current.size === 0) {
        tapGuardRef.current.primaryId = null;
      }
    },
    []
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      const st = orbitRef.current;
      st.targetDist = THREE.MathUtils.clamp(
        st.targetDist + Math.sign(e.deltaY) * 1.15,
        minDist,
        maxDist
      );
      onUserInteractRef.current?.();
    },
    [minDist, maxDist]
  );

  return {
    orbitRef,
    zoomBy,
    resetCamera,
    canRegisterTap,
    bindGestureHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUpOrCancel,
      onPointerCancel: handlePointerUpOrCancel,
      onWheel: handleWheel,
    },
  };
}
