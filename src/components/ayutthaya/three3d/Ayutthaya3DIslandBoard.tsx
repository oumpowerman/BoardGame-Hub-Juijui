import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { AyutthayaGameState } from '../../../data/ayutthayaData';
import { createBoardgameRenderer } from '../../../utils/three3d/rendererCore';
import { AyutthayaBoardInteractionMode } from '../AyutthayaHexMapSvg';
import {
  Ayutthaya3DShowcaseId,
  disposeAyutthayaThreeObject,
  getDieTargetEulerForValue,
} from './ayutthaya3DModels';
import {
  AyutthayaIslandSceneCtx,
  rebuildBuildingsAndBurstsLayer,
  rebuildCoastalPortsLayer,
  rebuildHexTilesLayer,
  rebuildPlacementTargetsLayer,
} from './ayutthayaIslandLayers';
import { createAyutthayaIslandStage } from './ayutthayaIslandStage';
import { Ayutthaya3DIslandHud } from './Ayutthaya3DIslandHud';
import { useAyutthayaOrbitGestures } from './useAyutthayaOrbitGestures';

export type Ayutthaya3DCameraView = 'high' | 'tilted';

export interface Ayutthaya3DIslandBoardProps {
  gameState: AyutthayaGameState;
  interactionMode: AyutthayaBoardInteractionMode;
  validVertexIds: number[];
  validEdgeIds: number[];
  onSelectVertex?: (vertexId: number) => void;
  onSelectEdge?: (edgeId: number) => void;
  onSelectHex?: (hexId: number) => void;
  onInspectLandmark?: (itemId: Ayutthaya3DShowcaseId) => void;
  canRollDice?: boolean;
  onRollDice?: () => void;
  focusRequestNonce?: number;
  isPaused?: boolean;
  onWebGLError?: () => void;
  cameraViewMode?: Ayutthaya3DCameraView;
  compact?: boolean;
  fullscreenBoard?: boolean;
}

const _lookTarget = new THREE.Vector3();

