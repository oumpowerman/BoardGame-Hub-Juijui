import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  SAB_GRID_MAX_X,
  SAB_GRID_MAX_Y,
  SAB_GRID_MIN_X,
  SAB_GRID_MIN_Y,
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
  create3DMineTileBlock,
  create3DTargetBeacon,
  create3DValidPlacementPedestal,
  createProcedural3DCrystalCluster,
  createProcedural3DGoldVault,
  createProcedural3DMinecart,
  createProcedural3DMinerLantern,
  createProcedural3DPickaxe,
  createProcedural3DRockfallPile,
  disposeThreeObject,
} from './saboteur3DModels';
import { useSaboteurOrbitGestures } from './useSaboteurOrbitGestures';

export type Mobile3DCameraView = 'high' | 'tilted';

export interface SaboteurMobile3DMineBoardProps {
  board: SabBoardMap;
  validPlacementCoords?: { x: number; y: number }[];
  selectedPathCardId?: string | null;
  selectedPathRotated?: boolean;
  selectableRockfallMode?: boolean;
  selectableGoalMapMode?: boolean;
  highlightCoord?: string;
  privatePeekedGoals?: Record<string, 'gold' | 'stone'>;
  cameraViewMode: Mobile3DCameraView;
  sizeMode?: 'mobile' | 'modal';
  isPaused?: boolean;
  onSelectEmptyCoord?: (x: number, y: number) => void;
  onSelectRockfallCoord?: (x: number, y: number) => void;
  onSelectGoalSlot?: (slotIndex: number) => void;
  onInspectTile?: (tile: SabPlacedTile, coordKeyStr: string) => void;
  onWebGLError?: () => void;
}

const DEFAULT_YAW = 0;
const DEFAULT_PITCH = 0.72;
const DEFAULT_DISTANCE = 9.4;

export const SaboteurMobile3DMineBoard: React.FC<
  SaboteurMobile3DMineBoardProps
