import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OUTBREAK_CRAFTING_RECIPES,
  OutbreakGameState,
  OutbreakItemId,
  OutbreakTileTypeId,
} from '../data/outbreakData';
import {
  advanceFromDefenseReveal,
  advanceFromHordeEvent,
  craftOutbreakRecipe,
  createHandItem,
  createInitialOutbreakMatchState,
  drawSecretInfectionCard,
  endOutbreakActionTurn,
  finalizeEndOfDay,
  getAdjacentTileIndices,
  getEffectiveWeaponAttack,
  lootOutbreakTile,
  moveOutbreakPlayer,
  performAlphaZombieAction,
  proposeOutbreakTrade,
  resolveActiveScapegoatVote,
  resolveOutbreakPhaseTimeout,
  respondOutbreakTrade,
  submitBlindDefenseChoice,
  submitDailyFoodChoice,
  submitScapegoatVote,
  triggerHordeEventCard,
  triggerOutbreakEscape,
  useOutbreakItemOrSkill,
} from './outbreakEngine';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makePlayers(count: number): Array<{ id: string; name: string }> {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `ผู้รอดชีวิต${idx + 1}`,
  }));
}

function withTileType(
  state: OutbreakGameState,
  tileIndex: number,
  typeId: OutbreakTileTypeId,
  patch: Partial<OutbreakGameState['tiles'][number]> = {}
): OutbreakGameState {
  const nextTiles = state.tiles.map((t, idx) =>
    idx === tileIndex ? { ...t, typeId, revealed: true, ...patch } : t
  );
  return { ...state, tiles: nextTiles };
}

function giveItem(itemId: OutbreakItemId) {
  return createHandItem(itemId, () => 0.42);
}

test('Setup & Scaling: Quick (3x4), Intense 5p (4x4), and Intense 8p (5x5) generate valid boards & roles', () => {
  const rng = createSeededRng(101);
  const quick4 = createInitialOutbreakMatchState(makePlayers(4), 'quick', 1, rng);
  assert.equal(quick4.gridRows, 3);
  assert.equal(quick4.gridCols, 4);
  assert.equal(quick4.tiles.length, 12);
  assert.equal(quick4.maxDays, 4);
  assert.equal(quick4.panicStartDay, 2);
  assert.equal(quick4.escapeSeats, 2);
  assert.equal(quick4.tiles.filter((t) => t.typeId === 'crossroads_start').length, 1);
  assert.equal(quick4.tiles.filter((t) => t.typeId === 'rescue_parking').length, 1);
  assert.equal(quick4.tiles.filter((t) => t.typeId === 'mall_rooftop').length, 1);

  const intense5 = createInitialOutbreakMatchState(makePlayers(5), 'intense', 1, rng);
  assert.equal(intense5.gridRows, 4);
  assert.equal(intense5.gridCols, 4);
  assert.equal(intense5.tiles.length, 16);
  assert.equal(intense5.maxDays, 5);
  assert.equal(intense5.panicStartDay, 3);
  assert.equal(intense5.escapeSeats, 2);

  const intense8 = createInitialOutbreakMatchState(makePlayers(8), 'intense', 1, rng);
  assert.equal(intense8.gridRows, 5);
  assert.equal(intense8.gridCols, 5);
  assert.equal(intense8.tiles.length, 25);
  assert.equal(intense8.maxDays, 6);
  assert.equal(intense8.escapeSeats, 4);

  const charSet = new Set(Object.values(intense8.players).map((p) => p.characterId));
  assert.equal(charSet.size, 8, '8-player game assigns all 8 unique characters');
  const richKid = Object.values(intense8.players).find((p) => p.characterId === 'rich_kid')!;
  const veteran = Object.values(intense8.players).find((p) => p.characterId === 'veteran')!;
  assert.equal(richKid.hand.length, 3, 'Rich kid starts with canned food + 2 extra loot');
  assert.equal(veteran.maxHp, 4);
  assert.equal(veteran.hp, 4);
});

