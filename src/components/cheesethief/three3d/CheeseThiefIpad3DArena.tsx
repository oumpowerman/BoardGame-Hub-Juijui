import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Clock,
  FastForward,
  Hand,
  Play,
  QrCode,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { getCheeseThiefRoleDetails } from '../../inperson/phases/phaseUtils';
import {
  CheeseThiefFamilyInterrogationBox,
  CheeseThiefFamilyPenaltyCard,
  CheeseThiefNightDecoyRhythmBar,
  getPlayerFamilyFunTitle,
} from '../CheeseThiefFamilyAndCutscenes';
import {
  MouseFigurineHandle,
  createBoardgameRenderer,
  createClockHourPegs,
  createCuteMouseFigurine,
  createGoldenDustMotes,
  createSwissCheeseWedge,
  createTabletopOilLantern,
  createTabletopStage,
  createVolumetricBeamCone,
  createWoodenDie,
  createWoodenDiceCup,
  dampAlpha,
  getDieQuaternionForValue,
  getMouseColorForPlayer,
  smoothBounce,
} from './cheeseThiefModels';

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

interface ProjectedSeatLabel {
  id: string;
  name: string;
  score: number;
  roundPts: number;
  votesOnMe: number;
  statusText: string;
  roleBadge?: string;
  funTitle?: string;
  isAccused: boolean;
  xPct: number;
  yPct: number;
  visible: boolean;
}

interface ProjectedHourLabel {
  hour: number;
  xPct: number;
  yPct: number;
  active: boolean;
  visible: boolean;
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

