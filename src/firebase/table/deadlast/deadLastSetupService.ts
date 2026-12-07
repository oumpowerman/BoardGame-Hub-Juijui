import { doc, runTransaction, updateDoc } from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import {
  DeadLastCollusionDuration,
  buildShuffledGoldDeck,
  getDeadLastTargetScore,
} from '../../../data/deadLastData';
import {
  applyDeadLastRoundInTransaction,
  normalizeCollusionDuration,
  resolveRoomPlayerIds,
} from './deadLastHelpers';

export async function registerDeadLastIpadBoard(roomId: string): Promise<void> {
  await ensureAuthUser();
  try {
    const nowIso = new Date().toISOString();
    await updateDoc(doc(db, 'rooms', roomId), {
      ipadConnected: true,
      ipadLastSeen: nowIso,
      dlIpadConnected: true,
      dlIpadLastSeen: nowIso,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateDeadLastLobbySettings(
  roomId: string,
  settings: { collusionDurationSeconds?: DeadLastCollusionDuration }
): Promise<void> {
  await ensureAuthUser();
  try {
    const payload: Record<string, unknown> = {
      ...buildRoomActivityTimestamps(),
    };
    if (
      settings.collusionDurationSeconds === 0 ||
      settings.collusionDurationSeconds === 60 ||
      settings.collusionDurationSeconds === 90 ||
      settings.collusionDurationSeconds === 120
    ) {
      payload.dlCollusionDurationSeconds = settings.collusionDurationSeconds;
    }
    await updateDoc(doc(db, 'rooms', roomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateDeadLastSpeakerMode(
  roomId: string,
  mode: 'ipad' | 'host'
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      speakerMode: mode,
      dlSpeakerMode: mode,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function startDeadLastMatch(
  roomId: string,
  players: FirestorePlayer[],
  collusionDurationSeconds: DeadLastCollusionDuration = 90
): Promise<void> {
  await ensureAuthUser();
  if (players.length < 4 || players.length > 12) {
    throw new Error(
      'Dead Last รองรับผู้เล่น 4–12 คน (สามารถเพิ่มบอทเสริมโต๊ะได้)'
    );
  }
  const playerIds = await resolveRoomPlayerIds(
    roomId,
    players.map((p) => p.id)
  );
  try {
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'lobby') return;

      const freshPlayers: FirestorePlayer[] = [];
      for (const pid of playerIds) {
        const pSnap = await tx.get(doc(db, 'rooms', roomId, 'players', pid));
        if (pSnap.exists()) {
          freshPlayers.push(pSnap.data() as FirestorePlayer);
        }
      }
      if (freshPlayers.length < 4 || freshPlayers.length > 12) return;

      const initialScores: Record<string, number> = {};
      for (const p of freshPlayers) {
        initialScores[p.id] = 0;
      }
      const targetScore = getDeadLastTargetScore(freshPlayers.length);
      const freshDeck = buildShuffledGoldDeck();

      applyDeadLastRoundInTransaction(tx, roomId, freshPlayers, {
        roundNumber: 1,
        currentDeck: freshDeck,
        carryoverPot: [],
        existingScores: initialScores,
        collusionDurationSeconds: normalizeCollusionDuration(
          collusionDurationSeconds
        ),
        targetScore,
        assignFreshColors: true,
        isTiebreaker: false,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
