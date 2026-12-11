import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  WEREWOLF_ROLE_META,
  WerewolfGameState,
  WerewolfNightActionPayload,
  WerewolfRoleId,
  getRecommendedDeckForPlayerCount,
  isWerewolfGameState,
} from '../data/werewolfData';
import {
  applyWerewolfNightAction,
  buildBotNightAction,
  buildBotVoteTarget,
  buildNightQueue,
  createInitialWerewolfMatchState,
  getActiveNightStepRole,
  getActorsForNightRole,
  isCurrentNightStepComplete,
  resolveWerewolfVotes,
  validateWerewolfDeck,
} from './werewolfEngine';
import { buildInitialGameScopedRoomFields } from '../firebase/table/roomHelpers';
import { FirestorePlayer, FirestoreRoom } from '../firebase/table/types';
import {
  advanceWerewolfNightStep,
  autoFillWerewolfBots,
  confirmWerewolfRolePeek,
  extendWerewolfDiscussion,
  forceResolveWerewolfVotes,
  forceSkipCurrentNightStep,
  forceStartWerewolfNight,
  getWerewolfStateFromRoom,
  resetWerewolfToLobby,
  startWerewolfMatch,
  startWerewolfVoting,
  submitWerewolfNightAction,
  submitWerewolfVote,
  updateWerewolfLobbySettings,
} from '../firebase/table/werewolfService';

interface MockRoomStore {
  version: number;
  room: Record<string, unknown>;
  players: Record<string, Record<string, unknown>>;
  injectOneTimeConflict: boolean;
  failLeaderboardWith500: boolean;
  eloRecords: Array<{
    entries: Array<{ uid: string; name: string; won: boolean }>;
    favoriteGameTitle: string;
  }>;
}

function createMockFetch(store: MockRoomStore, roomId: string): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = String(init?.method || 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : null;

    const jsonRes = (status: number, payload: unknown) =>
      new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });

    if (url.endsWith('/api/enterprise/leaderboard/record') && method === 'POST') {
      if (store.failLeaderboardWith500) {
        return jsonRes(500, { error: 'Simulated leaderboard outage' });
      }
      store.eloRecords.push(body);
      return jsonRes(200, { ok: true });
    }

    if (url.endsWith(`/api/enterprise/rooms/${roomId}`) && method === 'GET') {
      return jsonRes(200, {
        id: roomId,
        version: store.version,
        room: structuredClone(store.room),
        players: structuredClone(store.players),
      });
    }

    if (url.endsWith(`/api/enterprise/rooms/${roomId}`) && method === 'PATCH') {
      if (store.injectOneTimeConflict) {
        store.injectOneTimeConflict = false;
        store.version += 1;
        return jsonRes(409, { error: 'Simulated 409 optimistic lock race' });
      }
      if (
        body &&
        typeof body.expectedVersion === 'number' &&
        body.expectedVersion !== store.version
      ) {
        return jsonRes(409, { error: 'Version mismatch' });
      }
      const patch = { ...(body || {}) };
      delete patch.expectedVersion;
      store.room = { ...store.room, ...patch };
      store.version += 1;
      return jsonRes(200, {
        id: roomId,
        version: store.version,
        room: structuredClone(store.room),
        players: structuredClone(store.players),
      });
    }

    if (url.endsWith('/api/enterprise/rooms/batch') && method === 'POST') {
      const ops = (body?.ops || []) as Array<{
        type: 'set' | 'update' | 'delete';
        target: 'room' | 'player';
        playerId?: string;
        data?: Record<string, unknown>;
      }>;
      for (const op of ops) {
        if (op.target === 'player' && op.playerId) {
          if (op.type === 'delete') delete store.players[op.playerId];
          else if (op.type === 'set') store.players[op.playerId] = { ...(op.data || {}) };
          else {
            store.players[op.playerId] = {
              ...(store.players[op.playerId] || {}),
              ...(op.data || {}),
            };
          }
        } else if (op.target === 'room') {
          store.room = { ...store.room, ...(op.data || {}) };
        }
      }
      store.version += 1;
      return jsonRes(200, {
        ok: true,
        touchedRoomIds: [roomId],
        snapshots: [
          {
            id: roomId,
            version: store.version,
            room: structuredClone(store.room),
            players: structuredClone(store.players),
          },
        ],
      });
    }

    return jsonRes(404, { error: `Unhandled route: ${method} ${url}` });
  }) as typeof fetch;
}

