import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import {
  getRandomUndercoverWordPair,
  UndercoverWordCategoryId,
  UndercoverWordPair,
} from '../../../data/undercoverWords';
import {
  FirestorePlayer,
  FirestoreRoom,
  PlayerRoleCard,
} from '../types';
import {
  ensureMinimumPlayersWithBots,
  isAutoControlledSeat,
} from '../roomHelpers';
import { getOrderedAlivePlayers } from './undercoverHelpers';
import { autoSimulateBotClue } from './undercoverGameplayService';

/**
 * U-1. Update Lobby Configuration (Mr. White toggle, category, clue timer)
 */
export async function updateUndercoverLobbySettings(
  roomId: string,
  enableMrWhite: boolean,
  category: UndercoverWordCategoryId,
  clueDurationSeconds: number = 45
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      enableMrWhite,
      undercoverCategory: category,
      clueDurationSeconds,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * U-2. Set Custom / AI Generated Word Pair into Room Lobby
 */
export async function setUndercoverWordPair(
  roomId: string,
  pair: UndercoverWordPair
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      undercoverCivilianWord: pair.civilianWord,
      undercoverSpyWord: pair.undercoverWord,
      undercoverCategoryLabel: pair.categoryLabel,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * U-3. Start Undercover Game & Deal Roles
 */
export async function startUndercoverGameAndDealRoles(
  roomId: string
): Promise<void> {
  const user = await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    const players = await ensureMinimumPlayersWithBots(roomId, 4);

    const totalPlayers = players.length;
    const enableMrWhite = roomData?.enableMrWhite ?? true;

    // Distribution:
    // 4-6 players: 1 Undercover, (1 Mr. White if enabled), rest Civilians
    // 7-10 players: 2 Undercovers, (1 Mr. White if enabled), rest Civilians
    const undercoverCount = totalPlayers >= 7 ? 2 : 1;
    const mrWhiteCount = enableMrWhite ? 1 : 0;

    const roles: PlayerRoleCard[] = [];
    for (let i = 0; i < undercoverCount; i++) {
      roles.push('undercover_spy');
    }
    for (let i = 0; i < mrWhiteCount; i++) {
      roles.push('undercover_mrwhite');
    }
    while (roles.length < totalPlayers) {
      roles.push('undercover_civilian');
    }

    // Shuffle roles
    for (let i = roles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [roles[i], roles[j]] = [roles[j], roles[i]];
    }

    // Pick Word Pair (if not already set via AI)
    let pickedPair: UndercoverWordPair;
    if (roomData?.undercoverCivilianWord && roomData?.undercoverSpyWord) {
      pickedPair = {
        id: 'preset',
        civilianWord: roomData.undercoverCivilianWord,
        undercoverWord: roomData.undercoverSpyWord,
        category:
          (roomData.undercoverCategory as UndercoverWordCategoryId) || 'all',
        categoryLabel: roomData.undercoverCategoryLabel || 'กำหนดเอง',
        hint: '',
      };
    } else {
      pickedPair = getRandomUndercoverWordPair(
        (roomData?.undercoverCategory as UndercoverWordCategoryId) || 'all'
      );
    }

    let mrWhitePlayerId = '';

    for (let i = 0; i < players.length; i++) {
      const isBotOrFriend = isAutoControlledSeat(players[i], user.uid);
      const role = roles[i];
      let assignedWord = '';

      if (role === 'undercover_civilian') {
        assignedWord = pickedPair.civilianWord;
      } else if (role === 'undercover_spy') {
        assignedWord = pickedPair.undercoverWord;
      } else if (role === 'undercover_mrwhite') {
        assignedWord = '';
        mrWhitePlayerId = players[i].id;
      }

      await updateDoc(doc(db, 'rooms', roomId, 'players', players[i].id), {
        role,
        undercoverWord: assignedWord,
        isUndercoverEliminated: false,
        roleAcknowledged: isBotOrFriend,
        currentRoundClue: '',
        cluesSubmitted: [],
        voteTargetId: '',
      });
    }

    // Randomize speaking turn order (Fisher-Yates shuffle)
    const turnOrderIds = players.map((p) => p.id);
    for (let i = turnOrderIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [turnOrderIds[i], turnOrderIds[j]] = [turnOrderIds[j], turnOrderIds[i]];
    }

    // Rule: Mr. White is NEVER placed as 1st speaker (index 0) so they can hear at least one clue first
    if (
      mrWhitePlayerId &&
      turnOrderIds.length > 1 &&
      turnOrderIds[0] === mrWhitePlayerId
    ) {
      const swapIdx = 1 + Math.floor(Math.random() * (turnOrderIds.length - 1));
      [turnOrderIds[0], turnOrderIds[swapIdx]] = [
        turnOrderIds[swapIdx],
        turnOrderIds[0],
      ];
    }

    const firstSpeakerId = turnOrderIds[0] || players[0].id;
    const duration = roomData?.clueDurationSeconds || 45;
    const deadline = new Date(Date.now() + duration * 1000).toISOString();

    await updateDoc(roomRef, {
      status: 'undercover_deal',
      undercoverCivilianWord: pickedPair.civilianWord,
      undercoverSpyWord: pickedPair.undercoverWord,
      undercoverCategoryLabel: pickedPair.categoryLabel,
      mrWhitePlayerId,
      undercoverTurnOrderIds: turnOrderIds,
      undercoverTurnIndex: 0,
      undercoverRoundNumber: 1,
      undercoverTurnPlayerId: firstSpeakerId,
      undercoverTurnDeadline: deadline,
      clueDurationSeconds: duration,
      undercoverEliminatedIds: [],
      undercoverRoundVerdictPending: false,
      undercoverLastEliminatedId: '',
      undercoverLastEliminatedName: '',
      mrWhiteGuessedWord: '',
      mrWhiteGuessSuccess: false,
      undercoverHistory: [],
      winnerTeam: 'in_progress',
      accusedPlayerId: '',
      playerCount: totalPlayers,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * U-4. Acknowledge Undercover Role (Peek Secret Word)
 */
export async function acknowledgeUndercoverRole(roomId: string): Promise<void> {
  const user = await ensureAuthUser();
  const playerRef = doc(db, 'rooms', roomId, 'players', user.uid);

  try {
    await updateDoc(playerRef, {
      roleAcknowledged: true,
    });

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const allAcknowledged = allPlayers.every(
      (p) => p.id === user.uid || p.roleAcknowledged === true
    );

    if (allAcknowledged) {
      const roomSnap = await getDoc(doc(db, 'rooms', roomId));
      const roomData = roomSnap.data() as FirestoreRoom | undefined;
      const duration = roomData?.clueDurationSeconds || 45;
      const deadline = new Date(Date.now() + duration * 1000).toISOString();

      const orderedAlive = getOrderedAlivePlayers(
        allPlayers,
        roomData?.undercoverTurnOrderIds,
        roomData?.undercoverEliminatedIds || []
      );
      const firstPlayerData = orderedAlive[0] || allPlayers[0];

      await updateDoc(doc(db, 'rooms', roomId), {
        status: 'undercover_clue',
        undercoverTurnIndex: 0,
        undercoverTurnPlayerId: firstPlayerData.id,
        undercoverTurnDeadline: deadline,
        updatedAt: new Date().toISOString(),
      });

      if (isAutoControlledSeat(firstPlayerData, user.uid)) {
        setTimeout(() => {
          void autoSimulateBotClue(roomId, firstPlayerData);
        }, 1200);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * U-4.5 Host Force Acknowledge All Roles in Undercover
 */
export async function forceAcknowledgeAllUndercoverRoles(
  roomId: string
): Promise<void> {
  const user = await ensureAuthUser();
  try {
    const [roomSnap, playersSnap] = await Promise.all([
      getDoc(doc(db, 'rooms', roomId)),
      getDocs(collection(db, 'rooms', roomId, 'players')),
    ]);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);

    for (const p of allPlayers) {
      if (!p.roleAcknowledged) {
        await updateDoc(doc(db, 'rooms', roomId, 'players', p.id), {
          roleAcknowledged: true,
        });
      }
    }

    const duration = roomData?.clueDurationSeconds || 45;
    const deadline = new Date(Date.now() + duration * 1000).toISOString();
    const orderedAlive = getOrderedAlivePlayers(
      allPlayers,
      roomData?.undercoverTurnOrderIds,
      roomData?.undercoverEliminatedIds || []
    );
    const firstPlayerData = orderedAlive[0] || allPlayers[0];
    if (!firstPlayerData) return;

    await updateDoc(doc(db, 'rooms', roomId), {
      status: 'undercover_clue',
      undercoverTurnIndex: 0,
      undercoverTurnPlayerId: firstPlayerData.id,
      undercoverTurnDeadline: deadline,
      updatedAt: new Date().toISOString(),
    });

    if (isAutoControlledSeat(firstPlayerData, user.uid)) {
      setTimeout(() => {
        void autoSimulateBotClue(roomId, firstPlayerData);
      }, 1200);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * U-10. Rematch Undercover Game
 */
export async function rematchUndercoverGame(roomId: string): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    for (const docSnap of playersSnap.docs) {
      await updateDoc(docSnap.ref, {
        role: undefined,
        undercoverWord: '',
        isUndercoverEliminated: false,
        roleAcknowledged: false,
        currentRoundClue: '',
        cluesSubmitted: [],
        voteTargetId: '',
      });
    }

    await updateDoc(roomRef, {
      status: 'lobby',
      undercoverCivilianWord: '',
      undercoverSpyWord: '',
      mrWhitePlayerId: '',
      undercoverTurnOrderIds: [],
      undercoverTurnIndex: 0,
      undercoverRoundNumber: 1,
      undercoverTurnPlayerId: '',
      undercoverEliminatedIds: [],
      undercoverRoundVerdictPending: false,
      undercoverLastEliminatedId: '',
      undercoverLastEliminatedName: '',
      mrWhiteGuessedWord: '',
      mrWhiteGuessSuccess: false,
      undercoverHistory: [],
      winnerTeam: 'in_progress',
      accusedPlayerId: '',
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
