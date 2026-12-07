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
  FirestorePlayer,
  FirestoreRoom,
  UndercoverClueEntry,
} from '../types';
import { isAutoControlledSeat } from '../roomHelpers';
import { recordGameEloUpdates } from '../leaderboardService';
import {
  evaluateUndercoverWinCondition,
  generateBotClueText,
  getOrderedAlivePlayers,
} from './undercoverHelpers';

/**
 * Internal Bot Clue Simulator
 */
export async function autoSimulateBotClue(
  roomId: string,
  botPlayer: FirestorePlayer
): Promise<void> {
  const isMrWhite = botPlayer.role === 'undercover_mrwhite';
  const clue = generateBotClueText(botPlayer.undercoverWord || '', isMrWhite);
  await submitUndercoverClue(roomId, clue, botPlayer.id);
}

/**
 * U-5. Submit Undercover Clue (or Skip)
 */
export async function submitUndercoverClue(
  roomId: string,
  clueText: string,
  asPlayerId?: string
): Promise<void> {
  const user = await ensureAuthUser();
  const activePlayerId = asPlayerId || user.uid;
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    if (!roomData || roomData.status !== 'undercover_clue') return;

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const eliminatedIds = roomData.undercoverEliminatedIds || [];

    const alivePlayers = getOrderedAlivePlayers(
      allPlayers,
      roomData.undercoverTurnOrderIds,
      eliminatedIds
    );

    const player = allPlayers.find((p) => p.id === activePlayerId);
    if (!player) return;

    // Record clue on player
    const cluesGiven = player.cluesSubmitted || [];
    const formattedClue = (clueText || 'พูดใบ้ต่อหน้าเรียบร้อยแล้ว').trim();
    await updateDoc(doc(db, 'rooms', roomId, 'players', activePlayerId), {
      currentRoundClue: formattedClue,
      cluesSubmitted: [...cluesGiven, formattedClue],
    });

    // Append to room history
    const entry: UndercoverClueEntry = {
      round: roomData.undercoverRoundNumber || 1,
      playerId: activePlayerId,
      playerName: player.name,
      clue: formattedClue,
      timestamp: new Date().toISOString(),
    };
    const history = [...(roomData.undercoverHistory || []), entry];

    const currentAliveIndex = alivePlayers.findIndex(
      (p) => p.id === activePlayerId
    );
    const nextAliveIndex = currentAliveIndex + 1;

    // Check if this round of clues is finished
    if (nextAliveIndex >= alivePlayers.length) {
      // Transition to Elimination Vote Phase
      for (const p of allPlayers) {
        await updateDoc(doc(db, 'rooms', roomId, 'players', p.id), {
          voteTargetId: '',
        });
      }

      await updateDoc(roomRef, {
        status: 'undercover_vote',
        undercoverHistory: history,
        accusedPlayerId: '',
        updatedAt: new Date().toISOString(),
      });

      setTimeout(() => {
        void simulateBotVotes(roomId);
      }, 1800);
    } else {
      const nextPlayer = alivePlayers[nextAliveIndex];
      const duration = roomData.clueDurationSeconds || 45;
      const deadline = new Date(Date.now() + duration * 1000).toISOString();

      await updateDoc(roomRef, {
        undercoverTurnIndex: nextAliveIndex,
        undercoverTurnPlayerId: nextPlayer.id,
        undercoverTurnDeadline: deadline,
        undercoverHistory: history,
        updatedAt: new Date().toISOString(),
      });

      if (isAutoControlledSeat(nextPlayer, user.uid)) {
        setTimeout(() => {
          void autoSimulateBotClue(roomId, nextPlayer);
        }, 1200);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * U-6. Submit Vote for Suspect in Undercover
 */
export async function submitUndercoverVote(
  roomId: string,
  targetPlayerId: string,
  asPlayerId?: string
): Promise<void> {
  const user = await ensureAuthUser();
  const voterId = asPlayerId || user.uid;
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    if (!roomData || roomData.status !== 'undercover_vote') return;

    await updateDoc(doc(db, 'rooms', roomId, 'players', voterId), {
      voteTargetId: targetPlayerId,
    });

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const eliminatedIds = roomData.undercoverEliminatedIds || [];
    const alivePlayers = allPlayers.filter(
      (p) => !eliminatedIds.includes(p.id)
    );

    const allAliveVoted = alivePlayers.every((p) =>
      p.id === voterId ? Boolean(targetPlayerId) : Boolean(p.voteTargetId)
    );

    if (allAliveVoted) {
      const voteCounts: Record<string, number> = {};
      alivePlayers.forEach((p) => {
        const target = p.id === voterId ? targetPlayerId : p.voteTargetId;
        if (target) {
          voteCounts[target] = (voteCounts[target] || 0) + 1;
        }
      });

      let highestVoteCount = -1;
      let eliminatedTargetId = '';
      for (const [pId, count] of Object.entries(voteCounts)) {
        if (count > highestVoteCount) {
          highestVoteCount = count;
          eliminatedTargetId = pId;
        }
      }

      if (!eliminatedTargetId && alivePlayers.length > 0) {
        eliminatedTargetId = alivePlayers[0].id;
      }

      const eliminatedPlayer = allPlayers.find(
        (p) => p.id === eliminatedTargetId
      );
      const isMrWhite = eliminatedPlayer?.role === 'undercover_mrwhite';

      if (isMrWhite) {
        await updateDoc(roomRef, {
          status: 'undercover_mrwhite_guess',
          accusedPlayerId: eliminatedTargetId,
          updatedAt: new Date().toISOString(),
        });

        if (
          eliminatedPlayer &&
          isAutoControlledSeat(eliminatedPlayer, user.uid)
        ) {
          setTimeout(() => {
            void simulateBotMrWhiteGuess(roomId, eliminatedPlayer);
          }, 2000);
        }
      } else {
        await processEliminationAndContinue(roomId, eliminatedTargetId);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * U-7. Bot Vote Simulator
 */
async function simulateBotVotes(roomId: string): Promise<void> {
  const user = await ensureAuthUser();
  try {
    const roomSnap = await getDoc(doc(db, 'rooms', roomId));
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    if (!roomData || roomData.status !== 'undercover_vote') return;

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const eliminatedIds = roomData.undercoverEliminatedIds || [];
    const alivePlayers = allPlayers.filter(
      (p) => !eliminatedIds.includes(p.id)
    );

    for (const p of alivePlayers) {
      if (isAutoControlledSeat(p, user.uid) && !p.voteTargetId) {
        const candidates = alivePlayers.filter((cand) => cand.id !== p.id);
        const target =
          candidates[Math.floor(Math.random() * candidates.length)];
        if (target) {
          await submitUndercoverVote(roomId, target.id, p.id);
        }
      }
    }
  } catch {
    // Ignore transient bot vote error
  }
}

/**
 * U-8. Submit Mr. White Word Guess
 */
export async function submitMrWhiteGuess(
  roomId: string,
  guessedWord: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    if (!roomData || roomData.status !== 'undercover_mrwhite_guess') return;

    const civilianWord = (roomData.undercoverCivilianWord || '')
      .trim()
      .toLowerCase();
    const cleanGuess = (guessedWord || '').trim().toLowerCase();

    const isCorrect =
      cleanGuess.length > 0 &&
      (cleanGuess === civilianWord ||
        civilianWord.includes(cleanGuess) ||
        cleanGuess.includes(civilianWord));

    if (isCorrect) {
      await updateDoc(roomRef, {
        status: 'undercover_game_over',
        mrWhiteGuessedWord: guessedWord,
        mrWhiteGuessSuccess: true,
        winnerTeam: 'mr_white',
        updatedAt: new Date().toISOString(),
      });
      const playersSnap = await getDocs(
        collection(db, 'rooms', roomId, 'players')
      );
      const players = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
      await recordGameEloUpdates(
        players,
        'สายลับสลับคำ (Undercover)',
        (p) => p.role === 'undercover_mrwhite'
      );
    } else {
      const mrWhiteId =
        roomData.accusedPlayerId || roomData.mrWhitePlayerId || '';
      await updateDoc(roomRef, {
        mrWhiteGuessedWord: guessedWord,
        mrWhiteGuessSuccess: false,
        updatedAt: new Date().toISOString(),
      });
      await processEliminationAndContinue(roomId, mrWhiteId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * Bot Mr. White Guess Simulation
 */
async function simulateBotMrWhiteGuess(
  roomId: string,
  _mrWhitePlayer: FirestorePlayer
): Promise<void> {
  const roomSnap = await getDoc(doc(db, 'rooms', roomId));
  const roomData = roomSnap.data() as FirestoreRoom | undefined;
  if (!roomData) return;

  const civilianWord = roomData.undercoverCivilianWord || '';
  const guess = Math.random() < 0.3 ? civilianWord : 'สิ่งของอะไรบางอย่าง';
  await submitMrWhiteGuess(roomId, guess);
}

/**
 * U-9. Process Elimination & Evaluate Win Condition
 */
async function processEliminationAndContinue(
  roomId: string,
  eliminatedPlayerId: string
): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    if (!roomData) return;

    if (eliminatedPlayerId) {
      await updateDoc(
        doc(db, 'rooms', roomId, 'players', eliminatedPlayerId),
        {
          isUndercoverEliminated: true,
        }
      );
    }

    const currentEliminated = new Set([
      ...(roomData.undercoverEliminatedIds || []),
      eliminatedPlayerId,
    ]);
    const updatedEliminatedList = Array.from(currentEliminated);

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);

    const remainingAlive = allPlayers.filter(
      (p) => !currentEliminated.has(p.id)
    );

    const winnerTeam = evaluateUndercoverWinCondition(remainingAlive);

    const eliminatedPlayer = allPlayers.find(
      (p) => p.id === eliminatedPlayerId
    );

    if (winnerTeam !== 'in_progress') {
      await updateDoc(roomRef, {
        status: 'undercover_game_over',
        undercoverEliminatedIds: updatedEliminatedList,
        undercoverRoundVerdictPending: false,
        undercoverLastEliminatedId: eliminatedPlayerId,
        undercoverLastEliminatedName: eliminatedPlayer?.name || '',
        ...(eliminatedPlayer?.role
          ? { undercoverLastEliminatedRole: eliminatedPlayer.role }
          : {}),
        winnerTeam,
        updatedAt: new Date().toISOString(),
      });
      await recordGameEloUpdates(
        allPlayers,
        'สายลับสลับคำ (Undercover)',
        (p) =>
          (winnerTeam === 'civilians' && p.role === 'undercover_civilian') ||
          (winnerTeam === 'undercover' && p.role === 'undercover_spy') ||
          (winnerTeam === 'mr_white' && p.role === 'undercover_mrwhite')
      );
    } else {
      await updateDoc(roomRef, {
        status: 'undercover_vote',
        undercoverRoundVerdictPending: true,
        undercoverLastEliminatedId: eliminatedPlayerId,
        undercoverLastEliminatedName: eliminatedPlayer?.name || '',
        ...(eliminatedPlayer?.role
          ? { undercoverLastEliminatedRole: eliminatedPlayer.role }
          : {}),
        undercoverEliminatedIds: updatedEliminatedList,
        accusedPlayerId: eliminatedPlayerId,
        updatedAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * U-9B. Advance from Round Elimination Verdict to Next Clue Round
 */
export async function advanceToNextUndercoverRound(
  roomId: string
): Promise<void> {
  const user = await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    if (!roomData) return;

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const eliminatedIds = roomData.undercoverEliminatedIds || [];

    for (const p of allPlayers) {
      await updateDoc(doc(db, 'rooms', roomId, 'players', p.id), {
        currentRoundClue: '',
        voteTargetId: '',
      });
    }

    const orderedAlive = getOrderedAlivePlayers(
      allPlayers,
      roomData.undercoverTurnOrderIds,
      eliminatedIds
    );
    const firstAlivePlayer = orderedAlive[0];
    if (!firstAlivePlayer) return;

    const nextRoundNumber = (roomData.undercoverRoundNumber || 1) + 1;
    const duration = roomData.clueDurationSeconds || 45;
    const deadline = new Date(Date.now() + duration * 1000).toISOString();

    await updateDoc(roomRef, {
      status: 'undercover_clue',
      undercoverRoundVerdictPending: false,
      undercoverRoundNumber: nextRoundNumber,
      undercoverTurnIndex: 0,
      undercoverTurnPlayerId: firstAlivePlayer.id,
      undercoverTurnDeadline: deadline,
      accusedPlayerId: '',
      updatedAt: new Date().toISOString(),
    });

    if (isAutoControlledSeat(firstAlivePlayer, user.uid)) {
      setTimeout(() => {
        void autoSimulateBotClue(roomId, firstAlivePlayer);
      }, 1200);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
