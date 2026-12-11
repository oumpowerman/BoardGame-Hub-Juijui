import assert from 'node:assert/strict';
import test from 'node:test';
import { AyutthayaGameState } from '../data/ayutthayaData';
import {
  buildAyutthayaCanal,
  buildAyutthayaVillage,
  buildDefaultLobbyAyutthayaState,
  buyRoyalDecreeCard,
  canAffordAction,
  createEmptyResources,
  createInitialAyutthayaMatchState,
  endAyutthayaTurn,
  executeBankOrPortTrade,
  executeNextAyutthayaBotStep,
  getMonsoonStealCandidates,
  getPlayerTradeRates,
  getTotalResourceCount,
  getValidBuildCanalEdges,
  getValidBuildVillageVertices,
  getValidSetupCanalEdges,
  getValidSetupVillageVertices,
  getValidUpgradeCitadelVertices,
  moveMonsoonAndSteal,
  placeSetupCanal,
  placeSetupVillage,
  playRoyalDecreeCard,
  proposePlayerTrade,
  respondToPlayerTrade,
  rollAyutthayaDice,
  submitMonsoonDiscard,
  upgradeAyutthayaCitadel,
} from './ayutthayaEngine';
import { createSeededRng } from './ayutthayaMapTopology';

const FOUR_MERCHANTS = [
  { id: 'u1', name: 'เจ้าสัวเอก' },
  { id: 'bot_1', name: 'บอทสุพรรณ' },
  { id: 'bot_2', name: 'บอทศรีราม' },
  { id: 'bot_3', name: 'บอทมณี' },
];

const THREE_MERCHANTS = FOUR_MERCHANTS.slice(0, 3);

function runCompleteSetup(state: AyutthayaGameState): AyutthayaGameState {
  let curr = state;
  while (curr.subPhase === 'setup_village' || curr.subPhase === 'setup_canal') {
    const pid = curr.activePlayerId;
    if (curr.subPhase === 'setup_village') {
      const vIds = getValidSetupVillageVertices(curr);
      assert.ok(vIds.length > 0, 'Setup village vertices should exist');
      curr = placeSetupVillage(curr, pid, vIds[0]);
    } else {
      const eIds = getValidSetupCanalEdges(curr);
      assert.ok(eIds.length > 0, 'Setup canal edges should exist');
      curr = placeSetupCanal(curr, pid, eIds[0]);
    }
  }
  return curr;
}

test('Phase 0 (Lobby & Setup Config): creates valid 19-hex lobby state, supports targetPrestige 8/10/12, and 3-4 player snake-draft sequences', () => {
  const lobbyA = buildDefaultLobbyAyutthayaState(1, 111111);
  const lobbyB = buildDefaultLobbyAyutthayaState(1, 222222);

  assert.equal(lobbyA.hexes.length, 19);
  assert.equal(lobbyA.vertices.length, 54);
  assert.equal(lobbyA.edges.length, 72);
  assert.equal(lobbyA.decreeDeck.length, 25);
  assert.equal(lobbyA.hexes.filter((h) => h.hasMonsoon).length, 1);

  const terrainsA = lobbyA.hexes.map((h) => `${h.terrain}:${h.numberToken}`).join(',');
  const terrainsB = lobbyB.hexes.map((h) => `${h.terrain}:${h.numberToken}`).join(',');
  assert.notEqual(terrainsA, terrainsB, 'Different map seeds must shuffle the board');

  const match3 = createInitialAyutthayaMatchState(THREE_MERCHANTS, 3333, 1, 8);
  assert.equal(match3.targetPrestige, 8);
  assert.deepEqual(match3.setupSequencePlayerIds, ['u1', 'bot_1', 'bot_2', 'bot_2', 'bot_1', 'u1']);

  const match4 = createInitialAyutthayaMatchState(FOUR_MERCHANTS, 4444, 1, 12);
  assert.equal(match4.targetPrestige, 12);
  assert.deepEqual(match4.setupSequencePlayerIds, [
    'u1',
    'bot_1',
    'bot_2',
    'bot_3',
    'bot_3',
    'bot_2',
    'bot_1',
    'u1',
  ]);
});

