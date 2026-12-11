import { doc, runTransaction } from '../../services/roomPersistenceBridge';
import { db, handleFirestoreError, OperationType } from '../config';
import { FirestorePlayer, FirestoreRoom } from './types';
import {
  buildRoomActivityTimestamps,
  ensureMinimumPlayersWithBots,
  syncRoomPlayerCount,
} from './roomHelpers';
import {
  registerUnifiedIpadBoard,
  updateUnifiedSpeakerMode,
} from './roomEnvelopeAdapter';
import { recordGameEloUpdates } from './leaderboardService';
import {
  isOutbreakGameState,
  OutbreakGameMode,
  OutbreakGameState,
  OutbreakRecipeId,
} from '../../data/outbreakData';
import {
  advanceFromDefenseReveal,
  advanceFromHordeEvent,
  AlphaZombieActionPayload,
  buildDefaultLobbyOutbreakState,
  craftOutbreakRecipe,
  createInitialOutbreakMatchState,
  drawSecretInfectionCard,
  endOutbreakActionTurn,
  executeNextOutbreakBotStep,
  lootOutbreakTile,
  moveOutbreakPlayer,
  OutbreakUsePayload,
  performAlphaZombieAction,
  proposeOutbreakTrade,
  resolveOutbreakPhaseTimeout,
  respondOutbreakTrade,
  submitBlindDefenseChoice,
  submitDailyFoodChoice,
  submitScapegoatVote,
  triggerHordeEventCard,
  triggerOutbreakEscape,
  useOutbreakItemOrSkill,
} from '../../utils/outbreakEngine';

export function getOutbreakStateFromRoom(
  room: FirestoreRoom | null | undefined,
  playerCount: number = 4
): OutbreakGameState {
  if (room?.gameState && isOutbreakGameState(room.gameState)) {
    return room.gameState;
  }
  return buildDefaultLobbyOutbreakState('quick', playerCount, 0);
}

function mapSubPhaseToRoomStatus(
  subPhase: OutbreakGameState['subPhase']
): FirestoreRoom['status'] {
  switch (subPhase) {
    case 'lobby':
      return 'lobby';
    case 'action':
      return 'ob_action';
    case 'horde_event':
      return 'ob_horde_event';
    case 'alpha_turn':
      return 'ob_alpha_turn';
    case 'blind_defense':
      return 'ob_blind_defense';
    case 'defense_reveal':
      return 'ob_defense_reveal';
    case 'scapegoat_vote':
      return 'ob_scapegoat_vote';
    case 'infection_check':
      return 'ob_infection_check';
    case 'end_of_day':
      return 'ob_end_of_day';
    case 'game_over':
      return 'ob_game_over';
  }
}

function mapVictoryToWinnerTeam(
  state: OutbreakGameState
): FirestoreRoom['winnerTeam'] {
  if (state.subPhase !== 'game_over' || !state.victory) return 'in_progress';
  switch (state.victory.winType) {
    case 'escape':
      return 'ob_escape';
    case 'survival':
      return 'ob_survival';
    case 'zombie':
      return 'ob_zombie';
    case 'carrier':
      return 'ob_carrier';
  }
}

