import { doc, runTransaction, updateDoc } from '../../services/roomPersistenceBridge';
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
  AyutthayaGameState,
  AyutthayaResourceId,
  isAyutthayaGameState,
} from '../../data/ayutthayaData';
import {
  buildAyutthayaCanal,
  buildAyutthayaVillage,
  buildDefaultLobbyAyutthayaState,
  buyRoyalDecreeCard,
  createInitialAyutthayaMatchState,
  endAyutthayaTurn,
  executeBankOrPortTrade,
  executeNextAyutthayaBotStep,
  moveMonsoonAndSteal,
  placeSetupCanal,
  placeSetupVillage,
  playRoyalDecreeCard,
  PlayRoyalDecreePayload,
  proposePlayerTrade,
  respondToPlayerTrade,
  rollAyutthayaDice,
  submitMonsoonDiscard,
  upgradeAyutthayaCitadel,
} from '../../utils/ayutthayaEngine';
import { generateAyutthayaBoard } from '../../utils/ayutthayaMapTopology';

export function getAyutthayaStateFromRoom(
  room: FirestoreRoom | null | undefined
): AyutthayaGameState {
  if (room?.gameState && isAyutthayaGameState(room.gameState)) {
    return room.gameState;
  }
  return buildDefaultLobbyAyutthayaState(1, 1656099);
}

function mapSubPhaseToRoomStatus(
  subPhase: AyutthayaGameState['subPhase']
): FirestoreRoom['status'] {
  if (subPhase === 'setup_village' || subPhase === 'setup_canal') {
    return 'ayu_setup';
  }
  if (subPhase === 'finished') {
    return 'ayu_finished';
  }
  return 'ayu_playing';
}

