import React, { useCallback, useRef } from 'react';
import * as THREE from 'three';

export const DL_ORBIT_DEFAULT_YAW = 0;
export const DL_ORBIT_DEFAULT_PITCH = 0.78;
export const DL_ORBIT_DEFAULT_DISTANCE = 8.4;
const MIN_PITCH = 0.28;
const MAX_PITCH = 1.36;
const MIN_DISTANCE = 3.8;
const MAX_DISTANCE = 22.0;
const TAP_MAX_TRAVEL_PX = 10;

export interface DeadLast3DCameraFraming {
  fov: number;
  defaultDistance: number;
  defaultPitch: number;
  minDistance: number;
  maxDistance: number;
  isPortrait: boolean;
  seatRingRadius: number;
  seatScale: number;
  tableOuterRadius: number;
}

export interface DeadLast3DSeatCoord {
  index: number;
  angleRad: number;
  x: number;
  z: number;
  facingYaw: number;
}

/**
 * Computes clockwise 3D seat coordinates around the circular heist vault table,
 * starting at 12 o'clock (-PI/2) so 3D seats match the 2D arena order 1:1.
 */
export function computeDeadLast3DSeatPositions(
  playerCount: number,
  seatRingRadius: number
): DeadLast3DSeatCoord[] {
  const count = Math.max(1, Math.min(playerCount, 12));
  const coords: DeadLast3DSeatCoord[] = [];
  for (let i = 0; i < count; i += 1) {
    const angleRad = (i / count) * Math.PI * 2 - Math.PI / 2;
    const x = Number((Math.cos(angleRad) * seatRingRadius).toFixed(4));
    const z = Number((Math.sin(angleRad) * seatRingRadius).toFixed(4));
    // Face inward toward the center vault (0, 0, 0)
    const facingYaw = Math.atan2(-x, -z);
    coords.push({
      index: i,
      angleRad,
      x,
      z,
      facingYaw,
    });
  }
  return coords;
}

/**
 * Computes responsive 3D camera framing and table/seat ring dimensions for 4–12 players
 * across Portrait (phones/tablets) and Landscape (short mobile, iPad, desktop) viewports.
 */
export function computeDeadLast3DCameraFraming(
  aspect: number,
  playerCount = 6,
  phaseStatus = 'dl_collusion'
): DeadLast3DCameraFraming {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 10;
  const count = Math.max(4, Math.min(playerCount || 6, 12));
  const isPortrait = safeAspect < 1;

  // Expand ring radius slightly for 9–12 players and scale down individual plinths
  // so adjacent seats always maintain generous breathing room.
  const seatRingRadius =
    count <= 6
      ? 3.45
      : count <= 8
      ? 3.72
      : count <= 10
      ? 3.98
      : 4.22;

  const seatScale =
    count <= 6
      ? 1.0
      : count <= 8
      ? 0.91
      : count <= 10
      ? 0.83
      : 0.76;

  const tableOuterRadius = Number((seatRingRadius + 0.72).toFixed(2));

  // Widen vertical FOV on narrow portrait screens so the circular table fills the frame cleanly
  const fov = isPortrait
    ? THREE.MathUtils.clamp(42 + (1 - safeAspect) * 26, 42, 56)
    : 42;

  const halfTan = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));

  // Total world half-extent needed to keep all outer seat plinths & nameplates inside frustum
  const requiredHalfExtent = seatRingRadius + 1.08 * seatScale;

  const distForWidth =
    requiredHalfExtent / (halfTan * Math.max(safeAspect, 0.42));
  const distForDepth = (requiredHalfExtent * 1.06) / Math.max(halfTan, 0.32);

  let phaseDistanceMultiplier = 1.0;
  let phasePitchOffset = 0;

  if (phaseStatus === 'dl_showdown') {
    // Dramatic closer duel framing for Final 2 Showdown
    phaseDistanceMultiplier = 0.82;
    phasePitchOffset = -0.14;
  } else if (
    phaseStatus === 'dl_vote_reveal' ||
    phaseStatus === 'dl_ambush_revenge'
  ) {
    phaseDistanceMultiplier = 0.95;
    phasePitchOffset = -0.04;
  } else if (phaseStatus === 'dl_game_over') {
    phaseDistanceMultiplier = 0.92;
    phasePitchOffset = -0.08;
  }

  const rawDistance = Math.max(
    DL_ORBIT_DEFAULT_DISTANCE,
    distForWidth,
    distForDepth
  );

  const defaultDistance = THREE.MathUtils.clamp(
    rawDistance * phaseDistanceMultiplier,
    MIN_DISTANCE + 1.4,
    MAX_DISTANCE
  );

  const basePitch = isPortrait
    ? THREE.MathUtils.clamp(
        DL_ORBIT_DEFAULT_PITCH + (1 - safeAspect) * 0.24,
        DL_ORBIT_DEFAULT_PITCH,
        0.98
      )
    : DL_ORBIT_DEFAULT_PITCH;

  const defaultPitch = THREE.MathUtils.clamp(
    basePitch + phasePitchOffset,
    MIN_PITCH + 0.12,
    MAX_PITCH - 0.1
  );

  const maxDistance = Math.max(defaultDistance + 3.4, MAX_DISTANCE);

  return {
    fov,
    defaultDistance,
    defaultPitch,
    minDistance: MIN_DISTANCE,
    maxDistance,
    isPortrait,
    seatRingRadius,
    seatScale,
    tableOuterRadius,
  };
}

export interface DeadLastOrbitState {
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
 * with phase-aware camera choreography that yields immediately on user interaction.
 */
export function useDeadLastOrbitGestures(
  onTap: (clientX: number, clientY: number) => void
) {
  const boundsRef = useRef<DeadLast3DCameraFraming>(
    computeDeadLast3DCameraFraming(16 / 10, 6, 'dl_collusion')
  );

  const orbitRef = useRef<DeadLastOrbitState>({
    targetYaw: DL_ORBIT_DEFAULT_YAW,
    targetPitch: DL_ORBIT_DEFAULT_PITCH,
    targetDistance: DL_ORBIT_DEFAULT_DISTANCE,
    currentYaw: DL_ORBIT_DEFAULT_YAW,
    currentPitch: DL_ORBIT_DEFAULT_PITCH,
    currentDistance: DL_ORBIT_DEFAULT_DISTANCE,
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
      playerCount = 6,
      phaseStatus = 'dl_collusion',
      forceSnap = false
    ): DeadLast3DCameraFraming => {
      const prev = boundsRef.current;
      const next = computeDeadLast3DCameraFraming(
        aspect,
        playerCount,
        phaseStatus
      );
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
    orbitRef.current.targetYaw = DL_ORBIT_DEFAULT_YAW;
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
      orbitRef.current.targetDistance + e.deltaY * 0.0045,
      b.minDistance,
      b.maxDistance
    );
  }, []);

  return {
    orbitRef,
    boundsRef,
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
