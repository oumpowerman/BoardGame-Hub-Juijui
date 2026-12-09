import * as THREE from 'three';
import { FirestorePlayer } from '../../../../firebase/tableService';
import type {
  createTabletopOilLantern,
  createTabletopStage,
} from '../cheeseThiefModels';

export type IpadGrandCutsceneMode =
  | 'nightfall'
  | 'grand_dawn_heist'
  | 'verdict_spotlight';

export interface IpadGrandSceneInitContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  stage: ReturnType<typeof createTabletopStage>;
  lantern: ReturnType<typeof createTabletopOilLantern>;
  heroSpot: THREE.PointLight;
  players: FirestorePlayer[];
  accusedPlayer: FirestorePlayer | undefined;
  accusedIdx: number;
  durationSec: number;
}

export interface IpadGrandSceneUpdateContext {
  t: number;
  dt: number;
  durationSec: number;
  targetCam: THREE.Vector3;
  targetLook: THREE.Vector3;
}

export interface IpadGrandSceneController {
  initialLookAtY: number;
  update: (ctx: IpadGrandSceneUpdateContext) => void;
  getStageStep: (t: number) => number;
}
