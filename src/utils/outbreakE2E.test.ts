import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isOutbreakGameState,
  OutbreakGameMode,
  OutbreakGameState,
} from '../data/outbreakData';
import { FirestorePlayer, FirestoreRoom } from '../firebase/table/types';
import { buildInitialGameScopedRoomFields } from '../firebase/table/roomHelpers';
import {
  autoFillOutbreakBots,
  getOutbreakStateFromRoom,
  resetOutbreakToLobby,
  startOutbreakMatch,
  stepOutbreakBotTurn,
  submitOutbreakAdvanceDefenseReveal,
  submitOutbreakAdvanceHorde,
  submitOutbreakBlindDefense,
  submitOutbreakDailyFood,
  submitOutbreakEndTurn,
  submitOutbreakLoot,
  submitOutbreakScapegoatVote,
  submitOutbreakTriggerEvent,
  updateOutbreakLobbyMode,
} from '../firebase/table/outbreakService';
import {
  advanceFromDefenseReveal,
  advanceFromHordeEvent,
  createHandItem,
  createInitialOutbreakMatchState,
  executeNextOutbreakBotStep,
  resolveOutbreakPhaseTimeout,
  triggerHordeEventCard,
} from './outbreakEngine';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function simulateFullBotMatch(
  playerCount: number,
  mode: OutbreakGameMode,
  seed: number
): { finalState: OutbreakGameState; steps: number } {
  const rng = createSeededRng(seed);
  const players = Array.from({ length: playerCount }, (_, idx) => ({
    id: `bot_${idx + 1}`,
    name: `บอท${idx + 1}`,
  }));

  let state = createInitialOutbreakMatchState(players, mode, 1, rng);
  let steps = 0;
  const maxSteps = 500;

  while (state.subPhase !== 'game_over' && steps < maxSteps) {
    steps += 1;
    const prev = state;

    if (state.subPhase === 'action' && state.activePlayerId) {
      state = executeNextOutbreakBotStep(state, state.activePlayerId, rng);
    } else if (state.subPhase === 'horde_event') {
      state = state.activeEventId
        ? advanceFromHordeEvent(state)
        : triggerHordeEventCard(state, rng);
    } else if (state.subPhase === 'alpha_turn' && state.activeAlphaId) {
      state = executeNextOutbreakBotStep(state, state.activeAlphaId, rng);
    } else if (state.subPhase === 'blind_defense') {
      const pendingTile = state.defenseTiles.find((dt) =>
        dt.playerIds.some((pid) => !dt.submissions[pid])
      );
      const pendingPid = pendingTile?.playerIds.find(
        (pid) => !pendingTile.submissions[pid]
      );
      state = pendingPid
        ? executeNextOutbreakBotStep(state, pendingPid, rng)
        : resolveOutbreakPhaseTimeout(state, rng);
    } else if (state.subPhase === 'defense_reveal') {
      state = advanceFromDefenseReveal(state);
    } else if (state.subPhase === 'scapegoat_vote') {
      const activeVote = state.scapegoatQueue[state.activeScapegoatIndex];
      const pendingVoter = activeVote?.voterIds.find(
        (pid) => !activeVote.votes[pid]
      );
      state = pendingVoter
        ? executeNextOutbreakBotStep(state, pendingVoter, rng)
        : resolveOutbreakPhaseTimeout(state, rng);
    } else if (state.subPhase === 'infection_check') {
      const pendingDraw = Object.values(state.players).find(
        (p) => !p.isAlphaZombie && !p.escaped && p.hp > 0 && p.needsInfectionDraw
      );
      state = pendingDraw
        ? executeNextOutbreakBotStep(state, pendingDraw.id, rng)
        : resolveOutbreakPhaseTimeout(state, rng);
    } else if (state.subPhase === 'end_of_day') {
      assert.ok(
        state.foodPendingIds.length > 0,
        `end_of_day must never stall with empty foodPendingIds (seed=${seed}, day=${state.day})`
      );
      state = executeNextOutbreakBotStep(state, state.foodPendingIds[0], rng);
    } else {
      state = resolveOutbreakPhaseTimeout(state, rng);
    }

    assert.notEqual(
      state,
      prev,
      `Bot simulation stalled at step=${steps}, subPhase=${prev.subPhase}, day=${prev.day}, seed=${seed}`
    );

    // Core invariants on every single tick
    for (const p of Object.values(state.players)) {
      assert.ok(p.hp >= 0 && p.hp <= p.maxHp, 'HP stays within [0, maxHp]');
      assert.ok(p.ap >= 0, 'AP never goes negative');
      if (p.hp === 0 && !p.escaped) {
        assert.equal(p.isAlphaZombie, true, 'Any 0 HP unescaped player must be Alpha Zombie');
      }
      if (!p.isAlphaZombie && !p.escaped && p.hp > 0) {
        assert.equal(
          state.tiles[p.tileIndex]?.revealed,
          true,
          'Living humans always stand on revealed tiles'
        );
      }
    }
  }

  assert.equal(
    state.subPhase,
    'game_over',
    `Match (mode=${mode}, players=${playerCount}, seed=${seed}) did not reach game_over within ${maxSteps} steps`
  );
  assert.ok(state.victory !== null);
  assert.ok(state.victory.headlineTh.length > 0);
  return { finalState: state, steps };
}

