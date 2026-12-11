import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShuffledInfectionDeck,
  getOutbreakModeConfig,
  OUTBREAK_CRAFTING_RECIPES,
  OutbreakGameState,
} from '../data/outbreakData';
import {
  advanceFromDefenseReveal,
  advanceFromHordeEvent,
  craftOutbreakRecipe,
  createHandItem,
  createInitialOutbreakMatchState,
  drawSecretInfectionCard,
  endOutbreakActionTurn,
  evaluateOutbreakVictory,
  executeNextOutbreakBotStep,
  finalizeEndOfDay,
  getAdjacentTileIndices,
  getEffectiveWeaponAttack,
  moveOutbreakPlayer,
  performAlphaZombieAction,
  proposeOutbreakTrade,
  resolveActiveScapegoatVote,
  resolveOutbreakPhaseTimeout,
  respondOutbreakTrade,
  startBlindDefensePhase,
  submitBlindDefenseChoice,
  submitDailyFoodChoice,
  submitScapegoatVote,
  triggerHordeEventCard,
  triggerOutbreakEscape,
  useOutbreakItemOrSkill,
} from './outbreakEngine';

function makeDeterministicRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const FOUR_PLAYERS = [
  { id: 'p1', name: 'เอ' },
  { id: 'p2', name: 'บี' },
  { id: 'p3', name: 'ซี' },
  { id: 'p4', name: 'ดี' },
];

test('Dynamic Mode Scaling & Secret Infection Deck ratios (4-8 players)', () => {
  const q4 = getOutbreakModeConfig('quick', 4);
  assert.equal(q4.gridRows, 3);
  assert.equal(q4.gridCols, 4);
  assert.equal(q4.maxDays, 4);
  assert.equal(q4.panicStartDay, 2);
  assert.equal(q4.actionTimerSeconds, 25);
  assert.equal(q4.voteTimerSeconds, 30);
  assert.equal(q4.escapeSeats, 2);

  const i6 = getOutbreakModeConfig('intense', 6);
  assert.equal(i6.gridRows, 4);
  assert.equal(i6.gridCols, 4);
  assert.equal(i6.maxDays, 5);
  assert.equal(i6.panicStartDay, 3);
  assert.equal(i6.escapeSeats, 3);

  const i8 = getOutbreakModeConfig('intense', 8);
  assert.equal(i8.gridRows, 5);
  assert.equal(i8.gridCols, 5);
  assert.equal(i8.maxDays, 6);
  assert.equal(i8.escapeSeats, 4);

  const infDeck6 = buildShuffledInfectionDeck(6, makeDeterministicRng(7));
  assert.equal(infDeck6.filter((c) => c === 'carrier').length, 1);
  assert.ok(infDeck6.filter((c) => c === 'infected').length >= 3);
  assert.ok(infDeck6.filter((c) => c === 'safe').length >= 5);
});

test('Board setup places crossroads at center, 2 escape tiles on outer ring, and gives starting food & unique characters', () => {
  const state = createInitialOutbreakMatchState(FOUR_PLAYERS, 'quick', 1, makeDeterministicRng(11));
  assert.equal(state.tiles.length, 12);
  const centerIdx = Math.floor(3 / 2) * 4 + Math.floor(4 / 2);
  assert.equal(state.tiles[centerIdx].typeId, 'crossroads_start');
  assert.equal(state.tiles[centerIdx].revealed, true);

  const parking = state.tiles.find((t) => t.typeId === 'rescue_parking');
  const rooftop = state.tiles.find((t) => t.typeId === 'mall_rooftop');
  assert.ok(parking, 'rescue_parking must exist');
  assert.ok(rooftop, 'mall_rooftop must exist');
  assert.ok(
    parking.row === 0 || parking.row === 2 || parking.col === 0 || parking.col === 3,
    'rescue_parking must be on outer ring'
  );
  assert.ok(
    rooftop.row === 0 || rooftop.row === 2 || rooftop.col === 0 || rooftop.col === 3,
    'mall_rooftop must be on outer ring'
  );

  const charIds = Object.values(state.players).map((p) => p.characterId);
  assert.equal(new Set(charIds).size, 4, 'all 4 players have unique characters');
  Object.values(state.players).forEach((p) => {
    assert.equal(p.tileIndex, centerIdx);
    assert.ok(p.hand.some((h) => h.itemId === 'canned_food'));
    assert.equal(p.hp, p.characterId === 'veteran' ? 4 : 3);
  });
});

