import {
  collection,
  doc,
  getDocs,
  runTransaction,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../../config';
import {
  AvalonTeamVoteRecord,
  FirestorePlayer,
  FirestoreRoom,
} from '../types';
import {
  buildRoomActivityTimestamps,
  isAutoControlledSeat,
} from '../roomHelpers';
import { recordGameEloUpdates } from '../leaderboardService';
import {
  getAvalonWinningPlayerIds,
  isAvalonEvilRole,
} from './avalonHelpers';

const MAX_VOTE_HISTORY_ENTRIES = 25;

/**
 * A-3.9. Leader Live Draft Selection Preview (Real-time token placement before submitting)
 */
export async function updateAvalonDraftTeam(
  roomId: string,
  draftTeamIds: string[]
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as FirestoreRoom;

      if (room.status !== 'avalon_team_selection') {
        return;
      }

      tx.update(roomRef, {
        avalonProposedTeamIds: draftTeamIds,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * A-4. Leader Proposes Quest Team (Atomic idempotency guard)
 */
export async function proposeAvalonTeam(
  roomId: string,
  proposedTeamIds: string[]
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) throw new Error('Room not found');
      const room = roomSnap.data() as FirestoreRoom;

      if (room.status !== 'avalon_team_selection') {
        return;
      }

      tx.update(roomRef, {
        avalonProposedTeamIds: proposedTeamIds,
        avalonTeamVotes: {},
        status: 'avalon_team_vote',
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

function chooseBotTeamVote(
  bot: FirestorePlayer,
  proposedTeamIds: string[],
  players: FirestorePlayer[],
  rejectedCount: number
): 'approve' | 'reject' {
  // On attempt #5, Good bots strongly prefer approving to avoid instant 5-reject loss
  if (rejectedCount >= 4 && !isAvalonEvilRole(bot.role)) {
    return 'approve';
  }
  if (proposedTeamIds.includes(bot.id)) {
    return 'approve';
  }
  if (isAvalonEvilRole(bot.role)) {
    const teamHasEvil = players.some(
      (p) => proposedTeamIds.includes(p.id) && isAvalonEvilRole(p.role)
    );
    return teamHasEvil
      ? Math.random() < 0.85
        ? 'approve'
        : 'reject'
      : Math.random() < 0.45
      ? 'approve'
      : 'reject';
  }
  return Math.random() < 0.78 ? 'approve' : 'reject';
}

async function applyTeamVotesTransaction(
  roomId: string,
  humanVote?: { voterId: string; choice: 'approve' | 'reject' }
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);

  const playersSnap = await getDocs(
    collection(db, 'rooms', roomId, 'players')
  );
  const players = playersSnap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  })) as FirestorePlayer[];

  await runTransaction(db, async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) throw new Error('Room not found');
    const room = roomSnap.data() as FirestoreRoom;

    if (room.status !== 'avalon_team_vote') {
      return;
    }

    const hostUid = room.hostId || humanVote?.voterId || '';
    const votes: Record<string, 'approve' | 'reject'> = {
      ...(room.avalonTeamVotes || {}),
    };

    const playerVoteUpdates: Array<{
      id: string;
      choice: 'approve' | 'reject';
    }> = [];

    if (humanVote) {
      votes[humanVote.voterId] = humanVote.choice;
      playerVoteUpdates.push({
        id: humanVote.voterId,
        choice: humanVote.choice,
      });
    }

    // Auto-fill votes for auto-controlled practice bots inside the same atomic write
    const proposedTeamIds = room.avalonProposedTeamIds || [];
    const currentRejected = room.avalonRejectedTeamsCount || 0;
    for (const p of players) {
      if (!votes[p.id] && isAutoControlledSeat(p, hostUid)) {
        const botChoice = chooseBotTeamVote(
          p,
          proposedTeamIds,
          players,
          currentRejected
        );
        votes[p.id] = botChoice;
        playerVoteUpdates.push({ id: p.id, choice: botChoice });
      }
    }

    for (const upd of playerVoteUpdates) {
      tx.update(doc(db, 'rooms', roomId, 'players', upd.id), {
        avalonTeamVoteChoice: upd.choice,
      });
    }

    const allVoted = players.every((p) => Boolean(votes[p.id]));

    if (!allVoted) {
      tx.update(roomRef, {
        avalonTeamVotes: votes,
        ...buildRoomActivityTimestamps(),
      });
      return;
    }

    // All players voted: tally approves vs rejects and enter synchronized reveal phase
    let approves = 0;
    let rejects = 0;
    for (const p of players) {
      const choice = votes[p.id];
      if (choice === 'approve') approves += 1;
      else if (choice === 'reject') rejects += 1;
    }

    const isApproved = approves > rejects;
    const nextRejectCount = isApproved ? 0 : currentRejected + 1;
    const attemptNumber = currentRejected + 1;
    const currentLeaderIndex = players.findIndex(
      (p) => p.id === room.avalonLeaderId
    );
    const nextLeaderIndex =
      currentLeaderIndex >= 0 ? (currentLeaderIndex + 1) % players.length : 0;
    const nextLeader = players[nextLeaderIndex] || players[0];
    const currentLeaderName =
      players.find((p) => p.id === room.avalonLeaderId)?.name || 'Leader';

    const historyEntry: AvalonTeamVoteRecord = {
      id: `q${room.avalonCurrentQuestIndex || 0}_a${attemptNumber}_${Date.now()}`,
      questIndex: room.avalonCurrentQuestIndex || 0,
      attemptNumber,
      leaderId: room.avalonLeaderId || '',
      leaderName: currentLeaderName,
      proposedTeamIds,
      votes,
      approves,
      rejects,
      approved: isApproved,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [
      ...(room.avalonVoteHistory || []),
      historyEntry,
    ].slice(-MAX_VOTE_HISTORY_ENTRIES);

    const pendingNextStatus:
      | 'avalon_quest_vote'
      | 'avalon_team_selection'
      | 'avalon_scoring' = isApproved
      ? 'avalon_quest_vote'
      : nextRejectCount >= 5
      ? 'avalon_scoring'
      : 'avalon_team_selection';

    tx.update(roomRef, {
      avalonTeamVotes: votes,
      avalonRejectedTeamsCount: nextRejectCount,
      avalonVoteHistory: nextHistory,
      avalonPendingNextStatus: pendingNextStatus,
      avalonPendingNextLeaderId: isApproved
        ? room.avalonLeaderId || ''
        : nextLeader?.id || '',
      status: 'avalon_team_vote_result',
      ...buildRoomActivityTimestamps(),
    });
  });
}

/**
 * A-5. Cast Vote on Proposed Team (Atomic Transaction — zero race conditions)
 */
export async function submitAvalonTeamVote(
  roomId: string,
  voterId: string,
  choice: 'approve' | 'reject'
): Promise<void> {
  try {
    await applyTeamVotesTransaction(roomId, { voterId, choice });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * A-5.1. Resolve remaining bot votes when only auto-controlled bots haven't voted yet.
 */
export async function resolveBotAvalonTeamVotes(
  roomId: string
): Promise<void> {
  try {
    await applyTeamVotesTransaction(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * A-5.5. Advance from the brief Team Vote Result reveal phase into Quest Vote,
 * next Leader selection, or 5-Reject Evil Victory (with ELO recording).
 */
export async function advanceFromAvalonVoteResult(
  roomId: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const players = playersSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as FirestorePlayer[];

    let shouldRecordFiveRejectElo = false;

    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) throw new Error('Room not found');
      const room = roomSnap.data() as FirestoreRoom;

      if (room.status !== 'avalon_team_vote_result') {
        return;
      }

      const nextStatus = room.avalonPendingNextStatus || 'avalon_team_selection';

      if (nextStatus === 'avalon_quest_vote') {
        tx.update(roomRef, {
          status: 'avalon_quest_vote',
          avalonQuestVotes: {},
          avalonPendingNextStatus: '',
          ...buildRoomActivityTimestamps(),
        });
      } else if (nextStatus === 'avalon_scoring') {
        shouldRecordFiveRejectElo = !room.avalonEloRecorded;
        tx.update(roomRef, {
          status: 'avalon_scoring',
          winnerTeam: 'evil',
          avalonWinReason:
            'ทีมถูกโหวตคัดค้านครบ 5 ครั้งติดต่อกัน — ฝ่ายปีศาจยึดครองโต๊ะกลม!',
          avalonEloRecorded: true,
          avalonPendingNextStatus: '',
          ...buildRoomActivityTimestamps(),
        });
      } else {
        const nextLeaderId =
          room.avalonPendingNextLeaderId || room.avalonLeaderId || '';
        tx.update(roomRef, {
          status: 'avalon_team_selection',
          avalonLeaderId: nextLeaderId,
          avalonProposedTeamIds: [],
          avalonTeamVotes: {},
          avalonPendingNextStatus: '',
          avalonPendingNextLeaderId: '',
          ...buildRoomActivityTimestamps(),
        });
      }
    });

    if (shouldRecordFiveRejectElo) {
      const winningIds = getAvalonWinningPlayerIds(players, 'evil');
      await recordGameEloUpdates(players, 'ศึกอัศวินโต๊ะกลม (Avalon)', (p) =>
        winningIds.includes(p.id)
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