test('E2E Full-Match Bot Simulations: Quick (4p/6p) and Intense (5p/8p) complete cleanly across 12 seeds with zero soft-locks', () => {
  const configs: Array<{ players: number; mode: OutbreakGameMode; seed: number }> = [
    { players: 4, mode: 'quick', seed: 1001 },
    { players: 4, mode: 'quick', seed: 1002 },
    { players: 4, mode: 'quick', seed: 1003 },
    { players: 6, mode: 'quick', seed: 2001 },
    { players: 6, mode: 'quick', seed: 2002 },
    { players: 6, mode: 'quick', seed: 2003 },
    { players: 5, mode: 'intense', seed: 3001 },
    { players: 5, mode: 'intense', seed: 3002 },
    { players: 5, mode: 'intense', seed: 3003 },
    { players: 8, mode: 'intense', seed: 4001 },
    { players: 8, mode: 'intense', seed: 4002 },
    { players: 8, mode: 'intense', seed: 4003 },
  ];

  for (const cfg of configs) {
    const { finalState, steps } = simulateFullBotMatch(
      cfg.players,
      cfg.mode,
      cfg.seed
    );
    assert.ok(steps > 0 && steps < 500);
    assert.ok(
      ['escape', 'survival', 'zombie', 'carrier'].includes(
        finalState.victory!.winType
      )
    );
  }
});