test('Co-op vs Panic PvP Lock & Church Safe Zone guard', () => {
  const rng = makeDeterministicRng(21);
  let state = createInitialOutbreakMatchState(FOUR_PLAYERS, 'quick', 1, rng);
  const actorId = state.activePlayerId!;
  const victimId = state.turnOrderIds.find((id) => id !== actorId)!;

  const cuffs = createHandItem('handcuffs', rng);
  state = {
    ...state,
    players: {
      ...state.players,
      [actorId]: {
        ...state.players[actorId],
        hand: [...state.players[actorId].hand, cuffs],
      },
    },
  };

  // Blocked in Co-op Stage
  const blockedCoop = useOutbreakItemOrSkill(state, actorId, {
    kind: 'item',
    itemInstanceId: cuffs.instanceId,
    targetPlayerId: victimId,
  });
  assert.equal(blockedCoop.players[victimId].handcuffedUntilDay, 0);

  // Blocked in Church even during Panic
  const churchTileIdx = state.players[actorId].tileIndex;
  const panicChurchState: OutbreakGameState = {
    ...state,
    stage: 'panic',
    day: 2,
    tiles: state.tiles.map((t, idx) =>
      idx === churchTileIdx ? { ...t, typeId: 'church' } : t
    ),
  };
  const blockedChurch = useOutbreakItemOrSkill(panicChurchState, actorId, {
    kind: 'item',
    itemInstanceId: cuffs.instanceId,
    targetPlayerId: victimId,
  });
  assert.equal(blockedChurch.players[victimId].handcuffedUntilDay, 0);

  // Allowed in Panic on non-Church tile
  const panicNormalState: OutbreakGameState = { ...state, stage: 'panic', day: 2 };
  const allowedPanic = useOutbreakItemOrSkill(panicNormalState, actorId, {
    kind: 'item',
    itemInstanceId: cuffs.instanceId,
    targetPlayerId: victimId,
  });
  assert.equal(allowedPanic.players[victimId].handcuffedUntilDay, 2);
});

test('Anti-Exploit: usedThisRound persists across trades and resets on next day', () => {
  const rng = makeDeterministicRng(33);
  let state = createInitialOutbreakMatchState(FOUR_PLAYERS, 'quick', 1, rng);
  const pA = state.activePlayerId!;
  const pB = state.turnOrderIds.find((id) => id !== pA)!;

  const usedShotgun = { ...createHandItem('shotgun', rng), usedThisRound: true };
  const freshBat = createHandItem('baseball_bat', rng);
  state = {
    ...state,
    players: {
      ...state.players,
      [pA]: { ...state.players[pA], hand: [usedShotgun] },
      [pB]: { ...state.players[pB], hand: [freshBat] },
    },
  };

  const proposed = proposeOutbreakTrade(state, pA, pB, usedShotgun.instanceId, freshBat.instanceId);
  assert.ok(proposed.pendingTrade);
  const traded = respondOutbreakTrade(proposed, pB, 'accept');
  const receivedShotgun = traded.players[pB].hand.find((h) => h.instanceId === usedShotgun.instanceId);
  assert.ok(receivedShotgun);
  assert.equal(receivedShotgun.usedThisRound, true, 'usedThisRound MUST remain true after trade');

  // Cannot use the traded spent shotgun in Blind Defense this round
  const tileIdx = traded.players[pB].tileIndex;
  const defenseReady: OutbreakGameState = {
    ...traded,
    tiles: traded.tiles.map((t, i) => (i === tileIdx ? { ...t, zombies: 2 } : t)),
  };
  let defState = startBlindDefensePhase(defenseReady);
  defState = submitBlindDefenseChoice(defState, pB, [usedShotgun.instanceId], false, rng);
  const sub = defState.defenseTiles[0].submissions[pB];
  assert.equal(sub.attackPower, 0, 'spent weapon cannot contribute attackPower');
});

