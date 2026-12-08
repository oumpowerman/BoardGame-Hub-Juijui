import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Eye, Hand, Moon } from 'lucide-react';
import { FirestorePlayer } from '../../../firebase/tableService';
import {
  MouseFigurineHandle,
  SafeRendererBundle,
  createBoardgameRenderer,
  createCuteMouseFigurine,
  createSwissCheeseWedge,
  createTabletopStage,
  createWoodenDie,
  createWoodenDiceCup,
  dampAlpha,
  disposeObjectTree,
  getDieQuaternionForValue,
  getMouseColorForPlayer,
  smoothBounce,
} from './cheeseThiefModels';

export interface NightWakeUp3DStageProps {
  currentHour: number;
  stolenHour: number;
  cheeseStolen: boolean;
  isMyHour: boolean;
  isThief: boolean;
  hasGrabbedCheese: boolean;
  isFourPlayerDualDice: boolean;
  myPlayerId: string;
  players: FirestorePlayer[];
  coAwakeWithMeNow: FirestorePlayer[];
  peekedTargetId?: string;
  peekedDiceValue?: number;
  isPaused?: boolean;
  onGrabCheese: () => void;
  onPeekPlayerCup: (targetPlayerId: string) => void;
  onWebGLError?: () => void;
}

interface ProjectedTag {
  id: string;
  label: string;
  sublabel?: string;
  xPct: number;
  yPct: number;
  visible: boolean;
  accent?: 'coawake' | 'thief' | 'cup' | 'peeked';
}

interface AwakeMouseItem {
  player: FirestorePlayer;
  handle: MouseFigurineHandle;
  basePos: THREE.Vector3;
  phaseOffset: number;
  isHeistThief: boolean;
}

interface CupTargetItem {
  player: FirestorePlayer;
  cup: THREE.Group;
  die: THREE.Group;
  basePos: THREE.Vector3;
}

