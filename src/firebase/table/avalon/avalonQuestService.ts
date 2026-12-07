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
import { AVALON_QUEST_MATRIX } from '../../../data/avalonRules';
import { FirestorePlayer, FirestoreRoom } from '../types';
import {
  buildRoomActivityTimestamps,
  isAutoControlledSeat,
} from '../roomHelpers';
import { recordGameEloUpdates } from '../leaderboardService';
import {
  getAvalonWinningPlayerIds,
  hasActiveMerlinAndAssassin,
  isAvalonEvilRole,
} from './avalonHelpers';

async function applyQuestVotesTransaction(
  roomId: string,
  humanVote?: { voterId: string; choice: 'success' | 'fail' }
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);

  const playersSnap = await getDocs(
    collection(db, 'rooms', roomId, 'players')
  );
  const players = playersSnap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  })) as FirestorePlayer[];

  const eloOutcome = await runTransaction<{
    winnerTeam: 'good' | 'evil';
  } | null>(db, async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) throw new Error('Room not found');
    const room = roomSnap.data() as FirestoreRoom;

    if (room.status !== 'avalon_quest_vote') {
      return null;
    }

    const hostUid = room.hostId || humanVote?.voterId || '';
    const teamIds = room.avalonProposedTeamIds || [];
    const teamMembers = players.filter((p) => teamIds.includes(p.id));

    const questVotes: Record<string, 'success' | 'fail'> = {
      ...(room.avalonQuestVotes || {}),
    };

    const playerVoteUpdates: Array<{
      id: string;
      choice: 'success' | 'fail';
    }> = [];

    if (humanVote) {
      const voter = players.find((p) => p.id === humanVote.voterId);
      // Enforce official Avalon rule: Good players CANNOT play Fail
      const enforcedChoice: 'success' | 'fail' =
        voter && !isAvalonEvilRole(voter.role) ? 'success' : humanVote.choice;
      questVotes[humanVote.voterId] = enforcedChoice;
      playerVoteUpdates.push({
        id: humanVote.voterId,
        choice: enforcedChoice,
      });
    }

    // Auto-fill quest cards for auto-controlled practice bots on the quest team
    for (const member of teamMembers) {
      if (!questVotes[member.id] && isAutoControlledSeat(member, hostUid)) {
        const isEvil = isAvalonEvilRole(member.role);
        const botChoice: 'success' | 'fail' =
          isEvil && Math.random() < 0.85 ? 'fail' : 'success';
        questVotes[member.id] = botChoice;
        playerVoteUpdates.push({ id: member.id, choice: botChoice });
      }
    }

    for (const upd of playerVoteUpdates) {
      tx.update(doc(db, 'rooms', roomId, 'players', upd.id), {
        avalonQuestVoteChoice: upd.choice,
      });
    }

    const allTeamVoted =
      teamMembers.length > 0 &&
      teamMembers.every((m) => Boolean(questVotes[m.id]));

    if (!allTeamVoted) {
      tx.update(roomRef, {
        avalonQuestVotes: questVotes,
        ...buildRoomActivityTimestamps(),
      });
      return null;
    }

    // Tally secret quest cards
    let successCount = 0;
    let failCount = 0;
    for (const member of teamMembers) {
      const val = questVotes[member.id];
      if (val === 'success') successCount += 1;
      else if (val === 'fail') failCount += 1;
    }

    const totalPlayers = Math.min(10, Math.max(5, players.length));
    const matrix = AVALON_QUEST_MATRIX[totalPlayers] || AVALON_QUEST_MATRIX[5];
    const questIdx = room.avalonCurrentQuestIndex || 0;
    const reqFails = matrix.quests[questIdx]?.requiredFails || 1;
    const questPassed = failCount < reqFails;

    const prevResults = room.avalonQuestResults || [];
    const newResults = [
      ...prevResults,
      {
        questIndex: questIdx,
        teamSize: teamMembers.length,
        successCount,
        failCount,
        passed: questPassed,
      },
    ];

    const goodWins = (room.avalonGoodWinsCount || 0) + (questPassed ? 1 : 0);
    const evilWins = (room.avalonEvilWinsCount || 0) + (!questPassed ? 1 : 0);

    const currentLeaderIndex = players.findIndex(
      (p) => p.id === room.avalonLeaderId
    );
    const nextLeaderIndex =
      currentLeaderIndex >= 0 ? (currentLeaderIndex + 1) % players.length : 0;
    const nextLeader = players[nextLeaderIndex] || players[0];

    if (goodWins >= 3) {
      // Check if both Merlin and Assassin are active; otherwise Good wins immediately
      if (hasActiveMerlinAndAssassin(players)) {
        tx.update(roomRef, {
          avalonQuestVotes: questVotes,
          avalonQuestResults: newResults,
          avalonGoodWinsCount: goodWins,
          avalonEvilWinsCount: evilWins,
          status: 'avalon_assassination',
          ...buildRoomActivityTimestamps(),
        });
        return null;
      } else {
        tx.update(roomRef, {
          avalonQuestVotes: questVotes,
          avalonQuestResults: newResults,
          avalonGoodWinsCount: goodWins,
          avalonEvilWinsCount: evilWins,
          status: 'avalon_scoring',
          winnerTeam: 'good',
          avalonWinReason:
            'ฝ่ายอัศวินทำภารกิจสำเร็จครบ 3 รอบ (ข้ามเฟสลอบสังหารเนื่องจากไม่มี Merlin หรือ Assassin ในเกม)',
          avalonEloRecorded: true,
          ...buildRoomActivityTimestamps(),
        });
        return !room.avalonEloRecorded ? { winnerTeam: 'good' } : null;
      }
    } else if (evilWins >= 3) {
      tx.update(roomRef, {
        avalonQuestVotes: questVotes,
        avalonQuestResults: newResults,
        avalonGoodWinsCount: goodWins,
        avalonEvilWinsCount: evilWins,
        status: 'avalon_scoring',
        winnerTeam: 'evil',
        avalonWinReason: 'ฝ่ายปีศาจทำลายภารกิจครบ 3 รอบ!',
        avalonEloRecorded: true,
        ...buildRoomActivityTimestamps(),
      });
      return !room.avalonEloRecorded ? { winnerTeam: 'evil' } : null;
    } else {
      tx.update(roomRef, {
        avalonQuestVotes: questVotes,
        avalonQuestResults: newResults,
        avalonGoodWinsCount: goodWins,
        avalonEvilWinsCount: evilWins,
        avalonCurrentQuestIndex: questIdx + 1,
        avalonLeaderId: nextLeader?.id || '',
        avalonProposedTeamIds: [],
        avalonTeamVotes: {},
        avalonRejectedTeamsCount: 0,
        status: 'avalon_team_selection',
        ...buildRoomActivityTimestamps(),
      });
      return null;
    }
  });

  if (eloOutcome) {
    const winningIds = getAvalonWinningPlayerIds(
      players,
      eloOutcome.winnerTeam
    );
    await recordGameEloUpdates(players, 'ศึกอัศวินโต๊ะกลม (Avalon)', (p) =>
      winningIds.includes(p.id)
    );
  }
}

