import {
  collection,
  doc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../config';
import { FirestorePlayer, FirestoreRoom } from './types';
import { buildRoomActivityTimestamps } from './roomHelpers';
import { recordGameEloUpdates } from './leaderboardService';
import {
  DEAD_LAST_COLORS,
  DeadLastCollusionDuration,
  DeadLastShowdownChoice,
  buildShuffledGoldDeck,
  drawGoldBars,
  getDeadLastTargetScore,
} from '../../data/deadLastData';
import {
  evaluateDeadLastVictory,
  resolveDeadLastShowdown,
  resolveDeadLastVotes,
} from '../../utils/deadLastEngine';

function computeDeadlineIso(seconds: number): string | null {
  if (!seconds || seconds <= 0) return null;
  return new Date(Date.now() + seconds * 1000).toISOString();
}

export async function registerDeadLastIpadBoard(roomId: string): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      dlIpadConnected: true,
      dlIpadLastSeen: new Date().toISOString(),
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
      dlSpeakerMode: mode,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

async function setupDeadLastRound(
  roomId: string,
  players: FirestorePlayer[],
  roundNumber: number,
  currentDeck: number[],
  carryoverPot: number[],
  existingScores: Record<string, number>,
  collusionDurationSeconds: DeadLastCollusionDuration,
  targetScore: number,
  assignFreshColors: boolean
): Promise<void> {
  const ordered = [...players].sort((a, b) =>
    a.joinedAt.localeCompare(b.joinedAt)
  );
  const aliveIds = ordered.map((p) => p.id);

  // Add 4 new face-down Gold Bars on top of any carryover pot (except if carryover came from No-Survivors rule where pot already has 4+ bars — we add 4 only when pot is empty or <4)
  let deck = [...currentDeck];
  let centerPot = [...carryoverPot];
  if (centerPot.length < 4) {
    const drawnRes = drawGoldBars(deck, 4);
    deck = drawnRes.remainingDeck;
    centerPot = [...centerPot, ...drawnRes.drawn];
  } else {
    // Carryover pot from Double Steal / No Survivors: per official rules, keep pot intact (or add 4 if grab+grab left 2)
    // Handled above since grab+grab leaves 2 (<4) and adds 4; double-steal / no-survivors keeps existing 4+ bars
  }

  const scores: Record<string, number> = { ...existingScores };
  const batch = writeBatch(db);

  ordered.forEach((p, idx) => {
    const colorId =
      assignFreshColors || !p.dlColorId
        ? DEAD_LAST_COLORS[idx % DEAD_LAST_COLORS.length].id
        : p.dlColorId;
    if (typeof scores[p.id] !== 'number') {
      scores[p.id] = p.dlScore ?? 0;
    }

    batch.update(doc(db, 'rooms', roomId, 'players', p.id), {
      dlColorId: colorId,
      dlAlive: true,
      dlVoteTargetId: null,
      dlShowdownChoice: null,
      dlGoldCards: assignFreshColors ? [] : p.dlGoldCards || [],
      dlScore: scores[p.id] ?? 0,
      dlLastRoundGain: 0,
    });
  });

  const nowIso = new Date().toISOString();
  batch.update(doc(db, 'rooms', roomId), {
    status: 'dl_collusion',
    winnerTeam: 'in_progress',
    dlTargetScore: targetScore,
    dlCollusionDurationSeconds: collusionDurationSeconds,
    dlRoundNumber: roundNumber,
    dlVoteTurnNumber: 1,
    dlGoldDeck: deck,
    dlCenterPot: centerPot,
    dlPhaseDeadline: computeDeadlineIso(collusionDurationSeconds),
    dlAliveIds: aliveIds,
    dlTurnStartAliveIds: aliveIds,
    dlPendingAmbushers: [],
    dlLastVoteResult: null,
    dlShowdownResult: null,
    dlRoundSummary: null,
    dlIsTiebreakerShowdown: false,
    dlScores: scores,
    dlWinnerId: '',
    dlWinnerName: '',
    dlLastEvent: {
      id: `dl_start_${roundNumber}_${Date.now()}`,
      type: 'round_start',
      summaryTh: `เริ่มรอบที่ ${roundNumber}! วางทองคำ ${centerPot.length} แท่งไว้กลางโต๊ะ เป้าหมาย ${targetScore} แต้ม!`,
      timestamp: nowIso,
    },
    ...buildRoomActivityTimestamps(),
  });

  await batch.commit();
}

export async function startDeadLastMatch(
  roomId: string,
  players: FirestorePlayer[],
  collusionDurationSeconds: DeadLastCollusionDuration = 90
): Promise<void> {
  await ensureAuthUser();
  if (players.length < 4 || players.length > 12) {
    throw new Error('Dead Last รองรับผู้เล่น 4–12 คน (สามารถเพิ่มบอทเสริมโต๊ะได้)');
  }
  try {
    const initialScores: Record<string, number> = {};
    for (const p of players) {
      initialScores[p.id] = 0;
    }
    const targetScore = getDeadLastTargetScore(players.length);
    const freshDeck = buildShuffledGoldDeck();
    await setupDeadLastRound(
      roomId,
      players,
      1,
      freshDeck,
      [],
      initialScores,
      collusionDurationSeconds,
      targetScore,
      true
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * Player privately locks in their target Color Card OR 'AMBUSH'.
 * Automatically reveals votes if every living player has now locked in.
 */
export async function submitDeadLastVote(
  roomId: string,
  playerId: string,
  targetIdOrAmbush: string
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', playerId), {
      dlVoteTargetId: targetIdOrAmbush,
    });

    // Check if all living players have voted; if so, auto-trigger reveal cleanly
    const [playersSnap] = await Promise.all([
      getDocs(collection(db, 'rooms', roomId, 'players')),
    ]);
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const alivePlayers = allPlayers.filter((p) => p.dlAlive);
    if (
      alivePlayers.length >= 3 &&
      alivePlayers.every((p) => Boolean(p.dlVoteTargetId))
    ) {
      await revealDeadLastVotes(roomId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * Reveals all submitted votes simultaneously inside an atomic transaction.
 * Computes Targets, Minority-Voter eliminations, Failed Ambushes, and Successful Ambushes.
 */
export async function revealDeadLastVotes(roomId: string): Promise<void> {
  await ensureAuthUser();
  const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);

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

      for (const p of allPlayers) {
        playerNames[p.id] = p.name;
      }
      for (const pid of aliveIds) {
        const pSnap = await tx.get(doc(db, 'rooms', roomId, 'players', pid));
        if (pSnap.exists()) {
          const pData = pSnap.data() as FirestorePlayer;
          playerNames[pid] = pData.name;
          if (pData.dlVoteTargetId) {
            submittedVotes[pid] = pData.dlVoteTargetId;
          }
        }
      }

      const res = resolveDeadLastVotes(aliveIds, submittedVotes, playerNames);

      // Mark eliminated players
      for (const elim of res.eliminated) {
        tx.update(doc(db, 'rooms', roomId, 'players', elim.playerId), {
          dlAlive: false,
        });
      }

      const hasPendingRevenge = res.successfulAmbushers.some(
        (a) => a.voterIds.length > 0
      );
      const nextStatus = hasPendingRevenge
        ? 'dl_ambush_revenge'
        : 'dl_vote_reveal';

      tx.update(roomRef, {
        status: nextStatus,
        dlPhaseDeadline: null,
        dlAliveIds: res.survivorsBeforeRevenge,
        dlTurnStartAliveIds: aliveIds,
        dlPendingAmbushers: hasPendingRevenge ? res.successfulAmbushers : [],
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
 * Called by a surviving Ambusher to pick 1 player who voted for them to eliminate in revenge.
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

      const remainingPending = pending.filter(
        (a) => a.ambusherId !== ambusherId
      );
      const currentAlive = room.dlAliveIds || [];
      const nextAlive = currentAlive.filter((id) => id !== victimId);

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
      const updatedEliminated = [
        ...(lastVote?.eliminated || []),
        { playerId: victimId, reason: 'ambush_revenge' as const },
      ];
      const revengeMsg = `${ambName} สวนกลับ AMBUSH กำจัด ${vicName} ออกจากรอบทันที!`;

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
                summaryTh: revengeMsg,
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

/**
 * Transitions from `dl_vote_reveal` to:
 * - Next vote turn (`dl_collusion`) if 3+ survive
 * - Final Showdown (`dl_showdown`) if exactly 2 survive
 * - Round End (`dl_round_end`) with Gold Bar payout if 1 or 0 survive
 */
export async function proceedAfterDeadLastVoteReveal(
  roomId: string
): Promise<void> {
  await ensureAuthUser();
  const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);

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
      const playerMap = new Map<string, FirestorePlayer>();

      for (const p of allPlayers) {
        const pSnap = await tx.get(doc(db, 'rooms', roomId, 'players', p.id));
        if (pSnap.exists()) {
          playerMap.set(p.id, pSnap.data() as FirestorePlayer);
        }
      }

      // Case A: 3+ survivors -> Next voting turn in same round
      if (aliveIds.length >= 3) {
        for (const pid of aliveIds) {
          tx.update(doc(db, 'rooms', roomId, 'players', pid), {
            dlVoteTargetId: null,
          });
        }
        const duration = room.dlCollusionDurationSeconds ?? 90;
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

      // Case B: Exactly 2 survivors -> Final Showdown!
      if (aliveIds.length === 2) {
        for (const pid of aliveIds) {
          tx.update(doc(db, 'rooms', roomId, 'players', pid), {
            dlVoteTargetId: null,
            dlShowdownChoice: null,
          });
        }
        const nameA = playerMap.get(aliveIds[0])?.name || 'ผู้รอดชีวิต 1';
        const nameB = playerMap.get(aliveIds[1])?.name || 'ผู้รอดชีวิต 2';
        tx.update(roomRef, {
          status: 'dl_showdown',
          dlPhaseDeadline: null,
          dlShowdownResult: null,
          dlLastEvent: {
            id: `dl_sd_start_${Date.now()}`,
            type: 'showdown_start',
            summaryTh: `เหลือ 2 คนสุดท้าย! ${nameA} ปะทะ ${nameB} เข้าสู่ช่วงวัดใจชิงทองคำ ${centerPot.length} แท่ง!`,
            timestamp: new Date().toISOString(),
          },
          ...buildRoomActivityTimestamps(),
        });
        return;
      }

      // Case C: 1 Sole Survivor -> Takes ALL gold bars in center pot!
      if (aliveIds.length === 1) {
        const winnerId = aliveIds[0];
        const winner = playerMap.get(winnerId);
        const gain = centerPot.reduce((sum, v) => sum + v, 0);
        const nextCards = [...(winner?.dlGoldCards || []), ...centerPot];
        const nextScore = (scores[winnerId] ?? winner?.dlScore ?? 0) + gain;
        scores[winnerId] = nextScore;

        tx.update(doc(db, 'rooms', roomId, 'players', winnerId), {
          dlGoldCards: nextCards,
          dlScore: nextScore,
          dlLastRoundGain: gain,
        });

        const summaryTh = `${winner?.name || 'ผู้รอดชีวิต'} รอดชีวิตเพียงคนเดียว! กวาดทองคำทั้ง ${centerPot.length} แท่ง (+${gain} แต้ม)!`;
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

      // Case D: 0 Survivors -> Pot stays in center; players eliminated BEFORE this fatal turn get 1 Gold Bar each!
      const consolationRecipients = allPlayers.filter(
        (p) => !turnStartAliveSet.has(p.id)
      );
      const payouts: Record<string, number[]> = {};
      for (const p of consolationRecipients) {
        const pData = playerMap.get(p.id);
        const drawnRes = drawGoldBars(deck, 1);
        deck = drawnRes.remainingDeck;
        const gain = drawnRes.drawn.reduce((s, v) => s + v, 0);
        const nextScore = (scores[p.id] ?? pData?.dlScore ?? 0) + gain;
        scores[p.id] = nextScore;
        payouts[p.id] = drawnRes.drawn;
        tx.update(doc(db, 'rooms', roomId, 'players', p.id), {
          dlGoldCards: [...(pData?.dlGoldCards || []), ...drawnRes.drawn],
          dlScore: nextScore,
          dlLastRoundGain: gain,
        });
      }

      const summaryTh =
        consolationRecipients.length > 0
          ? `ตายยกโต๊ะไม่มีผู้รอดชีวิต! ทอง ${centerPot.length} แท่งค้างไว้รอบหน้า และผู้ที่ตกรอบก่อนหน้านี้ ${consolationRecipients.length} คนได้รับทองปลอบใจคนละ 1 แท่ง!`
          : `ตายยกโต๊ะไม่มีผู้รอดชีวิต! ทอง ${centerPot.length} แท่งค้างไว้รอบหน้า!`;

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
 * Finalist privately locks in Share / Steal / Grab One & Go.
 * When both finalists have locked in, automatically resolves the Showdown payout atomically!
 */
export async function submitDeadLastShowdownChoice(
  roomId: string,
  playerId: string,
  choice: DeadLastShowdownChoice
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', playerId), {
      dlShowdownChoice: choice,
    });

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);

    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dl_showdown') return;

      const aliveIds = room.dlAliveIds || [];
      if (aliveIds.length !== 2) return;

      const [idA, idB] = aliveIds;
      const [snapA, snapB] = await Promise.all([
        tx.get(doc(db, 'rooms', roomId, 'players', idA)),
        tx.get(doc(db, 'rooms', roomId, 'players', idB)),
      ]);
      if (!snapA.exists() || !snapB.exists()) return;
      const pA = snapA.data() as FirestorePlayer;
      const pB = snapB.data() as FirestorePlayer;
      if (!pA.dlShowdownChoice || !pB.dlShowdownChoice) return;

      const playerNames: Record<string, string> = {};
      const allIds: string[] = [];
      const playerMap = new Map<string, FirestorePlayer>();
      for (const p of allPlayers) {
        allIds.push(p.id);
        playerNames[p.id] = p.name;
        playerMap.set(p.id, p);
      }
      playerMap.set(idA, pA);
      playerMap.set(idB, pB);

      const outcome = resolveDeadLastShowdown(
        idA,
        pA.dlShowdownChoice,
        idB,
        pB.dlShowdownChoice,
        room.dlCenterPot || [],
        allIds,
        room.dlGoldDeck || [],
        playerNames
      );

      const scores: Record<string, number> = { ...(room.dlScores || {}) };
      const combinedPayouts: Record<string, number[]> = {
        ...outcome.payouts,
        ...outcome.consolationPayouts,
      };

      for (const [pid, bars] of Object.entries(combinedPayouts)) {
        const gain = bars.reduce((s, v) => s + v, 0);
        const pData = playerMap.get(pid);
        const nextScore = (scores[pid] ?? pData?.dlScore ?? 0) + gain;
        scores[pid] = nextScore;
        tx.update(doc(db, 'rooms', roomId, 'players', pid), {
          dlGoldCards: [...(pData?.dlGoldCards || []), ...bars],
          dlScore: nextScore,
          dlLastRoundGain: gain,
        });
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

/**
 * Advances from `dl_round_end` to:
 * - `dl_game_over` + Leaderboard ELO update if a unique winner reached targetScore (25/24)
 * - Tie-breaker Showdown (`dl_showdown`) if 2 top leaders are tied >= targetScore
 * - Next round (`dl_collusion`) otherwise
 */
export async function advanceDeadLastNextRoundOrFinish(
  roomId: string,
  room: FirestoreRoom,
  players: FirestorePlayer[]
): Promise<void> {
  await ensureAuthUser();
  const scores = room.dlScores || {};
  const targetScore =
    room.dlTargetScore || getDeadLastTargetScore(players.length);
  const check = evaluateDeadLastVictory(scores, targetScore);

  if (check.status === 'winner' && check.winnerId) {
    const winner = players.find((p) => p.id === check.winnerId);
    const winnerName = winner?.name || 'แชมป์ทองคำ';
    await updateDoc(doc(db, 'rooms', roomId), {
      status: 'dl_game_over',
      winnerTeam: 'dl_winner',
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

    await recordGameEloUpdates(
      players,
      'Dead Last (สมคบคิดชิงทอง)',
      (p) => p.id === check.winnerId
    ).catch(() => {});
    return;
  }

  if (
    check.status === 'tiebreaker' &&
    check.tiedIds &&
    check.tiedIds.length === 2
  ) {
    const drawnRes = drawGoldBars(room.dlGoldDeck || [], 4);
    const batch = writeBatch(db);
    for (const p of players) {
      const isTied = check.tiedIds.includes(p.id);
      batch.update(doc(db, 'rooms', roomId, 'players', p.id), {
        dlAlive: isTied,
        dlVoteTargetId: null,
        dlShowdownChoice: null,
        dlLastRoundGain: 0,
      });
    }
    const nameA =
      players.find((p) => p.id === check.tiedIds?.[0])?.name || 'ผู้ชิงแชมป์ 1';
    const nameB =
      players.find((p) => p.id === check.tiedIds?.[1])?.name || 'ผู้ชิงแชมป์ 2';

    batch.update(doc(db, 'rooms', roomId), {
      status: 'dl_showdown',
      dlGoldDeck: drawnRes.remainingDeck,
      dlCenterPot: drawnRes.drawn,
      dlAliveIds: check.tiedIds,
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
    await batch.commit();
    return;
  }

  // Start next round!
  await setupDeadLastRound(
    roomId,
    players,
    (room.dlRoundNumber || 1) + 1,
    room.dlGoldDeck || buildShuffledGoldDeck(),
    room.dlCenterPot || [],
    scores,
    room.dlCollusionDurationSeconds ?? 90,
    targetScore,
    false
  );
}

export async function resetDeadLastToLobby(
  roomId: string,
  players: FirestorePlayer[]
): Promise<void> {
  await ensureAuthUser();
  try {
    const batch = writeBatch(db);
    for (const p of players) {
      batch.update(doc(db, 'rooms', roomId, 'players', p.id), {
        dlAlive: true,
        dlVoteTargetId: null,
        dlShowdownChoice: null,
        dlGoldCards: [],
        dlScore: 0,
        dlLastRoundGain: 0,
      });
    }
    batch.update(doc(db, 'rooms', roomId), {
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
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