export async function registerAyutthayaIpadBoard(
  roomId: string
): Promise<void> {
  try {
    await registerUnifiedIpadBoard(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateAyutthayaSpeakerMode(
  roomId: string,
  mode: 'ipad' | 'host'
): Promise<void> {
  try {
    await updateUnifiedSpeakerMode(roomId, mode);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function shuffleAyutthayaLobbyMap(
  roomId: string,
  targetPrestige?: number
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  const newSeed = Math.floor(Math.random() * 9000000) + 1000000;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = {
        id: snap.id,
        ...(snap.data() as Omit<FirestoreRoom, 'id'>),
      };
      if (room.status !== 'lobby') return;
      const current = getAyutthayaStateFromRoom(room);
      const nextSeed = targetPrestige !== undefined ? current.mapSeed : newSeed;
      const board = generateAyutthayaBoard(nextSeed);
      const nextState: AyutthayaGameState = {
        ...current,
        mapSeed: nextSeed,
        targetPrestige: targetPrestige ?? current.targetPrestige,
        hexes: board.hexes,
        vertices: board.vertices,
        edges: board.edges,
        lastEventId: `map_seed_${nextSeed}`,
        lastEventSummaryTh: `สุ่มภูมิประเทศเกาะเมืองอโยธยาใหม่ (รหัสแผนที่ #${nextSeed})`,
      };
      tx.update(roomRef, {
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function autoFillAyutthayaBots(
  roomId: string,
  targetCount: number = 4
): Promise<void> {
  const clamped = Math.max(3, Math.min(4, targetCount));
  try {
    await ensureMinimumPlayersWithBots(roomId, clamped);
    await syncRoomPlayerCount(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/players`);
  }
}

export async function startAyutthayaMatch(
  roomId: string,
  players: FirestorePlayer[]
): Promise<void> {
  if (players.length < 3) return;
  const roomRef = doc(db, 'rooms', roomId);
  const activePlayers = players.slice(0, 4).map((p) => ({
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
      const current = getAyutthayaStateFromRoom(room);
      const nextRound = (current.roundNumber || 0) + 1;
      const matchState = createInitialAyutthayaMatchState(
        activePlayers,
        current.mapSeed || Date.now(),
        nextRound,
        current.targetPrestige || 10
      );

      tx.update(roomRef, {
        status: 'ayu_setup',
        winnerTeam: 'in_progress',
        gameState: matchState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

async function applyAyutthayaStateMutator(
  roomId: string,
  players: FirestorePlayer[],
  mutator: (current: AyutthayaGameState) => AyutthayaGameState
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  let winnerIdForElo: string | null = null;
  let shouldRecordElo = false;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = {
        id: snap.id,
        ...(snap.data() as Omit<FirestoreRoom, 'id'>),
      };
      const current = getAyutthayaStateFromRoom(room);
      let nextState = mutator(current);
      if (nextState === current) return;

      if (nextState.subPhase === 'finished' && nextState.winnerId) {
        if (!current.eloRecorded) {
          shouldRecordElo = true;
          winnerIdForElo = nextState.winnerId;
        }
        nextState = {
          ...nextState,
          eloRecorded: true,
        };
      }

      const nextStatus = mapSubPhaseToRoomStatus(nextState.subPhase);
      tx.update(roomRef, {
        status: nextStatus,
        winnerTeam:
          nextState.subPhase === 'finished' ? 'ayu_winner' : 'in_progress',
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });

    if (shouldRecordElo && winnerIdForElo) {
      await recordGameEloUpdates(
        players,
        'บุกเบิกอโยธยา (Ayutthaya: Golden Trade)',
        (p) => p.id === winnerIdForElo
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function submitAyutthayaSetupVillage(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  vertexId: number
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    placeSetupVillage(state, playerId, vertexId)
  );
}

export async function submitAyutthayaSetupCanal(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  edgeId: number
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    placeSetupCanal(state, playerId, edgeId)
  );
}

export async function submitAyutthayaRollDice(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    rollAyutthayaDice(state, playerId)
  );
}

export async function submitAyutthayaMonsoonDiscard(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  discardMap: Record<AyutthayaResourceId, number>
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    submitMonsoonDiscard(state, playerId, discardMap)
  );
}

export async function submitAyutthayaMonsoonMove(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  targetHexId: number,
  victimPlayerId?: string
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    moveMonsoonAndSteal(state, playerId, targetHexId, victimPlayerId)
  );
}

export async function submitAyutthayaBuildCanal(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  edgeId: number
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    buildAyutthayaCanal(state, playerId, edgeId)
  );
}

export async function submitAyutthayaBuildVillage(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  vertexId: number
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    buildAyutthayaVillage(state, playerId, vertexId)
  );
}

export async function submitAyutthayaUpgradeCitadel(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  vertexId: number
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    upgradeAyutthayaCitadel(state, playerId, vertexId)
  );
}

export async function submitAyutthayaBuyDecree(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    buyRoyalDecreeCard(state, playerId)
  );
}

export async function submitAyutthayaPlayDecree(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  cardInstanceId: string,
  payload: PlayRoyalDecreePayload = {}
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    playRoyalDecreeCard(state, playerId, cardInstanceId, payload)
  );
}

export async function submitAyutthayaPortTrade(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  giveRes: AyutthayaResourceId,
  wantRes: AyutthayaResourceId
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    executeBankOrPortTrade(state, playerId, giveRes, wantRes)
  );
}

export async function submitAyutthayaProposeTrade(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string,
  giveRes: AyutthayaResourceId,
  giveAmount: number,
  wantRes: AyutthayaResourceId,
  wantAmount: number
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    proposePlayerTrade(
      state,
      playerId,
      giveRes,
      giveAmount,
      wantRes,
      wantAmount
    )
  );
}

export async function submitAyutthayaRespondTrade(
  roomId: string,
  players: FirestorePlayer[],
  responderId: string,
  decision: 'accept' | 'decline' | 'cancel'
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    respondToPlayerTrade(state, responderId, decision)
  );
}

export async function submitAyutthayaEndTurn(
  roomId: string,
  players: FirestorePlayer[],
  playerId: string
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    endAyutthayaTurn(state, playerId)
  );
}

export async function stepAyutthayaBotTurn(
  roomId: string,
  players: FirestorePlayer[],
  botPlayerId: string
): Promise<void> {
  await applyAyutthayaStateMutator(roomId, players, (state) =>
    executeNextAyutthayaBotStep(state, botPlayerId)
  );
}

export async function resetAyutthayaToLobby(roomId: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = {
        id: snap.id,
        ...(snap.data() as Omit<FirestoreRoom, 'id'>),
      };
      const current = getAyutthayaStateFromRoom(room);
      const newSeed = Math.floor(Math.random() * 9000000) + 1000000;
      const lobbyState = buildDefaultLobbyAyutthayaState(
        current.roundNumber || 1,
        newSeed,
        current.targetPrestige || 10
      );

      tx.update(roomRef, {
        status: 'lobby',
        winnerTeam: 'in_progress',
        gameState: lobbyState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function touchAyutthayaRoom(roomId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), buildRoomActivityTimestamps());
  } catch {
    // Best-effort heartbeat
  }
}