export async function registerOutbreakIpadBoard(roomId: string): Promise<void> {
  try {
    await registerUnifiedIpadBoard(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateOutbreakSpeakerMode(
  roomId: string,
  mode: 'ipad' | 'host'
): Promise<void> {
  try {
    await updateUnifiedSpeakerMode(roomId, mode);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateOutbreakLobbyMode(
  roomId: string,
  mode: OutbreakGameMode,
  playerCount: number
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = {
        id: snap.id,
        ...(snap.data() as Omit<FirestoreRoom, 'id'>),
      };
      if (room.status !== 'lobby') return;
      const current = getOutbreakStateFromRoom(room, playerCount);
      const nextState = buildDefaultLobbyOutbreakState(
        mode,
        playerCount,
        current.roundMatchNumber
      );
      tx.update(roomRef, {
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function autoFillOutbreakBots(
  roomId: string,
  targetCount: number = 4
): Promise<void> {
  const clamped = Math.max(4, Math.min(8, targetCount));
  try {
    await ensureMinimumPlayersWithBots(roomId, clamped);
    await syncRoomPlayerCount(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/players`);
  }
}

export async function startOutbreakMatch(
  roomId: string,
  players: FirestorePlayer[]
): Promise<void> {
  if (players.length < 4) return;
  const roomRef = doc(db, 'rooms', roomId);
  const activePlayers = players.slice(0, 8).map((p) => ({
    id: p.id,
    name: p.name,
  }));

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = {
        id: snap.id,
        ...(snap.data() as Omit<FirestoreRoom, 'id'>),
      };
      if (room.status !== 'lobby') return;
      const current = getOutbreakStateFromRoom(room, activePlayers.length);
      const nextMatch = createInitialOutbreakMatchState(
        activePlayers,
        current.mode || 'quick',
        (current.roundMatchNumber || 0) + 1
      );

      tx.update(roomRef, {
        status: 'ob_action',
        winnerTeam: 'in_progress',
        gameState: nextMatch as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

async function applyOutbreakStateMutator(
  roomId: string,
  players: FirestorePlayer[],
  mutator: (current: OutbreakGameState) => OutbreakGameState
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const winnerIdsForElo = await runTransaction<string[] | null>(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return null;
      const room = {
        id: snap.id,
        ...(snap.data() as Omit<FirestoreRoom, 'id'>),
      };
      const current = getOutbreakStateFromRoom(room, players.length);
      let nextState = mutator(current);
      if (nextState === current) return null;

      let resolvedWinners: string[] | null = null;
      if (nextState.subPhase === 'game_over' && nextState.victory) {
        if (!current.eloRecorded) {
          resolvedWinners = nextState.victory.winnerIds;
        }
        nextState = { ...nextState, eloRecorded: true };
      }

      tx.update(roomRef, {
        status: mapSubPhaseToRoomStatus(nextState.subPhase),
        winnerTeam: mapVictoryToWinnerTeam(nextState),
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
      return resolvedWinners;
    });

    if (winnerIdsForElo && winnerIdsForElo.length > 0) {
      const winSet = new Set(winnerIdsForElo);
      await recordGameEloUpdates(
        players,
        'OUTBREAK DISTRICT — เขตกักกันซอมบี้',
        (p) => winSet.has(p.id)
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export const submitOutbreakMove = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  targetTileIndex: number
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    moveOutbreakPlayer(s, playerId, targetTileIndex)
  );

export const submitOutbreakLoot = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    lootOutbreakTile(s, playerId)
  );

export const submitOutbreakCraft = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  recipeId: OutbreakRecipeId
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    craftOutbreakRecipe(s, playerId, recipeId)
  );

export const submitOutbreakTradeProposal = (
  roomId: string,
  players: FirestorePlayer[],
  fromId: string,
  toId: string,
  offerInstanceId: string,
  requestInstanceId: string
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    proposeOutbreakTrade(s, fromId, toId, offerInstanceId, requestInstanceId)
  );

export const submitOutbreakTradeResponse = (
  roomId: string,
  players: FirestorePlayer[],
  responderId: string,
  decision: 'accept' | 'decline' | 'cancel'
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    respondOutbreakTrade(s, responderId, decision)
  );

export const submitOutbreakUseItemOrSkill = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  payload: OutbreakUsePayload
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    useOutbreakItemOrSkill(s, playerId, payload)
  );

export const submitOutbreakEscape = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  method: 'car' | 'sports_car' | 'helicopter',
  passengerIds: string[] = []
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    triggerOutbreakEscape(s, playerId, method, passengerIds)
  );

export const submitOutbreakEndTurn = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    endOutbreakActionTurn(s, playerId, false)
  );

export const submitOutbreakTriggerEvent = (
  roomId: string,
  players: FirestorePlayer[]
) =>
  applyOutbreakStateMutator(roomId, players, (s) => triggerHordeEventCard(s));

export const submitOutbreakAdvanceHorde = (
  roomId: string,
  players: FirestorePlayer[]
) =>
  applyOutbreakStateMutator(roomId, players, (s) => advanceFromHordeEvent(s));

export const submitOutbreakAlphaAction = (
  roomId: string,
  players: FirestorePlayer[],
  alphaId: string,
  action: AlphaZombieActionPayload
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    performAlphaZombieAction(s, alphaId, action, false)
  );

export const submitOutbreakBlindDefense = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  weaponInstanceIds: string[],
  pass: boolean
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    submitBlindDefenseChoice(s, playerId, weaponInstanceIds, pass)
  );

export const submitOutbreakAdvanceDefenseReveal = (
  roomId: string,
  players: FirestorePlayer[]
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    advanceFromDefenseReveal(s)
  );

export const submitOutbreakScapegoatVote = (
  roomId: string,
  players: FirestorePlayer[],
  voterId: string,
  targetId: string
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    submitScapegoatVote(s, voterId, targetId)
  );

export const submitOutbreakInfectionDraw = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    drawSecretInfectionCard(s, playerId)
  );

export const submitOutbreakDailyFood = (
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  itemInstanceId: string | null
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    submitDailyFoodChoice(s, playerId, itemInstanceId)
  );

export const stepOutbreakBotTurn = (
  roomId: string,
  players: FirestorePlayer[],
  botId: string
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    executeNextOutbreakBotStep(s, botId)
  );

export const triggerOutbreakPhaseTimeout = (
  roomId: string,
  players: FirestorePlayer[]
) =>
  applyOutbreakStateMutator(roomId, players, (s) =>
    resolveOutbreakPhaseTimeout(s)
  );

export async function resetOutbreakToLobby(
  roomId: string,
  playerCount: number = 4
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = {
        id: snap.id,
        ...(snap.data() as Omit<FirestoreRoom, 'id'>),
      };
      const current = getOutbreakStateFromRoom(room, playerCount);
      const nextLobby = buildDefaultLobbyOutbreakState(
        current.mode || 'quick',
        playerCount,
        current.roundMatchNumber
      );
      tx.update(roomRef, {
        status: 'lobby',
        winnerTeam: 'in_progress',
        gameState: nextLobby as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