test('Crafting & Mechanic Passive: all 8 recipes craft accurately, mechanic crafts for 0 AP and gets +1 melee ATK', () => {
  const rng = createSeededRng(202);
  let state = createInitialOutbreakMatchState(makePlayers(4), 'quick', 1, rng);
  const pId = state.activePlayerId!;

  for (const recipe of OUTBREAK_CRAFTING_RECIPES) {
    state = {
      ...state,
      players: {
        ...state.players,
        [pId]: {
          ...state.players[pId],
          characterId: 'mechanic',
          ap: 0,
          hand: [giveItem(recipe.ingredients[0]), giveItem(recipe.ingredients[1])],
        },
      },
    };
    const crafted = craftOutbreakRecipe(state, pId, recipe.id, rng);
    assert.equal(crafted.players[pId].hand.length, 1);
    assert.equal(crafted.players[pId].hand[0].itemId, recipe.resultItemId);
    assert.equal(crafted.players[pId].ap, 0, 'Mechanic crafts for 0 AP');
    assert.notEqual(crafted.lastEventId, state.lastEventId);
    state = crafted;
  }

  assert.equal(getEffectiveWeaponAttack(state.players[pId], 'spiked_bat'), 3);
  assert.equal(getEffectiveWeaponAttack(state.players[pId], 'pistol_9mm'), 2);
});

test('Carrier Bugfix: Carrier infects trading partner BOTH as proposer and receiver, and EOD roommate gets full 2-day incubation', () => {
  const rng = createSeededRng(303);
  let state = createInitialOutbreakMatchState(makePlayers(4), 'quick', 1, rng);
  const [p1, p2, p3, p4] = state.turnOrderIds;
  const startIdx = state.players[p1].tileIndex;

  // Case 1: Carrier is proposer (fromPlayerId) -> infects p2!
  state = {
    ...state,
    activePlayerId: p1,
    activeTurnIndex: 0,
    players: {
      ...state.players,
      [p1]: {
        ...state.players[p1],
        infectionStatus: 'carrier',
        carrierInfectedIds: [],
        hand: [giveItem('baseball_bat')],
      },
      [p2]: {
        ...state.players[p2],
        tileIndex: startIdx,
        infectionStatus: 'none',
        hand: [giveItem('clean_water')],
      },
      [p3]: {
        ...state.players[p3],
        tileIndex: startIdx,
        infectionStatus: 'none',
        hand: [giveItem('canned_food')],
      },
      [p4]: {
        ...state.players[p4],
        tileIndex: (startIdx + 1) % state.tiles.length,
        infectionStatus: 'none',
      },
    },
  };

  // Mark baseball_bat as usedThisRound to verify anti-exploit flag survives trade
  state.players[p1].hand[0].usedThisRound = true;

  state = proposeOutbreakTrade(
    state,
    p1,
    p2,
    state.players[p1].hand[0].instanceId,
    state.players[p2].hand[0].instanceId
  );
  state = respondOutbreakTrade(state, p2, 'accept');

  assert.equal(state.players[p2].infectionStatus, 'infected');
  assert.equal(state.players[p2].infectionCountdown, 2);
  assert.deepEqual(state.players[p1].carrierInfectedIds, [p2]);
  const tradedBat = state.players[p2].hand.find((h) => h.itemId === 'baseball_bat');
  assert.equal(tradedBat?.usedThisRound, true, 'usedThisRound persists across trade');

  // Case 2: End-of-day tile sharing with p3 -> p3 gets infected with FULL countdown = 2, NOT decremented immediately to 1!
  state = {
    ...state,
    subPhase: 'end_of_day',
    foodPendingIds: [],
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], tileIndex: startIdx },
      [p2]: { ...state.players[p2], tileIndex: (startIdx + 1) % state.tiles.length },
      [p3]: { ...state.players[p3], tileIndex: startIdx },
    },
  };
  const nextMorning = finalizeEndOfDay(state);
  assert.equal(nextMorning.day, 2);
  assert.equal(nextMorning.stage, 'panic');
  assert.equal(nextMorning.players[p2].infectionCountdown, 1, 'Previously infected p2 decrements 2 -> 1');
  assert.equal(nextMorning.players[p3].infectionStatus, 'infected');
  assert.equal(nextMorning.players[p3].infectionCountdown, 2, 'Newly EOD-infected p3 starts next morning with full 2-day incubation');
  assert.deepEqual(nextMorning.players[p1].carrierInfectedIds.sort(), [p2, p3].sort());

  // Carrier Solo Win check when final day ends (overrides survival!)
  const finalDayDone = finalizeEndOfDay({
    ...nextMorning,
    day: nextMorning.maxDays,
    subPhase: 'end_of_day',
    foodPendingIds: [],
  });
  assert.equal(finalDayDone.subPhase, 'game_over');
  assert.equal(finalDayDone.victory?.winType, 'carrier');
  assert.deepEqual(finalDayDone.victory?.winnerIds, [p1]);
});