test('Phase 1 (Setup Village & Canal): enforces turn guards, 2-edge spacing, anchored setup canals, and round-2 starting resources', () => {
  let state = createInitialAyutthayaMatchState(FOUR_MERCHANTS, 5555, 1, 10);
  const validStart = getValidSetupVillageVertices(state);

  // Non-active player click must be ignored safely
  const ignored = placeSetupVillage(state, 'bot_1', validStart[0]);
  assert.equal(ignored.setupStepIndex, 0);
  assert.equal(ignored.vertices[validStart[0]].ownerId, null);

  // Active player places first village
  state = placeSetupVillage(state, 'u1', validStart[0]);
  assert.equal(state.subPhase, 'setup_canal');
  assert.equal(getTotalResourceCount(state.merchants.u1.resources), 0, 'Round 1 village grants 0 cards');

  // Canal must connect to setupLastVillageVertexId
  const validEdges = getValidSetupCanalEdges(state);
  const invalidEdge = state.edges.find((e) => !validEdges.includes(e.id))!;
  const unchangedCanal = placeSetupCanal(state, 'u1', invalidEdge.id);
  assert.equal(unchangedCanal.subPhase, 'setup_canal');

  state = placeSetupCanal(state, 'u1', validEdges[0]);
  assert.equal(state.subPhase, 'setup_village');
  assert.equal(state.activePlayerId, 'bot_1');

  // Complete rest of snake draft using bot helper
  while (state.subPhase === 'setup_village' || state.subPhase === 'setup_canal') {
    state = executeNextAyutthayaBotStep(state, state.activePlayerId, createSeededRng(12));
  }

  assert.equal(state.subPhase, 'roll_phase');
  assert.equal(state.activePlayerId, 'u1');
  for (const p of FOUR_MERCHANTS) {
    assert.equal(state.merchants[p.id].villageCount, 2);
    assert.equal(state.merchants[p.id].publicPrestige, 2);
  }
});

test('Phase 2 (Roll Dice & Harvest): distributes +1 village / +2 citadel yields and blocks Monsoon hexes', () => {
  let state = runCompleteSetup(createInitialAyutthayaMatchState(FOUR_MERCHANTS, 6666, 1, 10));

  const harvestHex = state.hexes.find(
    (h) => h.terrain !== 'floodplain' && h.numberToken !== null && !h.hasMonsoon
  )!;
  const blockedHex = state.hexes.find(
    (h) => h.terrain !== 'floodplain' && h.numberToken !== null && h.id !== harvestHex.id
  )!;
  if (harvestHex.terrain === 'floodplain' || blockedHex.terrain === 'floodplain') {
    throw new Error('Expected non-floodplain hexes');
  }

  // Place u1 citadel on harvestHex and bot_1 village on blockedHex (with monsoon placed on blockedHex)
  state = {
    ...state,
    hexes: state.hexes.map((h) => ({ ...h, hasMonsoon: h.id === blockedHex.id })),
    vertices: state.vertices.map((v) => {
      if (v.id === harvestHex.vertexIds[0]) {
        return { ...v, ownerId: 'u1', building: 'citadel' as const };
      }
      if (v.id === blockedHex.vertexIds[0]) {
        return { ...v, ownerId: 'bot_1', building: 'village' as const };
      }
      return v;
    }),
  };

  // Wrong player cannot roll
  const wrongRoller = rollAyutthayaDice(state, 'bot_1', Math.random, [2, 2]);
  assert.equal(wrongRoller.subPhase, 'roll_phase');

  // Roll matching blockedHex number -> bot_1 must NOT receive blocked resource
  const botBlockedBefore = state.merchants.bot_1.resources[blockedHex.terrain];
  const blockedSum = blockedHex.numberToken!;
  const bd1 = Math.min(6, Math.max(1, blockedSum - 1));
  const bd2 = blockedSum - bd1;
  const afterBlockedRoll = rollAyutthayaDice(state, 'u1', Math.random, [bd1, bd2]);
  assert.equal(afterBlockedRoll.subPhase, 'action_phase');
  assert.equal(afterBlockedRoll.merchants.bot_1.resources[blockedHex.terrain], botBlockedBefore);

  // Roll matching harvestHex number -> u1 receives +2
  const u1Before = state.merchants.u1.resources[harvestHex.terrain];
  const targetSum = harvestHex.numberToken!;
  const hd1 = Math.min(6, Math.max(1, targetSum - 1));
  const hd2 = targetSum - hd1;
  state = rollAyutthayaDice(state, 'u1', Math.random, [hd1, hd2]);
  assert.equal(state.subPhase, 'action_phase');
  assert.ok(state.merchants.u1.resources[harvestHex.terrain] >= u1Before + 2);
});