test('All 8 Smart Crafting recipes & Mechanic passive (0 AP + melee bonus)', () => {
  const rng = makeDeterministicRng(55);
  const base = createInitialOutbreakMatchState(FOUR_PLAYERS, 'quick', 1, rng);
  const actorId = base.activePlayerId!;

  assert.equal(OUTBREAK_CRAFTING_RECIPES.length, 8);

  for (const recipe of OUTBREAK_CRAFTING_RECIPES) {
    const [ingA, ingB] = recipe.ingredients;
    const testState: OutbreakGameState = {
      ...base,
      players: {
        ...base.players,
        [actorId]: {
          ...base.players[actorId],
          characterId: 'mechanic',
          ap: 2,
          hand: [createHandItem(ingA, rng), createHandItem(ingB, rng)],
        },
      },
    };
    const crafted = craftOutbreakRecipe(testState, actorId, recipe.id, rng);
    assert.equal(crafted.players[actorId].ap, 2, 'Mechanic crafts for 0 AP');
    assert.equal(crafted.players[actorId].hand.length, 1);
    assert.equal(crafted.players[actorId].hand[0].itemId, recipe.resultItemId);
  }

  // Mechanic gets +1 melee attack on spiked_bat (base 2 -> 3)
  const mechPlayer = { ...base.players[actorId], characterId: 'mechanic' as const };
  assert.equal(getEffectiveWeaponAttack(mechPlayer, 'spiked_bat'), 3);
  assert.equal(getEffectiveWeaponAttack(mechPlayer, 'pistol_9mm'), 2);
});

test('Blind Defense: Gas Station Explosion, Veteran quiet gunshot, and Panic Scapegoat tie bites everyone', () => {
  const rng = makeDeterministicRng(77);
  let state = createInitialOutbreakMatchState(FOUR_PLAYERS, 'quick', 1, rng);
  const [p1, p2] = state.turnOrderIds;
  const tileIdx = state.players[p1].tileIndex;

  // 1. Gas Station explodes when pistol is fired
  const pistol = createHandItem('pistol_9mm', rng);
  let gasState: OutbreakGameState = {
    ...state,
    stage: 'panic',
    day: 2,
    tiles: state.tiles.map((t, i) =>
      i === tileIdx ? { ...t, typeId: 'gas_station', zombies: 3 } : t
    ),
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], characterId: 'veteran', hp: 4, maxHp: 4, hand: [pistol] },
      [p2]: { ...state.players[p2], hp: 3, hand: [] },
      [state.turnOrderIds[2]]: { ...state.players[state.turnOrderIds[2]], tileIndex: 0 },
      [state.turnOrderIds[3]]: { ...state.players[state.turnOrderIds[3]], tileIndex: 0 },
    },
  };
  gasState = startBlindDefensePhase(gasState);
  gasState = submitBlindDefenseChoice(gasState, p1, [pistol.instanceId], false, rng);
  gasState = submitBlindDefenseChoice(gasState, p2, [], true, rng);
  assert.equal(gasState.subPhase, 'defense_reveal');
  assert.equal(gasState.defenseTiles[0].gasExploded, true);
  assert.equal(gasState.tiles[tileIdx].zombies, 0);
  assert.equal(gasState.players[p1].hp, 3);
  assert.equal(gasState.players[p2].hp, 2);
  // Veteran gunshot should NOT add pendingLoudSpawns
  assert.equal(gasState.pendingLoudSpawns, 0);

  // 2. Panic Scapegoat Vote tie bites everyone in tile
  let scapeState: OutbreakGameState = {
    ...state,
    stage: 'panic',
    day: 2,
    tiles: state.tiles.map((t, i) =>
      i === tileIdx ? { ...t, typeId: 'high_school', zombies: 3 } : t
    ),
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], hp: 3, hand: [] },
      [p2]: { ...state.players[p2], hp: 3, hand: [] },
      [state.turnOrderIds[2]]: { ...state.players[state.turnOrderIds[2]], tileIndex: 0 },
      [state.turnOrderIds[3]]: { ...state.players[state.turnOrderIds[3]], tileIndex: 0 },
    },
  };
  scapeState = startBlindDefensePhase(scapeState);
  scapeState = submitBlindDefenseChoice(scapeState, p1, [], true, rng);
  scapeState = submitBlindDefenseChoice(scapeState, p2, [], true, rng);
  scapeState = advanceFromDefenseReveal(scapeState);
  assert.equal(scapeState.subPhase, 'scapegoat_vote');

  // p1 votes p2, p2 votes p1 -> tie -> both bitten!
  scapeState = submitScapegoatVote(scapeState, p1, p2);
  scapeState = submitScapegoatVote(scapeState, p2, p1);
  assert.equal(scapeState.players[p1].hp, 2);
  assert.equal(scapeState.players[p2].hp, 2);
  assert.equal(scapeState.subPhase, 'infection_check');
});

