import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { OutbreakGameState } from '../../../data/outbreakData';
import {
  createBoardgameRenderer,
  dampAlpha,
} from '../../../utils/three3d/rendererCore';
import { createRescueHelicopterModel } from './outbreak3DActorsAndFx';
import { createOutbreakCityAmbience } from './outbreak3DAmbience';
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
    const ambienceRig = createOutbreakCityAmbience(boardW, boardD);
    scene.add(ambienceRig.group);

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
      ambienceRig,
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
      ctx.ambienceRig.updateAmbience(dt, elapsed, mood);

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

      // Living survivor locomotion (X/Y/Z glide + walk-hop) & idle micro-animations
      const moveAlpha = dampAlpha(7.5, dt);
      const rotAlpha = dampAlpha(9, dt);
      ctx.survivorActors.forEach((entry) => {
        const dx = entry.targetX - entry.group.position.x;
        const dz = entry.targetZ - entry.group.position.z;
        const horizDist = Math.hypot(dx, dz);

        entry.group.position.x = THREE.MathUtils.lerp(
          entry.group.position.x,
          entry.targetX,
          moveAlpha
        );
        entry.group.position.y = THREE.MathUtils.lerp(
          entry.group.position.y,
          entry.targetY,
          moveAlpha
        );
        entry.group.position.z = THREE.MathUtils.lerp(
          entry.group.position.z,
          entry.targetZ,
          moveAlpha
        );

        const isMoving = horizDist > 0.035;
        if (entry.bodyRig) {
          // Gentle tabletop walk-hop when relocating between tiles
          entry.bodyRig.position.y = isMoving
            ? Math.abs(Math.sin(elapsed * 12 + entry.phaseSeed)) * 0.09
            : 0;
          const targetYaw = isMoving
            ? Math.atan2(dx, dz)
            : Math.sin(elapsed * 0.55 + entry.phaseSeed) * 0.16;
          entry.bodyRig.rotation.y = THREE.MathUtils.lerp(
            entry.bodyRig.rotation.y,
            targetYaw,
            rotAlpha
          );
        }

        // Subtle torso breathing & breeze sway
        if (entry.upperBody) {
          const breath = Math.sin(elapsed * 2.35 + entry.phaseSeed);
          entry.upperBody.scale.set(1 - breath * 0.015, 1 + breath * 0.028, 1);
          entry.upperBody.rotation.z =
            Math.sin(elapsed * 1.3 + entry.phaseSeed) * (mood === 'panic' ? 0.05 : 0.026);
        }

        // Natural cautious look-around head turns
        if (entry.headGroup) {
          const lookWave = Math.sin(elapsed * 0.9 + entry.phaseSeed * 1.7);
          const quickGlance = Math.sin(elapsed * 2.1 + entry.phaseSeed * 2.3) * 0.12;
          entry.headGroup.rotation.y = lookWave * 0.34 + quickGlance;
          entry.headGroup.rotation.x = Math.sin(elapsed * 1.65 + entry.phaseSeed) * 0.05;
        }

        // Smooth breathing glow on active turn ring
        if (entry.activeHalo) {
          const pulse = 1 + 0.09 * Math.sin(elapsed * 3.8);
          entry.activeHalo.scale.setScalar(pulse);
        }
      });

      const foliageSwayAmp = mood === 'panic' ? 0.12 : mood === 'blackout' ? 0.045 : 0.075;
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
            const ph = obj.userData.fogBobPhase as number;
            const orbitR = Number(obj.userData.fogOrbitRadius ?? 0.045);
            const driftSpeed = mood === 'panic' ? 0.95 : 0.55;
            obj.position.x =
              Number(obj.userData.fogBaseX ?? obj.position.x) +
              Math.cos(elapsed * driftSpeed + ph) * orbitR;
            obj.position.y =
              Number(obj.userData.fogBaseY ?? 0.28) +
              Math.sin(elapsed * 1.35 + ph) * 0.036;
            obj.position.z =
              Number(obj.userData.fogBaseZ ?? obj.position.z) +
              Math.sin(elapsed * driftSpeed * 0.8 + ph) * orbitR * 0.8;
            obj.rotation.y = Math.sin(elapsed * 0.32 + ph) * 0.22;
          }
          if (typeof obj.userData.windSwayPhase === 'number') {
            const wp = obj.userData.windSwayPhase as number;
            obj.rotation.z =
              -Math.abs(Math.sin(elapsed * 1.7 + wp)) * foliageSwayAmp - foliageSwayAmp * 0.25;
            obj.rotation.x = Math.cos(elapsed * 1.2 + wp) * foliageSwayAmp * 0.45;
          }
          if (typeof obj.userData.flickerPhase === 'number' && obj instanceof THREE.Mesh) {
            const mat = obj.material as THREE.MeshStandardMaterial;
            if (typeof mat.emissiveIntensity === 'number') {
              const base = Number(obj.userData.flickerBase ?? 1);
              const fp = obj.userData.flickerPhase as number;
              const jitter =
                mood === 'blackout'
                  ? Math.sin(elapsed * 13 + fp) > 0.72
                    ? 2.2
                    : 0.45
                  : 0.9 + 0.1 * Math.sin(elapsed * 6.5 + fp) * Math.cos(elapsed * 2.3 + fp);
              mat.emissiveIntensity = base * jitter;
            }
          }
          if (obj.userData.waterShimmer && obj instanceof THREE.Mesh) {
            const mat = obj.material as THREE.MeshStandardMaterial;
            const base = Number(obj.userData.waterBase ?? 0.28);
            mat.emissiveIntensity = base + 0.1 * Math.sin(elapsed * 2.6);
          }
          if (obj.userData.pulseEmber) {
            obj.scale.setScalar(0.88 + 0.18 * Math.sin(elapsed * 5.2));
          }
        });
      });

      ctx.zombiesLayer.children.forEach((ch) => {
        if (typeof ch.userData.zombieSwayPhase === 'number') {
          const zp = ch.userData.zombieSwayPhase as number;
          const upper = ch.getObjectByName('zombie_upper') ?? ch;
          const speed = mood === 'panic' ? 3.2 : 2.3;
          upper.rotation.z = Math.sin(elapsed * speed + zp) * 0.1;
          upper.rotation.x = Math.cos(elapsed * speed * 0.7 + zp) * 0.06;
          if (ch.userData.isMutantTank) {
            const heave = 1 + Math.sin(elapsed * 2.2 + zp) * 0.04;
            upper.scale.set(heave, 1 + Math.sin(elapsed * 2.2 + zp) * 0.03, heave);
          }
        }
      });

      if (ctx.helicopterGroup.visible) {
        const tx = Number(ctx.helicopterGroup.userData.targetX ?? 0);
        const ty = Number(ctx.helicopterGroup.userData.targetY ?? 2.0);
        const tz = Number(ctx.helicopterGroup.userData.targetZ ?? 0);
        const landed = Boolean(ctx.helicopterGroup.userData.landed);
        const hoverBob = landed ? 0 : Math.sin(elapsed * 2.5) * 0.12;
        if (!landed) {
          ctx.helicopterGroup.rotation.y = Math.sin(elapsed * 0.55) * 0.18;
        }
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
