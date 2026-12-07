import {
  collection,
  doc,
  getDocs,
  getDoc,
  updateDoc,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  handleFirestoreError,
  OperationType,
  ensureAuthUser,
} from '../../config';
import {
  getRandomInsiderWord,
  InsiderWordCategoryId,
} from '../../../data/insiderWords';
import { FirestoreRoom, FirestorePlayer, PlayerRoleCard } from '../types';
import {
  ensureMinimumPlayersWithBots,
  isAutoControlledSeat,
} from '../roomHelpers';

// I-1. Configure Insider Category & Sand Timer Duration in Lobby
export async function updateInsiderLobbySettings(
  roomId: string,
  wordCategory: InsiderWordCategoryId,
  quizDurationSeconds: number
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      wordCategory,
      quizDurationSeconds,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// I-2. Start Insider Game & Deal Roles (1 Master, 1 Insider, N-2 Commons)
export async function startInsiderGameAndDealRoles(
  roomId: string
): Promise<void> {
  const user = await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    const players = await ensureMinimumPlayersWithBots(roomId, 4);

    const totalPlayers = players.length;
    // Prefer human player as Master so a real person can answer Yes/No questions
    const humanIndices = players
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => !isAutoControlledSeat(p, user.uid));

    const roles: PlayerRoleCard[] = new Array(totalPlayers).fill(
      'insider_common'
    );

    const masterIdx =
      humanIndices.length > 0
        ? humanIndices[Math.floor(Math.random() * humanIndices.length)].idx
        : Math.floor(Math.random() * totalPlayers);
    roles[masterIdx] = 'insider_master';

    const remainingIndices = Array.from(
      { length: totalPlayers },
      (_, i) => i
    ).filter((i) => i !== masterIdx);
    const insiderIdx =
      remainingIndices[Math.floor(Math.random() * remainingIndices.length)];
    roles[insiderIdx] = 'insider_traitor';

    const catId = roomData?.wordCategory || 'all';
    const pickedWord = getRandomInsiderWord(catId, roomData?.secretWord);

    for (let i = 0; i < players.length; i++) {
      const isBotOrPulledFriend = isAutoControlledSeat(players[i], user.uid);

      await updateDoc(doc(db, 'rooms', roomId, 'players', players[i].id), {
        role: roles[i],
        isFollower: false,
        roleAcknowledged: isBotOrPulledFriend,
        guesserJudgmentVote: '',
        voteTargetId: '',
      });
    }

    // Create randomized question-asking order for non-Master players (Fisher-Yates shuffle)
    const nonMasterPlayerIds = players
      .filter((_, idx) => roles[idx] !== 'insider_master')
      .map((p) => p.id);
    for (let i = nonMasterPlayerIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nonMasterPlayerIds[i], nonMasterPlayerIds[j]] = [
        nonMasterPlayerIds[j],
        nonMasterPlayerIds[i],
      ];
    }

    await updateDoc(roomRef, {
      status: 'role_deal',
      secretWord: pickedWord.word,
      wordCategoryLabel: pickedWord.categoryLabel,
      insiderEyesOpen: false,
      insiderTurnOrderIds: nonMasterPlayerIds,
      elapsedQuizSeconds: 0,
      guesserPlayerId: '',
      guesserPlayerName: '',
      masterLastSignal: '',
      masterSignalCount: 0,
      guesserVoteResult: '',
      guesserYesVotes: 0,
      guesserNoVotes: 0,
      winnerTeam: 'in_progress',
      accusedPlayerId: '',
      playerCount: totalPlayers,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// I-3. Player Acknowledges Role in Insider (Step 2 -> Step 3: Word Reveal)
export async function acknowledgeInsiderRole(roomId: string): Promise<void> {
  const user = await ensureAuthUser();
  const playerRef = doc(db, 'rooms', roomId, 'players', user.uid);
  try {
    await updateDoc(playerRef, {
      roleAcknowledged: true,
    });

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allAcknowledged = playersSnap.docs.every(
      (d) =>
        d.id === user.uid ||
        (d.data() as FirestorePlayer).roleAcknowledged === true
    );

    if (allAcknowledged) {
      await updateDoc(doc(db, 'rooms', roomId), {
        status: 'word_reveal',
        insiderEyesOpen: false,
        updatedAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `rooms/${roomId}/players/${user.uid}`
    );
  }
}

// I-3.5 Host Force Acknowledge All Roles in Insider
export async function forceAcknowledgeAllInsiderRoles(
  roomId: string
): Promise<void> {
  await ensureAuthUser();
  try {
    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    for (const d of playersSnap.docs) {
      const p = d.data() as FirestorePlayer;
      if (!p.roleAcknowledged) {
        await updateDoc(doc(db, 'rooms', roomId, 'players', d.id), {
          roleAcknowledged: true,
        });
      }
    }
    await updateDoc(doc(db, 'rooms', roomId), {
      status: 'word_reveal',
      insiderEyesOpen: false,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// I-4. Master / Host Customizes or Re-rolls Secret Word during Step 3
export async function updateInsiderSecretWord(
  roomId: string,
  secretWord: string,
  wordCategoryLabel?: string
): Promise<void> {
  const cleanWord = secretWord.trim().slice(0, 60);
  if (!cleanWord) return;
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      secretWord: cleanWord,
      ...(wordCategoryLabel ? { wordCategoryLabel } : {}),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
