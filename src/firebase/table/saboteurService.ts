/**
 * Barrel Facade for Saboteur 2 (ซาโบทัว 2) Real-Time Firestore Services.
 *
 * Domain Sub-Modules under `src/firebase/table/saboteur/`:
 * - `saboteurHelpers.ts`: Shared constants, payload types, turn progression & round-end scoring helpers
 * - `saboteurSetupService.ts`: iPad board registration, lobby settings, speaker mode, round setup & role ack
 * - `saboteurGameplayService.ts`: Path tile placement & discard/repair turns
 * - `saboteurActionCardService.ts`: Action card effects & typed sub-handlers
 * - `saboteurEndgameService.ts`: End-of-round Theft, next round / ELO completion & lobby reset
 */

export type {
  SabActionPayload,
  SabPrivateActionResult,
} from './saboteur/saboteurHelpers';

export {
  registerSaboteurIpadBoard,
  updateSaboteurLobbySettings,
  updateSaboteurSpeakerMode,
  startSaboteurMatch,
  acknowledgeSaboteurRole,
  forceStartSaboteurPlaying,
} from './saboteur/saboteurSetupService';

export {
  playSaboteurPathTile,
  discardSaboteurCards,
  syncSaboteurDraftSelection,
  rotateSaboteurDraftSelection,
  setSaboteurDraftPreviewCoord,
  confirmSaboteurDraftFromIpad,
} from './saboteur/saboteurGameplayService';

export { playSaboteurActionCard } from './saboteur/saboteurActionCardService';

export {
  executeSaboteurTheft,
  advanceSaboteurNextRoundOrFinish,
  resetSaboteurToLobby,
} from './saboteur/saboteurEndgameService';