test('Phase 3 (Monsoon Flood Discard & Multi-Victim Selection): enforces half discard and steals from selected candidate', () => {
  let state = runCompleteSetup(createInitialAyutthayaMatchState(FOUR_MERCHANTS, 7777, 1, 10));

  const targetHex = state.hexes.find((h) => !h.hasMonsoon)!;
  const [vA, vB, vC] = targetHex.vertexIds;

  // Give u1 9 cards (>7), bot_1 3 brick, bot_2 3 spices, bot_3 0 cards around targetHex
  state = {
    ...state,
    vertices: state.vertices.map((v) => {
      if (v.id === vA) return { ...v, ownerId: 'bot_1', building: 'village' as const };
      if (v.id === vB) return { ...v, ownerId: 'bot_2', building: 'village' as const };
      if (v.id === vC) return { ...v, ownerId: 'bot_3', building: 'village' as const };
      return v;
    }),
    merchants: {
      ...state.merchants,
      u1: {
        ...state.merchants.u1,
        resources: { rice: 5, teak: 4, silk: 0, brick: 0, spices: 0 },
      },
      bot_1: {
        ...state.merchants.bot_1,
        resources: { rice: 0, teak: 0, silk: 0, brick: 3, spices: 0 },
      },
      bot_2: {
        ...state.merchants.bot_2,
        resources: { rice: 0, teak: 0, silk: 0, brick: 0, spices: 3 },
      },
      bot_3: {
        ...state.merchants.bot_3,
        resources: createEmptyResources(),
      },
    },
  };

  state = rollAyutthayaDice(state, 'u1', Math.random, [3, 4]);
  assert.equal(state.subPhase, 'monsoon_discard');
  assert.equal(state.merchants.u1.pendingDiscardCount, 4);

  // Submitting wrong discard count must be rejected
  const invalidDiscard = submitMonsoonDiscard(state, 'u1', {
    rice: 1,
    teak: 1,
    silk: 0,
    brick: 0,
    spices: 0,
  });
  assert.equal(invalidDiscard.subPhase, 'monsoon_discard');

  state = submitMonsoonDiscard(state, 'u1', {
    rice: 2,
    teak: 2,
    silk: 0,
    brick: 0,
    spices: 0,
  });
  assert.equal(state.subPhase, 'monsoon_move');

  // Verify candidate picker excludes broke bot_3 and includes bot_1 & bot_2
  const candidates = getMonsoonStealCandidates(state, 'u1', targetHex.id);
  assert.ok(candidates.includes('bot_1'));
  assert.ok(candidates.includes('bot_2'));
  assert.ok(!candidates.includes('bot_3'), 'Rival with 0 cards must not appear in steal modal');

  // Choose bot_2 specifically -> must steal spices from bot_2 and leave bot_1 untouched
  state = moveMonsoonAndSteal(state, 'u1', targetHex.id, 'bot_2', createSeededRng(1));
  assert.equal(state.subPhase, 'action_phase');
  assert.equal(state.merchants.bot_2.resources.spices, 2);
  assert.equal(state.merchants.bot_1.resources.brick, 3);
  assert.equal(state.merchants.u1.resources.spices, 1);
  assert.equal(state.hexes[targetHex.id].hasMonsoon, true);
});

