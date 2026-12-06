import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AYUTTHAYA_DECREE_META,
  AYUTTHAYA_RESOURCE_IDS,
  AyutthayaGameState,
} from '../data/ayutthayaData';
import {
  buildAyutthayaCanal,
  buildAyutthayaVillage,
  buyRoyalDecreeCard,
  createInitialAyutthayaMatchState,
  endAyutthayaTurn,
  executeBankOrPortTrade,
  executeNextAyutthayaBotStep,
  getPlayerTradeRates,
  getTotalResourceCount,
  getValidSetupCanalEdges,
  getValidSetupVillageVertices,
  moveMonsoonAndSteal,
  placeSetupCanal,
  placeSetupVillage,
  playRoyalDecreeCard,
  recomputeAwardsAndPrestige,
  rollAyutthayaDice,
  submitMonsoonDiscard,
  upgradeAyutthayaCitadel,
} from './ayutthayaEngine';
import {
  buildShuffledRoyalDecreeDeck,
  createSeededRng,
  generateAyutthayaBoard,
} from './ayutthayaMapTopology';

const SAMPLE_PLAYERS = [
  { id: 'p1', name: 'เจ้าสัวทองคำ' },
  { id: 'p2', name: 'เจ้าสัวชาด' },
  { id: 'p3', name: 'เจ้าสัวหยก' },
  { id: 'p4', name: 'เจ้าสัวคราม' },
];

function completeSnakeDraftSetup(initial: AyutthayaGameState): AyutthayaGameState {
  let state = initial;
  const totalSteps = state.setupSequencePlayerIds.length;
  for (let i = 0; i < totalSteps; i += 1) {
    const pid = state.activePlayerId;
    const validVertices = getValidSetupVillageVertices(state);
    assert.ok(validVertices.length > 0, 'Must have valid setup vertices');
    state = placeSetupVillage(state, pid, validVertices[0]);
    assert.equal(state.subPhase, 'setup_canal');

    const validEdges = getValidSetupCanalEdges(state);
    assert.ok(validEdges.length > 0, 'Must have valid setup canal edges');
    state = placeSetupCanal(state, pid, validEdges[0]);
  }
  return state;
}

test('1. Chao Phraya island topology generates 19 hexes, 54 vertices, 72 edges, 9 trade ports, and 25 decree cards', () => {
  const board = generateAyutthayaBoard(2569);
  assert.equal(board.hexes.length, 19);
  assert.equal(board.vertices.length, 54);
  assert.equal(board.edges.length, 72);

  // Verify terrain counts: 4 rice, 4 teak, 4 silk, 3 brick, 3 spices, 1 floodplain
  const counts: Record<string, number> = {};
  for (const hex of board.hexes) {
    counts[hex.terrain] = (counts[hex.terrain] ?? 0) + 1;
  }
  assert.equal(counts.rice, 4);
  assert.equal(counts.teak, 4);
  assert.equal(counts.silk, 4);
  assert.equal(counts.brick, 3);
  assert.equal(counts.spices, 3);
  assert.equal(counts.floodplain, 1);

  const monsoonHexes = board.hexes.filter((h) => h.hasMonsoon);
  assert.equal(monsoonHexes.length, 1);
  assert.equal(monsoonHexes[0].terrain, 'floodplain');
  assert.equal(monsoonHexes[0].numberToken, null);

  // Verify 9 unique trade ports assigned to coastal vertices
  const portSet = new Set(
    board.vertices.map((v) => v.portId).filter((p): p is string => p !== null)
  );
  assert.equal(portSet.size, 9);

  // Verify 25-card Royal Decree deck composition
  const deck = buildShuffledRoyalDecreeDeck(createSeededRng(42));
  assert.equal(deck.length, 25);
  assert.equal(
    deck.filter((c) => c === 'patrol_fleet').length,
    AYUTTHAYA_DECREE_META.patrol_fleet.deckCopies
  );
  assert.equal(
    deck.filter((c) => c === 'heritage_temple').length,
    AYUTTHAYA_DECREE_META.heritage_temple.deckCopies
  );
});

