export {
  detectSoftwareWebGL,
  isSoftwareWebGL,
  dampAlpha,
  smoothBounce,
  createBoardgameRenderer,
  disposeObjectTree,
  createWoodGrainTexture,
} from '../../../utils/three3d/rendererCore';
export type { SafeRendererBundle } from '../../../utils/three3d/rendererCore';

export {
  createDieFaceTexture,
  createPawPrintTexture,
  createWoodenDie,
  getDieQuaternionForValue,
  createWoodenDiceCup,
  createSwissCheeseWedge,
} from './models/cheeseDiceModels';

export {
  MOUSE_FIGURINE_PALETTE,
  getMouseColorForPlayer,
  createCuteMouseFigurine,
  attachFallMouseHat,
} from './models/mouseModels';
export type { MouseFigurineHandle } from './models/mouseModels';

export {
  createTabletopStage,
  createTabletopOilLantern,
  createGoldenDustMotes,
  createVolumetricBeamCone,
  createClockHourPegs,
} from './models/atticStageModels';
export type {
  TabletopStageHandle,
  TabletopLanternHandle,
  GoldenMotesHandle,
  ClockHourPegHandle,
} from './models/atticStageModels';
