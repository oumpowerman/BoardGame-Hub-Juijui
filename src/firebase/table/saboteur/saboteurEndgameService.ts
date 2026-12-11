import { doc, runTransaction, updateDoc, writeBatch } from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import { recordGameEloUpdates } from '../leaderboardService';
import { resolveSabRoleConfig } from '../../../utils/saboteurRoleConfig';
import { setupSaboteurRound } from './saboteurSetupService';

/**
 * Execute end-of-round Theft card: steal 1 gold nugget from another player who has gold > 0.
 */
export async function executeSaboteurTheft(
  roomId: string,
  thiefId: string,
  victimId: string | null // null = skip if nobody has gold
): Promise<void> {
  await ensureAuthUser();
  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomId);
    const rSnap = await tx.get(roomRef);
    if (!rSnap.exists()) return;
    const room = rSnap.data() as FirestoreRoom;
    if (room.status !== 'saboteur_round_end') return;

    const pending = [...(room.sabPendingTheftIds || [])];
    if (!pending.includes(thiefId)) return;

    const remaining = pending.filter((id) => id !== thiefId);
    const scores = { ...(room.sabGoldScores || {}) };
    const summary = room.sabRoundSummary;
    const theftLogs = [...(summary?.theftLogs || [])];

    const thiefSnap = await tx.get(
      doc(db, 'rooms', roomId, 'players', thiefId)
    );
    const thiefName = thiefSnap.exists()
      ? (thiefSnap.data() as FirestorePlayer).name
      : 'นักขโมย';

    let logEntry = `${thiefName} ไม่สามารถขโมยทองได้ (ไม่มีใครมีทอง)`;
    if (victimId && victimId !== thiefId && (scores[victimId] ?? 0) > 0) {
      const victimSnap = await tx.get(
        doc(db, 'rooms', roomId, 'players', victimId)
      );
      const victimName = victimSnap.exists()
        ? (victimSnap.data() as FirestorePlayer).name
        : 'เป้าหมาย';
      scores[victimId] = Math.max(0, (scores[victimId] ?? 0) - 1);
      scores[thiefId] = (scores[thiefId] ?? 0) + 1;
      tx.update(doc(db, 'rooms', roomId, 'players', victimId), {
        sabGold: scores[victimId],
      });
      tx.update(doc(db, 'rooms', roomId, 'players', thiefId), {
        sabGold: scores[thiefId],
        sabHasTheft: false,
      });
      logEntry = `${thiefName} ลอบขโมยทอง 1 ก้อนจาก ${victimName}!`;
    } else {
      tx.update(doc(db, 'rooms', roomId, 'players', thiefId), {
        sabHasTheft: false,
      });
    }

    theftLogs.push(logEntry);
    tx.update(roomRef, {
      sabGoldScores: scores,
      sabPendingTheftIds: remaining,
      ...(summary ? { sabRoundSummary: { ...summary, theftLogs } } : {}),
      sabLastEvent: {
        id: `evt_steal_${Date.now()}`,
        type: 'theft_steal',
        actorId: thiefId,
        actorName: thiefName,
        summaryTh: logEntry,
        timestamp: new Date().toISOString(),
      },
      ...buildRoomActivityTimestamps(),
    });
  });
}

/**
 * Advance to next round (in 3-round mode) OR finish the match and update Leaderboard ELO.
 */
export async function advanceSaboteurNextRoundOrFinish(
  roomId: string,
  room: FirestoreRoom,
  players: FirestorePlayer[]
): Promise<void> {
  await ensureAuthUser();
  const currentRound = room.sabRoundNumber || 1;
  const totalRounds = (room.sabTotalRounds || 3) as 1 | 3;

  if (currentRound < totalRounds) {
    await setupSaboteurRound(
      roomId,
      players,
      currentRound + 1,
      room.sabGoldScores || {},
      totalRounds,
      resolveSabRoleConfig(room)
    );
    return;
  }

  // Match Complete! Find top gold scorers and update Leaderboard
  const scores = room.sabGoldScores || {};
  const maxGold = Math.max(
    0,
    ...players.map((p) => scores[p.id] ?? p.sabGold ?? 0)
  );

  await updateDoc(doc(db, 'rooms', roomId), {
    status: 'saboteur_game_over',
    sabDraftSelection: null,
    ...buildRoomActivityTimestamps(),
  });

  // Update leaderboard stats for human players
  await recordGameEloUpdates(players, 'ซาโบทัว 2 (Saboteur 2)', (p) => {
    const g = scores[p.id] ?? p.sabGold ?? 0;
    return maxGold > 0 && g === maxGold;
  }).catch(() => {});
}

/**
 * Resets the entire Saboteur 2 table and all seated players back to lobby state.
 */
export async function resetSaboteurToLobby(
  roomId: string,
  players: FirestorePlayer[]
): Promise<void> {
  await ensureAuthUser();
  try {
    const batch = writeBatch(db);
    for (const p of players) {
      batch.update(doc(db, 'rooms', roomId, 'players', p.id), {
        role: null,
        roleAcknowledged: false,
        sabHand: [],
        sabBrokenTools: [],
        sabJailed: false,
        sabHasTheft: false,
        sabGold: 0,
        sabLastRoundGold: 0,
        sabPeekedGoals: {},
        sabInspectedRoles: {},
        sabRoleSwapNotice: null,
      });
    }
    batch.update(doc(db, 'rooms', roomId), {
      status: 'lobby',
      winnerTeam: 'in_progress',
      sabRoundNumber: 1,
      sabTurnOrderIds: [],
      sabTurnIndex: 0,
      sabCurrentPlayerId: '',
      sabDeck: [],
      sabDiscardCount: 0,
      sabUnusedRoles: [],
      sabBoard: {},
      sabGoldScores: {},
      sabPendingTheftIds: [],
      sabRoundSummary: null,
      sabLastEvent: null,
      sabDraftSelection: null,
      ...buildRoomActivityTimestamps(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