  // Live reactive snapshot read inside the Three.js animation loop
  const liveRef = useRef({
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
    // Trigger live silent stealth heist on the 3D table right when cheese is grabbed during stolenHour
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

  // Allow gentle horizontal finger drag on iPad to rotate the camera around the 3D table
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

    // Warm Wooden Tabletop + Ceramic Plate + Paw Prints Trail
    const stage = createTabletopStage();
    scene.add(stage.group);

    // 1:00 to 6:00 AM glowing brass clock pegs around center plate
    const clockPegs = createClockHourPegs(1.66);
    scene.add(clockPegs.group);

    // Miniature handcrafted oil lantern sitting on upper-left rim of table
    const lantern = createTabletopOilLantern(1.18);
    lantern.group.position.set(-3.75, 0.0, -2.15);
    scene.add(lantern.group);

    // Floating golden dust motes / night fireflies
    const motes = createGoldenDustMotes(72, 4.9, 3.2);
    scene.add(motes.points);

    // Volumetric Morning Sunrise Sunbeam Cone (fades in smoothly at Dawn/Voting)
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

    // Center Golden Swiss Cheese Wedge
    const cheese = createSwissCheeseWedge(1.12);
    cheese.position.set(0, 0.1, 0);
    cheese.traverse((ch) => {
      ch.userData = { interactiveType: 'ipad_cheese' };
    });
    scene.add(cheese);

    // Center Plate Spotlight
    const plateSpot = new THREE.PointLight(0xffcb66, 1.8, 12, 1.6);
    plateSpot.position.set(0, 3.1, 0.15);
    scene.add(plateSpot);

    // Moonlight Rim Directional Light (rises during night_phases)
    const moonLight = new THREE.DirectionalLight(0x88a8ff, 0.2);
    moonLight.position.set(-4.5, 6.2, -4.0);
    scene.add(moonLight);

    // Anonymous Bandit Mouse for the Live Silent Stealth Heist on the table
    const stealthBandit = createCuteMouseFigurine({
      bodyColor: '#4B485A',
      isBandit: true,
      sleeping: false,
      scale: 1.0,
    });
    stealthBandit.group.visible = false;
    scene.add(stealthBandit.group);

    // Seated Player Mouse Figurines + Sliding Wooden Dice Cups + Hidden 3D Dice
    interface SeatEntity {
      playerId: string;
      angle: number;
      mouse: MouseFigurineHandle;
      cup: THREE.Group;
      die: THREE.Group;
      seatPos: THREE.Vector3;
      cupOuterPos: THREE.Vector3;
      cupInnerPos: THREE.Vector3;
      phaseOffset: number;
    }

    const seatEntities: SeatEntity[] = [];
    const initialPlayers = liveRef.current.players;
    const seatCount = Math.max(initialPlayers.length, 1);

    initialPlayers.forEach((p, idx) => {
      const angle = (idx / seatCount) * Math.PI * 2 - Math.PI / 2;
      const colorHex = getMouseColorForPlayer(p.id, idx);

      const seatPos = new THREE.Vector3(
        Math.cos(angle) * 3.55,
        0,
        Math.sin(angle) * 3.55
      );
      const cupOuterPos = new THREE.Vector3(
        Math.cos(angle) * 2.85,
        0,
        Math.sin(angle) * 2.85
      );
      const cupInnerPos = new THREE.Vector3(
        Math.cos(angle) * 2.15,
        0,
        Math.sin(angle) * 2.15
      );

      const mouse = createCuteMouseFigurine({
        bodyColor: colorHex,
        sleeping: false,
        scale: 0.88,
      });
      mouse.group.position.copy(seatPos);
      mouse.group.lookAt(0, 0, 0);
      scene.add(mouse.group);

      const cup = createWoodenDiceCup({
        accentHex: colorHex,
        scale: 0.62,
      });
      cup.position.copy(cupOuterPos);
      cup.visible = false;
      scene.add(cup);

      const die = createWoodenDie(0.36);
      die.position.set(cupInnerPos.x, 0.18, cupInnerPos.z);
      die.visible = false;
      scene.add(die);

      seatEntities.push({
        playerId: p.id,
        angle,
        mouse,
        cup,
        die,
        seatPos,
        cupOuterPos,
        cupInnerPos,
        phaseOffset: idx * 1.15,
      });
    });

    // Dynamic Group for 3D Vote Accusation Arcs during voting / game_over
    const voteArcsGroup = new THREE.Group();
    scene.add(voteArcsGroup);
    let lastVoteSig = '';

    const rebuildVoteArcs = (
      currentPlayers: FirestorePlayer[],
      accusedId: string
    ) => {
      while (voteArcsGroup.children.length > 0) {
        const ch = voteArcsGroup.children[0] as THREE.Mesh;
        voteArcsGroup.remove(ch);
        ch.geometry?.dispose();
        if (ch.material && !Array.isArray(ch.material)) {
          ch.material.dispose();
        }
      }

      const entityById = new Map(seatEntities.map((s) => [s.playerId, s]));
      for (const voter of currentPlayers) {
        if (!voter.voteTargetId) continue;
        const from = entityById.get(voter.id);
        const to = entityById.get(voter.voteTargetId);
        if (!from || !to) continue;

        const isHit = accusedId && accusedId === voter.voteTargetId;
        const start = new THREE.Vector3(from.seatPos.x, 0.85, from.seatPos.z);
        const end = new THREE.Vector3(to.seatPos.x, 0.95, to.seatPos.z);
        const mid = start
          .clone()
          .add(end)
          .multiplyScalar(0.5);
        mid.y = 1.95;

        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const tubeGeo = new THREE.TubeGeometry(
          curve,
          24,
          isHit ? 0.048 : 0.032,
          8,
          false
        );
        const tubeMat = new THREE.MeshBasicMaterial({
          color: isHit ? 0xf43f5e : 0xfacc15,
          transparent: true,
          opacity: isHit ? 0.9 : 0.72,
        });
        voteArcsGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
      }
    };

    // Raycaster so the Cheese Thief can tap directly on the 3D golden cheese on the iPad
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handleCanvasPointerUp = (ev: PointerEvent) => {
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
        callbacksRef.current.onGrabCheese();
      }
    };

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
        silentHeistStartElapsed = elapsed;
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

      // Cozy flickering oil lantern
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

      // 3. Center Cheese & Silent Live Stealth Heist Choreography
      const heistElapsed =
        silentHeistStartElapsed >= 0 ? elapsed - silentHeistStartElapsed : -1;
      const isPlayingLiveSilentHeist = heistElapsed >= 0 && heistElapsed < 1.9;

      if (isPlayingLiveSilentHeist) {
        stealthBandit.group.visible = true;
        const p = heistElapsed / 1.9;
        if (p < 0.42) {
          const tIn = p / 0.42;
          stealthBandit.group.position.set(
            THREE.MathUtils.lerp(-3.4, -0.2, tIn),
            smoothBounce(heistElapsed * 11) * 0.14,
            THREE.MathUtils.lerp(-0.4, 0.15, tIn)
          );
          stealthBandit.group.rotation.y = Math.PI * 0.45;
          stealthBandit.leftPaw.position.y = 0.46;
          stealthBandit.rightPaw.position.y = 0.46;
          cheese.visible = true;
          cheese.position.set(0, 0.1, 0);
          stage.crumbsAndPawsGroup.visible = false;
        } else {
          const tOut = (p - 0.42) / 0.58;
          const bx = THREE.MathUtils.lerp(-0.2, 4.1, tOut * tOut);
          const bz = THREE.MathUtils.lerp(0.15, 1.35, tOut);
          const by = smoothBounce(heistElapsed * 13) * 0.2;
          stealthBandit.group.position.set(bx, by, bz);
          stealthBandit.group.rotation.y = Math.PI * 0.38;
          stealthBandit.leftPaw.position.y = 0.88;
          stealthBandit.rightPaw.position.y = 0.88;
          cheese.visible = true;
          cheese.position.set(bx, 1.32 + by, bz);
          stage.crumbsAndPawsGroup.visible = true;
        }
        plateSpot.intensity = 2.2;
      } else {
        stealthBandit.group.visible = false;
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
        } else {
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
          rebuildVoteArcs(lv.players, lv.accusedPlayerId);
        }
        voteArcsGroup.visible = true;
      } else {
        voteArcsGroup.visible = false;
      }

