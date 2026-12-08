import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import confetti from 'canvas-confetti';
import { FastForward, Sparkles, Sun, Trophy, Moon } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { getCheeseThiefRoleDetails } from '../../inperson/phases/phaseUtils';
import {
  attachFallMouseHat,
  createBoardgameRenderer,
  createClockHourPegs,
  createCuteMouseFigurine,
  createGoldenDustMotes,
  createSwissCheeseWedge,
  createTabletopOilLantern,
  createTabletopStage,
  createVolumetricBeamCone,
  dampAlpha,
  getMouseColorForPlayer,
  smoothBounce,
} from './cheeseThiefModels';

export type IpadGrandCutsceneMode =
  | 'nightfall'
  | 'grand_dawn_heist'
  | 'verdict_spotlight';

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
    const initialPlayers = snapshot.players;
    const initialAccused = snapshot.accusedPlayer;
    const initialAccusedIdx = snapshot.accusedIdx;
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

    // Mode-specific scene objects
    const clockPegs = createClockHourPegs(1.65);
    clockPegs.group.visible = mode === 'nightfall';
    scene.add(clockPegs.group);

    const cheese = createSwissCheeseWedge(1.15);
    cheese.position.set(0, 0.1, 0);
    cheese.visible = mode !== 'verdict_spotlight';
    scene.add(cheese);

    const sunbeam = createVolumetricBeamCone({
      topRadius: 0.75,
      bottomRadius: 2.85,
      height: 6.8,
      colorHex: mode === 'verdict_spotlight' ? 0xfacc15 : 0xffe08a,
      opacity: mode === 'verdict_spotlight' ? 0.28 : 0.0,
    });
    if (mode === 'grand_dawn_heist') {
      sunbeam.mesh.position.set(0.7, 3.1, -0.5);
      sunbeam.mesh.rotation.z = 0.28;
    } else if (mode === 'verdict_spotlight') {
      sunbeam.mesh.position.set(0, 3.2, 0);
    } else {
      sunbeam.mesh.visible = false;
    }
    scene.add(sunbeam.mesh);

    const heroSpot = new THREE.PointLight(0xffcb63, 2.4, 14, 1.5);
    heroSpot.position.set(0, 3.3, 0.6);
    scene.add(heroSpot);

    // Nightfall sleeping circle mice
    const nightMice: ReturnType<typeof createCuteMouseFigurine>[] = [];
    if (mode === 'nightfall') {
      const count = Math.min(Math.max(initialPlayers.length, 4), 8);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 - Math.PI / 2;
        const m = createCuteMouseFigurine({
          bodyColor: getMouseColorForPlayer(initialPlayers[i]?.id || `m${i}`, i),
          sleeping: false,
          scale: 0.9,
        });
        m.group.position.set(Math.cos(a) * 3.1, 0, Math.sin(a) * 3.1);
        m.group.lookAt(0, 0, 0);
        scene.add(m.group);
        nightMice.push(m);
      }
      camera.position.set(0, 4.8, 6.1);
      camera.lookAt(0, 0.3, 0);
    }

    // Grand Dawn Heist Bandit Mouse + Crumbs
    let dawnBandit: ReturnType<typeof createCuteMouseFigurine> | null = null;
    const burstCrumbs: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
    if (mode === 'grand_dawn_heist') {
      dawnBandit = createCuteMouseFigurine({
        bodyColor: '#565266',
        isBandit: true,
        sleeping: false,
        scale: 1.12,
      });
      dawnBandit.group.position.set(-3.1, 0, -0.35);
      dawnBandit.group.rotation.y = Math.PI * 0.44;
      scene.add(dawnBandit.group);

      const crumbMat = new THREE.MeshStandardMaterial({
        color: 0xfad04a,
        roughness: 0.42,
      });
      for (let i = 0; i < 16; i++) {
        const m = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.055 + (i % 3) * 0.015, 0),
          crumbMat
        );
        m.visible = false;
        scene.add(m);
        const ang = (i / 16) * Math.PI * 2;
        burstCrumbs.push({
          mesh: m,
          vel: new THREE.Vector3(
            Math.cos(ang) * (1.0 + (i % 3) * 0.35),
            1.6 + (i % 4) * 0.38,
            Math.sin(ang) * (1.0 + (i % 3) * 0.35)
          ),
        });
      }
      camera.position.set(0.4, 2.35, 4.7);
      camera.lookAt(0, 0.45, 0);
    }

    // Verdict Spotlight Turntable & Accused Mouse Figurine
    let verdictPedestal: THREE.Group | null = null;
    let verdictMouseMystery: ReturnType<typeof createCuteMouseFigurine> | null =
      null;
    let verdictMouseRevealed: ReturnType<typeof createCuteMouseFigurine> | null =
      null;
    let verdictCheeseTrophy: THREE.Group | null = null;
    if (mode === 'verdict_spotlight') {
      stage.plateGroup.visible = false;
      verdictPedestal = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 1.32, 0.28, 36),
        new THREE.MeshStandardMaterial({
          color: 0x5d351c,
          roughness: 0.38,
          metalness: 0.14,
        })
      );
      base.position.y = 0.14;
      base.receiveShadow = true;
      verdictPedestal.add(base);

      const brassTrim = new THREE.Mesh(
        new THREE.TorusGeometry(1.2, 0.04, 10, 40),
        new THREE.MeshStandardMaterial({
          color: 0xf2bf49,
          roughness: 0.25,
          metalness: 0.85,
        })
      );
      brassTrim.rotation.x = Math.PI / 2;
      brassTrim.position.y = 0.27;
      verdictPedestal.add(brassTrim);

      const colorHex = getMouseColorForPlayer(
        initialAccused?.id || 'accused',
        initialAccusedIdx
      );

      // Mystery silhouette figurine (first 2.1s countdown)
      verdictMouseMystery = createCuteMouseFigurine({
        bodyColor: colorHex,
        isBandit: false,
        sleeping: false,
        scale: 1.38,
      });
      verdictMouseMystery.group.position.y = 0.28;
      verdictPedestal.add(verdictMouseMystery.group);

      // Revealed true role figurine (flips in at t >= 2.1s)
      const isActualThief = initialAccused?.role === 'cheese_thief';
      const isActualFall = initialAccused?.role === 'fall_mouse';
      verdictMouseRevealed = createCuteMouseFigurine({
        bodyColor: colorHex,
        isBandit: isActualThief,
        sleeping: false,
        scale: 1.38,
      });
      if (isActualFall) {
        attachFallMouseHat(verdictMouseRevealed.headGroup);
      }
      verdictMouseRevealed.group.position.y = 0.28;
      verdictMouseRevealed.group.visible = false;
      verdictPedestal.add(verdictMouseRevealed.group);

      if (isActualThief) {
        verdictCheeseTrophy = createSwissCheeseWedge(0.95);
        verdictCheeseTrophy.position.set(0, 2.25, 0.18);
        verdictCheeseTrophy.visible = false;
        verdictPedestal.add(verdictCheeseTrophy);
      }

      scene.add(verdictPedestal);
      camera.position.set(0, 2.55, 4.7);
      camera.lookAt(0, 1.05, 0);
    }

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onComplete();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 320, 240);

    const clock = new THREE.Clock();
    let t = 0;
    let finished = false;
    let crumbsBurst = false;
    let confettiFired = false;
    let lastUiTick = -1;

    const currentLookAt = new THREE.Vector3(
      0,
      mode === 'verdict_spotlight' ? 1.05 : 0.4,
      0
    );
    const targetCam = new THREE.Vector3();
    const targetLook = new THREE.Vector3();
    const dawnBgTarget = new THREE.Color(0x362015);
    const currentBg = (scene.background as THREE.Color).clone();

    const animate = () => {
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

      if (mode === 'nightfall') {
        const p = THREE.MathUtils.clamp(t / durationSec, 0, 1);
        lantern.flameLight.intensity = THREE.MathUtils.lerp(2.4, 1.3, p);
        heroSpot.intensity = THREE.MathUtils.lerp(2.6, 1.45, p);

        const litHour = Math.floor(p * 6) + 1;
        for (const peg of clockPegs.pegs) {
          peg.glowMat.emissiveIntensity = peg.hour <= litHour ? 1.85 : 0.1;
          peg.glowMat.color.setHex(peg.hour <= litHour ? 0xffdf59 : 0x302642);
        }

        for (const m of nightMice) {
          const sleepBlend = THREE.MathUtils.smoothstep(p, 0.2, 0.85);
          m.bodyGroup.rotation.x = sleepBlend * 0.25;
          m.headGroup.rotation.x = sleepBlend * 0.34;
          m.awakeEyes.visible = sleepBlend < 0.55;
          m.sleepyEyes.visible = sleepBlend >= 0.55;
        }

        const yaw = THREE.MathUtils.lerp(-0.4, 0.45, p);
        targetCam.set(
          Math.sin(yaw) * 5.6,
          THREE.MathUtils.lerp(5.2, 3.6, p),
          Math.cos(yaw) * 5.6
        );
        targetLook.set(0, 0.3, 0);
      } else if (mode === 'grand_dawn_heist' && dawnBandit) {
        if (t < 1.25) {
          const p = THREE.MathUtils.smoothstep(t, 0, 1.15);
          dawnBandit.group.position.x = THREE.MathUtils.lerp(-3.1, -0.82, p);
          dawnBandit.group.position.z = THREE.MathUtils.lerp(-0.45, 0.1, p);
          dawnBandit.group.position.y =
            smoothBounce(t * 7) * 0.12 * (1 - p * 0.4);
          dawnBandit.headGroup.rotation.y = Math.sin(t * 9.5) * 0.58;
          cheese.position.set(0, 0.1 + Math.sin(t * 3.5) * 0.02, 0);
          sunbeam.material.opacity = THREE.MathUtils.lerp(0.0, 0.08, p);

          targetCam.set(
            THREE.MathUtils.lerp(-0.9, -0.15, p),
            THREE.MathUtils.lerp(2.4, 1.78, p),
            THREE.MathUtils.lerp(4.6, 3.3, p)
          );
          targetLook.set(-0.2, 0.55, 0);
        } else if (t < 2.4) {
          const p = THREE.MathUtils.clamp((t - 1.25) / 1.15, 0, 1);
          const hop = Math.sin(Math.min(1, p * 1.4) * Math.PI) * 0.45;
          dawnBandit.group.position.x = THREE.MathUtils.lerp(
            -0.82,
            0,
            Math.min(1, p * 1.65)
          );
          dawnBandit.group.position.z = THREE.MathUtils.lerp(
            0.1,
            0.05,
            Math.min(1, p * 1.65)
          );
          dawnBandit.group.position.y = hop;
          dawnBandit.group.rotation.y = THREE.MathUtils.lerp(
            Math.PI * 0.44,
            0.12,
            p
          );
          dawnBandit.headGroup.rotation.y = 0;
          dawnBandit.leftPaw.position.y = THREE.MathUtils.lerp(
            0.46,
            0.94,
            Math.min(1, p * 2)
          );
          dawnBandit.rightPaw.position.y = THREE.MathUtils.lerp(
            0.46,
            0.94,
            Math.min(1, p * 2)
          );

          const lift = THREE.MathUtils.smoothstep(p, 0.15, 0.72);
          cheese.position.set(
            dawnBandit.group.position.x,
            THREE.MathUtils.lerp(0.1, 1.44, lift) + hop,
            dawnBandit.group.position.z + 0.08
          );
          cheese.rotation.y += dt * 2.8;

          if (!crumbsBurst && p > 0.22) {
            crumbsBurst = true;
            stage.crumbsAndPawsGroup.visible = true;
            for (const c of burstCrumbs) {
              c.mesh.visible = true;
              c.mesh.position.set(0, 0.35, 0);
            }
          }

          targetCam.set(0.45, 1.92, 3.25);
          targetLook.set(0, 0.92, 0);
        } else {
          const p = THREE.MathUtils.clamp((t - 2.4) / (durationSec - 2.4), 0, 1);
          const runEase = Math.pow(p, 1.35);
          dawnBandit.group.position.x = THREE.MathUtils.lerp(0, 4.9, runEase);
          dawnBandit.group.position.z = THREE.MathUtils.lerp(0.05, 1.5, runEase);
          dawnBandit.group.position.y = smoothBounce(t * 12) * 0.2;
          dawnBandit.group.rotation.y = Math.PI * 0.42;
          cheese.position.set(
            dawnBandit.group.position.x,
            1.44 + dawnBandit.group.position.y,
            dawnBandit.group.position.z
          );

          sunbeam.material.opacity = THREE.MathUtils.lerp(0.08, 0.34, p);
          currentBg.lerp(dawnBgTarget, dampAlpha(2.4, dt));
          (scene.background as THREE.Color).copy(currentBg);
          if (scene.fog instanceof THREE.FogExp2) {
            scene.fog.color.copy(currentBg);
          }

          targetCam.set(
            THREE.MathUtils.lerp(0.45, 0.9, p),
            THREE.MathUtils.lerp(1.92, 3.1, p),
            THREE.MathUtils.lerp(3.25, 3.85, p)
          );
          targetLook.set(
            THREE.MathUtils.lerp(0, 0.4, p),
            0.22,
            THREE.MathUtils.lerp(0, 0.5, p)
          );
        }

        if (crumbsBurst) {
          for (const c of burstCrumbs) {
            if (!c.mesh.visible) continue;
            c.vel.y -= 5.2 * dt;
            c.mesh.position.addScaledVector(c.vel, dt);
            c.mesh.rotation.x += dt * 6;
            if (c.mesh.position.y < 0.04) {
              c.mesh.position.y = 0.04;
              c.vel.multiplyScalar(0.32);
              c.vel.y = Math.abs(c.vel.y) * 0.2;
            }
          }
        }
      } else if (
        mode === 'verdict_spotlight' &&
        verdictPedestal &&
        verdictMouseMystery &&
        verdictMouseRevealed
      ) {
        const revealed = t >= 2.1;
        if (!revealed) {
          const p = t / 2.1;
          verdictPedestal.rotation.y = t * (2.2 + p * 4.5);
          sunbeam.material.color.setHex(
            Math.floor(t * 3) % 2 === 0 ? 0xfacc15 : 0xf43f5e
          );
          sunbeam.material.opacity = 0.28 + Math.sin(t * 10) * 0.06;
          targetCam.set(
            Math.sin(t * 0.9) * 1.4,
            THREE.MathUtils.lerp(2.7, 2.0, p),
            THREE.MathUtils.lerp(4.7, 3.55, p)
          );
          targetLook.set(0, 1.05, 0);
        } else {
          verdictMouseMystery.group.visible = false;
          verdictMouseRevealed.group.visible = true;
          if (verdictCheeseTrophy) {
            verdictCheeseTrophy.visible = true;
            verdictCheeseTrophy.rotation.y = t * 2.2;
          }
          const rt = t - 2.1;
          const jump =
            Math.max(0, Math.sin(Math.min(1, rt * 2.6) * Math.PI)) * 0.45;
          verdictMouseRevealed.group.position.y = 0.28 + jump;
          verdictMouseRevealed.leftPaw.position.y = 0.85;
          verdictMouseRevealed.rightPaw.position.y = 0.85;
          verdictPedestal.rotation.y = THREE.MathUtils.lerp(
            verdictPedestal.rotation.y,
            Math.round(verdictPedestal.rotation.y / (Math.PI * 2)) * Math.PI * 2,
            dampAlpha(6.0, dt)
          );
          sunbeam.material.color.setHex(
            initialAccused?.role === 'cheese_thief' ? 0xf43f5e : 0x34d399
          );
          sunbeam.material.opacity = 0.34;
          heroSpot.intensity = 3.2;

          if (!confettiFired) {
            confettiFired = true;
            try {
              void confetti({
                particleCount: 110,
                spread: 85,
                origin: { y: 0.55 },
                colors: ['#F59E0B', '#FDE047', '#10B981', '#F43F5E'],
              });
            } catch {
              // Ignore in headless env
            }
          }

          targetCam.set(Math.sin(rt * 0.8) * 0.75, 1.95, 3.35);
          targetLook.set(0, 1.15, 0);
        }
      }

      camera.position.lerp(targetCam, camAlpha);
      currentLookAt.lerp(targetLook, camAlpha);
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);

      if (t - lastUiTick > 0.06) {
        lastUiTick = t;
        setProgressPct(Math.min(100, (t / durationSec) * 100));
        if (mode === 'verdict_spotlight') {
          setStageStep(t < 0.7 ? 3 : t < 1.4 ? 2 : t < 2.1 ? 1 : 0);
        } else if (mode === 'grand_dawn_heist') {
          setStageStep(t < 1.25 ? 0 : t < 2.4 ? 1 : 2);
        } else {
          setStageStep(t < 1.1 ? 0 : 1);
        }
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

      {/* Top Bar: Cutscene Mode Badge + Large Touch-Friendly Skip Button */}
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

      {/* Center Countdown Number during Verdict Spotlight 3-2-1 */}
      {mode === 'verdict_spotlight' && stageStep > 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-16 flex justify-center z-20">
          <div className="font-mono text-7xl sm:text-8xl font-black text-amber-400 drop-shadow-[0_0_32px_rgba(250,204,21,0.85)]">
            {stageStep}
          </div>
        </div>
      )}

      {/* Bottom Cinematic Caption & Progress Bar */}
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
