import {
  doc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  writeBatch,
  runTransaction,
} from 'firebase/firestore';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../config';
import { FirestoreRoom, FirestorePlayer, PlayerRoleCard } from './types';
import {
  buildRoomActivityTimestamps,
  ensureMinimumPlayersWithBots,
} from './roomHelpers';
import { recordGameEloUpdates } from './leaderboardService';

/**
 * In Detective Club, friends pulled into the table (`isFriendSeat: true`)
 * play on their own phones alongside the host. ONLY practice bots (`bot_*`)
 * are automated by the system.
 */
export function isDetectiveBotPlayer(player: { id: string }): boolean {
  return player.id.startsWith('bot_');
}

/**
 * Helper: Build turn order starting with the Active Player (Informer) at index 0,
 * followed by the remaining players in a randomized table order.
 */
function buildDetectiveTurnOrder(
  players: FirestorePlayer[],
  activePlayerId: string
): string[] {
  const others = players
    .filter((p) => p.id !== activePlayerId)
    .map((p) => p.id)
    .sort(() => Math.random() - 0.5);
  return [activePlayerId, ...others];
}

/**
 * Helper: Auto-advance ONLY through practice bot seats (`bot_*`) in dcTurnOrderIds
 * and filter out any disconnected/left players so human players & pulled friends
 * never get skipped or stuck waiting.
 */
function resolveNextHumanCardTurn(
  turnOrderIds: string[],
  initialPlacedIds: string[],
  players: FirestorePlayer[]
): { placedIds: string[]; nextTurnIndex: number; allPlaced: boolean } {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const activeOrderIds = turnOrderIds.filter((id) => playerMap.has(id));
  const placedSet = new Set(initialPlacedIds.filter((id) => playerMap.has(id)));

  let nextIdx = activeOrderIds.findIndex((id) => !placedSet.has(id));
  while (nextIdx !== -1 && nextIdx < activeOrderIds.length) {
    const candidateId = activeOrderIds[nextIdx];
    const candidatePlayer = playerMap.get(candidateId);
    if (candidatePlayer && isDetectiveBotPlayer(candidatePlayer)) {
      placedSet.add(candidateId);
      nextIdx = activeOrderIds.findIndex((id) => !placedSet.has(id));
    } else {
      break;
    }
  }

  const placedIds = Array.from(placedSet);
  const allPlaced =
    activeOrderIds.length > 0 &&
    activeOrderIds.every((id) => placedSet.has(id));

  return {
    placedIds,
    nextTurnIndex: allPlaced ? Math.max(0, activeOrderIds.length - 1) : Math.max(0, nextIdx),
    allPlaced,
  };
}

/**
 * Syncs Host's selected discussion duration (60 / 90 / 120s) to the Lobby room
 * so all players see the exact same setting in real time.
 */
