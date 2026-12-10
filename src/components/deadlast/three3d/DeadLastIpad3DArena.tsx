import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Crosshair, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  getDeadLastColorMeta,
} from '../../../data/deadLastData';
import { getEliminationReasonLabelTh } from '../../../utils/deadLastEngine';
import {
  createBoardgameRenderer,
  dampAlpha,
} from '../../../utils/three3d/rendererCore';
import {
  GoldBullion3DHandle,
  HeistVaultTableStageHandle,
  LaserBeam3DHandle,
  PlayerSeat3DHandle,
  ShowdownCard3DHandle,
  create3DGoldBullionBar,
  create3DLaserBeamAssembly,
  create3DPlayerSeatPlinth,
  create3DShowdownClashCard,
  createHeistVaultTableStage,
} from './deadLast3DModels';
import {
  computeDeadLast3DSeatPositions,
  useDeadLastOrbitGestures,
} from './useDeadLastOrbitGestures';

export interface DeadLastIpad3DArenaProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  remainingSeconds: number | null;
  isPaused?: boolean;
  topRightOffset?: boolean;
  onWebGLError?: () => void;
}

function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const DeadLastIpad3DArena: React.FC<DeadLastIpad3DArenaProps> = ({
  room,
  players,
  remainingSeconds,
  isPaused = false,
  topRightOffset = true,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(
    null
  );
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(
    null
  );

  const callbacksRef = useRef({ onWebGLError });
  callbacksRef.current = { onWebGLError };

  const liveDataRef = useRef({
    room,
    players,
    remainingSeconds,
    inspectedPlayerId,
  });
  liveDataRef.current = {
    room,
    players,
    remainingSeconds,
    inspectedPlayerId,
  };

  const phaseElapsedRef = useRef<number>(0);
  const focalWorldTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0));
  const hasFocalTargetRef = useRef<boolean>(false);

  useEffect(() => {
    bundleRef.current?.setPaused(isPaused);
  }, [isPaused]);

  const phaseRevealSignature = `${room.status}_${room.dlRoundNumber || 1}_${
    room.dlVoteTurnNumber || 1
  }`;

  useEffect(() => {
    phaseElapsedRef.current = 0;
  }, [phaseRevealSignature]);

  const sceneContextRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    tableStage: HeistVaultTableStageHandle;
    goldBarsGroup: THREE.Group;
    showdownCardsGroup: THREE.Group;
    seatsGroup: THREE.Group;
    lasersGroup: THREE.Group;
    focusSpot: THREE.PointLight;
    activeGoldBars: GoldBullion3DHandle[];
    activeShowdownCards: ShowdownCard3DHandle[];
    activeSeats: PlayerSeat3DHandle[];
    activeLasers: LaserBeam3DHandle[];
    raycaster: THREE.Raycaster;
    pointerNdc: THREE.Vector2;
  } | null>(null);

  const performTapRaycast = useCallback((clientX: number, clientY: number) => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    const rect = ctx.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    ctx.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ctx.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ctx.raycaster.setFromCamera(ctx.pointerNdc, ctx.camera);

    const hits = ctx.raycaster.intersectObjects(ctx.seatsGroup.children, true);
    for (const hit of hits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        if (
          curr.userData &&
          curr.userData.interactiveType === 'dl_seat_plinth' &&
          curr.userData.playerId
        ) {
          const tappedId = String(curr.userData.playerId);
          setInspectedPlayerId((prev) => (prev === tappedId ? null : tappedId));
          return;
        }
        curr = curr.parent;
      }
    }
  }, []);

  const {
    orbitRef,
    applyResponsiveFraming,
    handleZoomBy,
    handleResetCamera,
    bindGestures,
  } = useDeadLastOrbitGestures(performTapRaycast);

  // 1. Initialize Three.js WebGL Scene, Vault Table Stage & Animation Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x08070d,
        nightMood: true,
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }

    bundleRef.current = bundle;
    const {
      renderer,
      scene,
      scheduleNextFrame,
      attachResizeObserver,
      dispose,
    } = bundle;

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.density = 0.015;
    }

    const width = Math.max(container.clientWidth || 840, 280);
    const height = Math.max(container.clientHeight || 520, 200);
    const initialFraming = applyResponsiveFraming(
      width / height,
      Math.max(liveDataRef.current.players.length, 4),
      liveDataRef.current.room.status,
      true
    );

    const camera = new THREE.PerspectiveCamera(
      initialFraming.fov,
      width / height,
      0.1,
      75
    );
    const initHoriz =
      Math.cos(initialFraming.defaultPitch) * initialFraming.defaultDistance;
    const initY = Math.max(
      0.7,
      Math.sin(initialFraming.defaultPitch) * initialFraming.defaultDistance
    );
    camera.position.set(0, initY, initHoriz);
    camera.lookAt(0, 0.14, 0);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const tableStage = createHeistVaultTableStage(maxAnisotropy);
    scene.add(tableStage.group);

    const focusSpot = new THREE.PointLight(0xfbbf24, 0, 7.2, 1.6);
    focusSpot.position.set(0, 2.2, 0);
    scene.add(focusSpot);

    const goldBarsGroup = new THREE.Group();
    scene.add(goldBarsGroup);

    const showdownCardsGroup = new THREE.Group();
    scene.add(showdownCardsGroup);

    const seatsGroup = new THREE.Group();
    scene.add(seatsGroup);

    const lasersGroup = new THREE.Group();
    scene.add(lasersGroup);

    sceneContextRef.current = {
      scene,
      camera,
      renderer,
      tableStage,
      goldBarsGroup,
      showdownCardsGroup,
      seatsGroup,
      lasersGroup,
      focusSpot,
      activeGoldBars: [],
      activeShowdownCards: [],
      activeSeats: [],
      activeLasers: [],
      raycaster: new THREE.Raycaster(),
      pointerNdc: new THREE.Vector2(),
    };

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 280, 200, () => {
      const framing = applyResponsiveFraming(
        camera.aspect,
        Math.max(liveDataRef.current.players.length, 4),
        liveDataRef.current.room.status,
        false
      );
      if (Math.abs(camera.fov - framing.fov) > 0.05) {
        camera.fov = framing.fov;
        camera.updateProjectionMatrix();
      }
    });

    const currentLookAt = new THREE.Vector3(0, 0.14, 0);
    const targetLookAt = new THREE.Vector3(0, 0.14, 0);
    const focusSpotTargetPos = new THREE.Vector3(0, 2.2, 0);

    const clock = new THREE.Clock();
    let totalElapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      totalElapsed += dt;
      phaseElapsedRef.current += dt;

      const pElapsed = phaseElapsedRef.current;
      const orb = orbitRef.current;
      const ctx = sceneContextRef.current;
      const lv = liveDataRef.current;
      const status = lv.room.status;

      if (ctx) {
        // 1. Rotate central brass vault gear ring & modulate phase lighting
        ctx.tableStage.vaultGearRing.rotation.y = totalElapsed * 0.22;

        if (status === 'dl_ambush_revenge') {
          ctx.tableStage.phaseHaloMat.color.setHex(0xc084fc);
          ctx.tableStage.phaseHaloMat.emissive.setHex(0xa855f7);
          ctx.tableStage.ambienceAccentLight.color.setHex(0xa855f7);
          ctx.tableStage.ambienceAccentLight.intensity =
            1.9 + Math.sin(totalElapsed * 5.0) * 0.35;
        } else if (status === 'dl_vote_reveal') {
          ctx.tableStage.phaseHaloMat.color.setHex(0xf43f5e);
          ctx.tableStage.phaseHaloMat.emissive.setHex(0xe11d48);
          ctx.tableStage.ambienceAccentLight.color.setHex(0xf43f5e);
          ctx.tableStage.ambienceAccentLight.intensity = 1.65;
        } else if (status === 'dl_showdown') {
          ctx.tableStage.phaseHaloMat.color.setHex(0xfde047);
          ctx.tableStage.phaseHaloMat.emissive.setHex(0xf59e0b);
          ctx.tableStage.ambienceAccentLight.color.setHex(0xfbbf24);
          ctx.tableStage.ambienceAccentLight.intensity = 1.85;
        } else {
          ctx.tableStage.phaseHaloMat.color.setHex(0xf59e0b);
          ctx.tableStage.phaseHaloMat.emissive.setHex(0xd97706);
          ctx.tableStage.ambienceAccentLight.color.setHex(0xf59e0b);
          ctx.tableStage.ambienceAccentLight.intensity = 1.35;
        }

        const motionAlpha = dampAlpha(10.0, dt);

        // 2. Animate Central Gold Bullion Bars (staggered flip on reveal + gentle hover)
        ctx.activeGoldBars.forEach((bar, idx) => {
          const targetFlip =
            bar.isRevealed && pElapsed >= bar.revealDelay ? 0 : Math.PI;
          bar.ingotPivot.rotation.z = THREE.MathUtils.lerp(
            bar.ingotPivot.rotation.z,
            targetFlip,
            motionAlpha
          );
          bar.root.position.y =
            bar.basePosition.y +
            Math.sin(totalElapsed * 2.2 + idx * 0.9) * 0.012;
        });

        // 3. Animate Final 2 Showdown Clash Cards
        ctx.activeShowdownCards.forEach((sc, idx) => {
          const targetFlip =
            pElapsed >= sc.revealDelay ? sc.targetFlipZ : Math.PI;
          sc.cardPivot.rotation.z = THREE.MathUtils.lerp(
            sc.cardPivot.rotation.z,
            targetFlip,
            motionAlpha
          );
          sc.root.position.y =
            0.34 + Math.sin(totalElapsed * 2.5 + idx * 1.4) * 0.02;
        });

        // 4. Beat 1 & Beat 3: Staggered 3D Vote Card Flips, Target Crosshairs & Seat Recoil
        ctx.activeSeats.forEach((seat) => {
          const isInspected =
            Boolean(lv.inspectedPlayerId) &&
            seat.playerId === lv.inspectedPlayerId;

          // Slide vote card forward when locked or revealed
          seat.cardPivot.position.z = THREE.MathUtils.lerp(
            seat.cardPivot.position.z,
            seat.cardTargetZ,
            motionAlpha
          );

          // Beat 1: Clockwise staggered 3D card flip
          const desiredFlipZ =
            pElapsed >= seat.cardFlipDelay ? seat.cardTargetFlipZ : Math.PI;
          seat.cardPivot.rotation.z = THREE.MathUtils.lerp(
            seat.cardPivot.rotation.z,
            desiredFlipZ,
            motionAlpha
          );

          // Beat 3: Target crosshair activation & subtle impact recoil
          const impactActive =
            (seat.isTopTarget || seat.isAmbushSurvivor) &&
            pElapsed >= seat.impactBeatDelay;

          seat.crosshairGroup.visible = impactActive || isInspected;
          if (seat.crosshairGroup.visible) {
            seat.crosshairGroup.rotation.y = totalElapsed * 2.4;
            const pulseScale = 1 + Math.sin(totalElapsed * 6.5) * 0.1;
            seat.crosshairGroup.scale.setScalar(pulseScale);
          }

          // Subtle damped impact shake right after lasers hit at impactBeatDelay
          let recoilOffset = 0;
          if (
            seat.isTopTarget &&
            pElapsed >= seat.impactBeatDelay &&
            pElapsed <= seat.impactBeatDelay + 0.55
          ) {
            const t = pElapsed - seat.impactBeatDelay;
            recoilOffset = Math.sin(t * 28) * Math.exp(-t * 6) * 0.14;
          } else if (seat.isEliminatedThisTurn && pElapsed > seat.impactBeatDelay) {
            recoilOffset = 0.12;
          }

          const targetX = seat.basePos.x + seat.recoilDir.x * recoilOffset;
          const targetZ = seat.basePos.z + seat.recoilDir.y * recoilOffset;
          const targetY = isInspected || seat.isGrandChampion ? 0.12 : 0;

          seat.root.position.x = THREE.MathUtils.lerp(
            seat.root.position.x,
            targetX,
            motionAlpha
          );
          seat.root.position.z = THREE.MathUtils.lerp(
            seat.root.position.z,
            targetZ,
            motionAlpha
          );
          seat.root.position.y = THREE.MathUtils.lerp(
            seat.root.position.y,
            targetY,
            motionAlpha
          );
        });

        // 5. Beat 2: Sequential Clockwise 3D Laser Targeting Beams
        ctx.activeLasers.forEach((beam) => {
          if (pElapsed < beam.delay) {
            beam.beamExtendGroup.visible = false;
            beam.impactRing.visible = false;
          } else {
            beam.beamExtendGroup.visible = true;
            const progress = THREE.MathUtils.clamp(
              (pElapsed - beam.delay) / 0.28,
              0.01,
              1.0
            );
            beam.beamExtendGroup.scale.z = progress;

            if (progress >= 0.92) {
              beam.impactRing.visible = true;
              const ringPhase = ((pElapsed - beam.delay - 0.25) * 1.8) % 1;
              const ringScale = 0.8 + ringPhase * 1.35;
              beam.impactRing.scale.setScalar(ringScale);
              beam.impactRingMat.opacity = Math.max(0, (1 - ringPhase) * 0.8);
            } else {
              beam.impactRing.visible = false;
            }
          }
        });

        // 6. Camera Focal LookAt Choreography (yields if user manually orbits, unless inspecting a seat)
        const inspectedSeat = lv.inspectedPlayerId
          ? ctx.activeSeats.find((s) => s.playerId === lv.inspectedPlayerId)
          : undefined;

        const lookAlpha = dampAlpha(5.5, dt);
        if (inspectedSeat) {
          targetLookAt.set(
            inspectedSeat.basePos.x * 0.55,
            0.22,
            inspectedSeat.basePos.z * 0.55
          );
          focusSpotTargetPos.set(
            inspectedSeat.basePos.x,
            2.2,
            inspectedSeat.basePos.z
          );
          ctx.focusSpot.position.lerp(focusSpotTargetPos, lookAlpha);
          ctx.focusSpot.intensity = THREE.MathUtils.lerp(
            ctx.focusSpot.intensity,
            2.4,
            lookAlpha
          );
        } else if (
          !orb.userInteracted &&
          hasFocalTargetRef.current &&
          pElapsed >= 0.65
        ) {
          const ft = focalWorldTargetRef.current;
          targetLookAt.set(ft.x * 0.38, 0.18, ft.z * 0.38);
          focusSpotTargetPos.set(ft.x, 2.2, ft.z);
          ctx.focusSpot.position.lerp(focusSpotTargetPos, lookAlpha);
          ctx.focusSpot.intensity = THREE.MathUtils.lerp(
            ctx.focusSpot.intensity,
            2.0,
            lookAlpha
          );
        } else {
          targetLookAt.set(0, 0.14, 0);
          ctx.focusSpot.intensity = THREE.MathUtils.lerp(
            ctx.focusSpot.intensity,
            0,
            lookAlpha
          );
        }
        currentLookAt.lerp(targetLookAt, lookAlpha);
      }

      const camAlpha = dampAlpha(7.2, dt);
      orb.currentYaw = THREE.MathUtils.lerp(
        orb.currentYaw,
        orb.targetYaw,
        camAlpha
      );
      orb.currentPitch = THREE.MathUtils.lerp(
        orb.currentPitch,
        orb.targetPitch,
        camAlpha
      );
      orb.currentDistance = THREE.MathUtils.lerp(
        orb.currentDistance,
        orb.targetDistance,
        camAlpha
      );

      const idleSway =
        orb.userInteracted ? 0 : Math.sin(totalElapsed * 0.18) * 0.08;
      const effectiveYaw = orb.currentYaw + idleSway;
      const horizRadius = Math.cos(orb.currentPitch) * orb.currentDistance;
      const verticalY = Math.max(
        0.68,
        Math.sin(orb.currentPitch) * orb.currentDistance
      );

      camera.position.set(
        currentLookAt.x + Math.sin(effectiveYaw) * horizRadius,
        currentLookAt.y + verticalY,
        currentLookAt.z + Math.cos(effectiveYaw) * horizRadius
      );
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      bundleRef.current = null;
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      if (sceneContextRef.current) {
        sceneContextRef.current.activeGoldBars.forEach((b) => b.disposeBar());
        sceneContextRef.current.activeShowdownCards.forEach((c) =>
          c.disposeCard()
        );
        sceneContextRef.current.activeSeats.forEach((s) => s.disposeSeat());
        sceneContextRef.current.activeLasers.forEach((l) => l.disposeBeam());
        sceneContextRef.current = null;
      }
      dispose();
    };
  }, [orbitRef, applyResponsiveFraming]);

  // 2. Update Central Vault Readout Plaque (Countdown Timer & Phase Status)
  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    const maxAnisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
    const potCount = room.dlCenterPot?.length ?? 0;
    const aliveCount = (room.dlAliveIds || []).length;
    const lockedCount = players.filter(
      (p) => (room.dlAliveIds || []).includes(p.id) && Boolean(p.dlVoteTargetId)
    ).length;

    let headline = `💰 ทองกองกลาง ${potCount} แท่ง`;
    let subline = `ล็อกไพ่แล้ว ${lockedCount}/${aliveCount} คน`;
    let accentHex = '#f59e0b';

    if (room.status === 'dl_collusion') {
      if (remainingSeconds !== null) {
        headline = `⏱️ ${formatTimer(remainingSeconds)} · ${potCount} แท่ง`;
        accentHex = remainingSeconds <= 15 ? '#f43f5e' : '#f59e0b';
      }
    } else if (room.status === 'dl_vote_reveal') {
      headline = `🎯 เปิดไพ่เล็งเป้า!`;
      subline =
        room.dlLastVoteResult?.topVoteCount &&
        room.dlLastVoteResult.topVoteCount > 0
          ? `เป้าหมายสูงสุด ${room.dlLastVoteResult.topVoteCount} โหวต`
          : 'ตรวจสอบผลการโหวต';
      accentHex = '#f43f5e';
    } else if (room.status === 'dl_ambush_revenge') {
      headline = '⚡ AMBUSH COUNTER!';
      subline = 'ผู้ซุ่มโจมตีกำลังเลือกเป้าเชือด';
      accentHex = '#c084fc';
    } else if (room.status === 'dl_showdown') {
      headline = '⚔️ FINAL SHOWDOWN';
      subline = `ชิงทองกองกลาง ${potCount} แท่ง`;
      accentHex = '#fde047';
    } else if (room.status === 'dl_round_end') {
      headline = `🏆 สรุปรอบที่ ${room.dlRoundNumber || 1}`;
      subline =
        room.dlRoundSummary?.outcomeType === 'no_survivors'
          ? 'ไม่มีผู้รอดชีวิต · ทองทบรอบหน้า'
          : 'แจกจ่ายทองคำเรียบร้อย';
      accentHex = '#34d399';
    } else if (room.status === 'dl_game_over') {
      headline = '👑 GRAND CHAMPION';
      subline = room.dlWinnerName || 'จบเกมปล้นทองคำ';
      accentHex = '#fde047';
    }

    ctx.tableStage.updateVaultPlaque(
      headline,
      subline,
      accentHex,
      maxAnisotropy
    );
  }, [
    room.status,
    room.dlRoundNumber,
    room.dlCenterPot?.length,
    room.dlAliveIds,
    room.dlLastVoteResult?.topVoteCount,
    room.dlRoundSummary?.outcomeType,
    room.dlWinnerName,
    remainingSeconds,
    players,
  ]);

  // 3. Synchronize Central 3D Gold Bullion Bars & Final 2 Showdown Clash Cards
  const centerVaultRenderKey = useMemo(() => {
    const potStr = (room.dlCenterPot || []).join(',');
    const showdownPayouts = room.dlShowdownResult
      ? Object.values(room.dlShowdownResult.payouts)
          .flat()
          .join(',')
      : '';
    const roundPayouts = room.dlRoundSummary
      ? Object.values(room.dlRoundSummary.payouts)
          .flat()
          .join(',')
      : '';
    const showdownStatus = players
      .map((p) => `${p.id}:${p.dlShowdownChoice || ''}`)
      .join('|');
    return `${room.status}__${room.dlRoundNumber || 1}__${potStr}__${showdownPayouts}__${roundPayouts}__${showdownStatus}`;
  }, [
    room.status,
    room.dlRoundNumber,
    room.dlCenterPot,
    room.dlShowdownResult,
    room.dlRoundSummary,
    players,
  ]);

  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    ctx.activeGoldBars.forEach((b) => {
      ctx.goldBarsGroup.remove(b.root);
      b.disposeBar();
    });
    ctx.activeGoldBars = [];

    ctx.activeShowdownCards.forEach((c) => {
      ctx.showdownCardsGroup.remove(c.root);
      c.disposeCard();
    });
    ctx.activeShowdownCards = [];

    const maxAnisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
    const isRoundEndOrOver =
      room.status === 'dl_round_end' || room.status === 'dl_game_over';

    // Determine gold bars to display in the central vault tray
    let displayBars: number[] = room.dlCenterPot || [];
    if (isRoundEndOrOver && displayBars.length === 0) {
      const fromShowdown = room.dlShowdownResult
        ? Object.values(room.dlShowdownResult.payouts).flat()
        : [];
      const fromSummary = room.dlRoundSummary
        ? Object.values(room.dlRoundSummary.payouts).flat()
        : [];
      displayBars =
        fromShowdown.length > 0
          ? fromShowdown
          : fromSummary.length > 0
          ? fromSummary
          : [4, 4, 4, 4];
    }

    const cappedBars = displayBars.slice(0, 8);
    cappedBars.forEach((val, idx) => {
      const barHandle = create3DGoldBullionBar({
        value: val,
        index: idx,
        totalBars: cappedBars.length,
        isRevealed: isRoundEndOrOver,
        maxAnisotropy,
      });
      ctx.goldBarsGroup.add(barHandle.root);
      ctx.activeGoldBars.push(barHandle);
    });

    // Build Final 2 Showdown 3D Clash Cards during dl_showdown or dl_round_end (when showdown occurred)
    if (room.status === 'dl_showdown') {
      const aliveIds = room.dlAliveIds || [];
      const finalists = players
        .filter((p) => aliveIds.includes(p.id))
        .slice(0, 2);
      finalists.forEach((p, idx) => {
        const cardHandle = create3DShowdownClashCard({
          player: p,
          choice: p.dlShowdownChoice || null,
          isRevealed: false,
          isSubmitted: Boolean(p.dlShowdownChoice),
          side: idx === 0 ? 'left' : 'right',
          payoutPts: 0,
          maxAnisotropy,
        });
        ctx.showdownCardsGroup.add(cardHandle.root);
        ctx.activeShowdownCards.push(cardHandle);
      });
    } else if (room.status === 'dl_round_end' && room.dlShowdownResult) {
      const sd = room.dlShowdownResult;
      const pA = players.find((p) => p.id === sd.finalistAId);
      const pB = players.find((p) => p.id === sd.finalistBId);
      if (pA && pB) {
        const gainA = (sd.payouts[pA.id] || []).reduce((s, v) => s + v, 0);
        const gainB = (sd.payouts[pB.id] || []).reduce((s, v) => s + v, 0);
        const cardA = create3DShowdownClashCard({
          player: pA,
          choice: sd.choiceA,
          isRevealed: true,
          isSubmitted: true,
          side: 'left',
          payoutPts: gainA,
          maxAnisotropy,
        });
        const cardB = create3DShowdownClashCard({
          player: pB,
          choice: sd.choiceB,
          isRevealed: true,
          isSubmitted: true,
          side: 'right',
          payoutPts: gainB,
          maxAnisotropy,
        });
        ctx.showdownCardsGroup.add(cardA.root, cardB.root);
        ctx.activeShowdownCards.push(cardA, cardB);
      }
    }
  }, [
    centerVaultRenderKey,
    room.status,
    room.dlCenterPot,
    room.dlAliveIds,
    room.dlShowdownResult,
    room.dlRoundSummary,
    players,
  ]);

  // 4. Synchronize Circular 4–12 Player Seat Plinths & Volumetric 3D Laser Beams
  const seatsRenderKey = useMemo(() => {
    const pKey = players
      .map(
        (p) =>
          `${p.id}:${p.name}:${p.dlColorId || ''}:${
            p.dlVoteTargetId ? 1 : 0
          }:${room.dlScores?.[p.id] ?? 0}`
      )
      .join('|');
    const aliveKey = (room.dlAliveIds || []).join(',');
    const voteKey = room.dlLastVoteResult
      ? `${room.dlLastVoteResult.turnNumber}_${ JSON.stringify(
          room.dlLastVoteResult.votes
        )}_${JSON.stringify(room.dlLastVoteResult.eliminated)}`
      : '';
    const ambushKey = (room.dlPendingAmbushers || [])
      .map((a) => a.ambusherId)
      .join(',');
    return `${room.status}__${room.dlRoundNumber || 1}__${
      room.dlVoteTurnNumber || 1
    }__${pKey}__${aliveKey}__${voteKey}__${ambushKey}__${
      room.dlWinnerId || ''
    }`;
  }, [
    players,
    room.status,
    room.dlRoundNumber,
    room.dlVoteTurnNumber,
    room.dlAliveIds,
    room.dlScores,
    room.dlLastVoteResult,
    room.dlPendingAmbushers,
    room.dlWinnerId,
  ]);

  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    ctx.activeSeats.forEach((s) => {
      ctx.seatsGroup.remove(s.root);
      s.disposeSeat();
    });
    ctx.activeSeats = [];

    ctx.activeLasers.forEach((l) => {
      ctx.lasersGroup.remove(l.root);
      l.disposeBeam();
    });
    ctx.activeLasers = [];

    const playerCount = Math.max(players.length, 1);
    const framing = applyResponsiveFraming(
      ctx.camera.aspect,
      Math.max(playerCount, 4),
      room.status,
      false
    );
    if (Math.abs(ctx.camera.fov - framing.fov) > 0.05) {
      ctx.camera.fov = framing.fov;
      ctx.camera.updateProjectionMatrix();
    }

    const seatCoords = computeDeadLast3DSeatPositions(
      playerCount,
      framing.seatRingRadius
    );
    const aliveSet = new Set(room.dlAliveIds || []);
    const scores = room.dlScores || {};
    const targetScore = room.dlTargetScore || 25;
    const lastVote = room.dlLastVoteResult;
    const isRevealingVotes =
      room.status === 'dl_vote_reveal' || room.status === 'dl_ambush_revenge';
    const elimMap = new Map(
      (lastVote?.eliminated || []).map((e) => [e.playerId, e.reason])
    );
    const ambusherSet = new Set(
      (room.dlPendingAmbushers || []).map((a) => a.ambusherId)
    );
    const topTargetSet = new Set(lastVote?.targetIds || []);

    // Calculate total laser count so we know exact Beat 3 impact delay
    const rawVoteEntries =
      isRevealingVotes && lastVote?.votes
        ? Object.entries(lastVote.votes).filter(
            ([, target]) => Boolean(target) && target !== 'AMBUSH'
          )
        : [];
    const lastBeamDelay =
      rawVoteEntries.length > 0
        ? 0.36 + Math.min((rawVoteEntries.length - 1) * 0.065, 0.48)
        : 0.15;
    const impactBeatDelay = isRevealingVotes
      ? Number((lastBeamDelay + 0.28).toFixed(2))
      : 0;

    const maxAnisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
    const seatHandleById = new Map<string, PlayerSeat3DHandle>();

    players.forEach((player, idx) => {
      const coord = seatCoords[idx] || {
        index: idx,
        angleRad: 0,
        x: 0,
        z: framing.seatRingRadius,
        facingYaw: Math.PI,
      };

      const rawVote = isRevealingVotes ? lastVote?.votes?.[player.id] : null;
      const votedAmbush = rawVote === 'AMBUSH';
      const votedTargetPlayer =
        rawVote && rawVote !== 'AMBUSH'
          ? players.find((p) => p.id === rawVote) || null
          : null;

      const elimReason = elimMap.get(player.id);
      const eliminationLabelTh = elimReason
        ? getEliminationReasonLabelTh(elimReason)
        : null;

      const roundPayoutBars =
        room.dlRoundSummary?.payouts?.[player.id] ||
        room.dlShowdownResult?.payouts?.[player.id] ||
        [];
      const roundGainPts =
        room.status === 'dl_round_end'
          ? roundPayoutBars.reduce((s, v) => s + v, 0)
          : 0;

      const isGrandChampion =
        room.status === 'dl_game_over' &&
        (room.dlWinnerId === player.id ||
          (!room.dlWinnerId && idx === 0));

      const seatHandle = create3DPlayerSeatPlinth(player, {
        seatIndex: idx,
        x: coord.x,
        z: coord.z,
        facingYaw: coord.facingYaw,
        seatScale: framing.seatScale,
        score: scores[player.id] ?? 0,
        targetScore,
        isAlive: aliveSet.has(player.id),
        hasLockedVote: Boolean(player.dlVoteTargetId),
        isRevealingVotes,
        votedTargetPlayer,
        votedAmbush,
        incomingVoteCount: lastVote?.tally?.[player.id] ?? 0,
        isTopTarget: isRevealingVotes && topTargetSet.has(player.id),
        isAmbushSurvivor:
          isRevealingVotes &&
          (ambusherSet.has(player.id) ||
            (votedAmbush && topTargetSet.has(player.id))),
        eliminationLabelTh: isRevealingVotes ? eliminationLabelTh : null,
        roundGainPts,
        isGrandChampion,
        cardFlipDelay: isRevealingVotes ? Math.min(idx * 0.045, 0.36) : 0,
        impactBeatDelay,
        maxAnisotropy,
      });

      ctx.seatsGroup.add(seatHandle.root);
      ctx.activeSeats.push(seatHandle);
      seatHandleById.set(player.id, seatHandle);
    });

    // Build Beat 2 clockwise 3D laser targeting beams during vote reveal & ambush revenge
    if (isRevealingVotes && lastVote?.votes) {
      const sortedVoters = Object.entries(lastVote.votes).sort(
        ([idA], [idB]) => {
          const idxA = seatHandleById.get(idA)?.seatIndex ?? 99;
          const idxB = seatHandleById.get(idB)?.seatIndex ?? 99;
          return idxA - idxB;
        }
      );

      let beamOrder = 0;
      for (const [voterId, targetId] of sortedVoters) {
        if (!targetId || targetId === 'AMBUSH') continue;
        const fromSeat = seatHandleById.get(voterId);
        const toSeat = seatHandleById.get(targetId);
        if (!fromSeat || !toSeat) continue;

        const voterPlayer = players.find((p) => p.id === voterId);
        const voterCol = getDeadLastColorMeta(voterPlayer?.dlColorId);
        const isTargetHit = topTargetSet.has(targetId);

        const beamHandle = create3DLaserBeamAssembly({
          id: `laser3d_${voterId}_${targetId}`,
          fromPos: fromSeat.cardOriginWorld,
          toPos: toSeat.plinthTargetWorld,
          colorHex: voterCol.hex,
          isTargetHit,
          delay: 0.36 + Math.min(beamOrder * 0.065, 0.48),
        });

        ctx.lasersGroup.add(beamHandle.root);
        ctx.activeLasers.push(beamHandle);
        beamOrder += 1;
      }
    }

    // Update phase focal target for subtle automatic camera pan
    let focalSeat: PlayerSeat3DHandle | undefined;
    if (room.status === 'dl_ambush_revenge') {
      focalSeat = ctx.activeSeats.find((s) => s.isAmbushSurvivor);
    } else if (room.status === 'dl_vote_reveal') {
      focalSeat = ctx.activeSeats.find((s) => s.isTopTarget);
    } else if (room.status === 'dl_game_over') {
      focalSeat = ctx.activeSeats.find((s) => s.isGrandChampion);
    } else if (room.status === 'dl_round_end') {
      const winnerId = Object.keys(room.dlRoundSummary?.payouts || {}).find(
        (pid) => (room.dlRoundSummary?.payouts?.[pid]?.length ?? 0) > 0
      );
      if (winnerId) {
        focalSeat = seatHandleById.get(winnerId);
      }
    }

    if (focalSeat) {
      focalWorldTargetRef.current.copy(focalSeat.basePos);
      hasFocalTargetRef.current = true;
    } else {
      focalWorldTargetRef.current.set(0, 0, 0);
      hasFocalTargetRef.current = false;
    }
  }, [
    seatsRenderKey,
    players,
    room.status,
    room.dlAliveIds,
    room.dlScores,
    room.dlTargetScore,
    room.dlLastVoteResult,
    room.dlPendingAmbushers,
    room.dlRoundSummary,
    room.dlShowdownResult,
    room.dlWinnerId,
    applyResponsiveFraming,
  ]);

  const inspectedPlayer = inspectedPlayerId
    ? players.find((p) => p.id === inspectedPlayerId) || null
    : null;
  const inspectedColor = inspectedPlayer
    ? getDeadLastColorMeta(inspectedPlayer.dlColorId)
    : null;
  const inspectedScore = inspectedPlayer
    ? room.dlScores?.[inspectedPlayer.id] ?? 0
    : 0;
  const inspectedAlive = inspectedPlayer
    ? (room.dlAliveIds || []).includes(inspectedPlayer.id)
    : false;
  const inspectedVotedRaw =
    inspectedPlayer &&
    (room.status === 'dl_vote_reveal' || room.status === 'dl_ambush_revenge')
      ? room.dlLastVoteResult?.votes?.[inspectedPlayer.id]
      : null;
  const inspectedTargetPlayer =
    inspectedVotedRaw && inspectedVotedRaw !== 'AMBUSH'
      ? players.find((p) => p.id === inspectedVotedRaw)
      : null;

  return (
    <div
      className="relative h-full w-full flex-1 overflow-hidden bg-[#08070d] select-none touch-none cursor-grab active:cursor-grabbing"
      {...bindGestures}
    >
      <div ref={mountRef} className="h-full w-full" />

      {/* Camera Orbit / Zoom / Reset Toolbar (Solid surface, zero backdrop-blur over WebGL) */}
      <div
        className={`absolute right-2.5 z-10 flex flex-col items-end gap-1.5 ${
          topRightOffset ? 'top-14' : 'top-2.5'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleZoomBy(-1.1)}
            aria-label="ซูมเข้าโต๊ะ 3D"
            title="ซูมเข้าโต๊ะ 3D"
            className="flex h-10 w-10 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-400/45 bg-[#0d0a14]/94 text-amber-200 shadow-lg hover:bg-zinc-900"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomBy(1.1)}
            aria-label="ซูมออกโต๊ะ 3D"
            title="ซูมออกโต๊ะ 3D"
            className="flex h-10 w-10 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-400/45 bg-[#0d0a14]/94 text-amber-200 shadow-lg hover:bg-zinc-900"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setInspectedPlayerId(null);
              handleResetCamera();
            }}
            aria-label="รีเซ็ตมุมกล้องโต๊ะ 3D"
            title="รีเซ็ตมุมกล้อง"
            className="flex h-10 sm:h-9 cursor-pointer items-center gap-1 rounded-xl border border-amber-400/60 bg-[#0d0a14]/94 px-2.5 text-xs font-black text-amber-300 shadow-lg hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">รีเซ็ตกล้อง</span>
          </button>
        </div>

        <div className="pointer-events-none hidden sm:block rounded-lg border border-amber-500/35 bg-[#0d0a14]/92 px-2.5 py-0.5 text-[10px] font-bold text-amber-200/90 shadow">
          🧊 ลากหมุน 360° · ถ่างนิ้วซูม · แตะแท่นผู้เล่นเพื่อส่องดู
        </div>
      </div>

      {/* Tap-to-Inspect 3D Seat Floating Card (Bottom-Center, zero collision with corners) */}
      {inspectedPlayer && inspectedColor && (
        <div
          className="absolute bottom-12 left-1/2 z-20 w-[min(24rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-2xl border border-amber-400/60 bg-[#0d0a14]/96 p-3 shadow-2xl"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base font-black shadow ${inspectedColor.bgClass} ${inspectedColor.badgeTextClass}`}
              >
                {inspectedColor.symbol}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-black text-white">
                    {inspectedPlayer.name}
                  </span>
                  <span className="text-[11px] font-bold text-amber-300 whitespace-nowrap">
                    · {inspectedColor.nameTh}
                  </span>
                </div>
                <div className="text-xs font-bold text-zinc-300 tabular-nums">
                  ทองสะสม {inspectedScore} / {room.dlTargetScore || 25}★ ·{' '}
                  {inspectedAlive ? 'รอดชีวิตในรอบนี้' : 'ตกรอบนี้แล้ว'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setInspectedPlayerId(null)}
              aria-label="ปิดหน้าต่างส่องผู้เล่น"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {(inspectedVotedRaw || inspectedPlayer.dlShowdownChoice) && (
            <div className="mt-2 flex items-center justify-between rounded-xl border border-amber-500/30 bg-zinc-900/90 px-3 py-1.5 text-xs">
              {inspectedVotedRaw === 'AMBUSH' ? (
                <span className="font-black text-purple-300">
                  ⚡ เปิดการ์ด AMBUSH ซุ่มโจมตี!
                </span>
              ) : inspectedTargetPlayer ? (
                <span className="inline-flex items-center gap-1.5 font-black text-rose-300">
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>เล็งเป้าโหวต: {inspectedTargetPlayer.name}</span>
                </span>
              ) : inspectedPlayer.dlShowdownChoice &&
                room.status === 'dl_round_end' ? (
                <span className="font-black text-amber-200">
                  ไพ่ดวล:{' '}
                  {
                    DEAD_LAST_SHOWDOWN_CARDS[inspectedPlayer.dlShowdownChoice]
                      .emoji
                  }{' '}
                  {
                    DEAD_LAST_SHOWDOWN_CARDS[inspectedPlayer.dlShowdownChoice]
                      .nameTh
                  }
                </span>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