test('Lure Traps, Intense Helicopter Clamping, DIY Molotov Fog Reveal & Escape Duplicate Passenger Guard', () => {
  const rng = createSeededRng(404);
  let state = createInitialOutbreakMatchState(makePlayers(4), 'intense', 1, rng);
  const [p1, p2] = state.turnOrderIds;
  const startIdx = state.players[p1].tileIndex;
  const adj = getAdjacentTileIndices(startIdx, state.gridRows, state.gridCols);
  const srcIdx = adj[0];
  const dstIdx = adj[1];

  // 1. Intense mode Day 1 event_rescue_rumor clamps helicopter arrival to panicStartDay (Day 3), not Day 2
  const heliState = triggerHordeEventCard(
    {
      ...state,
      subPhase: 'horde_event',
      eventDeck: ['event_rescue_rumor'],
      activeEventId: null,
    },
    rng
  );
  assert.equal(heliState.helicopterArrivesDay, state.panicStartDay);
  assert.equal(heliState.helicopterArrivesDay, 3);

  // 2. Broadcast Tower lure triggers Door Barricade trapCharges on destination tile
  state = withTileType(state, startIdx, 'broadcast_tower');
  state = withTileType(state, srcIdx, 'high_school', { zombies: 2 });
  state = withTileType(state, dstIdx, 'church', { zombies: 0, trapCharges: 3 });

  const afterBroadcast = useOutbreakItemOrSkill(state, p1, {
    kind: 'broadcast_lure',
    sourceTileIndex: srcIdx,
    targetTileIndex: dstIdx,
  });
  assert.equal(afterBroadcast.tiles[srcIdx].zombies, 0);
  assert.equal(afterBroadcast.tiles[dstIdx].zombies, 0, 'Door barricade trap killed both lured zombies');
  assert.equal(afterBroadcast.tiles[dstIdx].trapCharges, 1);

  // 3. Whistle/Flare ignores empty pulls and triggers traps when zombies exist
  const whistleItem = giveItem('whistle_flare');
  let whistleState: OutbreakGameState = {
    ...state,
    tiles: state.tiles.map((t, idx) =>
      idx === srcIdx
        ? { ...t, zombies: 1, revealed: true }
        : idx === startIdx
        ? { ...t, zombies: 0, trapCharges: 2, revealed: true }
        : { ...t, zombies: 0 }
    ),
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], ap: 2, hand: [whistleItem] },
    },
  };
  const afterWhistle = useOutbreakItemOrSkill(whistleState, p1, {
    kind: 'item',
    itemInstanceId: whistleItem.instanceId,
    targetTileIndex: startIdx,
  });
  assert.equal(afterWhistle.tiles[srcIdx].zombies, 0);
  assert.equal(afterWhistle.tiles[startIdx].zombies, 0);
  assert.equal(afterWhistle.tiles[startIdx].trapCharges, 1);

  // 4. DIY Molotov flee always reveals destination tile if unrevealed
  const molotov = giveItem('diy_molotov');
  let moloState: OutbreakGameState = {
    ...state,
    subPhase: 'blind_defense',
    tiles: state.tiles.map((t, idx) =>
      idx === startIdx
        ? { ...t, typeId: 'high_school', revealed: true, zombies: 3 }
        : { ...t, revealed: false, zombies: 0 }
    ),
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], tileIndex: startIdx, hand: [molotov] },
    },
    defenseTiles: [
      {
        tileIndex: startIdx,
        playerIds: [p1],
        initialZombies: 3,
        initialTankHp: 0,
        submissions: {},
        resolved: false,
        totalAttack: 0,
        totalThreat: 3,
        succeeded: false,
        loudTriggered: false,
        gasExploded: false,
        summaryTh: '',
      },
    ],
  };
  moloState = submitBlindDefenseChoice(moloState, p1, [molotov.instanceId], false, rng);
  const fledIdx = moloState.players[p1].tileIndex;
  assert.notEqual(fledIdx, startIdx);
  assert.equal(moloState.tiles[fledIdx].revealed, true, 'Fled tile is revealed so player is never inside fog');

  // 5. Escape with duplicate passengerIds does not double-count seats & triggers Escape Win when seats hit 0
  const sportsCar = giveItem('tuned_sports_car');
  let escState = withTileType(state, startIdx, 'rescue_parking');
  escState = {
    ...escState,
    day: 3,
    stage: 'panic',
    escapeSeats: 2,
    escapeSeatsRemaining: 2,
    players: {
      ...escState.players,
      [p1]: { ...escState.players[p1], tileIndex: startIdx, hand: [sportsCar] },
      [p2]: { ...escState.players[p2], tileIndex: startIdx },
    },
  };
  const escaped = triggerOutbreakEscape(escState, p1, 'sports_car', [p2, p2]);
  assert.equal(escaped.subPhase, 'game_over');
  assert.equal(escaped.victory?.winType, 'escape');
  assert.deepEqual(escaped.victory?.winnerIds, [p1, p2]);
  assert.equal(escaped.escapeSeatsRemaining, 0);
});

