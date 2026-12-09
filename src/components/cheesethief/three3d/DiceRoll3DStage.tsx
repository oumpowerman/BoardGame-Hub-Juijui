import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Hand, Smartphone, Sparkles } from 'lucide-react';
import {
  createBoardgameRenderer,
  createSwissCheeseWedge,
  createTabletopStage,
  createWoodenDie,
  createWoodenDiceCup,
  dampAlpha,
  getDieQuaternionForValue,
  smoothBounce,
} from './cheeseThiefModels';
import { createInteractiveHaloRing } from './cheeseThiefArenaHelpers';
import { useShakeAndSwipe } from './useShakeAndSwipe';

export interface DiceRoll3DStageProps {
  isFourPlayerDualDice: boolean;
  rollingDice: boolean;
  rolledDicePair: number[];
  confirmedHour: number;
  confirmedSecondaryHour: number;
  playerAccentColor: string;
  selectedDieIndex?: number;
  selectionPulse?: number;
  onSelectDie?: (dieIndex: number) => void;
  onTriggerRoll: () => void;
  onWebGLError?: () => void;
}

const CLICK_DRAG_THRESHOLD_PX = 8;

export const DiceRoll3DStage: React.FC<DiceRoll3DStageProps> = ({
  isFourPlayerDualDice,
  rollingDice,
  rolledDicePair,
  confirmedHour,
  confirmedSecondaryHour,
  playerAccentColor,
  selectedDieIndex = 0,
  selectionPulse = 0,
  onSelectDie,
  onTriggerRoll,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canRollNow =
    !rollingDice && rolledDicePair.length === 0 && confirmedHour <= 0;

  const callbacksRef = useRef({ onWebGLError, onSelectDie });
  callbacksRef.current = { onWebGLError, onSelectDie };

  // Store reactive state in a ref so the Three.js loop never tears down on state changes
  const stateRef = useRef({
    rollingDice,
    rolledDicePair,
    confirmedHour,
    confirmedSecondaryHour,
    selectedDieIndex,
    selectionPulse,
    pendingRollStart: rollingDice,
    pendingRevealStart: rolledDicePair.length > 0 && confirmedHour <= 0,
    pendingConfirmStart: confirmedHour > 0,
    pendingIdleReset: false,
    pendingSelectPulse: false,
    orbitYaw: 0,
  });

  useEffect(() => {
    const prev = stateRef.current;
    if (rollingDice && !prev.rollingDice) {
      prev.pendingRollStart = true;
    }
    if (rolledDicePair.length > 0 && prev.rolledDicePair.length === 0) {
      prev.pendingRevealStart = true;
    }
    if (confirmedHour > 0 && prev.confirmedHour <= 0) {
      prev.pendingConfirmStart = true;
    }
    if (
      !rollingDice &&
      rolledDicePair.length === 0 &&
      confirmedHour <= 0 &&
      (prev.rollingDice || prev.rolledDicePair.length > 0 || prev.confirmedHour > 0)
    ) {
      prev.pendingIdleReset = true;
    }
    if (
      selectedDieIndex !== prev.selectedDieIndex ||
      selectionPulse !== prev.selectionPulse
    ) {
      prev.pendingSelectPulse = true;
    }
    prev.rollingDice = rollingDice;
    prev.rolledDicePair = rolledDicePair;
    prev.confirmedHour = confirmedHour;
    prev.confirmedSecondaryHour = confirmedSecondaryHour;
    prev.selectedDieIndex = selectedDieIndex;
    prev.selectionPulse = selectionPulse;
  }, [
    rollingDice,
    rolledDicePair,
    confirmedHour,
    confirmedSecondaryHour,
    selectedDieIndex,
    selectionPulse,
  ]);

  const { needsMotionPermission, requestMotionPermission, bindSwipeHandlers } =
    useShakeAndSwipe({
      enabled: canRollNow,
      onTrigger: onTriggerRoll,
    });

  // Gentle horizontal camera inspection drag after dice reveal (distinguished from die tap via travel)
  const pointerDownRef = useRef<{ x: number; y: number; lastX: number; moved: number } | null>(
    null
  );
  const handleInspectPointerDown = (e: React.PointerEvent) => {
    if (canRollNow) {
      bindSwipeHandlers.onPointerDown(e);
    } else {
      pointerDownRef.current = {
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        moved: 0,
      };
    }
  };
  const handleInspectPointerMove = (e: React.PointerEvent) => {
    if (canRollNow) {
      bindSwipeHandlers.onPointerMove(e);
    } else if (pointerDownRef.current !== null) {
      const dx = e.clientX - pointerDownRef.current.lastX;
      pointerDownRef.current.lastX = e.clientX;
      pointerDownRef.current.moved = Math.hypot(
        e.clientX - pointerDownRef.current.x,
        e.clientY - pointerDownRef.current.y
      );
      if (pointerDownRef.current.moved >= CLICK_DRAG_THRESHOLD_PX * 0.6) {
        stateRef.current.orbitYaw = THREE.MathUtils.clamp(
          stateRef.current.orbitYaw + dx * 0.008,
          -0.75,
          0.75
        );
      }
    }
  };
  const handleInspectPointerUp = () => {
    bindSwipeHandlers.onPointerUp();
    pointerDownRef.current = null;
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
      callbacksRef.current.onWebGLError?.();
      return;
    }

    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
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
    centerCheese.position.set(0, 0.062, -2.15);
    centerCheese.rotation.y = 0.55;
    scene.add(centerCheese);

    // Turned wooden dice shaker cup
    const cup = createWoodenDiceCup({
      accentHex: playerAccentColor,
      scale: 1.02,
    });
    cup.position.set(0, 0, 0.65);
    scene.add(cup);

    // 1 or 2 rounded wooden dice with invisible touch-friendly hitboxes
    const dieSize = isFourPlayerDualDice ? 0.56 : 0.66;
    const hitboxGeo = new THREE.BoxGeometry(dieSize * 1.48, dieSize * 1.48, dieSize * 1.48);
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });

    const die1 = createWoodenDie(dieSize);
    die1.position.set(isFourPlayerDualDice ? -0.46 : 0, dieSize * 0.5, 0.78);
    const die1Hit = new THREE.Mesh(hitboxGeo, hitboxMat);
    die1Hit.userData = { dieIndex: 0 };
    die1.add(die1Hit);
    scene.add(die1);

    const die2 = isFourPlayerDualDice ? createWoodenDie(dieSize) : null;
    const die2Hit = die2 ? new THREE.Mesh(hitboxGeo, hitboxMat) : null;
    if (die2 && die2Hit) {
      die2.position.set(0.46, dieSize * 0.5, 0.78);
      die2Hit.userData = { dieIndex: 1 };
      die2.add(die2Hit);
      scene.add(die2);
    }

    const clickableHitboxes: THREE.Object3D[] = die2Hit ? [die1Hit, die2Hit] : [die1Hit];

    // Golden selection halo ring resting beneath the highlighted die
    const selectionHalo = createInteractiveHaloRing(
      dieSize * 0.66,
      dieSize * 0.92,
      0xfbbf24
    );
    selectionHalo.mesh.position.set(0, 0.02, 0.78);
    scene.add(selectionHalo.mesh);

    // Warm reveal spotlight that tracks the selected die
    const revealGlow = new THREE.PointLight(0xffd27d, 0.4, 7.5, 1.75);
    revealGlow.position.set(0, 2.2, 1.0);
    scene.add(revealGlow);

    // Raycaster for direct 3D die tap selection (zero-GC preallocated)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let canvasDownPos: { x: number; y: number } | null = null;

    const handleCanvasPointerDown = (ev: PointerEvent) => {
      canvasDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const handleCanvasPointerUp = (ev: PointerEvent) => {
      const st = stateRef.current;
      const start = canvasDownPos;
      canvasDownPos = null;
      if (!start) return;
      if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) >= CLICK_DRAG_THRESHOLD_PX) {
        return;
      }

      const isRevealed =
        !st.rollingDice && st.confirmedHour <= 0 && st.rolledDicePair.length > 0;
      if (!isRevealed) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableHitboxes, false);
      if (hits.length > 0) {
        const hitIdx = hits[0].object.userData?.dieIndex as number | undefined;
        if (typeof hitIdx === 'number' && hitIdx < st.rolledDicePair.length) {
          callbacksRef.current.onSelectDie?.(hitIdx);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handleCanvasPointerDown);
    renderer.domElement.addEventListener('pointerup', handleCanvasPointerUp);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 160, 160);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let rollStartedElapsed = 0;
    let revealStartedElapsed = 0;
    let confirmStartedElapsed = 0;
    let selectPulseElapsed = -10;

    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    const currentLookAt = new THREE.Vector3(0, 0.45, 0.15);
    const scratchCupPos = new THREE.Vector3();
    const scratchDie1Pos = new THREE.Vector3();
    const scratchDie2Pos = new THREE.Vector3();
    const qTemp1 = new THREE.Quaternion();
    const qTemp2 = new THREE.Quaternion();

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const st = stateRef.current;

      if (st.pendingIdleReset) {
        st.pendingIdleReset = false;
        st.orbitYaw = 0;
        die1.rotation.set(0, 0, 0);
        if (die2) die2.rotation.set(0, 0, 0);
      }
      if (st.pendingRollStart) {
        st.pendingRollStart = false;
        rollStartedElapsed = elapsed;
        st.orbitYaw = 0;
      }
      if (st.pendingRevealStart) {
        st.pendingRevealStart = false;
        revealStartedElapsed = elapsed;
        selectPulseElapsed = elapsed;
      }
      if (st.pendingConfirmStart) {
        st.pendingConfirmStart = false;
        confirmStartedElapsed = elapsed;
      }
      if (st.pendingSelectPulse) {
        st.pendingSelectPulse = false;
        selectPulseElapsed = elapsed;
      }

      // Subtle golden cheese shimmer in background
      centerCheese.rotation.y = 0.55 + Math.sin(elapsed * 0.8) * 0.12;

      const isConfirmed = st.confirmedHour > 0;
      const isRevealed = !isConfirmed && st.rolledDicePair.length > 0;
      const isRolling = st.rollingDice;
      const hasDualDice = Boolean(die2 && st.rolledDicePair.length === 2);
      const activeIdx = hasDualDice ? (st.selectedDieIndex === 1 ? 1 : 0) : 0;

      const glowAlpha = dampAlpha(6.0, dt);

      if (isRolling) {
        const rt = Math.max(0, elapsed - rollStartedElapsed);
        const shakeX = Math.sin(rt * 34) * 0.28;
        const shakeY = 0.95 + smoothBounce(rt * 11) * 0.42;
        const shakeZ = 0.65 + Math.cos(rt * 28) * 0.16;
        scratchCupPos.set(shakeX, shakeY, shakeZ);
        cup.position.lerp(scratchCupPos, dampAlpha(22.0, dt));
        cup.rotation.z = Math.sin(rt * 34) * 0.34;
        cup.rotation.x = Math.cos(rt * 26) * 0.24;

        // Dice tumble wildly inside cup
        die1.visible = true;
        die1.scale.setScalar(1);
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
          die2.scale.setScalar(1);
          die2.position.set(
            cup.position.x + 0.18,
            cup.position.y + 0.38,
            cup.position.z + 0.05
          );
          die2.rotation.x -= dt * 13;
          die2.rotation.y += dt * 15;
          die2.rotation.z -= dt * 10;
        }

        selectionHalo.material.opacity = THREE.MathUtils.lerp(
          selectionHalo.material.opacity,
          0,
          dampAlpha(10, dt)
        );
        revealGlow.position.x = THREE.MathUtils.lerp(revealGlow.position.x, 0, glowAlpha);
        revealGlow.intensity = THREE.MathUtils.lerp(
          revealGlow.intensity,
          1.3,
          glowAlpha
        );
        targetCamPos.set(0, 3.0, 3.9);
        targetLookAt.set(0, 0.75, 0.5);
      } else if (isRevealed) {
        const t = Math.min(1, Math.max(0, (elapsed - revealStartedElapsed) / 0.55));
        const bounce =
          smoothBounce(t * Math.PI * 1.1) * Math.pow(1 - t, 1.8) * 0.72;

        // Tactile spring pulse when user clicks a button or taps a 3D die
        const pulseAge = Math.max(0, elapsed - selectPulseElapsed);
        const pulseWave =
          pulseAge < 0.42
            ? Math.sin((pulseAge / 0.42) * Math.PI) * Math.pow(1 - pulseAge / 0.42, 0.7)
            : 0;

        const die1Selected = activeIdx === 0;
        const die2Selected = hasDualDice && activeIdx === 1;
        const selectedX = hasDualDice ? (die1Selected ? -0.5 : 0.5) : 0;

        // Wooden cup smoothly aligns directly above the currently highlighted die
        const cupAlpha = dampAlpha(8.2, dt);
        scratchCupPos.set(selectedX * 0.82, 1.32 + pulseWave * 0.06, -0.22);
        cup.position.lerp(scratchCupPos, cupAlpha);
        cup.rotation.x = THREE.MathUtils.lerp(cup.rotation.x, -0.62, cupAlpha);
        cup.rotation.z = THREE.MathUtils.lerp(
          cup.rotation.z,
          hasDualDice ? (die1Selected ? 0.1 : -0.1) : -0.08,
          cupAlpha
        );

        const diePosAlpha = dampAlpha(13.5, dt);
        const dieSlerpAlpha = dampAlpha(t < 0.35 ? 7.5 : 15.0, dt);

        const v1 = st.rolledDicePair[0] || 1;
        const die1Lift = die1Selected
          ? 0.16 + Math.sin(elapsed * 3.4) * 0.025 + pulseWave * 0.12
          : 0;
        const die1ScaleTarget = die1Selected ? 1.08 + pulseWave * 0.08 : 0.92;
        qTemp1.copy(
          getDieQuaternionForValue(
            v1,
            die1Selected ? 0.12 + Math.sin(elapsed * 1.6) * 0.08 : 0.3
          )
        );
        die1.visible = true;
        scratchDie1Pos.set(
          hasDualDice ? (die1Selected ? -0.5 : -0.56) : 0,
          dieSize * 0.5 + bounce + die1Lift,
          die1Selected ? 0.84 : 0.68
        );
        die1.position.lerp(scratchDie1Pos, diePosAlpha);
        die1.quaternion.slerp(qTemp1, dieSlerpAlpha);
        const s1 = THREE.MathUtils.lerp(die1.scale.x, die1ScaleTarget, dampAlpha(12, dt));
        die1.scale.setScalar(s1);

        if (die2) {
          const v2 = st.rolledDicePair[1] || 2;
          const die2Lift = die2Selected
            ? 0.16 + Math.sin(elapsed * 3.4) * 0.025 + pulseWave * 0.12
            : 0;
          const die2ScaleTarget = die2Selected ? 1.08 + pulseWave * 0.08 : 0.92;
          qTemp2.copy(
            getDieQuaternionForValue(
              v2,
              die2Selected ? -0.12 - Math.sin(elapsed * 1.6) * 0.08 : -0.32
            )
          );
          die2.visible = true;
          scratchDie2Pos.set(
            die2Selected ? 0.5 : 0.56,
            dieSize * 0.5 + bounce * 0.85 + die2Lift,
            die2Selected ? 0.84 : 0.68
          );
          die2.position.lerp(scratchDie2Pos, diePosAlpha);
          die2.quaternion.slerp(qTemp2, dieSlerpAlpha);
          const s2 = THREE.MathUtils.lerp(die2.scale.x, die2ScaleTarget, dampAlpha(12, dt));
          die2.scale.setScalar(s2);
        }

        // Golden selection halo ring tracks selected die smoothly
        selectionHalo.mesh.position.x = THREE.MathUtils.lerp(
          selectionHalo.mesh.position.x,
          selectedX,
          dampAlpha(14, dt)
        );
        selectionHalo.mesh.position.z = THREE.MathUtils.lerp(
          selectionHalo.mesh.position.z,
          0.84,
          dampAlpha(14, dt)
        );
        const ringScale = 1 + Math.sin(elapsed * 4.5) * 0.06 + pulseWave * 0.16;
        selectionHalo.mesh.scale.setScalar(ringScale);
        selectionHalo.material.opacity = THREE.MathUtils.lerp(
          selectionHalo.material.opacity,
          0.78 + Math.sin(elapsed * 4.5) * 0.14,
          dampAlpha(10, dt)
        );

        revealGlow.position.x = THREE.MathUtils.lerp(
          revealGlow.position.x,
          selectedX,
          dampAlpha(10, dt)
        );
        revealGlow.intensity = THREE.MathUtils.lerp(
          revealGlow.intensity,
          2.05 + pulseWave * 0.45,
          glowAlpha
        );

        const radius = 3.28;
        const focusBiasX = hasDualDice ? selectedX * 0.34 : 0;
        targetCamPos.set(
          Math.sin(st.orbitYaw) * radius + focusBiasX,
          2.68,
          0.76 + Math.cos(st.orbitYaw) * radius
        );
        targetLookAt.set(focusBiasX * 0.55, 0.38, 0.74);
      } else if (isConfirmed) {
        const ct = Math.min(1, Math.max(0, (elapsed - confirmStartedElapsed) / 0.92));
        const chosenDie =
          hasDualDice && st.selectedDieIndex === 1 && die2 ? die2 : die1;
        const otherDie = chosenDie === die1 ? die2 : die1;
        const coverStartX = hasDualDice ? (chosenDie === die1 ? -0.5 : 0.5) : 0;

        // Phase 1 (ct < 0.36): cup drops directly onto chosen die; Phase 2: slides toward center cheese plate
        const targetCupX = ct < 0.36 ? coverStartX : 0;
        const targetCupZ = ct < 0.36 ? 0.8 : -0.78;
        const cupAlpha = dampAlpha(9.5, dt);
        scratchCupPos.set(targetCupX, 0.0, targetCupZ);
        cup.position.lerp(scratchCupPos, cupAlpha);
        cup.rotation.x = THREE.MathUtils.lerp(cup.rotation.x, 0, cupAlpha);
        cup.rotation.z = THREE.MathUtils.lerp(cup.rotation.z, 0, cupAlpha);

        scratchDie1Pos.set(cup.position.x, dieSize * 0.5, cup.position.z);
        chosenDie.position.lerp(scratchDie1Pos, dampAlpha(15.0, dt));
        chosenDie.scale.setScalar(
          THREE.MathUtils.lerp(chosenDie.scale.x, 1, dampAlpha(12, dt))
        );
        chosenDie.visible = ct < 0.32;

        if (otherDie) {
          const awayX = otherDie === die1 ? -1.45 : 1.45;
          scratchDie2Pos.set(awayX, dieSize * 0.45, 0.55);
          otherDie.position.lerp(scratchDie2Pos, dampAlpha(10, dt));
          const shrink = THREE.MathUtils.lerp(otherDie.scale.x, 0.01, dampAlpha(9, dt));
          otherDie.scale.setScalar(shrink);
          otherDie.visible = shrink > 0.08;
        }

        selectionHalo.material.opacity = THREE.MathUtils.lerp(
          selectionHalo.material.opacity,
          0,
          dampAlpha(10, dt)
        );
        revealGlow.position.x = THREE.MathUtils.lerp(revealGlow.position.x, 0, glowAlpha);
        revealGlow.intensity = THREE.MathUtils.lerp(
          revealGlow.intensity,
          0.65,
          glowAlpha
        );
        targetCamPos.set(Math.sin(elapsed * 0.35) * 0.65, 3.15, 3.55);
        targetLookAt.set(0, 0.45, -1.05);
      } else {
        const idleAlpha = dampAlpha(7.0, dt);
        scratchCupPos.set(0, smoothBounce(elapsed * 1.2) * 0.05, 0.65);
        cup.position.lerp(scratchCupPos, idleAlpha);
        cup.rotation.x = THREE.MathUtils.lerp(
          cup.rotation.x,
          Math.sin(elapsed * 1.6) * 0.04,
          idleAlpha
        );
        cup.rotation.z = THREE.MathUtils.lerp(
          cup.rotation.z,
          Math.cos(elapsed * 1.9) * 0.06,
          idleAlpha
        );
        die1.visible = false;
        if (die2) die2.visible = false;
        selectionHalo.material.opacity = THREE.MathUtils.lerp(
          selectionHalo.material.opacity,
          0,
          dampAlpha(10, dt)
        );

        revealGlow.position.x = THREE.MathUtils.lerp(revealGlow.position.x, 0, glowAlpha);
        revealGlow.intensity = THREE.MathUtils.lerp(
          revealGlow.intensity,
          0.45,
          glowAlpha
        );
        targetCamPos.set(Math.sin(elapsed * 0.4) * 0.35, 3.05, 4.05);
        targetLookAt.set(0, 0.52, 0.2);
      }

      const camAlpha = dampAlpha(6.0, dt);
      camera.position.lerp(targetCamPos, camAlpha);
      currentLookAt.lerp(targetLookAt, camAlpha);
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      renderer.domElement.removeEventListener('pointerdown', handleCanvasPointerDown);
      renderer.domElement.removeEventListener('pointerup', handleCanvasPointerUp);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      dispose();
    };
  }, [isFourPlayerDualDice, playerAccentColor]);

  const isRevealedUnconfirmed =
    !rollingDice && confirmedHour <= 0 && rolledDicePair.length > 0;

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
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950/82 border border-amber-300/35 px-2.5 py-1 text-[11px] font-bold text-amber-100">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            {rollingDice
              ? 'กำลังเขย่าถ้วยเต๋า...'
              : confirmedHour > 0
              ? `ครอบถ้วยและเลื่อนเข้าหาจานชีสแล้ว (ตี ${confirmedHour}:00)`
              : isRevealedUnconfirmed
              ? isFourPlayerDualDice && rolledDicePair.length === 2
                ? `กำลังเลือกเต๋าลูกที่ ${selectedDieIndex + 1} (ตี ${
                    rolledDicePair[selectedDieIndex] || rolledDicePair[0]
                  }:00) · แตะเต๋าหรือลากหมุนได้`
                : `เต๋าออก ตี ${rolledDicePair[0]}:00 · แตะเต๋า 3D หรือลากหมุนดูได้`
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