test('Infection Countdown turns player into Alpha Zombie, Carrier Solo Win, and Escape Win', () => {
  const rng = makeDeterministicRng(99);
  let state = createInitialOutbreakMatchState(FOUR_PLAYERS, 'quick', 1, rng);
  const [p1, p2, p3] = state.turnOrderIds;

  // Secret Infection Draw sets infected countdown = 2
  state = {
    ...state,
    subPhase: 'infection_check',
    infectionDeck: ['infected'],
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], needsInfectionDraw: true },
    },
  };
  state = drawSecretInfectionCard(state, p1, rng);
  assert.equal(state.players[p1].infectionStatus, 'infected');
  assert.equal(state.players[p1].infectionCountdown, 2);
  assert.equal(state.subPhase, 'end_of_day');

  // Force countdown to 1 and finalizeEndOfDay -> turns into Alpha Zombie + Day 2 Panic!
  state = {
    ...state,
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], infectionCountdown: 1 },
    },
  };
  state = finalizeEndOfDay(state);
  assert.equal(state.players[p1].isAlphaZombie, true);
  assert.equal(state.day, 2);
  assert.equal(state.stage, 'panic');
  assert.equal(state.panicAlertTriggered, true);

  // Carrier Solo Win check when carrier infects >= 2 players via end-of-day tile sharing
  const carrierState: OutbreakGameState = {
    ...state,
    day: state.maxDays,
    subPhase: 'end_of_day',
    foodPendingIds: [],
    players: {
      ...state.players,
      [p2]: { ...state.players[p2], infectionStatus: 'carrier', tileIndex: 0, hp: 3 },
      [p3]: { ...state.players[p3], infectionStatus: 'none', tileIndex: 0, hp: 3 },
      [state.turnOrderIds[3]]: {
        ...state.players[state.turnOrderIds[3]],
        infectionStatus: 'none',
        tileIndex: 0,
        hp: 3,
      },
    },
  };
  const carrierEnded = finalizeEndOfDay(carrierState);
  assert.equal(carrierEnded.subPhase, 'game_over');
  assert.equal(carrierEnded.victory?.winType, 'carrier');
  assert.deepEqual(carrierEnded.victory?.winnerIds, [p2]);

  // Escape Win via Rescue Parking + Car Keys + Fuel Can (2 seats in 4p game)
  const parkingIdx = state.tiles.findIndex((t) => t.typeId === 'rescue_parking');
  let escState: OutbreakGameState = {
    ...state,
    stage: 'panic',
    subPhase: 'action',
    activePlayerId: p2,
    escapeSeatsRemaining: 2,
    players: {
      ...state.players,
      [p2]: {
        ...state.players[p2],
        tileIndex: parkingIdx,
        hand: [createHandItem('car_keys', rng), createHandItem('fuel_can', rng)],
      },
      [p3]: { ...state.players[p3], tileIndex: parkingIdx },
    },
  };
  escState = triggerOutbreakEscape(escState, p2, 'car');
  assert.equal(escState.subPhase, 'game_over');
  assert.equal(escState.victory?.winType, 'escape');
  assert.equal(escState.escapeSeatsRemaining, 0);
});

