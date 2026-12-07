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
import { FirestoreRoom, FirestorePlayer, PlayerRoleCard } from '../types';
import {
  ensureMinimumPlayersWithBots,
  isAutoControlledSeat,
} from '../roomHelpers';

// 0. Register or Unregister iPad Central Cheese Table (Optional Companion Board)
export async function registerCheeseThiefIpadBoard(
  roomId: string,
  connected: boolean = true
): Promise<void> {
  const user = await ensureAuthUser();
  try {
    const nowIso = new Date().toISOString();
    await updateDoc(doc(db, 'rooms', roomId), {
      ipadConnected: connected,
      ipadLastSeen: nowIso,
      ctIpadConnected: connected,
      ctIpadUid: connected ? user.uid : '',
      ctIpadLastSeen: nowIso,
      updatedAt: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 0.1 Open or Close Table Session Scoreboard Summary Modal across devices
export async function toggleCheeseThiefSessionSummary(
  roomId: string,
  isOpen: boolean
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      ctSessionSummaryOpen: isOpen,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 0.2 Reset Cumulative Table Scores to Zero for a New Session
export async function resetCheeseThiefTableScores(
  roomId: string
): Promise<void> {
  await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const freshScores: Record<string, number> = {};
    const freshWins: Record<string, number> = {};
    const freshThief: Record<string, number> = {};
    playersSnap.docs.forEach((d) => {
      freshScores[d.id] = 0;
      freshWins[d.id] = 0;
      freshThief[d.id] = 0;
    });

    await updateDoc(roomRef, {
      ctRoundNumber: 0,
      ctScores: freshScores,
      ctRoundScores: {},
      ctWinsCount: freshWins,
      ctThiefCount: freshThief,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 1. Toggle Fall Mouse Special Mode in Lobby (for 6-8 players)
export async function toggleFallMouseMode(
  roomId: string,
  enableFallMouse: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      enableFallMouse,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 1.1 Set Night Hour Duration (in seconds: 5, 8, 10, 15, 20)
export async function setCheeseNightDuration(
  roomId: string,
  durationSeconds: number
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      cheeseNightDuration: durationSeconds,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 1.2 Toggle Pause / Resume Night Countdown
export async function toggleCheeseNightPause(
  roomId: string,
  isPaused: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      cheeseNightPaused: isPaused,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 2. Start Game & Deal Official Cheese Thief Cards (Step 1 -> Step 2)
export async function startGameAndDealRoles(roomId: string): Promise<void> {
  const user = await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    const players = await ensureMinimumPlayersWithBots(roomId, 4);

    const totalPlayers = players.length;
    const isFourPlayerDualDice = totalPlayers === 4;
    const useFallMouse =
      Boolean(roomData?.enableFallMouse) && totalPlayers >= 6;

    // Build deck: 1 Cheese Thief + (optional 1 Fall Mouse for 6-8p) + remaining Sleepyheads
    const roles: PlayerRoleCard[] = ['cheese_thief'];
    if (useFallMouse) {
      roles.push('fall_mouse');
    }
    while (roles.length < totalPlayers) {
      roles.push('sleepy_mouse');
    }

    // Fisher-Yates Shuffle
    for (let i = roles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [roles[i], roles[j]] = [roles[j], roles[i]];
    }

    let initialStolenHour = 0;
    const nextScores: Record<string, number> = { ...(roomData?.ctScores || {}) };
    const nextWins: Record<string, number> = { ...(roomData?.ctWinsCount || {}) };
    const nextThiefCount: Record<string, number> = {
      ...(roomData?.ctThiefCount || {}),
    };

    for (let i = 0; i < players.length; i++) {
      const pid = players[i].id;
      if (nextScores[pid] === undefined) nextScores[pid] = 0;
      if (nextWins[pid] === undefined) nextWins[pid] = 0;
      if (nextThiefCount[pid] === undefined) nextThiefCount[pid] = 0;
      if (roles[i] === 'cheese_thief') {
        nextThiefCount[pid] = (nextThiefCount[pid] || 0) + 1;
      }

      const isBotOrPulledFriend = isAutoControlledSeat(players[i], user.uid);

      let preRoll1 = 0;
      let preRoll2 = 0;
      let pair: number[] = [];

      if (isBotOrPulledFriend) {
        preRoll1 = Math.floor(1 + Math.random() * 6);
        if (isFourPlayerDualDice) {
          preRoll2 = Math.floor(1 + Math.random() * 6);
          while (preRoll2 === preRoll1) {
            preRoll2 = Math.floor(1 + Math.random() * 6);
          }
          pair = [preRoll1, preRoll2];
        } else {
          pair = [preRoll1];
        }
        if (roles[i] === 'cheese_thief') {
          initialStolenHour = preRoll1;
        }
      }

      await updateDoc(doc(db, 'rooms', roomId, 'players', pid), {
        role: roles[i],
        isFollower: false,
        roleAcknowledged: isBotOrPulledFriend,
        diceHour: preRoll1,
        secondaryDiceHour: preRoll2,
        rolledDicePair: pair,
        hasGrabbedCheese: false,
        peekedTargetId: '',
        peekedTargetName: '',
        peekedDiceValue: 0,
        voteTargetId: '',
      });
    }

    const nextRoundNumber = (roomData?.ctRoundNumber || 0) + 1;

    await updateDoc(roomRef, {
      status: 'role_deal',
      nightHour: 0,
      stolenHour: initialStolenHour,
      cheeseStolen: false,
      followerIds: [],
      ctRoundNumber: nextRoundNumber,
      ctScores: nextScores,
      ctRoundScores: {},
      ctWinsCount: nextWins,
      ctThiefCount: nextThiefCount,
      ctSessionSummaryOpen: false,
      winnerTeam: 'in_progress',
      accusedPlayerId: '',
      playerCount: totalPlayers,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 3. Player Acknowledges Role (Step 2 -> Step 3)
export async function acknowledgePlayerRole(roomId: string): Promise<void> {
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
        status: 'dice_roll',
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
