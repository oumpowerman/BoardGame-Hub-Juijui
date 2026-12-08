import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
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
} from '../../cheesethief/three3d/cheeseThiefModels';
import {
  Saboteur3DShowcaseItem,
  create3DMineTileBlock,
  createProcedural3DCrystalCluster,
  createProcedural3DGoldVault,
  createProcedural3DJailCage,
  createProcedural3DMinecart,
  createProcedural3DMinerLantern,
  createProcedural3DPickaxe,
  createProcedural3DRockfallPile,
  disposeThreeObject,
} from './saboteur3DModels';

export interface SaboteurIpad3DMineArenaProps {
  board: SabBoardMap;
  highlightCoord?: string;
  lastEventKind?: string;
  isPaused?: boolean;
  onInspectTileOrProp: (payload: {
    tile?: SabPlacedTile;
    coordKey?: string;
    showcaseItem?: Saboteur3DShowcaseItem;
  }) => void;
  onWebGLError?: () => void;
}

export const SaboteurIpad3DMineArena: React.FC<
  SaboteurIpad3DMineArenaProps
> = ({
  board,
  highlightCoord,
  lastEventKind,
  isPaused = false,
  onInspectTileOrProp,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(null);
  const dragRef = useRef<{
    lastX: number | null;
    lastY: number | null;
    moved: boolean;
  }>({ lastX: null, lastY: null, moved: false });

  const callbacksRef = useRef({ onInspectTileOrProp, onWebGLError });
  callbacksRef.current = { onInspectTileOrProp, onWebGLError };

  const liveRef = useRef({
    orbitYaw: 0,
    orbitPitch: 0,
    actionAnimTimer: 0,
    activeHighlightWorldPos: new THREE.Vector3(0, 0, 0),
    activeEffectType: 'dig' as 'dig' | 'rockfall' | 'gold',
  });

  useEffect(() => {
    bundleRef.current?.setPaused(isPaused);
  }, [isPaused]);

  // Compute connected torchlight set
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

  const liveDataRef = useRef({
    board,
    connectedTileSet,
    highlightCoord,
  });
  liveDataRef.current = {
    board,
    connectedTileSet,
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
    return `${entries}__${highlightCoord || ''}__${lastEventKind || ''}`;
  }, [board, highlightCoord, lastEventKind]);

  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    tilesGroup: THREE.Group;
    actionFxGroup: THREE.Group;
    pickaxeFx: THREE.Group;
    rockfallFx: THREE.Group;
  } | null>(null);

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

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 70);
    camera.position.set(0, 7.2, 6.2);
    camera.lookAt(0, 0, 0.25);

    // 1. Deep Underground Basalt Cavern Base Table & Perimeter props
    const cavernGroup = new THREE.Group();

    const basaltFloorMat = new THREE.MeshStandardMaterial({
      color: 0x16110e,
      roughness: 0.88,
      metalness: 0.08,
    });
    const timberFrameMat = new THREE.MeshStandardMaterial({
      color: 0x5c3415,
      roughness: 0.65,
      metalness: 0.12,
    });

    const cavernSlab = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.36, 7.2),
      basaltFloorMat
    );
    cavernSlab.position.y = -0.18;
    cavernSlab.receiveShadow = true;
    cavernGroup.add(cavernSlab);

    // Timber Mine Support Beams framing top & bottom of the 9x5 grid
    const topBeam = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.24, 0.24),
      timberFrameMat
    );
    topBeam.position.set(0, 0.12, -3.45);
    cavernGroup.add(topBeam);

    const bottomBeam = topBeam.clone();
    bottomBeam.position.z = 3.45;
    cavernGroup.add(bottomBeam);

    // 2. Decorative 3D Dwarven Equipment Showcase stationed around the cavern rim!
    // (Users can tap any of these 3D props on the board perimeter to inspect them in 360°!)
    const rimPickaxe = createProcedural3DPickaxe(false, 0.95);
    rimPickaxe.position.set(-5.15, 0.08, -2.65);
    rimPickaxe.rotation.set(0.2, 0.5, -0.35);
    rimPickaxe.traverse((o) => {
      o.userData = { interactiveShowcaseItem: 'pickaxe' };
    });
    cavernGroup.add(rimPickaxe);

    const rimLantern = createProcedural3DMinerLantern(false, 0.95);
    rimLantern.position.set(-5.15, 0.04, 2.55);
    rimLantern.traverse((o) => {
      o.userData = { interactiveShowcaseItem: 'lantern' };
    });
    cavernGroup.add(rimLantern);

    const rimCart = createProcedural3DMinecart(true, 0.95);
    rimCart.position.set(5.1, 0.04, 2.55);
    rimCart.rotation.y = -0.45;
    rimCart.traverse((o) => {
      o.userData = { interactiveShowcaseItem: 'cart' };
    });
    cavernGroup.add(rimCart);

    const rimJail = createProcedural3DJailCage(0.88);
    rimJail.position.set(5.1, 0.04, -2.6);
    rimJail.traverse((o) => {
      o.userData = { interactiveShowcaseItem: 'jail' };
    });
    cavernGroup.add(rimJail);

    const rimCrystal = createProcedural3DCrystalCluster(1.1);
    rimCrystal.position.set(-5.25, 0.04, 0);
    rimCrystal.traverse((o) => {
      o.userData = { interactiveShowcaseItem: 'crystal' };
    });
    cavernGroup.add(rimCrystal);

    const rimGoldVault = createProcedural3DGoldVault(0.95);
    rimGoldVault.position.set(5.25, 0.04, 0);
    rimGoldVault.rotation.y = -Math.PI / 2;
    rimGoldVault.traverse((o) => {
      o.userData = { interactiveShowcaseItem: 'gold_chest' };
    });
    cavernGroup.add(rimGoldVault);

    scene.add(cavernGroup);

    // Warm Cavern Torch Lights & Cyan Crystal Accent Light
    const startTorchLight = new THREE.PointLight(0xffa733, 2.4, 12, 1.5);
    startTorchLight.position.set(-4.2, 2.6, 0);
    scene.add(startTorchLight);

    const goalVaultLight = new THREE.PointLight(0xfbbf24, 2.2, 12, 1.5);
    goalVaultLight.position.set(4.2, 2.8, 0);
    scene.add(goalVaultLight);

    const crystalFillLight = new THREE.PointLight(0x22d3ee, 1.35, 11, 1.6);
    crystalFillLight.position.set(0, 3.2, -2.5);
    scene.add(crystalFillLight);

    // 3. Dynamic 9x5 3D Mine Tunnel Tiles Container
    const tilesGroup = new THREE.Group();
    scene.add(tilesGroup);

    // 4. Dynamic 3D Action FX Group (Animated Pickaxe Strike & Falling Rockfall Boulders on highlighted tile!)
    const actionFxGroup = new THREE.Group();
    const pickaxeFx = createProcedural3DPickaxe(false, 1.15);
    pickaxeFx.visible = false;
    actionFxGroup.add(pickaxeFx);

    const rockfallFx = createProcedural3DRockfallPile(1.15);
    rockfallFx.visible = false;
    actionFxGroup.add(rockfallFx);

    scene.add(actionFxGroup);

    sceneCtxRef.current = {
      scene,
      tilesGroup,
      actionFxGroup,
      pickaxeFx,
      rockfallFx,
    };

    // Raycaster for tapping any 3D tunnel tile or 3D peripheral equipment model
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handlePointerUp = (ev: PointerEvent) => {
      if (dragRef.current.moved) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const hit of hits) {
        let curr: THREE.Object3D | null = hit.object;
        while (curr) {
          if (curr.userData?.interactiveTile) {
            callbacksRef.current.onInspectTileOrProp({
              tile: curr.userData.interactiveTile as SabPlacedTile,
              coordKey: String(curr.userData.coordKey || ''),
            });
            return;
          }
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
    };

    renderer.domElement.addEventListener('pointerup', handlePointerUp);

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

      // Flicker cavern torches
      startTorchLight.intensity = 2.3 + Math.sin(elapsed * 8.2) * 0.25;
      goalVaultLight.intensity = 2.1 + Math.cos(elapsed * 6.4) * 0.22;

      // Gentle float/rotation on perimeter 3D showcase props
      rimPickaxe.rotation.y = 0.5 + Math.sin(elapsed * 1.5) * 0.2;
      rimCrystal.rotation.y = elapsed * 0.5;
      rimCart.position.z = 2.55 + Math.sin(elapsed * 1.8) * 0.12;

      // Animate 3D Action FX (Pickaxe excavation swing or Rockfall drop) on newly played tile
      if (lv.actionAnimTimer > 0) {
        lv.actionAnimTimer = Math.max(0, lv.actionAnimTimer - dt);
        const progress = 1 - lv.actionAnimTimer / 1.8; // 0 -> 1 over 1.8s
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
          // Swinging pickaxe strike motion
          pickaxeFx.rotation.z = Math.sin(progress * Math.PI * 4) * 0.65;
          pickaxeFx.rotation.y = elapsed * 1.4;
        }
      } else {
        pickaxeFx.visible = false;
        rockfallFx.visible = false;
      }

      // Smooth frame-rate-independent damped camera orbit around the 9x5 3D underground mine
      const yaw = lv.orbitYaw + Math.sin(elapsed * 0.12) * 0.04;
      const pitchOffset = lv.orbitPitch;
      const radius = 6.25;
      const camY = THREE.MathUtils.clamp(6.85 + pitchOffset * 2.4, 4.2, 9.2);
      const camAlpha = dampAlpha(5.0, dt);

      camera.position.x = THREE.MathUtils.lerp(
        camera.position.x,
        Math.sin(yaw) * radius,
        camAlpha
      );
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, camY, camAlpha);
      camera.position.z = THREE.MathUtils.lerp(
        camera.position.z,
        Math.cos(yaw) * radius,
        camAlpha
      );
      camera.lookAt(0, 0, 0.15);

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      bundleRef.current = null;
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      sceneCtxRef.current = null;
      dispose();
    };
  }, []);

  // Rebuild the 9x5 3D Mine Tunnel Grid whenever a tile is placed, demolished, or a goal card flips
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    while (ctx.tilesGroup.children.length > 0) {
      const child = ctx.tilesGroup.children[0];
      ctx.tilesGroup.remove(child);
      disposeThreeObject(child);
    }

    const {
      board: latestBoard,
      connectedTileSet: latestConnected,
      highlightCoord: latestHighlight,
    } = liveDataRef.current;

    let minX = SAB_GRID_MIN_X;
    let maxX = SAB_GRID_MAX_X;
    let minY = SAB_GRID_MIN_Y;
    let maxY = SAB_GRID_MAX_Y;

    for (const t of Object.values(latestBoard)) {
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.y > maxY) maxY = t.y;
    }

    const cols = maxX - minX + 1;
    const rows = maxY - minY + 1;
    const tileSize = Math.min(9.2 / cols, 5.4 / rows, 1.02);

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
        const tile = latestBoard[key];
        const worldX = (gx - (minX + maxX) / 2) * tileSize;
        const worldZ = (gy - (minY + maxY) / 2) * tileSize;
        const isHighlighted = latestHighlight === key;

        if (isHighlighted) {
          liveRef.current.activeHighlightWorldPos.set(worldX, 0.15, worldZ);
          liveRef.current.activeEffectType = tile ? 'dig' : 'rockfall';
          liveRef.current.actionAnimTimer = 1.8;
        }

        if (tile) {
          const isTorchConnected =
            latestConnected.has(key) || Boolean(tile.isGoal && !tile.revealed);

          const tileBlock = create3DMineTileBlock(tile, {
            tileSize,
            isTorchConnected,
            isHighlighted,
          });
          tileBlock.position.set(worldX, 0, worldZ);
          tileBlock.traverse((o) => {
            o.userData = {
              interactiveTile: tile,
              coordKey: key,
            };
          });
          ctx.tilesGroup.add(tileBlock);

          if (isHighlighted) {
            const ring = new THREE.Mesh(
              new THREE.TorusGeometry(tileSize * 0.48, 0.03, 10, 28),
              highlightRingMat
            );
            ring.rotation.x = Math.PI / 2;
            ring.position.set(worldX, 0.25, worldZ);
            ctx.tilesGroup.add(ring);
          }
        } else {
          // Unexcavated Cavern Grid Cell Socket
          const socket = new THREE.Mesh(
            new THREE.BoxGeometry(tileSize * 0.88, 0.04, tileSize * 0.88),
            emptyBedMat
          );
          socket.position.set(worldX, 0.02, worldZ);
          socket.receiveShadow = true;
          ctx.tilesGroup.add(socket);

          // If a Rockfall card just demolished this coordinate, leave 3D boulders on the socket!
          if (isHighlighted) {
            const rubble = createProcedural3DRockfallPile(0.72);
            rubble.position.set(worldX, 0.05, worldZ);
            ctx.tilesGroup.add(rubble);
          }
        }
      }
    }
  }, [boardSignature]);

  return (
    <div
      className="relative w-full h-full overflow-hidden rounded-3xl border border-amber-700/50 bg-[#0d0907] shadow-2xl select-none"
      onPointerDown={(e) => {
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        dragRef.current.moved = false;
      }}
      onPointerMove={(e) => {
        const dr = dragRef.current;
        if (dr.lastX === null || dr.lastY === null) return;
        const dx = e.clientX - dr.lastX;
        const dy = e.clientY - dr.lastY;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
          dr.moved = true;
        }
        dr.lastX = e.clientX;
        dr.lastY = e.clientY;
        liveRef.current.orbitYaw = THREE.MathUtils.clamp(
          liveRef.current.orbitYaw + dx * 0.0045,
          -0.95,
          0.95
        );
        liveRef.current.orbitPitch = THREE.MathUtils.clamp(
          liveRef.current.orbitPitch + dy * 0.0035,
          -0.65,
          0.65
        );
      }}
      onPointerUp={() => {
        dragRef.current.lastX = null;
        dragRef.current.lastY = null;
      }}
      onPointerCancel={() => {
        dragRef.current.lastX = null;
        dragRef.current.lastY = null;
      }}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Quick 3D Camera Reset & Gesture Hint Overlay */}
      <div className="pointer-events-none absolute bottom-2.5 inset-x-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="rounded-xl bg-stone-950/85 border border-amber-500/40 px-3 py-1 text-[11px] font-bold text-amber-200 shadow-lg">
          ⛏️ ลากนิ้วหมุนมุมกล้องเหมือง 3D · แตะช่องอุโมงค์หรืออุปกรณ์ 3D รอบเหมืองเพื่อส่องซูม 360°
        </div>

        <button
          type="button"
          onClick={() => {
            liveRef.current.orbitYaw = 0;
            liveRef.current.orbitPitch = 0;
          }}
          className="pointer-events-auto rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-amber-400/50 px-3 py-1 text-[11px] font-black text-amber-300 cursor-pointer shadow-lg"
        >
          รีเซ็ตมุมกล้อง 3D
        </button>
      </div>
    </div>
  );
};