test('Bot AI & Phase Timeout complete a full Day cycle cleanly without getting stuck', () => {
  const rng = makeDeterministicRng(123);
  let state = createInitialOutbreakMatchState(FOUR_PLAYERS, 'quick', 1, rng);

  // Drive up to 120 bot/coordinator steps until Day 2 begins or Game Over
  let guard = 0;
  while (state.day === 1 && state.subPhase !== 'game_over' && guard < 120) {
    guard++;
    if (state.subPhase === 'horde_event') {
      state = state.activeEventId
        ? advanceFromHordeEvent(state)
        : triggerHordeEventCard(state, rng);
      continue;
    }
    if (state.subPhase === 'defense_reveal') {
      state = advanceFromDefenseReveal(state);
      continue;
    }

    let progressed = false;
    for (const pid of state.turnOrderIds) {
      const next = executeNextOutbreakBotStep(state, pid, rng);
      if (next !== state) {
        state = next;
        progressed = true;
        break;
      }
    }
    if (!progressed) {
      state = resolveOutbreakPhaseTimeout(state, rng);
    }
  }

  assert.ok(
    state.day >= 2 || state.subPhase === 'game_over',
    `Expected Bot AI to advance past Day 1, got day=${state.day} phase=${state.subPhase}`
  );
  if (state.day >= 2) {
    assert.equal(state.stage, 'panic', 'Quick mode transitions to Panic on Day 2');
  }
});

test('Alpha Zombie 2 Z-AP actions & Survival Victory on final day', () => {
  const rng = makeDeterministicRng(321);
  let state = createInitialOutbreakMatchState(FOUR_PLAYERS, 'quick', 1, rng);
  const [p1, p2] = state.turnOrderIds;
  const targetTile = state.players[p2].tileIndex;

  state = {
    ...state,
    subPhase: 'horde_event',
    activeEventId: 'event_city_horde',
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], isAlphaZombie: true, hp: 0, zombieAp: 2 },
    },
  };
  state = advanceFromHordeEvent(state);
  assert.equal(state.subPhase, 'alpha_turn');
  assert.equal(state.activeAlphaId, p1);

  const zombiesBefore = state.tiles[targetTile].zombies;
  state = performAlphaZombieAction(state, p1, {
    kind: 'spawn_zombie',
    targetTileIndex: targetTile,
  });
  assert.equal(state.tiles[targetTile].zombies, zombiesBefore + 1);
  assert.equal(state.players[p1].zombieAp, 1);

  state = performAlphaZombieAction(state, p1, {
    kind: 'block_door',
    targetTileIndex: targetTile,
  });
  // After 2 Z-AP spent, automatically enters blind_defense!
  assert.equal(state.subPhase, 'blind_defense');

  // Verify final day Survival Win excludes infected humans
  const finalDayState: OutbreakGameState = {
    ...state,
    day: state.maxDays,
    players: {
      ...state.players,
      [p2]: { ...state.players[p2], infectionStatus: 'safe', hp: 2 },
    },
  };
  const survivalWin = evaluateOutbreakVictory(finalDayState, true);
  assert.equal(survivalWin?.winType, 'survival');
  assert.ok(survivalWin?.winnerIds.includes(p2));
});
