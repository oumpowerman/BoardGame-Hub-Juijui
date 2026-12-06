/**
 * Barrel Facade for Avalon: The Resistance Real-Time Firestore Services.
 *
 * Domain Sub-Modules under `src/firebase/table/avalon/`:
 * - `avalonHelpers.ts`: Pure role deck quotas, manual pick validation, night vision & bot AI logic
 * - `avalonSetupService.ts`: Lobby settings, manual role claiming, game deal & atomic ready gate
 * - `avalonVotingService.ts`: Atomic team proposal, team voting, vote history & 5-reject endgame
 * - `avalonQuestService.ts`: Atomic secret quest cards, all-bot quest resolution, no-Assassin bypass & assassination
 */

export * from './avalon/avalonHelpers';
export * from './avalon/avalonSetupService';
export * from './avalon/avalonVotingService';
export * from './avalon/avalonQuestService';
