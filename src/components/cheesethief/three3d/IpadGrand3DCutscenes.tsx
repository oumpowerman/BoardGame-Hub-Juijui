import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FastForward, Moon, Sparkles, Sun, Trophy } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { getCheeseThiefRoleDetails } from '../../inperson/phases/phaseUtils';
import {
  createBoardgameRenderer,
  createGoldenDustMotes,
  createTabletopOilLantern,
  createTabletopStage,
  dampAlpha,
} from './cheeseThiefModels';
import type {
  IpadGrandCutsceneMode,
  IpadGrandSceneController,
  IpadGrandSceneInitContext,
} from './cutscenes/types';

export type { IpadGrandCutsceneMode } from './cutscenes/types';

export interface IpadGrand3DCutscenesProps {
  mode: IpadGrandCutsceneMode | null;
  room: FirestoreRoom;
  players: FirestorePlayer[];
  onComplete: () => void;
  onSkip: () => void;
}

const DURATION_BY_MODE: Record<IpadGrandCutsceneMode, number> = {
  nightfall: 2.35,
  grand_dawn_heist: 4.3,
  verdict_spotlight: 4.6,
};

async function loadCutsceneController(
  mode: IpadGrandCutsceneMode,
  init: IpadGrandSceneInitContext
): Promise<IpadGrandSceneController> {
  if (mode === 'nightfall') {
    const mod = await import('./cutscenes/nightfallScene');
    return mod.createNightfall3DScene(init);
  }
  if (mode === 'grand_dawn_heist') {
    const mod = await import('./cutscenes/grandDawnHeistScene');
    return mod.createGrandDawnHeist3DScene(init);
  }
  const mod = await import('./cutscenes/verdictSpotlightScene');
  return mod.createVerdictSpotlight3DScene(init);
}

