import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FastForward, Sparkles } from 'lucide-react';
import {
  createBoardgameRenderer,
  createCuteMouseFigurine,
  createSwissCheeseWedge,
  createTabletopStage,
  dampAlpha,
  smoothBounce,
} from './cheeseThiefModels';
import {
  BANDIT_RIM_STOP_X,
  BANDIT_RIM_STOP_Z,
  sampleRimSafeEscapeCurve,
} from './cheeseThiefArenaHelpers';

export interface CheeseTheft3DCutsceneProps {
  isOpen: boolean;
  variant: 'thief_self' | 'witness' | 'mystery_dawn';
  thiefName?: string;
  onComplete: () => void;
  onSkip: () => void;
}

const CUTSCENE_DURATION_SEC = 3.7;

export const CheeseTheft3DCutscene: React.FC<CheeseTheft3DCutsceneProps> = ({
  isOpen,
  variant,
  thiefName,
  onComplete,
  onSkip,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [captionStep, setCaptionStep] = useState<0 | 1 | 2>(0);

  const callbacksRef = useRef({ onComplete, onSkip });
  callbacksRef.current = { onComplete, onSkip };

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    setProgressPct(0);
    setCaptionStep(0);

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x120d1b,
        nightMood: true,
      });
    } catch {
      callbacksRef.current.onComplete();
      return;
    }

    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 360, 160);
    const height = Math.max(container.clientHeight || 560, 200);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 45);
    camera.position.set(0.3, 2.3, 4.3);
    camera.lookAt(0, 0.45, 0);

    const stage = createTabletopStage();
    scene.add(stage.group);

    // Golden cheese wedge sitting on plate initially
    const cheese = createSwissCheeseWedge(1.05);
    cheese.position.set(0, 0.1, 0);
    scene.add(cheese);

    // Dramatic warm overhead cheese spotlight
    const heistSpot = new THREE.PointLight(0xffcb5c, 2.3, 12, 1.6);
    heistSpot.position.set(0, 2.9, 0.5);
    scene.add(heistSpot);

    // Cute sneaky bandit mouse figurine
    const bandit = createCuteMouseFigurine({
      bodyColor: '#5B5668',
      isBandit: true,
      sleeping: false,
      scale: 1.08,
    });
    bandit.group.position.set(-3.1, 0, 0.18);
    bandit.group.rotation.y = Math.atan2(-BANDIT_RIM_STOP_X, -BANDIT_RIM_STOP_Z);
    scene.add(bandit.group);

    // Crumb burst particles when grabbing cheese
    interface CrumbParticle {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
    }
    const burstCrumbs: CrumbParticle[] = [];
    const crumbMat = new THREE.MeshStandardMaterial({
      color: 0xf9ca48,
      roughness: 0.45,
    });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.05 + (i % 3) * 0.015, 0),
        crumbMat
      );
      m.position.set(0, 0.45, 0);
      m.visible = false;
      scene.add(m);
      const angle = (i / 12) * Math.PI * 2;
      burstCrumbs.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.cos(angle) * (0.9 + (i % 3) * 0.35),
          1.4 + (i % 4) * 0.35,
          Math.sin(angle) * (0.9 + (i % 3) * 0.35)
        ),
      });
    }

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onComplete();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 160, 200);

    const clock = new THREE.Clock();
    let t = 0;
    let finished = false;
    let crumbsTriggered = false;
    let lastUiUpdate = -1;

    const currentLookAt = new THREE.Vector3(0, 0.45, 0);
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    const escapePose = { x: 0, z: 0, headingY: 0 };
    const facePlateAngle = Math.atan2(-BANDIT_RIM_STOP_X, -BANDIT_RIM_STOP_Z);

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      t += dt;

      if (t >= CUTSCENE_DURATION_SEC && !finished) {
        finished = true;
        callbacksRef.current.onComplete();
        return;
      }

      // Phase 1 (0.0 -> 1.15s): Bandit sneaks up to the outer rim of the ceramic plate (r ≈ 1.61 > 1.24)
      if (t < 1.15) {
        const p = THREE.MathUtils.smoothstep(t, 0, 1.0);
        bandit.group.position.x = THREE.MathUtils.lerp(-3.1, BANDIT_RIM_STOP_X, p);
        bandit.group.position.z = THREE.MathUtils.lerp(0.18, BANDIT_RIM_STOP_Z, p);
        bandit.group.position.y =
          smoothBounce(t * 7) * 0.11 * (1 - p * 0.5);
        bandit.group.rotation.y = facePlateAngle;
        bandit.bodyGroup.rotation.x = 0.08;
        bandit.headGroup.rotation.y = Math.sin(t * 9.5) * 0.55;
        bandit.leftEar.rotation.z = 0.26 + Math.sin(t * 14) * 0.12;
        bandit.rightEar.rotation.z = -0.26 - Math.sin(t * 14) * 0.12;

        cheese.position.set(0, 0.1 + Math.sin(t * 4) * 0.02, 0);
        stage.crumbsAndPawsGroup.visible = false;

        targetCamPos.set(
          THREE.MathUtils.lerp(0.25, -0.45, p),
          THREE.MathUtils.lerp(2.45, 1.85, p),
          THREE.MathUtils.lerp(4.6, 3.65, p)
        );
        targetLookAt.set(-0.55, 0.55, 0.15);
      }
      // Phase 2 (1.15 -> 2.15s): Bandit stays outside rim, leans over & scoops the golden cheese overhead
      else if (t < 2.15) {
        const p = THREE.MathUtils.clamp((t - 1.15) / 1.0, 0, 1);
        const hop = Math.sin(Math.min(1, p * 1.4) * Math.PI) * 0.34;

        bandit.group.position.set(BANDIT_RIM_STOP_X, hop, BANDIT_RIM_STOP_Z);
        bandit.group.rotation.y = THREE.MathUtils.lerp(
          facePlateAngle,
          facePlateAngle - 0.35,
          p
        );
        bandit.bodyGroup.rotation.x = Math.sin(Math.min(1, p * 1.5) * Math.PI) * 0.42;
        bandit.headGroup.rotation.y = 0;

        bandit.leftPaw.position.y = THREE.MathUtils.lerp(
          0.46,
          0.92,
          Math.min(1, p * 2)
        );
        bandit.rightPaw.position.y = THREE.MathUtils.lerp(
          0.46,
          0.92,
          Math.min(1, p * 2)
        );

        const lift = THREE.MathUtils.smoothstep(p, 0.12, 0.72);
        cheese.position.set(
          THREE.MathUtils.lerp(0, BANDIT_RIM_STOP_X, lift),
          THREE.MathUtils.lerp(0.1, 1.38 + hop, lift) + Math.sin(lift * Math.PI) * 0.36,
          THREE.MathUtils.lerp(0, BANDIT_RIM_STOP_Z + 0.06, lift)
        );
        cheese.rotation.y += dt * 2.4;
        cheese.rotation.z = Math.sin(t * 12) * 0.08;

        if (!crumbsTriggered && p > 0.22) {
          crumbsTriggered = true;
          stage.crumbsAndPawsGroup.visible = true;
          for (const c of burstCrumbs) {
            c.mesh.visible = true;
            c.mesh.position.set(0, 0.35, 0);
          }
        }

        targetCamPos.set(-0.15, 1.95, 3.55);
        targetLookAt.set(-0.45, 0.82, 0.22);
      }
      // Phase 3 (2.15 -> 3.7s): Bandit sprints cleanly around the front outer rim; camera settles on empty plate
      else {
        const p = THREE.MathUtils.clamp((t - 2.15) / 1.55, 0, 1);
        const runEase = Math.pow(p, 1.3);
        sampleRimSafeEscapeCurve(runEase, escapePose, 4.5, 1.55);
        bandit.group.position.set(
          escapePose.x,
          smoothBounce(t * 12) * 0.18,
          escapePose.z
        );
        bandit.group.rotation.y = escapePose.headingY;
        bandit.bodyGroup.rotation.x = 0.12;

        cheese.position.set(
          bandit.group.position.x,
          1.38 + bandit.group.position.y,
          bandit.group.position.z
        );
        cheese.rotation.z = Math.sin(t * 20) * 0.12;

        stage.crumbsAndPawsGroup.visible = true;
        heistSpot.intensity = THREE.MathUtils.lerp(2.3, 1.25, p);

        targetCamPos.set(
          THREE.MathUtils.lerp(-0.15, 0.55, p),
          THREE.MathUtils.lerp(1.95, 2.8, p),
          THREE.MathUtils.lerp(3.55, 3.85, p)
        );
        targetLookAt.set(
          THREE.MathUtils.lerp(-0.45, 0.15, p),
          0.2,
          THREE.MathUtils.lerp(0.22, 0.35, p)
        );
      }

      if (crumbsTriggered) {
        for (const c of burstCrumbs) {
          if (!c.mesh.visible) continue;
          c.vel.y -= 5.2 * dt;
          c.mesh.position.addScaledVector(c.vel, dt);
          c.mesh.rotation.x += dt * 6;
          c.mesh.rotation.y += dt * 5;
          if (c.mesh.position.y < 0.04) {
            c.mesh.position.y = 0.04;
            c.vel.multiplyScalar(0.35);
            c.vel.y = Math.abs(c.vel.y) * 0.25;
          }
        }
      }

      const camAlpha = dampAlpha(6.0, dt);
      camera.position.lerp(targetCamPos, camAlpha);
      currentLookAt.lerp(targetLookAt, camAlpha);
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);

      if (t - lastUiUpdate > 0.06) {
        lastUiUpdate = t;
        setProgressPct(Math.min(100, (t / CUTSCENE_DURATION_SEC) * 100));
        setCaptionStep(t < 1.15 ? 0 : t < 2.2 ? 1 : 2);
      }

      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      dispose();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const captionHeadline =
    variant === 'thief_self'
      ? captionStep === 0
        ? 'ย่องเบาเข้าหาจานชีสกลางโต๊ะ...'
        : captionStep === 1
        ? 'คว้าชีสก้อนทองขึ้นมาแล้ว!'
        : 'ซ่อนชีสสำเร็จ! เนียนกลับไปหลับตาเลย'
      : variant === 'witness'
      ? captionStep === 0
        ? 'เงาดำกำลังย่องเข้ามาที่กลางโต๊ะ!'
        : captionStep === 1
        ? `${thiefName || 'จอมโจรชีส'} กำลังอุ้มชีสหนีต่อหน้าต่อตา!`
        : 'จำหน้าให้แม่น! ชีสถูกขโมยไปแล้ว'
      : captionStep === 0
      ? 'ย้อนรอยกลางดึกที่ผ่านมา...'
      : captionStep === 1
      ? 'มีหนูจอมโจรแอบย่องมาคว้าก้อนชีส!'
      : 'เช้าแล้ว! เหลือไว้เพียงจานเปล่าและรอยเท้าหนู';

  return (
    <div
      role="dialog"
      aria-label="คัทซีน 3D หนูขโมยชีส"
      className="fixed inset-0 z-50 flex flex-col bg-[#120d1b] select-none"
    >
      {/* Fullscreen 3D Canvas */}
      <div ref={mountRef} className="relative flex-1 w-full h-full" />

      {/* Top Bar: Cutscene Label + Large Touch-Friendly Skip Button (>= 44x44px) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between gap-3 z-20">
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950/90 border border-amber-400/45 px-3 py-2 text-xs font-black text-amber-200 shadow-lg">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>คัทซีน 3D · ปฏิบัติการขโมยชีส</span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 px-4 min-h-[44px] min-w-[44px] text-xs font-black shadow-xl active:scale-95 transition-transform cursor-pointer"
        >
          <span>ข้ามคัทซีน</span>
          <FastForward className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Cinematic Caption & Progress Bar */}
      <div className="pointer-events-none absolute bottom-6 left-4 right-4 flex flex-col items-center gap-3 z-20">
        <div className="max-w-md w-full rounded-2xl bg-stone-950/92 border border-amber-400/50 px-5 py-3.5 text-center shadow-2xl">
          <div className="text-base sm:text-lg font-black text-amber-100 leading-snug">
            {captionHeadline}
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full bg-amber-400 transition-[width] duration-75"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
