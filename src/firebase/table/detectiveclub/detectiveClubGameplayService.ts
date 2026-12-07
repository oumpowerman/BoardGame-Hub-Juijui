import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import {
  buildDetectiveTurnOrder,
  isDetectiveBotPlayer,
  resolveNextHumanCardTurn,
} from './detectiveClubHelpers';

/**
 * STEP 2: Active Player Submits Secret Word & Places 1st Physical Card on Table
 * - Delivers secret word to Detectives and Active Player
 * - Delivers blank notebook ('') to Conspirator
 * - Marks Active Player as having placed Card #1 (since they place it while setting the word)
 * - Auto-advances any bot seats and sets turn to the next human player for Card Round 1
 * - Transitions room status to 'dc_card_rounds'
 */
export async function submitDetectiveClubSecretWord(
  roomId: string,
  secretWord: string
): Promise<void> {
  const user = await ensureAuthUser();
  const cleanWord = secretWord.trim();
  if (!cleanWord) throw new Error('กรุณาระบุคำศัพท์ลับ');

  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) throw new Error('Room not found');
    const room = roomSnap.data() as FirestoreRoom;

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const players = playersSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as FirestorePlayer[];

    const activePlayerId = room.dcActivePlayerId || user.uid;
    const rawOrder =
      room.dcTurnOrderIds && room.dcTurnOrderIds.length > 0
        ? room.dcTurnOrderIds
        : buildDetectiveTurnOrder(players, activePlayerId);

    const playerIdsSet = new Set(players.map((p) => p.id));
    const turnOrderIds = rawOrder.filter((id) => playerIdsSet.has(id));
    if (
      !turnOrderIds.includes(activePlayerId) &&
      playerIdsSet.has(activePlayerId)
    ) {
      turnOrderIds.unshift(activePlayerId);
    }

    const { placedIds, nextTurnIndex, allPlaced } = resolveNextHumanCardTurn(
      turnOrderIds,
      [activePlayerId],
      players
    );

    const batch = writeBatch(db);

    if (allPlaced) {
      batch.update(roomRef, {
        dcSecretWord: cleanWord,
        status: 'dc_card_rounds',
        dcCardRound: 2,
        dcTurnOrderIds: turnOrderIds,
        dcCardPlacedPlayerIds: [],
        dcTurnIndex: 0,
        ...buildRoomActivityTimestamps(),
      });
    } else {
      batch.update(roomRef, {
        dcSecretWord: cleanWord,
        status: 'dc_card_rounds',
        dcCardRound: 1,
        dcTurnOrderIds: turnOrderIds,
        dcCardPlacedPlayerIds: placedIds,
        dcTurnIndex: nextTurnIndex,
        ...buildRoomActivityTimestamps(),
      });
    }

    for (const docSnap of playersSnap.docs) {
      const isConspirator = docSnap.id === room.dcConspiratorId;
      batch.update(docSnap.ref, {
        dcNotebookWord: isConspirator ? '' : cleanWord,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * STEP 3A: Player Confirms Placing Their Physical Card on the Table
 * - Uses Firestore `runTransaction` so simultaneous card confirmations never overwrite each other
 * - Auto-skips ONLY practice bot seats (`bot_*`)
 * - Removes disconnected player IDs from active turn calculation
 * - Transitions to Card Round 2 or 'dc_discussion' (with synced dcDiscussionDeadline) when complete
 */
export async function confirmDetectiveClubCardPlaced(
  roomId: string,
  playerId: string
): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const players = playersSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as FirestorePlayer[];
    const playerIdsSet = new Set(players.map((p) => p.id));

    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) throw new Error('Room not found');
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dc_card_rounds') return;

      const activePlayerId = room.dcActivePlayerId || '';
      const rawOrder =
        room.dcTurnOrderIds && room.dcTurnOrderIds.length > 0
          ? room.dcTurnOrderIds
          : buildDetectiveTurnOrder(players, activePlayerId);
      const turnOrderIds = rawOrder.filter((id) => playerIdsSet.has(id));

      const currentPlaced = (room.dcCardPlacedPlayerIds || []).filter((id) =>
        playerIdsSet.has(id)
      );
      const updatedPlaced = currentPlaced.includes(playerId)
        ? currentPlaced
        : [...currentPlaced, playerId];

      const { placedIds, nextTurnIndex, allPlaced } = resolveNextHumanCardTurn(
        turnOrderIds,
        updatedPlaced,
        players
      );

      const cardRound = room.dcCardRound || 1;

      if (!allPlaced) {
        tx.update(roomRef, {
          dcTurnOrderIds: turnOrderIds,
          dcCardPlacedPlayerIds: placedIds,
          dcTurnIndex: nextTurnIndex,
          ...buildRoomActivityTimestamps(),
        });
        return;
      }

      if (cardRound === 1) {
        const round2Initial = resolveNextHumanCardTurn(
          turnOrderIds,
          [],
          players
        );
        tx.update(roomRef, {
          dcCardRound: 2,
          dcTurnOrderIds: turnOrderIds,
          dcCardPlacedPlayerIds: round2Initial.placedIds,
          dcTurnIndex: round2Initial.nextTurnIndex,
          ...buildRoomActivityTimestamps(),
        });
      } else {
        const durationSec = room.dcDiscussionDurationSeconds || 90;
        const deadlineIso = new Date(
          Date.now() + durationSec * 1000
        ).toISOString();
        tx.update(roomRef, {
          status: 'dc_discussion',
          dcTurnOrderIds: turnOrderIds,
          dcSpeakerIndex: 0,
          dcDiscussionDeadline: deadlineIso,
          ...buildRoomActivityTimestamps(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * STEP 3B: Host / Informer Manual Override to Advance Card Placement Round
 */
export async function advanceDetectiveClubCardRound(
  roomId: string,
  targetRound: 2 | 'discussion'
): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) throw new Error('Room not found');
    const room = roomSnap.data() as FirestoreRoom;

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const players = playersSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as FirestorePlayer[];
    const playerIdsSet = new Set(players.map((p) => p.id));
    const turnOrderIds = (room.dcTurnOrderIds || []).filter((id) =>
      playerIdsSet.has(id)
    );

    if (targetRound === 2) {
      const round2Initial = resolveNextHumanCardTurn(turnOrderIds, [], players);
      await updateDoc(roomRef, {
        dcCardRound: 2,
        dcTurnOrderIds: turnOrderIds,
        dcCardPlacedPlayerIds: round2Initial.placedIds,
        dcTurnIndex: round2Initial.nextTurnIndex,
        ...buildRoomActivityTimestamps(),
      });
    } else {
      const durationSec = room.dcDiscussionDurationSeconds || 90;
      const deadlineIso = new Date(
        Date.now() + durationSec * 1000
      ).toISOString();
      await updateDoc(roomRef, {
        status: 'dc_discussion',
        dcTurnOrderIds: turnOrderIds,
        dcSpeakerIndex: 0,
        dcDiscussionDeadline: deadlineIso,
        ...buildRoomActivityTimestamps(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * STEP 3C: Advance Explanation Speaker in Discussion Phase
 */
export async function advanceDetectiveClubSpeaker(
  roomId: string,
  nextSpeakerIndex: number
): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await updateDoc(roomRef, {
      dcSpeakerIndex: nextSpeakerIndex,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * STEP 4: Start Voting Phase
 */
export async function startDetectiveClubVoting(roomId: string): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await updateDoc(roomRef, {
      status: 'dc_voting',
      dcVotes: {},
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * STEP 5: Cast Secret Accusation Vote
 * - Uses Firestore `runTransaction` so simultaneous votes NEVER overwrite each other
 * - Automatically generates votes ONLY for practice bot seats (`bot_*`)
 * - Calculates round VP according to official Detective Club rules (+3 / +5 / +4 / 0)
 * - ELO Leaderboard updates are deferred until the full match finishes (`finishDetectiveClubMatch`)
 */
export async function submitDetectiveClubVote(
  roomId: string,
  voterId: string,
  targetId: string
): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const players = playersSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as FirestorePlayer[];

    const voterDoc = doc(db, 'rooms', roomId, 'players', voterId);
    await updateDoc(voterDoc, {
      dcVoteTargetId: targetId,
    });

    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) throw new Error('Room not found');
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dc_voting') return;

      const votes: Record<string, string> = {
        ...(room.dcVotes || {}),
        [voterId]: targetId,
      };

      const requiredVoters = players.filter(
        (p) => p.id !== room.dcActivePlayerId
      );
      const conspiratorId = room.dcConspiratorId || '';

      // Auto-fill votes ONLY for practice bots (`bot_*`)
      for (const voter of requiredVoters) {
        if (!votes[voter.id] && isDetectiveBotPlayer(voter)) {
          const candidates = players.filter(
            (c) => c.id !== room.dcActivePlayerId && c.id !== voter.id
          );
          if (candidates.length > 0) {
            const canVoteConspirator = candidates.some(
              (c) => c.id === conspiratorId
            );
            const pickConspirator =
              voter.id !== conspiratorId &&
              canVoteConspirator &&
              Math.random() < 0.55;
            const chosenId = pickConspirator
              ? conspiratorId
              : candidates[Math.floor(Math.random() * candidates.length)].id;
            votes[voter.id] = chosenId;
          }
        }
      }

      const allVoted = requiredVoters.every((p) => Boolean(votes[p.id]));

      if (!allVoted) {
        tx.update(roomRef, {
          dcVotes: votes,
          ...buildRoomActivityTimestamps(),
        });
        return;
      }

      // Tally votes against Conspirator (from Detectives only)
      const conspiratorPlayer = players.find((p) => p.id === conspiratorId);
      let votesForConspirator = 0;

      for (const v of requiredVoters) {
        if (v.id !== conspiratorId && votes[v.id] === conspiratorId) {
          votesForConspirator += 1;
        }
      }

      const conspiratorCaught = votesForConspirator >= 2;
      const currentScores: Record<string, number> = {
        ...(room.dcScores || {}),
      };
      const roundPoints: Record<string, number> = {};

      // Rule 1: Every Detective who correctly voted for the Conspirator ALWAYS gets +3 VP
      for (const v of requiredVoters) {
        if (v.id === conspiratorId) continue;
        if (votes[v.id] === conspiratorId) {
          roundPoints[v.id] = 3;
          currentScores[v.id] = (currentScores[v.id] || 0) + 3;
        } else {
          roundPoints[v.id] = 0;
          currentScores[v.id] = currentScores[v.id] || 0;
        }
      }

      if (conspiratorCaught) {
        roundPoints[conspiratorId] = 0;
        currentScores[conspiratorId] = currentScores[conspiratorId] || 0;

        if (room.dcActivePlayerId) {
          roundPoints[room.dcActivePlayerId] = 0;
          currentScores[room.dcActivePlayerId] =
            currentScores[room.dcActivePlayerId] || 0;
        }
      } else {
        roundPoints[conspiratorId] = 5;
        currentScores[conspiratorId] = (currentScores[conspiratorId] || 0) + 5;

        if (room.dcActivePlayerId) {
          roundPoints[room.dcActivePlayerId] = 4;
          currentScores[room.dcActivePlayerId] =
            (currentScores[room.dcActivePlayerId] || 0) + 4;
        }
      }

      tx.update(roomRef, {
        dcVotes: votes,
        status: 'dc_scoring',
        winnerTeam: conspiratorCaught ? 'detectives' : 'conspirator',
        dcScores: currentScores,
        dcRoundSummary: {
          caught: conspiratorCaught,
          conspiratorName: conspiratorPlayer?.name || 'คนสมรู้ร่วมคิด',
          secretWord: room.dcSecretWord || '',
          pointsAwarded: roundPoints,
        },
        ...buildRoomActivityTimestamps(),
      });

      for (const p of players) {
        const pRef = doc(db, 'rooms', roomId, 'players', p.id);
        tx.update(pRef, {
          dcVoteTargetId: votes[p.id] || '',
          dcTotalScore: currentScores[p.id] || 0,
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
