export {
  CARD_ID_3D_PROP_REGISTRY,
  resolveCard3DPropDescriptor,
} from './models/propClassifier';
export type {
  Evidence3DPropArchetype,
  Evidence3DPropDescriptor,
  Evidence3DSubVariant,
} from './models/propClassifier';

export {
  createProcedural3DNecklace,
  createProcedural3DShirt,
  createProcedural3DPantsBottoms,
  createProcedural3DGlasses,
  createProcedural3DCapHat,
  createProcedural3DHairStyle,
  createProcedural3DWatchBracelet,
  createProcedural3DRingEarring,
  createProcedural3DShoes,
  createProcedural3DBeltAccessory,
  createProcedural3DPhysiqueFeature,
} from './models/evidencePropsWearables';

export {
  createProcedural3DCrowbar,
  createProcedural3DKeys,
  createProcedural3DPhoneTablet,
  createProcedural3DDrinkCup,
  createProcedural3DTableSeating,
  createProcedural3DSnackStationery,
  createProcedural3DMagnifyingGlass,
} from './models/evidencePropsItems';

export {
  createProcedural3DBagWallet,
  createProcedural3DEarphones,
  createProcedural3DMaskGrooming,
  createProcedural3DGestureBust,
  createProcedural3DHandAction,
  createProcedural3DExpressionMask,
  createProcedural3DVoiceTimer,
  createProcedural3DAvatarBadge,
  create3DPropForEvidenceCard,
} from './models/evidencePropsLifestyle';

export {
  createEvidenceCardCanvasTexture,
  create3DEvidenceCardAssembly,
} from './models/evidenceCardAssembly';
export type { EvidenceCard3DHandle } from './models/evidenceCardAssembly';

export { createDetectiveNoirTableStage } from './models/detectiveNoirTableStage';