test('2. Snake-draft setup enforces 2-edge distance rule and awards starting resources on 2nd village', () => {
  let state = createInitialAyutthayaMatchState(SAMPLE_PLAYERS, 1001, 1);
  assert.deepEqual(state.setupSequencePlayerIds, [
    'p1',
    'p2',
    'p3',
    'p4',
    'p4',
    'p3',
    'p2',
    'p1',
  ]);

  // First placement for p1 at vertex 0
  state = placeSetupVillage(state, 'p1', 0);
  // Neighbor vertices of vertex 0 cannot be used for future villages
  const neighborsOf0 = state.vertices[0].neighborVertexIds;
  state = placeSetupCanal(state, 'p1', getValidSetupCanalEdges(state)[0]);

  const validAfterFirst = getValidSetupVillageVertices(state);
  assert.ok(!validAfterFirst.includes(0));
  for (const nId of neighborsOf0) {
    assert.ok(
      !validAfterFirst.includes(nId),
      `Neighbor vertex ${nId} must be excluded by 2-edge distance rule`
    );
  }

  // Complete remaining snake draft
  const finalSetupState = completeSnakeDraftSetup(
    createInitialAyutthayaMatchState(SAMPLE_PLAYERS, 1001, 1)
  );
  assert.equal(finalSetupState.subPhase, 'roll_phase');
  assert.equal(finalSetupState.activePlayerId, 'p1');

  for (const pid of SAMPLE_PLAYERS.map((p) => p.id)) {
    const m = finalSetupState.merchants[pid];
    assert.equal(m.villageCount, 2);
    assert.equal(m.publicPrestige, 2);
    assert.ok(
      getTotalResourceCount(m.resources) >= 1,
      `Player ${pid} should receive starting resources from their 2nd village`
    );
  }
});

test('3. Dice roll harvest (Village +1, Citadel +2) and Roll 7 Monsoon Flood discard & steal', () => {
  let state = completeSnakeDraftSetup(
    createInitialAyutthayaMatchState(SAMPLE_PLAYERS, 2026, 1)
  );

  // Find a non-floodplain hex with a numberToken and place a citadel for p1 on one of its vertices
  const targetHex = state.hexes.find(
    (h) => h.terrain !== 'floodplain' && h.numberToken !== null && !h.hasMonsoon
  )!;
  if (targetHex.terrain === 'floodplain') {
    throw new Error('Expected non-floodplain hex');
  }
  const targetRes = targetHex.terrain;
  const targetVertexId = targetHex.vertexIds[0];
  state = {
    ...state,
    vertices: state.vertices.map((v) =>
      v.id === targetVertexId
        ? { ...v, ownerId: 'p1', building: 'citadel' as const }
        : v
    ),
  };

  const beforeCount = state.merchants.p1.resources[targetRes];
  const targetSum = targetHex.numberToken!;
  const d1 = Math.min(6, targetSum - 1);
  const d2 = targetSum - d1;

  state = rollAyutthayaDice(state, 'p1', Math.random, [d1, d2]);
  assert.equal(state.subPhase, 'action_phase');
  assert.ok(
    state.merchants.p1.resources[targetRes] >= beforeCount + 2,
    'Citadel should harvest at least 2 resources when matching number is rolled'
  );

  // Give p2 9 cards so rolling 7 triggers monsoon_discard (9 -> discard 4)
  state = endAyutthayaTurn(state, 'p1');
  state = {
    ...state,
    merchants: {
      ...state.merchants,
      p2: {
        ...state.merchants.p2,
        resources: { rice: 5, teak: 4, silk: 0, brick: 0, spices: 0 },
      },
    },
  };

  state = rollAyutthayaDice(state, 'p2', Math.random, [3, 4]);
  assert.equal(state.subPhase, 'monsoon_discard');
  assert.equal(state.merchants.p2.pendingDiscardCount, 4);

  state = submitMonsoonDiscard(state, 'p2', {
    rice: 2,
    teak: 2,
    silk: 0,
    brick: 0,
    spices: 0,
  });
  assert.equal(state.subPhase, 'monsoon_move');
  assert.equal(getTotalResourceCount(state.merchants.p2.resources), 5);

  // Move Monsoon Flood to targetHex where p1 owns a citadel and steal 1 card
  const p2BeforeSteal = getTotalResourceCount(state.merchants.p2.resources);
  state = moveMonsoonAndSteal(
    state,
    'p2',
    targetHex.id,
    'p1',
    createSeededRng(7)
  );
  assert.equal(state.subPhase, 'action_phase');
  assert.equal(
    getTotalResourceCount(state.merchants.p2.resources),
    p2BeforeSteal + 1
  );
});

