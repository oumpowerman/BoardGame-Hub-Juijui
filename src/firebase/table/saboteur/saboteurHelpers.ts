import { FirestorePlayer, FirestoreRoom } from '../types';
import { SabRoleId, SabToolType } from '../../../data/saboteurCards';
import {
  SabBoardMap,
  SabPlayerScoreInput,
  calculateSaboteur2RoundScores,
  evaluateGoldReachByTeam,
} from '../../../utils/saboteurEngine';

/** Number of cards dealt to each player at the start of a Saboteur 2 round. */
export const SAB_INITIAL_HAND_SIZE = 6;

export interface SabActionPayload {
  targetPlayerId?: string;
  toolToFix?: SabToolType;
  targetCoord?: { x: number; y: number };
  goalSlotIndex?: number;
}

export interface SabPrivateActionResult {
  kind: 'map' | 'inspect' | 'swap_hats';
  title: string;
  detail: string;
  isGold?: boolean;
  roleId?: SabRoleId;
}

export interface SabNextTurnOutcome {
  roundEnded: boolean;
  nextTurnIndex: number;
  nextPlayerId: string;
}

export interface SabRoundEndUpdates {
  scoreOut: ReturnType<typeof calculateSaboteur2RoundScores>;
  updatedGoldScores: Record<string, number>;
  pendingTheftIds: string[];
  winnerTeam: FirestoreRoom['winnerTeam'];
}

/**
 * Resolves the next active player who still holds cards, or signals that the round has ended
 * when all players' hands and the deck are exhausted.
 */
export function findNextActivePlayer(
  turnOrderIds: string[],
  currentIndex: number,
  handsById: Record<string, string[]>,
  deckLength: number
): SabNextTurnOutcome {
  const n = turnOrderIds.length;
  if (n === 0) {
    return { roundEnded: true, nextTurnIndex: 0, nextPlayerId: '' };
  }

  for (let offset = 1; offset <= n; offset += 1) {
    const idx = (currentIndex + offset) % n;
    const pid = turnOrderIds[idx];
    const handLen = (handsById[pid] || []).length;
    if (handLen > 0) {
      return { roundEnded: false, nextTurnIndex: idx, nextPlayerId: pid };
    }
  }

  return {
    roundEnded: deckLength === 0,
    nextTurnIndex: (currentIndex + 1) % n,
    nextPlayerId: turnOrderIds[(currentIndex + 1) % n] || '',
  };
}

/**
 * Computes Saboteur 2 round-end gold awards, cumulative player scores, pending Theft card IDs,
 * and winning faction summary from the final mine board state.
 */
export function buildRoundEndUpdates(
  roomData: FirestoreRoom,
  allPlayers: FirestorePlayer[],
  board: SabBoardMap
): SabRoundEndUpdates {
  const goldEval = evaluateGoldReachByTeam(board);
  const scoreInputs: SabPlayerScoreInput[] = allPlayers.map((p) => ({
    id: p.id,
    name: p.name,
    role: (p.role as SabRoleId) || 'sab_digger_blue',
    jailed: Boolean(p.sabJailed),
    hasTheft: Boolean(p.sabHasTheft),
  }));

  const scoreOut = calculateSaboteur2RoundScores(scoreInputs, board, goldEval);
  const updatedGoldScores: Record<string, number> = {
    ...(roomData.sabGoldScores || {}),
  };

  for (const p of allPlayers) {
    const prev = updatedGoldScores[p.id] ?? p.sabGold ?? 0;
    const gained = scoreOut.roundGoldAwards[p.id] ?? 0;
    updatedGoldScores[p.id] = prev + gained;
  }

  const pendingTheftIds = allPlayers
    .filter((p) => Boolean(p.sabHasTheft) && !p.sabJailed)
    .map((p) => p.id);

  const winnerTeam: FirestoreRoom['winnerTeam'] =
    scoreOut.winnerFaction === 'blue'
      ? 'sab_blue'
      : scoreOut.winnerFaction === 'green'
      ? 'sab_green'
      : scoreOut.winnerFaction === 'both_diggers'
      ? 'sab_diggers'
      : 'sab_saboteurs';

  return {
    scoreOut,
    updatedGoldScores,
    pendingTheftIds,
    winnerTeam,
  };
}
