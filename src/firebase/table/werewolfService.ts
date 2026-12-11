import {
  doc,
  getDoc,
  runTransaction,
  updateDoc,
} from '../../services/roomPersistenceBridge';
import { db, handleFirestoreError, OperationType } from '../config';
import { FirestorePlayer, FirestoreRoom } from './types';
import {
  buildRoomActivityTimestamps,
  ensureMinimumPlayersWithBots,
  syncRoomPlayerCount,
} from './roomHelpers';
import {
  registerUnifiedIpadBoard,
  updateUnifiedSpeakerMode,
} from './roomEnvelopeAdapter';
import { recordGameEloUpdates } from './leaderboardService';
import {
  WerewolfDiscussionMinutes,
  WerewolfGameState,
  WerewolfNightActionPayload,
  WerewolfResolution,
  WerewolfRoleId,
  getRecommendedDeckForPlayerCount,
  isWerewolfGameState,
} from '../../data/werewolfData';
import {
  applyWerewolfNightAction,
  buildDefaultLobbyWerewolfState,
  createInitialWerewolfMatchState,
  getActiveNightStepRole,
  resolveWerewolfVotes,
} from '../../utils/werewolfEngine';

export function getWerewolfStateFromRoom(
  room: FirestoreRoom | null | undefined,
  fallbackPlayerCount: number = 5
): WerewolfGameState {
  if (room?.gameState && isWerewolfGameState(room.gameState)) {
    return room.gameState;
  }
  return buildDefaultLobbyWerewolfState(fallbackPlayerCount, 0, 5);
}

function mapResolutionToWinnerTeam(
  res: WerewolfResolution
): FirestoreRoom['winnerTeam'] {
  const hasTanner = res.winningTeams.includes('tanner');
  const hasVillage = res.winningTeams.includes('village');
  const hasWerewolf = res.winningTeams.includes('werewolf');
  if (hasTanner && hasVillage) return 'ww_tanner_village';
  if (hasTanner) return 'ww_tanner';
  if (hasVillage) return 'ww_village';
  if (hasWerewolf) return 'ww_werewolf';
  return 'nobody';
}

