import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  writeBatch,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import {
  FirestorePlayer,
  FirestoreRoom,
  PlayerRoleCard,
} from '../types';
import {
  buildRoomActivityTimestamps,
  ensureMinimumPlayersWithBots,
} from '../roomHelpers';
import { recordGameEloUpdates } from '../leaderboardService';
import {
  buildDetectiveTurnOrder,
  isDetectiveBotPlayer,
} from './detectiveClubHelpers';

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

    const otherHumanPlayers = humanPlayers.filter(
      (p) => p.id !== activePlayer.id
    );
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
      .map(
        (d) =>
          ({
            id: d.id,
            ...d.data(),
          }) as FirestorePlayer
      )
      .sort((a, b) => (a.joinedAt || '').localeCompare(b.joinedAt || ''));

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

    const otherHumans = humanPlayers.filter(
      (p) => p.id !== nextActivePlayer.id
    );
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