test('E2E Full Service Lifecycle (Lobby -> Mode -> AutoFill -> Start -> 409 Retry -> Concurrent Defense/Scapegoat/Food -> Victory/ELO -> Rematch)', async () => {
  const roomId = 'room_ob_e2e_1';
  const nowIso = new Date().toISOString();
  const scopedFields = buildInitialGameScopedRoomFields('outbreak-district', 'u1');

  const store: {
    version: number;
    room: Record<string, unknown>;
    players: Record<string, Record<string, unknown>>;
    injectOneTimeConflict: boolean;
    eloRecords: Array<{
      entries: Array<{ uid: string; won: boolean }>;
      favoriteGameTitle: string;
    }>;
  } = {
    version: 1,
    room: {
      id: roomId,
      roomCode: '9911',
      roomName: 'เขตกักกัน E2E',
      gameId: 'outbreak-district',
      hostId: 'u1',
      hostName: 'ผู้บัญชาการเอก',
      status: 'lobby',
      nightHour: 0,
      stolenHour: 0,
      winnerTeam: 'in_progress',
      playerCount: 2,
      maxPlayers: 8,
      createdAt: nowIso,
      updatedAt: nowIso,
      ...scopedFields,
    },
    players: {
      u1: { id: 'u1', name: 'ผู้บัญชาการเอก', isHost: true, isReady: true, joinedAt: nowIso },
      u2: { id: 'u2', name: 'ผู้รอดชีวิตโท', isHost: false, isReady: true, joinedAt: nowIso },
    },
    injectOneTimeConflict: false,
    eloRecords: [],
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = String(init?.method || 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : null;

    const jsonRes = (status: number, payload: unknown) =>
      new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });

    if (url.endsWith('/api/enterprise/leaderboard/record') && method === 'POST') {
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
        return jsonRes(409, { error: 'Version conflict (simulated E2E race)' });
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
          else store.players[op.playerId] = { ...(store.players[op.playerId] || {}), ...(op.data || {}) };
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

  try {
    // 1. Switch mode to intense in lobby & autofill bots to 4 seats
    await updateOutbreakLobbyMode(roomId, 'intense', 4);
    assert.equal(
      getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom).mode,
      'intense'
    );

    await autoFillOutbreakBots(roomId, 4);
    const seatedPlayers = Object.values(store.players) as unknown as FirestorePlayer[];
    assert.equal(seatedPlayers.length, 4);
    assert.equal(store.room.playerCount, 4);

    // 2. Start Match + verify duplicate start guard & no-op write guard
    await startOutbreakMatch(roomId, seatedPlayers);
    assert.equal(store.room.status, 'ob_action');
    const started = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
    assert.equal(started.mode, 'intense');
    assert.equal(started.roundMatchNumber, 1);

    const versionAfterStart = store.version;
    await startOutbreakMatch(roomId, seatedPlayers);
    assert.equal(store.version, versionAfterStart, 'Duplicate start must not write');

    const nonActiveId = started.turnOrderIds.find((id) => id !== started.activePlayerId)!;
    await submitOutbreakLoot(roomId, seatedPlayers, nonActiveId);
    assert.equal(store.version, versionAfterStart, 'Wrong-turn loot must skip transaction write');

    // 3. Optimistic Concurrency 409 Retry during active player loot
    store.injectOneTimeConflict = true;
    await submitOutbreakLoot(roomId, seatedPlayers, started.activePlayerId!);
    assert.equal(store.injectOneTimeConflict, false);
    const afterLoot = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
    assert.equal(afterLoot.players[started.activePlayerId!].ap, 1);

    // Finish all 4 action turns -> horde_event
    for (let i = 0; i < 4; i++) {
      const gs = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
      if (gs.subPhase !== 'action' || !gs.activePlayerId) break;
      await submitOutbreakEndTurn(roomId, seatedPlayers, gs.activePlayerId);
    }
    assert.equal(store.room.status, 'ob_horde_event');

    // Trigger Horde Event -> Advance -> verify transition
    await submitOutbreakTriggerEvent(roomId, seatedPlayers);
    assert.ok(
      getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom).activeEventId !== null
    );
    await submitOutbreakAdvanceHorde(roomId, seatedPlayers);

    // 4. Concurrent Promise.all Blind Defense + Panic Scapegoat Vote
    const gsBase = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
    const startIdx = gsBase.players.u1.tileIndex;
    const bat = createHandItem('baseball_bat', () => 0.1);
    store.room.gameState = {
      ...gsBase,
      day: 3,
      stage: 'panic',
      subPhase: 'blind_defense',
      tiles: gsBase.tiles.map((t, i) =>
        i === startIdx ? { ...t, zombies: 4, tankHp: 0 } : { ...t, zombies: 0, tankHp: 0 }
      ),
      players: {
        ...gsBase.players,
        u1: { ...gsBase.players.u1, hp: 3, tileIndex: startIdx, hand: [bat] },
        u2: { ...gsBase.players.u2, hp: 3, tileIndex: startIdx, hand: [] },
      },
      defenseTiles: [
        {
          tileIndex: startIdx,
          playerIds: ['u1', 'u2'],
          initialZombies: 4,
          initialTankHp: 0,
          submissions: {},
          resolved: false,
          totalAttack: 0,
          totalThreat: 4,
          succeeded: false,
          loudTriggered: false,
          gasExploded: false,
          summaryTh: '',
        },
      ],
    } as unknown as Record<string, unknown>;
    store.room.status = 'ob_blind_defense';

    await Promise.all([
      submitOutbreakBlindDefense(roomId, seatedPlayers, 'u1', [bat.instanceId], false),
      submitOutbreakBlindDefense(roomId, seatedPlayers, 'u2', [], true),
    ]);
    assert.equal(store.room.status, 'ob_defense_reveal');

    await submitOutbreakAdvanceDefenseReveal(roomId, seatedPlayers);
    assert.equal(store.room.status, 'ob_scapegoat_vote');

    // Concurrent Scapegoat Vote -> u2 receives 2 votes (unanimous) -> u2 loses 1 HP -> infection_check
    await Promise.all([
      submitOutbreakScapegoatVote(roomId, seatedPlayers, 'u1', 'u2'),
      submitOutbreakScapegoatVote(roomId, seatedPlayers, 'u2', 'u2'),
    ]);
    assert.equal(store.room.status, 'ob_infection_check');
    const afterScape = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
    assert.equal(afterScape.players.u2.hp, 2);

    // 5. Concurrent Daily Food Drain on Final Day -> Survival Victory -> ELO fires ONCE for humans only
    const preFinal = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
    const botIds = Object.keys(preFinal.players).filter((id) => id.startsWith('bot_'));
    const nextPlayers = { ...preFinal.players };
    botIds.forEach((bid) => {
      nextPlayers[bid] = {
        ...nextPlayers[bid],
        hp: 0,
        isAlphaZombie: true,
        zombieAp: 2,
      };
    });
    nextPlayers.u1 = {
      ...nextPlayers.u1,
      hp: 2,
      infectionStatus: 'safe',
      hand: [createHandItem('canned_food', () => 0.2)],
    };
    nextPlayers.u2 = {
      ...nextPlayers.u2,
      hp: 2,
      infectionStatus: 'infected',
      infectionCountdown: 2,
      hand: [createHandItem('clean_water', () => 0.3)],
    };

    store.room.gameState = {
      ...preFinal,
      day: preFinal.maxDays,
      subPhase: 'end_of_day',
      foodPendingIds: ['u1', 'u2'],
      players: nextPlayers,
    } as unknown as Record<string, unknown>;
    store.room.status = 'ob_end_of_day';

    await Promise.all([
      submitOutbreakDailyFood(roomId, seatedPlayers, 'u1', nextPlayers.u1.hand[0].instanceId),
      submitOutbreakDailyFood(roomId, seatedPlayers, 'u2', nextPlayers.u2.hand[0].instanceId),
    ]);

    const wonState = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
    assert.equal(wonState.subPhase, 'game_over');
    assert.equal(store.room.status, 'ob_game_over');
    assert.equal(store.room.winnerTeam, 'ob_survival');
    assert.equal(wonState.eloRecorded, true);
    assert.equal(store.eloRecords.length, 1);
    assert.deepEqual(
      store.eloRecords[0].entries.map((e) => e.uid).sort(),
      ['u1', 'u2']
    );
    assert.equal(
      store.eloRecords[0].entries.find((e) => e.uid === 'u1')?.won,
      true
    );
    assert.equal(
      store.eloRecords[0].entries.find((e) => e.uid === 'u2')?.won,
      false,
      'Infected human u2 must NOT count as clean survivor winner'
    );

    // Extra bot step after game_over must NOT mutate or duplicate ELO
    const versionAtWin = store.version;
    await stepOutbreakBotTurn(roomId, seatedPlayers, botIds[0]);
    assert.equal(store.version, versionAtWin);
    assert.equal(store.eloRecords.length, 1);

    // 6. Reset to Lobby & Start Rematch Round 2 preserving intense mode
    await resetOutbreakToLobby(roomId, seatedPlayers.length);
    assert.equal(store.room.status, 'lobby');
    const lobbyAgain = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
    assert.equal(lobbyAgain.mode, 'intense');
    assert.equal(lobbyAgain.eloRecorded, false);
    assert.ok(isOutbreakGameState(lobbyAgain));

    await startOutbreakMatch(roomId, seatedPlayers);
    const round2 = getOutbreakStateFromRoom(store.room as unknown as FirestoreRoom);
    assert.equal(store.room.status, 'ob_action');
    assert.equal(round2.roundMatchNumber, 2);
    assert.equal(round2.day, 1);
    assert.equal(round2.mode, 'intense');
    assert.equal(round2.eloRecorded, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
