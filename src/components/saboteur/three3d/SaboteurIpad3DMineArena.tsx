import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  SabBoardMap,
  SabPlacedTile,
  computeReachablePorts,
  coordKey,
} from '../../../utils/saboteurEngine';
import {
  createBoardgameRenderer,
  dampAlpha,
} from '../../../utils/three3d/rendererCore';
import {
  createProcedural3DPickaxe,
  createProcedural3DRockfallPile,
  Saboteur3DShowcaseItem,
} from './saboteur3DModels';
import { createSaboteurIpadCavernStage } from './models/saboteurCavernStage';
import { rebuildSaboteurIpad3DGrid } from './models/saboteurIpadGridBuilder';
import { useSaboteurOrbitGestures } from './useSaboteurOrbitGestures';

export interface SaboteurIpad3DMineArenaProps {
  board: SabBoardMap;
  validPlacementCoords?: { x: number; y: number }[];
  selectedPathCardId?: string | null;
  selectedPathRotated?: boolean;
  selectableRockfallMode?: boolean;
  previewCoord?: { x: number; y: number } | null;
  highlightCoord?: string;
  lastEventKind?: string;
  focusRequestNonce?: number;
  isPaused?: boolean;
  topRightOffset?: boolean;
  onSelectEmptyCoord?: (x: number, y: number) => void;
  onSelectRockfallCoord?: (x: number, y: number) => void;
  onInspectTileOrProp: (payload: {
    tile?: SabPlacedTile;
    coordKey?: string;
    showcaseItem?: Saboteur3DShowcaseItem;
  }) => void;
  onWebGLError?: () => void;
}

const DEFAULT_YAW = 0;
const DEFAULT_PITCH = 0.78;
const DEFAULT_DISTANCE = 9.5;
const TEMP_FOCUS_SECONDS = 2.6;

export const SaboteurIpad3DMineArena: React.FC<
  SaboteurIpad3DMineArenaProps
