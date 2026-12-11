import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AYUTTHAYA_RESOURCE_IDS,
  AyutthayaGameState,
  isAyutthayaGameState,
} from '../data/ayutthayaData';
import { FirestorePlayer, FirestoreRoom } from '../firebase/table/types';
import {
  buildAyutthayaCanal,
  buildAyutthayaVillage,
  createInitialAyutthayaMatchState,
  executeBankOrPortTrade,
  getValidBuildCanalEdges,
  getValidSetupCanalEdges,
  getValidSetupVillageVertices,
  placeSetupCanal,
  placeSetupVillage,
  playRoyalDecreeCard,
  proposePlayerTrade,
  recomputeAwardsAndPrestige,
  respondToPlayerTrade,
  rollAyutthayaDice,
} from './ayutthayaEngine';
import { buildInitialGameScopedRoomFields } from '../firebase/table/roomHelpers';
import {
  autoFillAyutthayaBots,
  getAyutthayaStateFromRoom,
  resetAyutthayaToLobby,
  shuffleAyutthayaLobbyMap,
  startAyutthayaMatch,
  stepAyutthayaBotTurn,
  submitAyutthayaMonsoonDiscard,
  submitAyutthayaRollDice,
  submitAyutthayaSetupCanal,
  submitAyutthayaSetupVillage,
} from '../firebase/table/ayutthayaService';

function completeSnakeDraft(initial: AyutthayaGameState): AyutthayaGameState {
  let state = initial;
  while (
    state.subPhase === 'setup_village' ||
    state.subPhase === 'setup_canal'
  ) {
    const pid = state.activePlayerId;
    if (state.subPhase === 'setup_village') {
      const validV = getValidSetupVillageVertices(state);
      state = placeSetupVillage(state, pid, validV[0]);
    } else {
      const validE = getValidSetupCanalEdges(state);
      state = placeSetupCanal(state, pid, validE[0]);
    }
  }
  return state;
}

function getAdjacentEdges(
  state: AyutthayaGameState,
  edgeId: number,
  excludeEdgeIds: Set<number>
): number[] {
  const edge = state.edges[edgeId];
  if (!edge) return [];
  const nextIds = [
    ...state.vertices[edge.v1].incidentEdgeIds,
    ...state.vertices[edge.v2].incidentEdgeIds,
  ];
  return nextIds.filter((id) => !excludeEdgeIds.has(id));
}

function findSimpleEdgePath(
  state: AyutthayaGameState,
  startEdgeId: number,
  targetLength: number,
  blockedEdgeIds: Set<number>
): number[] {
  const dfs = (
    currentVertexId: number,
    path: number[],
    usedVertices: Set<number>
  ): number[] | null => {
    if (path.length === targetLength) return path;
    const vertex = state.vertices[currentVertexId];
    for (const eId of vertex.incidentEdgeIds) {
      if (blockedEdgeIds.has(eId) || path.includes(eId)) continue;
      const e = state.edges[eId];
      const nextV = e.v1 === currentVertexId ? e.v2 : e.v1;
      if (usedVertices.has(nextV)) continue;
      usedVertices.add(nextV);
      const res = dfs(nextV, [...path, eId], usedVertices);
      if (res) return res;
      usedVertices.delete(nextV);
    }
    return null;
  };

  const startEdge = state.edges[startEdgeId];
  const fromV1 = dfs(
    startEdge.v2,
    [startEdgeId],
    new Set([startEdge.v1, startEdge.v2])
  );
  if (fromV1) return fromV1;
  return (
    dfs(startEdge.v1, [startEdgeId], new Set([startEdge.v2, startEdge.v1])) ?? []
  );
}

