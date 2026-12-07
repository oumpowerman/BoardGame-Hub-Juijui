import { doc, getDoc, updateDoc } from '../../../services/roomPersistenceBridge';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { generateDoraemonDeck } from '../../../data/doraemonRules';
import {
  FirestoreRoom,
  DoraemonDrawHistoryItem,
} from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';

// 5. Draw Card from the Deck (Pass & Play Turn)
export async function drawDoraemonCard(
  roomId: string
): Promise<{ cardId: string; rank: string; isSpecial: boolean } | null> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return null;
    const room = snap.data() as FirestoreRoom;

    let deck = [...(room.doraemonDeck || [])];
    if (deck.length === 0) {
      // Auto reshuffle if deck somehow ran out
      deck = generateDoraemonDeck().map((c) => c.id);
    }

    const cardId = deck.shift();
    if (!cardId) return null;

    const parts = cardId.split('-');
    const rank = parts[1] || 'A';

    const players = [...(room.doraemonPlayers || [])];
    const turnIndex = room.doraemonTurnIndex || 0;
    const activePlayer =
      players[turnIndex % (players.length || 1)] || {
        id: 'p_1',
        name: 'ผู้เล่น',
        order: 1,
      };

    // Update draw count for player
    const updatedPlayers = players.map((p) =>
      p.id === activePlayer.id
        ? { ...p, cardsDrawnCount: (p.cardsDrawnCount || 0) + 1 }
        : p
    );

    const newHistoryItem: DoraemonDrawHistoryItem = {
      cardId,
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      timestamp: new Date().toISOString(),
    };

    const updatedHistory = [
      newHistoryItem,
      ...(room.doraemonDrawHistory || []),
    ].slice(0, 52);

    const nextTurnIndex = (turnIndex + 1) % (players.length || 1);
    const nextPlayer = players[nextTurnIndex];

    const updates: Partial<FirestoreRoom> = {
      doraemonDeck: deck,
      doraemonCurrentCardId: cardId,
      doraemonDrawHistory: updatedHistory,
      doraemonPlayers: updatedPlayers,
      doraemonTurnIndex: nextTurnIndex,
      doraemonCurrentPlayerId: nextPlayer?.id || '',
      doraemonCurrentPlayerName: nextPlayer?.name || '',
      doraemonTotalDrawnCount: (room.doraemonTotalDrawnCount || 0) + 1,
      status: deck.length === 0 ? 'doraemon_game_over' : 'doraemon_playing',
      ...buildRoomActivityTimestamps(),
    };

    let isSpecial = false;

    // Handle Pinned Special Cards (J, Q, K)
    if (rank === 'J') {
      isSpecial = true;
      updates.doraemonPinnedJack = {
        playerId: activePlayer.id,
        playerName: activePlayer.name,
        ruleText: 'Rule Master: ผู้ถือแจ็คคุมกฎพิเศษ',
        timestamp: new Date().toISOString(),
      };
    } else if (rank === 'Q') {
      isSpecial = true;
      updates.doraemonPinnedQueen = {
        playerId: activePlayer.id,
        playerName: activePlayer.name,
        timestamp: new Date().toISOString(),
      };
    } else if (rank === 'K') {
      isSpecial = true;
      // Active command that this King must perform
      const activeCommand =
        room.doraemonPinnedKing?.command ||
        room.doraemonInitialKingCommand ||
        'เต้นท่าไก่ 10 วิ หรือดื่มหมดแก้ว!';

      updates.doraemonPinnedKing = {
        playerId: activePlayer.id,
        playerName: activePlayer.name,
        command: activeCommand,
        timestamp: new Date().toISOString(),
      };
    }

    await updateDoc(roomRef, updates);
    return { cardId, rank, isSpecial };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    return null;
  }
}

// 6. Submit New King Command (when a player draws K, they can update the command for the NEXT King)
export async function submitNextKingCommand(
  roomId: string,
  newCommand: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as FirestoreRoom;

    if (!room.doraemonPinnedKing) {
      await updateDoc(roomRef, {
        doraemonInitialKingCommand: newCommand.trim(),
        ...buildRoomActivityTimestamps(),
      });
      return;
    }

    await updateDoc(roomRef, {
      doraemonPinnedKing: {
        ...room.doraemonPinnedKing,
        command: newCommand.trim(),
        timestamp: new Date().toISOString(),
      },
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 7. Update Custom Rule Descriptions for A-K
export async function updateDoraemonCustomRules(
  roomId: string,
  customRules: Record<string, string>
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await updateDoc(roomRef, {
      doraemonCustomRules: customRules,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
