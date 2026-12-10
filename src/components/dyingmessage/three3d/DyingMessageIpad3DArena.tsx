import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  DyingMessageEvidenceRound,
  FirestorePlayer,
  FirestoreRoom,
} from '../../../firebase/tableService';
import { getDyingMessageCardById } from '../../../data/dyingMessageCards';
import {
  createBoardgameRenderer,
  dampAlpha,
  disposeObjectTree,
} from '../../../utils/three3d/rendererCore';
import {
  EvidenceCard3DHandle,
  create3DEvidenceCardAssembly,
  createDetectiveNoirTableStage,
} from './dyingMessage3DModels';
import { ShowcasePropId } from './dyingMessageShowcaseProps';
import {
  attachShowcaseInteractive,
  createLobbyShowcaseCenterpiece,
} from './models/dyingMessageShowcaseStage';
import { useDyingMessageOrbitGestures } from './useDyingMessageOrbitGestures';

export interface DyingMessageIpad3DArenaProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  displayedEvidenceRounds: DyingMessageEvidenceRound[];
  cardTags: Record<string, 'likely_real' | 'likely_fake' | null>;
  isGameOver: boolean;
  isPaused?: boolean;
  focusedCardId?: string | null;
  topRightOffset?: boolean;
  onInspectCard: (cardId: string, roundNumber: number) => void;
  onInspectShowcaseProp?: (showcaseId: ShowcasePropId) => void;
  onWebGLError?: () => void;
}

interface CardHandleWithBaseScale extends EvidenceCard3DHandle {
  baseScale: number;
}

export const DyingMessageIpad3DArena: React.FC<
  DyingMessageIpad3DArenaProps