function buildHumanActionForStep(
  state: WerewolfGameState,
  uid: string
): WerewolfNightActionPayload {
  const activeRole = getActiveNightStepRole(state);
  const others = Object.values(state.seatRoles).filter((s) => s.playerId !== uid);
  switch (activeRole) {
    case 'werewolf':
      return others.some((o) => o.initialRole === 'werewolf')
        ? { type: 'acknowledge' }
        : { type: 'werewolf_peek_center', centerIndex: 0 };
    case 'seer':
      return others.length > 0
        ? { type: 'seer_peek_player', targetPlayerId: others[0].playerId }
        : { type: 'seer_peek_centers', centerIndices: [0, 1] };
    case 'robber':
      return others.length > 0
        ? { type: 'robber_swap', targetPlayerId: others[0].playerId }
        : { type: 'robber_skip' };
    case 'troublemaker':
      return others.length >= 2
        ? {
            type: 'troublemaker_swap',
            targetAId: others[0].playerId,
            targetBId: others[1].playerId,
          }
        : { type: 'troublemaker_skip' };
    case 'drunk':
      return { type: 'drunk_swap_center', centerIndex: 2 };
    default:
      return { type: 'acknowledge' };
  }
}

describe('One Night Ultimate Werewolf E2E Flows', () => {
  it('validates role limits, center deck counts, and no-werewolf edge resolutions', () => {
    assert.equal(validateWerewolfDeck(['werewolf', 'seer', 'robber', 'villager', 'villager'], 2).valid, false);
    assert.equal(validateWerewolfDeck(getRecommendedDeckForPlayerCount(10), 11).valid, false);
    assert.equal(
      validateWerewolfDeck(['werewolf', 'werewolf', 'werewolf', 'seer', 'robber', 'villager'], 3).valid,
      false
    );

    // 10-player maximum match creation preserves exact 13 cards (10 seats + 3 center)
    const tenPlayers = Array.from({ length: 10 }, (_, idx) => ({
      id: idx === 0 ? 'u1' : `bot_${idx}`,
      name: `Player ${idx + 1}`,
    }));
    const deck10 = getRecommendedDeckForPlayerCount(10);
    const match10 = createInitialWerewolfMatchState(tenPlayers, deck10, 7, 1);
    assert.equal(Object.keys(match10.seatRoles).length, 10);
    assert.equal(match10.centerCards.length, 3);
    assert.equal(match10.discussionMinutes, 7);

    // Zero-werewolf + Minion eliminated -> nobody wins (not even Minion)
    const minionDeadState: WerewolfGameState = {
      roundNumber: 1,
      selectedDeck: ['minion', 'seer', 'robber', 'villager', 'werewolf', 'werewolf', 'drunk'],
      discussionMinutes: 5,
      discussionEndsAt: null,
      centerCards: [
        { slotIndex: 0, labelTh: 'กลางซ้าย', initialRole: 'werewolf', currentRole: 'werewolf' },
        { slotIndex: 1, labelTh: 'กลางตรงกลาง', initialRole: 'werewolf', currentRole: 'werewolf' },
        { slotIndex: 2, labelTh: 'กลางขวา', initialRole: 'drunk', currentRole: 'drunk' },
      ],
      seatRoles: {
        p1: { playerId: 'p1', playerName: 'Minion', initialRole: 'minion', currentRole: 'minion', hasPeekedDeal: true, hasActedNight: true, nightResultTh: '' },
        p2: { playerId: 'p2', playerName: 'Seer', initialRole: 'seer', currentRole: 'seer', hasPeekedDeal: true, hasActedNight: true, nightResultTh: '' },
        p3: { playerId: 'p3', playerName: 'Robber', initialRole: 'robber', currentRole: 'robber', hasPeekedDeal: true, hasActedNight: true, nightResultTh: '' },
        p4: { playerId: 'p4', playerName: 'Villager', initialRole: 'villager', currentRole: 'villager', hasPeekedDeal: true, hasActedNight: true, nightResultTh: '' },
      },
      nightQueue: buildNightQueue(['minion', 'seer', 'robber', 'villager', 'werewolf', 'werewolf', 'drunk']),
      nightStepIndex: 0,
      nightStepStartedAt: null,
      nightLog: [],
      votes: { p1: 'p2', p2: 'p1', p3: 'p1', p4: 'p1' },
      resolution: null,
      eloRecorded: false,
      lastEventId: 'test',
      lastEventSummaryTh: '',
    };
    const nobodyRes = resolveWerewolfVotes(minionDeadState);
    assert.deepEqual(nobodyRes.winningTeams, []);
    assert.deepEqual(nobodyRes.winnerPlayerIds, []);
  });

  it('runs complete Plus-tier 4-seat E2E flow from lobby auto-fill through night, voting, ELO, and rematch', async () => {
    const roomId = 'ww_e2e_plus_1';
    const nowIso = new Date().toISOString();
    const scopedFields = buildInitialGameScopedRoomFields('werewolf-night', 'u1');

    const store: MockRoomStore = {
      version: 1,
      room: {
        id: roomId,
        roomCode: '4455',
        roomName: 'หมู่บ้านทดสอบ Plus',
        gameId: 'werewolf-night',
        hostId: 'u1',
        hostName: 'โฮสต์ต้น',
        status: 'lobby',
        nightHour: 0,
        stolenHour: 0,
        winnerTeam: 'in_progress',
        playerCount: 1,
        maxPlayers: 4, // Plus package 4-seat ceiling!
        createdAt: nowIso,
        updatedAt: nowIso,
        ...scopedFields,
      },
      players: {
        u1: { id: 'u1', name: 'โฮสต์ต้น', isHost: true, isReady: true, joinedAt: nowIso },
      },
      injectOneTimeConflict: false,
      failLeaderboardWith500: false,
      eloRecords: [],
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = createMockFetch(store, roomId);

    try {
      // 1. Plus-tier Auto-Fill clamps requested 5 to room.maxPlayers (4) and sets 7-card deck
      await autoFillWerewolfBots(roomId, 5);
      const seatedPlayers = Object.values(store.players) as unknown as FirestorePlayer[];
      assert.equal(seatedPlayers.length, 4, 'Plus 4-seat room must never overfill to 5');
      assert.equal(store.room.playerCount, 4);

      const lobbyState = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.equal(lobbyState.selectedDeck.length, 7);
      assert.equal(validateWerewolfDeck(lobbyState.selectedDeck, 4).valid, true);

      // Update lobby discussion time to 3 minutes
      await updateWerewolfLobbySettings(roomId, { discussionMinutes: 3 });
      assert.equal(
        getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom).discussionMinutes,
        3
      );

      // 2. Start Match -> ww_deal_roles (bots auto-ready, human u1 waiting)
      await startWerewolfMatch(
        roomId,
        seatedPlayers,
        lobbyState.selectedDeck,
        3
      );
      assert.equal(store.room.status, 'ww_deal_roles');
      const dealt = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.equal(dealt.roundNumber, 1);
      assert.equal(dealt.centerCards.length, 3);
      assert.equal(dealt.seatRoles.u1.hasPeekedDeal, false);
      for (const p of seatedPlayers.filter((s) => s.id.startsWith('bot_'))) {
        assert.equal(dealt.seatRoles[p.id].hasPeekedDeal, true);
      }

      // 3. Human confirms peek -> transitions cleanly into ww_night
      await confirmWerewolfRolePeek(roomId, 'u1');
      assert.equal(store.room.status, 'ww_night');
      const nightStart = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.equal(nightStart.nightStepIndex, 0);

      // 4. Execute entire nightQueue (both actor steps and center-bluff steps) + 409 conflict retry
      let safetySteps = 0;
      while (store.room.status === 'ww_night' && safetySteps < 20) {
        safetySteps += 1;
        const ww = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
        const activeRole = getActiveNightStepRole(ww);
        assert.ok(activeRole, 'Active night step role must exist while in ww_night');

        const actors = getActorsForNightRole(ww, activeRole);
        for (const actor of actors) {
          if (actor.hasActedNight) continue;
          const payload = actor.playerId.startsWith('bot_')
            ? buildBotNightAction(ww, actor.playerId)
            : buildHumanActionForStep(
                getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom),
                actor.playerId
              );

          // Inject a real 409 race once during night actions to prove retry recovery
          if (safetySteps === 1) {
            store.injectOneTimeConflict = true;
          }
          await submitWerewolfNightAction(roomId, actor.playerId, payload);
        }

        const afterActions = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
        if (actors.length > 0) {
          assert.equal(isCurrentNightStepComplete(afterActions), true);
        } else {
          // Center-card bluff step has 0 actors and must stay false until timer/advance
          assert.equal(isCurrentNightStepComplete(afterActions), false);
        }

        await advanceWerewolfNightStep(roomId, afterActions.nightStepIndex);
      }

      assert.equal(store.room.status, 'ww_discussion');
      const dawn = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.ok(dawn.discussionEndsAt, 'Discussion end timestamp must be populated');
      const initialEndsMs = Date.parse(dawn.discussionEndsAt!);

      // Verify card conservation invariant: exact multiset of roles preserved across swaps
      const startCounts: Record<string, number> = {};
      const endCounts: Record<string, number> = {};
      for (const r of lobbyState.selectedDeck) startCounts[r] = (startCounts[r] ?? 0) + 1;
      for (const s of Object.values(dawn.seatRoles)) {
        endCounts[s.currentRole] = (endCounts[s.currentRole] ?? 0) + 1;
      }
      for (const c of dawn.centerCards) {
        endCounts[c.currentRole] = (endCounts[c.currentRole] ?? 0) + 1;
      }
      assert.deepEqual(endCounts, startCounts, 'Total roles across seats + center must remain invariant');

      // 5. Extend discussion timer & open voting
      await extendWerewolfDiscussion(roomId, 60);
      const extended = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.ok(Date.parse(extended.discussionEndsAt!) >= initialEndsMs + 59_000);

      await startWerewolfVoting(roomId);
      assert.equal(store.room.status, 'ww_voting');
      assert.equal(
        getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom).discussionEndsAt,
        null
      );

      // 6. Voting guards (self-vote ignored, duplicate vote ignored) + all votes trigger resolution
      const versionBeforeInvalidVote = store.version;
      await submitWerewolfVote(roomId, 'u1', 'u1', seatedPlayers);
      assert.equal(store.version, versionBeforeInvalidVote, 'Self-vote must be rejected');

      const nonHostBot = seatedPlayers.find((p) => p.id !== 'u1')!;
      await submitWerewolfVote(roomId, 'u1', nonHostBot.id, seatedPlayers);
      const versionAfterFirstVote = store.version;
      await submitWerewolfVote(roomId, 'u1', nonHostBot.id, seatedPlayers);
      assert.equal(store.version, versionAfterFirstVote, 'Duplicate vote by u1 must be rejected');

      // Also verify non-seated spectator is NOT included in ELO record
      const playersWithSpectator: FirestorePlayer[] = [
        ...seatedPlayers,
        { id: 'spectator_ipad', name: 'จอกลางผู้ชม', isHost: false, isReady: true, joinedAt: nowIso },
      ];

      const botSeats = seatedPlayers.filter((p) => p.id !== 'u1');
      for (const bot of botSeats) {
        const currentWw = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
        const targetId = buildBotVoteTarget(currentWw, bot.id);
        await submitWerewolfVote(roomId, bot.id, targetId, playersWithSpectator);
      }

      assert.equal(store.room.status, 'ww_finished');
      const finished = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.ok(finished.resolution, 'Resolution payload must be persisted');
      assert.equal(finished.eloRecorded, true);
      assert.notEqual(store.room.winnerTeam, 'in_progress');

      // ELO fires exactly once and only for seated human participant u1 (bots & spectators excluded)
      assert.equal(store.eloRecords.length, 1);
      assert.deepEqual(
        store.eloRecords[0].entries.map((e) => e.uid),
        ['u1']
      );
      assert.equal(
        store.eloRecords[0].entries[0].won,
        finished.resolution!.winnerPlayerIds.includes('u1')
      );

      // Extra vote/force-resolve call after finish must NOT duplicate ELO
      const versionAtFinish = store.version;
      await forceResolveWerewolfVotes(roomId, playersWithSpectator);
      assert.equal(store.version, versionAtFinish);
      assert.equal(store.eloRecords.length, 1);

      // 7. Rematch -> back to lobby & start Round 2 cleanly
      await resetWerewolfToLobby(roomId, seatedPlayers);
      assert.equal(store.room.status, 'lobby');
      assert.equal(store.room.winnerTeam, 'in_progress');
      const lobbyRound2 = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.equal(lobbyRound2.discussionMinutes, 3);
      assert.equal(lobbyRound2.selectedDeck.length, 7);
      assert.equal(lobbyRound2.eloRecorded, false);
      assert.equal(lobbyRound2.resolution, null);
      assert.deepEqual(lobbyRound2.votes, {});

      await startWerewolfMatch(roomId, seatedPlayers, lobbyRound2.selectedDeck, 3);
      const round2 = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.equal(round2.roundNumber, 2);
      assert.equal(round2.eloRecorded, false);
      assert.equal(Object.keys(round2.votes).length, 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('supports friend-seat direct night flow, forceStart, forceSkip, and resilient forceResolve when ELO API fails', async () => {
    const roomId = 'ww_e2e_resilience_1';
    const nowIso = new Date().toISOString();
    const scopedFields = buildInitialGameScopedRoomFields('werewolf-night', 'host_u');

    const store: MockRoomStore = {
      version: 1,
      room: {
        id: roomId,
        roomCode: '7788',
        roomName: 'โต๊ะจอกลางทดสอบ',
        gameId: 'werewolf-night',
        hostId: 'host_u',
        hostName: 'ผู้จัดโต๊ะ',
        status: 'lobby',
        nightHour: 0,
        stolenHour: 0,
        winnerTeam: 'in_progress',
        playerCount: 3,
        maxPlayers: 10,
        createdAt: nowIso,
        updatedAt: nowIso,
        ...scopedFields,
      },
      players: {
        friend_1: { id: 'friend_1', name: 'เพื่อนโต๊ะ 1', isHost: true, isReady: true, isFriendSeat: true, joinedAt: nowIso },
        bot_1: { id: 'bot_1', name: 'บอท 1', isHost: false, isReady: true, joinedAt: nowIso },
        bot_2: { id: 'bot_2', name: 'บอท 2', isHost: false, isReady: true, joinedAt: nowIso },
      },
      injectOneTimeConflict: false,
      failLeaderboardWith500: true, // Leaderboard outage must not break match completion
      eloRecords: [],
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = createMockFetch(store, roomId);

    try {
      const seats3 = Object.values(store.players) as unknown as FirestorePlayer[];
      const deck3: WerewolfRoleId[] = ['werewolf', 'seer', 'robber', 'troublemaker', 'drunk', 'villager'];

      // All seats are friendSeat/bot -> startWerewolfMatch skips ww_deal_roles directly to ww_night!
      await startWerewolfMatch(roomId, seats3, deck3, 5);
      assert.equal(store.room.status, 'ww_night');

      // Verify forceSkipCurrentNightStep skips all remaining steps cleanly until ww_discussion
      let guard = 0;
      while (store.room.status === 'ww_night' && guard < 10) {
        guard += 1;
        await forceSkipCurrentNightStep(roomId);
      }
      assert.equal(store.room.status, 'ww_discussion');

      // Verify forceStartWerewolfNight when humans are still waiting in ww_deal_roles
      store.room.status = 'ww_deal_roles';
      const wwBeforeForce = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      store.room.gameState = {
        ...wwBeforeForce,
        seatRoles: {
          ...wwBeforeForce.seatRoles,
          friend_1: { ...wwBeforeForce.seatRoles.friend_1, hasPeekedDeal: false },
        },
      } as unknown as Record<string, unknown>;
      await forceStartWerewolfNight(roomId);
      assert.equal(store.room.status, 'ww_night');
      assert.equal(
        getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom).seatRoles.friend_1.hasPeekedDeal,
        true
      );

      // Jump to voting, cast partial votes, forceResolve while ELO API returns 500
      while (store.room.status === 'ww_night') {
        await forceSkipCurrentNightStep(roomId);
      }
      await startWerewolfVoting(roomId);
      assert.equal(store.room.status, 'ww_voting');

      await submitWerewolfVote(roomId, 'friend_1', 'bot_1', seats3);
      await forceResolveWerewolfVotes(roomId, seats3);

      assert.equal(store.room.status, 'ww_finished', 'Match must finish cleanly even if leaderboard returns 500');
      const finalState = getWerewolfStateFromRoom(store.room as unknown as FirestoreRoom);
      assert.ok(finalState.resolution);
      assert.equal(isWerewolfGameState(finalState), true);
      assert.ok(WEREWOLF_ROLE_META[finalState.seatRoles.friend_1.currentRole]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