export const IpadGrand3DCutscenes: React.FC<IpadGrand3DCutscenesProps> = ({
  mode,
  room,
  players,
  onComplete,
  onSkip,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [stageStep, setStageStep] = useState<number>(0);

  const callbacksRef = useRef({ onComplete, onSkip });
  callbacksRef.current = { onComplete, onSkip };

  const accusedPlayer = players.find((p) => p.id === room.accusedPlayerId);
  const accusedIdx = Math.max(
    0,
    players.findIndex((p) => p.id === room.accusedPlayerId)
  );
  const accusedRole = getCheeseThiefRoleDetails(
    accusedPlayer?.role,
    Boolean(accusedPlayer?.isFollower) ||
      Boolean(room.followerIds?.includes(accusedPlayer?.id || ''))
  );

  // Snapshot reactive room/players in a ref so background polling never restarts the cutscene
  const liveSnapshotRef = useRef({
    players,
    accusedPlayer,
    accusedIdx,
  });
  liveSnapshotRef.current = {
    players,
    accusedPlayer,
    accusedIdx,
  };

  useEffect(() => {
    if (!mode) return;
    const container = mountRef.current;
    if (!container) return;

    setProgressPct(0);
    setStageStep(mode === 'verdict_spotlight' ? 3 : 0);

    const snapshot = liveSnapshotRef.current;
    const durationSec = DURATION_BY_MODE[mode];

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor:
          mode === 'grand_dawn_heist'
            ? 0x1c1220
            : mode === 'verdict_spotlight'
            ? 0x0b0814
            : 0x100e20,
        nightMood: mode !== 'grand_dawn_heist',
      });
    } catch {
      callbacksRef.current.onComplete();
      return;
    }

    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 960, 320);
    const height = Math.max(container.clientHeight || 600, 240);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 55);
    const stage = createTabletopStage();
    scene.add(stage.group);

    const motes = createGoldenDustMotes(90, 5.2, 3.6);
    scene.add(motes.points);

    const lantern = createTabletopOilLantern(1.2);
    lantern.group.position.set(-3.1, 0, -1.9);
    scene.add(lantern.group);

    const heroSpot = new THREE.PointLight(0xffcb63, 2.4, 14, 1.5);
    heroSpot.position.set(0, 3.3, 0.6);
    scene.add(heroSpot);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onComplete();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    const detachResize = attachResizeObserver(camera, 320, 240);

    let cancelled = false;

    void loadCutsceneController(mode, {
      scene,
      camera,
      stage,
      lantern,
      heroSpot,
      players: snapshot.players,
      accusedPlayer: snapshot.accusedPlayer,
      accusedIdx: snapshot.accusedIdx,
      durationSec,
    }).then((controller) => {
      if (cancelled) return;

      const clock = new THREE.Clock();
      let t = 0;
      let finished = false;
      let lastUiTick = -1;

      const currentLookAt = new THREE.Vector3(0, controller.initialLookAtY, 0);
      const targetCam = new THREE.Vector3();
      const targetLook = new THREE.Vector3();

      const animate = () => {
        if (cancelled) return;
        const dt = Math.min(clock.getDelta(), 0.05);
        t += dt;

        if (t >= durationSec && !finished) {
          finished = true;
          callbacksRef.current.onComplete();
          return;
        }

        const camAlpha = dampAlpha(5.4, dt);
        motes.update(t, mode !== 'grand_dawn_heist');
        lantern.flameLight.intensity = 1.6 + Math.sin(t * 9) * 0.2;

        controller.update({ t, dt, durationSec, targetCam, targetLook });

        camera.position.lerp(targetCam, camAlpha);
        currentLookAt.lerp(targetLook, camAlpha);
        camera.lookAt(currentLookAt);

        renderer.render(scene, camera);

        if (t - lastUiTick > 0.06) {
          lastUiTick = t;
          setProgressPct(Math.min(100, (t / durationSec) * 100));
          setStageStep(controller.getStageStep(t));
        }

        scheduleNextFrame(animate);
      };

      scheduleNextFrame(animate);
    });

    return () => {
      cancelled = true;
      detachResize();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      dispose();
    };
  }, [mode]);

  if (!mode) return null;

  const badgeTitle =
    mode === 'nightfall'
      ? 'รัตติกาลมาเยือน · เริ่มคืนขโมยชีส'
      : mode === 'grand_dawn_heist'
      ? 'ย้อนรอยเช้าวันใหม่ · คัทซีน 3D หนูขโมยชีส'
      : 'สปอตไลต์เปิดหน้ากาก · เฉลยผลโหวต 3D';

  const headline =
    mode === 'nightfall'
      ? stageStep === 0
        ? 'โคมไฟโต๊ะกำลังหรี่ลง... ทุกคนหลับตาให้สนิท!'
        : 'ฟังเสียงสัญญาณ ตี 1 ถึง ตี 6 เตรียมจับพิรุธจอมโจรชีส!'
      : mode === 'grand_dawn_heist'
      ? stageStep === 0
        ? 'เมื่อคืนกลางดึก... มีเงาหนูลึกลับย่องเข้ามาที่จานชีส!'
        : stageStep === 1
        ? 'หนูจอมโจรใส่หน้ากากคว้าชีสก้อนทองหนีไปแล้ว!'
        : 'เช้าแล้ว! แสงแดดสาดลงโต๊ะ เหลือแต่จานเปล่าและรอยเท้าหนู!'
      : stageStep > 0
      ? `กำลังเปิดหน้ากาก "${accusedPlayer?.name || 'ผู้ต้องสงสัย'}" ใน ${stageStep}...`
      : `${accusedPlayer?.name || 'ผู้ต้องสงสัย'} คือ ${accusedRole.emoji} ${accusedRole.titleTh}!`;

  return (
    <div
      role="dialog"
      aria-label={badgeTitle}
      className="fixed inset-0 z-50 flex flex-col bg-[#0d0917] select-none"
    >
      <div ref={mountRef} className="relative flex-1 w-full h-full" />

      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between gap-3 z-20">
        <div className="inline-flex items-center gap-2 rounded-xl bg-stone-950/90 border border-amber-400/50 px-3.5 py-2 text-xs sm:text-sm font-black text-amber-200 shadow-xl">
          {mode === 'nightfall' ? (
            <Moon className="w-4 h-4 text-indigo-300" />
          ) : mode === 'grand_dawn_heist' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Trophy className="w-4 h-4 text-amber-400" />
          )}
          <span>{badgeTitle}</span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 px-4 min-h-[44px] min-w-[44px] text-xs sm:text-sm font-black shadow-xl active:scale-95 transition-transform cursor-pointer"
        >
          <span>ข้ามคัทซีน</span>
          <FastForward className="w-4 h-4" />
        </button>
      </div>

      {mode === 'verdict_spotlight' && stageStep > 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-16 flex justify-center z-20">
          <div className="font-mono text-7xl sm:text-8xl font-black text-amber-400 drop-shadow-[0_0_32px_rgba(250,204,21,0.85)]">
            {stageStep}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-6 left-4 right-4 flex justify-center z-20">
        <div className="max-w-xl w-full rounded-2xl bg-stone-950/92 border border-amber-400/55 px-6 py-4 text-center shadow-2xl">
          <div className="inline-flex items-center justify-center gap-2 text-base sm:text-xl font-black text-amber-100 leading-snug">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
            <span>{headline}</span>
          </div>
          {mode === 'verdict_spotlight' && stageStep === 0 && (
            <div className="mt-1.5 text-xs sm:text-sm font-extrabold text-amber-300">
              {room.winnerTeam === 'fall_mouse'
                ? 'Fall Mouse หลอกสำเร็จ ชนะเดี่ยว!'
                : room.winnerTeam === 'mice'
                ? 'จับจอมโจรชีสได้คาหนังคาเขา! ฝ่ายหนูขี้เซาชนะ!'
                : 'จับผิดตัว! ฝ่ายจอมโจรชีสลอยนวลชนะ!'}
            </div>
          )}
          <div className="mt-3 h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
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