> = ({
  board,
  validPlacementCoords = [],
  selectedPathCardId = null,
  selectedPathRotated = false,
  selectableRockfallMode = false,
  previewCoord = null,
  highlightCoord,
  lastEventKind,
  focusRequestNonce = 0,
  isPaused = false,
  topRightOffset = false,
  onSelectEmptyCoord,
  onSelectRockfallCoord,
  onInspectTileOrProp,
  onWebGLError,
}) => {
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(null);

  // Native non-passive touchmove guard directly on the 3D WebGL arena so iPadOS Safari never triggers swipe-down dismiss or bounce
  useEffect(() => {
    const el = arenaRef.current;
    if (!el) return;
    const preventNativeTouchScroll = (e: TouchEvent) => {
      e.preventDefault();
    };
    el.addEventListener('touchmove', preventNativeTouchScroll, {
      passive: false,
    });
    return () => {
      el.removeEventListener('touchmove', preventNativeTouchScroll);
    };
  }, []);

  const callbacksRef = useRef({
    onSelectEmptyCoord,
    onSelectRockfallCoord,
    onInspectTileOrProp,
    onWebGLError,
  });
  callbacksRef.current = {
    onSelectEmptyCoord,
    onSelectRockfallCoord,
    onInspectTileOrProp,
    onWebGLError,
  };

  const liveRef = useRef({
    actionAnimTimer: 0,
    tempFocusTimer: 0,
    hasHighlightPos: false,
    activeHighlightWorldPos: new THREE.Vector3(0, 0, 0),
    activeEffectType: 'dig' as 'dig' | 'rockfall' | 'gold',
  });

  useEffect(() => {
    bundleRef.current?.setPaused(isPaused);
  }, [isPaused]);

  const connectedTileSet = useMemo(() => {
    const reachablePorts = computeReachablePorts(board);
    const connected = new Set<string>();
    for (const portKey of reachablePorts) {
      const [coord] = portKey.split(':');
      if (coord) connected.add(coord);
    }
    for (const [k, t] of Object.entries(board)) {
      if (t.isStart) connected.add(k);
    }
    return connected;
  }, [board]);

  const validCoordSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of validPlacementCoords) {
      s.add(coordKey(c.x, c.y));
    }
    return s;
  }, [validPlacementCoords]);

  const liveDataRef = useRef({
    board,
    connectedTileSet,
    validPlacementCoords,
    validCoordSet,
    selectedPathCardId,
    selectedPathRotated,
    selectableRockfallMode,
    previewCoord,
    highlightCoord,
  });
  liveDataRef.current = {
    board,
    connectedTileSet,
    validPlacementCoords,
    validCoordSet,
    selectedPathCardId,
    selectedPathRotated,
    selectableRockfallMode,
    previewCoord,
    highlightCoord,
  };

  const boardSignature = useMemo(() => {
    const entries = Object.entries(board)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([k, t]) =>
          `${k}:${t.cardId}:${t.rotated ? 1 : 0}:${t.revealed ? 1 : 0}`
      )
      .join('|');
    const validSig = validPlacementCoords.map((c) => `${c.x},${c.y}`).join(';');
    const previewSig = previewCoord ? `${previewCoord.x},${previewCoord.y}` : '';
    return `${entries}__${validSig}__${selectedPathCardId || ''}__${
      selectedPathRotated ? 1 : 0
    }__${selectableRockfallMode ? 1 : 0}__${previewSig}__${
      highlightCoord || ''
    }__${lastEventKind || ''}`;
  }, [
    board,
    validPlacementCoords,
    selectedPathCardId,
    selectedPathRotated,
    selectableRockfallMode,
    previewCoord,
    highlightCoord,
    lastEventKind,
  ]);

  // Allow user tapping the event strip on iPad to smoothly re-focus the highlighted tile
  useEffect(() => {
    if (focusRequestNonce > 0 && liveRef.current.hasHighlightPos) {
      liveRef.current.tempFocusTimer = TEMP_FOCUS_SECONDS;
    }
  }, [focusRequestNonce]);

  const sceneCtxRef = useRef<{
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    tilesGroup: THREE.Group;
    beaconsGroup: THREE.Group;
    interactiveProps: THREE.Object3D[];
    raycaster: THREE.Raycaster;
    pointerNdc: THREE.Vector2;
  } | null>(null);

  const handleTapRaycast = useCallback((clientX: number, clientY: number) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const rect = ctx.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    ctx.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ctx.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ctx.raycaster.setFromCamera(ctx.pointerNdc, ctx.camera);

    // 1. Prioritize active placement pedestals / rockfall beacons when active player has selected a card
    const beaconHits = ctx.raycaster.intersectObjects(
      ctx.beaconsGroup.children,
      true
    );
    for (const hit of beaconHits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        if (
          curr.userData?.interactiveAction === 'place_path' &&
          typeof curr.userData.x === 'number' &&
          typeof curr.userData.y === 'number'
        ) {
          callbacksRef.current.onSelectEmptyCoord?.(
            curr.userData.x,
            curr.userData.y
          );
          return;
        }
        if (
          curr.userData?.interactiveAction === 'rockfall' &&
          typeof curr.userData.x === 'number' &&
          typeof curr.userData.y === 'number'
        ) {
          callbacksRef.current.onSelectRockfallCoord?.(
            curr.userData.x,
            curr.userData.y
          );
          return;
        }
        curr = curr.parent;
      }
    }

    // 2. Check 3D tunnel tiles (rockfall target or modal inspection)
    const tileHits = ctx.raycaster.intersectObjects(ctx.tilesGroup.children, true);
    for (const hit of tileHits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        if (
          curr.userData?.interactiveAction === 'rockfall' &&
          typeof curr.userData.x === 'number' &&
          typeof curr.userData.y === 'number'
        ) {
          callbacksRef.current.onSelectRockfallCoord?.(
            curr.userData.x,
            curr.userData.y
          );
          return;
        }
        if (curr.userData?.interactiveTile) {
          callbacksRef.current.onInspectTileOrProp({
            tile: curr.userData.interactiveTile as SabPlacedTile,
            coordKey: String(curr.userData.coordKey || ''),
          });
          return;
        }
        curr = curr.parent;
      }
    }

    // 3. Check the 6 interactive perimeter dwarven equipment props
    const propHits = ctx.raycaster.intersectObjects(ctx.interactiveProps, true);
    for (const hit of propHits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        if (curr.userData?.interactiveShowcaseItem) {
          callbacksRef.current.onInspectTileOrProp({
            showcaseItem: curr.userData
              .interactiveShowcaseItem as Saboteur3DShowcaseItem,
          });
          return;
        }
        curr = curr.parent;
      }
    }
  }, []);

  const handleUserInteract = useCallback(() => {
    // Release temporary auto-focus immediately so manual 360° orbit never fights the user
    liveRef.current.tempFocusTimer = 0;
  }, []);

  const { orbitRef, handleZoomBy, handleResetCamera, bindGestures } =
    useSaboteurOrbitGestures({
      defaultYaw: DEFAULT_YAW,
      defaultPitch: DEFAULT_PITCH,
      defaultDistance: DEFAULT_DISTANCE,
      minPitch: 0.28,
      maxPitch: 1.38,
      minDistance: 4.5,
      maxDistance: 13.5,
      onTap: handleTapRaycast,
      onUserInteract: handleUserInteract,
    });

  const handleResetView = useCallback(() => {
    liveRef.current.tempFocusTimer = 0;
    handleResetCamera();
  }, [handleResetCamera]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x0d0907,
        nightMood: true,
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }

    bundleRef.current = bundle;
    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 880, 320);
    const height = Math.max(container.clientHeight || 520, 240);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 75);
    camera.position.set(0, 7.2, 6.4);
    camera.lookAt(0, 0, 0.15);

    const cavernStage = createSaboteurIpadCavernStage();
    scene.add(cavernStage.group);

    // Warm Cavern Torch Lights, Crystal Accent & Temporary Focus Spotlight
    const startTorchLight = new THREE.PointLight(0xffa733, 2.4, 12, 1.5);
    startTorchLight.position.set(-4.2, 2.6, 0);
    scene.add(startTorchLight);

    const goalVaultLight = new THREE.PointLight(0xfbbf24, 2.2, 12, 1.5);
    goalVaultLight.position.set(4.2, 2.8, 0);
    scene.add(goalVaultLight);

    const crystalFillLight = new THREE.PointLight(0x22d3ee, 1.35, 11, 1.6);
    crystalFillLight.position.set(0, 3.2, -2.5);
    scene.add(crystalFillLight);

    const focusSpot = new THREE.PointLight(0xfbbf24, 0, 5.5, 1.6);
    focusSpot.position.set(0, 2.0, 0);
    scene.add(focusSpot);

    const tilesGroup = new THREE.Group();
    scene.add(tilesGroup);

    const beaconsGroup = new THREE.Group();
    scene.add(beaconsGroup);

    const actionFxGroup = new THREE.Group();
    const pickaxeFx = createProcedural3DPickaxe(false, 1.15);
    pickaxeFx.visible = false;
    actionFxGroup.add(pickaxeFx);

    const rockfallFx = createProcedural3DRockfallPile(1.15);
    rockfallFx.visible = false;
    actionFxGroup.add(rockfallFx);
    scene.add(actionFxGroup);

    sceneCtxRef.current = {
      camera,
      renderer,
      tilesGroup,
      beaconsGroup,
      interactiveProps: cavernStage.interactiveProps,
      raycaster: new THREE.Raycaster(),
      pointerNdc: new THREE.Vector2(),
    };

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 320, 240);

    // Pre-allocated vectors for zero-GC animation loop
    const currentLookAt = new THREE.Vector3(0, 0, 0.15);
    const targetLookAt = new THREE.Vector3(0, 0, 0.15);
    const focusSpotTarget = new THREE.Vector3(0, 2.0, 0);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const lv = liveRef.current;
      const orb = orbitRef.current;

      startTorchLight.intensity = 2.3 + Math.sin(elapsed * 8.2) * 0.25;
      goalVaultLight.intensity = 2.1 + Math.cos(elapsed * 6.4) * 0.22;

      cavernStage.updateAnimation(elapsed);

      beaconsGroup.traverse((obj) => {
        if (obj.userData?.floatMarker) {
          const baseY = Number(obj.userData.baseY ?? 0.28);
          obj.position.y = baseY + Math.sin(elapsed * 3.8) * 0.06;
          obj.rotation.y = elapsed * 1.8;
        }
        if (obj.userData?.pulseRing) {
          const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
          obj.scale.set(pulse, pulse, 1);
        }
      });

      // Animate Pickaxe / Rockfall 3D Action FX on newly excavated/demolished tile
      if (lv.actionAnimTimer > 0) {
        lv.actionAnimTimer = Math.max(0, lv.actionAnimTimer - dt);
        const progress = 1 - lv.actionAnimTimer / 1.8;
        actionFxGroup.position.copy(lv.activeHighlightWorldPos);

        if (lv.activeEffectType === 'rockfall') {
          pickaxeFx.visible = false;
          rockfallFx.visible = true;
          const dropY = THREE.MathUtils.lerp(1.8, 0.14, Math.min(1, progress * 2.5));
          rockfallFx.position.set(0, dropY, 0);
          rockfallFx.rotation.y = progress * 2.2;
        } else {
          rockfallFx.visible = false;
          pickaxeFx.visible = true;
          pickaxeFx.position.set(0, 0.32, 0);
          pickaxeFx.rotation.z = Math.sin(progress * Math.PI * 4) * 0.65;
          pickaxeFx.rotation.y = elapsed * 1.4;
        }
      } else {
        pickaxeFx.visible = false;
        rockfallFx.visible = false;
      }

      // Temporary smooth auto-focus onto newly updated tile, yielding cleanly to user control
      const focusAlpha = dampAlpha(5.5, dt);
      if (lv.tempFocusTimer > 0 && lv.hasHighlightPos) {
        lv.tempFocusTimer = Math.max(0, lv.tempFocusTimer - dt);
        targetLookAt.set(
          lv.activeHighlightWorldPos.x * 0.65,
          0.12,
          lv.activeHighlightWorldPos.z * 0.65
        );
        focusSpotTarget.set(
          lv.activeHighlightWorldPos.x,
          1.95,
          lv.activeHighlightWorldPos.z
        );
        focusSpot.position.lerp(focusSpotTarget, focusAlpha);
        focusSpot.intensity = THREE.MathUtils.lerp(focusSpot.intensity, 2.4, focusAlpha);
      } else {
        targetLookAt.set(0, 0, 0.15);
        focusSpot.intensity = THREE.MathUtils.lerp(focusSpot.intensity, 0, focusAlpha);
      }
      currentLookAt.lerp(targetLookAt, focusAlpha);

      // Full 360° spherical orbit + vertical pitch + smooth zoom damping
      const camAlpha = dampAlpha(7.5, dt);
      orb.currentYaw = THREE.MathUtils.lerp(orb.currentYaw, orb.targetYaw, camAlpha);
      orb.currentPitch = THREE.MathUtils.lerp(
        orb.currentPitch,
        orb.targetPitch,
        camAlpha
      );
      orb.currentDistance = THREE.MathUtils.lerp(
        orb.currentDistance,
        orb.targetDistance,
        camAlpha
      );

      const idleSway = orb.userInteracted ? 0 : Math.sin(elapsed * 0.12) * 0.04;
      const effectiveYaw = orb.currentYaw + idleSway;
      const horizRadius = Math.cos(orb.currentPitch) * orb.currentDistance;
      const verticalY = Math.max(0.8, Math.sin(orb.currentPitch) * orb.currentDistance);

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
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      sceneCtxRef.current = null;
      dispose();
    };
  }, [orbitRef]);

  // Rebuild the 9x5 3D Mine Tunnel Grid & Draft Placement Previews whenever board or active draft changes
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const {
      board: latestBoard,
      connectedTileSet: latestConnected,
      validPlacementCoords: latestValidCoords,
      validCoordSet: latestValidSet,
      selectedPathCardId: latestSelectedCardId,
      selectedPathRotated: latestSelectedRotated,
      selectableRockfallMode: latestRockfallMode,
      previewCoord: latestPreviewCoord,
      highlightCoord: latestHighlight,
    } = liveDataRef.current;

    const out = rebuildSaboteurIpad3DGrid({
      tilesGroup: ctx.tilesGroup,
      beaconsGroup: ctx.beaconsGroup,
      board: latestBoard,
      connectedTileSet: latestConnected,
      validPlacementCoords: latestValidCoords,
      validCoordSet: latestValidSet,
      selectedPathCardId: latestSelectedCardId ?? null,
      selectedPathRotated: Boolean(latestSelectedRotated),
      selectableRockfallMode: Boolean(latestRockfallMode),
      previewCoord: latestPreviewCoord ?? null,
      highlightCoord: latestHighlight,
    });

    liveRef.current.hasHighlightPos = out.hasHighlightPos;
    if (out.hasHighlightPos) {
      liveRef.current.activeHighlightWorldPos.copy(out.highlightWorldPos);
      liveRef.current.activeEffectType = out.effectType;
      liveRef.current.actionAnimTimer = 1.8;
      liveRef.current.tempFocusTimer = TEMP_FOCUS_SECONDS;
    }
  }, [boardSignature]);

  return (
    <div
      ref={arenaRef}
      className="relative w-full h-full overflow-hidden overscroll-none bg-[#0d0907] select-none touch-none cursor-grab active:cursor-grabbing"
      {...bindGestures}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Camera Orbit / Zoom / Reset Toolbar (Solid dark stone, no backdrop-blur over WebGL) */}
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
            onClick={() => handleZoomBy(-1.1)}
            aria-label="ซูมเข้าเหมือง 3D"
            title="ซูมเข้าเหมือง 3D"
            className="w-9 h-9 rounded-xl bg-stone-950/90 hover:bg-stone-900 border border-amber-500/45 text-amber-200 flex items-center justify-center shadow-lg cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomBy(1.1)}
            aria-label="ซูมออกเหมือง 3D"
            title="ซูมออกเหมือง 3D"
            className="w-9 h-9 rounded-xl bg-stone-950/90 hover:bg-stone-900 border border-amber-500/45 text-amber-200 flex items-center justify-center shadow-lg cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="รีเซ็ตมุมกล้องเหมือง 3D"
            title="รีเซ็ตมุมกล้อง"
            className="h-9 px-2.5 rounded-xl bg-stone-950/90 hover:bg-stone-900 border border-amber-400/55 text-amber-300 text-xs font-black flex items-center gap-1 shadow-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">รีเซ็ตกล้อง</span>
          </button>
        </div>

        <div className="pointer-events-none hidden sm:block rounded-lg bg-stone-950/85 border border-amber-500/35 px-2.5 py-0.5 text-[10px] font-bold text-amber-200/90 shadow">
          ⛏️ ลากหมุน 360° · ถ่างนิ้วซูม · แตะอุโมงค์หรืออุปกรณ์เพื่อส่องดู
        </div>
      </div>
    </div>
  );
};