export async function updateDetectiveClubLobbySettings(
  roomId: string,
  discussionDurationSeconds: number
): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await updateDoc(roomRef, {
      dcDiscussionDurationSeconds: discussionDurationSeconds,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * STEP 1: Start Detective Club Game
 * - Ensures minimum 4 players (fills with bots if needed)
 * - Elects Active Player from ALL non-bot human players (including pulled friends)
 * - Elects 1 Conspirator secretly from the remaining players (prioritizing humans if >= 2 humans)
 * - Designates remaining players as Detectives
 * - Builds turn order with Active Player first
 * - Advances room status to 'dc_word_entry'
 */
export async function startDetectiveClubGame(
  roomId: string,
  discussionDurationSeconds: number = 90
): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) throw new Error('Room not found');

    const players = await ensureMinimumPlayersWithBots(roomId, 4);

    const humanPlayers = players.filter((p) => !isDetectiveBotPlayer(p));
    const activePool = humanPlayers.length > 0 ? humanPlayers : players;
    const shuffledActivePool = [...activePool].sort(() => Math.random() - 0.5);
    const activePlayer = shuffledActivePool[0];

    const otherHumanPlayers = humanPlayers.filter((p) => p.id !== activePlayer.id);
    const otherPlayers = players.filter((p) => p.id !== activePlayer.id);
    const conspiratorPool =
      otherHumanPlayers.length > 0 ? otherHumanPlayers : otherPlayers;
    const conspirator =
      conspiratorPool[Math.floor(Math.random() * conspiratorPool.length)];

    const turnOrderIds = buildDetectiveTurnOrder(players, activePlayer.id);

    const batch = writeBatch(db);

    batch.update(roomRef, {
      status: 'dc_word_entry',
      dcActivePlayerId: activePlayer.id,
      dcConspiratorId: conspirator.id,
      dcActiveHistoryIds: [activePlayer.id],
      dcSecretWord: '',
      dcRoundNumber: 1,
      dcCardRound: 1,
      dcTurnOrderIds: turnOrderIds,
      dcTurnIndex: 0,
      dcCardPlacedPlayerIds: [],
      dcSpeakerIndex: 0,
      dcDiscussionDurationSeconds: discussionDurationSeconds,
      dcDiscussionDeadline: '',
      dcVotes: {},
      dcScores: {},
      dcMatchWinnerIds: [],
      dcMatchWinnerNames: [],
      winnerTeam: 'in_progress',
      ...buildRoomActivityTimestamps(),
    });

    for (const p of players) {
      const playerRef = doc(db, 'rooms', roomId, 'players', p.id);
      let role: PlayerRoleCard = 'dc_detective';
      if (p.id === activePlayer.id) role = 'dc_active_player';
      else if (p.id === conspirator.id) role = 'dc_conspirator';

      batch.update(playerRef, {
        role,
        dcNotebookWord: '',
        dcVoteTargetId: '',
        dcTotalScore: 0,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * Disconnect Recovery: If Active Player leaves or loses connection during dc_word_entry,
 * Host can reassign Active Player to another human at the table without resetting match scores.
 */
export async function reassignDetectiveClubActivePlayer(
  roomId: string,
  preferredPlayerId?: string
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

    const humanPlayers = players.filter(
      (p) => !isDetectiveBotPlayer(p) && p.id !== room.dcActivePlayerId
    );
    const fallbackPlayers = players.filter(
      (p) => p.id !== room.dcActivePlayerId
    );
    const candidatePool =
      humanPlayers.length > 0 ? humanPlayers : fallbackPlayers;
    if (candidatePool.length === 0) {
      throw new Error('ไม่มีผู้เล่นอื่นในห้องให้สลับเป็นผู้ตั้งโจทย์');
    }

    const nextActive =
      (preferredPlayerId &&
        candidatePool.find((p) => p.id === preferredPlayerId)) ||
      candidatePool[0];

    const otherHumans = players.filter(
      (p) => !isDetectiveBotPlayer(p) && p.id !== nextActive.id
    );
    const otherAll = players.filter((p) => p.id !== nextActive.id);
    const conspiratorPool = otherHumans.length > 0 ? otherHumans : otherAll;
    const nextConspirator =
      conspiratorPool[Math.floor(Math.random() * conspiratorPool.length)];

    const historySet = new Set(room.dcActiveHistoryIds || []);
    historySet.add(nextActive.id);

    const turnOrderIds = buildDetectiveTurnOrder(players, nextActive.id);
    const batch = writeBatch(db);

    batch.update(roomRef, {
      status: 'dc_word_entry',
      dcActivePlayerId: nextActive.id,
      dcConspiratorId: nextConspirator.id,
      dcActiveHistoryIds: Array.from(historySet),
      dcSecretWord: '',
      dcCardRound: 1,
      dcTurnOrderIds: turnOrderIds,
      dcTurnIndex: 0,
      dcCardPlacedPlayerIds: [],
      dcSpeakerIndex: 0,
      dcDiscussionDeadline: '',
      dcVotes: {},
      ...buildRoomActivityTimestamps(),
    });

    for (const p of players) {
      const playerRef = doc(db, 'rooms', roomId, 'players', p.id);
      let role: PlayerRoleCard = 'dc_detective';
      if (p.id === nextActive.id) role = 'dc_active_player';
      else if (p.id === nextConspirator.id) role = 'dc_conspirator';

      batch.update(playerRef, {
        role,
        dcNotebookWord: '',
        dcVoteTargetId: '',
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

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
    if (!turnOrderIds.includes(activePlayerId) && playerIdsSet.has(activePlayerId)) {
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
        const deadlineIso = new Date(Date.now() + durationSec * 1000).toISOString();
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
      const deadlineIso = new Date(Date.now() + durationSec * 1000).toISOString();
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
      const currentScores: Record<string, number> = { ...(room.dcScores || {}) };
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

/**
 * STEP 6A: Next Round of Detective Club
 * Rotates Active Player to the next human player (including pulled friends) who hasn't gone yet
 */
export async function rematchDetectiveClubGame(roomId: string): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) throw new Error('Room not found');
    const room = roomSnap.data() as FirestoreRoom;

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const players: FirestorePlayer[] = playersSnap.docs
      .map((d) => ({
        id: d.id,
        ...d.data(),
      } as FirestorePlayer))
      .sort((a, b) =>
        (a.joinedAt || '').localeCompare(b.joinedAt || '')
      );

    const humanPlayers = players.filter((p) => !isDetectiveBotPlayer(p));
    const activePool = humanPlayers.length > 0 ? humanPlayers : players;

    const prevHistory = new Set(room.dcActiveHistoryIds || []);
    if (room.dcActivePlayerId) {
      prevHistory.add(room.dcActivePlayerId);
    }

    const unplayedHumans = activePool.filter((p) => !prevHistory.has(p.id));
    let nextActivePlayer: FirestorePlayer;
    let nextHistoryIds: string[];

    if (unplayedHumans.length > 0) {
      nextActivePlayer = unplayedHumans[0];
      nextHistoryIds = [...Array.from(prevHistory), nextActivePlayer.id];
    } else {
      const currentIndex = activePool.findIndex(
        (p) => p.id === room.dcActivePlayerId
      );
      const nextActiveIndex = (currentIndex + 1) % activePool.length;
      nextActivePlayer = activePool[nextActiveIndex];
      nextHistoryIds = [nextActivePlayer.id];
    }

    const otherHumans = humanPlayers.filter((p) => p.id !== nextActivePlayer.id);
    const otherAll = players.filter((p) => p.id !== nextActivePlayer.id);
    const conspiratorPool = otherHumans.length > 0 ? otherHumans : otherAll;
    const nextConspirator =
      conspiratorPool[Math.floor(Math.random() * conspiratorPool.length)];

    const turnOrderIds = buildDetectiveTurnOrder(players, nextActivePlayer.id);

    const batch = writeBatch(db);

    batch.update(roomRef, {
      status: 'dc_word_entry',
      dcActivePlayerId: nextActivePlayer.id,
      dcConspiratorId: nextConspirator.id,
      dcActiveHistoryIds: nextHistoryIds,
      dcSecretWord: '',
      dcRoundNumber: (room.dcRoundNumber || 1) + 1,
      dcCardRound: 1,
      dcTurnOrderIds: turnOrderIds,
      dcTurnIndex: 0,
      dcCardPlacedPlayerIds: [],
      dcSpeakerIndex: 0,
      dcDiscussionDeadline: '',
      dcVotes: {},
      winnerTeam: 'in_progress',
      ...buildRoomActivityTimestamps(),
    });

    for (const p of players) {
      const playerRef = doc(db, 'rooms', roomId, 'players', p.id);
      let role: PlayerRoleCard = 'dc_detective';
      if (p.id === nextActivePlayer.id) role = 'dc_active_player';
      else if (p.id === nextConspirator.id) role = 'dc_conspirator';

      batch.update(playerRef, {
        role,
        dcNotebookWord: '',
        dcVoteTargetId: '',
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * STEP 6B: Finish Full Match, Crown Table Champion(s), and Record Delayed ELO Updates Once
 */
export async function finishDetectiveClubMatch(roomId: string): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) throw new Error('Room not found');
    const room = roomSnap.data() as FirestoreRoom;
    if (room.status === 'dc_match_over') return;

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const players = playersSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as FirestorePlayer[];

    const scores = room.dcScores || {};
    const maxScore = Math.max(
      0,
      ...players.map((p) => scores[p.id] ?? p.dcTotalScore ?? 0)
    );
    const winners = players.filter(
      (p) => (scores[p.id] ?? p.dcTotalScore ?? 0) === maxScore
    );
    const winnerIds = winners.map((w) => w.id);
    const winnerNames = winners.map((w) => w.name);

    await updateDoc(roomRef, {
      status: 'dc_match_over',
      dcMatchWinnerIds: winnerIds,
      dcMatchWinnerNames: winnerNames,
      winnerTeam: 'detectives',
      ...buildRoomActivityTimestamps(),
    });

    await recordGameEloUpdates(
      players,
      'สมาคมนักสืบ (Detective Club)',
      (player) => winnerIds.includes(player.id)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * STEP 6C: Start a Brand-New Match from dc_match_over (Resets VP to 0)
 */
export async function restartDetectiveClubNewMatch(
  roomId: string,
  discussionDurationSeconds: number = 90
): Promise<void> {
  await startDetectiveClubGame(roomId, discussionDurationSeconds);
}
