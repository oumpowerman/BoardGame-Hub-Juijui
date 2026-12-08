import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Hand, Smartphone, Sparkles } from 'lucide-react';
import {
  createBoardgameRenderer,
  createSwissCheeseWedge,
  createTabletopStage,
  createWoodenDie,
  createWoodenDiceCup,
  getDieQuaternionForValue,
} from './cheeseThiefModels';
import { useShakeAndSwipe } from './useShakeAndSwipe';

export interface DiceRoll3DStageProps {
  isFourPlayerDualDice: boolean;
  rollingDice: boolean;
  rolledDicePair: number[];
  confirmedHour: number;
  confirmedSecondaryHour: number;
  playerAccentColor: string;
  onTriggerRoll: () => void;
  onWebGLError?: () => void;
}

export const DiceRoll3DStage: React.FC<DiceRoll3DStageProps> = ({
  isFourPlayerDualDice,
  rollingDice,
  rolledDicePair,
  confirmedHour,
  confirmedSecondaryHour,
  playerAccentColor,
  onTriggerRoll,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canRollNow =
    !rollingDice && rolledDicePair.length === 0 && confirmedHour <= 0;

  // Store reactive state in a ref so the Three.js loop never tears down on state changes
  const stateRef = useRef({
    rollingDice,
    rolledDicePair,
    confirmedHour,
    confirmedSecondaryHour,
    rollStartedAt: 0,
    revealStartedAt: 0,
    confirmStartedAt: 0,
    orbitYaw: 0,
  });

  useEffect(() => {
    const prev = stateRef.current;
    const now = performance.now() * 0.001;
    if (rollingDice && !prev.rollingDice) {
      prev.rollStartedAt = now;
    }
    if (rolledDicePair.length > 0 && prev.rolledDicePair.length === 0) {
      prev.revealStartedAt = now;
    }
    if (confirmedHour > 0 && prev.confirmedHour <= 0) {
      prev.confirmStartedAt = now;
    }
    prev.rollingDice = rollingDice;
    prev.rolledDicePair = rolledDicePair;
    prev.confirmedHour = confirmedHour;
    prev.confirmedSecondaryHour = confirmedSecondaryHour;
  }, [rollingDice, rolledDicePair, confirmedHour, confirmedSecondaryHour]);

  const { needsMotionPermission, requestMotionPermission, bindSwipeHandlers } =
    useShakeAndSwipe({
      enabled: canRollNow,
      onTrigger: onTriggerRoll,
    });

  // Gentle horizontal camera inspection drag after dice reveal
  const dragXRef = useRef<number | null>(null);
  const handleInspectPointerDown = (e: React.PointerEvent) => {
    if (canRollNow) {
      bindSwipeHandlers.onPointerDown(e);
    } else {
      dragXRef.current = e.clientX;
    }
  };
  const handleInspectPointerMove = (e: React.PointerEvent) => {
    if (canRollNow) {
      bindSwipeHandlers.onPointerMove(e);
    } else if (dragXRef.current !== null) {
      const dx = e.clientX - dragXRef.current;
      dragXRef.current = e.clientX;
      stateRef.current.orbitYaw = THREE.MathUtils.clamp(
        stateRef.current.orbitYaw + dx * 0.008,
        -0.75,
        0.75
      );
    }
  };
  const handleInspectPointerUp = () => {
    bindSwipeHandlers.onPointerUp();
    dragXRef.current = null;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x261911,
        nightMood: false,
      });
    } catch {
      onWebGLError?.();
      return;
    }

    const { renderer, scene, scheduleNextFrame, dispose } = bundle;
    const width = Math.max(container.clientWidth || 320, 160);
    const height = Math.max(container.clientHeight || 280, 160);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 45);
    camera.position.set(0, 3.1, 4.1);
    camera.lookAt(0, 0.45, 0.15);

    // Tabletop stage & background cheese plate
    const stage = createTabletopStage();
    stage.plateGroup.position.set(0, 0, -2.15);
    stage.plateGroup.scale.setScalar(0.86);
    scene.add(stage.group);

    const centerCheese = createSwissCheeseWedge(0.82);
    centerCheese.position.set(0, 0.08, -2.15);
    centerCheese.rotation.y = 0.55;
    scene.add(centerCheese);

    // Turned wooden dice shaker cup
    const cup = createWoodenDiceCup({
      accentHex: playerAccentColor,
      scale: 1.02,
    });
    cup.position.set(0, 0, 0.65);
    scene.add(cup);

    // 1 or 2 rounded wooden dice
    const dieSize = isFourPlayerDualDice ? 0.56 : 0.66;
    const die1 = createWoodenDie(dieSize);
    die1.position.set(isFourPlayerDualDice ? -0.36 : 0, dieSize * 0.5, 0.65);
    scene.add(die1);

    const die2 = isFourPlayerDualDice ? createWoodenDie(dieSize) : null;
    if (die2) {
      die2.position.set(0.36, dieSize * 0.5, 0.65);
      scene.add(die2);
    }

    // Warm reveal spotlight above dice
    const revealGlow = new THREE.PointLight(0xffd27d, 0.4, 7, 1.8);
    revealGlow.position.set(0, 2.2, 1.0);
    scene.add(revealGlow);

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
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    const currentLookAt = new THREE.Vector3(0, 0.45, 0.15);
    const qTemp1 = new THREE.Quaternion();
    const qTemp2 = new THREE.Quaternion();

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const nowSec = performance.now() * 0.001;
      const st = stateRef.current;

      // Subtle golden cheese shimmer in background
      centerCheese.rotation.y = 0.55 + Math.sin(elapsed * 0.8) * 0.12;

      const isConfirmed = st.confirmedHour > 0;
      const isRevealed = !isConfirmed && st.rolledDicePair.length > 0;
      const isRolling = st.rollingDice;

      if (isRolling) {
        const rt = Math.max(0, nowSec - st.rollStartedAt);
        // Vigorous rattling cup shake!
        const shakeX = Math.sin(rt * 34) * 0.28;
        const shakeY = 0.95 + Math.abs(Math.sin(rt * 22)) * 0.42;
        const shakeZ = 0.65 + Math.cos(rt * 28) * 0.16;
        cup.position.lerp(new THREE.Vector3(shakeX, shakeY, shakeZ), 0.45);
        cup.rotation.z = Math.sin(rt * 34) * 0.34;
        cup.rotation.x = Math.cos(rt * 26) * 0.24;

        // Dice tumble wildly inside cup
        die1.visible = true;
        die1.position.set(
          cup.position.x + (die2 ? -0.18 : 0),
          cup.position.y + 0.32,
          cup.position.z
        );
        die1.rotation.x += dt * 14;
        die1.rotation.y += dt * 11;
        die1.rotation.z += dt * 9;

        if (die2) {
          die2.visible = true;
          die2.position.set(
            cup.position.x + 0.18,
            cup.position.y + 0.38,
            cup.position.z + 0.05
          );
          die2.rotation.x -= dt * 13;
          die2.rotation.y += dt * 15;
          die2.rotation.z -= dt * 10;
        }

        revealGlow.intensity = THREE.MathUtils.lerp(revealGlow.intensity, 1.3, 0.12);
        targetCamPos.set(0, 3.0, 3.9);
        targetLookAt.set(0, 0.75, 0.5);
      } else if (isRevealed) {
        const t = Math.min(1, Math.max(0, (nowSec - st.revealStartedAt) / 0.55));
        const bounce = Math.abs(Math.sin(t * Math.PI * 2.2)) * Math.pow(1 - t, 1.8) * 0.72;

        // Cup lifts & tilts back so player can peek at the dice
        cup.position.lerp(new THREE.Vector3(0, 1.25, -0.32), 0.12);
        cup.rotation.x = THREE.MathUtils.lerp(cup.rotation.x, -0.68, 0.12);
        cup.rotation.z = THREE.MathUtils.lerp(cup.rotation.z, -0.1, 0.12);

        const v1 = st.rolledDicePair[0] || 1;
        qTemp1.copy(getDieQuaternionForValue(v1, 0.22));
        die1.visible = true;
        die1.position.lerp(
          new THREE.Vector3(
            die2 ? -0.44 : 0,
            dieSize * 0.5 + bounce,
            0.78
          ),
          0.22
        );
        die1.quaternion.slerp(qTemp1, t < 0.35 ? 0.12 : 0.26);

        if (die2) {
          const v2 = st.rolledDicePair[1] || 2;
          qTemp2.copy(getDieQuaternionForValue(v2, -0.28));
          die2.visible = true;
          die2.position.lerp(
            new THREE.Vector3(0.44, dieSize * 0.5 + bounce * 0.85, 0.72),
            0.22
          );
          die2.quaternion.slerp(qTemp2, t < 0.35 ? 0.12 : 0.26);
        }

        revealGlow.intensity = THREE.MathUtils.lerp(revealGlow.intensity, 1.8, 0.1);
        const radius = 3.25;
        targetCamPos.set(
          Math.sin(st.orbitYaw) * radius,
          2.65,
          0.75 + Math.cos(st.orbitYaw) * radius
        );
        targetLookAt.set(0, 0.35, 0.72);
      } else if (isConfirmed) {
        // Cup drops back to hide the die & slides forward toward the central cheese plate!
        const ct = Math.min(1, Math.max(0, (nowSec - st.confirmStartedAt) / 0.85));
        const targetZ = ct < 0.35 ? 0.65 : -0.78;
        cup.position.lerp(new THREE.Vector3(0, 0.0, targetZ), 0.14);
        cup.rotation.x = THREE.MathUtils.lerp(cup.rotation.x, 0, 0.18);
        cup.rotation.z = THREE.MathUtils.lerp(cup.rotation.z, 0, 0.18);

        die1.position.lerp(
          new THREE.Vector3(0, dieSize * 0.5, cup.position.z),
          0.25
        );
        die1.visible = ct < 0.3;
        if (die2) die2.visible = false;

        revealGlow.intensity = THREE.MathUtils.lerp(revealGlow.intensity, 0.6, 0.1);
        targetCamPos.set(
          Math.sin(elapsed * 0.35) * 0.65,
          3.15,
          3.55
        );
        targetLookAt.set(0, 0.45, -1.05);
      } else {
        // Idle inviting dice cup waiting for swipe / shake / tap
        cup.position.lerp(
          new THREE.Vector3(0, Math.max(0, Math.sin(elapsed * 2.4) * 0.05), 0.65),
          0.12
        );
        cup.rotation.x = THREE.MathUtils.lerp(
          cup.rotation.x,
          Math.sin(elapsed * 1.6) * 0.04,
          0.12
        );
        cup.rotation.z = THREE.MathUtils.lerp(
          cup.rotation.z,
          Math.cos(elapsed * 1.9) * 0.06,
          0.12
        );
        die1.visible = false;
        if (die2) die2.visible = false;

        revealGlow.intensity = THREE.MathUtils.lerp(revealGlow.intensity, 0.45, 0.08);
        targetCamPos.set(Math.sin(elapsed * 0.4) * 0.35, 3.05, 4.05);
        targetLookAt.set(0, 0.52, 0.2);
      }

      camera.position.lerp(targetCamPos, 0.1);
      currentLookAt.lerp(targetLookAt, 0.1);
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      dispose();
    };
  }, [isFourPlayerDualDice, playerAccentColor, onWebGLError]);

  return (
    <div
      className="relative w-full h-[275px] sm:h-[320px] rounded-3xl overflow-hidden border-2 border-amber-400/70 bg-[#261911] shadow-xl select-none"
      onPointerDown={handleInspectPointerDown}
      onPointerMove={handleInspectPointerMove}
      onPointerUp={handleInspectPointerUp}
      onPointerCancel={handleInspectPointerUp}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Top unobtrusive status strip (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950/80 border border-amber-300/30 px-2.5 py-1 text-[11px] font-bold text-amber-100">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            {rollingDice
              ? 'กำลังเขย่าถ้วยเต๋า...'
              : confirmedHour > 0
              ? `เลื่อนถ้วยเข้าหาจานชีสแล้ว (ตี ${confirmedHour}:00)`
              : rolledDicePair.length > 0
              ? 'ลากนิ้วซ้าย-ขวาเพื่อหมุนดูลูกเต๋า 3D'
              : 'โต๊ะไม้ 3D · เขย่าถ้วยเต๋าของคุณ'}
          </span>
        </div>

        {canRollNow && needsMotionPermission && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => void requestMotionPermission()}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-amber-400 text-amber-950 px-3 py-1.5 min-h-[36px] text-[11px] font-black shadow cursor-pointer active:scale-95"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>เปิดเขย่ามือถือ</span>
          </button>
        )}
      </div>

      {/* Bottom Swipe / Shake Gesture Cue when ready to roll */}
      {canRollNow && (
        <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center z-10">
          <div className="inline-flex items-center gap-2 rounded-2xl bg-stone-950/85 border border-amber-400/45 px-3.5 py-2 text-xs font-bold text-amber-200 shadow-lg">
            <Hand className="w-4 h-4 text-amber-400 shrink-0" />
            <span>ปัดนิ้วบนจอ หรือเขย่ามือถือ เพื่อทอยเต๋าในถ้วย!</span>
          </div>
        </div>
      )}
    </div>
  );
};
