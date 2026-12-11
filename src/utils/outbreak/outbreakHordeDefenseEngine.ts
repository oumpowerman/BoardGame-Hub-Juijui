export {
  advanceFromHordeEvent,
  performAlphaZombieAction,
  triggerHordeEventCard,
} from './outbreakHordeEventEngine';
export type { AlphaZombieActionPayload } from './outbreakHordeEventEngine';
export {
  advanceFromDefenseReveal,
  resolveActiveScapegoatVote,
  resolveBlindDefensePhase,
  startBlindDefensePhase,
  submitBlindDefenseChoice,
  submitScapegoatVote,
  transitionToInfectionOrEndOfDay,
} from './outbreakDefenseScapegoatEngine';
