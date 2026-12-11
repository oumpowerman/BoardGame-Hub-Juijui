import React, { useCallback, useRef } from 'react';
import * as THREE from 'three';

export interface OutbreakOrbitState {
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

interface UseOutbreakOrbitOptions {
  defaultAzimuth: number;
  defaultPolar: number;
  defaultDist: number;
  minPolar: number;
  maxPolar: number;
  minDist: number;
  maxDist: number;
  maxPan: number;
  isOverheadRef: React.MutableRefObject<boolean>;
  onUserInteract?: () => void;
  onTap?: (clientX: number, clientY: number) => void;
}

export function useOutbreakOrbitGestures(options: UseOutbreakOrbitOptions) {
  const {
    defaultAzimuth,
    defaultPolar,
    defaultDist,
    minPolar,
    maxPolar,
    minDist,
    maxDist,
    maxPan,
    isOverheadRef,
    onUserInteract,
    onTap,
  } = options;

  const onUserInteractRef = useRef(onUserInteract);
  onUserInteractRef.current = onUserInteract;
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

  const orbitRef = useRef<OutbreakOrbitState>({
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

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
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
  const pinchDistRef = useRef<number | null>(null);

  const zoomBy = useCallback(
    (delta: number) => {
      const st = orbitRef.current;
      st.targetDist = THREE.MathUtils.clamp(st.targetDist + delta, minDist, maxDist);
      onUserInteractRef.current?.();
    },
    [minDist, maxDist]
  );

  const resetCamera = useCallback(
    (overrideDist?: number) => {
      const st = orbitRef.current;
      st.targetAzimuth = defaultAzimuth;
      st.targetPolar = defaultPolar;
      st.targetDist = overrideDist ?? defaultDist;
      st.targetPanX = 0;
      st.targetPanZ = 0;
      onUserInteractRef.current?.();
    },
    [defaultAzimuth, defaultPolar, defaultDist]
  );

  const bindGestureHandlers = useCallback(
    (el: HTMLElement) => {
      const onPointerDown = (e: PointerEvent) => {
        el.setPointerCapture?.(e.pointerId);
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointersRef.current.size === 1) {
          tapGuardRef.current = {
            primaryId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
            wasMultiTouch: false,
          };
          pinchDistRef.current = null;
        } else {
          tapGuardRef.current.wasMultiTouch = true;
          const pts = Array.from(pointersRef.current.values());
          pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const prev = pointersRef.current.get(e.pointerId);
        if (!prev) return;
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (
          tapGuardRef.current.primaryId === e.pointerId &&
          Math.hypot(
            e.clientX - tapGuardRef.current.startX,
            e.clientY - tapGuardRef.current.startY
          ) > 10
        ) {
          tapGuardRef.current.moved = true;
        }

        const st = orbitRef.current;
        if (pointersRef.current.size === 1) {
          if (isOverheadRef.current) {
            const panScale = st.targetDist * 0.00145;
            const cosA = Math.cos(st.currentAzimuth);
            const sinA = Math.sin(st.currentAzimuth);
            st.targetPanX = THREE.MathUtils.clamp(
              st.targetPanX - (dx * cosA + dy * sinA) * panScale,
              -maxPan,
              maxPan
            );
            st.targetPanZ = THREE.MathUtils.clamp(
              st.targetPanZ - (-dx * sinA + dy * cosA) * panScale,
              -maxPan,
              maxPan
            );
          } else {
            st.targetAzimuth -= dx * 0.0062;
            st.targetPolar = THREE.MathUtils.clamp(
              st.targetPolar - dy * 0.0046,
              minPolar,
              maxPolar
            );
          }
          onUserInteractRef.current?.();
        } else if (pointersRef.current.size >= 2) {
          const pts = Array.from(pointersRef.current.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (pinchDistRef.current !== null && dist > 1) {
            const delta = (pinchDistRef.current - dist) * 0.028;
            st.targetDist = THREE.MathUtils.clamp(st.targetDist + delta, minDist, maxDist);
            onUserInteractRef.current?.();
          }
          pinchDistRef.current = dist;
        }
      };

      const onPointerUpOrCancel = (e: PointerEvent) => {
        const wasTracked = pointersRef.current.delete(e.pointerId);
        if (pointersRef.current.size < 2) {
          pinchDistRef.current = null;
        }
        const tg = tapGuardRef.current;
        const isCleanTap =
          e.type !== 'pointercancel' &&
          wasTracked &&
          pointersRef.current.size === 0 &&
          !tg.moved &&
          !tg.wasMultiTouch &&
          Math.hypot(e.clientX - tg.startX, e.clientY - tg.startY) <= 10;

        if (isCleanTap) {
          onTapRef.current?.(e.clientX, e.clientY);
        }
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const st = orbitRef.current;
        st.targetDist = THREE.MathUtils.clamp(
          st.targetDist + e.deltaY * 0.011,
          minDist,
          maxDist
        );
        onUserInteractRef.current?.();
      };

      const onTouchMove = (e: TouchEvent) => {
        e.preventDefault();
      };

      el.addEventListener('pointerdown', onPointerDown);
      el.addEventListener('pointermove', onPointerMove);
      el.addEventListener('pointerup', onPointerUpOrCancel);
      el.addEventListener('pointercancel', onPointerUpOrCancel);
      el.addEventListener('wheel', onWheel, { passive: false });
      el.addEventListener('touchmove', onTouchMove, { passive: false });

      return () => {
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('pointermove', onPointerMove);
        el.removeEventListener('pointerup', onPointerUpOrCancel);
        el.removeEventListener('pointercancel', onPointerUpOrCancel);
        el.removeEventListener('wheel', onWheel);
        el.removeEventListener('touchmove', onTouchMove);
      };
    },
    [isOverheadRef, maxPan, minPolar, maxPolar, minDist, maxDist]
  );

  return {
    orbitRef,
    zoomBy,
    resetCamera,
    bindGestureHandlers,
  };
}