export const NightWakeUp3DStage: React.FC<NightWakeUp3DStageProps> = ({
  currentHour,
  stolenHour,
  cheeseStolen,
  isMyHour,
  isThief,
  hasGrabbedCheese,
  isFourPlayerDualDice,
  myPlayerId,
  players,
  coAwakeWithMeNow,
  peekedTargetId,
  peekedDiceValue,
  isPaused = false,
  onGrabCheese,
  onPeekPlayerCup,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<SafeRendererBundle | null>(null);
  const [projectedTags, setProjectedTags] = useState<ProjectedTag[]>([]);
  const lastTagSigRef = useRef<string>('');

  const otherPlayers = useMemo(
    () => players.filter((p) => p.id !== myPlayerId),
    [players, myPlayerId]
  );

  const canPeekCups =
    isMyHour &&
    coAwakeWithMeNow.length === 0 &&
    !isThief &&
    !isFourPlayerDualDice;

  const canTapCheeseToSteal =
    isMyHour &&
    isThief &&
    currentHour === stolenHour &&
    !cheeseStolen &&
    !hasGrabbedCheese;

  const isCheeseVisibleOnPlate =
    isMyHour &&
    (currentHour < stolenHour ||
      (currentHour === stolenHour && !cheeseStolen && !hasGrabbedCheese));

  const isCheeseAlreadyMissing =
    isMyHour &&
    (currentHour > stolenHour ||
      (currentHour === stolenHour && (cheeseStolen || hasGrabbedCheese)));

  const callbacksRef = useRef({
    onGrabCheese,
    onPeekPlayerCup,
    onWebGLError,
  });
  callbacksRef.current = { onGrabCheese, onPeekPlayerCup, onWebGLError };

  const actorSignature = useMemo(() => {
    const coSig = coAwakeWithMeNow
      .map((p) => `${p.id}:${p.name}:${p.role === 'cheese_thief' ? 1 : 0}`)
      .sort()
      .join(',');
    const cupSig = canPeekCups
      ? otherPlayers
          .map((p) => `${p.id}:${p.name}`)
          .sort()
          .join(',')
      : '';
    return `${isMyHour ? 'A' : 'S'}|${
      currentHour === stolenHour ? 'H' : 'N'
    }|${coSig}|${cupSig}`;
  }, [isMyHour, currentHour, stolenHour, coAwakeWithMeNow, canPeekCups, otherPlayers]);

  const liveStateRef = useRef({
    isMyHour,
    currentHour,
    stolenHour,
    isCheeseVisibleOnPlate,
    isCheeseAlreadyMissing,
    canTapCheeseToSteal,
    canPeekCups,
    peekedTargetId,
    peekedDiceValue,
    players,
    coAwakeWithMeNow,
    otherPlayers,
  });

  liveStateRef.current = {
    isMyHour,
    currentHour,
    stolenHour,
    isCheeseVisibleOnPlate,
    isCheeseAlreadyMissing,
    canTapCheeseToSteal,
    canPeekCups,
    peekedTargetId,
    peekedDiceValue,
    players,
    coAwakeWithMeNow,
    otherPlayers,
  };

  const syncActorsRef = useRef<(() => void) | null>(null);

  // Sync dynamic actors (sleeping mouse / co-awake mice / peekable cups) without tearing down WebGL
  useEffect(() => {
    syncActorsRef.current?.();
  }, [actorSignature]);

  // Pause/resume background render loop when fullscreen cutscene covers the stage
  useEffect(() => {
    bundleRef.current?.setPaused(Boolean(isPaused));
  }, [isPaused]);

  // Persistent WebGLRenderer & Scene setup (never recreated on hour or polling updates)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: SafeRendererBundle;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: liveStateRef.current.isMyHour ? 0x1e1624 : 0x0f1224,
        nightMood: true,
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }
    bundleRef.current = bundle;

    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 320, 160);
    const height = Math.max(container.clientHeight || 280, 160);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 45);
    const initiallyAwake = liveStateRef.current.isMyHour;
    camera.position.set(0, initiallyAwake ? 2.68 : 1.78, initiallyAwake ? 4.15 : 3.15);
    camera.lookAt(0, initiallyAwake ? 0.42 : 0.55, initiallyAwake ? -0.45 : 0.65);

    const stage = createTabletopStage();
    scene.add(stage.group);

    // Central golden Swiss cheese wedge
    const cheeseWedge = createSwissCheeseWedge(1.0);
    cheeseWedge.position.set(0, 0.09, 0);
    cheeseWedge.userData = { interactiveType: 'cheese' };
    cheeseWedge.traverse((child) => {
      child.userData = { interactiveType: 'cheese' };
    });
    scene.add(cheeseWedge);

    // Warm spotlight over the cheese plate
    const plateSpot = new THREE.PointLight(0xffcb69, 1.5, 9, 1.7);
    plateSpot.position.set(0, 2.35, 0.25);
    scene.add(plateSpot);

    // Persistent Sleeping Mouse (toggled via visible = !isMyHour)
    const initialPlayers = liveStateRef.current.players;
    const myIdx = Math.max(
      0,
      initialPlayers.findIndex((p) => p.id === myPlayerId)
    );
    const sleepingMouse = createCuteMouseFigurine({
      bodyColor: getMouseColorForPlayer(myPlayerId, myIdx),
      sleeping: true,
      scale: 1.15,
    });
    sleepingMouse.group.position.set(0, 0, 0.85);
    sleepingMouse.group.rotation.y = 0.28;
    sleepingMouse.bodyGroup.rotation.x = 0.24;
    sleepingMouse.headGroup.rotation.x = 0.34;
    scene.add(sleepingMouse.group);

    // Dynamic Sub-Groups (rebuilt cleanly in place without destroying WebGLRenderer)
    const awakeMiceGroup = new THREE.Group();
    scene.add(awakeMiceGroup);
    const cupTargetsGroup = new THREE.Group();
    scene.add(cupTargetsGroup);

    let awakeMice: AwakeMouseItem[] = [];
    let cupTargets: CupTargetItem[] = [];

    const clearGroupTree = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const ch = grp.children[0];
        grp.remove(ch);
        disposeObjectTree(ch);
      }
    };

    const syncActors = () => {
      const st = liveStateRef.current;
      sleepingMouse.group.visible = !st.isMyHour;

      clearGroupTree(awakeMiceGroup);
      awakeMice = [];
      if (st.isMyHour && st.coAwakeWithMeNow.length > 0) {
        const count = st.coAwakeWithMeNow.length;
        const arcSpan = Math.min(Math.PI * 0.68, count * 0.44);
        const radius = 2.05;

        st.coAwakeWithMeNow.forEach((p, idx) => {
          const angle =
            count === 1
              ? 0
              : -arcSpan / 2 + (idx / (count - 1)) * arcSpan;
          const x = Math.sin(angle) * radius;
          const z = -Math.cos(angle) * radius;
          const pIdx = Math.max(
            0,
            st.players.findIndex((pl) => pl.id === p.id)
          );
          const isHeistThief =
            st.currentHour === st.stolenHour && p.role === 'cheese_thief';

          const handle = createCuteMouseFigurine({
            bodyColor: getMouseColorForPlayer(p.id, pIdx),
            isBandit: isHeistThief,
            sleeping: false,
            scale: 0.96,
          });
          handle.group.position.set(x, 0, z);
          handle.group.lookAt(0, 0, 2.2);
          awakeMiceGroup.add(handle.group);

          awakeMice.push({
            player: p,
            handle,
            basePos: new THREE.Vector3(x, 0, z),
            phaseOffset: idx * 1.4,
            isHeistThief,
          });
        });
      }

      clearGroupTree(cupTargetsGroup);
      cupTargets = [];
      if (st.canPeekCups && st.otherPlayers.length > 0) {
        const count = st.otherPlayers.length;
        const arcSpan = Math.min(Math.PI * 0.78, count * 0.42);
        const radius = 2.2;

        st.otherPlayers.forEach((p, idx) => {
          const angle =
            count === 1
              ? 0
              : -arcSpan / 2 + (idx / (count - 1)) * arcSpan;
          const x = Math.sin(angle) * radius;
          const z = -Math.cos(angle) * radius;
          const pIdx = Math.max(
            0,
            st.players.findIndex((pl) => pl.id === p.id)
          );

          const cup = createWoodenDiceCup({
            accentHex: getMouseColorForPlayer(p.id, pIdx),
            scale: 0.68,
          });
          cup.position.set(x, 0, z);
          cup.traverse((child) => {
            child.userData = { interactiveType: 'cup', playerId: p.id };
          });
          cupTargetsGroup.add(cup);

          const die = createWoodenDie(0.42);
          die.position.set(x, 0.21, z);
          die.visible = false;
          cupTargetsGroup.add(die);

          cupTargets.push({
            player: p,
            cup,
            die,
            basePos: new THREE.Vector3(x, 0, z),
          });
        });
      }

      lastTagSigRef.current = '';
    };

    syncActorsRef.current = syncActors;
    syncActors();

    // Raycaster for tapping directly on 3D cheese or 3D dice cups
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handleCanvasClick = (ev: PointerEvent) => {
      const st = liveStateRef.current;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      if (st.canTapCheeseToSteal && cheeseWedge.visible) {
        const cheeseHits = raycaster.intersectObject(cheeseWedge, true);
        if (cheeseHits.length > 0) {
          callbacksRef.current.onGrabCheese();
          return;
        }
      }

      if (st.canPeekCups && !st.peekedTargetId && cupTargets.length > 0) {
        const cupMeshes = cupTargets.map((item) => item.cup);
        const cupHits = raycaster.intersectObjects(cupMeshes, true);
        if (cupHits.length > 0) {
          const hitPid = cupHits[0].object.userData?.playerId as
            | string
            | undefined;
          if (hitPid) {
            callbacksRef.current.onPeekPlayerCup(hitPid);
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerup', handleCanvasClick);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const disconnectResize = attachResizeObserver(camera, 160, 160);

    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    const scratchTarget = new THREE.Vector3();
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    const currentLookAt = new THREE.Vector3(
      0,
      initiallyAwake ? 0.42 : 0.55,
      initiallyAwake ? -0.45 : 0.65
    );
    const bgColor = new THREE.Color(initiallyAwake ? 0x1e1624 : 0x0f1224);
    const targetBg = new THREE.Color(initiallyAwake ? 0x1e1624 : 0x0f1224);
    const dieTargetQuat = new THREE.Quaternion();
    let elapsed = 0;
    let lastTagUpdateMs = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const st = liveStateRef.current;

      // Smooth night/awake backdrop transition
      targetBg.setHex(st.isMyHour ? 0x1e1624 : 0x0f1224);
      bgColor.lerp(targetBg, dampAlpha(4.5, dt));
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgColor);
      }

      // Update cheese & paw prints visibility (hidden while sleeping)
      cheeseWedge.visible = st.isMyHour && st.isCheeseVisibleOnPlate;
      stage.crumbsAndPawsGroup.visible = st.isMyHour && st.isCheeseAlreadyMissing;

      if (cheeseWedge.visible) {
        if (st.canTapCheeseToSteal) {
          cheeseWedge.position.y = 0.14 + Math.sin(elapsed * 3.8) * 0.055;
          cheeseWedge.rotation.y = elapsed * 0.7;
          plateSpot.intensity = 2.0 + Math.sin(elapsed * 4.5) * 0.45;
        } else {
          cheeseWedge.position.y = 0.09 + Math.sin(elapsed * 2.0) * 0.025;
          cheeseWedge.rotation.y = 0.4 + Math.sin(elapsed * 0.7) * 0.14;
          plateSpot.intensity = 1.65;
        }
      } else {
        plateSpot.intensity = THREE.MathUtils.lerp(
          plateSpot.intensity,
          st.isMyHour ? 0.95 : 0.45,
          dampAlpha(6, dt)
        );
      }

      // Animate sleeping mouse
      if (sleepingMouse.group.visible) {
        const breath = 1 + Math.sin(elapsed * 1.8) * 0.032;
        sleepingMouse.bodyGroup.scale.set(1.02, breath, 1.02);
        sleepingMouse.leftEar.rotation.z = 0.26 + Math.sin(elapsed * 1.1) * 0.04;
        sleepingMouse.rightEar.rotation.z =
          -0.26 - Math.sin(elapsed * 1.1) * 0.04;
      }

      // Animate co-awake mice across the table (smooth cusp-free bounce)
      for (const m of awakeMice) {
        const ph = elapsed * 2.2 + m.phaseOffset;
        m.handle.group.position.y = smoothBounce(ph) * 0.065;
        m.handle.headGroup.rotation.y =
          Math.sin(elapsed * 1.5 + m.phaseOffset) * 0.2;
        m.handle.headGroup.rotation.z =
          Math.cos(elapsed * 1.9 + m.phaseOffset) * 0.06;
        m.handle.leftEar.rotation.z =
          0.26 + Math.sin(elapsed * 3.6 + m.phaseOffset) * 0.07;
        m.handle.rightEar.rotation.z =
          -0.26 - Math.sin(elapsed * 3.6 + m.phaseOffset) * 0.07;

        if (m.isHeistThief) {
          m.handle.bodyGroup.rotation.x = THREE.MathUtils.lerp(
            m.handle.bodyGroup.rotation.x,
            0.2,
            dampAlpha(8, dt)
          );
          m.handle.leftPaw.position.y = 0.54 + Math.sin(elapsed * 4.5) * 0.045;
          m.handle.rightPaw.position.y = 0.54 + Math.cos(elapsed * 4.5) * 0.045;
        } else {
          m.handle.rightPaw.position.y =
            0.52 + Math.sin(elapsed * 4.0 + m.phaseOffset) * 0.05;
        }
      }

      // Animate solo-wake peekable wooden cups (zero-GC + exponential damp)
      const cupPosAlpha = dampAlpha(9, dt);
      const dieRotAlpha = dampAlpha(12, dt);
      for (const c of cupTargets) {
        const isPeeked = st.peekedTargetId === c.player.id;
        if (isPeeked) {
          scratchTarget.set(c.basePos.x, 0.92, c.basePos.z - 0.25);
          c.cup.position.lerp(scratchTarget, cupPosAlpha);
          c.cup.rotation.x = THREE.MathUtils.lerp(
            c.cup.rotation.x,
            -0.72,
            cupPosAlpha
          );
          c.die.visible = true;
          if (st.peekedDiceValue) {
            dieTargetQuat.copy(getDieQuaternionForValue(st.peekedDiceValue, 0.18));
            c.die.quaternion.slerp(dieTargetQuat, dieRotAlpha);
          }
        } else {
          const hoverY = !st.peekedTargetId
            ? smoothBounce(elapsed * 1.4 + c.basePos.x) * 0.032
            : 0;
          scratchTarget.set(c.basePos.x, hoverY, c.basePos.z);
          c.cup.position.lerp(scratchTarget, cupPosAlpha);
          c.cup.rotation.x = THREE.MathUtils.lerp(c.cup.rotation.x, 0, cupPosAlpha);
          c.die.visible = false;
        }
      }

      // Smooth frame-rate independent camera wake-up choreography
      if (st.isMyHour) {
        targetCamPos.set(Math.sin(elapsed * 0.35) * 0.22, 2.68, 4.15);
        targetLookAt.set(0, 0.42, -0.45);
      } else {
        targetCamPos.set(Math.sin(elapsed * 0.28) * 0.32, 1.78, 3.15);
        targetLookAt.set(0, 0.55, 0.65);
      }

      const camAlpha = dampAlpha(5.2, dt);
      camera.position.lerp(targetCamPos, camAlpha);
      currentLookAt.lerp(targetLookAt, camAlpha);
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);

      // Quantized DOM label projection updates (skip redundant React renders)
      const nowMs = performance.now();
      if (
        nowMs - lastTagUpdateMs > 80 &&
        (awakeMice.length > 0 || cupTargets.length > 0)
      ) {
        lastTagUpdateMs = nowMs;
        const nextTags: ProjectedTag[] = [];

        for (const m of awakeMice) {
          projVec.set(m.basePos.x, 1.56, m.basePos.z).project(camera);
          const xPct = Math.round(
            THREE.MathUtils.clamp((projVec.x * 0.5 + 0.5) * 100, 10, 90) * 4
          ) / 4;
          const yPct = Math.round(
            THREE.MathUtils.clamp((-projVec.y * 0.5 + 0.5) * 100, 12, 82) * 4
          ) / 4;
          nextTags.push({
            id: m.player.id,
            label: m.player.name,
            sublabel: m.isHeistThief ? 'จอมโจรชีส!' : 'ตื่นพร้อมกัน',
            xPct,
            yPct,
            visible: projVec.z < 1,
            accent: m.isHeistThief ? 'thief' : 'coawake',
          });
        }

        for (const c of cupTargets) {
          const isPeeked = st.peekedTargetId === c.player.id;
          projVec
            .set(c.basePos.x, isPeeked ? 1.45 : 1.08, c.basePos.z)
            .project(camera);
          const xPct = Math.round(
            THREE.MathUtils.clamp((projVec.x * 0.5 + 0.5) * 100, 10, 90) * 4
          ) / 4;
          const yPct = Math.round(
            THREE.MathUtils.clamp((-projVec.y * 0.5 + 0.5) * 100, 14, 84) * 4
          ) / 4;
          nextTags.push({
            id: c.player.id,
            label: c.player.name,
            sublabel:
              isPeeked && st.peekedDiceValue
                ? `ตี ${st.peekedDiceValue}:00`
                : !st.peekedTargetId
                ? 'แตะส่องถ้วย'
                : undefined,
            xPct,
            yPct,
            visible: projVec.z < 1,
            accent: isPeeked ? 'peeked' : 'cup',
          });
        }

        const sig = nextTags
          .map(
            (t) =>
              `${t.id}:${t.xPct}:${t.yPct}:${t.visible ? 1 : 0}:${t.sublabel || ''}`
          )
          .join('|');
        if (sig !== lastTagSigRef.current) {
          lastTagSigRef.current = sig;
          setProjectedTags(nextTags);
        }
      } else if (
        awakeMice.length === 0 &&
        cupTargets.length === 0 &&
        lastTagSigRef.current !== ''
      ) {
        lastTagSigRef.current = '';
        setProjectedTags([]);
      }

      scheduleNextFrame(animate);
    };

    if (!isPaused) {
      scheduleNextFrame(animate);
    } else {
      renderer.render(scene, camera);
      bundle.setPaused(true);
      scheduleNextFrame(animate);
    }

    return () => {
      syncActorsRef.current = null;
      bundleRef.current = null;
      disconnectResize();
      renderer.domElement.removeEventListener('pointerup', handleCanvasClick);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      dispose();
    };
  }, [myPlayerId]);

  return (
    <div className="relative w-full h-[270px] sm:h-[315px] rounded-3xl overflow-hidden border-2 border-amber-400/75 bg-[#161224] shadow-xl select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Projected semantic DOM name tags above 3D mice or 3D cups */}
      {projectedTags.map((tag) =>
        tag.visible ? (
          <div
            key={tag.id}
            style={{
              left: `${tag.xPct}%`,
              top: `${tag.yPct}%`,
            }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-full z-10 px-2.5 py-1 rounded-xl border text-center shadow-md whitespace-nowrap ${
              tag.accent === 'thief'
                ? 'bg-rose-950/92 border-rose-400 text-rose-100'
                : tag.accent === 'peeked'
                ? 'bg-emerald-950/92 border-emerald-400 text-emerald-100'
                : tag.accent === 'coawake'
                ? 'bg-stone-950/88 border-amber-300/70 text-amber-50'
                : 'bg-stone-950/85 border-amber-400/50 text-amber-100'
            }`}
          >
            <div className="text-[11px] font-black leading-tight">{tag.label}</div>
            {tag.sublabel && (
              <div className="text-[9px] font-bold opacity-90 leading-tight mt-0.5">
                {tag.sublabel}
              </div>
            )}
          </div>
        ) : null
      )}

      {/* Top POV Status Label (solid translucent dark backing, no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
        <div
          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-black border ${
            !isMyHour
              ? 'bg-indigo-950/88 border-indigo-400/40 text-indigo-100'
              : isCheeseAlreadyMissing
              ? 'bg-rose-950/90 border-rose-400/55 text-rose-100'
              : 'bg-stone-950/85 border-amber-300/45 text-amber-100'
          }`}
        >
          {!isMyHour ? (
            <>
              <Moon className="w-3.5 h-3.5 text-indigo-300" />
              <span>มุมมองตอนหลับ · ตี {currentHour}:00 น.</span>
            </>
          ) : isCheeseAlreadyMissing ? (
            <span>ชีสหายไปแล้ว! เหลือแต่จานเปล่าและรอยเท้า</span>
          ) : coAwakeWithMeNow.length > 0 ? (
            <>
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              <span>ตื่นมาเจอเพื่อน {coAwakeWithMeNow.length} คนบนโต๊ะ!</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              <span>มุมมองตอนตื่น 3D · ตี {currentHour}:00 น.</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom Interactive Hint for 3D Direct Tap */}
      {canTapCheeseToSteal && (
        <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center z-10">
          <div className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-400 text-amber-950 px-3.5 py-1.5 text-xs font-black shadow-lg">
            <Hand className="w-4 h-4" />
            <span>แตะก้อนชีส 3D บนจาน หรือกดปุ่มด้านล่างเพื่อคว้าชีส!</span>
          </div>
        </div>
      )}

      {canPeekCups && !peekedTargetId && (
        <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center z-10">
          <div className="inline-flex items-center gap-1.5 rounded-2xl bg-stone-950/88 border border-amber-400/45 text-amber-100 px-3.5 py-1.5 text-[11px] font-bold shadow-lg">
            <Eye className="w-3.5 h-3.5 text-amber-400" />
            <span>แตะที่ถ้วยเต๋า 3D ของเพื่อน เพื่อแง้มดูเลขเวลาตื่น!</span>
          </div>
        </div>
      )}
    </div>
  );
};
