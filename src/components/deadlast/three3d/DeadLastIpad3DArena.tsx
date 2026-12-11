import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { createBoardgameRenderer } from '../../../utils/three3d/rendererCore';
import { createHeistVaultTableStage } from './deadLast3DModels';
import { useDeadLastOrbitGestures } from './useDeadLastOrbitGestures';
import {
  DeadLastArenaSceneContext,
  stepDeadLastArenaFrame,
} from './arena/arenaFrameAnimator';
import {
  buildCenterVaultRenderKey,
  syncCenterVaultObjects,
  syncVaultPlaque,
} from './arena/syncVaultCenterStage';
import {
  buildSeatsRenderKey,
  syncSeatsAndLasers,
} from './arena/syncSeatsAndLasers';
import { DeadLastArenaHudOverlays } from './arena/DeadLastArenaHudOverlays';

export interface DeadLastIpad3DArenaProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  remainingSeconds: number | null;
  isPaused?: boolean;
  topRightOffset?: boolean;
  onWebGLError?: () => void;
}

export const DeadLastIpad3DArena: React.FC<DeadLastIpad3DArenaProps> = ({
  room,
  players,
  remainingSeconds,
  isPaused = false,
  topRightOffset = true,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(
    null
  );
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(
    null
  );

  const callbacksRef = useRef({ onWebGLError });
  callbacksRef.current = { onWebGLError };

  const liveDataRef = useRef({
    room,
    players,
    remainingSeconds,
    inspectedPlayerId,
  });
  liveDataRef.current = {
    room,
    players,
    remainingSeconds,
    inspectedPlayerId,
  };

  const phaseElapsedRef = useRef<number>(0);
  const focalWorldTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0));
  const hasFocalTargetRef = useRef<boolean>(false);

  useEffect(() => {
    bundleRef.current?.setPaused(isPaused);
  }, [isPaused]);

  const phaseRevealSignature = `${room.status}_${room.dlRoundNumber || 1}_${
    room.dlVoteTurnNumber || 1
  }`;

  useEffect(() => {
    phaseElapsedRef.current = 0;
  }, [phaseRevealSignature]);

  const sceneContextRef = useRef<DeadLastArenaSceneContext | null>(null);

  const performTapRaycast = useCallback((clientX: number, clientY: number) => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    const rect = ctx.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    ctx.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ctx.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ctx.raycaster.setFromCamera(ctx.pointerNdc, ctx.camera);

    const hits = ctx.raycaster.intersectObjects(ctx.seatsGroup.children, true);
    for (const hit of hits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        if (
          curr.userData &&
          curr.userData.interactiveType === 'dl_seat_plinth' &&
          curr.userData.playerId
        ) {
          const tappedId = String(curr.userData.playerId);
          setInspectedPlayerId((prev) => (prev === tappedId ? null : tappedId));
          return;
        }
        curr = curr.parent;
      }
    }
  }, []);

  const {
    orbitRef,
    applyResponsiveFraming,
    handleZoomBy,
    handleResetCamera,
    bindGestures,
  } = useDeadLastOrbitGestures(performTapRaycast);

  // 1. Initialize Three.js WebGL Scene, Vault Table Stage & Animation Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x08070d,
        nightMood: true,
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }

    bundleRef.current = bundle;
    const {
      renderer,
      scene,
      scheduleNextFrame,
      attachResizeObserver,
      dispose,
    } = bundle;

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.density = 0.015;
    }

    const width = Math.max(container.clientWidth || 840, 280);
    const height = Math.max(container.clientHeight || 520, 200);
    const initialFraming = applyResponsiveFraming(
      width / height,
      Math.max(liveDataRef.current.players.length, 4),
      liveDataRef.current.room.status,
      true
    );

    const camera = new THREE.PerspectiveCamera(
      initialFraming.fov,
      width / height,
      0.1,
      75
    );
    const initHoriz =
      Math.cos(initialFraming.defaultPitch) * initialFraming.defaultDistance;
    const initY = Math.max(
      0.7,
      Math.sin(initialFraming.defaultPitch) * initialFraming.defaultDistance
    );
    camera.position.set(0, initY, initHoriz);
    camera.lookAt(0, 0.14, 0);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const tableStage = createHeistVaultTableStage(maxAnisotropy);
    scene.add(tableStage.group);

    const focusSpot = new THREE.PointLight(0xfbbf24, 0, 7.2, 1.6);
    focusSpot.position.set(0, 2.2, 0);
    scene.add(focusSpot);

    const goldBarsGroup = new THREE.Group();
    scene.add(goldBarsGroup);

    const showdownCardsGroup = new THREE.Group();
    scene.add(showdownCardsGroup);

    const seatsGroup = new THREE.Group();
    scene.add(seatsGroup);

    const lasersGroup = new THREE.Group();
    scene.add(lasersGroup);

    sceneContextRef.current = {
      scene,
      camera,
      renderer,
      tableStage,
      goldBarsGroup,
      showdownCardsGroup,
      seatsGroup,
      lasersGroup,
      focusSpot,
      activeGoldBars: [],
      activeShowdownCards: [],
      activeSeats: [],
      activeLasers: [],
      raycaster: new THREE.Raycaster(),
      pointerNdc: new THREE.Vector2(),
    };

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 280, 200, () => {
      const framing = applyResponsiveFraming(
        camera.aspect,
        Math.max(liveDataRef.current.players.length, 4),
        liveDataRef.current.room.status,
        false
      );
      if (Math.abs(camera.fov - framing.fov) > 0.05) {
        camera.fov = framing.fov;
        camera.updateProjectionMatrix();
      }
    });

    const currentLookAt = new THREE.Vector3(0, 0.14, 0);
    const targetLookAt = new THREE.Vector3(0, 0.14, 0);
    const focusSpotTargetPos = new THREE.Vector3(0, 2.2, 0);

    const clock = new THREE.Clock();
    let totalElapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      totalElapsed += dt;
      phaseElapsedRef.current += dt;

      const lv = liveDataRef.current;
      stepDeadLastArenaFrame({
        ctx: sceneContextRef.current,
        camera,
        orbit: orbitRef.current,
        status: lv.room.status,
        inspectedPlayerId: lv.inspectedPlayerId,
        dt,
        totalElapsed,
        phaseElapsed: phaseElapsedRef.current,
        hasFocalTarget: hasFocalTargetRef.current,
        focalWorldTarget: focalWorldTargetRef.current,
        currentLookAt,
        targetLookAt,
        focusSpotTargetPos,
      });

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      bundleRef.current = null;
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      if (sceneContextRef.current) {
        sceneContextRef.current.activeGoldBars.forEach((b) => b.disposeBar());
        sceneContextRef.current.activeShowdownCards.forEach((c) =>
          c.disposeCard()
        );
        sceneContextRef.current.activeSeats.forEach((s) => s.disposeSeat());
        sceneContextRef.current.activeLasers.forEach((l) => l.disposeBeam());
        sceneContextRef.current = null;
      }
      dispose();
    };
  }, [orbitRef, applyResponsiveFraming]);

  // 2. Update Central Vault Readout Plaque (Countdown Timer & Phase Status)
  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;
    syncVaultPlaque(ctx, { room, players, remainingSeconds });
  }, [
    room,
    room.status,
    room.dlRoundNumber,
    room.dlCenterPot?.length,
    room.dlAliveIds,
    room.dlLastVoteResult?.topVoteCount,
    room.dlRoundSummary?.outcomeType,
    room.dlWinnerName,
    remainingSeconds,
    players,
  ]);

  // 3. Synchronize Central 3D Gold Bullion Bars & Final 2 Showdown Clash Cards
  const centerVaultRenderKey = useMemo(
    () => buildCenterVaultRenderKey({ room, players }),
    [room, players]
  );

  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;
    syncCenterVaultObjects(ctx, { room, players });
  }, [centerVaultRenderKey, room, players]);

  // 4. Synchronize Circular 4–12 Player Seat Plinths & Volumetric 3D Laser Beams
  const seatsRenderKey = useMemo(
    () => buildSeatsRenderKey({ room, players }),
    [room, players]
  );

  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;
    const { focalWorldTarget } = syncSeatsAndLasers(ctx, {
      room,
      players,
      applyResponsiveFraming,
    });
    if (focalWorldTarget) {
      focalWorldTargetRef.current.copy(focalWorldTarget);
      hasFocalTargetRef.current = true;
    } else {
      focalWorldTargetRef.current.set(0, 0, 0);
      hasFocalTargetRef.current = false;
    }
  }, [seatsRenderKey, room, players, applyResponsiveFraming]);

  const handleClearInspectedPlayer = useCallback(() => {
    setInspectedPlayerId(null);
  }, []);

  return (
    <div
      className="relative h-full w-full flex-1 overflow-hidden bg-[#08070d] select-none touch-none cursor-grab active:cursor-grabbing"
      {...bindGestures}
    >
      <div ref={mountRef} className="h-full w-full" />

      <DeadLastArenaHudOverlays
        room={room}
        players={players}
        inspectedPlayerId={inspectedPlayerId}
        topRightOffset={topRightOffset}
        onZoomBy={handleZoomBy}
        onResetCamera={handleResetCamera}
        onClearInspectedPlayer={handleClearInspectedPlayer}
      />
    </div>
  );
};
