import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  AYUTTHAYA_MERCHANT_COLORS,
  AYUTTHAYA_TRADE_PORTS,
  AyutthayaGameState,
  AyutthayaVertex,
} from '../../../data/ayutthayaData';
import { createBoardgameRenderer } from '../../cheesethief/three3d/cheeseThiefModels';
import { AyutthayaBoardInteractionMode } from '../AyutthayaHexMapSvg';
import {
  AYU_WORLD_SCALE,
  Ayutthaya3DShowcaseId,
  create3DAyutthayaDie,
  create3DAyutthayaHexTile,
  create3DCanalRoad,
  create3DEdgeTargetBeacon,
  create3DGoldenCitadel,
  create3DMonsoonHexTarget,
  create3DMonsoonStorm,
  create3DThaiVillage,
  create3DTradeJunkShip,
  create3DVertexTargetBeacon,
  disposeAyutthayaThreeObject,
  getDieTargetEulerForValue,
  getPortAccentColor,
  getPortBadgeTexture,
  getRiverWaterTexture,
} from './ayutthaya3DModels';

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
  onWebGLError?: () => void;
  cameraViewMode?: Ayutthaya3DCameraView;
  compact?: boolean;
  fullscreenBoard?: boolean;
}

interface BurstEffect {
  group: THREE.Group;
  age: number;
  maxAge: number;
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
  onWebGLError,
  cameraViewMode = 'tilted',
  compact = false,
  fullscreenBoard = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const callbacksRef = useRef({
    onSelectVertex,
    onSelectEdge,
    onSelectHex,
    onInspectLandmark,
    onWebGLError,
    interactionMode,
  });
  callbacksRef.current = {
    onSelectVertex,
    onSelectEdge,
    onSelectHex,
    onInspectLandmark,
    onWebGLError,
    interactionMode,
  };

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const liveRef = useRef({
    cameraViewMode,
    panX: 0,
    panZ: 0,
    orbitYaw: 0,
    zoomOffset: 0,
    aspect: 1.5,
    monsoonTargetX: 0,
    monsoonTargetZ: 0,
    monsoonInitialized: false,
    // On-board 3D Dice tumble state
    diceAnimTime: 99,
    diceAnimDuration: 1.35,
    diceValues: [1, 6] as [number, number],
    hasRolledDice: false,
    prevRollSig: '',
  });
  liveRef.current.cameraViewMode = cameraViewMode;