test('E2E Rule Edge 1: Longest Canal clears to null when cut into a multi-player tie, and restores once tie is broken', () => {
  let state = createInitialAyutthayaMatchState(
    [
      { id: 'p1', name: 'เจ้าสัวหนึ่ง' },
      { id: 'p2', name: 'เจ้าสัวสอง' },
      { id: 'p3', name: 'เจ้าสัวสาม' },
    ],
    202601,
    1,
    10
  );

  const findDisjointChain = (targetLen: number): number[] => {
    for (const candidate of state.edges) {
      if (usedEdges.has(candidate.id)) continue;
      const chain = findSimpleEdgePath(state, candidate.id, targetLen, usedEdges);
      if (chain.length === targetLen) {
        for (const id of chain) {
          usedEdges.add(id);
          getAdjacentEdges(state, id, usedEdges).forEach((adj) =>
            usedEdges.add(adj)
          );
        }
        return chain;
      }
    }
    return [];
  };

  // Pick 3 disjoint simple chains: p1 gets 6 edges, p2 gets 5 edges, p3 gets 5 edges
  const usedEdges = new Set<number>();
  const p1Chain = findDisjointChain(6);
  assert.equal(p1Chain.length, 6);

  const p2Chain = findDisjointChain(5);
  assert.equal(p2Chain.length, 5);

  const p3Chain = findDisjointChain(5);
  assert.equal(p3Chain.length, 5);

  const nextEdges = state.edges.map((e) => {
    if (p1Chain.includes(e.id)) return { ...e, ownerId: 'p1' };
    if (p2Chain.includes(e.id)) return { ...e, ownerId: 'p2' };
    if (p3Chain.includes(e.id)) return { ...e, ownerId: 'p3' };
    return e;
  });

  state = recomputeAwardsAndPrestige({
    ...state,
    subPhase: 'action_phase',
    activePlayerId: 'p2',
    edges: nextEdges,
  });

  assert.equal(state.longestCanalOwnerId, 'p1');
  assert.equal(state.merchants.p1.publicPrestige, 2);

  // Find the middle vertex shared by p1Chain[2] and p1Chain[3] and place p2's village to cut p1's chain (3 + 3)
  const eA = state.edges[p1Chain[2]];
  const eB = state.edges[p1Chain[3]];
  const midVertexId = [eA.v1, eA.v2].find((vId) => vId === eB.v1 || vId === eB.v2)!;
  assert.ok(midVertexId !== undefined);

  const cutVertices = state.vertices.map((v) =>
    v.id === midVertexId ? { ...v, ownerId: 'p2', building: 'village' as const } : v
  );
  state = recomputeAwardsAndPrestige({
    ...state,
    vertices: cutVertices,
  });

  // p1 dropped to 3 (< 5), while p2 and p3 tie at 5 -> nobody holds Longest Canal!
  assert.equal(state.merchants.p1.longestCanalLength, 3);
  assert.equal(state.merchants.p2.longestCanalLength, 5);
  assert.equal(state.merchants.p3.longestCanalLength, 5);
  assert.equal(state.longestCanalOwnerId, null);

  // Once p2 extends from a tip of p2Chain to 6 edges, p2 cleanly takes Longest Canal (+2)
  const vertexDegreeInP2 = new Map<number, number>();
  for (const ce of p2Chain) {
    const edge = state.edges[ce];
    vertexDegreeInP2.set(edge.v1, (vertexDegreeInP2.get(edge.v1) ?? 0) + 1);
    vertexDegreeInP2.set(edge.v2, (vertexDegreeInP2.get(edge.v2) ?? 0) + 1);
  }
  const tipVertices = new Set<number>(
    Array.from(vertexDegreeInP2.entries())
      .filter(([, deg]) => deg === 1)
      .map(([vId]) => vId)
  );
  const p2Vertices = new Set<number>(vertexDegreeInP2.keys());
  const p2ExtendEdge = getValidBuildCanalEdges(state, 'p2').find((eId) => {
    const e = state.edges[eId];
    return (
      (tipVertices.has(e.v1) && !p2Vertices.has(e.v2)) ||
      (tipVertices.has(e.v2) && !p2Vertices.has(e.v1))
    );
  })!;
  assert.ok(p2ExtendEdge !== undefined);

  state = {
    ...state,
    merchants: {
      ...state.merchants,
      p2: {
        ...state.merchants.p2,
        resources: { rice: 0, teak: 2, silk: 0, brick: 2, spices: 0 },
      },
    },
  };
  state = buildAyutthayaCanal(state, 'p2', p2ExtendEdge);
  assert.equal(state.merchants.p2.longestCanalLength, 6);
  assert.equal(state.longestCanalOwnerId, 'p2');
});

