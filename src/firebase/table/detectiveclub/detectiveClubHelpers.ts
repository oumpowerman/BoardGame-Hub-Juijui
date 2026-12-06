import { FirestorePlayer } from '../types';

/**
 * In Detective Club, friends pulled into the table (`isFriendSeat: true`)
 * play on their own phones alongside the host. ONLY practice bots (`bot_*`)
 * are automated by the system.
 */
export function isDetectiveBotPlayer(player: { id: string }): boolean {
  return player.id.startsWith('bot_');
}

/**
 * Helper: Build turn order starting with the Active Player (Informer) at index 0,
 * followed by the remaining players in a randomized table order.
 */
export function buildDetectiveTurnOrder(
  players: FirestorePlayer[],
  activePlayerId: string
): string[] {
  const others = players
    .filter((p) => p.id !== activePlayerId)
    .map((p) => p.id)
    .sort(() => Math.random() - 0.5);
  return [activePlayerId, ...others];
}

/**
 * Helper: Auto-advance ONLY through practice bot seats (`bot_*`) in dcTurnOrderIds
 * and filter out any disconnected/left players so human players & pulled friends
 * never get skipped or stuck waiting.
 */
export function resolveNextHumanCardTurn(
  turnOrderIds: string[],
  initialPlacedIds: string[],
  players: FirestorePlayer[]
): { placedIds: string[]; nextTurnIndex: number; allPlaced: boolean } {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const activeOrderIds = turnOrderIds.filter((id) => playerMap.has(id));
  const placedSet = new Set(initialPlacedIds.filter((id) => playerMap.has(id)));

  let nextIdx = activeOrderIds.findIndex((id) => !placedSet.has(id));
  while (nextIdx !== -1 && nextIdx < activeOrderIds.length) {
    const candidateId = activeOrderIds[nextIdx];
    const candidatePlayer = playerMap.get(candidateId);
    if (candidatePlayer && isDetectiveBotPlayer(candidatePlayer)) {
      placedSet.add(candidateId);
      nextIdx = activeOrderIds.findIndex((id) => !placedSet.has(id));
    } else {
      break;
    }
  }

  const placedIds = Array.from(placedSet);
  const allPlaced =
    activeOrderIds.length > 0 &&
    activeOrderIds.every((id) => placedSet.has(id));

  return {
    placedIds,
    nextTurnIndex: allPlaced
      ? Math.max(0, activeOrderIds.length - 1)
      : Math.max(0, nextIdx),
    allPlaced,
  };
}
