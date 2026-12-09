import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import {
  createBoardgameRenderer,
  createClockHourPegs,
  createCuteMouseFigurine,
  createGoldenDustMotes,
  createSwissCheeseWedge,
  createTabletopOilLantern,
  createTabletopStage,
  createVolumetricBeamCone,
  dampAlpha,
  getDieQuaternionForValue,
  smoothBounce,
} from './cheeseThiefModels';
import {
  ArenaLiveSnapshot,
  BANDIT_RIM_STOP_X,
  BANDIT_RIM_STOP_Z,
  ProjectedHourLabel,
  ProjectedSeatLabel,
  buildArenaSeats,
  createInteractiveHaloRing,
  projectArenaOverlayLabels,
  rebuildVoteArcs,
  sampleRimSafeEscapeCurve,
} from './cheeseThiefArenaHelpers';
import { CheeseThiefIpad3DHud } from './CheeseThiefIpad3DHud';

export interface CheeseThiefIpad3DArenaProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  hourSecondsLeft: number;
  debateSecondsLeft: number;
  isLoading: boolean;
  isPaused?: boolean;
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onGrabCheese: () => void;
  onPlayAgain: () => void;
  onOpenScoreModal: () => void;
  onForceAdvancePhase?: () => void;
  onWebGLError?: () => void;
}