      // 6. Smooth Cinematic Orbit Camera (frame-rate independent damping)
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

      // 7. Throttled + Diffed DOM projection for player seat cards & 1..6 AM clock tags
      if (lastLabelSync < 0 || elapsed - lastLabelSync > 0.085) {
        lastLabelSync = elapsed;

        const nextSeats: ProjectedSeatLabel[] = seatEntities.map((entity) => {
          const pl = playerMap.get(entity.playerId);
          projVec
            .set(entity.seatPos.x, 1.35, entity.seatPos.z)
            .project(camera);
          const xPct =
            Math.round(
              THREE.MathUtils.clamp((projVec.x * 0.5 + 0.5) * 100, 8, 92) * 10
            ) / 10;
          const yPct =
            Math.round(
              THREE.MathUtils.clamp((-projVec.y * 0.5 + 0.5) * 100, 12, 76) * 10
            ) / 10;

          const isFollower =
            Boolean(pl?.isFollower) || lv.followerIds.includes(entity.playerId);
          const roleInfo = pl
            ? getCheeseThiefRoleDetails(pl.role, isFollower)
            : null;
          const hasRolled = (pl?.diceHour || 0) > 0;
          const hasVoted = Boolean(pl?.voteTargetId);

          let statusText = 'ประจำที่นั่ง';
          if (lv.status === 'dice_roll') {
            statusText = hasRolled ? 'เลื่อนถ้วยแล้ว' : 'กำลังทอยเต๋า...';
          } else if (lv.status === 'voting') {
            statusText = hasVoted ? 'ชี้โหวตแล้ว' : 'กำลังสืบสวน...';
          } else if (lv.status === 'night_phases') {
            statusText = 'หลับตาฟังสัญญาณ';
          }

          return {
            id: entity.playerId,
            name: pl?.name || 'ผู้เล่น',
            score: lv.scoresMap[entity.playerId] || 0,
            roundPts: lv.roundScoresMap[entity.playerId] || 0,
            votesOnMe: lv.voteCounts[entity.playerId] || 0,
            statusText,
            roleBadge:
              isGameOver && roleInfo
                ? `${roleInfo.emoji} ${roleInfo.titleTh} (ตี ${pl?.diceHour || '?'})`
                : undefined,
            funTitle:
              isGameOver && pl
                ? getPlayerFamilyFunTitle(pl, lv.room)
                : undefined,
            isAccused: isGameOver && lv.accusedPlayerId === entity.playerId,
            xPct,
            yPct,
            visible: projVec.z < 1,
          };
        });

        const nextSeatSig = nextSeats
          .map(
            (s) =>
              `${s.id}:${s.xPct},${s.yPct}:${s.visible ? 1 : 0}:${s.score}:${
                s.roundPts
              }:${s.votesOnMe}:${s.statusText}:${s.roleBadge || ''}:${
                s.isAccused ? 1 : 0
              }`
          )
          .join('|');
        if (nextSeatSig !== lastSeatSig) {
          lastSeatSig = nextSeatSig;
          setSeatLabels(nextSeats);
        }

        const nextHours: ProjectedHourLabel[] = clockPegs.pegs.map((peg) => {
          projVec
            .set(peg.group.position.x, 0.22, peg.group.position.z)
            .project(camera);
          return {
            hour: peg.hour,
            xPct: Math.round((projVec.x * 0.5 + 0.5) * 1000) / 10,
            yPct: Math.round((-projVec.y * 0.5 + 0.5) * 1000) / 10,
            active: lv.status === 'night_phases' && lv.currentHour === peg.hour,
            visible: projVec.z < 1,
          };
        });

        const nextHourSig = nextHours
          .map(
            (h) =>
              `${h.hour}:${h.xPct},${h.yPct}:${h.active ? 1 : 0}:${
                h.visible ? 1 : 0
              }`
          )
          .join('|');
        if (nextHourSig !== lastHourSig) {
          lastHourSig = nextHourSig;
          setHourLabels(nextHours);
        }
      }

      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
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
      {/* Full-Viewport 3D Wooden Tabletop Canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Projected 1-6 AM Clock Peg Labels */}
      {hourLabels.map((h) =>
        h.visible ? (
          <div
            key={`ipad3d_hour_${h.hour}`}
            style={{ left: `${h.xPct}%`, top: `${h.yPct}%` }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10 rounded-lg px-1.5 py-0.5 font-mono text-[10px] font-black transition-transform ${
              h.active
                ? 'bg-amber-400 text-amber-950 scale-115 shadow-lg'
                : 'bg-stone-950/75 text-amber-200/90 border border-amber-400/35'
            }`}
          >
            ตี {h.hour}
          </div>
        ) : null
      )}

      {/* Projected Semantic DOM Seat Plates over each 3D Mouse Figurine */}
      {seatLabels.map((s) =>
        s.visible ? (
          <div
            key={`ipad3d_seat_${s.id}`}
            style={{ left: `${s.xPct}%`, top: `${s.yPct}%` }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-full z-10 max-w-[165px] rounded-xl border px-2.5 py-1.5 shadow-xl ${
              s.isAccused
                ? 'border-rose-400 bg-rose-950/92 text-rose-50 ring-2 ring-rose-400/60'
                : 'border-amber-400/45 bg-stone-950/88 text-white'
            }`}
          >
            {(room.status === 'voting' || room.status === 'game_over') &&
              s.votesOnMe > 0 && (
                <span className="absolute -top-2.5 -right-2 rounded-full border border-rose-200 bg-rose-600 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
                  {s.votesOnMe} โหวต
                </span>
              )}
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-black">{s.name}</span>
              <span className="font-mono text-[10px] font-black text-amber-300 shrink-0">
                ★{s.score}
                {room.status === 'game_over' && s.roundPts > 0
                  ? ` (+${s.roundPts})`
                  : ''}
              </span>
            </div>
            {s.roleBadge ? (
              <div className="mt-0.5 text-[10px] font-black text-amber-200 truncate">
                {s.roleBadge}
              </div>
            ) : (
              <div className="mt-0.5 text-[10px] font-semibold text-amber-100/80 truncate">
                {s.statusText}
              </div>
            )}
          </div>
        ) : null
      )}

