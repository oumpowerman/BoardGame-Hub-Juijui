import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Eye, Hand, Moon } from 'lucide-react';
import { FirestorePlayer } from '../../../firebase/tableService';
import {
  MouseFigurineHandle,
  createBoardgameRenderer,
  createCuteMouseFigurine,
  createSwissCheeseWedge,
  createTabletopStage,
  createWoodenDie,
  createWoodenDiceCup,
  getDieQuaternionForValue,
  getMouseColorForPlayer,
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
  onGrabCheese,
  onPeekPlayerCup,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [projectedTags, setProjectedTags] = useState<ProjectedTag[]>([]);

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

  const callbacksRef = useRef({ onGrabCheese, onPeekPlayerCup });
  callbacksRef.current = { onGrabCheese, onPeekPlayerCup };

  const sceneKey = useMemo(() => {
    const coIds = coAwakeWithMeNow.map((p) => p.id).join(',');
    const otherIds = otherPlayers.map((p) => p.id).join(',');
    return `${isMyHour ? 'A' : 'S'}|${coIds}|${canPeekCups ? otherIds : ''}`;
  }, [isMyHour, coAwakeWithMeNow, canPeekCups, otherPlayers]);

  const liveStateRef = useRef({
    isMyHour,
    isCheeseVisibleOnPlate,
    isCheeseAlreadyMissing,
    canTapCheeseToSteal,
    canPeekCups,
    peekedTargetId,
    peekedDiceValue,
    wakeStartTime: performance.now() * 0.001,
  });

  useEffect(() => {
    const prev = liveStateRef.current;
    if (isMyHour && !prev.isMyHour) {
      prev.wakeStartTime = performance.now() * 0.001;
    }
    prev.isMyHour = isMyHour;
    prev.isCheeseVisibleOnPlate = isCheeseVisibleOnPlate;
    prev.isCheeseAlreadyMissing = isCheeseAlreadyMissing;
    prev.canTapCheeseToSteal = canTapCheeseToSteal;
    prev.canPeekCups = canPeekCups;
    prev.peekedTargetId = peekedTargetId;
    prev.peekedDiceValue = peekedDiceValue;
  }, [
    isMyHour,
    isCheeseVisibleOnPlate,
    isCheeseAlreadyMissing,
    canTapCheeseToSteal,
    canPeekCups,
    peekedTargetId,
    peekedDiceValue,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: isMyHour ? 0x1e1624 : 0x0f1224,
        nightMood: true,
      });
    } catch {
      onWebGLError?.();
      return;
    }

    const { renderer, scene, scheduleNextFrame, dispose } = bundle;
    const width = Math.max(container.clientWidth || 320, 160);
    const height = Math.max(container.clientHeight || 280, 160);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 45);
    camera.position.set(0, isMyHour ? 1.2 : 1.75, isMyHour ? 4.35 : 3.2);
    camera.lookAt(0, 0.45, 0);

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

    // Sleeping POV: show player's own cute mouse curled up asleep (zero spoilers)
    let sleepingMouse: MouseFigurineHandle | null = null;
    if (!isMyHour) {
      const myIdx = Math.max(
        0,
        players.findIndex((p) => p.id === myPlayerId)
      );
      sleepingMouse = createCuteMouseFigurine({
        bodyColor: getMouseColorForPlayer(myPlayerId, myIdx),
        sleeping: true,
        scale: 1.15,
      });
      sleepingMouse.group.position.set(0, 0, 0.85);
      sleepingMouse.group.rotation.y = 0.28;
      sleepingMouse.bodyGroup.rotation.x = 0.24;
      sleepingMouse.headGroup.rotation.x = 0.34;
      scene.add(sleepingMouse.group);
      // Keep plate neutral while asleep
      cheeseWedge.visible = false;
      stage.crumbsAndPawsGroup.visible = false;
    }

    // Awake POV with co-awake players: cute wooden/clay mouse figurines seated across table!
    interface AwakeMouseItem {
      player: FirestorePlayer;
      handle: MouseFigurineHandle;
      basePos: THREE.Vector3;
      phaseOffset: number;
      isHeistThief: boolean;
    }
    const awakeMice: AwakeMouseItem[] = [];

    if (isMyHour && coAwakeWithMeNow.length > 0) {
      const count = coAwakeWithMeNow.length;
      const arcSpan = Math.min(Math.PI * 0.68, count * 0.44);
      const radius = 2.05;

      coAwakeWithMeNow.forEach((p, idx) => {
        const angle =
          count === 1
            ? 0
            : -arcSpan / 2 + (idx / (count - 1)) * arcSpan;
        const x = Math.sin(angle) * radius;
        const z = -Math.cos(angle) * radius;
        const pIdx = Math.max(
          0,
          players.findIndex((pl) => pl.id === p.id)
        );
        const isHeistThief =
          currentHour === stolenHour && p.role === 'cheese_thief';

        const handle = createCuteMouseFigurine({
          bodyColor: getMouseColorForPlayer(p.id, pIdx),
          isBandit: isHeistThief,
          sleeping: false,
          scale: 0.96,
        });
        handle.group.position.set(x, 0, z);
        handle.group.lookAt(0, 0, 2.2);
        scene.add(handle.group);

        awakeMice.push({
          player: p,
          handle,
          basePos: new THREE.Vector3(x, 0, z),
          phaseOffset: idx * 1.4,
          isHeistThief,
        });
      });
    }

    // Solo Awake POV (5-8 players, non-thief): tappable 3D wooden dice cups for each neighbor!
    interface CupTargetItem {
      player: FirestorePlayer;
      cup: THREE.Group;
      die: THREE.Group;
      basePos: THREE.Vector3;
    }
    const cupTargets: CupTargetItem[] = [];

    if (canPeekCups && otherPlayers.length > 0) {
      const count = otherPlayers.length;
      const arcSpan = Math.min(Math.PI * 0.78, count * 0.42);
      const radius = 2.2;

      otherPlayers.forEach((p, idx) => {
        const angle =
          count === 1
            ? 0
            : -arcSpan / 2 + (idx / (count - 1)) * arcSpan;
        const x = Math.sin(angle) * radius;
        const z = -Math.cos(angle) * radius;
        const pIdx = Math.max(
          0,
          players.findIndex((pl) => pl.id === p.id)
        );

        const cup = createWoodenDiceCup({
          accentHex: getMouseColorForPlayer(p.id, pIdx),
          scale: 0.68,
        });
        cup.position.set(x, 0, z);
        cup.traverse((child) => {
          child.userData = { interactiveType: 'cup', playerId: p.id };
        });
        scene.add(cup);

        const die = createWoodenDie(0.42);
        die.position.set(x, 0.21, z);
        die.visible = false;
        scene.add(die);

        cupTargets.push({
          player: p,
          cup,
          die,
          basePos: new THREE.Vector3(x, 0, z),
        });
      });
    }

    // Raycaster for tapping directly on 3D cheese or 3D dice cups!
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
      onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 160);
      const h = Math.max(container.clientHeight, 160);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    const currentLookAt = new THREE.Vector3(0, 0.45, 0);
    let lastTagUpdateMs = 0;

    const animate = () => {
      clock.getDelta();
      const elapsed = clock.getElapsedTime();
      const st = liveStateRef.current;

      // Update cheese & paw prints visibility
      cheeseWedge.visible = st.isCheeseVisibleOnPlate;
      stage.crumbsAndPawsGroup.visible = st.isCheeseAlreadyMissing;

      if (cheeseWedge.visible) {
        if (st.canTapCheeseToSteal) {
          cheeseWedge.position.y = 0.14 + Math.sin(elapsed * 4.2) * 0.06;
          cheeseWedge.rotation.y = elapsed * 0.7;
          plateSpot.intensity = 2.0 + Math.sin(elapsed * 5.0) * 0.55;
        } else {
          cheeseWedge.position.y = 0.09 + Math.sin(elapsed * 2.0) * 0.025;
          cheeseWedge.rotation.y = 0.4 + Math.sin(elapsed * 0.7) * 0.14;
          plateSpot.intensity = 1.65;
        }
      } else {
        plateSpot.intensity = st.isMyHour ? 0.95 : 0.45;
      }

      // Animate sleeping mouse
      if (sleepingMouse) {
        const breath = 1 + Math.sin(elapsed * 1.8) * 0.035;
        sleepingMouse.bodyGroup.scale.set(1.02, breath, 1.02);
        sleepingMouse.leftEar.rotation.z = 0.26 + Math.sin(elapsed * 1.1) * 0.04;
        sleepingMouse.rightEar.rotation.z =
          -0.26 - Math.sin(elapsed * 1.1) * 0.04;
      }

      // Animate co-awake mice across the table
      for (const m of awakeMice) {
        const ph = elapsed * 2.6 + m.phaseOffset;
        m.handle.group.position.y = Math.abs(Math.sin(ph)) * 0.07;
        m.handle.headGroup.rotation.y = Math.sin(elapsed * 1.5 + m.phaseOffset) * 0.22;
        m.handle.headGroup.rotation.z = Math.cos(elapsed * 1.9 + m.phaseOffset) * 0.07;
        m.handle.leftEar.rotation.z = 0.26 + Math.sin(elapsed * 4.2 + m.phaseOffset) * 0.08;
        m.handle.rightEar.rotation.z = -0.26 - Math.sin(elapsed * 4.2 + m.phaseOffset) * 0.08;

        if (m.isHeistThief) {
          // Sneaky thief leans toward the cheese!
          m.handle.bodyGroup.rotation.x = 0.2;
          m.handle.leftPaw.position.y = 0.54 + Math.sin(elapsed * 5) * 0.05;
          m.handle.rightPaw.position.y = 0.54 + Math.cos(elapsed * 5) * 0.05;
        } else {
          // Friendly surprise wave
          m.handle.rightPaw.position.y = 0.52 + Math.sin(elapsed * 4.5 + m.phaseOffset) * 0.06;
        }
      }

      // Animate solo-wake peekable wooden cups
      for (const c of cupTargets) {
        const isPeeked = st.peekedTargetId === c.player.id;
        if (isPeeked) {
          c.cup.position.lerp(
            new THREE.Vector3(c.basePos.x, 0.92, c.basePos.z - 0.25),
            0.14
          );
          c.cup.rotation.x = THREE.MathUtils.lerp(c.cup.rotation.x, -0.72, 0.14);
          c.die.visible = true;
          if (st.peekedDiceValue) {
            c.die.quaternion.slerp(
              getDieQuaternionForValue(st.peekedDiceValue, 0.18),
              0.22
            );
          }
        } else {
          const hoverY = !st.peekedTargetId
            ? Math.max(0, Math.sin(elapsed * 2.5 + c.basePos.x) * 0.035)
            : 0;
          c.cup.position.lerp(
            new THREE.Vector3(c.basePos.x, hoverY, c.basePos.z),
            0.12
          );
          c.cup.rotation.x = THREE.MathUtils.lerp(c.cup.rotation.x, 0, 0.12);
          c.die.visible = false;
        }
      }

      // Smooth camera wake-up choreography
      if (st.isMyHour) {
        targetCamPos.set(
          Math.sin(elapsed * 0.35) * 0.22,
          2.68,
          4.15
        );
        targetLookAt.set(0, 0.42, -0.45);
      } else {
        targetCamPos.set(
          Math.sin(elapsed * 0.28) * 0.35,
          1.78,
          3.15
        );
        targetLookAt.set(0, 0.55, 0.65);
      }

      camera.position.lerp(targetCamPos, 0.075);
      currentLookAt.lerp(targetLookAt, 0.075);
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);

      // Throttle DOM label projection updates (~15 fps is ultra smooth and light on React)
      const nowMs = performance.now();
      if (nowMs - lastTagUpdateMs > 66 && (awakeMice.length > 0 || cupTargets.length > 0)) {
        lastTagUpdateMs = nowMs;
        const nextTags: ProjectedTag[] = [];

        for (const m of awakeMice) {
          projVec.set(m.basePos.x, 1.56, m.basePos.z).project(camera);
          const xPct = (projVec.x * 0.5 + 0.5) * 100;
          const yPct = (-projVec.y * 0.5 + 0.5) * 100;
          nextTags.push({
            id: m.player.id,
            label: m.player.name,
            sublabel: m.isHeistThief ? 'จอมโจรชีส!' : 'ตื่นพร้อมกัน',
            xPct: THREE.MathUtils.clamp(xPct, 10, 90),
            yPct: THREE.MathUtils.clamp(yPct, 12, 82),
            visible: projVec.z < 1,
            accent: m.isHeistThief ? 'thief' : 'coawake',
          });
        }

        for (const c of cupTargets) {
          const isPeeked = st.peekedTargetId === c.player.id;
          projVec.set(c.basePos.x, isPeeked ? 1.45 : 1.08, c.basePos.z).project(camera);
          const xPct = (projVec.x * 0.5 + 0.5) * 100;
          const yPct = (-projVec.y * 0.5 + 0.5) * 100;
          nextTags.push({
            id: c.player.id,
            label: c.player.name,
            sublabel:
              isPeeked && st.peekedDiceValue
                ? `ตี ${st.peekedDiceValue}:00`
                : !st.peekedTargetId
                ? 'แตะส่องถ้วย'
                : undefined,
            xPct: THREE.MathUtils.clamp(xPct, 10, 90),
            yPct: THREE.MathUtils.clamp(yPct, 14, 84),
            visible: projVec.z < 1,
            accent: isPeeked ? 'peeked' : 'cup',
          });
        }

        setProjectedTags(nextTags);
      } else if (awakeMice.length === 0 && cupTargets.length === 0) {
        setProjectedTags((prev) => (prev.length > 0 ? [] : prev));
      }

      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerup', handleCanvasClick);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      dispose();
    };
  }, [sceneKey, currentHour, stolenHour, myPlayerId, players, coAwakeWithMeNow, otherPlayers, canPeekCups, isMyHour, onWebGLError]);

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