test('E2E Rule Edge 2: Shortcut Canal blocks unplayable empty boards & auto-clears freeCanalsRemaining when last valid edge is built', () => {
  let state = completeSnakeDraft(
    createInitialAyutthayaMatchState(
      [
        { id: 'u1', name: 'เจ้าสัวเอก' },
        { id: 'u2', name: 'เจ้าสัวโท' },
        { id: 'u3', name: 'เจ้าสัวตรี' },
      ],
      404040,
      1,
      10
    )
  );
  state = rollAyutthayaDice(state, 'u1', Math.random, [3, 5]);
  const cardId = 'sc_1';
  state = {
    ...state,
    turnNumber: 3,
    merchants: {
      ...state.merchants,
      u1: {
        ...state.merchants.u1,
        decreeHand: [
          {
            id: cardId,
            type: 'shortcut_canal',
            boughtTurnNumber: 1,
            played: false,
          },
        ],
      },
    },
  };

  // Fill every edge except 1 valid edge for u1 (using non-player blocker so board DFS stays fast)
  const validBefore = getValidBuildCanalEdges(state, 'u1');
  assert.ok(validBefore.length >= 1);
  const onlyValidEdgeId = validBefore[0];
  const almostFullEdges = state.edges.map((e) =>
    e.id === onlyValidEdgeId || e.ownerId !== null
      ? e
      : { ...e, ownerId: 'blocker' }
  );
  const almostFullState = { ...state, edges: almostFullEdges };

  // Play shortcut_canal with 1 open edge -> grants 2 free canals -> build last edge -> freeCanalsRemaining auto-clears to 0!
  const afterPlay = playRoyalDecreeCard(almostFullState, 'u1', cardId);
  assert.equal(afterPlay.freeCanalsRemaining, 2);
  const afterBuildLast = buildAyutthayaCanal(afterPlay, 'u1', onlyValidEdgeId);
  assert.equal(afterBuildLast.freeCanalsRemaining, 0);

  // When 0 valid canal edges exist, playing shortcut_canal is safely ignored
  const completelyFullState = {
    ...almostFullState,
    edges: almostFullEdges.map((e) =>
      e.ownerId === null ? { ...e, ownerId: 'blocker' } : e
    ),
  };
  const ignoredPlay = playRoyalDecreeCard(completelyFullState, 'u1', cardId);
  assert.equal(ignoredPlay, completelyFullState);
});

test('E2E Rule Edge 3: Stale player trade offer auto-cancels when proposer lacks promised resources, and rapid event IDs stay unique', () => {
  let state = completeSnakeDraft(
    createInitialAyutthayaMatchState(
      [
        { id: 'u1', name: 'เจ้าสัวเอก' },
        { id: 'u2', name: 'เจ้าสัวโท' },
        { id: 'u3', name: 'เจ้าสัวตรี' },
      ],
      555111,
      1,
      10
    )
  );
  state = rollAyutthayaDice(state, 'u1', Math.random, [2, 4]);
  state = {
    ...state,
    merchants: {
      ...state.merchants,
      u1: {
        ...state.merchants.u1,
        resources: { rice: 5, teak: 1, silk: 1, brick: 1, spices: 0 },
      },
      u2: {
        ...state.merchants.u2,
        resources: { rice: 0, teak: 0, silk: 0, brick: 0, spices: 3 },
      },
    },
  };

  // u1 proposes 2 rice -> 1 spices
  state = proposePlayerTrade(state, 'u1', 'rice', 2, 'spices', 1);
  assert.ok(state.pendingTradeOffer !== null);

  // u1 trades 4 rice via bank (4:1), leaving only 1 rice
  const trade1 = executeBankOrPortTrade(state, 'u1', 'rice', 'teak');
  assert.notEqual(trade1.lastEventId, state.lastEventId);
  assert.equal(trade1.merchants.u1.resources.rice, 1);

  // u2 accepts stale offer -> offer auto-cancels cleanly without negative inventory
  const afterAccept = respondToPlayerTrade(trade1, 'u2', 'accept');
  assert.equal(afterAccept.pendingTradeOffer, null);
  assert.equal(afterAccept.merchants.u1.resources.rice, 1);
  assert.ok(afterAccept.lastEventSummaryTh.includes('ยกเลิกอัตโนมัติ'));

  // Rapid identical port trades in same millisecond produce unique event IDs
  const richState = {
    ...afterAccept,
    merchants: {
      ...afterAccept.merchants,
      u1: {
        ...afterAccept.merchants.u1,
        resources: { rice: 12, teak: 0, silk: 0, brick: 0, spices: 0 },
      },
    },
  };
  const r1 = executeBankOrPortTrade(richState, 'u1', 'rice', 'silk');
  const r2 = executeBankOrPortTrade(r1, 'u1', 'rice', 'silk');
  assert.notEqual(r1.lastEventId, r2.lastEventId);
});