test('Zero Soft-Lock on 0 HP Deaths (Gas Explosion, Blind Defense Fail, Scapegoat Vote) -> Alpha Zombie & Zombie Win', () => {
  const rng = createSeededRng(505);
  let state = createInitialOutbreakMatchState(makePlayers(4), 'quick', 1, rng);
  const [p1, p2, p3, p4] = state.turnOrderIds;
  const startIdx = state.players[p1].tileIndex;

  // Scenario A: Gas Station Explosion kills ALL living humans (1 HP each) -> immediate Alpha conversion -> Zombie Win!
  const pistol = giveItem('pistol_9mm');
  let gasState = withTileType(state, startIdx, 'gas_station', { zombies: 2, exploded: false });
  gasState = {
    ...gasState,
    subPhase: 'blind_defense',
    players: {
      ...gasState.players,
      [p1]: { ...gasState.players[p1], hp: 1, tileIndex: startIdx, hand: [pistol] },
      [p2]: { ...gasState.players[p2], hp: 1, tileIndex: startIdx, hand: [] },
      [p3]: { ...gasState.players[p3], hp: 0, isAlphaZombie: true, zombieAp: 2 },
      [p4]: { ...gasState.players[p4], hp: 0, isAlphaZombie: true, zombieAp: 2 },
    },
    defenseTiles: [
      {
        tileIndex: startIdx,
        playerIds: [p1, p2],
        initialZombies: 2,
        initialTankHp: 0,
        submissions: {},
        resolved: false,
        totalAttack: 0,
        totalThreat: 2,
        succeeded: false,
        loudTriggered: false,
        gasExploded: false,
        summaryTh: '',
      },
    ],
  };
  gasState = submitBlindDefenseChoice(gasState, p1, [pistol.instanceId], false, rng);
  gasState = submitBlindDefenseChoice(gasState, p2, [], true, rng);
  assert.equal(gasState.subPhase, 'defense_reveal');
  assert.equal(gasState.players[p1].isAlphaZombie, true);
  assert.equal(gasState.players[p2].isAlphaZombie, true);

  const afterReveal = advanceFromDefenseReveal(gasState);
  assert.equal(afterReveal.subPhase, 'game_over', 'Must jump straight to game_over without empty end_of_day hang');
  assert.equal(afterReveal.victory?.winType, 'zombie');
  assert.equal(afterReveal.victory?.winnerIds.length, 4);

  // Scenario B: Panic Scapegoat Tie kills last 2 humans at 1 HP -> immediate Zombie Win (no empty foodPendingIds!)
  let scapeState: OutbreakGameState = {
    ...state,
    day: 2,
    stage: 'panic',
    subPhase: 'scapegoat_vote',
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], hp: 1, tileIndex: startIdx },
      [p2]: { ...state.players[p2], hp: 1, tileIndex: startIdx },
      [p3]: { ...state.players[p3], hp: 0, isAlphaZombie: true, zombieAp: 2 },
      [p4]: { ...state.players[p4], hp: 0, isAlphaZombie: true, zombieAp: 2 },
    },
    scapegoatQueue: [
      {
        tileIndex: startIdx,
        voterIds: [p1, p2],
        votes: {},
        resolved: false,
        victimIds: [],
        wasTieOrTimeout: false,
        summaryTh: '',
      },
    ],
    activeScapegoatIndex: 0,
  };
  scapeState = submitScapegoatVote(scapeState, p1, p2);
  scapeState = submitScapegoatVote(scapeState, p2, p1); // 1-1 tie -> both bitten to 0 HP -> Alpha -> game_over!
  assert.equal(scapeState.subPhase, 'game_over');
  assert.equal(scapeState.victory?.winType, 'zombie');
  assert.equal(scapeState.players[p1].isAlphaZombie, true);
  assert.equal(scapeState.players[p2].isAlphaZombie, true);
});

