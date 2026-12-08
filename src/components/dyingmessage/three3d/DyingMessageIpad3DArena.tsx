import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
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
} from '../../cheesethief/three3d/cheeseThiefModels';
import {
  EvidenceCard3DHandle,
  create3DEvidenceCardAssembly,
  createDetectiveNoirTableStage,
  createProcedural3DCrowbar,
  createProcedural3DNecklace,
  createProcedural3DShirt,
} from './dyingMessage3DModels';

export interface DyingMessageIpad3DArenaProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  displayedEvidenceRounds: DyingMessageEvidenceRound[];
  cardTags: Record<string, 'likely_real' | 'likely_fake' | null>;
  isGameOver: boolean;
  isPaused?: boolean;
  onInspectCard: (cardId: string, roundNumber: number) => void;
  onWebGLError?: () => void;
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
  onInspectCard,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(null);
  const dragXRef = useRef<number | null>(null);
  const dragMovedRef = useRef<boolean>(false);

  const callbacksRef = useRef({ onInspectCard, onWebGLError });
  callbacksRef.current = { onInspectCard, onWebGLError };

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
    orbitDragYaw: 0,
    isGameOver,
  });

  useEffect(() => {
    liveRef.current.status = room.status;
    liveRef.current.isGameOver = isGameOver;
  }, [room.status, isGameOver]);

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

  // Serialize displayed cards + tags so we rebuild the 3D cards on the table whenever round/tags change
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

  // Keep references to the scene and active 3D card handles so we can update cards without tearing down the WebGL context
  const sceneContextRef = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    cardsGroup: THREE.Group;
    centerpieceGroup: THREE.Group;
    suspectRingGroup: THREE.Group;
    activeCardHandles: EvidenceCard3DHandle[];
  } | null>(null);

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
    const width = Math.max(container.clientWidth || 840, 320);
    const height = Math.max(container.clientHeight || 520, 240);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 5.15, 5.45);
    camera.lookAt(0, 0.15, 0.1);

    // 1. 3D Detective Noir Table Stage (Walnut Desk, Brass Lamp, Red Strings, 3D Crowbar, 3D Magnifier)
    const tableStage = createDetectiveNoirTableStage();
    scene.add(tableStage.group);

    // 2. Atmospheric Forensic Rim Lights (Amethyst Ghost Light + Police Siren Rim)
    const ghostLight = new THREE.PointLight(0xa855f7, 1.35, 11, 1.6);
    ghostLight.position.set(2.8, 3.2, -1.9);
    scene.add(ghostLight);

    const cardsGroup = new THREE.Group();
    scene.add(cardsGroup);

    // 3. Crime Scene 3D Showcase Centerpiece (Shown during Lobby / Night Kill / Clue Phase before cards are dealt)
    const centerpieceGroup = new THREE.Group();
    const heroCrowbar = createProcedural3DCrowbar(1.45);
    heroCrowbar.position.set(-1.35, 0.24, 0.15);
    heroCrowbar.rotation.set(0.25, 0.35, -0.15);
    centerpieceGroup.add(heroCrowbar);

    const heroNecklace = createProcedural3DNecklace(0xfbbf24, 0x38bdf8, 1.35);
    heroNecklace.position.set(0, 0.22, -0.1);
    centerpieceGroup.add(heroNecklace);

    const heroShirt = createProcedural3DShirt(0x0284c7, 0xf8fafc, 1.25);
    heroShirt.position.set(1.42, 0.42, 0.1);
    heroShirt.rotation.y = -0.35;
    centerpieceGroup.add(heroShirt);

    scene.add(centerpieceGroup);

    // 4. Suspect Perimeter 3D Tokens around the table edge (updated dynamically without WebGL teardown)
    const suspectRingGroup = new THREE.Group();
    scene.add(suspectRingGroup);

    sceneContextRef.current = {
      scene,
      renderer,
      cardsGroup,
      centerpieceGroup,
      suspectRingGroup,
      activeCardHandles: [],
    };

    // Raycaster for tapping on any 3D Evidence Card or its floating 3D Prop (Crowbar, Necklace, Shirt, etc.)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handleCanvasPointerUp = (ev: PointerEvent) => {
      if (dragMovedRef.current) return;
      const ctx = sceneContextRef.current;
      if (!ctx || ctx.activeCardHandles.length === 0) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(ctx.cardsGroup.children, true);
      for (const hit of hits) {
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
    };

    renderer.domElement.addEventListener('pointerup', handleCanvasPointerUp);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 320, 240);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const lv = liveRef.current;
      const ctx = sceneContextRef.current;

      const isNight =
        lv.status === 'dm_night_kill' ||
        lv.status === 'dm_victim_clue' ||
        lv.status === 'dm_special_roles';

      // Desk lamp warm flicker & night dimming
      const flicker = Math.sin(elapsed * 8.5) * 0.08;
      tableStage.lampLight.intensity = (isNight ? 1.15 : 2.65) + flicker;
      ghostLight.intensity = isNight
        ? 2.2 + Math.sin(elapsed * 3.5) * 0.45
        : 1.25;

      // Subtle floating & rotation of the 3D crime scene props when in lobby/night
      if (ctx && ctx.centerpieceGroup.visible) {
        heroCrowbar.rotation.y = 0.35 + Math.sin(elapsed * 1.3) * 0.25;
        heroCrowbar.position.y = 0.24 + Math.sin(elapsed * 2.1) * 0.05;

        heroNecklace.rotation.y = elapsed * 0.65;
        heroNecklace.position.y = 0.22 + Math.cos(elapsed * 2.3) * 0.05;

        heroShirt.rotation.y = -0.35 + Math.sin(elapsed * 1.5) * 0.28;
        heroShirt.position.y = 0.42 + Math.sin(elapsed * 2.0 + 1) * 0.05;
      }

      // Animate every 3D Evidence Card & its floating 3D Prop (Necklace, Crowbar, Shirt, Glasses, etc.)
      if (ctx) {
        ctx.activeCardHandles.forEach((h, idx) => {
          // Rotate the 3D object standing on top of the card so everyone around the iPad sees all angles!
          h.propHolder.rotation.y = elapsed * 0.72 + idx * 0.9;
          h.propHolder.position.y =
            0.16 + Math.sin(elapsed * 2.4 + idx * 1.1) * 0.045;

          // Bob the ghostly blood finger token above the card corner
          if (h.bloodTokenGroup.visible) {
            h.bloodTokenGroup.position.y =
              0.22 + Math.sin(elapsed * 3.2 + idx) * 0.055;
            h.bloodTokenGroup.rotation.y = elapsed * 1.2;
          }
        });
      }

      // Smooth frame-rate-independent orbit camera around the 3D Detective Evidence Table
      const camYaw = lv.orbitDragYaw + Math.sin(elapsed * 0.16) * 0.08;
      const camRadius = 5.35;
      const camHeight = 4.95;
      const camAlpha = dampAlpha(5.0, dt);
      camera.position.x = THREE.MathUtils.lerp(
        camera.position.x,
        Math.sin(camYaw) * camRadius,
        camAlpha
      );
      camera.position.y = THREE.MathUtils.lerp(
        camera.position.y,
        camHeight,
        camAlpha
      );
      camera.position.z = THREE.MathUtils.lerp(
        camera.position.z,
        Math.cos(camYaw) * camRadius,
        camAlpha
      );
      camera.lookAt(0, 0.12, 0.08);

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      bundleRef.current = null;
      renderer.domElement.removeEventListener(
        'pointerup',
        handleCanvasPointerUp
      );
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      if (sceneContextRef.current) {
        sceneContextRef.current.activeCardHandles.forEach((h) =>
          h.disposeCard()
        );
        sceneContextRef.current = null;
      }
      dispose();
    };
  }, []);

  // Synchronize Suspect Perimeter 3D Tokens whenever players join/leave or ghost status changes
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

  // Synchronize the 3D Evidence Cards & 3D Object Models on the table whenever evidence rounds or tags change
  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    const {
      displayedEvidenceRounds: latestRounds,
      cardTags: latestTags,
      isGameOver: latestGameOver,
      status: latestStatus,
    } = liveDataRef.current;

    // Dispose previous 3D card handles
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

    latestRounds.forEach((evRound, rowIdx) => {
      const zOffset =
        totalRows === 1
          ? 0.12
          : (rowIdx - (totalRows - 1) / 2) * 1.85;
      const cardScale = totalRows > 1 ? 0.78 : 1.0;

      evRound.cardIds.forEach((cardId, colIdx) => {
        const card = getDyingMessageCardById(cardId);
        if (!card) return;

        const isEliminatedFake = evRound.eliminatedFakeCardId === cardId;
        const isRealTruthRevealed =
          latestGameOver && evRound.realCardId === cardId;
        const tag = latestTags[cardId] || null;

        const handle = create3DEvidenceCardAssembly(card, {
          indexNumber: colIdx + 1,
          roundNumber: evRound.roundNumber,
          isEliminatedFake,
          isRealTruthRevealed,
          tag,
          maxAnisotropy,
        });

        const xSpread = totalRows > 1 ? 1.65 : 1.98;
        const xPos = (colIdx - 1) * xSpread;

        handle.root.position.set(xPos, 0.03, zOffset);
        handle.root.scale.setScalar(cardScale);
        // Subtle fan tilt so outer cards face the center camera cleanly
        handle.root.rotation.y = (1 - colIdx) * 0.09;

        ctx.cardsGroup.add(handle.root);
        ctx.activeCardHandles.push(handle);
      });
    });
  }, [cardsRenderKey]);

  return (
    <div
      className="relative w-full h-full overflow-hidden rounded-3xl border-2 border-sky-500/35 bg-[#0b0f19] shadow-2xl select-none"
      onPointerDown={(e) => {
        dragXRef.current = e.clientX;
        dragMovedRef.current = false;
      }}
      onPointerMove={(e) => {
        if (dragXRef.current === null) return;
        const dx = e.clientX - dragXRef.current;
        if (Math.abs(dx) > 6) {
          dragMovedRef.current = true;
        }
        dragXRef.current = e.clientX;
        liveRef.current.orbitDragYaw = THREE.MathUtils.clamp(
          liveRef.current.orbitDragYaw + dx * 0.0045,
          -0.95,
          0.95
        );
      }}
      onPointerUp={() => {
        dragXRef.current = null;
      }}
      onPointerCancel={() => {
        dragXRef.current = null;
      }}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Subtle Corner Helper Pill for 3D Table Gestures */}
      <div className="pointer-events-none absolute bottom-2.5 right-3 z-10 rounded-xl bg-slate-950/85 border border-sky-400/35 px-3 py-1 text-[11px] font-bold text-sky-200 shadow-lg">
        🧊 ลากนิ้วหมุนโต๊ะ 3D · แตะที่การ์ดหรือโมเดล 3D บนโต๊ะเพื่อส่องซูม 360°
      </div>
    </div>
  );
};
