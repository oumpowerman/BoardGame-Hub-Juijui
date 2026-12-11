import { doc, runTransaction } from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import { recordGameEloUpdates } from '../leaderboardService';
import {
  DEAD_LAST_GOLD_BARS_PER_ROUND,
  buildShuffledGoldDeck,
  drawGoldBars,
  getDeadLastTargetScore,
} from '../../../data/deadLastData';
import { evaluateDeadLastVictory } from '../../../utils/deadLastEngine';
import {
  applyDeadLastRoundInTransaction,
  normalizeCollusionDuration,
  resolveRoomPlayerIds,
} from './deadLastHelpers';

/**
 * Atomically advances from `dl_round_end` inside a Firestore Transaction to prevent duplicate ELO or double round setup:
 * - `dl_game_over` + one-time Leaderboard ELO update if a unique winner reached targetScore (25/24)
 * - 2-player Tie-breaker Showdown (`dl_showdown`) if exactly 2 leaders tie >= targetScore
 * - 3+ player Tie-breaker Collusion Round (`dl_collusion`, tied leaders only) if 3+ leaders tie >= targetScore
 * - Next regular round (`dl_collusion`) stacking +4 new Gold Bars onto carryover pot otherwise
 */
export async function advanceDeadLastNextRoundOrFinish(
  roomId: string,
  _roomHint: FirestoreRoom,
  playersHint: FirestorePlayer[]
): Promise<void> {
  await ensureAuthUser();
  const playerIds = await resolveRoomPlayerIds(
    roomId,
    playersHint.map((p) => p.id)
  );

  try {
    const eloPayload = await runTransaction(
      db,
      async (
        tx
      ): Promise<{ winnerId: string; players: FirestorePlayer[] } | null> => {
        const roomRef = doc(db, 'rooms', roomId);
        const roomSnap = await tx.get(roomRef);
        if (!roomSnap.exists()) return null;
        const room = roomSnap.data() as FirestoreRoom;
        if (room.status !== 'dl_round_end') return null;

        const playerSnaps = await Promise.all(
          playerIds.map((pid) =>
            tx.get(doc(db, 'rooms', roomId, 'players', pid))
          )
        );
        const freshPlayers: FirestorePlayer[] = playerSnaps
          .filter((s) => s.exists())
          .map((s) => s.data() as FirestorePlayer);

        const scores = { ...(room.dlScores || {}) };
        for (const p of freshPlayers) {
          if (typeof scores[p.id] !== 'number') {
            scores[p.id] = p.dlScore ?? 0;
          }
        }

        const targetScore =
          room.dlTargetScore || getDeadLastTargetScore(freshPlayers.length);
        const check = evaluateDeadLastVictory(scores, targetScore);

        // 1. Unique champion reached targetScore -> Game Over + schedule ELO update once
        if (check.status === 'winner' && check.winnerId) {
          const winner = freshPlayers.find((p) => p.id === check.winnerId);
          const winnerName = winner?.name || 'แชมป์ทองคำ';
          tx.update(roomRef, {
            status: 'dl_game_over',
            winnerTeam: 'dl_winner',
            dlIsTiebreakerShowdown: false,
            dlWinnerId: check.winnerId,
            dlWinnerName: winnerName,
            dlLastEvent: {
              id: `dl_over_${Date.now()}`,
              type: 'game_over',
              summaryTh: `จบเกม! ${winnerName} คว้าชัยชนะด้วยทองคำรวม ${check.maxScore} แต้ม!`,
              timestamp: new Date().toISOString(),
            },
            ...buildRoomActivityTimestamps(),
          });
          return {
            winnerId: check.winnerId,
            players: freshPlayers,
          };
        }

        // 2. Exactly 2 top leaders tied >= targetScore -> Direct Tiebreaker Showdown
        if (
          check.status === 'tiebreaker' &&
          check.tiedIds &&
          check.tiedIds.length === 2
        ) {
          const carryoverPot = room.dlCenterPot || [];
          const drawnRes = drawGoldBars(
            room.dlGoldDeck || buildShuffledGoldDeck(),
            DEAD_LAST_GOLD_BARS_PER_ROUND
          );
          const nextPot = [...carryoverPot, ...drawnRes.drawn];

          for (const p of freshPlayers) {
            const isTied = check.tiedIds.includes(p.id);
            tx.update(doc(db, 'rooms', roomId, 'players', p.id), {
              dlAlive: isTied,
              dlVoteTargetId: null,
              dlShowdownChoice: null,
              dlLastRoundGain: 0,
            });
          }
          const nameA =
            freshPlayers.find((p) => p.id === check.tiedIds?.[0])?.name ||
            'ผู้ชิงแชมป์ 1';
          const nameB =
            freshPlayers.find((p) => p.id === check.tiedIds?.[1])?.name ||
            'ผู้ชิงแชมป์ 2';

          tx.update(roomRef, {
            status: 'dl_showdown',
            dlRoundNumber: (room.dlRoundNumber || 1) + 1,
            dlVoteTurnNumber: 1,
            dlGoldDeck: drawnRes.remainingDeck,
            dlCenterPot: nextPot,
            dlPhaseDeadline: null,
            dlAliveIds: check.tiedIds,
            dlTurnStartAliveIds: check.tiedIds,
            dlPendingAmbushers: [],
            dlLastVoteResult: null,
            dlShowdownResult: null,
            dlRoundSummary: null,
            dlIsTiebreakerShowdown: true,
            dlLastEvent: {
              id: `dl_tb_${Date.now()}`,
              type: 'showdown_start',
              summaryTh: `คะแนนนำเสมอกันที่ ${check.maxScore} แต้ม! ${nameA} ปะทะ ${nameB} ในรอบตัดสิน Final Showdown!`,
              timestamp: new Date().toISOString(),
            },
            ...buildRoomActivityTimestamps(),
          });
          return null;
        }

        // 3. 3+ top leaders tied >= targetScore -> Tiebreaker Collusion Round (ONLY tied leaders alive!)
        if (
          check.status === 'tiebreaker' &&
          check.tiedIds &&
          check.tiedIds.length >= 3
        ) {
          applyDeadLastRoundInTransaction(tx, roomId, freshPlayers, {
            roundNumber: (room.dlRoundNumber || 1) + 1,
            currentDeck: room.dlGoldDeck || buildShuffledGoldDeck(),
            carryoverPot: room.dlCenterPot || [],
            existingScores: scores,
            collusionDurationSeconds: normalizeCollusionDuration(
              room.dlCollusionDurationSeconds
            ),
            targetScore,
            assignFreshColors: false,
            eligibleAliveIds: check.tiedIds,
            isTiebreaker: true,
            tiebreakerScore: check.maxScore,
          });
          return null;
        }

        // 4. Regular next round: all players revive and +4 new Gold Bars stack onto any carryover pot
        applyDeadLastRoundInTransaction(tx, roomId, freshPlayers, {
          roundNumber: (room.dlRoundNumber || 1) + 1,
          currentDeck: room.dlGoldDeck || buildShuffledGoldDeck(),
          carryoverPot: room.dlCenterPot || [],
          existingScores: scores,
          collusionDurationSeconds: normalizeCollusionDuration(
            room.dlCollusionDurationSeconds
          ),
          targetScore,
          assignFreshColors: false,
          isTiebreaker: false,
        });
        return null;
      }
    );

    if (eloPayload) {
      const winnerToRecord = eloPayload.winnerId;
      await recordGameEloUpdates(
        eloPayload.players,
        'Dead Last (สมคบคิดชิงทอง)',
        (p) => p.id === winnerToRecord
      ).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function resetDeadLastToLobby(
  roomId: string,
  players: FirestorePlayer[]
): Promise<void> {
  await ensureAuthUser();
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
      if (room.status === 'lobby') return;

      const playerSnaps = await Promise.all(
        playerIds.map((pid) => tx.get(doc(db, 'rooms', roomId, 'players', pid)))
      );
      playerSnaps.forEach((snap, idx) => {
        if (!snap.exists()) return;
        tx.update(doc(db, 'rooms', roomId, 'players', playerIds[idx]), {
          dlAlive: true,
          dlVoteTargetId: null,
          dlShowdownChoice: null,
          dlGoldCards: [],
          dlScore: 0,
          dlLastRoundGain: 0,
        });
      });

      tx.update(roomRef, {
        status: 'lobby',
        winnerTeam: 'in_progress',
        dlRoundNumber: 0,
        dlVoteTurnNumber: 0,
        dlGoldDeck: [],
        dlCenterPot: [],
        dlPhaseDeadline: null,
        dlAliveIds: [],
        dlTurnStartAliveIds: [],
        dlPendingAmbushers: [],
        dlLastVoteResult: null,
        dlShowdownResult: null,
        dlRoundSummary: null,
        dlIsTiebreakerShowdown: false,
        dlScores: {},
        dlWinnerId: '',
        dlWinnerName: '',
        dlLastEvent: null,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
