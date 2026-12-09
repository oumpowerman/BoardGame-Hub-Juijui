import React, { useCallback, useRef } from 'react';
import * as THREE from 'three';

export interface SaboteurOrbitConfig {
  defaultYaw: number;
  defaultPitch: number;
  defaultDistance: number;
  minPitch: number;
  maxPitch: number;
  minDistance: number;
  maxDistance: number;
  maxPanX?: number;
  maxPanZ?: number;
  /** When true, 1-finger drag pans (panX/panZ) instead of orbiting (yaw/pitch) */
  isPanMode?: boolean;
  onTap: (clientX: number, clientY: number) => void;
  onUserInteract?: () => void;
}

export interface SaboteurOrbitState {
  targetYaw: number;
  targetPitch: number;
  targetDistance: number;
  currentYaw: number;
  currentPitch: number;
  currentDistance: number;
  targetPanX: number;
  targetPanZ: number;
  currentPanX: number;
  currentPanZ: number;
  userInteracted: boolean;
}

const TAP_MAX_TRAVEL_PX = 10;

/**
 * Shared spherical 360° orbit + pitch + overhead pan + 2-finger pinch/wheel zoom
 * gesture hook for Saboteur iPad & Mobile 3D mine arenas.
 */
export function useSaboteurOrbitGestures(config: SaboteurOrbitConfig) {
  const configRef = useRef(config);
  configRef.current = config;

  const orbitRef = useRef<SaboteurOrbitState>({
    targetYaw: config.defaultYaw,
    targetPitch: config.defaultPitch,
    targetDistance: config.defaultDistance,
    currentYaw: config.defaultYaw,
    currentPitch: config.defaultPitch,
    currentDistance: config.defaultDistance,
    targetPanX: 0,
    targetPanZ: 0,
    currentPanX: 0,
    currentPanZ: 0,
    userInteracted: false,
  });

  const gestureRef = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    downPos: { x: number; y: number } | null;
    maxTravel: number;
    wasMultiTouch: boolean;
    lastPinchDist: number | null;
  }>({
    pointers: new Map(),
    downPos: null,
    maxTravel: 0,
    wasMultiTouch: false,
    lastPinchDist: null,
  });

  const handleZoomBy = useCallback((delta: number) => {
    const cfg = configRef.current;
    orbitRef.current.userInteracted = true;
    orbitRef.current.targetDistance = THREE.MathUtils.clamp(
      orbitRef.current.targetDistance + delta,
      cfg.minDistance,
      cfg.maxDistance
    );
    cfg.onUserInteract?.();
  }, []);

  const handleResetCamera = useCallback(() => {
    const cfg = configRef.current;
    const st = orbitRef.current;
    st.targetYaw = cfg.defaultYaw;
    st.targetPitch = cfg.defaultPitch;
    st.targetDistance = cfg.defaultDistance;
    st.targetPanX = 0;
    st.targetPanZ = 0;
    st.userInteracted = false;
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      e.currentTarget.setPointerCapture(e.pointerId);
      g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (g.pointers.size === 1) {
        g.downPos = { x: e.clientX, y: e.clientY };
        g.maxTravel = 0;
        g.wasMultiTouch = false;
        g.lastPinchDist = null;
      } else if (g.pointers.size === 2) {
        g.wasMultiTouch = true;
        const [p1, p2] = Array.from(g.pointers.values());
        g.lastPinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      }
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      const prev = g.pointers.get(e.pointerId);
      if (!prev) return;

      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const cfg = configRef.current;
      const st = orbitRef.current;

      if (g.pointers.size === 1) {
        if (g.downPos) {
          const travel = Math.hypot(
            e.clientX - g.downPos.x,
            e.clientY - g.downPos.y
          );
          if (travel > g.maxTravel) g.maxTravel = travel;
        }

        if (g.maxTravel >= 3) {
          st.userInteracted = true;
          cfg.onUserInteract?.();

          if (cfg.isPanMode) {
            const maxX = cfg.maxPanX ?? 3.9;
            const maxZ = cfg.maxPanZ ?? 2.5;
            st.targetPanX = THREE.MathUtils.clamp(
              st.targetPanX - dx * 0.014,
              -maxX,
              maxX
            );
            st.targetPanZ = THREE.MathUtils.clamp(
              st.targetPanZ - dy * 0.014,
              -maxZ,
              maxZ
            );
          } else {
            // Unbounded 360° spherical horizontal orbit + vertical pitch tilt
            st.targetYaw -= dx * 0.0068;
            st.targetPitch = THREE.MathUtils.clamp(
              st.targetPitch + dy * 0.0055,
              cfg.minPitch,
              cfg.maxPitch
            );
          }
        }
      } else if (g.pointers.size === 2) {
        const [p1, p2] = Array.from(g.pointers.values());
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (g.lastPinchDist !== null) {
          const delta = dist - g.lastPinchDist;
          st.userInteracted = true;
          cfg.onUserInteract?.();
          st.targetDistance = THREE.MathUtils.clamp(
            st.targetDistance - delta * 0.018,
            cfg.minDistance,
            cfg.maxDistance
          );
        }
        g.lastPinchDist = dist;
      }
    },
    []
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      const wasTracked = g.pointers.has(e.pointerId);
      g.pointers.delete(e.pointerId);

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (
        wasTracked &&
        g.pointers.size === 0 &&
        !g.wasMultiTouch &&
        g.maxTravel < TAP_MAX_TRAVEL_PX
      ) {
        configRef.current.onTap(e.clientX, e.clientY);
      }

      if (g.pointers.size < 2) {
        g.lastPinchDist = null;
      }
      if (g.pointers.size === 0) {
        g.downPos = null;
        g.maxTravel = 0;
      }
    },
    []
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      g.pointers.delete(e.pointerId);
      if (g.pointers.size < 2) {
        g.lastPinchDist = null;
      }
      if (g.pointers.size === 0) {
        g.downPos = null;
        g.maxTravel = 0;
      }
    },
    []
  );

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    const cfg = configRef.current;
    orbitRef.current.userInteracted = true;
    cfg.onUserInteract?.();
    orbitRef.current.targetDistance = THREE.MathUtils.clamp(
      orbitRef.current.targetDistance + e.deltaY * 0.005,
      cfg.minDistance,
      cfg.maxDistance
    );
  }, []);

  return {
    orbitRef,
    handleZoomBy,
    handleResetCamera,
    bindGestures: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onWheel: handleWheel,
    },
  };
}