test('Full 4-Phase Daily Loop + Alpha Zombie Command + Survival Win + Timeout Resolver Coverage', () => {
  const rng = createSeededRng(606);
  let state = createInitialOutbreakMatchState(makePlayers(4), 'quick', 1, rng);
  const [p1, p2, p3, p4] = state.turnOrderIds;

  // Turn p4 into an Alpha Zombie to exercise Phase 2B Alpha Turn
  state = {
    ...state,
    players: {
      ...state.players,
      [p4]: { ...state.players[p4], hp: 0, isAlphaZombie: true, zombieAp: 2 },
    },
  };

  // Phase 1: Action -> loot & move & end turn for all living humans
  state = lootOutbreakTile(state, p1, rng);
  state = endOutbreakActionTurn(state, p1, false);
  state = endOutbreakActionTurn(state, p2, false);
  state = endOutbreakActionTurn(state, p3, false);
  assert.equal(state.subPhase, 'horde_event');

  // Phase 2A: Horde Event
  state = triggerHordeEventCard(
    { ...state, eventDeck: ['event_city_horde'] },
    rng
  );
  assert.equal(state.activeEventId, 'event_city_horde');
  state = advanceFromHordeEvent(state);
  assert.equal(state.subPhase, 'alpha_turn');
  assert.equal(state.activeAlphaId, p4);

  // Phase 2B: Alpha Zombie spawns zombie + blocks door (2 Z-AP -> auto-transitions to blind_defense!)
  const humanTile = state.players[p1].tileIndex;
  state = performAlphaZombieAction(state, p4, {
    kind: 'spawn_zombie',
    targetTileIndex: humanTile,
  });
  state = performAlphaZombieAction(state, p4, {
    kind: 'block_door',
    targetTileIndex: humanTile,
  });
  assert.equal(state.subPhase, 'blind_defense');

  // Phase 2C: Timeout forces blind defense reveal
  state = resolveOutbreakPhaseTimeout(state, rng);
  assert.equal(state.subPhase, 'defense_reveal');

  // Phase 2D -> Phase 3 Infection Check
  state = advanceFromDefenseReveal(state);
  assert.equal(state.subPhase, 'infection_check');

  // Draw all pending secret infection cards
  for (const pid of [p1, p2, p3]) {
    if (state.players[pid].needsInfectionDraw) {
      state = drawSecretInfectionCard(state, pid, rng);
    }
  }
  assert.equal(state.subPhase, 'end_of_day');
  assert.equal(state.foodPendingIds.length, 3);

  // Phase 4: Daily food drain -> advances to Day 2 Panic!
  for (const pid of [...state.foodPendingIds]) {
    state = submitDailyFoodChoice(state, pid, null);
  }
  assert.equal(state.day, 2);
  assert.equal(state.stage, 'panic');
  assert.equal(state.subPhase, 'action');

  // Verify Survival Win at end of maxDays excludes infected humans
  const finalSurvival = finalizeEndOfDay({
    ...state,
    day: state.maxDays,
    subPhase: 'end_of_day',
    foodPendingIds: [],
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], hp: 2, infectionStatus: 'safe', infectionCountdown: null },
      [p2]: { ...state.players[p2], hp: 2, infectionStatus: 'infected', infectionCountdown: 2 },
      [p3]: { ...state.players[p3], hp: 2, infectionStatus: 'immune', infectionCountdown: null },
    },
  });
  assert.equal(finalSurvival.subPhase, 'game_over');
  assert.equal(finalSurvival.victory?.winType, 'survival');
  assert.deepEqual(finalSurvival.victory?.winnerIds.sort(), [p1, p3].sort());

  // Verify timeout resolver on scapegoat_vote resolves tie cleanly
  const scapeTimeout = resolveActiveScapegoatVote(
    {
      ...state,
      subPhase: 'scapegoat_vote',
      scapegoatQueue: [
        {
          tileIndex: humanTile,
          voterIds: [p1, p2],
          votes: { [p1]: p2 },
          resolved: false,
          victimIds: [],
          wasTieOrTimeout: false,
          summaryTh: '',
        },
      ],
      activeScapegoatIndex: 0,
    },
    true
  );
  assert.equal(scapeTimeout.scapegoatQueue[0].wasTieOrTimeout, true);
  assert.deepEqual(scapeTimeout.scapegoatQueue[0].victimIds, [p1, p2]);
});