> = ({
  room,
  players,
  displayedEvidenceRounds,
  cardTags,
  isGameOver,
  isPaused = false,
  focusedCardId = null,
  topRightOffset = false,
  onInspectCard,
  onInspectShowcaseProp,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(null);

  const callbacksRef = useRef({
    onInspectCard,
    onInspectShowcaseProp,
    onWebGLError,
  });
  callbacksRef.current = {
    onInspectCard,
    onInspectShowcaseProp,
    onWebGLError,
  };

  const liveDataRef = useRef({
    players,
    displayedEvidenceRounds,
    cardTags,
    isGameOver,
    status: room.status,
  });
  liveDataRef.current = {
    players,
    displayedEvidenceRounds,
    cardTags,
    isGameOver,
    status: room.status,
  };

  const liveRef = useRef({
    status: room.status,
    isGameOver,
    focusedCardId: focusedCardId ?? null,
  });

  useEffect(() => {
    liveRef.current.status = room.status;
    liveRef.current.isGameOver = isGameOver;
    liveRef.current.focusedCardId = focusedCardId ?? null;
  }, [room.status, isGameOver, focusedCardId]);

  useEffect(() => {
    bundleRef.current?.setPaused(isPaused);
  }, [isPaused]);

  const playersSuspectKey = useMemo(
    () =>
      players
        .map((p) => `${p.id}:${p.dmIsAlive === false ? 0 : 1}`)
        .join('|'),
    [players]
  );

  const cardsRenderKey = useMemo(() => {
    const roundPart = displayedEvidenceRounds
      .map(
        (r) =>
          `${r.roundNumber}:${r.cardIds.join(',')}:${r.eliminatedFakeCardId || ''}:${
            isGameOver ? r.realCardId || '' : ''
          }`
      )
      .join('|');
    const tagsPart = Object.entries(cardTags)
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => `${k}=${v}`)
      .join(',');
    return `${roundPart}__${tagsPart}__${room.status}__${isGameOver ? 1 : 0}`;
  }, [displayedEvidenceRounds, cardTags, isGameOver, room.status]);

  const sceneContextRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    cardsGroup: THREE.Group;
    centerpieceGroup: THREE.Group;
    deskShowcaseTargets: THREE.Object3D[];
    suspectRingGroup: THREE.Group;
    activeCardHandles: CardHandleWithBaseScale[];
    raycaster: THREE.Raycaster;
    pointerNdc: THREE.Vector2;
  } | null>(null);

  const performTapRaycast = useCallback((clientX: number, clientY: number) => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    const rect = ctx.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    ctx.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ctx.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ctx.raycaster.setFromCamera(ctx.pointerNdc, ctx.camera);

    // 1. Check 3D Evidence Cards first during active deduction phases
    if (ctx.activeCardHandles.length > 0) {
      const cardHits = ctx.raycaster.intersectObjects(ctx.cardsGroup.children, true);
      for (const hit of cardHits) {
        let curr: THREE.Object3D | null = hit.object;
        while (curr) {
          if (
            curr.userData &&
            curr.userData.interactiveType === 'dm_evidence_card' &&
            curr.userData.cardId
          ) {
            callbacksRef.current.onInspectCard(
              String(curr.userData.cardId),
              Number(curr.userData.roundNumber || 1)
            );
            return;
          }
          curr = curr.parent;
        }
      }
    }

    // 2. Check Showcase Props (Lobby/Night centerpiece + perimeter desk Crowbar & Magnifier)
    const showcaseTargets: THREE.Object3D[] = ctx.centerpieceGroup.visible
      ? [ctx.centerpieceGroup, ...ctx.deskShowcaseTargets]
      : ctx.deskShowcaseTargets;

    const propHits = ctx.raycaster.intersectObjects(showcaseTargets, true);
    for (const hit of propHits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        if (
          curr.userData &&
          curr.userData.interactiveType === 'dm_showcase_prop' &&
          curr.userData.showcaseId
        ) {
          callbacksRef.current.onInspectShowcaseProp?.(
            curr.userData.showcaseId as ShowcasePropId
          );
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
  } = useDyingMessageOrbitGestures(performTapRaycast);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x0b0f19,
        nightMood: true,
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }

    bundleRef.current = bundle;
    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 840, 280);
    const height = Math.max(container.clientHeight || 520, 200);
    const initialRowCount = Math.max(
      liveDataRef.current.displayedEvidenceRounds.length,
      1
    );
    const initialFraming = applyResponsiveFraming(
      width / height,
      initialRowCount,
      true
    );

    // Keep table and golden truth-reveal cards crisp even at pulled-back portrait distances
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.density = 0.022;
    }

    const camera = new THREE.PerspectiveCamera(
      initialFraming.fov,
      width / height,
      0.1,
      70
    );
    const initHoriz =
      Math.cos(initialFraming.defaultPitch) * initialFraming.defaultDistance;
    const initY = Math.max(
      0.65,
      Math.sin(initialFraming.defaultPitch) * initialFraming.defaultDistance
    );
    camera.position.set(0, initY, initHoriz);
    camera.lookAt(0, 0.12, 0.08);

    const tableStage = createDetectiveNoirTableStage();
    attachShowcaseInteractive(tableStage.tableCrowbar, 'crowbar', [1.45, 0.72, 0.85], 0.2);
    attachShowcaseInteractive(tableStage.tableMagnifier, 'magnifier', [1.1, 0.7, 1.1], 0.2);
    scene.add(tableStage.group);

    const ghostLight = new THREE.PointLight(0xa855f7, 1.35, 11, 1.6);
    ghostLight.position.set(2.8, 3.2, -1.9);
    scene.add(ghostLight);

    const focusSpot = new THREE.PointLight(0xfbbf24, 0, 5.8, 1.7);
    focusSpot.position.set(0, 1.85, 0);
    scene.add(focusSpot);

    const cardsGroup = new THREE.Group();
    scene.add(cardsGroup);

    const centerpiece = createLobbyShowcaseCenterpiece();
    scene.add(centerpiece.group);

    const suspectRingGroup = new THREE.Group();
    scene.add(suspectRingGroup);

    sceneContextRef.current = {
      scene,
      camera,
      renderer,
      cardsGroup,
      centerpieceGroup: centerpiece.group,
      deskShowcaseTargets: [tableStage.tableCrowbar, tableStage.tableMagnifier],
      suspectRingGroup,
      activeCardHandles: [],
      raycaster: new THREE.Raycaster(),
      pointerNdc: new THREE.Vector2(),
    };

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 280, 200, () => {
      const rowCount = Math.max(
        liveDataRef.current.displayedEvidenceRounds.length,
        1
      );
      const framing = applyResponsiveFraming(camera.aspect, rowCount, false);
      if (Math.abs(camera.fov - framing.fov) > 0.05) {
        camera.fov = framing.fov;
        camera.updateProjectionMatrix();
      }
    });

    const currentLookAt = new THREE.Vector3(0, 0.12, 0.08);
    const targetLookAt = new THREE.Vector3(0, 0.12, 0.08);
    const focusTargetPos = new THREE.Vector3(0, 1.85, 0);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const lv = liveRef.current;
      const orb = orbitRef.current;
      const ctx = sceneContextRef.current;

      const isNight =
        lv.status === 'dm_night_kill' ||
        lv.status === 'dm_victim_clue' ||
        lv.status === 'dm_special_roles';

      const flicker = Math.sin(elapsed * 8.5) * 0.08;
      tableStage.lampLight.intensity = (isNight ? 1.15 : 2.65) + flicker;
      ghostLight.intensity = isNight
        ? 2.2 + Math.sin(elapsed * 3.5) * 0.45
        : 1.25;

      if (ctx && ctx.centerpieceGroup.visible) {
        centerpiece.updateAnimation(elapsed);
      }

      let focusedHandle: CardHandleWithBaseScale | null = null;
      const cardAnimAlpha = dampAlpha(9.0, dt);

      if (ctx) {
        ctx.activeCardHandles.forEach((h, idx) => {
          const isFocused = Boolean(lv.focusedCardId && h.cardId === lv.focusedCardId);
          if (isFocused) focusedHandle = h;

          h.propHolder.rotation.y = elapsed * (isFocused ? 1.15 : 0.72) + idx * 0.9;
          h.propHolder.position.y =
            (isFocused ? 0.22 : 0.16) + Math.sin(elapsed * 2.4 + idx * 1.1) * 0.045;

          h.root.position.y = THREE.MathUtils.lerp(
            h.root.position.y,
            isFocused ? 0.2 : 0.03,
            cardAnimAlpha
          );

          const nextScale = THREE.MathUtils.lerp(
            h.root.scale.x,
            h.baseScale * (isFocused ? 1.05 : 1.0),
            cardAnimAlpha
          );
          h.root.scale.setScalar(nextScale);

          const desiredGlow = isFocused
            ? 1.5 + Math.sin(elapsed * 5.2) * 0.3
            : 0.75;
          h.glowRingMat.emissiveIntensity = THREE.MathUtils.lerp(
            h.glowRingMat.emissiveIntensity,
            desiredGlow,
            cardAnimAlpha
          );

          if (h.bloodTokenGroup.visible) {
            h.bloodTokenGroup.position.y =
              0.22 + Math.sin(elapsed * 3.2 + idx) * 0.055;
            h.bloodTokenGroup.rotation.y = elapsed * 1.2;
          }
        });
      }

      const focusAlpha = dampAlpha(6.0, dt);
      if (focusedHandle) {
        const fh = focusedHandle as CardHandleWithBaseScale;
        targetLookAt.set(fh.root.position.x * 0.72, 0.22, fh.root.position.z * 0.72);
        focusTargetPos.set(fh.root.position.x, 1.85, fh.root.position.z);
        focusSpot.position.lerp(focusTargetPos, focusAlpha);
        focusSpot.intensity = THREE.MathUtils.lerp(focusSpot.intensity, 2.2, focusAlpha);
      } else {
        targetLookAt.set(0, 0.12, 0.08);
        focusSpot.intensity = THREE.MathUtils.lerp(focusSpot.intensity, 0, focusAlpha);
      }
      currentLookAt.lerp(targetLookAt, focusAlpha);

      const camAlpha = dampAlpha(7.5, dt);
      orb.currentYaw = THREE.MathUtils.lerp(orb.currentYaw, orb.targetYaw, camAlpha);
      orb.currentPitch = THREE.MathUtils.lerp(orb.currentPitch, orb.targetPitch, camAlpha);
      orb.currentDistance = THREE.MathUtils.lerp(
        orb.currentDistance,
        orb.targetDistance,
        camAlpha
      );

      const idleSway = orb.userInteracted ? 0 : Math.sin(elapsed * 0.16) * 0.07;
      const effectiveYaw = orb.currentYaw + idleSway;
      const horizRadius = Math.cos(orb.currentPitch) * orb.currentDistance;
      const verticalY = Math.max(0.65, Math.sin(orb.currentPitch) * orb.currentDistance);

      camera.position.set(
        currentLookAt.x + Math.sin(effectiveYaw) * horizRadius,
        currentLookAt.y + verticalY,
        currentLookAt.z + Math.cos(effectiveYaw) * horizRadius
      );
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      bundleRef.current = null;
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (sceneContextRef.current) {
        sceneContextRef.current.activeCardHandles.forEach((h) => h.disposeCard());
        sceneContextRef.current = null;
      }
      dispose();
    };
  }, [orbitRef, applyResponsiveFraming]);

  // Synchronize Suspect Perimeter 3D Tokens
  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    while (ctx.suspectRingGroup.children.length > 0) {
      const child = ctx.suspectRingGroup.children[0];
      ctx.suspectRingGroup.remove(child);
      disposeObjectTree(child);
    }

    const latestPlayers = liveDataRef.current.players;
    const count = Math.max(latestPlayers.length, 1);
    latestPlayers.forEach((p, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      const radius = 4.35;
      const tokenMat = new THREE.MeshStandardMaterial({
        color: p.dmIsAlive === false ? 0x9333ea : 0xf59e0b,
        roughness: 0.25,
        metalness: 0.78,
      });
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.26, 0.12, 20),
        tokenMat
      );
      ped.position.set(
        Math.cos(angle) * radius,
        0.06,
        Math.sin(angle) * radius * 0.68
      );
      ctx.suspectRingGroup.add(ped);
    });
  }, [playersSuspectKey]);

  // Synchronize 3D Evidence Cards on the table
  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    const {
      displayedEvidenceRounds: latestRounds,
      cardTags: latestTags,
      isGameOver: latestGameOver,
      status: latestStatus,
    } = liveDataRef.current;

    ctx.activeCardHandles.forEach((h) => {
      ctx.cardsGroup.remove(h.root);
      h.disposeCard();
    });
    ctx.activeCardHandles = [];

    const hasEvidenceToDisplay =
      latestRounds.length > 0 &&
      (latestStatus === 'dm_day_discussion' ||
        latestStatus === 'dm_voting' ||
        latestStatus === 'dm_round_verdict' ||
        latestStatus === 'dm_game_over');

    ctx.centerpieceGroup.visible = !hasEvidenceToDisplay;
    if (!hasEvidenceToDisplay) return;

    const maxAnisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
    const totalRows = latestRounds.length;

    // Refit framing smoothly whenever multi-row Game Over spread expands or collapses
    const framing = applyResponsiveFraming(
      ctx.camera.aspect,
      Math.max(totalRows, 1),
      false
    );
    if (Math.abs(ctx.camera.fov - framing.fov) > 0.05) {
      ctx.camera.fov = framing.fov;
      ctx.camera.updateProjectionMatrix();
    }

    latestRounds.forEach((evRound, rowIdx) => {
      const zOffset =
        totalRows === 1 ? 0.12 : (rowIdx - (totalRows - 1) / 2) * 1.85;
      const cardScale = totalRows > 1 ? 0.78 : 1.0;

      evRound.cardIds.forEach((cardId, colIdx) => {
        const card = getDyingMessageCardById(cardId);
        if (!card) return;

        const handle = create3DEvidenceCardAssembly(card, {
          indexNumber: colIdx + 1,
          roundNumber: evRound.roundNumber,
          isEliminatedFake: evRound.eliminatedFakeCardId === cardId,
          isRealTruthRevealed: latestGameOver && evRound.realCardId === cardId,
          tag: latestTags[cardId] || null,
          maxAnisotropy,
        });

        const xSpread = totalRows > 1 ? 1.65 : 1.98;
        handle.root.position.set((colIdx - 1) * xSpread, 0.03, zOffset);
        handle.root.scale.setScalar(cardScale);
        handle.root.rotation.y = (1 - colIdx) * 0.09;

        ctx.cardsGroup.add(handle.root);
        ctx.activeCardHandles.push({ ...handle, baseScale: cardScale });
      });
    });
  }, [cardsRenderKey, applyResponsiveFraming]);

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#0b0f19] select-none touch-none cursor-grab active:cursor-grabbing"
      {...bindGestures}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Camera Orbit / Zoom / Reset Toolbar (Solid surface, no backdrop-blur over WebGL) */}
      <div
        className={`absolute right-2.5 z-10 flex flex-col items-end gap-1.5 ${
          topRightOffset ? 'top-13' : 'top-2.5'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleZoomBy(-0.95)}
            aria-label="ซูมเข้าโต๊ะ 3D"
            title="ซูมเข้าโต๊ะ 3D"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-sky-400/40 text-sky-200 flex items-center justify-center shadow-lg cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomBy(0.95)}
            aria-label="ซูมออกโต๊ะ 3D"
            title="ซูมออกโต๊ะ 3D"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-sky-400/40 text-sky-200 flex items-center justify-center shadow-lg cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetCamera}
            aria-label="รีเซ็ตมุมกล้องโต๊ะ 3D"
            title="รีเซ็ตมุมกล้อง"
            className="h-10 sm:h-9 px-2.5 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-amber-400/50 text-amber-300 text-xs font-black flex items-center gap-1 shadow-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">รีเซ็ตกล้อง</span>
          </button>
        </div>

        <div className="pointer-events-none hidden sm:block rounded-lg bg-slate-950/85 border border-sky-400/30 px-2.5 py-0.5 text-[10px] font-bold text-sky-200/90 shadow">
          🧊 ลากหมุน 360° · ถ่างนิ้วซูม · แตะโมเดลเพื่อส่องดู
        </div>
      </div>
    </div>
  );
};
