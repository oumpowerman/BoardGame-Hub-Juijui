import * as THREE from 'three';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { getCheeseThiefRoleDetails } from '../../inperson/phases/phaseUtils';
import { getPlayerFamilyFunTitle } from '../CheeseThiefFamilyAndCutscenes';
import {
  ClockHourPegHandle,
  MouseFigurineHandle,
  createCuteMouseFigurine,
  createWoodenDiceCup,
  createWoodenDie,
  getMouseColorForPlayer,
} from './cheeseThiefModels';

export interface ProjectedSeatLabel {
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

export interface ProjectedHourLabel {
  hour: number;
  xPct: number;
  yPct: number;
  active: boolean;
  visible: boolean;
}

export interface SeatEntity {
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

export interface ArenaLiveSnapshot {
  status: FirestoreRoom['status'];
  currentHour: number;
  stolenHour: number;
  cheeseStolen: boolean;
  accusedPlayerId: string;
  players: FirestorePlayer[];
  scoresMap: Record<string, number>;
  roundScoresMap: Record<string, number>;
  voteCounts: Record<string, number>;
  followerIds: string[];
  room: FirestoreRoom;
  pendingSilentHeist: boolean;
  resetSilentHeist: boolean;
  prevCheeseStolen: boolean;
  orbitDragYaw: number;
}

export function buildArenaSeats(
  scene: THREE.Scene,
  initialPlayers: FirestorePlayer[]
): SeatEntity[] {
  const seatEntities: SeatEntity[] = [];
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

  return seatEntities;
}

export function rebuildVoteArcs(
  voteArcsGroup: THREE.Group,
  seatEntities: SeatEntity[],
  currentPlayers: FirestorePlayer[],
  accusedId: string
): void {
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
    const mid = start.clone().add(end).multiplyScalar(0.5);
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
}

export function projectArenaOverlayLabels(params: {
  seatEntities: SeatEntity[];
  playerMap: Map<string, FirestorePlayer>;
  pegs: ClockHourPegHandle[];
  camera: THREE.PerspectiveCamera;
  projVec: THREE.Vector3;
  lv: ArenaLiveSnapshot;
  isGameOver: boolean;
}): {
  seats: ProjectedSeatLabel[];
  seatSig: string;
  hours: ProjectedHourLabel[];
  hourSig: string;
} {
  const { seatEntities, playerMap, pegs, camera, projVec, lv, isGameOver } =
    params;

  const seats: ProjectedSeatLabel[] = seatEntities.map((entity) => {
    const pl = playerMap.get(entity.playerId);
    projVec.set(entity.seatPos.x, 1.35, entity.seatPos.z).project(camera);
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
        isGameOver && pl ? getPlayerFamilyFunTitle(pl, lv.room) : undefined,
      isAccused: isGameOver && lv.accusedPlayerId === entity.playerId,
      xPct,
      yPct,
      visible: projVec.z < 1,
    };
  });

  const seatSig = seats
    .map(
      (s) =>
        `${s.id}:${s.xPct},${s.yPct}:${s.visible ? 1 : 0}:${s.score}:${
          s.roundPts
        }:${s.votesOnMe}:${s.statusText}:${s.roleBadge || ''}:${
          s.isAccused ? 1 : 0
        }`
    )
    .join('|');

  const hours: ProjectedHourLabel[] = pegs.map((peg) => {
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

  const hourSig = hours
    .map(
      (h) =>
        `${h.hour}:${h.xPct},${h.yPct}:${h.active ? 1 : 0}:${
          h.visible ? 1 : 0
        }`
    )
    .join('|');

  return { seats, seatSig, hours, hourSig };
}

/** Outer radius of the ceramic cheese plate at (0, 0) in atticStageModels. */
export const CHEESE_PLATE_OUTER_RADIUS = 1.24;

/** Safe stopping coordinates outside the ceramic plate rim (r ≈ 1.61 > 1.24 + body). */
export const BANDIT_RIM_STOP_X = -1.56;
export const BANDIT_RIM_STOP_Z = 0.42;

/** Safe foreground coordinates for the sleeping mouse well outside the cheese plate. */
export const SLEEPING_MOUSE_FRONT_Z = 2.28;

/**
 * Evaluates a smooth front-rim quadratic Bézier escape curve around the cheese plate
 * so the bandit mouse never steps inside r <= 1.24. Zero-GC via out parameter.
 */
export function sampleRimSafeEscapeCurve(
  t: number,
  out: { x: number; z: number; headingY: number },
  endX = 4.5,
  endZ = 1.55
): void {
  const u = THREE.MathUtils.clamp(t, 0, 1);
  const inv = 1 - u;
  const p0x = BANDIT_RIM_STOP_X;
  const p0z = BANDIT_RIM_STOP_Z;
  const p1x = -0.25;
  const p1z = 2.85;

  out.x = inv * inv * p0x + 2 * inv * u * p1x + u * u * endX;
  out.z = inv * inv * p0z + 2 * inv * u * p1z + u * u * endZ;

  const dx = 2 * inv * (p1x - p0x) + 2 * u * (endX - p1x);
  const dz = 2 * inv * (p1z - p0z) + 2 * u * (endZ - p1z);
  out.headingY = Math.atan2(dx, dz);
}

export interface SelectionRingHandle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

/** Creates a subtle flat glowing selection/interaction ring resting just above the wooden tabletop. */
export function createInteractiveHaloRing(
  innerRadius: number,
  outerRadius: number,
  colorHex = 0xfbbf24
): SelectionRingHandle {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, 40);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = 0.018;
  return { mesh, material };
}

/** Creates a cozy quilted felt cushion mat for the sleeping mouse at the front table edge. */
export function createSleepingFeltMat(accentHex = '#6366f1'): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex).lerp(new THREE.Color('#27233a'), 0.55),
    roughness: 0.92,
    metalness: 0.02,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe6c88a,
    roughness: 0.78,
    metalness: 0.06,
  });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.055, 28), baseMat);
  pad.position.y = 0.0275;
  pad.receiveShadow = true;
  group.add(pad);

  const stitch = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.018, 10, 32), rimMat);
  stitch.rotation.x = Math.PI / 2;
  stitch.position.y = 0.052;
  group.add(stitch);

  return group;
}

