import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { OutbreakGameState } from '../../../data/outbreakData';
import {
  createBoardgameRenderer,
  dampAlpha,
} from '../../../utils/three3d/rendererCore';
import { createRescueHelicopterModel } from './outbreak3DActorsAndFx';
import {
  getDefaultCameraDistance,
  getTileWorldPos,
  Outbreak3DSceneContext,
  syncOutbreak3DSceneLayers,
  TILE_PITCH,
} from './outbreak3DSceneLayers';
import {
  createOutbreakCityStage,
  OutbreakAtmosphereMood,
} from './outbreak3DStage';
import { useOutbreakOrbitGestures } from './useOutbreakOrbitGestures';

export type Outbreak3DCameraMode = 'diorama' | 'overhead';

export interface OutbreakIpad3DCityBoardProps {
  gameState: OutbreakGameState;
  cameraMode: Outbreak3DCameraMode;
  zoomCommand?: { nonce: number; delta: number };
  resetCameraNonce?: number;
  focusTileIndex?: number | null;
  focusNonce?: number;
  isPaused?: boolean;
  onInspectTile: (tileIndex: number) => void;
  onWebGLError?: () => void;
}

const _lookTarget = new THREE.Vector3();

export const OutbreakIpad3DCityBoard: React.FC<OutbreakIpad3DCityBoardProps> = ({
  gameState,
  cameraMode,
  zoomCommand,
  resetCameraNonce = 0,
  focusTileIndex = null,
  focusNonce = 0,
  isPaused = false,
  onInspectTile,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(null);
  const isOverheadRef = useRef<boolean>(cameraMode === 'overhead');
  isOverheadRef.current = cameraMode === 'overhead';

  const defaultDist = useMemo(
    () => getDefaultCameraDistance(gameState.gridRows, gameState.gridCols),
    [gameState.gridRows, gameState.gridCols]
  );

  const focusRef = useRef({
    active: false,
    targetX: 0,
    targetZ: 0,
    curX: 0,
    curZ: 0,
    expiresAt: 0,
  });

  const cancelFocus = useCallback(() => {
    focusRef.current.active = false;
  }, []);

  const triggerFocusTile = useCallback(
    (tileIdx: number, durationMs = 2400) => {
      const tile = gameStateRef.current.tiles[tileIdx];
      if (!tile) return;
      const pos = getTileWorldPos(
        tile.row,
        tile.col,
        gameStateRef.current.gridRows,
        gameStateRef.current.gridCols
      );
      const f = focusRef.current;
      f.active = true;
      f.targetX = pos.x * 0.52;
      f.targetZ = pos.z * 0.52;
      f.expiresAt = performance.now() + durationMs;
    },
    []
  );

  const tapRaycastRef = useRef<(clientX: number, clientY: number) => void>(() => {});

  const { orbitRef, zoomBy, resetCamera, bindGestureHandlers } =
    useOutbreakOrbitGestures({
      defaultAzimuth: 0.42,
      defaultPolar: 0.78,
      defaultDist,
      minPolar: 0.24,
      maxPolar: 1.24,
      minDist: 6.2,
      maxDist: 20.5,
      maxPan: Math.max(gameState.gridRows, gameState.gridCols) * 0.95,
      isOverheadRef,
      onUserInteract: cancelFocus,
      onTap: (cx, cy) => tapRaycastRef.current(cx, cy),
    });

  const callbacksRef = useRef({ onInspectTile, onWebGLError });
  callbacksRef.current = { onInspectTile, onWebGLError };

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const sceneRefs = useRef<Outbreak3DSceneContext | null>(null);

  useEffect(() => {
    bundleRef.current?.setPaused(isPaused);
  }, [isPaused]);

  const lastZoomNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!zoomCommand || zoomCommand.nonce === lastZoomNonceRef.current) return;
    lastZoomNonceRef.current = zoomCommand.nonce;
    zoomBy(zoomCommand.delta);
  }, [zoomCommand, zoomBy]);

  const lastResetNonceRef = useRef<number>(0);
  useEffect(() => {
    if (resetCameraNonce <= 0 || resetCameraNonce === lastResetNonceRef.current) return;
    lastResetNonceRef.current = resetCameraNonce;
    resetCamera(defaultDist);
  }, [resetCameraNonce, resetCamera, defaultDist]);

  useEffect(() => {
    if (focusNonce <= 0 || focusTileIndex === null || focusTileIndex === undefined) return;
    triggerFocusTile(focusTileIndex, 2400);
  }, [focusNonce, focusTileIndex, triggerFocusTile]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x0e1726,
        nightMood: true,
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }
    bundleRef.current = bundle;

    const { renderer, scene, isSoftGl } = bundle;
    const width = Math.max(container.clientWidth || 640, 320);
    const height = Math.max(container.clientHeight || 420, 240);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 120);
    const boardW = gameStateRef.current.gridCols * TILE_PITCH;
    const boardD = gameStateRef.current.gridRows * TILE_PITCH;
    const stageRig = createOutbreakCityStage(scene, isSoftGl, boardW, boardD);

    const tilesLayer = new THREE.Group();
    const survivorsLayer = new THREE.Group();
    const zombiesLayer = new THREE.Group();
    const fxLayer = new THREE.Group();
    scene.add(tilesLayer, survivorsLayer, zombiesLayer, fxLayer);

    const helicopterGroup = createRescueHelicopterModel();
    helicopterGroup.visible = false;
    helicopterGroup.position.set(0, 3.2, 0);
    scene.add(helicopterGroup);

    sceneRefs.current = {
      camera,
      stageRig,
      tilesLayer,
      survivorsLayer,
      zombiesLayer,
      fxLayer,
      helicopterGroup,
      tileHitboxes: [],
      tileGroupsByIndex: new Map(),
      survivorActors: new Map(),
      activeBursts: [],
      raycaster: new THREE.Raycaster(),
      pointerNdc: new THREE.Vector2(),
      lastEventIdSeen: gameStateRef.current.lastEventId,
      overheadBlend: isOverheadRef.current ? 1 : 0,
    };

    tapRaycastRef.current = (clientX: number, clientY: number) => {
      const ctx = sceneRefs.current;
      if (!ctx) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ctx.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ctx.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      ctx.raycaster.setFromCamera(ctx.pointerNdc, ctx.camera);
      const hits = ctx.raycaster.intersectObjects(ctx.tileHitboxes, false);
      if (hits.length > 0) {
        const tileIndex = hits[0].object.userData.tileIndex;
        if (typeof tileIndex === 'number') {
          callbacksRef.current.onInspectTile(tileIndex);
        }
      }
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      bundle.setPaused(true);
      callbacksRef.current.onWebGLError?.();
    };
    const onContextRestored = () => {
      bundle.setPaused(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    syncOutbreak3DSceneLayers(
      sceneRefs.current,
      gameStateRef.current,
      triggerFocusTile
    );

    if (!isSoftGl) {
      renderer.compile(scene, camera);
    }

    const detachGestures = bindGestureHandlers(renderer.domElement);
    const detachResize = bundle.attachResizeObserver(camera, 320, 240);

    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = () => {
      const ctx = sceneRefs.current;
      if (!ctx) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const st = gameStateRef.current;
      const mood: OutbreakAtmosphereMood = st.blackoutActive
        ? 'blackout'
        : st.stage === 'panic'
        ? 'panic'
        : 'coop';
      ctx.stageRig.updateAtmosphere(dt, elapsed, mood);

      const orb = orbitRef.current;
      const camAlpha = dampAlpha(8.5, dt);
      orb.currentAzimuth = THREE.MathUtils.lerp(orb.currentAzimuth, orb.targetAzimuth, camAlpha);
      orb.currentPolar = THREE.MathUtils.lerp(orb.currentPolar, orb.targetPolar, camAlpha);
      orb.currentDist = THREE.MathUtils.lerp(orb.currentDist, orb.targetDist, camAlpha);
      orb.currentPanX = THREE.MathUtils.lerp(orb.currentPanX, orb.targetPanX, camAlpha);
      orb.currentPanZ = THREE.MathUtils.lerp(orb.currentPanZ, orb.targetPanZ, camAlpha);

      const targetOverhead = isOverheadRef.current ? 1 : 0;
      ctx.overheadBlend = THREE.MathUtils.lerp(
        ctx.overheadBlend,
        targetOverhead,
        dampAlpha(6, dt)
      );

      const effectivePolar = THREE.MathUtils.lerp(orb.currentPolar, 0.14, ctx.overheadBlend);
      const effectiveDist = THREE.MathUtils.lerp(
        orb.currentDist,
        orb.currentDist * 1.12,
        ctx.overheadBlend
      );

      const f = focusRef.current;
      if (f.active && now > f.expiresAt) {
        f.active = false;
      }
      const fAlpha = dampAlpha(4.5, dt);
      f.curX = THREE.MathUtils.lerp(f.curX, f.active ? f.targetX : 0, fAlpha);
      f.curZ = THREE.MathUtils.lerp(f.curZ, f.active ? f.targetZ : 0, fAlpha);

      _lookTarget.set(orb.currentPanX + f.curX, 0.15, orb.currentPanZ + f.curZ);
      const sinP = Math.sin(effectivePolar);
      camera.position.set(
        _lookTarget.x + Math.sin(orb.currentAzimuth) * sinP * effectiveDist,
        Math.cos(effectivePolar) * effectiveDist,
        _lookTarget.z + Math.cos(orb.currentAzimuth) * sinP * effectiveDist
      );
      camera.lookAt(_lookTarget);

      const moveAlpha = dampAlpha(7.5, dt);
      ctx.survivorActors.forEach((entry) => {
        entry.group.position.x = THREE.MathUtils.lerp(
          entry.group.position.x,
          entry.targetX,
          moveAlpha
        );
        entry.group.position.z = THREE.MathUtils.lerp(
          entry.group.position.z,
          entry.targetZ,
          moveAlpha
        );
      });

      ctx.tileGroupsByIndex.forEach((entry) => {
        const content = entry.group.getObjectByName('tile_content');
        if (content && entry.revealScale < 0.999) {
          entry.revealScale = THREE.MathUtils.lerp(entry.revealScale, 1, dampAlpha(9, dt));
          content.scale.setScalar(entry.revealScale);
        }
        entry.group.traverse((obj) => {
          if (typeof obj.userData.spinSpeed === 'number') {
            obj.rotation.y += obj.userData.spinSpeed * dt;
          }
          if (typeof obj.userData.fogBobPhase === 'number') {
            obj.position.y =
              obj.userData.fogBaseY +
              Math.sin(elapsed * 1.4 + obj.userData.fogBobPhase) * 0.032;
          }
          if (obj.userData.pulseEmber) {
            obj.scale.setScalar(0.88 + 0.18 * Math.sin(elapsed * 5.2));
          }
        });
      });

      ctx.zombiesLayer.children.forEach((ch) => {
        if (typeof ch.userData.zombieSwayPhase === 'number') {
          ch.rotation.z = Math.sin(elapsed * 2.4 + ch.userData.zombieSwayPhase) * 0.08;
        }
      });

      if (ctx.helicopterGroup.visible) {
        const tx = Number(ctx.helicopterGroup.userData.targetX ?? 0);
        const ty = Number(ctx.helicopterGroup.userData.targetY ?? 2.0);
        const tz = Number(ctx.helicopterGroup.userData.targetZ ?? 0);
        const landed = Boolean(ctx.helicopterGroup.userData.landed);
        const hoverBob = landed ? 0 : Math.sin(elapsed * 2.5) * 0.12;
        const hAlpha = dampAlpha(3.2, dt);
        ctx.helicopterGroup.position.x = THREE.MathUtils.lerp(
          ctx.helicopterGroup.position.x,
          tx,
          hAlpha
        );
        ctx.helicopterGroup.position.y = THREE.MathUtils.lerp(
          ctx.helicopterGroup.position.y,
          ty + hoverBob,
          hAlpha
        );
        ctx.helicopterGroup.position.z = THREE.MathUtils.lerp(
          ctx.helicopterGroup.position.z,
          tz,
          hAlpha
        );
        ctx.helicopterGroup.traverse((obj) => {
          if (typeof obj.userData.spinSpeed === 'number') {
            obj.rotation.y += obj.userData.spinSpeed * dt;
          }
          if (typeof obj.userData.spinXSpeed === 'number') {
            obj.rotation.x += obj.userData.spinXSpeed * dt;
          }
        });
      }

      for (let i = ctx.activeBursts.length - 1; i >= 0; i--) {
        const b = ctx.activeBursts[i];
        b.age += dt;
        const t = Math.min(1, b.age / b.duration);
        b.mesh.scale.setScalar(1 + t * 2.8);
        const mat = b.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - t) * 0.85;
        if (b.age >= b.duration) {
          ctx.fxLayer.remove(b.mesh);
          b.mesh.geometry.dispose();
          mat.dispose();
          ctx.activeBursts.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
      bundle.scheduleNextFrame(tick);
    };

    bundle.scheduleNextFrame(tick);

    return () => {
      detachGestures();
      detachResize();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      sceneRefs.current = null;
      bundleRef.current = null;
      bundle.dispose();
    };
  }, [gameState.gridRows, gameState.gridCols, bindGestureHandlers, orbitRef, triggerFocusTile]);

  useEffect(() => {
    if (sceneRefs.current) {
      syncOutbreak3DSceneLayers(sceneRefs.current, gameState, triggerFocusTile);
    }
  }, [gameState, triggerFocusTile]);

  return (
    <div
      ref={mountRef}
      className="relative w-full h-full overflow-hidden bg-[#0E1726]"
      aria-label="แผนที่เมือง 3D เขตกักกันซอมบี้"
    />
  );
};