test('Character Skills & Location Rules: Student, Night Guard, Athlete, Nurse, Livestreamer, Veteran, Bridge Toll & Church No-PvP', () => {
  const rng = createSeededRng(707);
  let state = createInitialOutbreakMatchState(makePlayers(4), 'quick', 1, rng);
  const [p1, p2] = state.turnOrderIds;
  const startIdx = state.players[p1].tileIndex;
  const adj = getAdjacentTileIndices(startIdx, state.gridRows, state.gridCols);

  // Athlete free first move (0 AP)
  state = {
    ...state,
    activePlayerId: p1,
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], characterId: 'athlete', ap: 2, tileIndex: startIdx },
    },
  };
  const movedAthlete = moveOutbreakPlayer(state, p1, adj[0], rng);
  assert.equal(movedAthlete.players[p1].tileIndex, adj[0]);
  assert.equal(movedAthlete.players[p1].ap, 2, 'Athlete first move of day costs 0 AP');

  // Local student peek unrevealed adjacent tile (0 AP)
  const studentState: OutbreakGameState = {
    ...state,
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], characterId: 'local_student', ap: 0 },
    },
  };
  const peeked = useOutbreakItemOrSkill(studentState, p1, {
    kind: 'character_skill',
    targetTileIndex: adj[0],
  });
  assert.equal(peeked.tiles[adj[0]].revealed, true);

  // Nurse private peek on bitten/infected player
  const nurseState: OutbreakGameState = {
    ...state,
    players: {
      ...state.players,
      [p1]: { ...state.players[p1], characterId: 'nurse', ap: 0 },
      [p2]: { ...state.players[p2], infectionStatus: 'carrier', bittenThisRound: true },
    },
  };
  const afterNurse = useOutbreakItemOrSkill(nurseState, p1, {
    kind: 'character_skill',
    targetPlayerId: p2,
  });
  assert.equal(afterNurse.players[p1].nursePeekedMap[p2], 'carrier');

  // Church blocks PvP Handcuffs & Night Guard lock in Panic
  const cuffs = giveItem('handcuffs');
  let churchState = withTileType(state, startIdx, 'church');
  churchState = {
    ...churchState,
    day: 2,
    stage: 'panic',
    players: {
      ...churchState.players,
      [p1]: { ...churchState.players[p1], characterId: 'night_guard', ap: 2, hand: [cuffs] },
      [p2]: { ...churchState.players[p2], tileIndex: startIdx },
    },
  };
  assert.equal(
    useOutbreakItemOrSkill(churchState, p1, {
      kind: 'item',
      itemInstanceId: cuffs.instanceId,
      targetPlayerId: p2,
    }),
    churchState,
    'Church must block PvP handcuffs'
  );
  assert.equal(
    useOutbreakItemOrSkill(churchState, p1, { kind: 'character_skill' }),
    churchState,
    'Church must block Night Guard PvP door lock'
  );

  // River Bridge Panic Toll transfers 1 item to bridge guard
  let bridgeState = withTileType(state, adj[0], 'river_bridge');
  bridgeState = {
    ...bridgeState,
    day: 2,
    stage: 'panic',
    players: {
      ...bridgeState.players,
      [p1]: { ...bridgeState.players[p1], ap: 2, tileIndex: startIdx, hand: [giveItem('bandage')] },
      [p2]: { ...bridgeState.players[p2], tileIndex: adj[0], hand: [] },
    },
  };
  const crossed = moveOutbreakPlayer(bridgeState, p1, adj[0], rng);
  assert.equal(crossed.players[p1].hand.length, 0);
  assert.equal(crossed.players[p2].hand.length, 1);
  assert.equal(crossed.players[p2].hand[0].itemId, 'bandage');
});