export async function registerWerewolfIpadBoard(roomId: string): Promise<void> {
  try {
    await registerUnifiedIpadBoard(roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateWerewolfSpeakerMode(
  roomId: string,
  mode: 'ipad' | 'host'
): Promise<void> {
  try {
    await updateUnifiedSpeakerMode(roomId, mode);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateWerewolfLobbySettings(
  roomId: string,
  updates: {
    selectedDeck?: WerewolfRoleId[];
    discussionMinutes?: WerewolfDiscussionMinutes;
  }
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      const current = getWerewolfStateFromRoom(room);
      const nextState: WerewolfGameState = {
        ...current,
        ...(updates.selectedDeck ? { selectedDeck: updates.selectedDeck } : {}),
        ...(updates.discussionMinutes
          ? { discussionMinutes: updates.discussionMinutes }
          : {}),
      };
      tx.update(roomRef, {
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function autoFillWerewolfBots(
  roomId: string,
  targetCount: number = 5
): Promise<void> {
  try {
    const roomSnap = await getDoc(doc(db, 'rooms', roomId));
    const roomMax = roomSnap.exists()
      ? Math.max(3, Math.min(10, Number((roomSnap.data() as FirestoreRoom).maxPlayers) || 10))
      : 10;
    const clampedTarget = Math.max(3, Math.min(roomMax, Math.round(targetCount)));
    const seated = await ensureMinimumPlayersWithBots(roomId, clampedTarget);
    await syncRoomPlayerCount(roomId);
    await updateWerewolfLobbySettings(roomId, {
      selectedDeck: getRecommendedDeckForPlayerCount(seated.length),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/players`);
  }
}

export async function startWerewolfMatch(
  roomId: string,
  players: FirestorePlayer[],
  selectedDeck: WerewolfRoleId[],
  discussionMinutes: WerewolfDiscussionMinutes
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      const prev = getWerewolfStateFromRoom(room, players.length);
      const nextRound = (prev.roundNumber || 0) + 1;

      const matchState = createInitialWerewolfMatchState(
        players.map((p) => ({
          id: p.id,
          name: p.name,
          isFriendSeat: p.isFriendSeat,
        })),
        selectedDeck,
        discussionMinutes,
        nextRound
      );

      // If every player is already peek-ready (e.g. all bots/friend seats), start night immediately
      const allReady = Object.values(matchState.seatRoles).every(
        (s) => s.hasPeekedDeal
      );
      const nowIso = new Date().toISOString();
      if (allReady) {
        matchState.nightStepIndex = 0;
        matchState.nightStepStartedAt = nowIso;
      }

      tx.update(roomRef, {
        status: allReady ? 'ww_night' : 'ww_deal_roles',
        winnerTeam: 'in_progress',
        gameState: matchState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function confirmWerewolfRolePeek(
  roomId: string,
  playerId: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_deal_roles') return;

      const current = getWerewolfStateFromRoom(room);
      const seat = current.seatRoles[playerId];
      if (!seat || seat.hasPeekedDeal) return;

      const nextSeatRoles = {
        ...current.seatRoles,
        [playerId]: { ...seat, hasPeekedDeal: true },
      };

      const allReady = Object.values(nextSeatRoles).every(
        (s) => s.hasPeekedDeal
      );
      const nowIso = new Date().toISOString();
      const nextState: WerewolfGameState = {
        ...current,
        seatRoles: nextSeatRoles,
        ...(allReady
          ? {
              nightStepIndex: 0,
              nightStepStartedAt: nowIso,
              lastEventId: `ww_night_start_${Date.now()}`,
              lastEventSummaryTh: 'ทุกคนดูบทบาทครบแล้ว เข้าสู่ค่ำคืนหมาป่า!',
            }
          : {}),
      };

      tx.update(roomRef, {
        ...(allReady ? { status: 'ww_night' } : {}),
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function forceStartWerewolfNight(roomId: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_deal_roles') return;
      const current = getWerewolfStateFromRoom(room);

      const nextSeatRoles: WerewolfGameState['seatRoles'] = {};
      for (const [uid, seat] of Object.entries(current.seatRoles)) {
        nextSeatRoles[uid] = { ...seat, hasPeekedDeal: true };
      }

      const nowIso = new Date().toISOString();
      const nextState: WerewolfGameState = {
        ...current,
        seatRoles: nextSeatRoles,
        nightStepIndex: 0,
        nightStepStartedAt: nowIso,
        lastEventId: `ww_night_force_${Date.now()}`,
        lastEventSummaryTh: 'เข้าสู่ช่วงกลางคืนของคืนหมาป่า',
      };

      tx.update(roomRef, {
        status: 'ww_night',
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function submitWerewolfNightAction(
  roomId: string,
  actorUid: string,
  action: WerewolfNightActionPayload
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_night') return;

      const current = getWerewolfStateFromRoom(room);
      const updated = applyWerewolfNightAction(current, actorUid, action);
      if (updated === current) return;

      tx.update(roomRef, {
        gameState: updated as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function advanceWerewolfNightStep(
  roomId: string,
  expectedStepIndex: number
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_night') return;

      const current = getWerewolfStateFromRoom(room);
      if (current.nightStepIndex !== expectedStepIndex) return;

      const nextIdx = current.nightStepIndex + 1;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      if (nextIdx < current.nightQueue.length) {
        const nextRole = current.nightQueue[nextIdx];
        const nextState: WerewolfGameState = {
          ...current,
          nightStepIndex: nextIdx,
          nightStepStartedAt: nowIso,
          lastEventId: `ww_step_${nextIdx}_${nowMs}`,
          lastEventSummaryTh: `คิวกลางคืนลำดับที่ ${nextIdx + 1}: ${nextRole}`,
        };
        tx.update(roomRef, {
          gameState: nextState as unknown as Record<string, unknown>,
          ...buildRoomActivityTimestamps(nowMs),
        });
      } else {
        const discussionMs = (current.discussionMinutes || 5) * 60 * 1000;
        const endsAt = new Date(nowMs + discussionMs).toISOString();
        const nextState: WerewolfGameState = {
          ...current,
          nightStepIndex: current.nightQueue.length,
          nightStepStartedAt: null,
          discussionEndsAt: endsAt,
          lastEventId: `ww_dawn_${nowMs}`,
          lastEventSummaryTh: 'อรุณสวัสดิ์! เริ่มจับเวลาถกเถียงหาตัวมนุษย์หมาป่า',
        };
        tx.update(roomRef, {
          status: 'ww_discussion',
          gameState: nextState as unknown as Record<string, unknown>,
          ...buildRoomActivityTimestamps(nowMs),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function extendWerewolfDiscussion(
  roomId: string,
  addSeconds: number = 60
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_discussion') return;
      const current = getWerewolfStateFromRoom(room);
      const baseMs = current.discussionEndsAt
        ? Math.max(Date.now(), Date.parse(current.discussionEndsAt))
        : Date.now();
      const nextState: WerewolfGameState = {
        ...current,
        discussionEndsAt: new Date(baseMs + addSeconds * 1000).toISOString(),
      };
      tx.update(roomRef, {
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function startWerewolfVoting(roomId: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_discussion') return;
      const current = getWerewolfStateFromRoom(room);
      const nextState: WerewolfGameState = {
        ...current,
        discussionEndsAt: null,
        lastEventId: `ww_vote_${Date.now()}`,
        lastEventSummaryTh: 'เปิดหีบโหวตพร้อมกันทั้งโต๊ะ!',
      };
      tx.update(roomRef, {
        status: 'ww_voting',
        gameState: nextState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function submitWerewolfVote(
  roomId: string,
  voterUid: string,
  targetUid: string,
  players: FirestorePlayer[]
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  let resolvedForElo: WerewolfResolution | null = null;
  let seatedEloParticipants: FirestorePlayer[] = players;
  let shouldRecordElo = false;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_voting') return;

      const current = getWerewolfStateFromRoom(room);
      if (voterUid === targetUid || !(targetUid in current.seatRoles)) return;
      if (current.votes[voterUid]) return;

      const nextVotes = {
        ...current.votes,
        [voterUid]: targetUid,
      };

      const seatIds = Object.keys(current.seatRoles);
      const allVoted = seatIds.every((uid) => Boolean(nextVotes[uid]));

      if (allVoted) {
        const candidateState: WerewolfGameState = {
          ...current,
          votes: nextVotes,
        };
        const resolution = resolveWerewolfVotes(candidateState);
        const finalState: WerewolfGameState = {
          ...candidateState,
          resolution,
          eloRecorded: true,
          lastEventId: `ww_finish_${Date.now()}`,
          lastEventSummaryTh: resolution.headlineTh,
        };
        resolvedForElo = resolution;
        shouldRecordElo = !current.eloRecorded;
        const playerById = new Map(players.map((p) => [p.id, p]));
        seatedEloParticipants = Object.values(current.seatRoles).map(
          (seat) =>
            playerById.get(seat.playerId) || {
              id: seat.playerId,
              name: seat.playerName,
              isHost: false,
              isReady: true,
              joinedAt: room.createdAt,
            }
        );

        tx.update(roomRef, {
          status: 'ww_finished',
          winnerTeam: mapResolutionToWinnerTeam(resolution),
          gameState: finalState as unknown as Record<string, unknown>,
          ...buildRoomActivityTimestamps(),
        });
      } else {
        const nextState: WerewolfGameState = {
          ...current,
          votes: nextVotes,
        };
        tx.update(roomRef, {
          gameState: nextState as unknown as Record<string, unknown>,
          ...buildRoomActivityTimestamps(),
        });
      }
    });

    if (shouldRecordElo && resolvedForElo) {
      const winnerSet = new Set<string>(
        (resolvedForElo as WerewolfResolution).winnerPlayerIds
      );
      try {
        await recordGameEloUpdates(
          seatedEloParticipants,
          'คืนหมาป่า (One Night Werewolf)',
          (p) => winnerSet.has(p.id)
        );
      } catch (eloError) {
        console.warn('Werewolf ELO update skipped:', eloError);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function forceResolveWerewolfVotes(
  roomId: string,
  players: FirestorePlayer[]
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  let resolvedForElo: WerewolfResolution | null = null;
  let seatedEloParticipants: FirestorePlayer[] = players;
  let shouldRecordElo = false;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_voting') return;

      const current = getWerewolfStateFromRoom(room);
      const resolution = resolveWerewolfVotes(current);
      const finalState: WerewolfGameState = {
        ...current,
        resolution,
        eloRecorded: true,
        lastEventId: `ww_finish_force_${Date.now()}`,
        lastEventSummaryTh: resolution.headlineTh,
      };
      resolvedForElo = resolution;
      shouldRecordElo = !current.eloRecorded;
      const playerById = new Map(players.map((p) => [p.id, p]));
      seatedEloParticipants = Object.values(current.seatRoles).map(
        (seat) =>
          playerById.get(seat.playerId) || {
            id: seat.playerId,
            name: seat.playerName,
            isHost: false,
            isReady: true,
            joinedAt: room.createdAt,
          }
      );

      tx.update(roomRef, {
        status: 'ww_finished',
        winnerTeam: mapResolutionToWinnerTeam(resolution),
        gameState: finalState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });

    if (shouldRecordElo && resolvedForElo) {
      const winnerSet = new Set<string>(
        (resolvedForElo as WerewolfResolution).winnerPlayerIds
      );
      try {
        await recordGameEloUpdates(
          seatedEloParticipants,
          'คืนหมาป่า (One Night Werewolf)',
          (p) => winnerSet.has(p.id)
        );
      } catch (eloError) {
        console.warn('Werewolf ELO update skipped:', eloError);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function resetWerewolfToLobby(
  roomId: string,
  players: FirestorePlayer[]
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      const current = getWerewolfStateFromRoom(room, players.length);
      const nextDeck =
        current.selectedDeck.length === players.length + 3
          ? current.selectedDeck
          : getRecommendedDeckForPlayerCount(players.length);

      const lobbyState: WerewolfGameState = {
        ...buildDefaultLobbyWerewolfState(
          players.length,
          current.roundNumber || 0,
          current.discussionMinutes || 5
        ),
        selectedDeck: nextDeck,
      };

      tx.update(roomRef, {
        status: 'lobby',
        winnerTeam: 'in_progress',
        gameState: lobbyState as unknown as Record<string, unknown>,
        ...buildRoomActivityTimestamps(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function forceSkipCurrentNightStep(roomId: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = { id: snap.id, ...(snap.data() as Omit<FirestoreRoom, 'id'>) };
      if (room.status !== 'ww_night') return;
      const current = getWerewolfStateFromRoom(room);
      const activeRole = getActiveNightStepRole(current);
      if (!activeRole) return;
      const nextIdx = current.nightStepIndex + 1;
      const nowMs = Date.now();
      if (nextIdx < current.nightQueue.length) {
        const nextRole = current.nightQueue[nextIdx];
        tx.update(roomRef, {
          gameState: {
            ...current,
            nightStepIndex: nextIdx,
            nightStepStartedAt: new Date(nowMs).toISOString(),
            lastEventId: `ww_skip_${nextIdx}_${nowMs}`,
            lastEventSummaryTh: `ข้ามไปคิวกลางคืนลำดับที่ ${nextIdx + 1}: ${nextRole}`,
          } as unknown as Record<string, unknown>,
          ...buildRoomActivityTimestamps(nowMs),
        });
      } else {
        const discussionMs = (current.discussionMinutes || 5) * 60 * 1000;
        tx.update(roomRef, {
          status: 'ww_discussion',
          gameState: {
            ...current,
            nightStepIndex: current.nightQueue.length,
            nightStepStartedAt: null,
            discussionEndsAt: new Date(nowMs + discussionMs).toISOString(),
            lastEventId: `ww_dawn_skip_${nowMs}`,
            lastEventSummaryTh: 'อรุณสวัสดิ์! เริ่มจับเวลาถกเถียงหาตัวมนุษย์หมาป่า',
          } as unknown as Record<string, unknown>,
          ...buildRoomActivityTimestamps(nowMs),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function touchWerewolfRoom(roomId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), buildRoomActivityTimestamps());
  } catch {
    // Best effort keep-alive
  }
}