  const prevBuiltSigRef = useRef<Map<string, string>>(new Map());

  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    maxAnisotropy: number;
    hexesGroup: THREE.Group;
    portsGroup: THREE.Group;
    buildingsGroup: THREE.Group;
    targetsGroup: THREE.Group;
    burstsGroup: THREE.Group;
    monsoonGroup: THREE.Group;
    dicePairGroup: THREE.Group;
    die1: THREE.Group;
    die2: THREE.Group;
    activeBursts: BurstEffect[];
  } | null>(null);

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

  // Trigger on-board 3D dice tumble whenever a new dice roll occurs
  useEffect(() => {
    if (!gameState.lastDice) return;
    const sig = `${gameState.turnNumber}_${gameState.lastDice[0]}_${gameState.lastDice[1]}`;
    const lv = liveRef.current;
    lv.diceValues = [gameState.lastDice[0], gameState.lastDice[1]];
    lv.hasRolledDice = true;

    if (lv.prevRollSig && lv.prevRollSig !== sig) {
      lv.diceAnimTime = 0;
    } else if (!lv.prevRollSig) {
      // Initial mount with existing dice: show resting cleanly at exact values
      lv.diceAnimTime = lv.diceAnimDuration;
    }
    lv.prevRollSig = sig;
  }, [gameState.turnNumber, gameState.lastDice]);

  // Build stable signatures so Three.js only rebuilds what changed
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

  // 1. Mount WebGL Renderer, Golden Sunset Chao Phraya River, Lighting & Animation Loop ONCE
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

    const {
      renderer,
      scene,
      scheduleNextFrame,
      attachResizeObserver,
      dispose,
      isSoftGl,
    } = bundle;
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // Tune scene fog & Golden Hour Ayutthaya Sunset lighting over Chao Phraya River
    scene.background = new THREE.Color(0x0c1c36);
    scene.fog = new THREE.FogExp2(0x0c1c36, 0.022);
    renderer.toneMappingExposure = 1.12;

    // Warm Sunset Key Sun Light casting rich long shadows across Thai gables & golden chedis
    const sunsetSun = new THREE.DirectionalLight(0xffcb80, 1.45);
    sunsetSun.position.set(8.5, 9.5, 6.2);
    if (!isSoftGl) {
      sunsetSun.castShadow = true;
      sunsetSun.shadow.mapSize.set(1024, 1024);
      sunsetSun.shadow.camera.near = 2;
      sunsetSun.shadow.camera.far = 32;
      const d = 9.2;
      sunsetSun.shadow.camera.left = -d;
      sunsetSun.shadow.camera.right = d;
      sunsetSun.shadow.camera.top = d;
      sunsetSun.shadow.camera.bottom = -d;
      sunsetSun.shadow.bias = -0.0005;
      sunsetSun.shadow.normalBias = 0.025;
    }
    scene.add(sunsetSun);

    // Subtle warm golden rim from the west sunset horizon
    const sunsetRim = new THREE.PointLight(0xffa94d, 1.55, 22, 1.4);
    sunsetRim.position.set(-7.5, 4.2, -5.5);
    scene.add(sunsetRim);

    const initW = Math.max(container.clientWidth || 640, 260);
    const initH = Math.max(container.clientHeight || 420, 220);
    liveRef.current.aspect = initW / initH;

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 110);
    camera.position.set(0, 11.5, 8.5);
    camera.lookAt(0, 0, 0);

    // 2. Expansive Chao Phraya River Water Plane with animated procedural golden-hour shimmer
    const riverWaterTex = getRiverWaterTexture(maxAnisotropy);
    const waterMat = new THREE.MeshPhysicalMaterial({
      map: riverWaterTex,
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.34,
      clearcoat: 0.72,
      clearcoatRoughness: 0.12,
    });
    const riverPlane = new THREE.Mesh(
      new THREE.CircleGeometry(36, 56),
      waterMat
    );
    riverPlane.rotation.x = -Math.PI / 2;
    riverPlane.position.y = 0;
    riverPlane.receiveShadow = true;
    scene.add(riverPlane);

    // Golden Decorative Compass Ring framing the island waters
    const compassRingMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.24,
      metalness: 0.88,
      emissive: 0x92400e,
      emissiveIntensity: 0.25,
    });
    const compassRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.95, 0.045, 10, 72),
      compassRingMat
    );
    compassRing.rotation.x = Math.PI / 2;
    compassRing.position.y = 0.04;
    scene.add(compassRing);

    // Subtle animated water ripple halo around the island coast (depthWrite: false avoids Z-fighting)
    const coastRippleMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.32,
      roughness: 0.2,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const coastRipple = new THREE.Mesh(
      new THREE.TorusGeometry(5.65, 0.055, 8, 64),
      coastRippleMat
    );
    coastRipple.rotation.x = Math.PI / 2;
    coastRipple.position.y = 0.032;
    scene.add(coastRipple);

    // 3. Dedicated Layer Groups
    const hexesGroup = new THREE.Group();
    const portsGroup = new THREE.Group();
    const buildingsGroup = new THREE.Group();
    const targetsGroup = new THREE.Group();
    const burstsGroup = new THREE.Group();
    scene.add(hexesGroup, portsGroup, buildingsGroup, targetsGroup, burstsGroup);

    // 4. Persistent Animated 3D Monsoon Storm Vortex (glides smoothly across hexes!)
    const monsoonGroup = create3DMonsoonStorm(1.12);
    monsoonGroup.position.set(0, 0.25, 0);
    monsoonGroup.traverse((o) => {
      o.userData = { ...o.userData, inspectLandmark: 'monsoon' };
    });
    scene.add(monsoonGroup);

    // 5. On-Board 3D Rolling Dice Pair + Gilded Riverfront Dice Tray (South edge of island)
    const dicePairGroup = new THREE.Group();
    dicePairGroup.position.set(0, 0, 5.15);

    // Extend tray skirt below y = 0 (-0.06 .. +0.12) to eliminate Z-fighting with riverPlane
    const diceTrayBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.28, 0.18, 32),
      new THREE.MeshStandardMaterial({
        color: 0x172a46,
        roughness: 0.45,
        metalness: 0.25,
      })
    );
    diceTrayBase.position.y = 0.03;
    diceTrayBase.receiveShadow = true;
    dicePairGroup.add(diceTrayBase);

    const diceTrayRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.045, 12, 36),
      compassRingMat
    );
    diceTrayRim.rotation.x = Math.PI / 2;
    diceTrayRim.position.y = 0.13;
    dicePairGroup.add(diceTrayRim);

    const die1 = create3DAyutthayaDie(0.56, maxAnisotropy);
    die1.position.set(-0.46, 0.4, 0.04);
    die1.traverse((o) => {
      o.userData = { ...o.userData, inspectLandmark: 'dice' };
    });
    dicePairGroup.add(die1);

    const die2 = create3DAyutthayaDie(0.56, maxAnisotropy);
    die2.position.set(0.46, 0.4, -0.04);
    die2.traverse((o) => {
      o.userData = { ...o.userData, inspectLandmark: 'dice' };
    });
    dicePairGroup.add(die2);

    dicePairGroup.visible = false;
    scene.add(dicePairGroup);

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

    // Priority Raycaster for interactive Vertices, Edges, Monsoon Hexes, & 360° Landmarks
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handleCanvasPointerUp = (ev: PointerEvent) => {
      if (dragRef.current.moved) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const cb = callbacksRef.current;

      // Priority 1: Active build/monsoon placement targets (never misfires onto landmarks!)
      if (cb.interactionMode !== 'none') {
        const targetHits = raycaster.intersectObjects(targetsGroup.children, true);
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

      // Priority 2 (Idle Mode): Tap any 3D landmark, building, junk ship, storm, or dice to inspect 360°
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

    renderer.domElement.addEventListener('pointerup', handleCanvasPointerUp);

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

      // Gentle Chao Phraya river current & coastal shimmer
      riverWaterTex.offset.x = (elapsed * 0.012) % 1;
      riverWaterTex.offset.y = (elapsed * 0.008) % 1;
      const ripplePulse = 1 + Math.sin(elapsed * 1.4) * 0.015;
      coastRipple.scale.set(ripplePulse, ripplePulse, 1);

      // Bobbing 3D Trade Junk Ships around the island coast
      for (let i = 0; i < portsGroup.children.length; i++) {
        const portObj = portsGroup.children[i];
        if (portObj.userData?.isPortShip) {
          portObj.position.y = 0.03 + Math.sin(elapsed * 1.9 + i * 0.9) * 0.04;
          portObj.rotation.z = Math.sin(elapsed * 1.5 + i * 1.1) * 0.05;
        }
      }

      // Smoothly glide Monsoon Storm to its active hex & spin vortex parts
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

      // Animate pulsing target beacons & harvest rings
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

      // Animate Gold-Leaf Construction Sparkle Bursts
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

      // Animate On-Board 3D Rolling Dice Pair with parabolic bounce & exact face landing!
      dicePairGroup.visible = lv.hasRolledDice;
      if (lv.hasRolledDice) {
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
          const bounce2 = Math.abs(Math.sin(p2 * Math.PI * 3.0)) * (1 - p2) * 2.25;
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
          die1.position.set(-0.46, 0.4, 0.05);
          die1.rotation.set(target1.rx, 0.18, target1.rz);
          die2.position.set(0.46, 0.4, -0.05);
          die2.rotation.set(target2.rx, -0.22, target2.rz);
        }
      }

      // Smooth Damped Camera Framing (Aspect-aware for both wide iPad & narrow portrait phone!)
      const aspectBoost =
        lv.aspect < 1.25 ? 1.25 / Math.max(lv.aspect, 0.68) : 1.0;
      const isHigh = lv.cameraViewMode === 'high';
      const zoomScale = THREE.MathUtils.clamp(1 + lv.zoomOffset, 0.72, 1.38);

      const baseY = (isHigh ? 13.8 : 9.4) * Math.min(aspectBoost, 1.58) * zoomScale;
      const baseR = (isHigh ? 3.5 : 8.8) * Math.min(aspectBoost, 1.48) * zoomScale;
      const yaw = isHigh ? lv.orbitYaw * 0.35 : lv.orbitYaw;

      const targetCamX = lv.panX + Math.sin(yaw) * baseR;
      const targetCamY = baseY;
      const targetCamZ = lv.panZ + Math.cos(yaw) * baseR;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 7, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 7, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 7, dt);

      _lookTarget.x = THREE.MathUtils.damp(_lookTarget.x, lv.panX, 8, dt);
      _lookTarget.y = 0;
      _lookTarget.z = THREE.MathUtils.damp(
        _lookTarget.z,
        lv.panZ + (isHigh ? 0.2 : 0.45),
        8,
        dt
      );
      camera.lookAt(_lookTarget);

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      renderer.domElement.removeEventListener('pointerup', handleCanvasPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      sceneCtxRef.current = null;
      dispose();
    };
  }, []);

  // 2. Rebuild 19 Hex Tiles & Update Monsoon Position
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    while (ctx.hexesGroup.children.length > 0) {
      const ch = ctx.hexesGroup.children[0];
      ctx.hexesGroup.remove(ch);
      disposeAyutthayaThreeObject(ch);
    }

    const latestState = gameStateRef.current;

    for (const hex of latestState.hexes) {
      const wx = hex.cx * AYU_WORLD_SCALE;
      const wz = hex.cy * AYU_WORLD_SCALE;
      const isRolledMatch =
        lastRolledSum !== null &&
        hex.numberToken === lastRolledSum &&
        !hex.hasMonsoon;
      const isSelectableMonsoon =
        interactionMode === 'move_monsoon' && !hex.hasMonsoon;

      const tileObj = create3DAyutthayaHexTile({
        hexId: hex.id,
        terrain: hex.terrain,
        numberToken: hex.numberToken,
        isRolledMatch,
        isSelectableMonsoon,
        maxAnisotropy: ctx.maxAnisotropy,
      });
      tileObj.position.set(wx, 0, wz);

      const inspectType: Ayutthaya3DShowcaseId =
        hex.terrain === 'brick' ? 'brick' : 'rice';
      tileObj.traverse((o) => {
        o.userData = { ...o.userData, inspectLandmark: inspectType };
      });
      ctx.hexesGroup.add(tileObj);

      if (hex.hasMonsoon) {
        liveRef.current.monsoonTargetX = wx + 0.35;
        liveRef.current.monsoonTargetZ = wz - 0.3;
        if (!liveRef.current.monsoonInitialized) {
          ctx.monsoonGroup.position.set(wx + 0.35, 0.28, wz - 0.3);
          liveRef.current.monsoonInitialized = true;
        }
      }
    }
  }, [hexesSignature, lastRolledSum, interactionMode]);

  // 3. Build 9 Coastal Foreign Trade Ports with 3D Junk Ships & Piers
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    while (ctx.portsGroup.children.length > 0) {
      const ch = ctx.portsGroup.children[0];
      ctx.portsGroup.remove(ch);
      disposeAyutthayaThreeObject(ch);
    }

    const latestState = gameStateRef.current;
    const portMap = new Map<string, AyutthayaVertex[]>();
    for (const v of latestState.vertices) {
      if (!v.portId) continue;
      portMap.set(v.portId, [...(portMap.get(v.portId) ?? []), v]);
    }

    const dockWoodMat = new THREE.MeshStandardMaterial({
      color: 0x7c4a21,
      roughness: 0.72,
    });

    for (const [portId, verts] of portMap.entries()) {
      const cfg = AYUTTHAYA_TRADE_PORTS.find((p) => p.id === portId);
      if (!cfg || verts.length === 0) continue;

      const avgX =
        (verts.reduce((acc, v) => acc + v.x, 0) / verts.length) * AYU_WORLD_SCALE;
      const avgZ =
        (verts.reduce((acc, v) => acc + v.y, 0) / verts.length) * AYU_WORLD_SCALE;
      const dist = Math.hypot(avgX, avgZ) || 1;
      const nx = avgX / dist;
      const nz = avgZ / dist;

      const shipX = avgX + nx * 1.05;
      const shipZ = avgZ + nz * 1.05;

      // 3D Junk Ship facing tangent to the island coast
      const ship = create3DTradeJunkShip(
        cfg.ratio,
        getPortAccentColor(cfg.resource),
        0.92
      );
      ship.position.set(shipX, 0.04, shipZ);
      ship.rotation.y = Math.atan2(-nz, nx);
      ship.userData = { isPortShip: true, inspectLandmark: 'junk_ship' };
      ship.traverse((o) => {
        o.userData = { ...o.userData, inspectLandmark: 'junk_ship' };
      });
      ctx.portsGroup.add(ship);

      // Wooden dock pier beams connecting ship toward its 2 coastal vertices
      for (const v of verts) {
        const vx = v.x * AYU_WORLD_SCALE;
        const vz = v.y * AYU_WORLD_SCALE;
        const dx = shipX - vx;
        const dz = shipZ - vz;
        const len = Math.hypot(dx, dz);
        const pier = new THREE.Mesh(
          new THREE.BoxGeometry(len * 0.72, 0.04, 0.08),
          dockWoodMat
        );
        pier.position.set((vx + shipX) / 2, 0.08, (vz + shipZ) / 2);
        pier.rotation.y = -Math.atan2(dz, dx);
        ctx.portsGroup.add(pier);
      }

      // Crisp double-sided floating trade ratio plaque so rotating camera never hides it
      const badgeTex = getPortBadgeTexture(
        cfg.labelShort,
        cfg.ratio,
        ctx.maxAnisotropy
      );
      const badge = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 0.44),
        new THREE.MeshBasicMaterial({
          map: badgeTex,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      badge.position.set(avgX + nx * 1.48, 0.56, avgZ + nz * 1.48);
      badge.rotation.x = -Math.PI / 3;
      badge.userData = { inspectLandmark: 'junk_ship' };
      ctx.portsGroup.add(badge);
    }
  }, [portsSignature]);

  // 4. Rebuild Built 3D Canals, Thai Villages & Golden Chedi Citadels + Trigger Gold-Leaf Bursts
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    while (ctx.buildingsGroup.children.length > 0) {
      const ch = ctx.buildingsGroup.children[0];
      ctx.buildingsGroup.remove(ch);
      disposeAyutthayaThreeObject(ch);
    }

    const latestState = gameStateRef.current;
    const prevMap = prevBuiltSigRef.current;
    const nextMap = new Map<string, string>();
    const spawnBurstAt = (wx: number, wz: number) => {
      const burstGroup = new THREE.Group();
      burstGroup.position.set(wx, 0.22, wz);
      const sparkMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2,
      });
      const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
      for (let i = 0; i < 8; i++) {
        burstGroup.add(new THREE.Mesh(sparkGeo, sparkMat));
      }
      ctx.burstsGroup.add(burstGroup);
      ctx.activeBursts.push({ group: burstGroup, age: 0, maxAge: 0.95 });
    };

    const getPlayerHex = (ownerId: string | null) => {
      if (!ownerId) return AYUTTHAYA_MERCHANT_COLORS[0].hexFill;
      const idx = latestState.merchants[ownerId]?.colorIndex ?? 0;
      return (
        AYUTTHAYA_MERCHANT_COLORS[idx % AYUTTHAYA_MERCHANT_COLORS.length]
          ?.hexFill ?? AYUTTHAYA_MERCHANT_COLORS[0].hexFill
      );
    };

    // Built Canals (72 Edges)
    for (const edge of latestState.edges) {
      if (!edge.ownerId) continue;
      const x1 = edge.x1 * AYU_WORLD_SCALE;
      const z1 = edge.y1 * AYU_WORLD_SCALE;
      const x2 = edge.x2 * AYU_WORLD_SCALE;
      const z2 = edge.y2 * AYU_WORLD_SCALE;
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = -Math.atan2(z2 - z1, x2 - x1);

      const canal = create3DCanalRoad(getPlayerHex(edge.ownerId), len);
      canal.position.set(mx, 0.17, mz);
      canal.rotation.y = ang;
      canal.traverse((o) => {
        o.userData = { ...o.userData, inspectLandmark: 'canal' };
      });
      ctx.buildingsGroup.add(canal);

      const key = `e_${edge.id}`;
      nextMap.set(key, edge.ownerId);
      if (prevMap.size > 0 && prevMap.get(key) !== edge.ownerId) {
        spawnBurstAt(mx, mz);
      }
    }

    // Built Villages & Golden Citadels (54 Vertices)
    for (const v of latestState.vertices) {
      if (!v.building || !v.ownerId) continue;
      const wx = v.x * AYU_WORLD_SCALE;
      const wz = v.y * AYU_WORLD_SCALE;
      const colorHex = getPlayerHex(v.ownerId);

      const isCitadel = v.building === 'citadel';
      const struct = isCitadel
        ? create3DGoldenCitadel(colorHex, 1.05)
        : create3DThaiVillage(colorHex, 1.08);
      struct.position.set(wx, 0.2, wz);
      struct.rotation.y = ((v.id * 1.1) % (Math.PI * 2));
      struct.traverse((o) => {
        o.userData = {
          ...o.userData,
          inspectLandmark: isCitadel ? 'citadel' : 'village',
        };
      });
      ctx.buildingsGroup.add(struct);

      const key = `v_${v.id}`;
      const sig = `${v.ownerId}_${v.building}`;
      nextMap.set(key, sig);
      if (prevMap.size > 0 && prevMap.get(key) !== sig) {
        spawnBurstAt(wx, wz);
      }
    }

    prevBuiltSigRef.current = nextMap;
  }, [buildingsSignature]);

  // 5. Rebuild Interactive 3D Placement Beacons (Vertices / Edges / Monsoon Hexes)
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    while (ctx.targetsGroup.children.length > 0) {
      const ch = ctx.targetsGroup.children[0];
      ctx.targetsGroup.remove(ch);
      disposeAyutthayaThreeObject(ch);
    }

    const latestState = gameStateRef.current;
    if (
      interactionMode === 'place_village' ||
      interactionMode === 'upgrade_citadel'
    ) {
      const isUpgrade = interactionMode === 'upgrade_citadel';
      for (const v of latestState.vertices) {
        if (!validVertexSet.has(v.id)) continue;
        const beacon = create3DVertexTargetBeacon(isUpgrade);
        beacon.position.set(v.x * AYU_WORLD_SCALE, 0, v.y * AYU_WORLD_SCALE);
        beacon.traverse((o) => {
          o.userData = {
            ...o.userData,
            targetType: 'vertex',
            vertexId: v.id,
          };
        });
        ctx.targetsGroup.add(beacon);
      }
    } else if (interactionMode === 'place_canal') {
      for (const e of latestState.edges) {
        if (!validEdgeSet.has(e.id)) continue;
        const x1 = e.x1 * AYU_WORLD_SCALE;
        const z1 = e.y1 * AYU_WORLD_SCALE;
        const x2 = e.x2 * AYU_WORLD_SCALE;
        const z2 = e.y2 * AYU_WORLD_SCALE;
        const len = Math.hypot(x2 - x1, z2 - z1);
        const ang = -Math.atan2(z2 - z1, x2 - x1);

        const beacon = create3DEdgeTargetBeacon(len);
        beacon.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
        beacon.rotation.y = ang;
        beacon.traverse((o) => {
          o.userData = {
            ...o.userData,
            targetType: 'edge',
            edgeId: e.id,
          };
        });
        ctx.targetsGroup.add(beacon);
      }
    } else if (interactionMode === 'move_monsoon') {
      for (const h of latestState.hexes) {
        if (h.hasMonsoon) continue;
        const beacon = create3DMonsoonHexTarget();
        beacon.position.set(h.cx * AYU_WORLD_SCALE, 0, h.cy * AYU_WORLD_SCALE);
        beacon.traverse((o) => {
          o.userData = {
            ...o.userData,
            targetType: 'hex',
            hexId: h.id,
          };
        });
        ctx.targetsGroup.add(beacon);
      }
    }
  }, [targetsSignature, interactionMode, validVertexSet, validEdgeSet]);

  const containerSizeClass = fullscreenBoard
    ? 'relative flex h-full w-full flex-1 flex-col overflow-hidden bg-[#0c1c36]'
    : compact
    ? 'relative h-[340px] sm:h-[400px] w-full overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-[#0c1c36] shadow-2xl'
    : 'relative h-[360px] sm:h-[480px] w-full overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-[#0c1c36] shadow-2xl';

  return (
    <div
      className={`${containerSizeClass} select-none touch-none`}
      onPointerDown={(e) => {
        dragRef.current.pointerId = e.pointerId;
        dragRef.current.startX = e.clientX;
        dragRef.current.startY = e.clientY;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        dragRef.current.moved = false;
      }}
      onPointerMove={(e) => {
        const dr = dragRef.current;
        if (dr.pointerId !== e.pointerId) return;
        const dist = Math.hypot(e.clientX - dr.startX, e.clientY - dr.startY);
        if (dist > 10) {
          dr.moved = true;
        }
        const dx = e.clientX - dr.lastX;
        const dy = e.clientY - dr.lastY;
        dr.lastX = e.clientX;
        dr.lastY = e.clientY;
        if (!dr.moved) return;

        if (liveRef.current.cameraViewMode === 'high') {
          liveRef.current.panX = THREE.MathUtils.clamp(
            liveRef.current.panX - dx * 0.016,
            -4.2,
            4.2
          );
          liveRef.current.panZ = THREE.MathUtils.clamp(
            liveRef.current.panZ - dy * 0.016,
            -3.8,
            3.8
          );
        } else {
          liveRef.current.orbitYaw = THREE.MathUtils.clamp(
            liveRef.current.orbitYaw + dx * 0.0055,
            -1.05,
            1.05
          );
          liveRef.current.panZ = THREE.MathUtils.clamp(
            liveRef.current.panZ - dy * 0.014,
            -2.8,
            2.8
          );
        }
      }}
      onPointerUp={(e) => {
        if (dragRef.current.pointerId === e.pointerId) {
          dragRef.current.pointerId = null;
        }
      }}
      onPointerCancel={() => {
        dragRef.current.pointerId = null;
      }}
    >
      <div ref={mountRef} className="h-full w-full" />

      {/* Active Placement Guidance Banner (Opaque solid surface — zero backdrop-blur over WebGL) */}
      {interactionMode !== 'none' && (
        <div
          className={`pointer-events-none absolute left-3 z-10 ${
            fullscreenBoard ? 'bottom-14' : 'top-2.5'
          }`}
        >
          <span className="inline-block rounded-xl border border-amber-300 bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow-xl">
            {interactionMode === 'place_village' &&
              '👆 แตะแท่นสีทองเพื่อสร้างเรือนไทย 3D'}
            {interactionMode === 'place_canal' &&
              '👆 แตะแถบสีทองเพื่อขุดคลอง 3D'}
            {interactionMode === 'upgrade_citadel' &&
              '👆 แตะเรือนไทยที่มีวงแสงเพื่ออัปเกรดเป็นเจดีย์ทอง 3D'}
            {interactionMode === 'move_monsoon' &&
              '👆 แตะวงแสงสีฟ้าเพื่อย้ายพายุน้ำหลาก 3D'}
          </span>
        </div>
      )}

      {/* Bottom-Right Subtle Gesture Guide & Quick Zoom/Reset Controls */}
      <div
        className={`pointer-events-none absolute inset-x-2.5 z-10 flex items-center justify-between gap-2 ${
          fullscreenBoard ? 'bottom-3' : 'bottom-2'
        }`}
      >
        <div
          className={`rounded-xl border border-[#D4AF37]/45 bg-[#091526]/92 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-amber-100 truncate ${
            fullscreenBoard ? 'ml-auto mr-2' : ''
          }`}
        >
          {interactionMode !== 'none'
            ? 'ลากเลื่อนกล้องได้ · แตะเป้าเรืองแสงเพื่อยืนยันตำแหน่ง'
            : '🏝️ ลากนิ้วหมุนชมเกาะอยุธยา 3D · แตะอาคาร เรือสำเภา หรือลูกเต๋าเพื่อส่อง 360°'}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              liveRef.current.zoomOffset = THREE.MathUtils.clamp(
                liveRef.current.zoomOffset - 0.14,
                -0.28,
                0.38
              );
            }}
            className="min-h-[36px] min-w-[36px] rounded-xl border border-[#D4AF37]/45 bg-[#091526]/95 px-2 text-xs font-black text-amber-200 hover:bg-slate-800 cursor-pointer shadow"
            title="ซูมเข้า"
            aria-label="ซูมเข้า"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => {
              liveRef.current.zoomOffset = THREE.MathUtils.clamp(
                liveRef.current.zoomOffset + 0.14,
                -0.28,
                0.38
              );
            }}
            className="min-h-[36px] min-w-[36px] rounded-xl border border-[#D4AF37]/45 bg-[#091526]/95 px-2 text-xs font-black text-amber-200 hover:bg-slate-800 cursor-pointer shadow"
            title="ซูมออก"
            aria-label="ซูมออก"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => {
              liveRef.current.panX = 0;
              liveRef.current.panZ = 0;
              liveRef.current.orbitYaw = 0;
              liveRef.current.zoomOffset = 0;
            }}
            className="min-h-[36px] rounded-xl border border-[#D4AF37]/55 bg-[#091526]/95 px-2.5 text-[11px] font-black text-amber-300 hover:bg-slate-800 cursor-pointer shadow whitespace-nowrap"
          >
            รีเซ็ตกล้อง
          </button>
        </div>
      </div>
    </div>
  );
};