test('E2E Full Lifecycle (Service + Concurrency Retry + Multi-Player Discard + Victory/ELO + Rematch)', async () => {
  const roomId = 'room_e2e_1';
  const nowIso = new Date().toISOString();
  const scopedFields = buildInitialGameScopedRoomFields('catan-frontier', 'u1');

  const store: {
    version: number;
    room: Record<string, unknown>;
    players: Record<string, Record<string, unknown>>;
    injectOneTimeConflict: boolean;
    eloRecords: Array<{ entries: Array<{ uid: string; won: boolean }>; favoriteGameTitle: string }>;
  } = {
    version: 1,
    room: {
      id: roomId,
      roomCode: '8888',
      roomName: 'สำเภา E2E',
      gameId: 'catan-frontier',
      hostId: 'u1',
      hostName: 'เจ้าสัวหนึ่ง',
      status: 'lobby',
      nightHour: 0,
      stolenHour: 0,
      winnerTeam: 'in_progress',
      playerCount: 2,
      maxPlayers: 4,
      createdAt: nowIso,
      updatedAt: nowIso,
      ...scopedFields,
    },
    players: {
      u1: { id: 'u1', name: 'เจ้าสัวหนึ่ง', isHost: true, isReady: true, joinedAt: nowIso },
      u2: { id: 'u2', name: 'เจ้าสัวสอง', isHost: false, isReady: true, joinedAt: nowIso },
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

    return jsonRes(404, { error: `Unhandled test route: ${method} ${url}` });
  }) as typeof fetch;

  try {
    // 1. Lobby config: change targetPrestige to 8 & shuffle map seed
    await shuffleAyutthayaLobbyMap(roomId, 8);
    assert.equal(
      getAyutthayaStateFromRoom(store.room as unknown as FirestoreRoom).targetPrestige,
      8
    );
    const seedBeforeShuffle = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    ).mapSeed;
    await shuffleAyutthayaLobbyMap(roomId);
    const stateAfterShuffle = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    );
    assert.equal(stateAfterShuffle.targetPrestige, 8);
    assert.notEqual(stateAfterShuffle.mapSeed, seedBeforeShuffle);

    // 2. Auto-fill bots up to 4 seats
    await autoFillAyutthayaBots(roomId, 4);
    const seatedPlayers = Object.values(store.players) as unknown as FirestorePlayer[];
    assert.equal(seatedPlayers.length, 4);
    assert.equal(store.room.playerCount, 4);

    // 3. Start Match & verify double-start guard
    await startAyutthayaMatch(roomId, seatedPlayers);
    assert.equal(store.room.status, 'ayu_setup');
    const matchAfterStart = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    );
    assert.equal(matchAfterStart.roundNumber, 1);
    assert.equal(matchAfterStart.targetPrestige, 8);

    const versionAfterStart = store.version;
    await startAyutthayaMatch(roomId, seatedPlayers);
    assert.equal(store.version, versionAfterStart, 'Duplicate start must not write or reset round');

    // 4. Verify No-Op write skip guard (wrong subPhase / wrong active player)
    await submitAyutthayaRollDice(roomId, seatedPlayers, 'u1');
    assert.equal(store.version, versionAfterStart, 'Invalid roll in setup must skip transaction write');

    await submitAyutthayaSetupVillage(roomId, seatedPlayers, 'u2', 0);
    assert.equal(store.version, versionAfterStart, 'Wrong-player setup must skip transaction write');

    // 5. Complete full 8-step snake-draft setup through ayutthayaService (human + bots)
    while (
      getAyutthayaStateFromRoom(store.room as unknown as FirestoreRoom).subPhase === 'setup_village' ||
      getAyutthayaStateFromRoom(store.room as unknown as FirestoreRoom).subPhase === 'setup_canal'
    ) {
      const gs = getAyutthayaStateFromRoom(store.room as unknown as FirestoreRoom);
      const pid = gs.activePlayerId;
      if (pid.startsWith('bot_')) {
        await stepAyutthayaBotTurn(roomId, seatedPlayers, pid);
      } else if (gs.subPhase === 'setup_village') {
        await submitAyutthayaSetupVillage(
          roomId,
          seatedPlayers,
          pid,
          getValidSetupVillageVertices(gs)[0]
        );
      } else {
        await submitAyutthayaSetupCanal(
          roomId,
          seatedPlayers,
          pid,
          getValidSetupCanalEdges(gs)[0]
        );
      }
    }

    assert.equal(store.room.status, 'ayu_playing');
    assert.equal(
      getAyutthayaStateFromRoom(store.room as unknown as FirestoreRoom).subPhase,
      'roll_phase'
    );

    // 6. Test Optimistic Concurrency 409 retry inside submitAyutthayaRollDice
    store.injectOneTimeConflict = true;
    await submitAyutthayaRollDice(roomId, seatedPlayers, 'u1');
    assert.equal(store.injectOneTimeConflict, false);
    const rolledPhase = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    ).subPhase;
    assert.ok(
      rolledPhase === 'action_phase' ||
        rolledPhase === 'monsoon_discard' ||
        rolledPhase === 'monsoon_move'
    );

    // 7. Concurrent Multi-Player Monsoon Discard via Promise.all through ayutthayaService
    const preDiscardState = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    );
    store.room.gameState = {
      ...preDiscardState,
      subPhase: 'monsoon_discard',
      merchants: {
        ...preDiscardState.merchants,
        u1: {
          ...preDiscardState.merchants.u1,
          resources: { rice: 8, teak: 0, silk: 0, brick: 0, spices: 0 },
          pendingDiscardCount: 4,
        },
        u2: {
          ...preDiscardState.merchants.u2,
          resources: { rice: 0, teak: 8, silk: 0, brick: 0, spices: 0 },
          pendingDiscardCount: 4,
        },
      },
    } as unknown as Record<string, unknown>;

    await Promise.all([
      submitAyutthayaMonsoonDiscard(roomId, seatedPlayers, 'u1', {
        rice: 4,
        teak: 0,
        silk: 0,
        brick: 0,
        spices: 0,
      }),
      submitAyutthayaMonsoonDiscard(roomId, seatedPlayers, 'u2', {
        rice: 0,
        teak: 4,
        silk: 0,
        brick: 0,
        spices: 0,
      }),
    ]);

    const afterConcurrentDiscard = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    );
    assert.equal(afterConcurrentDiscard.subPhase, 'monsoon_move');
    assert.equal(afterConcurrentDiscard.merchants.u1.resources.rice, 4);
    assert.equal(afterConcurrentDiscard.merchants.u2.resources.teak, 4);
    assert.equal(afterConcurrentDiscard.merchants.u1.pendingDiscardCount, 0);
    assert.equal(afterConcurrentDiscard.merchants.u2.pendingDiscardCount, 0);

    // 8. Drive u1 to 8-Prestige Victory and verify ELO fires exactly ONCE for human seats only
    const nearWinState: AyutthayaGameState = {
      ...afterConcurrentDiscard,
      subPhase: 'action_phase',
      activePlayerId: 'u1',
      merchants: {
        ...afterConcurrentDiscard.merchants,
        u1: {
          ...afterConcurrentDiscard.merchants.u1,
          resources: { rice: 4, teak: 4, silk: 4, brick: 4, spices: 4 },
          decreeHand: [
            { id: 'ht1', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
            { id: 'ht2', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
            { id: 'ht3', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
            { id: 'ht4', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
            { id: 'ht5', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
          ],
        },
      },
    };
    store.room.gameState = nearWinState as unknown as Record<string, unknown>;
    const botVertexUpgrade = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    ).vertices.find((v) => v.ownerId === 'u1' && v.building === 'village')!;

    // Trigger win via service transaction
    const { submitAyutthayaUpgradeCitadel } = await import(
      '../firebase/table/ayutthayaService'
    );
    await submitAyutthayaUpgradeCitadel(
      roomId,
      seatedPlayers,
      'u1',
      botVertexUpgrade.id
    );

    const wonState = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    );
    assert.equal(wonState.subPhase, 'finished');
    assert.equal(store.room.status, 'ayu_finished');
    assert.equal(store.room.winnerTeam, 'ayu_winner');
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
      false
    );

    // Extra call after win must NOT duplicate ELO or mutate finished state
    const versionAtWin = store.version;
    await stepAyutthayaBotTurn(roomId, seatedPlayers, 'u1');
    assert.equal(store.version, versionAtWin);
    assert.equal(store.eloRecords.length, 1);

    // 9. Reset to Lobby & verify targetPrestige (8) persists into Rematch Round 2
    await resetAyutthayaToLobby(roomId);
    assert.equal(store.room.status, 'lobby');
    const lobbyAgain = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    );
    assert.equal(lobbyAgain.targetPrestige, 8);
    assert.equal(lobbyAgain.eloRecorded, false);
    assert.ok(isAyutthayaGameState(lobbyAgain));

    await startAyutthayaMatch(roomId, seatedPlayers);
    const round2State = getAyutthayaStateFromRoom(
      store.room as unknown as FirestoreRoom
    );
    assert.equal(store.room.status, 'ayu_setup');
    assert.equal(round2State.roundNumber, 2);
    assert.equal(round2State.targetPrestige, 8);
    assert.equal(round2State.eloRecorded, false);
    for (const r of AYUTTHAYA_RESOURCE_IDS) {
      assert.equal(round2State.merchants.u1.resources[r], 0);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});
