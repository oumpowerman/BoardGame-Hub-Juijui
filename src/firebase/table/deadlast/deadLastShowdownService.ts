import { doc, runTransaction } from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import {
  DeadLastShowdownChoice,
  drawGoldBars,
} from '../../../data/deadLastData';
import { resolveDeadLastShowdown } from '../../../utils/deadLastEngine';
import {
  computeDeadlineIso,
  normalizeCollusionDuration,
  resolveRoomPlayerIds,
} from './deadLastHelpers';

/**
 * Transitions from `dl_vote_reveal` to:
 * - Next vote turn (`dl_collusion`) if 3+ survive
 * - Final Showdown (`dl_showdown`) if exactly 2 survive
 * - Round End (`dl_round_end`) with Gold Bar payout if 1 or 0 survive
 * Note: During a Tiebreaker round (`dlIsTiebreakerShowdown === true`), No-Survivors never awards consolation gold to non-tiebreaker players.
 */
export async function proceedAfterDeadLastVoteReveal(
  roomId: string,
  knownPlayerIds?: string[]
): Promise<void> {
  await ensureAuthUser();
  const playerIds = await resolveRoomPlayerIds(roomId, knownPlayerIds);

  try {
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dl_vote_reveal') return;

      const aliveIds = room.dlAliveIds || [];
      const turnStartAliveSet = new Set(room.dlTurnStartAliveIds || []);
      const centerPot = room.dlCenterPot || [];
      let deck = [...(room.dlGoldDeck || [])];
      const scores: Record<string, number> = { ...(room.dlScores || {}) };
      const isTiebreaker = Boolean(room.dlIsTiebreakerShowdown);

      // Case A: 3+ survivors -> Next voting turn in same round (only need to update alive players)
      if (aliveIds.length >= 3) {
        for (const pid of aliveIds) {
          tx.update(doc(db, 'rooms', roomId, 'players', pid), {
            dlVoteTargetId: null,
          });
        }
        const duration = normalizeCollusionDuration(
          room.dlCollusionDurationSeconds
        );
        const nextTurn = (room.dlVoteTurnNumber || 1) + 1;
        tx.update(roomRef, {
          status: 'dl_collusion',
          dlVoteTurnNumber: nextTurn,
          dlPhaseDeadline: computeDeadlineIso(duration),
          dlTurnStartAliveIds: aliveIds,
          dlLastVoteResult: null,
          ...buildRoomActivityTimestamps(),
        });
        return;
      }

      // Case B: Exactly 2 survivors -> Final Showdown (preserving tiebreaker flag if active)
      if (aliveIds.length === 2) {
        const [snapA, snapB] = await Promise.all([
          tx.get(doc(db, 'rooms', roomId, 'players', aliveIds[0])),
          tx.get(doc(db, 'rooms', roomId, 'players', aliveIds[1])),
        ]);
        for (const pid of aliveIds) {
          tx.update(doc(db, 'rooms', roomId, 'players', pid), {
            dlVoteTargetId: null,
            dlShowdownChoice: null,
          });
        }
        const nameA = snapA.exists()
          ? (snapA.data() as FirestorePlayer).name
          : 'ผู้รอดชีวิต 1';
        const nameB = snapB.exists()
          ? (snapB.data() as FirestorePlayer).name
          : 'ผู้รอดชีวิต 2';
        tx.update(roomRef, {
          status: 'dl_showdown',
          dlPhaseDeadline: null,
          dlShowdownResult: null,
          dlLastEvent: {
            id: `dl_sd_start_${Date.now()}`,
            type: 'showdown_start',
            summaryTh: isTiebreaker
              ? `ไทเบรกเกอร์เหลือ 2 คนสุดท้าย! ${nameA} ปะทะ ${nameB} ชิงแชมป์ใน Final Showdown!`
              : `เหลือ 2 คนสุดท้าย! ${nameA} ปะทะ ${nameB} เข้าสู่ช่วงวัดใจชิงทองคำ ${centerPot.length} แท่ง!`,
            timestamp: new Date().toISOString(),
          },
          ...buildRoomActivityTimestamps(),
        });
        return;
      }

      // Case C: 1 Sole Survivor -> Takes ALL gold bars in center pot!
      if (aliveIds.length === 1) {
        const winnerId = aliveIds[0];
        const winnerSnap = await tx.get(
          doc(db, 'rooms', roomId, 'players', winnerId)
        );
        const winner = winnerSnap.exists()
          ? (winnerSnap.data() as FirestorePlayer)
          : undefined;
        const gain = centerPot.reduce((sum, v) => sum + v, 0);
        const nextCards = [...(winner?.dlGoldCards || []), ...centerPot];
        const nextScore = (scores[winnerId] ?? winner?.dlScore ?? 0) + gain;
        scores[winnerId] = nextScore;

        tx.update(doc(db, 'rooms', roomId, 'players', winnerId), {
          dlGoldCards: nextCards,
          dlScore: nextScore,
          dlLastRoundGain: gain,
        });

        const summaryTh = `${
          winner?.name || 'ผู้รอดชีวิต'
        } รอดชีวิตเพียงคนเดียว! กวาดทองคำทั้ง ${centerPot.length} แท่ง (+${gain} แต้ม)!`;
        tx.update(roomRef, {
          status: 'dl_round_end',
          dlCenterPot: [],
          dlScores: scores,
          dlRoundSummary: {
            roundNumber: room.dlRoundNumber || 1,
            outcomeType: 'sole_survivor',
            payouts: { [winnerId]: centerPot },
            carryoverPotCount: 0,
            summaryTh,
          },
          dlLastEvent: {
            id: `dl_sole_${Date.now()}`,
            type: 'round_end',
            summaryTh,
            timestamp: new Date().toISOString(),
          },
          ...buildRoomActivityTimestamps(),
        });
        return;
      }

      // Case D: 0 Survivors -> Pot stays in center; in normal rounds, players eliminated BEFORE this fatal turn get 1 Gold Bar each!
      const payouts: Record<string, number[]> = {};
      let consolationCount = 0;

      if (!isTiebreaker) {
        const consolationIds = playerIds.filter(
          (pid) => !turnStartAliveSet.has(pid)
        );
        const consolationSnaps = await Promise.all(
          consolationIds.map((pid) =>
            tx.get(doc(db, 'rooms', roomId, 'players', pid))
          )
        );
        consolationSnaps.forEach((pSnap, idx) => {
          if (!pSnap.exists()) return;
          const pid = consolationIds[idx];
          const pData = pSnap.data() as FirestorePlayer;
          const drawnRes = drawGoldBars(deck, 1);
          deck = drawnRes.remainingDeck;
          const gain = drawnRes.drawn.reduce((s, v) => s + v, 0);
          const nextScore = (scores[pid] ?? pData.dlScore ?? 0) + gain;
          scores[pid] = nextScore;
          payouts[pid] = drawnRes.drawn;
          consolationCount += 1;
          tx.update(doc(db, 'rooms', roomId, 'players', pid), {
            dlGoldCards: [...(pData.dlGoldCards || []), ...drawnRes.drawn],
            dlScore: nextScore,
            dlLastRoundGain: gain,
          });
        });
      }

      const summaryTh = isTiebreaker
        ? `ตายยกกลุ่มไทเบรกเกอร์! ทอง ${centerPot.length} แท่งค้างทบไว้รอบตัดสินถัดไป (ไม่มีทองปลอบใจสำหรับคนนอกรอบตัดสิน)`
        : consolationCount > 0
        ? `ตายยกโต๊ะไม่มีผู้รอดชีวิต! ทอง ${centerPot.length} แท่งค้างทบไว้รอบหน้า และผู้ที่ตกรอบก่อนหน้านี้ ${consolationCount} คนได้รับทองปลอบใจคนละ 1 แท่ง!`
        : `ตายยกโต๊ะไม่มีผู้รอดชีวิต! ทอง ${centerPot.length} แท่งค้างทบไว้รอบหน้า!`;

      tx.update(roomRef, {
        status: 'dl_round_end',
        dlGoldDeck: deck,
        dlScores: scores,
        dlRoundSummary: {
          roundNumber: room.dlRoundNumber || 1,
          outcomeType: 'no_survivors',
          payouts,
          carryoverPotCount: centerPot.length,
          summaryTh,
        },
        dlLastEvent: {
          id: `dl_nosurv_${Date.now()}`,
          type: 'no_survivors',
          summaryTh,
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
 * Finalist privately locks in Share / Steal / Grab One & Go inside a single atomic transaction.
 * When both finalists have locked in, resolves the Showdown payout (including transactional Double-Steal consolation reads) in the same transaction.
 */
export async function submitDeadLastShowdownChoice(
  roomId: string,
  playerId: string,
  choice: DeadLastShowdownChoice,
  knownPlayerIds?: string[]
): Promise<void> {
  await ensureAuthUser();
  const allKnownIds = await resolveRoomPlayerIds(roomId, knownPlayerIds);

  try {
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dl_showdown') return;

      const aliveIds = room.dlAliveIds || [];
      if (aliveIds.length !== 2 || !aliveIds.includes(playerId)) return;

      const [idA, idB] = aliveIds;
      const [snapA, snapB] = await Promise.all([
        tx.get(doc(db, 'rooms', roomId, 'players', idA)),
        tx.get(doc(db, 'rooms', roomId, 'players', idB)),
      ]);
      if (!snapA.exists() || !snapB.exists()) return;

      const pA = snapA.data() as FirestorePlayer;
      const pB = snapB.data() as FirestorePlayer;

      const effectiveChoiceA: DeadLastShowdownChoice | null =
        playerId === idA ? choice : pA.dlShowdownChoice ?? null;
      const effectiveChoiceB: DeadLastShowdownChoice | null =
        playerId === idB ? choice : pB.dlShowdownChoice ?? null;

      const myPlayerRef = doc(db, 'rooms', roomId, 'players', playerId);

      // If only one finalist has locked so far, persist choice and wait for the other finalist
      if (!effectiveChoiceA || !effectiveChoiceB) {
        tx.update(myPlayerRef, { dlShowdownChoice: choice });
        return;
      }

      const isTiebreaker = Boolean(room.dlIsTiebreakerShowdown);
      const needsConsolationReads =
        effectiveChoiceA === 'steal' &&
        effectiveChoiceB === 'steal' &&
        !isTiebreaker;

      const playerMap = new Map<string, FirestorePlayer>([
        [idA, pA],
        [idB, pB],
      ]);
      const playerNames: Record<string, string> = {
        [idA]: pA.name,
        [idB]: pB.name,
      };
      const allIds: string[] = [idA, idB];

      // Read all non-finalist players INSIDE the transaction BEFORE any writes when Double Steal pays consolation gold
      if (needsConsolationReads) {
        const otherIds = allKnownIds.filter((id) => id !== idA && id !== idB);
        const otherSnaps = await Promise.all(
          otherIds.map((oid) => tx.get(doc(db, 'rooms', roomId, 'players', oid)))
        );
        otherSnaps.forEach((snap, idx) => {
          if (!snap.exists()) return;
          const oid = otherIds[idx];
          const pData = snap.data() as FirestorePlayer;
          allIds.push(oid);
          playerNames[oid] = pData.name;
          playerMap.set(oid, pData);
        });
      }

      // All reads complete — now apply all writes atomically (strictly 1 tx.update per player doc)
      const outcome = resolveDeadLastShowdown(
        idA,
        effectiveChoiceA,
        idB,
        effectiveChoiceB,
        room.dlCenterPot || [],
        allIds,
        room.dlGoldDeck || [],
        playerNames,
        isTiebreaker
      );

      const scores: Record<string, number> = { ...(room.dlScores || {}) };
      const combinedPayouts: Record<string, number[]> = {
        ...outcome.payouts,
        ...outcome.consolationPayouts,
      };

      let updatedSubmittingPlayer = false;
      for (const [pid, bars] of Object.entries(combinedPayouts)) {
        const gain = bars.reduce((s, v) => s + v, 0);
        const pData = playerMap.get(pid);
        const nextScore = (scores[pid] ?? pData?.dlScore ?? 0) + gain;
        scores[pid] = nextScore;
        const playerPatch: Record<string, unknown> = {
          dlGoldCards: [...(pData?.dlGoldCards || []), ...bars],
          dlScore: nextScore,
          dlLastRoundGain: gain,
        };
        if (pid === playerId) {
          playerPatch.dlShowdownChoice = choice;
          updatedSubmittingPlayer = true;
        }
        tx.update(doc(db, 'rooms', roomId, 'players', pid), playerPatch);
      }

      if (!updatedSubmittingPlayer) {
        tx.update(myPlayerRef, { dlShowdownChoice: choice });
      }

      tx.update(roomRef, {
        status: 'dl_round_end',
        dlGoldDeck: outcome.remainingDeck,
        dlCenterPot: outcome.remainingCenterPot,
        dlScores: scores,
        dlShowdownResult: {
          finalistAId: outcome.finalistAId,
          choiceA: outcome.choiceA,
          finalistBId: outcome.finalistBId,
          choiceB: outcome.choiceB,
          payouts: outcome.payouts,
          consolationPayouts: outcome.consolationPayouts,
          isDoubleSteal: outcome.isDoubleSteal,
          summaryTh: outcome.summaryTh,
        },
        dlRoundSummary: {
          roundNumber: room.dlRoundNumber || 1,
          outcomeType: 'showdown',
          payouts: combinedPayouts,
          carryoverPotCount: outcome.remainingCenterPot.length,
          summaryTh: outcome.summaryTh,
        },
        dlLastEvent: {
          id: `dl_sd_res_${Date.now()}`,
          type: outcome.isDoubleSteal ? 'double_steal' : 'showdown_reveal',
          summaryTh: outcome.summaryTh,
          timestamp: new Date().toISOString(),
        },
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