export const CheeseThiefIpad3DArena: React.FC<CheeseThiefIpad3DArenaProps> = ({
  room,
  players,
  debateSecondsLeft,
  isLoading,
  isPaused = false,
  onStartGame,
  onOpenShareModal,
  onGrabCheese,
  onPlayAgain,
  onOpenScoreModal,
  onForceAdvancePhase,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bundleRef = useRef<ReturnType<typeof createBoardgameRenderer> | null>(
    null
  );
  const [seatLabels, setSeatLabels] = useState<ProjectedSeatLabel[]>([]);
  const [hourLabels, setHourLabels] = useState<ProjectedHourLabel[]>([]);

  const currentHour = room.nightHour || 1;
  const stolenHour = room.stolenHour || 0;
  const roundNumber = room.ctRoundNumber || 1;
  const scoresMap = room.ctScores || {};
  const roundScoresMap = room.ctRoundScores || {};

  const cheesePlateState: 'safe' | 'stealing_now' | 'stolen_gone' =
    useMemo(() => {
      if (stolenHour <= 0 || currentHour < stolenHour) return 'safe';
      if (currentHour === stolenHour) return 'stealing_now';
      return 'stolen_gone';
    }, [currentHour, stolenHour]);

  const voteCounts = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const p of players) {
      if (p.voteTargetId) {
        tally[p.voteTargetId] = (tally[p.voteTargetId] || 0) + 1;
      }
    }
    return tally;
  }, [players]);

  const playerJoinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?game=cheese-thief&room=${room.roomCode}`
      : '';
  const qrImageUrl = playerJoinUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
        playerJoinUrl
      )}`
    : '';

  const callbacksRef = useRef({ onGrabCheese, onWebGLError });
  callbacksRef.current = { onGrabCheese, onWebGLError };

  // Stable sorted key so polling order changes never tear down and rebuild WebGL
  const rosterKey = useMemo(
    () =>
      [...players]
        .map((p) => p.id)
        .sort()
        .join('|'),
    [players]
  );

  const liveRef = useRef<ArenaLiveSnapshot>({
    status: room.status,
    currentHour,
    stolenHour,
    cheeseStolen: Boolean(room.cheeseStolen),
    accusedPlayerId: room.accusedPlayerId || '',
    players,
    scoresMap,
    roundScoresMap,
    voteCounts,
    followerIds: room.followerIds || [],
    room,
    pendingSilentHeist: false,
    resetSilentHeist: false,
    prevCheeseStolen: Boolean(room.cheeseStolen),
    orbitDragYaw: 0,
  });

  useEffect(() => {
    const lv = liveRef.current;
    const nowStolen = Boolean(room.cheeseStolen);
    if (
      nowStolen &&
      !lv.prevCheeseStolen &&
      room.status === 'night_phases' &&
      currentHour === stolenHour
    ) {
      lv.pendingSilentHeist = true;
    }
    if (room.status === 'lobby' || room.status === 'role_deal') {
      lv.pendingSilentHeist = false;
      lv.resetSilentHeist = true;
    }
    lv.prevCheeseStolen = nowStolen;
    lv.status = room.status;
    lv.currentHour = currentHour;
    lv.stolenHour = stolenHour;
    lv.cheeseStolen = nowStolen;
    lv.accusedPlayerId = room.accusedPlayerId || '';
    lv.players = players;
    lv.scoresMap = scoresMap;
    lv.roundScoresMap = roundScoresMap;
    lv.voteCounts = voteCounts;
    lv.followerIds = room.followerIds || [];
    lv.room = room;
  }, [
    room,
    players,
    currentHour,
    stolenHour,
    scoresMap,
    roundScoresMap,
    voteCounts,
  ]);

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  useEffect(() => {
    bundleRef.current?.setPaused(Boolean(isPaused));
  }, [isPaused]);

  const handleGrabCheeseWithArenaSync = () => {
    const lv = liveRef.current;
    if (
      lv.status === 'night_phases' &&
      lv.currentHour === lv.stolenHour &&
      !lv.cheeseStolen
    ) {
      lv.pendingSilentHeist = true;
    }
    callbacksRef.current.onGrabCheese();
  };

  const dragXRef = useRef<number | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x1a121b,
        nightMood: false,
      });
    } catch {
      callbacksRef.current.onWebGLError?.();
      return;
    }

    bundleRef.current = bundle;
    if (isPausedRef.current) {
      bundle.setPaused(true);
    }

    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 800, 320);
    const height = Math.max(container.clientHeight || 560, 240);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 5.7, 6.8);
    camera.lookAt(0, 0.25, 0.25);

    const stage = createTabletopStage();
    scene.add(stage.group);

    const clockPegs = createClockHourPegs(1.66);
    scene.add(clockPegs.group);

    const lantern = createTabletopOilLantern(1.18);
    lantern.group.position.set(-3.75, 0.0, -2.15);
    scene.add(lantern.group);

    const motes = createGoldenDustMotes(72, 4.9, 3.2);
    scene.add(motes.points);

    const sunbeam = createVolumetricBeamCone({
      topRadius: 0.9,
      bottomRadius: 3.1,
      height: 6.8,
      colorHex: 0xffe08a,
      opacity: 0.0,
    });
    sunbeam.mesh.position.set(0.5, 3.1, -0.4);
    sunbeam.mesh.rotation.z = 0.26;
    sunbeam.mesh.rotation.x = -0.14;
    scene.add(sunbeam.mesh);

    const cheese = createSwissCheeseWedge(1.12);
    cheese.position.set(0, 0.1, 0);
    cheese.traverse((ch) => {
      ch.userData = { interactiveType: 'ipad_cheese' };
    });
    const cheeseHit = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 1.0, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    cheeseHit.position.y = 0.4;
    cheeseHit.userData = { interactiveType: 'ipad_cheese' };
    cheese.add(cheeseHit);
    scene.add(cheese);

    const cheeseHalo = createInteractiveHaloRing(0.95, 1.22, 0xfbbf24);
    cheeseHalo.mesh.position.set(0, 0.068, 0);
    scene.add(cheeseHalo.mesh);

    const plateSpot = new THREE.PointLight(0xffcb66, 1.8, 12, 1.6);
    plateSpot.position.set(0, 3.1, 0.15);
    scene.add(plateSpot);

    const moonLight = new THREE.DirectionalLight(0x88a8ff, 0.2);
    moonLight.position.set(-4.5, 6.2, -4.0);
    scene.add(moonLight);

    const stealthBandit = createCuteMouseFigurine({
      bodyColor: '#4B485A',
      isBandit: true,
      sleeping: false,
      scale: 1.0,
    });
    stealthBandit.group.visible = false;
    scene.add(stealthBandit.group);

    const seatEntities = buildArenaSeats(scene, liveRef.current.players);

    const voteArcsGroup = new THREE.Group();
    scene.add(voteArcsGroup);
    let lastVoteSig = '';

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downPt: { x: number; y: number } | null = null;

    const handleCanvasPointerDown = (ev: PointerEvent) => {
      downPt = { x: ev.clientX, y: ev.clientY };
    };

    const handleCanvasPointerUp = (ev: PointerEvent) => {
      const start = downPt;
      downPt = null;
      if (start && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) >= 8) {
        return;
      }

      const lv = liveRef.current;
      if (
        lv.status !== 'night_phases' ||
        lv.currentHour !== lv.stolenHour ||
        lv.cheeseStolen
      ) {
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(cheese, true);
      if (hits.length > 0) {
        lv.pendingSilentHeist = true;
        callbacksRef.current.onGrabCheese();
      }
    };

    renderer.domElement.addEventListener('pointerdown', handleCanvasPointerDown);
    renderer.domElement.addEventListener('pointerup', handleCanvasPointerUp);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLError?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 320, 240);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let silentHeistStartElapsed = -1;
    const bgColor = new THREE.Color(0x1a121b);
    const targetBg = new THREE.Color(0x1a121b);
    const projVec = new THREE.Vector3();
    const scratchCupPos = new THREE.Vector3();
    const scratchCamPos = new THREE.Vector3();
    const scratchDieQuat = new THREE.Quaternion();
    const escapePose = { x: 0, z: 0, headingY: 0 };
    let lastLabelSync = -1;
    let lastSeatSig = '';
    let lastHourSig = '';

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const lv = liveRef.current;

      if (lv.resetSilentHeist) {
        silentHeistStartElapsed = -1;
        lv.resetSilentHeist = false;
      }
      if (lv.pendingSilentHeist) {
        // Avoid double-restarting if already playing an optimistic local heist
        if (silentHeistStartElapsed < 0 || elapsed - silentHeistStartElapsed > 2.0) {
          silentHeistStartElapsed = elapsed;
        }
        lv.pendingSilentHeist = false;
      }

      const isNight =
        lv.status === 'night_phases' || lv.status === 'follower_phase';
      const isMorning = lv.status === 'voting';
      const isGameOver = lv.status === 'game_over';

      // 1. Dynamic Atmosphere Mood Colors & Lighting
      if (isNight) {
        targetBg.setHex(0x0c0d1f);
      } else if (isMorning) {
        targetBg.setHex(0x2b1d14);
      } else if (isGameOver) {
        targetBg.setHex(0x1b1024);
      } else {
        targetBg.setHex(0x211510);
      }
      bgColor.lerp(targetBg, dampAlpha(3.0, dt));
      (scene.background as THREE.Color).copy(bgColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgColor);
      }

      const flicker =
        Math.sin(elapsed * 7.5) * 0.1 + Math.cos(elapsed * 13.2) * 0.05;
      lantern.flameLight.intensity = (isNight ? 2.1 : 1.3) + flicker;
      lantern.glassMat.emissiveIntensity =
        (isNight ? 1.8 : 1.15) + flicker * 0.5;

      moonLight.intensity = THREE.MathUtils.lerp(
        moonLight.intensity,
        isNight ? 1.05 : 0.18,
        dampAlpha(3.0, dt)
      );
      sunbeam.material.opacity = THREE.MathUtils.lerp(
        sunbeam.material.opacity,
        isMorning ? 0.25 : 0.0,
        dampAlpha(2.4, dt)
      );
      sunbeam.mesh.rotation.y = elapsed * 0.12;
      motes.update(elapsed, isNight);

      // 2. Clock Hour Pegs Glow
      for (const peg of clockPegs.pegs) {
        const isActive =
          lv.status === 'night_phases' && peg.hour === lv.currentHour;
        const isPast = lv.status === 'night_phases' && peg.hour < lv.currentHour;
        peg.glowMat.emissiveIntensity = THREE.MathUtils.lerp(
          peg.glowMat.emissiveIntensity,
          isActive ? 2.1 + Math.sin(elapsed * 5) * 0.5 : isPast ? 0.04 : 0.2,
          dampAlpha(7.2, dt)
        );
        peg.glowMat.color.setHex(
          isActive ? 0xffdf59 : isPast ? 0x262133 : 0x523c4e
        );
      }

      // 3. Center Cheese & Plate-Safe Silent Live Stealth Heist Choreography (stays outside r = 1.24)
      const heistElapsed =
        silentHeistStartElapsed >= 0 ? elapsed - silentHeistStartElapsed : -1;
      const isPlayingLiveSilentHeist = heistElapsed >= 0 && heistElapsed < 2.05;

      if (isPlayingLiveSilentHeist) {
        stealthBandit.group.visible = true;
        cheeseHalo.material.opacity = THREE.MathUtils.lerp(
          cheeseHalo.material.opacity,
          0,
          dampAlpha(10, dt)
        );
        const p = heistElapsed / 2.05;
        if (p < 0.35) {
          const tIn = THREE.MathUtils.smoothstep(p / 0.35, 0, 1);
          stealthBandit.group.position.set(
            THREE.MathUtils.lerp(-3.55, BANDIT_RIM_STOP_X, tIn),
            smoothBounce(heistElapsed * 11) * 0.14,
            THREE.MathUtils.lerp(0.18, BANDIT_RIM_STOP_Z, tIn)
          );
          stealthBandit.group.rotation.y = Math.atan2(
            -BANDIT_RIM_STOP_X,
            -BANDIT_RIM_STOP_Z
          );
          stealthBandit.bodyGroup.rotation.x = 0.08;
          stealthBandit.leftPaw.position.y = 0.46;
          stealthBandit.rightPaw.position.y = 0.46;
          cheese.visible = true;
          cheese.position.set(0, 0.1, 0);
          stage.crumbsAndPawsGroup.visible = false;
        } else if (p < 0.56) {
          const tGrab = (p - 0.35) / 0.21;
          const hop = Math.sin(tGrab * Math.PI) * 0.28;
          stealthBandit.group.position.set(
            BANDIT_RIM_STOP_X,
            hop,
            BANDIT_RIM_STOP_Z
          );
          stealthBandit.group.rotation.y = Math.atan2(
            -BANDIT_RIM_STOP_X,
            -BANDIT_RIM_STOP_Z
          );
          stealthBandit.bodyGroup.rotation.x = Math.sin(tGrab * Math.PI) * 0.42;
          stealthBandit.leftPaw.position.y = THREE.MathUtils.lerp(0.46, 0.9, tGrab);
          stealthBandit.rightPaw.position.y = THREE.MathUtils.lerp(0.46, 0.9, tGrab);
          const arcLift = THREE.MathUtils.smoothstep(tGrab, 0.1, 0.92);
          cheese.visible = true;
          cheese.position.set(
            THREE.MathUtils.lerp(0, BANDIT_RIM_STOP_X, arcLift),
            THREE.MathUtils.lerp(0.1, 1.34 + hop, arcLift) +
              Math.sin(arcLift * Math.PI) * 0.38,
            THREE.MathUtils.lerp(0, BANDIT_RIM_STOP_Z, arcLift)
          );
          stage.crumbsAndPawsGroup.visible = tGrab > 0.3;
        } else {
          const tOut = (p - 0.56) / 0.44;
          sampleRimSafeEscapeCurve(tOut * tOut, escapePose, 4.35, 1.45);
          const by = smoothBounce(heistElapsed * 13) * 0.2;
          stealthBandit.group.position.set(escapePose.x, by, escapePose.z);
          stealthBandit.group.rotation.y = escapePose.headingY;
          stealthBandit.bodyGroup.rotation.x = 0.12;
          stealthBandit.leftPaw.position.y = 0.88;
          stealthBandit.rightPaw.position.y = 0.88;
          cheese.visible = true;
          cheese.position.set(escapePose.x, 1.34 + by, escapePose.z);
          stage.crumbsAndPawsGroup.visible = true;
        }
        plateSpot.intensity = 2.2;
      } else {
        stealthBandit.group.visible = false;
        stealthBandit.bodyGroup.rotation.x = 0;
        stealthBandit.leftPaw.position.y = 0.46;
        stealthBandit.rightPaw.position.y = 0.46;
        const showCheese =
          lv.status === 'lobby' ||
          lv.status === 'role_deal' ||
          lv.status === 'dice_roll' ||
          (lv.status === 'night_phases' &&
            (lv.stolenHour <= 0 ||
              lv.currentHour < lv.stolenHour ||
              (lv.currentHour === lv.stolenHour && !lv.cheeseStolen)));

        cheese.visible = showCheese;
        stage.crumbsAndPawsGroup.visible = !showCheese;

        if (showCheese) {
          const isHeistReady =
            lv.status === 'night_phases' &&
            lv.currentHour === lv.stolenHour &&
            !lv.cheeseStolen;
          cheese.position.set(
            0,
            (isHeistReady ? 0.16 : 0.1) +
              Math.sin(elapsed * (isHeistReady ? 4.2 : 1.8)) *
                (isHeistReady ? 0.06 : 0.025),
            0
          );
          cheese.rotation.y = elapsed * (isHeistReady ? 0.8 : 0.22);
          plateSpot.intensity = isHeistReady
            ? 2.4 + Math.sin(elapsed * 5) * 0.5
            : isNight
            ? 1.7
            : 1.4;
          cheeseHalo.mesh.scale.setScalar(
            isHeistReady ? 1 + Math.sin(elapsed * 4.5) * 0.05 : 1
          );
          cheeseHalo.material.opacity = THREE.MathUtils.lerp(
            cheeseHalo.material.opacity,
            isHeistReady ? 0.65 + Math.sin(elapsed * 4.5) * 0.2 : 0,
            dampAlpha(8, dt)
          );
        } else {
          cheeseHalo.material.opacity = THREE.MathUtils.lerp(
            cheeseHalo.material.opacity,
            0,
            dampAlpha(10, dt)
          );
          plateSpot.intensity = isMorning ? 2.1 : 1.1;
        }
      }

      // 4. Player Mouse Figurines, Sliding Wooden Dice Cups & Game Over Die Reveal
      const playerMap = new Map(lv.players.map((pl) => [pl.id, pl]));
      const showCups =
        lv.status === 'dice_roll' ||
        lv.status === 'night_phases' ||
        lv.status === 'follower_phase' ||
        lv.status === 'voting' ||
        lv.status === 'game_over';

      const poseAlpha = dampAlpha(5.5, dt);
      const cupAlpha = dampAlpha(7.5, dt);
      const dieAlpha = dampAlpha(12.0, dt);

      for (const entity of seatEntities) {
        const pl = playerMap.get(entity.playerId);
        const hasRolled = (pl?.diceHour || 0) > 0;
        const isAccused =
          isGameOver && lv.accusedPlayerId === entity.playerId;

        entity.mouse.awakeEyes.visible = !isNight;
        entity.mouse.sleepyEyes.visible = isNight;

        if (isNight) {
          entity.mouse.bodyGroup.rotation.x = THREE.MathUtils.lerp(
            entity.mouse.bodyGroup.rotation.x,
            0.22,
            poseAlpha
          );
          entity.mouse.headGroup.rotation.x = THREE.MathUtils.lerp(
            entity.mouse.headGroup.rotation.x,
            0.3,
            poseAlpha
          );
          entity.mouse.group.position.y = THREE.MathUtils.lerp(
            entity.mouse.group.position.y,
            0,
            poseAlpha
          );
          const breath =
            1 + Math.sin(elapsed * 1.8 + entity.phaseOffset) * 0.03;
          entity.mouse.bodyGroup.scale.set(1, breath, 1);
        } else {
          entity.mouse.bodyGroup.rotation.x = THREE.MathUtils.lerp(
            entity.mouse.bodyGroup.rotation.x,
            0,
            poseAlpha
          );
          entity.mouse.headGroup.rotation.x = THREE.MathUtils.lerp(
            entity.mouse.headGroup.rotation.x,
            0,
            poseAlpha
          );
          entity.mouse.bodyGroup.scale.set(1, 1, 1);
          entity.mouse.group.position.y = isAccused
            ? smoothBounce(elapsed * 2.6) * 0.22
            : smoothBounce(elapsed * 1.1 + entity.phaseOffset * 0.5) * 0.04;
          entity.mouse.headGroup.rotation.y =
            Math.sin(elapsed * 1.5 + entity.phaseOffset) * 0.22;
        }

        entity.cup.visible = showCups;
        if (showCups) {
          const targetCupPos = hasRolled
            ? entity.cupInnerPos
            : entity.cupOuterPos;

          if (isGameOver && hasRolled) {
            scratchCupPos.set(targetCupPos.x, 0.86, targetCupPos.z);
            entity.cup.position.lerp(scratchCupPos, cupAlpha);
            entity.cup.rotation.x = THREE.MathUtils.lerp(
              entity.cup.rotation.x,
              -0.65,
              cupAlpha
            );
            entity.die.visible = true;
            entity.die.position.set(targetCupPos.x, 0.18, targetCupPos.z);
            scratchDieQuat.copy(
              getDieQuaternionForValue(pl?.diceHour || 1, entity.angle)
            );
            entity.die.quaternion.slerp(scratchDieQuat, dieAlpha);
          } else {
            entity.cup.position.lerp(targetCupPos, cupAlpha);
            entity.cup.rotation.x = THREE.MathUtils.lerp(
              entity.cup.rotation.x,
              0,
              cupAlpha
            );
            entity.die.visible = false;
          }
        } else {
          entity.die.visible = false;
        }
      }

      // 5. Rebuild 3D Vote Accusation Beams when votes change
      if (isMorning || isGameOver) {
        const voteSig =
          lv.accusedPlayerId +
          '|' +
          lv.players.map((p) => `${p.id}:${p.voteTargetId || ''}`).join(',');
        if (voteSig !== lastVoteSig) {
          lastVoteSig = voteSig;
          rebuildVoteArcs(
            voteArcsGroup,
            seatEntities,
            lv.players,
            lv.accusedPlayerId
          );
        }
        voteArcsGroup.visible = true;
      } else {
        voteArcsGroup.visible = false;
      }

      // 6. Smooth Cinematic Orbit Camera
      const camYaw = lv.orbitDragYaw + Math.sin(elapsed * 0.18) * 0.14;
      const camRadius = isNight ? 6.45 : 6.95;
      const camHeight = isNight ? 5.25 : 5.65;
      scratchCamPos.set(
        Math.sin(camYaw) * camRadius,
        camHeight,
        Math.cos(camYaw) * camRadius
      );
      camera.position.lerp(scratchCamPos, dampAlpha(3.2, dt));
      camera.lookAt(0, 0.1, 0.35);

      renderer.render(scene, camera);

      // 7. Throttled + Diffed DOM projection for seat cards & 1..6 AM clock tags
      if (lastLabelSync < 0 || elapsed - lastLabelSync > 0.085) {
        lastLabelSync = elapsed;
        const projected = projectArenaOverlayLabels({
          seatEntities,
          playerMap,
          pegs: clockPegs.pegs,
          camera,
          projVec,
          lv,
          isGameOver,
        });
        if (projected.seatSig !== lastSeatSig) {
          lastSeatSig = projected.seatSig;
          setSeatLabels(projected.seats);
        }
        if (projected.hourSig !== lastHourSig) {
          lastHourSig = projected.hourSig;
          setHourLabels(projected.hours);
        }
      }

      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      renderer.domElement.removeEventListener(
        'pointerdown',
        handleCanvasPointerDown
      );
      renderer.domElement.removeEventListener(
        'pointerup',
        handleCanvasPointerUp
      );
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      bundleRef.current = null;
      dispose();
    };
  }, [rosterKey]);

  return (
    <div
      className="relative flex-1 w-full h-full overflow-hidden bg-[#1a121b] select-none"
      onPointerDown={(e) => {
        dragXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (dragXRef.current === null) return;
        const dx = e.clientX - dragXRef.current;
        dragXRef.current = e.clientX;
        liveRef.current.orbitDragYaw = THREE.MathUtils.clamp(
          liveRef.current.orbitDragYaw + dx * 0.0045,
          -1.2,
          1.2
        );
      }}
      onPointerUp={() => {
        dragXRef.current = null;
      }}
      onPointerCancel={() => {
        dragXRef.current = null;
      }}
    >
      <div ref={mountRef} className="w-full h-full" />

      <CheeseThiefIpad3DHud
        room={room}
        players={players}
        roundNumber={roundNumber}
        currentHour={currentHour}
        debateSecondsLeft={debateSecondsLeft}
        cheesePlateState={cheesePlateState}
        qrImageUrl={qrImageUrl}
        isLoading={isLoading}
        hourLabels={hourLabels}
        seatLabels={seatLabels}
        onStartGame={onStartGame}
        onOpenShareModal={onOpenShareModal}
        onGrabCheese={handleGrabCheeseWithArenaSync}
        onPlayAgain={onPlayAgain}
        onOpenScoreModal={onOpenScoreModal}
        onForceAdvancePhase={onForceAdvancePhase}
      />
    </div>
  );
};
