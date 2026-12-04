import {
  collection,
  doc,
  getDocs,
  getDoc,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  ensureAuthUser,
} from '../config';
import {
  drawRandomDyingMessageCards,
  DyingMessageEvidenceCategory,
  DyingMessageEvidenceCard,
} from '../../data/dyingMessageCards';
import {
  FirestoreRoom,
  FirestorePlayer,
  PlayerRoleCard,
  DyingMessageEvidenceRound,
} from './types';
import {
  ensureMinimumPlayersWithBots,
  isAutoControlledSeat,
} from './roomHelpers';
import { recordGameEloUpdates } from './leaderboardService';

// DM-0. Register or Toggle iPad Central Evidence Board Mode
export async function registerDyingMessageIpadBoard(
  roomId: string,
  connected: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      dmIpadConnected: connected,
      dmIpadLastSeen: new Date().toISOString(),
      ...(connected ? {} : { dmSpeakerMode: 'host' }),
      updatedAt: new Date().toISOString(),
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

// DM-4. Killer Selects Victim in Night 1 -> Deal Evidence Hands to Victim & Killer
export async function selectDyingMessageVictim(
  roomId: string,
  victimId: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) return;
    const room = roomSnap.data() as FirestoreRoom;
    if (room.status !== 'dm_night_kill') return;

    const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const victim = allPlayers.find((p) => p.id === victimId);
    const killerId = room.dmKillerId;
    if (!victim || !killerId || victim.dmIsAlive === false) return;

    const category = room.dmCategory || 'all';
    const usedIds = (room.dmEvidenceRounds || []).flatMap((r) => r.cardIds);

    // Draw 12 distinct cards: 6 for Victim (to pick 1 Real clue), 6 for Killer (to pick 2 Fake clues)
    const drawn12 = drawRandomDyingMessageCards(category, 12, usedIds);
    const victimHand = drawn12.slice(0, 6).map((c: DyingMessageEvidenceCard) => c.id);
    const killerHand = drawn12.slice(6, 12).map((c: DyingMessageEvidenceCard) => c.id);

    await updateDoc(doc(db, 'rooms', roomId, 'players', victim.id), {
      dmIsAlive: false,
      dmCandidateCards: victimHand,
      dmSelectedCardIds: [],
    });

    await updateDoc(doc(db, 'rooms', roomId, 'players', killerId), {
      dmCandidateCards: killerHand,
      dmSelectedCardIds: [],
    });

    await updateDoc(roomRef, {
      status: 'dm_victim_clue',
      dmVictimId: victim.id,
      dmVictimName: victim.name,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Helper: Check if both Victim (1 card) and Killer (2 cards) have submitted clues
async function checkAndFinalizeNightEvidence(roomId: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  const roomSnap = await getDoc(roomRef);
  if (!roomSnap.exists()) return;
  const room = roomSnap.data() as FirestoreRoom;
  if (room.status !== 'dm_victim_clue') return;

  const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);

  const victim = allPlayers.find((p) => p.id === room.dmVictimId);
  const killer = allPlayers.find((p) => p.id === room.dmKillerId);

  const victimSelected = victim?.dmSelectedCardIds || [];
  const killerSelected = killer?.dmSelectedCardIds || [];

  if (victimSelected.length >= 1 && killerSelected.length >= 2) {
    const realCardId = victimSelected[0];
    const fakeCardIds = killerSelected.slice(0, 2);
    const combined = [realCardId, ...fakeCardIds];
    // Shuffle the 3 cards so no one knows which position is Real
    for (let i = combined.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }

    const roundNum = room.dmRoundNumber || 1;
    const newEvidenceRound: DyingMessageEvidenceRound = {
      roundNumber: roundNum,
      victimId: victim?.id || '',
      victimName: victim?.name || 'ผู้ตาย',
      ...(victim?.avatarUrl ? { victimAvatar: victim.avatarUrl } : {}),
      cardIds: combined,
      realCardId,
      fakeCardIds,
    };

    // Check if Detective is alive and hasn't inspected this round
    const detective = allPlayers.find(
      (p) => p.id === room.dmDetectiveId && p.dmIsAlive !== false
    );
    const nextPhase =
      detective && (room.dmDetectiveSkillDoneRound || 0) < roundNum
        ? 'dm_special_roles'
        : 'dm_day_discussion';

    await runTransaction(db, async (tx) => {
      const latestRoomSnap = await tx.get(roomRef);
      if (!latestRoomSnap.exists()) return;
      const latestRoom = latestRoomSnap.data() as FirestoreRoom;
      if (latestRoom.status !== 'dm_victim_clue') return;
      if (
        (latestRoom.dmEvidenceRounds || []).some(
          (r) => r.roundNumber === roundNum
        )
      ) {
        return;
      }

      const freshExistingRounds = (latestRoom.dmEvidenceRounds || []).filter(
        (r) => r.roundNumber !== roundNum
      );
      tx.update(roomRef, {
        dmEvidenceRounds: [...freshExistingRounds, newEvidenceRound],
        status: nextPhase,
        updatedAt: new Date().toISOString(),
      });
    });
  }
}

// DM-5A. Victim Submits 1 Real Evidence Card
export async function submitVictimRealEvidenceCard(
  roomId: string,
  victimId: string,
  realCardId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', victimId), {
      dmSelectedCardIds: [realCardId],
    });
    await checkAndFinalizeNightEvidence(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-5B. Killer Submits 2 Fake Evidence Cards
export async function submitKillerFakeEvidenceCards(
  roomId: string,
  killerId: string,
  fakeCardIds: string[]
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', killerId), {
      dmSelectedCardIds: fakeCardIds.slice(0, 2),
    });
    await checkAndFinalizeNightEvidence(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-6. Detective Night Inspection Action
export async function submitDetectiveInspection(
  roomId: string,
  detectiveId: string,
  targetPlayerId: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) return;
    const room = roomSnap.data() as FirestoreRoom;
    if (room.status !== 'dm_special_roles') return;

    const targetSnap = await getDoc(
      doc(db, 'rooms', roomId, 'players', targetPlayerId)
    );
    const targetData = targetSnap.data() as FirestorePlayer | undefined;
    const isKiller = targetPlayerId === room.dmKillerId;

    await updateDoc(doc(db, 'rooms', roomId, 'players', detectiveId), {
      dmInspectedTargetId: targetPlayerId,
      dmInspectedTargetName: targetData?.name || 'ผู้ต้องสงสัย',
      dmInspectedIsKiller: isKiller,
    });

    await updateDoc(roomRef, {
      dmDetectiveSkillDoneRound: room.dmRoundNumber || 1,
      status: 'dm_day_discussion',
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-7. Forensic Doctor Daylight Skill: Eliminate 1 Fake Card on the Central Board
export async function useForensicDoctorSkill(
  roomId: string
): Promise<string | null> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) return null;
    const room = roomSnap.data() as FirestoreRoom;
    if (room.status !== 'dm_day_discussion' || room.dmDoctorSkillUsed) {
      return null;
    }

    const rounds = [...(room.dmEvidenceRounds || [])];
    if (rounds.length === 0) return null;

    const currentRoundNum = room.dmRoundNumber || 1;
    let targetIdx = rounds.findIndex((r) => r.roundNumber === currentRoundNum);
    if (targetIdx === -1) {
      targetIdx = rounds.length - 1;
    }

    const targetRound = rounds[targetIdx];
    const availableFake = targetRound.fakeCardIds.filter(
      (id) => id !== targetRound.eliminatedFakeCardId
    );
    if (availableFake.length === 0) return null;

    const pickedFake =
      availableFake[Math.floor(Math.random() * availableFake.length)];

    rounds[targetIdx] = {
      ...targetRound,
      eliminatedFakeCardId: pickedFake,
    };

    await updateDoc(roomRef, {
      dmEvidenceRounds: rounds,
      dmDoctorSkillUsed: true,
      updatedAt: new Date().toISOString(),
    });

    return pickedFake;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    return null;
  }
}

// DM-8. Transition from Day Discussion to Showdown Voting
export async function startDyingMessageVoting(roomId: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const claimed = await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return false;
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dm_day_discussion') return false;
      tx.update(roomRef, {
        status: 'dm_voting',
        updatedAt: new Date().toISOString(),
      });
      return true;
    });

    if (!claimed) return;

    const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
    const batch = writeBatch(db);
    for (const d of playersSnap.docs) {
      batch.update(doc(db, 'rooms', roomId, 'players', d.id), {
        voteTargetId: '',
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-9A. Cast Vote from Phone & Auto-Resolve When All Alive Players Have Voted
export async function castDyingMessageVote(
  roomId: string,
  targetPlayerId: string,
  voterId?: string
): Promise<void> {
  const user = await ensureAuthUser();
  const activeVoterId = voterId || user.uid;

  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', activeVoterId), {
      voteTargetId: targetPlayerId,
    });

    const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const alivePlayers = allPlayers.filter((p) => p.dmIsAlive !== false);

    const allVoted = alivePlayers.every((p) => Boolean(p.voteTargetId));
    if (allVoted && alivePlayers.length > 0) {
      const tally: Record<string, number> = {};
      for (const p of alivePlayers) {
        if (p.voteTargetId) {
          tally[p.voteTargetId] = (tally[p.voteTargetId] || 0) + 1;
        }
      }
      let topId = alivePlayers[0].id;
      let topCount = -1;
      for (const [candidateId, count] of Object.entries(tally)) {
        if (count > topCount) {
          topCount = count;
          topId = candidateId;
        }
      }
      await resolveDyingMessageVoteOnBoard(roomId, topId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-9B. Direct Verdict Resolution (Called automatically after votes OR directly tapped on iPad Central Board)
export async function resolveDyingMessageVoteOnBoard(
  roomId: string,
  accusedPlayerId: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
    const allPlayers = playersSnap.docs.map((d) => d.data() as FirestorePlayer);
    const accused = allPlayers.find((p) => p.id === accusedPlayerId);
    if (!accused) return;

    const outcome = await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return null;
      const room = roomSnap.data() as FirestoreRoom;
      if (room.status !== 'dm_voting') return null;

      const isKillerCaught = accused.id === room.dmKillerId;
      const remainingAliveNonEvil = allPlayers.filter(
        (p) =>
          p.id !== accused.id &&
          p.dmIsAlive !== false &&
          p.id !== room.dmKillerId &&
          p.id !== room.dmAccompliceId
      );

      const currentScores: Record<string, number> = { ...(room.dmScores || {}) };

      if (isKillerCaught) {
        for (const p of allPlayers) {
          const isGood = p.role !== 'dm_killer' && p.role !== 'dm_accomplice';
          if (isGood) {
            currentScores[p.id] = (currentScores[p.id] || 0) + 3;
          }
        }
        tx.update(roomRef, {
          status: 'dm_game_over',
          winnerTeam: 'dm_civilians',
          accusedPlayerId: accused.id,
          dmLastEliminatedId: accused.id,
          dmLastEliminatedName: accused.name,
          dmLastEliminatedRole: accused.role || 'dm_civilian',
          dmScores: currentScores,
          updatedAt: new Date().toISOString(),
        });
        return 'dm_civilians' as const;
      }

      if (remainingAliveNonEvil.length <= 1 || (room.dmRoundNumber || 1) >= 3) {
        for (const p of allPlayers) {
          const isEvil = p.role === 'dm_killer' || p.role === 'dm_accomplice';
          if (isEvil) {
            currentScores[p.id] = (currentScores[p.id] || 0) + 4;
          }
        }
        tx.update(roomRef, {
          status: 'dm_game_over',
          winnerTeam: 'dm_killer',
          accusedPlayerId: accused.id,
          dmLastEliminatedId: accused.id,
          dmLastEliminatedName: accused.name,
          dmLastEliminatedRole: accused.role || 'dm_civilian',
          dmScores: currentScores,
          updatedAt: new Date().toISOString(),
        });
        return 'dm_killer' as const;
      }

      tx.update(roomRef, {
        status: 'dm_round_verdict',
        accusedPlayerId: accused.id,
        dmLastEliminatedId: accused.id,
        dmLastEliminatedName: accused.name,
        dmLastEliminatedRole: accused.role || 'dm_civilian',
        updatedAt: new Date().toISOString(),
      });
      return 'continue' as const;
    });

    if (!outcome) return;

    // Eliminate the accused player after winning the transaction claim
    await updateDoc(doc(db, 'rooms', roomId, 'players', accused.id), {
      dmIsAlive: false,
    });

    if (outcome === 'dm_civilians') {
      await recordGameEloUpdates(
        allPlayers,
        'เบาะแสมรณะ (Dying Message)',
        (p) => p.role !== 'dm_killer' && p.role !== 'dm_accomplice'
      );
    } else if (outcome === 'dm_killer') {
      await recordGameEloUpdates(
        allPlayers,
        'เบาะแสมรณะ (Dying Message)',
        (p) => p.role === 'dm_killer' || p.role === 'dm_accomplice'
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// DM-10. Continue to Next Night Clue (The wrongly accused player leaves the next Dying Message!)
export async function continueToNextDyingMessageNight(
  roomId: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) return;
    const room = roomSnap.data() as FirestoreRoom;
    if (room.status !== 'dm_round_verdict') return;

    const nextRound = (room.dmRoundNumber || 1) + 1;
    const newVictimId = room.dmLastEliminatedId || room.dmVictimId || '';
    const newVictimName = room.dmLastEliminatedName || room.dmVictimName || 'ผู้ตาย';
    const killerId = room.dmKillerId || '';

    const category = room.dmCategory || 'all';
    const usedIds = (room.dmEvidenceRounds || []).flatMap((r) => r.cardIds);
    const drawn12 = drawRandomDyingMessageCards(category, 12, usedIds);
    const victimHand = drawn12.slice(0, 6).map((c: DyingMessageEvidenceCard) => c.id);
    const killerHand = drawn12.slice(6, 12).map((c: DyingMessageEvidenceCard) => c.id);

    const claimed = await runTransaction(db, async (tx) => {
      const latestSnap = await tx.get(roomRef);
      if (!latestSnap.exists()) return false;
      const latest = latestSnap.data() as FirestoreRoom;
      if (latest.status !== 'dm_round_verdict') return false;

      if (newVictimId) {
        tx.update(doc(db, 'rooms', roomId, 'players', newVictimId), {
          dmCandidateCards: victimHand,
          dmSelectedCardIds: [],
        });
      }
      if (killerId) {
        tx.update(doc(db, 'rooms', roomId, 'players', killerId), {
          dmCandidateCards: killerHand,
          dmSelectedCardIds: [],
        });
      }
      tx.update(roomRef, {
        dmRoundNumber: nextRound,
        dmVictimId: newVictimId,
        dmVictimName: newVictimName,
        status: 'dm_victim_clue',
        updatedAt: new Date().toISOString(),
      });
      return true;
    });

    if (!claimed) return;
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
