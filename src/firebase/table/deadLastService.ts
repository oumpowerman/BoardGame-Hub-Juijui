/**
 * Barrel Facade for Dead Last (สมคบคิดชิงทอง) Real-Time Firestore Services.
 *
 * Domain Sub-Modules under `src/firebase/table/deadlast/`:
 * - `deadLastHelpers.ts`: Shared timer/duration helpers, player ID resolution & transactional round staging
 * - `deadLastSetupService.ts`: iPad board registration, lobby settings, speaker mode & match start
 * - `deadLastVotingService.ts`: Secret vote/ambush lock-in, simultaneous vote reveal & ambush revenge
 * - `deadLastShowdownService.ts`: Post-vote transitions & Final Showdown payout resolution
 * - `deadLastEndgameService.ts`: Round advancement, 2-way/3+ tiebreakers, ELO recording & lobby reset
 */

export {
  registerDeadLastIpadBoard,
  updateDeadLastLobbySettings,
  updateDeadLastSpeakerMode,
  startDeadLastMatch,
} from './deadlast/deadLastSetupService';

export {
  submitDeadLastVote,
  revealDeadLastVotes,
  executeDeadLastAmbushRevenge,
} from './deadlast/deadLastVotingService';

export {
  proceedAfterDeadLastVoteReveal,
  submitDeadLastShowdownChoice,
} from './deadlast/deadLastShowdownService';

export {
  advanceDeadLastNextRoundOrFinish,
  resetDeadLastToLobby,
} from './deadlast/deadLastEndgameService';