/**
 * A-6. Selected Team Members Cast Secret Quest Cards (Atomic Transaction)
 */
export async function submitAvalonQuestVote(
  roomId: string,
  voterId: string,
  choice: 'success' | 'fail'
): Promise<void> {
  try {
    await applyQuestVotesTransaction(roomId, { voterId, choice });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * A-6.1. Resolve quest votes when an all-bot quest team (or remaining unvoted members)
 * consists solely of auto-controlled bots.
 */
export async function resolveBotAvalonQuestVotes(
  roomId: string
): Promise<void> {
  try {
    await applyQuestVotesTransaction(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * A-7. Assassin Attempts to Assassinate Merlin (Atomic Transaction + ELO sync)
 */
export async function submitAvalonAssassination(
  roomId: string,
  targetPlayerId: string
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

    const targetPlayer = players.find((p) => p.id === targetPlayerId);
    const isMerlin = targetPlayer?.role === 'avalon_merlin';
    const winnerTeam: 'good' | 'evil' = isMerlin ? 'evil' : 'good';

    let shouldRecordElo = false;

    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) throw new Error('Room not found');
      const room = roomSnap.data() as FirestoreRoom;

      if (room.status !== 'avalon_assassination') {
        return;
      }

      shouldRecordElo = !room.avalonEloRecorded;

      tx.update(roomRef, {
        avalonAssassinationTargetId: targetPlayerId,
        avalonAssassinationSuccess: isMerlin,
        winnerTeam,
        avalonWinReason: isMerlin
          ? `Assassin สังหาร Merlin (${targetPlayer?.name || ''}) ได้สำเร็จ!`
          : `Assassin ลอบสังหารพลาดเป้าหมาย (${targetPlayer?.name || ''}) — Merlin รอดปลอดภัย!`,
        avalonEloRecorded: true,
        status: 'avalon_scoring',
        ...buildRoomActivityTimestamps(),
      });
    });

    if (shouldRecordElo) {
      const winningIds = getAvalonWinningPlayerIds(players, winnerTeam);
      await recordGameEloUpdates(players, 'ศึกอัศวินโต๊ะกลม (Avalon)', (p) =>
        winningIds.includes(p.id)
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