      {/* Compact Non-Blocking Bottom Action Dock (keeps 3D Table Centerpiece Unobstructed) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
        <div className="pointer-events-auto w-full max-w-2xl">
          {room.status === 'lobby' && (
            <div className="rounded-2xl border-2 border-amber-400/60 bg-[#120d1d]/92 p-3.5 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {qrImageUrl && (
                  <div className="shrink-0 rounded-xl bg-white p-1.5 shadow">
                    <img
                      src={qrImageUrl}
                      alt="QR เข้าโต๊ะชีสหนูอยู่ไหน"
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 object-contain"
                    />
                  </div>
                )}
                <div className="text-left space-y-0.5">
                  <div className="text-xs font-black text-amber-300">
                    โต๊ะไม้ 3D iPad · #{room.roomCode} ({players.length}/8 คน)
                  </div>
                  <div className="text-sm font-black text-white">
                    สแกน QR ด้วยมือถือเพื่อนร่วมโต๊ะ แล้วกดเริ่มเกมได้เลย
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onStartGame}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>เริ่มรอบที่ {roundNumber}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenShareModal}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/15"
                >
                  <QrCode className="h-4 w-4" />
                  <span>ขยาย QR</span>
                </button>
              </div>
            </div>
          )}

          {(room.status === 'role_deal' || room.status === 'dice_roll') && (
            <div className="rounded-2xl border-2 border-amber-400/55 bg-[#120d1d]/92 px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3">
              <div className="text-left">
                <div className="text-[11px] font-black text-amber-300">
                  {room.status === 'role_deal'
                    ? 'STEP 2 · แอบดูการ์ดบทบาทในมือถือ'
                    : 'STEP 3 · เขย่าถ้วยเต๋าในมือถือแล้วเลื่อนเข้าหาจานชีส!'}
                </div>
                <div className="text-sm font-black text-white">
                  {room.status === 'role_deal'
                    ? `ยืนยันบทบาทแล้ว ${players.filter((p) => p.roleAcknowledged).length}/${players.length} คน`
                    : `เลื่อนถ้วยเต๋าเข้าโต๊ะแล้ว ${players.filter((p) => (p.diceHour || 0) > 0).length}/${players.length} คน`}
                </div>
              </div>
              {onForceAdvancePhase && (
                <button
                  type="button"
                  onClick={onForceAdvancePhase}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/20 px-3.5 py-2 text-xs font-black text-amber-200 hover:bg-amber-400/30"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  <span>บังคับข้ามคนที่ค้าง</span>
                </button>
              )}
            </div>
          )}

          {room.status === 'night_phases' && (
            <div className="space-y-2">
              {cheesePlateState === 'stealing_now' && !room.cheeseStolen && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={onGrabCheese}
                    className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-amber-400 px-5 py-2.5 text-sm font-black text-amber-950 shadow-xl hover:bg-amber-300 active:scale-95"
                  >
                    <Hand className="h-4 w-4" />
                    <span>แตะก้อนชีส 3D บนโต๊ะ หรือกดปุ่มนี้เพื่อคว้าชีส!</span>
                  </button>
                </div>
              )}
              <CheeseThiefNightDecoyRhythmBar currentHour={currentHour} />
            </div>
          )}

          {(room.status === 'follower_phase' || room.status === 'voting') && (
            <div className="rounded-2xl border-2 border-amber-400/60 bg-[#120d1d]/92 p-3.5 shadow-2xl space-y-2.5">
              {room.status === 'follower_phase' ? (
                <div className="text-center py-1">
                  <div className="text-xs font-black text-rose-300">
                    ช่วงลูกน้องจอมโจร (Follower Phase)
                  </div>
                  <div className="text-sm font-black text-white">
                    จอมโจรชีสกำลังส่งสัญญาณหาลูกน้องในมือถือ...
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-black text-amber-300">
                      เช้าแล้ว! ชีสหายไปไหน?! ทุกคนร่วมกันสืบสวนเลย
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-1 font-mono text-xs font-black text-amber-950">
                      <Clock className="h-3.5 w-3.5" />
                      <span>เวลาถกเถียง {debateSecondsLeft}s</span>
                    </span>
                  </div>
                  <CheeseThiefFamilyInterrogationBox compact />
                </>
              )}
            </div>
          )}

          {room.status === 'game_over' && (
            <div className="rounded-2xl border-2 border-amber-400 bg-[#120d1d]/94 p-3.5 shadow-2xl space-y-2.5 text-center">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-left">
                  <span className="rounded-lg bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-amber-950">
                    สรุปรอบที่ {roundNumber} · ขโมยตอนตี {room.stolenHour}:00 น.
                  </span>
                  <h3 className="mt-1 text-base font-black text-white">
                    {room.winnerTeam === 'fall_mouse'
                      ? 'Fall Mouse หลอกสำเร็จ ชนะเดี่ยว (+3 แต้ม)!'
                      : room.winnerTeam === 'mice'
                      ? 'จับจอมโจรชีสสำเร็จ! ฝ่ายหนูขี้เซาชนะ!'
                      : 'จอมโจรชีสลอยนวล! ฝ่ายจอมโจรและลูกน้องชนะ!'}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onPlayAgain}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>เล่นรอบต่อไป</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenScoreModal}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow hover:bg-emerald-400"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>คะแนนรวม</span>
                  </button>
                </div>
              </div>
              <CheeseThiefFamilyPenaltyCard />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