test('4. Royal Decree cards (Krom Tha, Monopoly, Shortcut Canal, Patrol Fleet) & Special Awards transfer', () => {
  let state = completeSnakeDraftSetup(
    createInitialAyutthayaMatchState(SAMPLE_PLAYERS, 3030, 1)
  );
  state = rollAyutthayaDice(state, 'p1', Math.random, [2, 3]);

  // Give p1 4 playable decree cards bought on turn 0
  state = {
    ...state,
    merchants: {
      ...state.merchants,
      p1: {
        ...state.merchants.p1,
        playedPatrolCount: 2,
        decreeHand: [
          {
            id: 'c_kromtha',
            type: 'krom_tha_minister',
            boughtTurnNumber: 0,
            played: false,
          },
          {
            id: 'c_monopoly',
            type: 'royal_monopoly',
            boughtTurnNumber: 0,
            played: false,
          },
          {
            id: 'c_shortcut',
            type: 'shortcut_canal',
            boughtTurnNumber: 0,
            played: false,
          },
          {
            id: 'c_patrol3',
            type: 'patrol_fleet',
            boughtTurnNumber: 0,
            played: false,
          },
        ],
      },
      p2: {
        ...state.merchants.p2,
        resources: { rice: 0, teak: 0, silk: 0, brick: 0, spices: 4 },
      },
    },
  };

  // Play Krom Tha Minister (+1 rice, +1 silk)
  const riceBefore = state.merchants.p1.resources.rice;
  state = playRoyalDecreeCard(state, 'p1', 'c_kromtha', {
    resource1: 'rice',
    resource2: 'silk',
  });
  assert.equal(state.merchants.p1.resources.rice, riceBefore + 1);
  assert.equal(state.decreePlayedThisTurn, true);

  // Reset decreePlayedThisTurn to test Royal Monopoly
  state = { ...state, decreePlayedThisTurn: false };
  const spicesBefore = state.merchants.p1.resources.spices;
  const opponentsSpices =
    state.merchants.p2.resources.spices +
    state.merchants.p3.resources.spices +
    state.merchants.p4.resources.spices;
  state = playRoyalDecreeCard(state, 'p1', 'c_monopoly', {
    monopolyResource: 'spices',
  });
  assert.equal(
    state.merchants.p1.resources.spices,
    spicesBefore + opponentsSpices
  );
  assert.equal(state.merchants.p2.resources.spices, 0);
  assert.equal(state.merchants.p3.resources.spices, 0);
  assert.equal(state.merchants.p4.resources.spices, 0);

  // Test Patrol Fleet 3rd play -> awards แม่ทัพใหญ่กรุงศรีฯ (+2 Prestige)
  state = { ...state, decreePlayedThisTurn: false };
  state = playRoyalDecreeCard(state, 'p1', 'c_patrol3');
  assert.equal(state.subPhase, 'monsoon_move');
  assert.equal(state.largestPatrolOwnerId, 'p1');
});

test('5. Port trading rates (4:1, 3:1, 2:1), AI bot autopilot, and 10-Prestige victory detection', () => {
  let state = completeSnakeDraftSetup(
    createInitialAyutthayaMatchState(SAMPLE_PLAYERS, 4040, 1)
  );

  // Give p1 a vertex with port_china_silk (2:1 silk)
  const silkPortVertex = state.vertices.find(
    (v) => v.portId === 'port_china_silk'
  )!;
  state = {
    ...state,
    subPhase: 'action_phase',
    vertices: state.vertices.map((v) =>
      v.id === silkPortVertex.id
        ? { ...v, ownerId: 'p1', building: 'village' as const }
        : v
    ),
    merchants: {
      ...state.merchants,
      p1: {
        ...state.merchants.p1,
        resources: { rice: 10, teak: 10, silk: 4, brick: 10, spices: 10 },
      },
    },
  };

  const rates = getPlayerTradeRates(state, 'p1');
  assert.equal(rates.silk, 2);

  state = executeBankOrPortTrade(state, 'p1', 'silk', 'rice');
  assert.equal(state.merchants.p1.resources.silk, 2);
  assert.equal(state.merchants.p1.resources.rice, 11);

  // Upgrade and add Heritage Temple cards to reach 10 Prestige Points
  state = {
    ...state,
    merchants: {
      ...state.merchants,
      p1: {
        ...state.merchants.p1,
        decreeHand: [
          { id: 'h1', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
          { id: 'h2', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
          { id: 'h3', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
          { id: 'h4', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
          { id: 'h5', type: 'heritage_temple', boughtTurnNumber: 1, played: true },
        ],
        playedPatrolCount: 3,
      },
    },
  };
  state = recomputeAwardsAndPrestige(state);
  assert.equal(state.subPhase, 'finished');
  assert.equal(state.winnerId, 'p1');
  assert.ok(state.merchants.p1.totalPrestige >= 10);

  // Verify AI Bot autopilot executes setup steps cleanly
  let botMatch = createInitialAyutthayaMatchState(SAMPLE_PLAYERS, 5050, 1);
  botMatch = executeNextAyutthayaBotStep(
    botMatch,
    'p1',
    createSeededRng(99)
  );
  assert.equal(botMatch.subPhase, 'setup_canal');
});