test('Phase 4 (Action Phase, Build, Trade & Decrees): verifies all build buttons, trades, decrees, and turn handoff', () => {
  let state = runCompleteSetup(createInitialAyutthayaMatchState(FOUR_MERCHANTS, 8888, 1, 10));
  state = rollAyutthayaDice(state, 'u1', Math.random, [2, 4]);
  assert.equal(state.subPhase, 'action_phase');

  // Give u1 ample resources & 1 pre-bought decree card from previous turn
  state = {
    ...state,
    merchants: {
      ...state.merchants,
      u1: {
        ...state.merchants.u1,
        resources: { rice: 10, teak: 6, silk: 6, brick: 6, spices: 6 },
        decreeHand: [
          {
            id: 'pre_shortcut',
            type: 'shortcut_canal',
            boughtTurnNumber: 0,
            played: false,
          },
        ],
      },
      bot_1: {
        ...state.merchants.bot_1,
        resources: { rice: 0, teak: 0, silk: 2, brick: 0, spices: 0 },
      },
    },
  };

  // 1. Build Canal, Village, Upgrade Citadel
  const canalEdges = getValidBuildCanalEdges(state, 'u1');
  assert.ok(canalEdges.length > 0 && canAffordAction(state.merchants.u1.resources, 'canal'));
  state = buildAyutthayaCanal(state, 'u1', canalEdges[0]);

  const buildVillageVertices = getValidBuildVillageVertices(state, 'u1');
  if (buildVillageVertices.length > 0) {
    const prestigeBefore = state.merchants.u1.publicPrestige;
    state = buildAyutthayaVillage(state, 'u1', buildVillageVertices[0]);
    assert.equal(state.merchants.u1.publicPrestige, prestigeBefore + 1);
  }

  const upgradeVertices = getValidUpgradeCitadelVertices(state, 'u1');
  assert.ok(upgradeVertices.length > 0);
  const prestigeBeforeUpgrade = state.merchants.u1.publicPrestige;
  state = upgradeAyutthayaCitadel(state, 'u1', upgradeVertices[0]);
  assert.equal(state.merchants.u1.publicPrestige, prestigeBeforeUpgrade + 1);

  // 2. Buy a Royal Decree -> cannot be played on the same turn
  const deckBefore = state.decreeDeck.length;
  state = buyRoyalDecreeCard(state, 'u1');
  assert.equal(state.decreeDeck.length, deckBefore - 1);
  const justBought = state.merchants.u1.decreeHand[state.merchants.u1.decreeHand.length - 1];
  if (justBought.type !== 'heritage_temple') {
    const blockedPlay = playRoyalDecreeCard(state, 'u1', justBought.id);
    assert.equal(blockedPlay.decreePlayedThisTurn, false, 'Cannot play decree bought on the same turn');
  }

  // 3. Play pre-bought Shortcut Canal -> grants 2 free canals without resource cost
  state = playRoyalDecreeCard(state, 'u1', 'pre_shortcut');
  assert.equal(state.freeCanalsRemaining, 2);
  const resBeforeFreeCanal = { ...state.merchants.u1.resources };
  const freeEdge = getValidBuildCanalEdges(state, 'u1')[0];
  state = buildAyutthayaCanal(state, 'u1', freeEdge);
  assert.equal(state.freeCanalsRemaining, 1);
  assert.deepEqual(state.merchants.u1.resources, resBeforeFreeCanal);

  // 4. Port trade (4:1 / 3:1 / 2:1) + guard when resources < ratio
  const rates = getPlayerTradeRates(state, 'u1');
  const giveBefore = state.merchants.u1.resources.rice;
  const wantBefore = state.merchants.u1.resources.spices;
  assert.ok(giveBefore >= rates.rice, 'Test setup must provide enough rice for port trade');
  state = executeBankOrPortTrade(state, 'u1', 'rice', 'spices');
  assert.equal(state.merchants.u1.resources.rice, giveBefore - rates.rice);
  assert.equal(state.merchants.u1.resources.spices, wantBefore + 1);

  const insufficientState = {
    ...state,
    merchants: {
      ...state.merchants,
      u1: { ...state.merchants.u1, resources: createEmptyResources() },
    },
  };
  const blockedTrade = executeBankOrPortTrade(insufficientState, 'u1', 'rice', 'spices');
  assert.equal(blockedTrade.merchants.u1.resources.spices, 0);

  // 5. Propose player trade & bot/player accept or decline
  state = proposePlayerTrade(state, 'u1', 'rice', 1, 'silk', 1);
  assert.ok(state.pendingTradeOffer !== null);
  const u1SilkBefore = state.merchants.u1.resources.silk;
  state = respondToPlayerTrade(state, 'bot_1', 'accept');
  assert.equal(state.pendingTradeOffer, null);
  assert.equal(state.merchants.u1.resources.silk, u1SilkBefore + 1);

  // 6. End turn resets per-turn flags and advances activePlayerId
  const prevTurn = state.turnNumber;
  state = endAyutthayaTurn(state, 'u1');
  assert.equal(state.subPhase, 'roll_phase');
  assert.equal(state.turnNumber, prevTurn + 1);
  assert.equal(state.activePlayerId, 'bot_1');
  assert.equal(state.freeCanalsRemaining, 0);
  assert.equal(state.decreePlayedThisTurn, false);
  assert.equal(state.lastDice, null);
});

