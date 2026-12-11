import * as THREE from 'three';
import { FirestorePlayer } from '../../../../firebase/tableService';

export interface HeistVaultTableStageHandle {
  group: THREE.Group;
  vaultGearRing: THREE.Group;
  phaseHaloMat: THREE.MeshStandardMaterial;
  vaultSpotLight: THREE.PointLight;
  ambienceAccentLight: THREE.PointLight;
  vaultPlaqueMesh: THREE.Mesh;
  updateVaultPlaque: (
    headline: string,
    subline: string,
    accentHex: string,
    maxAnisotropy: number
  ) => void;
}

export interface GoldBullion3DHandle {
  root: THREE.Group;
  ingotPivot: THREE.Group;
  basePosition: THREE.Vector3;
  baseRotationY: number;
  revealDelay: number;
  isRevealed: boolean;
  disposeBar: () => void;
}

export interface ShowdownCard3DHandle {
  root: THREE.Group;
  cardPivot: THREE.Group;
  targetFlipZ: number;
  revealDelay: number;
  disposeCard: () => void;
}

export interface SeatPlinthBuildOptions {
  seatIndex: number;
  x: number;
  z: number;
  facingYaw: number;
  seatScale: number;
  score: number;
  targetScore: number;
  isAlive: boolean;
  hasLockedVote: boolean;
  isRevealingVotes: boolean;
  votedTargetPlayer: FirestorePlayer | null;
  votedAmbush: boolean;
  incomingVoteCount: number;
  isTopTarget: boolean;
  isAmbushSurvivor: boolean;
  eliminationLabelTh: string | null;
  roundGainPts: number;
  isGrandChampion: boolean;
  cardFlipDelay: number;
  impactBeatDelay: number;
  maxAnisotropy: number;
}

export interface PlayerSeat3DHandle {
  playerId: string;
  seatIndex: number;
  root: THREE.Group;
  nameplateSprite: THREE.Sprite;
  cardPivot: THREE.Group;
  cardBaseZ: number;
  cardTargetZ: number;
  cardTargetFlipZ: number;
  cardFlipDelay: number;
  impactBeatDelay: number;
  isAlive: boolean;
  isTopTarget: boolean;
  isEliminatedThisTurn: boolean;
  isAmbushSurvivor: boolean;
  isGrandChampion: boolean;
  basePos: THREE.Vector3;
  recoilDir: THREE.Vector2;
  cardOriginWorld: THREE.Vector3;
  plinthTargetWorld: THREE.Vector3;
  crosshairGroup: THREE.Group;
  statusRingMat: THREE.MeshStandardMaterial;
  disposeSeat: () => void;
}

export interface LaserBeam3DHandle {
  id: string;
  root: THREE.Group;
  beamExtendGroup: THREE.Group;
  impactRing: THREE.Mesh;
  impactRingMat: THREE.MeshBasicMaterial;
  delay: number;
  disposeBeam: () => void;
}
