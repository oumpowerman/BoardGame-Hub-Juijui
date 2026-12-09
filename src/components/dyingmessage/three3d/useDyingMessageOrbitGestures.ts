import React, { useCallback, useRef } from 'react';
import * as THREE from 'three';

export const DM_ORBIT_DEFAULT_YAW = 0;
export const DM_ORBIT_DEFAULT_PITCH = 0.74;
export const DM_ORBIT_DEFAULT_DISTANCE = 7.35;
const MIN_PITCH = 0.28;
const MAX_PITCH = 1.32;
const MIN_DISTANCE = 3.4;
const MAX_DISTANCE = 8.8;
const TAP_MAX_TRAVEL_PX = 10;

export interface DyingMessageOrbitState {
  targetYaw: number;
  targetPitch: number;
  targetDistance: number;
  currentYaw: number;
  currentPitch: number;
  currentDistance: number;
  userInteracted: boolean;
}

/**
 * Unbounded 360° spherical orbit + vertical pitch + 2-finger pinch / wheel zoom
 * with strict Euclidean tap-vs-drag detection for iPad & desktop pointer input.
 */
export function useDyingMessageOrbitGestures(
  onTap: (clientX: number, clientY: number) => void
) {
  const orbitRef = useRef<DyingMessageOrbitState>({
    targetYaw: DM_ORBIT_DEFAULT_YAW,
    targetPitch: DM_ORBIT_DEFAULT_PITCH,
    targetDistance: DM_ORBIT_DEFAULT_DISTANCE,
    currentYaw: DM_ORBIT_DEFAULT_YAW,
    currentPitch: DM_ORBIT_DEFAULT_PITCH,
    currentDistance: DM_ORBIT_DEFAULT_DISTANCE,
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
    orbitRef.current.userInteracted = true;
    orbitRef.current.targetDistance = THREE.MathUtils.clamp(
      orbitRef.current.targetDistance + delta,
      MIN_DISTANCE,
      MAX_DISTANCE
    );
  }, []);

  const handleResetCamera = useCallback(() => {
    orbitRef.current.targetYaw = DM_ORBIT_DEFAULT_YAW;
    orbitRef.current.targetPitch = DM_ORBIT_DEFAULT_PITCH;
    orbitRef.current.targetDistance = DM_ORBIT_DEFAULT_DISTANCE;
    orbitRef.current.userInteracted = false;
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

      if (g.pointers.size === 1) {
        if (g.downPos) {
          const travel = Math.hypot(
            e.clientX - g.downPos.x,
            e.clientY - g.downPos.y
          );
          if (travel > g.maxTravel) g.maxTravel = travel;
        }

        if (g.maxTravel >= 3) {
          orbitRef.current.userInteracted = true;
          orbitRef.current.targetYaw -= dx * 0.0068;
          orbitRef.current.targetPitch = THREE.MathUtils.clamp(
            orbitRef.current.targetPitch + dy * 0.0055,
            MIN_PITCH,
            MAX_PITCH
          );
        }
      } else if (g.pointers.size === 2) {
        const [p1, p2] = Array.from(g.pointers.values());
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (g.lastPinchDist !== null) {
          const delta = dist - g.lastPinchDist;
          orbitRef.current.userInteracted = true;
          orbitRef.current.targetDistance = THREE.MathUtils.clamp(
            orbitRef.current.targetDistance - delta * 0.015,
            MIN_DISTANCE,
            MAX_DISTANCE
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
        onTap(e.clientX, e.clientY);
      }

      if (g.pointers.size < 2) {
        g.lastPinchDist = null;
      }
      if (g.pointers.size === 0) {
        g.downPos = null;
        g.maxTravel = 0;
      }
    },
    [onTap]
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
    orbitRef.current.userInteracted = true;
    orbitRef.current.targetDistance = THREE.MathUtils.clamp(
      orbitRef.current.targetDistance + e.deltaY * 0.0042,
      MIN_DISTANCE,
      MAX_DISTANCE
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
