import { doc, runTransaction } from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import { resolveDeadLastVotes } from '../../../utils/deadLastEngine';

/**
 * Player privately locks in their target Color Card OR 'AMBUSH'.
 * Strictly guards room phase (`dl_collusion`), voter liveness, and target validity inside a lightweight 2-doc transaction.
 * Auto-reveal is coordinated reactively by iPad/Host via live snapshots (zero extra `getDocs` scans per vote).
 */
export async function submitDeadLastVote(
  roomId: string,
  playerId: string,
  targetIdOrAmbush: string
): Promise<void> {
  await ensureAuthUser();
  try {
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomId);
      const playerRef = doc(db, 'rooms', roomId, 'players', playerId);
      const [roomSnap, playerSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(playerRef),
      ]);
      if (!roomSnap.exists() || !playerSnap.exists()) return;

      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dl_collusion') return;

      const aliveIds = room.dlAliveIds || [];
      if (!aliveIds.includes(playerId)) return;

      const isValidTarget =
        targetIdOrAmbush === 'AMBUSH' ||
        (targetIdOrAmbush !== playerId && aliveIds.includes(targetIdOrAmbush));
      if (!isValidTarget) return;

      const currentPlayer = playerSnap.data() as FirestorePlayer;
      if (currentPlayer.dlVoteTargetId === targetIdOrAmbush) return;

      tx.update(playerRef, {
        dlVoteTargetId: targetIdOrAmbush,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * Reveals all submitted votes simultaneously inside an atomic transaction.
 * Reads ONLY living players via `tx.get` (zero extra `getDocs` collection scan).
 */
export async function revealDeadLastVotes(roomId: string): Promise<void> {
  await ensureAuthUser();
  try {
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dl_collusion') return;

      const aliveIds = room.dlAliveIds || [];
      const playerNames: Record<string, string> = {};
      const submittedVotes: Record<string, string> = {};

      const playerSnaps = await Promise.all(
        aliveIds.map((pid) => tx.get(doc(db, 'rooms', roomId, 'players', pid)))
      );

      playerSnaps.forEach((pSnap, idx) => {
        const pid = aliveIds[idx];
        if (pSnap.exists()) {
          const pData = pSnap.data() as FirestorePlayer;
          playerNames[pid] = pData.name;
          if (pData.dlVoteTargetId) {
            submittedVotes[pid] = pData.dlVoteTargetId;
          }
        }
      });

      const res = resolveDeadLastVotes(aliveIds, submittedVotes, playerNames);

      // Mark eliminated players
      for (const elim of res.eliminated) {
        tx.update(doc(db, 'rooms', roomId, 'players', elim.playerId), {
          dlAlive: false,
        });
      }

      const liveSurvivorSet = new Set(res.survivorsBeforeRevenge);
      const pendingAmbushers = res.successfulAmbushers
        .map((a) => ({
          ...a,
          voterIds: a.voterIds.filter((vid) => liveSurvivorSet.has(vid)),
        }))
        .filter((a) => a.voterIds.length > 0);
      const hasPendingRevenge = pendingAmbushers.length > 0;
      const nextStatus = hasPendingRevenge
        ? 'dl_ambush_revenge'
        : 'dl_vote_reveal';

      tx.update(roomRef, {
        status: nextStatus,
        dlPhaseDeadline: null,
        dlAliveIds: res.survivorsBeforeRevenge,
        dlTurnStartAliveIds: aliveIds,
        dlPendingAmbushers: pendingAmbushers,
        dlLastVoteResult: {
          turnNumber: room.dlVoteTurnNumber || 1,
          votes: res.votes,
          tally: res.tally,
          topVoteCount: res.topVoteCount,
          targetIds: res.targetIds,
          eliminated: res.eliminated,
          summaryTh: res.summaryTh,
        },
        dlLastEvent: {
          id: `dl_rev_${Date.now()}`,
          type: hasPendingRevenge ? 'ambush_success' : 'vote_reveal',
          summaryTh: res.summaryTh,
          timestamp: new Date().toISOString(),
        },
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * Called by a surviving Ambusher to pick 1 living player who voted for them to eliminate in revenge.
 * Strictly validates that `victimId` is in `myEntry.voterIds` and still alive.
 */
export async function executeDeadLastAmbushRevenge(
  roomId: string,
  ambusherId: string,
  victimId: string
): Promise<void> {
  await ensureAuthUser();
  try {
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dl_ambush_revenge') return;

      const pending = room.dlPendingAmbushers || [];
      const myEntry = pending.find((a) => a.ambusherId === ambusherId);
      if (!myEntry) return;

      const currentAlive = room.dlAliveIds || [];
      const eligibleVoters = myEntry.voterIds.filter((vid) =>
        currentAlive.includes(vid)
      );
      if (!eligibleVoters.includes(victimId)) return;

      const nextAlive = currentAlive.filter((id) => id !== victimId);
      const remainingPending = pending
        .filter((a) => a.ambusherId !== ambusherId)
        .map((a) => ({
          ...a,
          voterIds: a.voterIds.filter((vid) => nextAlive.includes(vid)),
        }))
        .filter((a) => a.voterIds.length > 0);

      const [ambSnap, vicSnap] = await Promise.all([
        tx.get(doc(db, 'rooms', roomId, 'players', ambusherId)),
        tx.get(doc(db, 'rooms', roomId, 'players', victimId)),
      ]);
      const ambName = ambSnap.exists()
        ? (ambSnap.data() as FirestorePlayer).name
        : 'ผู้ซุ่มโจมตี';
      const vicName = vicSnap.exists()
        ? (vicSnap.data() as FirestorePlayer).name
        : 'เป้าหมาย';

      tx.update(doc(db, 'rooms', roomId, 'players', victimId), {
        dlAlive: false,
      });

      const lastVote = room.dlLastVoteResult;
      const existingEliminated = lastVote?.eliminated || [];
      const alreadyRecorded = existingEliminated.some(
        (e) => e.playerId === victimId && e.reason === 'ambush_revenge'
      );
      const updatedEliminated = alreadyRecorded
        ? existingEliminated
        : [
            ...existingEliminated,
            { playerId: victimId, reason: 'ambush_revenge' as const },
          ];
      const revengeMsg = `${ambName} สวนกลับ AMBUSH กำจัด ${vicName} ออกจากรอบทันที!`;
      const combinedSummary =
        lastVote?.summaryTh && lastVote.summaryTh.includes('สวนกลับ AMBUSH')
          ? `${lastVote.summaryTh} · ${revengeMsg}`
          : revengeMsg;

      tx.update(roomRef, {
        status:
          remainingPending.length > 0 ? 'dl_ambush_revenge' : 'dl_vote_reveal',
        dlAliveIds: nextAlive,
        dlPendingAmbushers: remainingPending,
        ...(lastVote
          ? {
              dlLastVoteResult: {
                ...lastVote,
                eliminated: updatedEliminated,
                summaryTh: combinedSummary,
              },
            }
          : {}),
        dlLastEvent: {
          id: `dl_revenge_${Date.now()}`,
          type: 'ambush_revenge',
          summaryTh: revengeMsg,
          timestamp: new Date().toISOString(),
        },
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
