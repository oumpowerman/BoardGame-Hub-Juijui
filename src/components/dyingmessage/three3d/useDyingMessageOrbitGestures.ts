import React, { useCallback, useRef } from 'react';
import * as THREE from 'three';

export const DM_ORBIT_DEFAULT_YAW = 0;
export const DM_ORBIT_DEFAULT_PITCH = 0.74;
export const DM_ORBIT_DEFAULT_DISTANCE = 7.35;
const MIN_PITCH = 0.28;
const MAX_PITCH = 1.32;
const MIN_DISTANCE = 3.4;
const MAX_DISTANCE = 10.8;
const TAP_MAX_TRAVEL_PX = 10;

export interface DyingMessageCameraFraming {
  fov: number;
  defaultDistance: number;
  defaultPitch: number;
  minDistance: number;
  maxDistance: number;
  isPortrait: boolean;
}

/**
 * Computes responsive 3D tabletop camera framing for both Portrait (mobile/iPad vertical)
 * and Landscape (desktop/iPad/phone horizontal), guaranteeing all 3 evidence cards remain
 * inside the viewport without horizontal clipping.
 */
export function computeDyingMessageCameraFraming(
  aspect: number,
  evidenceRowCount = 1
): DyingMessageCameraFraming {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 10;
  const rows = Math.max(1, Math.min(evidenceRowCount, 4));
  const isPortrait = safeAspect < 1;

  // Gently widen vertical FOV on narrow portrait viewports so cards stay large & crisp
  const fov = isPortrait
    ? THREE.MathUtils.clamp(40 + (1 - safeAspect) * 22, 40, 52)
    : 40;

  const halfTan = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
  const requiredHalfWidth = rows > 1 ? 2.65 : 3.05;
  const extraRowDist = (rows - 1) * 1.15;

  const distForWidth =
    requiredHalfWidth / (halfTan * Math.max(safeAspect, 0.42));

  // Ensure vertical frustum also accommodates multi-row game-over spreads on short screens
  const requiredHalfDepth = rows > 1 ? (rows - 1) * 0.925 + 1.15 : 1.2;
  const distForDepth = requiredHalfDepth / Math.max(halfTan, 0.3);

  const baseDistance = DM_ORBIT_DEFAULT_DISTANCE + extraRowDist;
  const defaultDistance = THREE.MathUtils.clamp(
    Math.max(baseDistance, distForWidth, distForDepth),
    DM_ORBIT_DEFAULT_DISTANCE,
    14.8
  );

  // Slightly steeper overhead pitch in portrait so the 3 cards sit cleanly between HUD bars
  const defaultPitch = isPortrait
    ? THREE.MathUtils.clamp(
        DM_ORBIT_DEFAULT_PITCH + (1 - safeAspect) * 0.26,
        DM_ORBIT_DEFAULT_PITCH,
        0.94
      )
    : DM_ORBIT_DEFAULT_PITCH;

  const maxDistance = Math.max(
    defaultDistance + 3.2,
    MAX_DISTANCE + extraRowDist
  );

  return {
    fov,
    defaultDistance,
    defaultPitch,
    minDistance: MIN_DISTANCE,
    maxDistance,
    isPortrait,
  };
}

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
 * with strict Euclidean tap-vs-drag detection and portrait/landscape auto-framing.
 */
export function useDyingMessageOrbitGestures(
  onTap: (clientX: number, clientY: number) => void
) {
  const boundsRef = useRef<DyingMessageCameraFraming>(
    computeDyingMessageCameraFraming(16 / 10, 1)
  );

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

  const applyResponsiveFraming = useCallback(
    (
      aspect: number,
      evidenceRowCount = 1,
      forceSnap = false
    ): DyingMessageCameraFraming => {
      const prev = boundsRef.current;
      const next = computeDyingMessageCameraFraming(aspect, evidenceRowCount);
      const orientationFlipped = prev.isPortrait !== next.isPortrait;
      boundsRef.current = next;

      const orb = orbitRef.current;
      if (forceSnap) {
        orb.targetDistance = next.defaultDistance;
        orb.currentDistance = next.defaultDistance;
        orb.targetPitch = next.defaultPitch;
        orb.currentPitch = next.defaultPitch;
      } else if (!orb.userInteracted || orientationFlipped) {
        orb.targetDistance = next.defaultDistance;
        orb.targetPitch = next.defaultPitch;
        if (orientationFlipped) {
          orb.userInteracted = false;
        }
      } else {
        orb.targetDistance = THREE.MathUtils.clamp(
          orb.targetDistance,
          next.minDistance,
          next.maxDistance
        );
      }
      return next;
    },
    []
  );

  const handleZoomBy = useCallback((delta: number) => {
    const b = boundsRef.current;
    orbitRef.current.userInteracted = true;
    orbitRef.current.targetDistance = THREE.MathUtils.clamp(
      orbitRef.current.targetDistance + delta,
      b.minDistance,
      b.maxDistance
    );
  }, []);

  const handleResetCamera = useCallback(() => {
    const b = boundsRef.current;
    orbitRef.current.targetYaw = DM_ORBIT_DEFAULT_YAW;
    orbitRef.current.targetPitch = b.defaultPitch;
    orbitRef.current.targetDistance = b.defaultDistance;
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
          const b = boundsRef.current;
          orbitRef.current.userInteracted = true;
          orbitRef.current.targetDistance = THREE.MathUtils.clamp(
            orbitRef.current.targetDistance - delta * 0.015,
            b.minDistance,
            b.maxDistance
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
    const b = boundsRef.current;
    orbitRef.current.userInteracted = true;
    orbitRef.current.targetDistance = THREE.MathUtils.clamp(
      orbitRef.current.targetDistance + e.deltaY * 0.0042,
      b.minDistance,
      b.maxDistance
    );
  }, []);

  return {
    orbitRef,
    applyResponsiveFraming,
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