export const Ayutthaya3DIslandBoard: React.FC<Ayutthaya3DIslandBoardProps> = ({
  gameState,
  interactionMode,
  validVertexIds,
  validEdgeIds,
  onSelectVertex,
  onSelectEdge,
  onSelectHex,
  onInspectLandmark,
  canRollDice = false,
  onRollDice,
  focusRequestNonce = 0,
  isPaused = false,
  onWebGLError,
  cameraViewMode = 'tilted',
  compact = false,
  fullscreenBoard = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(
    null
  );
  const isPanModeRef = useRef<boolean>(cameraViewMode === 'high');
  isPanModeRef.current = cameraViewMode === 'high';

  const focusRef = useRef<{
    active: boolean;
    targetX: number;
    targetZ: number;
    curX: number;
    curZ: number;
    expiresAt: number;
    lastX: number;
    lastZ: number;
    hasLast: boolean;
  }>({
    active: false,
    targetX: 0,
    targetZ: 0,
    curX: 0,
    curZ: 0,
    expiresAt: 0,
    lastX: 0,
    lastZ: 0,
    hasLast: false,
  });

  const triggerFocus = useCallback((wx: number, wz: number, durationMs = 2600) => {
    const f = focusRef.current;
    f.active = true;
    f.targetX = THREE.MathUtils.clamp(wx * 0.6, -3.4, 3.4);
    f.targetZ = THREE.MathUtils.clamp(wz * 0.6, -3.2, 3.2);
    f.lastX = wx;
    f.lastZ = wz;
    f.hasLast = true;
    f.expiresAt = performance.now() + durationMs;
  }, []);

  const cancelFocus = useCallback(() => {
    focusRef.current.active = false;
  }, []);

  const tapRaycastRef = useRef<(clientX: number, clientY: number) => void>(
    () => {}
  );

  const {
    orbitRef,
    zoomBy,
    resetCamera,
    bindGestureHandlers,
  } = useAyutthayaOrbitGestures({
    defaultAzimuth: 0,
    defaultPolar: 0.78,
    defaultDist: 13.0,
    minPolar: 0.36,
    maxPolar: 1.24,
    minDist: 8.4,
    maxDist: 20.5,
    isPanModeRef,
    onUserInteract: cancelFocus,
    onTap: (clientX, clientY) => tapRaycastRef.current(clientX, clientY),
  });

  const callbacksRef = useRef({
    onSelectVertex,
    onSelectEdge,
    onSelectHex,
    onInspectLandmark,
    canRollDice,
    onRollDice,
    onWebGLError,
    interactionMode,
  });
  callbacksRef.current = {
    onSelectVertex,
    onSelectEdge,
    onSelectHex,
    onInspectLandmark,
    canRollDice,
    onRollDice,
    onWebGLError,
    interactionMode,
  };

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const liveRef = useRef({
    cameraViewMode,
    canRollDice,
    aspect: 1.5,
    currentHighBlend: cameraViewMode === 'high' ? 1 : 0,
    monsoonTargetX: 0,
    monsoonTargetZ: 0,
    monsoonInitialized: false,
    prevMonsoonHexId: -1,
    diceAnimTime: 99,
    diceAnimDuration: 1.35,
    diceValues: [1, 6] as [number, number],
    hasRolledDice: false,
    prevRollSig: '',
  });
  liveRef.current.cameraViewMode = cameraViewMode;
  liveRef.current.canRollDice = canRollDice;

  const prevBuiltSigRef = useRef<Map<string, string>>(new Map());
  const sceneCtxRef = useRef<AyutthayaIslandSceneCtx | null>(null);

  const validVertexSet = useMemo(
    () => new Set<number>(validVertexIds),
    [validVertexIds]
  );
  const validEdgeSet = useMemo(
    () => new Set<number>(validEdgeIds),
    [validEdgeIds]
  );

  const lastRolledSum = gameState.lastDice
    ? gameState.lastDice[0] + gameState.lastDice[1]
    : null;

  // Pause / resume WebGL render loop cleanly when modals cover the board
  useEffect(() => {
    bundleRef.current?.setPaused(isPaused);
  }, [isPaused]);

  // Trigger temporary focus when user clicks the event ticker
  useEffect(() => {
    if (focusRequestNonce <= 0) return;
    const f = focusRef.current;
    if (f.hasLast) {
      triggerFocus(f.lastX, f.lastZ, 2600);
    } else {
      triggerFocus(0, 0, 1400);
    }
  }, [focusRequestNonce, triggerFocus]);

  const prevRoundRef = useRef<number>(gameState.roundNumber);

  // Reset board animation/diff tracking when starting a fresh round
  useEffect(() => {
    if (prevRoundRef.current === gameState.roundNumber) return;
    prevRoundRef.current = gameState.roundNumber;
    const lv = liveRef.current;
    lv.monsoonInitialized = false;
    lv.prevMonsoonHexId = -1;
    lv.hasRolledDice = false;
    lv.prevRollSig = '';
    lv.diceAnimTime = lv.diceAnimDuration;
    prevBuiltSigRef.current.clear();
    focusRef.current.active = false;
    focusRef.current.hasLast = false;
  }, [gameState.roundNumber]);

  // Animate 3D dice roll + focus briefly toward southern dice tray
  useEffect(() => {
    const lv = liveRef.current;
    if (!gameState.lastDice) {
      lv.hasRolledDice = false;
      lv.prevRollSig = '';
      lv.diceAnimTime = lv.diceAnimDuration;
      return;
    }
    const sig = `${gameState.roundNumber}_${gameState.turnNumber}_${gameState.lastDice[0]}_${gameState.lastDice[1]}`;
    lv.diceValues = [gameState.lastDice[0], gameState.lastDice[1]];
    lv.hasRolledDice = true;

    if (lv.prevRollSig && lv.prevRollSig !== sig) {
      lv.diceAnimTime = 0;
      triggerFocus(0, 4.4, 2200);
    } else if (!lv.prevRollSig) {
      lv.diceAnimTime = lv.diceAnimDuration;
    }
    lv.prevRollSig = sig;
  }, [gameState.roundNumber, gameState.turnNumber, gameState.lastDice, triggerFocus]);

  const hexesSignature = useMemo(() => {
    return (
      gameState.hexes
        .map(
          (h) =>
            `${h.id}:${h.terrain}:${h.numberToken ?? 'x'}:${h.hasMonsoon ? 1 : 0}`
        )
        .join('|') +
      `__${lastRolledSum ?? 'none'}__${interactionMode === 'move_monsoon' ? 1 : 0}`
    );
  }, [gameState.hexes, lastRolledSum, interactionMode]);

  const buildingsSignature = useMemo(() => {
    const vSig = gameState.vertices
      .filter((v) => v.building && v.ownerId)
      .map((v) => `${v.id}:${v.ownerId}:${v.building}`)
      .join('|');
    const eSig = gameState.edges
      .filter((e) => e.ownerId)
      .map((e) => `${e.id}:${e.ownerId}`)
      .join('|');
    return `${vSig}__${eSig}`;
  }, [gameState.vertices, gameState.edges]);

  const targetsSignature = useMemo(() => {
    return `${interactionMode}__v:${validVertexIds.join(',')}__e:${validEdgeIds.join(',')}`;
  }, [interactionMode, validVertexIds, validEdgeIds]);

  const portsSignature = useMemo(() => {
    return gameState.vertices
      .filter((v) => v.portId)
      .map((v) => `${v.id}:${v.portId}`)
      .join('|');
  }, [gameState.vertices]);

  // 1. Mount WebGL Renderer, Chao Phraya River, Lighting & Animation Loop ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x0c1b33,
        nightMood: false,
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }

    bundleRef.current = bundle;
    bundle.setPaused(isPaused);

    const {
      renderer,
      scene,
      scheduleNextFrame,
      attachResizeObserver,
      dispose,
      isSoftGl,
    } = bundle;
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const initW = Math.max(container.clientWidth || 640, 260);
    const initH = Math.max(container.clientHeight || 420, 220);
    liveRef.current.aspect = initW / initH;

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 110);
    camera.position.set(0, 11.5, 8.5);
    camera.lookAt(0, 0, 0);

    const {
      riverWaterTex,
      coastRipple,
      hexesGroup,
      portsGroup,
      buildingsGroup,
      targetsGroup,
      burstsGroup,
      monsoonGroup,
      dicePairGroup,
      diceReadyHalo,
      diceReadyHaloMat,
      die1,
      die2,
    } = createAyutthayaIslandStage(scene, renderer, isSoftGl);

    sceneCtxRef.current = {
      scene,
      maxAnisotropy,
      hexesGroup,
      portsGroup,
      buildingsGroup,
      targetsGroup,
      burstsGroup,
      monsoonGroup,
      dicePairGroup,
      die1,
      die2,
      activeBursts: [],
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const performTapRaycast = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const cb = callbacksRef.current;

      if (cb.interactionMode !== 'none') {
        const targetHits = raycaster.intersectObjects(
          targetsGroup.children,
          true
        );
        for (const hit of targetHits) {
          let curr: THREE.Object3D | null = hit.object;
          while (curr) {
            const ud = curr.userData;
            if (ud?.targetType === 'vertex' && typeof ud.vertexId === 'number') {
              cb.onSelectVertex?.(ud.vertexId);
              return;
            }
            if (ud?.targetType === 'edge' && typeof ud.edgeId === 'number') {
              cb.onSelectEdge?.(ud.edgeId);
              return;
            }
            if (ud?.targetType === 'hex' && typeof ud.hexId === 'number') {
              cb.onSelectHex?.(ud.hexId);
              return;
            }
            curr = curr.parent;
          }
        }
        return;
      }

      // Direct 3D Dice Tap to Roll during roll_phase
      if (cb.canRollDice && cb.onRollDice && dicePairGroup.visible) {
        const diceHits = raycaster.intersectObjects([dicePairGroup], true);
        if (diceHits.length > 0) {
          cb.onRollDice();
          return;
        }
      }

      if (cb.onInspectLandmark) {
        const inspectHits = raycaster.intersectObjects(
          [buildingsGroup, portsGroup, monsoonGroup, dicePairGroup, hexesGroup],
          true
        );
        for (const hit of inspectHits) {
          let curr: THREE.Object3D | null = hit.object;
          while (curr) {
            if (curr.userData?.inspectLandmark) {
              cb.onInspectLandmark(
                curr.userData.inspectLandmark as Ayutthaya3DShowcaseId
              );
              return;
            }
            curr = curr.parent;
          }
        }
      }
    };

    tapRaycastRef.current = performTapRaycast;

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 260, 220, () => {
      liveRef.current.aspect = camera.aspect;
    });

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const lv = liveRef.current;
      const ctx = sceneCtxRef.current;
      const orb = orbitRef.current;
      const foc = focusRef.current;

      riverWaterTex.offset.x = (elapsed * 0.012) % 1;
      riverWaterTex.offset.y = (elapsed * 0.008) % 1;
      const ripplePulse = 1 + Math.sin(elapsed * 1.4) * 0.015;
      coastRipple.scale.set(ripplePulse, ripplePulse, 1);

      for (let i = 0; i < portsGroup.children.length; i++) {
        const portObj = portsGroup.children[i];
        if (portObj.userData?.isPortShip) {
          portObj.position.y = 0.03 + Math.sin(elapsed * 1.9 + i * 0.9) * 0.04;
          portObj.rotation.z = Math.sin(elapsed * 1.5 + i * 1.1) * 0.05;
        }
      }

      if (lv.monsoonInitialized) {
        monsoonGroup.position.x = THREE.MathUtils.damp(
          monsoonGroup.position.x,
          lv.monsoonTargetX,
          5.5,
          dt
        );
        monsoonGroup.position.z = THREE.MathUtils.damp(
          monsoonGroup.position.z,
          lv.monsoonTargetZ,
          5.5,
          dt
        );
        monsoonGroup.position.y = 0.28 + Math.sin(elapsed * 2.5) * 0.05;
      }
      monsoonGroup.traverse((child) => {
        if (child.userData?.spinPart) {
          const speed = (child.userData.speed as number) || 1.2;
          child.rotation.y += dt * speed;
        }
      });

      const animateMarkers = (grp: THREE.Group) => {
        for (let i = 0; i < grp.children.length; i++) {
          const childRoot = grp.children[i];
          childRoot.traverse((c) => {
            if (c.userData?.floatMarker) {
              const baseY = (c.userData.baseY as number) || 0.5;
              c.position.y = baseY + Math.sin(elapsed * 3.6 + i * 0.65) * 0.07;
              c.rotation.y = elapsed * 2.1 + i * 0.4;
            }
            if (c.userData?.pulseRing) {
              const s = 1 + Math.sin(elapsed * 4.0 + i * 0.5) * 0.08;
              c.scale.set(s, s, 1);
            }
          });
        }
      };
      animateMarkers(targetsGroup);
      animateMarkers(hexesGroup);

      if (ctx && ctx.activeBursts.length > 0) {
        for (let i = ctx.activeBursts.length - 1; i >= 0; i--) {
          const b = ctx.activeBursts[i];
          b.age += dt;
          const t = Math.min(1, b.age / b.maxAge);
          b.group.children.forEach((spark, sIdx) => {
            const ang = (sIdx / 8) * Math.PI * 2;
            const spread = t * 0.85;
            spark.position.set(
              Math.cos(ang) * spread,
              0.25 + Math.sin(t * Math.PI) * 0.72,
              Math.sin(ang) * spread
            );
            spark.scale.setScalar(Math.max(0.01, 1 - t));
          });
          if (b.age >= b.maxAge) {
            burstsGroup.remove(b.group);
            disposeAyutthayaThreeObject(b.group);
            ctx.activeBursts.splice(i, 1);
          }
        }
      }

      // 3D Dice Visibility, Roll-Ready Halo & Bounce Animation
      dicePairGroup.visible = lv.hasRolledDice || lv.canRollDice;
      diceReadyHalo.visible = lv.canRollDice;
      if (lv.canRollDice) {
        const haloPulse = 1 + Math.sin(elapsed * 4.6) * 0.07;
        diceReadyHalo.scale.set(haloPulse, haloPulse, 1);
        diceReadyHaloMat.emissiveIntensity =
          0.95 + Math.sin(elapsed * 4.6) * 0.35;
      }

      if (dicePairGroup.visible) {
        const target1 = getDieTargetEulerForValue(lv.diceValues[0]);
        const target2 = getDieTargetEulerForValue(lv.diceValues[1]);

        if (lv.diceAnimTime < lv.diceAnimDuration) {
          lv.diceAnimTime = Math.min(lv.diceAnimDuration, lv.diceAnimTime + dt);
          const p = lv.diceAnimTime / lv.diceAnimDuration;
          const easeOut = 1 - Math.pow(1 - p, 3);
          const bounce = Math.abs(Math.sin(p * Math.PI * 3.0)) * (1 - p) * 2.1;
          const spinRemaining = Math.pow(1 - p, 2) * Math.PI * 4.0;

          die1.position.set(
            THREE.MathUtils.lerp(-1.9, -0.46, easeOut),
            0.4 + bounce,
            THREE.MathUtils.lerp(-1.2, 0.05, easeOut)
          );
          die1.rotation.set(
            target1.rx + spinRemaining,
            0.22 + spinRemaining * 0.8,
            target1.rz + spinRemaining * 0.6
          );

          const p2 = Math.max(0, Math.min(1, (p - 0.06) / 0.94));
          const easeOut2 = 1 - Math.pow(1 - p2, 3);
          const bounce2 =
            Math.abs(Math.sin(p2 * Math.PI * 3.0)) * (1 - p2) * 2.25;
          const spinRemaining2 = Math.pow(1 - p2, 2) * Math.PI * 4.5;

          die2.position.set(
            THREE.MathUtils.lerp(1.9, 0.46, easeOut2),
            0.4 + bounce2,
            THREE.MathUtils.lerp(-1.4, -0.05, easeOut2)
          );
          die2.rotation.set(
            target2.rx - spinRemaining2,
            -0.28 - spinRemaining2 * 0.7,
            target2.rz + spinRemaining2 * 0.5
          );
        } else {
          const idleBob = lv.canRollDice ? Math.sin(elapsed * 3.4) * 0.06 : 0;
          die1.position.set(-0.46, 0.4 + idleBob, 0.05);
          die1.rotation.set(target1.rx, 0.18 + idleBob * 0.6, target1.rz);
          die2.position.set(0.46, 0.4 - idleBob * 0.6, -0.05);
          die2.rotation.set(target2.rx, -0.22 - idleBob * 0.6, target2.rz);
        }
      }

      // Smoothly damp 360° spherical orbit, pitch, zoom, overhead blend & temporary event focus
      if (foc.active && performance.now() >= foc.expiresAt) {
        foc.active = false;
      }
      const focusGoalX = foc.active ? foc.targetX : 0;
      const focusGoalZ = foc.active ? foc.targetZ : 0;
      foc.curX = THREE.MathUtils.damp(foc.curX, focusGoalX, 5.2, dt);
      foc.curZ = THREE.MathUtils.damp(foc.curZ, focusGoalZ, 5.2, dt);

      const dampAlpha = 1 - Math.exp(-9.5 * dt);
      orb.currentAzimuth += (orb.targetAzimuth - orb.currentAzimuth) * dampAlpha;
      orb.currentPolar += (orb.targetPolar - orb.currentPolar) * dampAlpha;
      orb.currentDist += (orb.targetDist - orb.currentDist) * dampAlpha;
      orb.currentPanX += (orb.targetPanX - orb.currentPanX) * dampAlpha;
      orb.currentPanZ += (orb.targetPanZ - orb.currentPanZ) * dampAlpha;

      const targetHighBlend = lv.cameraViewMode === 'high' ? 1 : 0;
      lv.currentHighBlend = THREE.MathUtils.damp(
        lv.currentHighBlend,
        targetHighBlend,
        7,
        dt
      );

      const aspectBoost =
        lv.aspect < 1.25 ? Math.min(1.25 / Math.max(lv.aspect, 0.68), 1.5) : 1.0;

      const effectivePolar = THREE.MathUtils.lerp(
        orb.currentPolar,
        0.24,
        lv.currentHighBlend
      );
      const effectiveDist =
        orb.currentDist *
        aspectBoost *
        THREE.MathUtils.lerp(1.0, 1.12, lv.currentHighBlend);

      const lookX = orb.currentPanX + foc.curX;
      const lookZ =
        orb.currentPanZ +
        foc.curZ +
        THREE.MathUtils.lerp(0.35, 0.15, lv.currentHighBlend);

      const horizR = Math.sin(effectivePolar) * effectiveDist;
      const camY = Math.cos(effectivePolar) * effectiveDist;

      camera.position.set(
        lookX + Math.sin(orb.currentAzimuth) * horizR,
        camY,
        lookZ + Math.cos(orb.currentAzimuth) * horizR
      );
      _lookTarget.set(lookX, 0, lookZ);
      camera.lookAt(_lookTarget);

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      tapRaycastRef.current = () => {};
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      sceneCtxRef.current = null;
      bundleRef.current = null;
      dispose();
    };
  }, [orbitRef]);

  // 2. Rebuild 19 Hex Tiles & Track Monsoon Relocation Focus
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const lv = liveRef.current;
    const prevHexId = lv.prevMonsoonHexId;

    rebuildHexTilesLayer({
      ctx,
      gameState: gameStateRef.current,
      lastRolledSum,
      interactionMode,
      monsoonState: lv,
    });

    const monsoonHex = gameStateRef.current.hexes.find((h) => h.hasMonsoon);
    if (monsoonHex) {
      if (prevHexId !== -1 && prevHexId !== monsoonHex.id) {
        triggerFocus(lv.monsoonTargetX, lv.monsoonTargetZ, 2600);
      }
      lv.prevMonsoonHexId = monsoonHex.id;
    }
  }, [hexesSignature, lastRolledSum, interactionMode, triggerFocus]);

  // 3. Build 9 Coastal Foreign Trade Ports with 3D Junk Ships & Piers
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    rebuildCoastalPortsLayer(ctx, gameStateRef.current);
  }, [portsSignature]);

  // 4. Rebuild Built 3D Canals, Villages & Citadels + Trigger Bursts & Auto-Focus
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const { nextMap, latestBuiltCoord } = rebuildBuildingsAndBurstsLayer(
      ctx,
      gameStateRef.current,
      prevBuiltSigRef.current
    );
    prevBuiltSigRef.current = nextMap;
    if (latestBuiltCoord) {
      triggerFocus(latestBuiltCoord.x, latestBuiltCoord.z, 2600);
    }
  }, [buildingsSignature, triggerFocus]);

  // 5. Rebuild Interactive 3D Placement Beacons
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    rebuildPlacementTargetsLayer({
      ctx,
      gameState: gameStateRef.current,
      interactionMode,
      validVertexSet,
      validEdgeSet,
    });
  }, [targetsSignature, interactionMode, validVertexSet, validEdgeSet]);

  const containerSizeClass = fullscreenBoard
    ? 'relative flex h-full w-full flex-1 flex-col overflow-hidden bg-[#0c1c36]'
    : compact
    ? 'relative h-[340px] sm:h-[400px] w-full overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-[#0c1c36] shadow-2xl'
    : 'relative h-[360px] sm:h-[480px] w-full overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-[#0c1c36] shadow-2xl';

  return (
    <div
      className={`${containerSizeClass} select-none touch-none`}
      {...bindGestureHandlers}
    >
      <div ref={mountRef} className="h-full w-full" />

      <Ayutthaya3DIslandHud
        interactionMode={interactionMode}
        cameraViewMode={cameraViewMode}
        canRollDice={canRollDice}
        fullscreenBoard={fullscreenBoard}
        onZoomIn={() => zoomBy(-2.0)}
        onZoomOut={() => zoomBy(2.0)}
        onResetCamera={resetCamera}
      />
    </div>
  );
};