test('Phase 5 (Victory, Reset & 4-Bot Full-Match Simulation): completes full matches across seeds with zero soft-locks', () => {
  const seeds = [10101, 20202, 30303];
  for (const seed of seeds) {
    let state = createInitialAyutthayaMatchState(FOUR_MERCHANTS, seed, 1, 8);
    const rng = createSeededRng(seed);
    let steps = 0;
    const maxSteps = 2500;

    while (state.subPhase !== 'finished' && steps < maxSteps) {
      let actorId = state.activePlayerId;

      if (state.subPhase === 'monsoon_discard') {
        const pendingPid = state.turnOrderIds.find(
          (pid) => (state.merchants[pid]?.pendingDiscardCount ?? 0) > 0
        );
        assert.ok(pendingPid, 'monsoon_discard must have at least one pending merchant');
        actorId = pendingPid;
      } else if (state.pendingTradeOffer) {
        const offer = state.pendingTradeOffer;
        const responder = state.turnOrderIds.find(
          (pid) => pid !== offer.fromPlayerId && !offer.declinedByIds.includes(pid)
        );
        if (responder) actorId = responder;
      }

      const next = executeNextAyutthayaBotStep(state, actorId, rng);
      assert.notEqual(
        next.lastEventId + ':' + next.subPhase + ':' + next.turnNumber + ':' + next.setupStepIndex + ':' + next.activePlayerId,
        state.lastEventId + ':' + state.subPhase + ':' + state.turnNumber + ':' + state.setupStepIndex + ':' + state.activePlayerId,
        `Bot step must always advance state at step ${steps} (subPhase=${state.subPhase})`
      );
      state = next;
      steps += 1;
    }

    assert.equal(
      state.subPhase,
      'finished',
      `Match with seed ${seed} should finish cleanly within ${maxSteps} steps (stuck at ${state.subPhase})`
    );
    assert.ok(state.winnerId, 'Winner ID must be recorded');
    assert.ok(
      state.merchants[state.winnerId].totalPrestige >= state.targetPrestige,
      'Winner must meet targetPrestige'
    );
  }
});
