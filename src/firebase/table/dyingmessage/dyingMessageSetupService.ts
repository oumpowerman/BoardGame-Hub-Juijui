import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  writeBatch,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  handleFirestoreError,
  OperationType,
  ensureAuthUser,
} from '../../config';
import { DyingMessageEvidenceCategory } from '../../../data/dyingMessageCards';
import {
  FirestoreRoom,
  FirestorePlayer,
  PlayerRoleCard,
} from '../types';
import {
  ensureMinimumPlayersWithBots,
  isAutoControlledSeat,
} from '../roomHelpers';

// DM-0. Register or Toggle iPad Central Evidence Board Mode
export async function registerDyingMessageIpadBoard(
  roomId: string,
  connected: boolean
): Promise<void> {
  try {
    const nowIso = new Date().toISOString();
    await updateDoc(doc(db, 'rooms', roomId), {
      ipadConnected: connected,
      ipadLastSeen: nowIso,
      dmIpadConnected: connected,
      dmIpadLastSeen: nowIso,
      ...(connected ? {} : { speakerMode: 'host', dmSpeakerMode: 'host' }),
      updatedAt: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-0.5 Switch GM Voice Speaker Output between iPad Central Board and Host Phone
export async function updateDyingMessageSpeakerMode(
  roomId: string,
  speakerMode: 'ipad' | 'host'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      speakerMode,
      dmSpeakerMode: speakerMode,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-1. Update Lobby Settings (Evidence Category, Special Roles, Debate Duration)
export async function updateDyingMessageLobbySettings(
  roomId: string,
  settings: {
    dmCategory?: DyingMessageEvidenceCategory;
    dmEnableDetective?: boolean;
    dmEnableDoctor?: boolean;
    dmEnableAccomplice?: boolean;
    dmDebateDurationSeconds?: number;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      ...settings,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-2. Start Game & Deal Secret Roles (Killer, Accomplice, Detective, Doctor, Civilians)
export async function startDyingMessageGame(roomId: string): Promise<void> {
  const user = await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;

    // Ensure the host / active caller has a valid player seat if they accidentally detached it
    const existingPlayersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const existingPlayers = existingPlayersSnap.docs.map(
      (d) => d.data() as FirestorePlayer
    );
    const hasCallerSeat = existingPlayers.some((p) => p.id === user.uid);
    if (!hasCallerSeat && roomData && roomData.hostId === user.uid) {
      const storedAvatar =
        typeof window !== 'undefined'
          ? localStorage.getItem('tabletop_player_avatar') || undefined
          : undefined;
      await setDoc(doc(db, 'rooms', roomId, 'players', user.uid), {
        id: user.uid,
        name: roomData.hostName || 'โฮสต์โต๊ะ',
        ...(storedAvatar ? { avatarUrl: storedAvatar } : {}),
        isHost: true,
        isReady: true,
        joinedAt: new Date().toISOString(),
      });
    }

    const players = await ensureMinimumPlayersWithBots(roomId, 5);

    const totalPlayers = players.length;
    const enableDetective = roomData?.dmEnableDetective ?? true;
    const enableDoctor = roomData?.dmEnableDoctor ?? true;
    const enableAccomplice =
      (roomData?.dmEnableAccomplice ?? true) && totalPlayers >= 6;

    // Build the exact role deck for this table size
    const roleDeck: PlayerRoleCard[] = ['dm_killer'];
    if (enableAccomplice && roleDeck.length < totalPlayers) {
      roleDeck.push('dm_accomplice');
    }
    if (enableDetective && roleDeck.length < totalPlayers) {
      roleDeck.push('dm_detective');
    }
    if (enableDoctor && roleDeck.length < totalPlayers) {
      roleDeck.push('dm_doctor');
    }
    while (roleDeck.length < totalPlayers) {
      roleDeck.push('dm_civilian');
    }

    const humanIndices: number[] = [];
    const botIndices: number[] = [];
    for (let i = 0; i < totalPlayers; i++) {
      if (isAutoControlledSeat(players[i], user.uid)) {
        botIndices.push(i);
      } else {
        humanIndices.push(i);
      }
    }

    const roles: PlayerRoleCard[] = new Array(totalPlayers).fill('dm_civilian');

    if (botIndices.length > 0 && humanIndices.length > 0) {
      // Prioritize distinct, active roles for human players and avoid repeating their last role
      const uniqueRoleOptions = Array.from(new Set(roleDeck));
      for (let i = uniqueRoleOptions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [uniqueRoleOptions[i], uniqueRoleOptions[j]] = [
          uniqueRoleOptions[j],
          uniqueRoleOptions[i],
        ];
      }

      const remainingDeck = [...roleDeck];
      for (const hIdx of humanIndices) {
        const prevRole = players[hIdx].role;
        // Prefer a role from remainingDeck that is different from prevRole
        const distinctCandidates = remainingDeck.filter(
          (r) => r !== prevRole
        );
        const poolToPickFrom =
          distinctCandidates.length > 0 ? distinctCandidates : remainingDeck;
        // Pick from unique roles first so humans experience all roles evenly
        const uniqueInPool = Array.from(new Set(poolToPickFrom));
        const chosenRole =
          uniqueInPool[Math.floor(Math.random() * uniqueInPool.length)];
        roles[hIdx] = chosenRole;

        const deckRemoveIdx = remainingDeck.indexOf(chosenRole);
        if (deckRemoveIdx !== -1) {
          remainingDeck.splice(deckRemoveIdx, 1);
        }
      }

      // Shuffle remaining roles and assign to bots
      for (let i = remainingDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [remainingDeck[i], remainingDeck[j]] = [
          remainingDeck[j],
          remainingDeck[i],
        ];
      }
      for (let b = 0; b < botIndices.length; b++) {
        roles[botIndices[b]] = remainingDeck[b] || 'dm_civilian';
      }
    } else {
      // All human table: shuffle roleDeck and avoid repeating the same Killer back-to-back
      const prevKillerId = roomData?.dmKillerId || '';
      let attempts = 0;
      do {
        for (let i = roleDeck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [roleDeck[i], roleDeck[j]] = [roleDeck[j], roleDeck[i]];
        }
        attempts++;
      } while (
        attempts < 6 &&
        totalPlayers > 1 &&
        prevKillerId &&
        players[roleDeck.indexOf('dm_killer')]?.id === prevKillerId
      );

      for (let i = 0; i < totalPlayers; i++) {
        roles[i] = roleDeck[i];
      }
    }

    const killerIdx = roles.indexOf('dm_killer');
    const accompliceIdx = roles.indexOf('dm_accomplice');
    const detectiveIdx = roles.indexOf('dm_detective');
    const doctorIdx = roles.indexOf('dm_doctor');

    const killerPlayer = players[killerIdx >= 0 ? killerIdx : 0];
    const accomplicePlayer =
      accompliceIdx >= 0 ? players[accompliceIdx] : undefined;
    const detectivePlayer =
      detectiveIdx >= 0 ? players[detectiveIdx] : undefined;
    const doctorPlayer = doctorIdx >= 0 ? players[doctorIdx] : undefined;

    const batch = writeBatch(db);
    for (let i = 0; i < totalPlayers; i++) {
      const p = players[i];
      const isBot = isAutoControlledSeat(p, user.uid);
      batch.update(doc(db, 'rooms', roomId, 'players', p.id), {
        role: roles[i],
        roleAcknowledged: isBot,
        dmIsAlive: true,
        dmCandidateCards: [],
        dmSelectedCardIds: [],
        dmInspectedTargetId: '',
        dmInspectedTargetName: '',
        dmInspectedIsKiller: false,
        voteTargetId: '',
      });
    }

    batch.update(roomRef, {
      status: 'dm_role_deal',
      dmRoundNumber: 1,
      dmKillerId: killerPlayer.id,
      dmKillerName: killerPlayer.name,
      dmAccompliceId: accomplicePlayer?.id || '',
      dmAccompliceName: accomplicePlayer?.name || '',
      dmDetectiveId: detectivePlayer?.id || '',
      dmDoctorId: doctorPlayer?.id || '',
      dmVictimId: '',
      dmVictimName: '',
      dmEvidenceRounds: [],
      dmDoctorSkillUsed: false,
      dmDetectiveSkillDoneRound: 0,
      dmLastEliminatedId: '',
      dmLastEliminatedName: '',
      winnerTeam: 'in_progress',
      accusedPlayerId: '',
      updatedAt: new Date().toISOString(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-3. Acknowledge Role & Auto-Advance to Night Kill Phase
export async function acknowledgeDyingMessageRole(
  roomId: string,
  playerId?: string
): Promise<void> {
  const user = await ensureAuthUser();
  const targetUid = playerId || user.uid;

  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', targetUid), {
      roleAcknowledged: true,
    });

    const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const allAck = allPlayers.every((p) => Boolean(p.roleAcknowledged));

    if (allAck) {
      await updateDoc(doc(db, 'rooms', roomId), {
        status: 'dm_night_kill',
        updatedAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-3.5 Host / iPad Force Acknowledge All Roles in Dying Message
export async function forceAcknowledgeAllDyingMessageRoles(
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
      status: 'dm_night_kill',
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-11. Reset Room Back to Lobby
export async function resetDyingMessageToLobby(roomId: string): Promise<void> {
  try {
    const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
    const batch = writeBatch(db);
    for (const d of playersSnap.docs) {
      batch.update(doc(db, 'rooms', roomId, 'players', d.id), {
        isReady: true,
        roleAcknowledged: false,
        dmIsAlive: true,
        dmCandidateCards: [],
        dmSelectedCardIds: [],
        dmInspectedTargetId: '',
        dmInspectedTargetName: '',
        dmInspectedIsKiller: false,
        voteTargetId: '',
      });
    }

    batch.update(doc(db, 'rooms', roomId), {
      status: 'lobby',
      dmRoundNumber: 1,
      dmVictimId: '',
      dmVictimName: '',
      dmEvidenceRounds: [],
      dmDoctorSkillUsed: false,
      dmDetectiveSkillDoneRound: 0,
      dmLastEliminatedId: '',
      dmLastEliminatedName: '',
      winnerTeam: 'none',
      accusedPlayerId: '',
      updatedAt: new Date().toISOString(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