> = ({
  board,
  validPlacementCoords = [],
  selectedPathCardId = null,
  selectedPathRotated = false,
  selectableRockfallMode = false,
  selectableGoalMapMode = false,
  highlightCoord,
  privatePeekedGoals,
  cameraViewMode,
  sizeMode = 'mobile',
  isPaused = false,
  onSelectEmptyCoord,
  onSelectRockfallCoord,
  onSelectGoalSlot,
  onInspectTile,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(null);

  const callbacksRef = useRef({
    onSelectEmptyCoord,
    onSelectRockfallCoord,
    onSelectGoalSlot,
    onInspectTile,
    onWebGLError,
  });
  callbacksRef.current = {
    onSelectEmptyCoord,
    onSelectRockfallCoord,
    onSelectGoalSlot,
    onInspectTile,
    onWebGLError,
  };

  const liveRef = useRef({
    cameraViewMode,
    aspect: 1.25,
    actionAnimTimer: 0,
    goalFocusBiasX: 0,
    activeHighlightWorldPos: new THREE.Vector3(0, 0, 0),
    activeEffectType: 'dig' as 'dig' | 'rockfall',
  });
  liveRef.current.cameraViewMode = cameraViewMode;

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

  const sceneSignature = useMemo(() => {
    const boardSig = Object.entries(board)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([k, t]) =>
          `${k}:${t.cardId}:${t.rotated ? 1 : 0}:${t.revealed ? 1 : 0}`
      )
      .join('|');
    const validSig = validPlacementCoords.map((c) => `${c.x},${c.y}`).join(';');
    const peekSig = privatePeekedGoals
      ? Object.entries(privatePeekedGoals)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `${k}=${v}`)
          .join(',')
      : '';
    return `${boardSig}__${validSig}__${selectedPathCardId || ''}__${
      selectedPathRotated ? 1 : 0
    }__${selectableRockfallMode ? 1 : 0}__${
      selectableGoalMapMode ? 1 : 0
    }__${highlightCoord || ''}__${peekSig}`;
  }, [
    board,
    validPlacementCoords,
    selectedPathCardId,
    selectedPathRotated,
    selectableRockfallMode,
    selectableGoalMapMode,
    highlightCoord,
    privatePeekedGoals,
  ]);

  const sceneCtxRef = useRef<{
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    tilesGroup: THREE.Group;
    beaconsGroup: THREE.Group;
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

    // Prioritize interactive placement pedestals & target beacons first for forgiving mobile taps
    const beaconHits = ctx.raycaster.intersectObjects(
      ctx.beaconsGroup.children,
      true
    );
    for (const hit of beaconHits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        const ud = curr.userData;
        if (ud?.interactiveAction === 'place') {
          callbacksRef.current.onSelectEmptyCoord?.(
            ud.x as number,
            ud.y as number
          );
          return;
        }
        if (ud?.interactiveAction === 'rockfall') {
          callbacksRef.current.onSelectRockfallCoord?.(
            ud.x as number,
            ud.y as number
          );
          return;
        }
        if (ud?.interactiveAction === 'map_goal') {
          callbacksRef.current.onSelectGoalSlot?.(ud.goalSlotIndex as number);
          return;
        }
        curr = curr.parent;
      }
    }

    // Fallback: check placed tiles (for rockfall / map peek / 360° tile inspect)
    const tileHits = ctx.raycaster.intersectObjects(ctx.tilesGroup.children, true);
    for (const hit of tileHits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        const ud = curr.userData;
        if (ud?.interactiveAction === 'rockfall') {
          callbacksRef.current.onSelectRockfallCoord?.(
            ud.x as number,
            ud.y as number
          );
          return;
        }
        if (ud?.interactiveAction === 'map_goal') {
          callbacksRef.current.onSelectGoalSlot?.(ud.goalSlotIndex as number);
          return;
        }
        if (ud?.interactiveTile) {
          callbacksRef.current.onInspectTile?.(
            ud.interactiveTile as SabPlacedTile,
            String(ud.coordKey || '')
          );
          return;
        }
        curr = curr.parent;
      }
    }
  }, []);

  const handleUserInteract = useCallback(() => {
    liveRef.current.goalFocusBiasX = 0;
  }, []);

  const { orbitRef, handleZoomBy, handleResetCamera, bindGestures } =
    useSaboteurOrbitGestures({
      defaultYaw: DEFAULT_YAW,
      defaultPitch: DEFAULT_PITCH,
      defaultDistance: DEFAULT_DISTANCE,
      minPitch: 0.3,
      maxPitch: 1.32,
      minDistance: 4.8,
      maxDistance: 13.8,
      maxPanX: 3.9,
      maxPanZ: 2.5,
      isPanMode: cameraViewMode === 'high',
      onTap: handleTapRaycast,
      onUserInteract: handleUserInteract,
    });

  // Gently bias mobile camera toward the right-hand goal vaults when Map Peek mode activates
  useEffect(() => {
    if (selectableGoalMapMode) {
      orbitRef.current.targetPanX = 2.1;
      orbitRef.current.targetPanZ = 0;
      liveRef.current.goalFocusBiasX = 1.6;
    } else {
      liveRef.current.goalFocusBiasX = 0;
    }
  }, [selectableGoalMapMode, orbitRef]);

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
    const {
      renderer,
      scene,
      scheduleNextFrame,
      attachResizeObserver,
      dispose,
    } = bundle;
    const initW = Math.max(container.clientWidth || 360, 260);
    const initH = Math.max(container.clientHeight || 290, 220);
    liveRef.current.aspect = initW / initH;

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 80);
    camera.position.set(0, 10.5, 3.2);
    camera.lookAt(0, 0, 0);

    // 1. Underground Basalt Cavern Base & Compact Rim Props
    const cavernGroup = new THREE.Group();
    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x16110e,
      roughness: 0.88,
      metalness: 0.08,
    });
    const timberMat = new THREE.MeshStandardMaterial({
      color: 0x5c3415,
      roughness: 0.65,
      metalness: 0.12,
    });

    const cavernSlab = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.34, 7.0),
      basaltMat
    );
    cavernSlab.position.y = -0.17;
    cavernSlab.receiveShadow = true;
    cavernGroup.add(cavernSlab);

    const topBeam = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 0.22, 0.22),
      timberMat
    );
    topBeam.position.set(0, 0.11, -3.35);
    cavernGroup.add(topBeam);

    const bottomBeam = topBeam.clone();
    bottomBeam.position.z = 3.35;
    cavernGroup.add(bottomBeam);

    const rimLantern = createProcedural3DMinerLantern(false, 0.82);
    rimLantern.position.set(-5.05, 0.02, 2.35);
    cavernGroup.add(rimLantern);

    const rimCrystal = createProcedural3DCrystalCluster(0.95);
    rimCrystal.position.set(-5.1, 0.02, -2.35);
    cavernGroup.add(rimCrystal);

    const rimCart = createProcedural3DMinecart(true, 0.82);
    rimCart.position.set(5.05, 0.02, 2.35);
    rimCart.rotation.y = -0.5;
    cavernGroup.add(rimCart);

    const rimGold = createProcedural3DGoldVault(0.8);
    rimGold.position.set(5.05, 0.02, -2.35);
    rimGold.rotation.y = -Math.PI * 0.65;
    cavernGroup.add(rimGold);

    scene.add(cavernGroup);

    const startTorchLight = new THREE.PointLight(0xffa733, 2.35, 13, 1.45);
    startTorchLight.position.set(-4.1, 2.8, 0);
    scene.add(startTorchLight);

    const goalVaultLight = new THREE.PointLight(0xfbbf24, 2.15, 13, 1.45);
    goalVaultLight.position.set(4.1, 2.9, 0);
    scene.add(goalVaultLight);

    const crystalFillLight = new THREE.PointLight(0x22d3ee, 1.25, 12, 1.55);
    crystalFillLight.position.set(0, 3.4, -2.4);
    scene.add(crystalFillLight);

    const tilesGroup = new THREE.Group();
    scene.add(tilesGroup);

    const beaconsGroup = new THREE.Group();
    scene.add(beaconsGroup);

    const actionFxGroup = new THREE.Group();
    const pickaxeFx = createProcedural3DPickaxe(false, 1.08);
    pickaxeFx.visible = false;
    actionFxGroup.add(pickaxeFx);

    const rockfallFx = createProcedural3DRockfallPile(1.08);
    rockfallFx.visible = false;
    actionFxGroup.add(rockfallFx);
    scene.add(actionFxGroup);

    sceneCtxRef.current = {
      camera,
      renderer,
      tilesGroup,
      beaconsGroup,
      raycaster: new THREE.Raycaster(),
      pointerNdc: new THREE.Vector2(),
    };

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 260, 220, () => {
      liveRef.current.aspect = camera.aspect;
    });

    const lookTarget = new THREE.Vector3(0, 0, 0);
    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const lv = liveRef.current;
      const orb = orbitRef.current;

      startTorchLight.intensity = 2.25 + Math.sin(elapsed * 7.8) * 0.22;
      goalVaultLight.intensity = 2.05 + Math.cos(elapsed * 6.2) * 0.2;
      rimCrystal.rotation.y = elapsed * 0.45;

      for (let i = 0; i < beaconsGroup.children.length; i++) {
        const grp = beaconsGroup.children[i];
        grp.traverse((child) => {
          if (child.userData?.floatMarker) {
            const baseY = (child.userData.baseY as number) || 0.3;
            child.position.y = baseY + Math.sin(elapsed * 3.4 + i * 0.7) * 0.06;
            child.rotation.y = elapsed * 1.9 + i * 0.5;
          }
          if (child.userData?.pulseRing) {
            const pulse = 1 + Math.sin(elapsed * 4.2 + i) * 0.08;
            child.scale.set(pulse, pulse, 1);
          }
        });
      }

      if (lv.actionAnimTimer > 0) {
        lv.actionAnimTimer = Math.max(0, lv.actionAnimTimer - dt);
        const progress = 1 - lv.actionAnimTimer / 1.6;
        actionFxGroup.position.copy(lv.activeHighlightWorldPos);

        if (lv.activeEffectType === 'rockfall') {
          pickaxeFx.visible = false;
          rockfallFx.visible = true;
          const dropY = THREE.MathUtils.lerp(1.6, 0.12, Math.min(1, progress * 2.4));
          rockfallFx.position.set(0, dropY, 0);
          rockfallFx.rotation.y = progress * 2.0;
        } else {
          rockfallFx.visible = false;
          pickaxeFx.visible = true;
          pickaxeFx.position.set(0, 0.3, 0);
          pickaxeFx.rotation.z = Math.sin(progress * Math.PI * 4) * 0.6;
          pickaxeFx.rotation.y = elapsed * 1.5;
        }
      } else {
        pickaxeFx.visible = false;
        rockfallFx.visible = false;
      }

      // Smooth camera interpolation for both High Overhead Pan+Zoom and Tilted 360° Orbit+Zoom
      const camAlpha = dampAlpha(8.0, dt);
      orb.currentYaw = THREE.MathUtils.lerp(orb.currentYaw, orb.targetYaw, camAlpha);
      orb.currentPitch = THREE.MathUtils.lerp(orb.currentPitch, orb.targetPitch, camAlpha);
      orb.currentDistance = THREE.MathUtils.lerp(
        orb.currentDistance,
        orb.targetDistance,
        camAlpha
      );
      orb.currentPanX = THREE.MathUtils.lerp(orb.currentPanX, orb.targetPanX, camAlpha);
      orb.currentPanZ = THREE.MathUtils.lerp(orb.currentPanZ, orb.targetPanZ, camAlpha);

      const aspectZoom =
        lv.aspect < 1.35 ? Math.min(1.35 / Math.max(lv.aspect, 0.78), 1.48) : 1.0;
      const distScale = (orb.currentDistance / DEFAULT_DISTANCE) * aspectZoom;

      const isHigh = lv.cameraViewMode === 'high';
      if (isHigh) {
        const highHeight = Math.max(4.5, 10.2 * distScale);
        const highRadius = Math.max(1.2, 2.5 * distScale);
        const yaw = orb.currentYaw * 0.25;

        lookTarget.x = THREE.MathUtils.lerp(lookTarget.x, orb.currentPanX, camAlpha);
        lookTarget.y = 0;
        lookTarget.z = THREE.MathUtils.lerp(lookTarget.z, orb.currentPanZ, camAlpha);

        camera.position.x = THREE.MathUtils.lerp(
          camera.position.x,
          lookTarget.x + Math.sin(yaw) * highRadius,
          camAlpha
        );
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, highHeight, camAlpha);
        camera.position.z = THREE.MathUtils.lerp(
          camera.position.z,
          lookTarget.z + Math.cos(yaw) * highRadius,
          camAlpha
        );
      } else {
        // Full unbounded 360° spherical orbit + pitch + pinch zoom
        const tiltedDist = orb.currentDistance * aspectZoom;
        const horizRadius = Math.cos(orb.currentPitch) * tiltedDist;
        const verticalY = Math.max(1.1, Math.sin(orb.currentPitch) * tiltedDist);

        lookTarget.x = THREE.MathUtils.lerp(
          lookTarget.x,
          orb.currentPanX * 0.55 + lv.goalFocusBiasX,
          camAlpha
        );
        lookTarget.y = 0;
        lookTarget.z = THREE.MathUtils.lerp(
          lookTarget.z,
          orb.currentPanZ * 0.55 + 0.12,
          camAlpha
        );

        camera.position.x = THREE.MathUtils.lerp(
          camera.position.x,
          lookTarget.x + Math.sin(orb.currentYaw) * horizRadius,
          camAlpha
        );
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, verticalY, camAlpha);
        camera.position.z = THREE.MathUtils.lerp(
          camera.position.z,
          lookTarget.z + Math.cos(orb.currentYaw) * horizRadius,
          camAlpha
        );
      }

      camera.lookAt(lookTarget);
      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      bundleRef.current = null;
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      sceneCtxRef.current = null;
      dispose();
    };
  }, [orbitRef]);

  // Rebuild 3D Mine Grid & Interactive Targets whenever board or selection changes
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    while (ctx.tilesGroup.children.length > 0) {
      const child = ctx.tilesGroup.children[0];
      ctx.tilesGroup.remove(child);
      disposeThreeObject(child);
    }
    while (ctx.beaconsGroup.children.length > 0) {
      const child = ctx.beaconsGroup.children[0];
      ctx.beaconsGroup.remove(child);
      disposeThreeObject(child);
    }

    let minX = SAB_GRID_MIN_X;
    let maxX = SAB_GRID_MAX_X;
    let minY = SAB_GRID_MIN_Y;
    let maxY = SAB_GRID_MAX_Y;

    for (const t of Object.values(board)) {
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.y > maxY) maxY = t.y;
    }
    for (const c of validPlacementCoords) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    }

    const cols = maxX - minX + 1;
    const rows = maxY - minY + 1;
    const tileSize = Math.min(9.0 / cols, 5.3 / rows, 1.0);

    const emptyBedMat = new THREE.MeshStandardMaterial({
      color: 0x1e1713,
      roughness: 0.9,
    });
    const highlightRingMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
    });

    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const key = coordKey(gx, gy);
        const tile = board[key];
        const worldX = (gx - (minX + maxX) / 2) * tileSize;
        const worldZ = (gy - (minY + maxY) / 2) * tileSize;
        const isHighlighted = highlightCoord === key;

        if (isHighlighted) {
          liveRef.current.activeHighlightWorldPos.set(worldX, 0.14, worldZ);
          liveRef.current.activeEffectType = tile ? 'dig' : 'rockfall';
          liveRef.current.actionAnimTimer = 1.6;
        }

        if (tile) {
          const isTorchConnected =
            connectedTileSet.has(key) || Boolean(tile.isGoal && !tile.revealed);

          const privateHint =
            tile.isGoal &&
            !tile.revealed &&
            tile.goalSlotIndex !== undefined &&
            privatePeekedGoals
              ? privatePeekedGoals[String(tile.goalSlotIndex)]
              : undefined;

          const tileBlock = create3DMineTileBlock(tile, {
            tileSize,
            isTorchConnected,
            isHighlighted,
            privateHint,
          });
          tileBlock.position.set(worldX, 0, worldZ);

          const isRockfallTarget =
            selectableRockfallMode && !tile.isStart && !tile.isGoal;
          const isGoalMapTarget =
            selectableGoalMapMode &&
            Boolean(tile.isGoal) &&
            !tile.revealed &&
            tile.goalSlotIndex !== undefined;

          tileBlock.traverse((o) => {
            if (isRockfallTarget) {
              o.userData = { interactiveAction: 'rockfall', x: gx, y: gy };
            } else if (isGoalMapTarget) {
              o.userData = {
                interactiveAction: 'map_goal',
                goalSlotIndex: tile.goalSlotIndex,
              };
            } else {
              o.userData = { interactiveTile: tile, coordKey: key };
            }
          });
          ctx.tilesGroup.add(tileBlock);

          if (isRockfallTarget) {
            const beacon = create3DTargetBeacon('rockfall', tileSize);
            beacon.position.set(worldX, 0, worldZ);
            beacon.traverse((o) => {
              o.userData = {
                ...o.userData,
                interactiveAction: 'rockfall',
                x: gx,
                y: gy,
              };
            });
            ctx.beaconsGroup.add(beacon);
          } else if (isGoalMapTarget) {
            const beacon = create3DTargetBeacon('map', tileSize);
            beacon.position.set(worldX, 0, worldZ);
            beacon.traverse((o) => {
              o.userData = {
                ...o.userData,
                interactiveAction: 'map_goal',
                goalSlotIndex: tile.goalSlotIndex,
              };
            });
            ctx.beaconsGroup.add(beacon);
          } else if (isHighlighted) {
            const ring = new THREE.Mesh(
              new THREE.TorusGeometry(tileSize * 0.47, 0.028, 10, 28),
              highlightRingMat
            );
            ring.rotation.x = Math.PI / 2;
            ring.position.set(worldX, 0.24, worldZ);
            ctx.tilesGroup.add(ring);
          }
        } else if (validCoordSet.has(key)) {
          const pedestal = create3DValidPlacementPedestal(
            tileSize,
            selectedPathCardId,
            selectedPathRotated
          );
          pedestal.position.set(worldX, 0, worldZ);
          pedestal.traverse((o) => {
            o.userData = {
              ...o.userData,
              interactiveAction: 'place',
              x: gx,
              y: gy,
            };
          });
          ctx.beaconsGroup.add(pedestal);
        } else {
          const socket = new THREE.Mesh(
            new THREE.BoxGeometry(tileSize * 0.86, 0.04, tileSize * 0.86),
            emptyBedMat
          );
          socket.position.set(worldX, 0.02, worldZ);
          socket.receiveShadow = true;
          ctx.tilesGroup.add(socket);

          if (isHighlighted) {
            const rubble = createProcedural3DRockfallPile(0.68);
            rubble.position.set(worldX, 0.05, worldZ);
            ctx.tilesGroup.add(rubble);
          }
        }
      }
    }
  }, [
    sceneSignature,
    board,
    validPlacementCoords,
    validCoordSet,
    connectedTileSet,
    selectedPathCardId,
    selectedPathRotated,
    selectableRockfallMode,
    selectableGoalMapMode,
    highlightCoord,
    privatePeekedGoals,
  ]);

  const heightClass =
    sizeMode === 'modal'
      ? 'h-[62dvh] min-h-[340px] max-h-[560px]'
      : 'h-[275px] sm:h-[330px]';

  const isTargeting =
    validPlacementCoords.length > 0 ||
    selectableRockfallMode ||
    selectableGoalMapMode;

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden rounded-3xl border ${
        isTargeting
          ? 'border-amber-400/80 shadow-[0_0_24px_rgba(245,158,11,0.22)]'
          : 'border-amber-800/55 shadow-2xl'
      } bg-[#0d0907] select-none touch-none cursor-grab active:cursor-grabbing`}
      {...bindGestures}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Right Compact Zoom & Reset Camera Toolbar */}
      <div
        className="absolute top-2 right-2 z-10 flex items-center gap-1"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => handleZoomBy(-1.1)}
          aria-label="ซูมเข้าเหมือง 3D"
          title="ซูมเข้าเหมือง 3D"
          className="w-9 h-9 rounded-xl bg-stone-950/92 hover:bg-stone-900 border border-amber-500/45 text-amber-200 flex items-center justify-center shadow cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoomBy(1.1)}
          aria-label="ซูมออกเหมือง 3D"
          title="ซูมออกเหมือง 3D"
          className="w-9 h-9 rounded-xl bg-stone-950/92 hover:bg-stone-900 border border-amber-500/45 text-amber-200 flex items-center justify-center shadow cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetCamera}
          aria-label="รีเซ็ตกล้องเหมือง 3D"
          title="รีเซ็ตกล้อง"
          className="h-9 px-2.5 rounded-xl bg-stone-950/92 hover:bg-stone-900 border border-amber-400/55 text-[11px] font-black text-amber-300 flex items-center gap-1 shadow cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">รีเซ็ต</span>
        </button>
      </div>

      {/* Bottom Gesture Cue (solid opaque bg — no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute bottom-2 inset-x-2.5 z-10 flex items-center justify-between gap-2">
        <div className="rounded-xl bg-stone-950/92 border border-amber-500/40 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-amber-200 truncate">
          {validPlacementCoords.length > 0
            ? 'แตะแท่นสีทองเพื่อวางทาง · ถ่างนิ้วซูม · ลากดูแผนที่'
            : selectableRockfallMode
            ? 'แตะเป้าสีส้มเพื่อถล่มหิน · ถ่างนิ้วซูมได้'
            : selectableGoalMapMode
            ? 'แตะการ์ดเป้าหมายที่มีวงแสงเพื่อส่อง'
            : cameraViewMode === 'high'
            ? 'มุมสูงวางง่าย · ลากเลื่อน · ถ่างนิ้วซูม · แตะช่องส่อง 3D'
            : 'มุมเอียง 3D · ลากหมุน 360° · ก้มเงย · ถ่างนิ้วซูม'}
        </div>
      </div>
    </div>
  );
};
