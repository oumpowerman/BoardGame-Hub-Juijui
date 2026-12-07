import {
  collection,
  doc,
  getDocs,
  getDoc,
  runTransaction,
  updateDoc,
  writeBatch,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  handleFirestoreError,
  OperationType,
  ensureAuthUser,
} from '../../config';
import {
  drawRandomDyingMessageCards,
  DyingMessageEvidenceCard,
} from '../../../data/dyingMessageCards';
import {
  FirestoreRoom,
  FirestorePlayer,
  DyingMessageEvidenceRound,
} from '../types';
import { recordGameEloUpdates } from '../leaderboardService';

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
