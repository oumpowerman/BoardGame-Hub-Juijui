import {
  buildShuffledLootDeck,
  OUTBREAK_CRAFTING_RECIPES,
  OUTBREAK_ITEMS,
  OUTBREAK_TILES,
  OutbreakGameState,
  OutbreakHandItem,
  OutbreakItemId,
  OutbreakRecipeId,
} from '../../data/outbreakData';
import {
  buildPhaseDeadline,
  createHandItem,
  evaluateOutbreakVictory,
  getAdjacentTileIndices,
  getLivingHumans,
  getPlayersOnTile,
  nextEventId,
  pushActivity,
} from './outbreakMapAndSetup';

export {
  type OutbreakUsePayload,
  useOutbreakItemOrSkill,
  triggerOutbreakEscape,
} from './outbreakItemSkillEngine';

function drawOneLoot(
  lootDeck: OutbreakItemId[],
  tileTypeId: string,
  rng: () => number
): { itemId: OutbreakItemId; nextDeck: OutbreakItemId[] } {
  const deck = lootDeck.length > 0 ? [...lootDeck] : buildShuffledLootDeck(rng);

  // Subtle thematic loot bias for Clinic / Police / Convenience / Hardware
  const preferredByTile: Record<string, OutbreakItemId[]> = {
    clinic_pharmacy: ['antivirus', 'first_aid_kit', 'bandage'],
    police_box: ['pistol_9mm', 'shotgun', 'handcuffs'],
    convenience_store: ['canned_food', 'clean_water'],
    hardware_store: ['steel_pipe', 'crowbar', 'baseball_bat'],
    gas_station: ['fuel_can', 'molotov'],
  };
  const prefs = preferredByTile[tileTypeId];
  if (prefs && rng() < 0.55) {
    const idx = deck.findIndex((id) => prefs.includes(id));
    if (idx !== -1) {
      const [picked] = deck.splice(idx, 1);
      return { itemId: picked, nextDeck: deck };
    }
  }
  const picked = deck.pop() || 'canned_food';
  return { itemId: picked, nextDeck: deck };
}

function markCarrierExposure(
  state: OutbreakGameState,
  playerAId: string,
  playerBId: string
): OutbreakGameState {
  const infectPair = (
    current: OutbreakGameState,
    carrierId: string,
    targetId: string
  ): OutbreakGameState => {
    const carrier = current.players[carrierId];
    const target = current.players[targetId];
    if (!carrier || !target) return current;
    if (carrier.infectionStatus !== 'carrier' || carrier.isAlphaZombie) {
      return current;
    }
    if (target.infectionStatus === 'immune' || target.isAlphaZombie) {
      return current;
    }

    const alreadyTracked = carrier.carrierInfectedIds.includes(targetId);
    const updatedCarrier = alreadyTracked
      ? carrier
      : {
          ...carrier,
          carrierInfectedIds: [...carrier.carrierInfectedIds, targetId],
        };
    const updatedTarget =
      target.infectionStatus === 'infected' || target.infectionStatus === 'carrier'
        ? target
        : {
            ...target,
            infectionStatus: 'infected' as const,
            infectionCountdown: target.infectionCountdown ?? 2,
          };
    return {
      ...current,
      players: {
        ...current.players,
        [carrierId]: updatedCarrier,
        [targetId]: updatedTarget,
      },
    };
  };

  let next = infectPair(state, playerAId, playerBId);
  next = infectPair(next, playerBId, playerAId);
  return next;
}

export function moveOutbreakPlayer(
  state: OutbreakGameState,
  playerId: string,
  targetTileIndex: number,
  rng: () => number = Math.random
): OutbreakGameState {
  if (state.subPhase !== 'action' || state.activePlayerId !== playerId) {
    return state;
  }
  const player = state.players[playerId];
  if (!player || player.isAlphaZombie || player.escaped) return state;
  if (player.handcuffedUntilDay >= state.day) return state;

  const currentTile = state.tiles[player.tileIndex];
  const targetTile = state.tiles[targetTileIndex];
  if (!currentTile || !targetTile || targetTileIndex === player.tileIndex) {
    return state;
  }

  // Locked doors block entry or exit unless player holds a Crowbar
  const hasCrowbar = player.hand.some((i) => i.itemId === 'crowbar');
  if (
    (currentTile.lockedUntilDay >= state.day ||
      targetTile.lockedUntilDay >= state.day) &&
    !hasCrowbar
  ) {
    return state;
  }

  const currentDef = OUTBREAK_TILES[currentTile.typeId];
  const targetDef = OUTBREAK_TILES[targetTile.typeId];
  const adjacent = getAdjacentTileIndices(
    player.tileIndex,
    state.gridRows,
    state.gridCols
  );
  const isSubwayWarp =
    Boolean(currentDef.allowsWarp) && targetTile.revealed && !adjacent.includes(targetTileIndex);

  if (!adjacent.includes(targetTileIndex) && !isSubwayWarp) {
    return state;
  }

  // Calculate AP cost (Hospital exit = 2 AP, Rubble without crowbar = 2 AP, Athlete first move free!)
  const isAthleteFreeMove =
    player.characterId === 'athlete' &&
    player.freeAthleteMoveUsedOnDay < state.day &&
    !currentDef.exitCostsTwoAp &&
    !targetTile.rubbleBlocked;

  let apCost = 1;
  if (currentDef.exitCostsTwoAp || (targetTile.rubbleBlocked && !hasCrowbar)) {
    apCost = 2;
  }
  if (isAthleteFreeMove) {
    apCost = 0;
  }
  if (player.ap < apCost) return state;

  const nextTiles = [...state.tiles];
  let updatedTarget = { ...targetTile };
  let updatedPlayer = {
    ...player,
    ap: player.ap - apCost,
    tileIndex: targetTileIndex,
    freeAthleteMoveUsedOnDay: isAthleteFreeMove
      ? state.day
      : player.freeAthleteMoveUsedOnDay,
  };
  let nextPlayers = { ...state.players };
  let nextDeck = [...state.lootDeck];
  let feed = state.activityFeed;

  // River Bridge Panic Toll: pay 1 item to someone already guarding the bridge
  if (
    state.stage === 'panic' &&
    targetDef.bridgeTollInPanic &&
    updatedPlayer.hand.length > 0
  ) {
    const bridgeGuards = getPlayersOnTile(state, targetTileIndex).filter(
      (p) => p.id !== playerId
    );
    if (bridgeGuards.length > 0) {
      const guard = bridgeGuards[0];
      const tollItem = updatedPlayer.hand[updatedPlayer.hand.length - 1];
      updatedPlayer = {
        ...updatedPlayer,
        hand: updatedPlayer.hand.slice(0, -1),
      };
      nextPlayers[guard.id] = {
        ...guard,
        hand: [...guard.hand, tollItem],
      };
      feed = pushActivity(
        feed,
        state.day,
        'warn',
        `${player.name} จ่ายค่าผ่านทางสะพาน (${OUTBREAK_ITEMS[tollItem.itemId].nameTh}) ให้ ${guard.name}!`
      );
    }
  }

  let summaryTh = `${player.name} เดินไปยัง [${targetDef.nameTh}]`;
  if (isSubwayWarp) {
    summaryTh = `${player.name} ใช้อุโมงค์รถไฟใต้ดินวาร์ปไปยัง [${targetDef.nameTh}]`;
  }

  // Fog of War Reveal & Immediate Entry Effects
  if (!updatedTarget.revealed) {
    updatedTarget.revealed = true;
    summaryTh = `${player.name} เปิดหมอกพบ [${targetDef.emoji} ${targetDef.nameTh}]!`;

    if (targetDef.id === 'police_box' || targetDef.id === 'fresh_market') {
      updatedTarget.zombies += 1;
      summaryTh += ' มีซอมบี้เฝ้าอยู่ 1 ตัว!';
    }
    if (targetDef.mineTrap && !updatedTarget.mineTriggered) {
      updatedTarget.mineTriggered = true;
      updatedPlayer = {
        ...updatedPlayer,
        hp: Math.max(0, updatedPlayer.hp - 1),
      };
      const bonusWeapon: OutbreakItemId = rng() < 0.5 ? 'shotgun' : 'pistol_9mm';
      updatedPlayer.hand = [...updatedPlayer.hand, createHandItem(bonusWeapon, rng)];
      summaryTh += ` เหยียบกับระเบิดทหารเสีย 1 HP แต่เก็บ [${OUTBREAK_ITEMS[bonusWeapon].nameTh}] ได้!`;
      if (updatedPlayer.hp <= 0) {
        updatedPlayer.isAlphaZombie = true;
        updatedPlayer.zombieAp = 2;
        updatedPlayer.bittenThisRound = false;
        updatedPlayer.needsInfectionDraw = false;
        updatedPlayer.infectionCountdown = 0;
        summaryTh += ` ${player.name} เสียชีวิตและกลายร่างเป็น Alpha Zombie!`;
      }
    }
    if (targetDef.isEscape) {
      summaryTh += ' ค้นพบจุดหลบหนีสำคัญ!';
    }
  }

  nextTiles[targetTileIndex] = updatedTarget;
  nextPlayers[playerId] = updatedPlayer;
  feed = pushActivity(feed, state.day, 'info', summaryTh);

  let nextState: OutbreakGameState = {
    ...state,
    tiles: nextTiles,
    players: nextPlayers,
    lootDeck: nextDeck,
    activityFeed: feed,
    lastEventId: nextEventId(`move_${playerId}_${targetTileIndex}`),
    lastEventType: targetDef.mineTrap && updatedTarget.mineTriggered && !targetTile.mineTriggered
      ? 'explosion'
      : state.lastEventType,
    lastEventSummaryTh: summaryTh,
  };

  // If player died on mine trap, check immediate victory or advance turn
  if (updatedPlayer.isAlphaZombie) {
    const vic = evaluateOutbreakVictory(nextState);
    if (vic) {
      return {
        ...nextState,
        subPhase: 'game_over',
        phaseDeadlineIso: null,
        victory: vic,
        lastEventId: nextEventId('win'),
        lastEventType: 'game_over',
        lastEventSummaryTh: vic.headlineTh,
      };
    }
    return endOutbreakActionTurn(nextState, playerId, false);
  }

  return nextState;
}

export function lootOutbreakTile(
  state: OutbreakGameState,
  playerId: string,
  rng: () => number = Math.random
): OutbreakGameState {
  if (state.subPhase !== 'action' || state.activePlayerId !== playerId) {
    return state;
  }
  const player = state.players[playerId];
  if (!player || player.isAlphaZombie || player.escaped || player.ap < 1) {
    return state;
  }
  const tile = state.tiles[player.tileIndex];
  if (!tile || tile.lootRemaining <= 0) return state;

  const { itemId, nextDeck } = drawOneLoot(state.lootDeck, tile.typeId, rng);
  const newItem = createHandItem(itemId, rng);
  const tileDef = OUTBREAK_TILES[tile.typeId];
  const nextTiles = [...state.tiles];
  nextTiles[tile.index] = {
    ...tile,
    lootRemaining: tile.lootRemaining - 1,
  };

  const summaryTh = `${player.name} ค้นหาเสบียงที่ [${tileDef.nameTh}] (เหลือของ ${tile.lootRemaining - 1} ชิ้น)`;
  return {
    ...state,
    tiles: nextTiles,
    lootDeck: nextDeck,
    players: {
      ...state.players,
      [playerId]: {
        ...player,
        ap: player.ap - 1,
        hand: [...player.hand, newItem],
      },
    },
    activityFeed: pushActivity(state.activityFeed, state.day, 'info', summaryTh),
    lastEventId: nextEventId(`loot_${playerId}`),
    lastEventSummaryTh: summaryTh,
  };
}

export function craftOutbreakRecipe(
  state: OutbreakGameState,
  playerId: string,
  recipeId: OutbreakRecipeId,
  rng: () => number = Math.random
): OutbreakGameState {
  if (state.subPhase !== 'action' || state.activePlayerId !== playerId) {
    return state;
  }
  const player = state.players[playerId];
  if (!player || player.isAlphaZombie || player.escaped) return state;

  const apCost = player.characterId === 'mechanic' ? 0 : 1;
  if (player.ap < apCost) return state;

  const recipe = OUTBREAK_CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return state;

  const handCopy: OutbreakHandItem[] = [...player.hand];
  const [ingA, ingB] = recipe.ingredients;
  const idxA = handCopy.findIndex((i) => i.itemId === ingA);
  if (idxA === -1) return state;
  handCopy.splice(idxA, 1);

  const idxB = handCopy.findIndex((i) => i.itemId === ingB);
  if (idxB === -1) return state;
  handCopy.splice(idxB, 1);

  handCopy.push(createHandItem(recipe.resultItemId, rng));

  const summaryTh = `${player.name} คราฟต์ [${OUTBREAK_ITEMS[recipe.resultItemId].emoji} ${recipe.nameTh}] สำเร็จ!`;
  return {
    ...state,
    players: {
      ...state.players,
      [playerId]: {
        ...player,
        ap: player.ap - apCost,
        hand: handCopy,
      },
    },
    activityFeed: pushActivity(state.activityFeed, state.day, 'success', summaryTh),
    lastEventId: nextEventId(`craft_${playerId}_${recipeId}`),
    lastEventSummaryTh: summaryTh,
  };
}

export function proposeOutbreakTrade(
  state: OutbreakGameState,
  fromPlayerId: string,
  toPlayerId: string,
  offerInstanceId: string,
  requestInstanceId: string
): OutbreakGameState {
  if (state.subPhase !== 'action' || state.activePlayerId !== fromPlayerId) {
    return state;
  }
  if (state.blackoutActive || state.pendingTrade) return state;

  const fromPlayer = state.players[fromPlayerId];
  const toPlayer = state.players[toPlayerId];
  if (
    !fromPlayer ||
    !toPlayer ||
    fromPlayerId === toPlayerId ||
    fromPlayer.ap < 1 ||
    fromPlayer.tileIndex !== toPlayer.tileIndex ||
    toPlayer.isAlphaZombie ||
    toPlayer.escaped
  ) {
    return state;
  }

  const offerItem = fromPlayer.hand.find((i) => i.instanceId === offerInstanceId);
  const reqItem = toPlayer.hand.find((i) => i.instanceId === requestInstanceId);
  if (!offerItem || !reqItem) return state;

  const summaryTh = `${fromPlayer.name} เสนอแลกเปลี่ยนไอเทมกับ ${toPlayer.name}`;
  return {
    ...state,
    pendingTrade: {
      id: `trade_${Date.now().toString(36)}`,
      fromPlayerId,
      toPlayerId,
      offerInstanceId,
      offerItemId: offerItem.itemId,
      requestInstanceId,
      requestItemId: reqItem.itemId,
      tileIndex: fromPlayer.tileIndex,
      createdAt: new Date().toISOString(),
    },
    activityFeed: pushActivity(state.activityFeed, state.day, 'info', summaryTh),
    lastEventId: nextEventId('trade_prop'),
    lastEventSummaryTh: summaryTh,
  };
}

export function respondOutbreakTrade(
  state: OutbreakGameState,
  responderId: string,
  decision: 'accept' | 'decline' | 'cancel'
): OutbreakGameState {
  const offer = state.pendingTrade;
  if (!offer) return state;

  if (decision === 'cancel' && responderId === offer.fromPlayerId) {
    return { ...state, pendingTrade: null };
  }
  if (responderId !== offer.toPlayerId) return state;

  if (decision === 'decline') {
    const decliner = state.players[responderId];
    const summaryTh = `${decliner?.name || 'ผู้เล่น'} ปฏิเสธข้อเสนอแลกเปลี่ยน`;
    return {
      ...state,
      pendingTrade: null,
      activityFeed: pushActivity(state.activityFeed, state.day, 'info', summaryTh),
      lastEventSummaryTh: summaryTh,
    };
  }

  const fromP = state.players[offer.fromPlayerId];
  const toP = state.players[offer.toPlayerId];
  if (!fromP || !toP || fromP.ap < 1 || fromP.tileIndex !== toP.tileIndex) {
    return { ...state, pendingTrade: null };
  }

  const offerItem = fromP.hand.find((i) => i.instanceId === offer.offerInstanceId);
  const reqItem = toP.hand.find((i) => i.instanceId === offer.requestInstanceId);
  if (!offerItem || !reqItem) {
    return { ...state, pendingTrade: null };
  }

  // Preserve `usedThisRound` flag strictly across trades (Anti-Exploit Rule)
  const nextFromHand = [
    ...fromP.hand.filter((i) => i.instanceId !== offerItem.instanceId),
    reqItem,
  ];
  const nextToHand = [
    ...toP.hand.filter((i) => i.instanceId !== reqItem.instanceId),
    offerItem,
  ];

  const summaryTh = `${fromP.name} และ ${toP.name} แลกเปลี่ยนไอเทมกันเรียบร้อย!`;
  let nextState: OutbreakGameState = {
    ...state,
    pendingTrade: null,
    players: {
      ...state.players,
      [fromP.id]: { ...fromP, ap: fromP.ap - 1, hand: nextFromHand },
      [toP.id]: { ...toP, hand: nextToHand },
    },
    activityFeed: pushActivity(state.activityFeed, state.day, 'success', summaryTh),
    lastEventId: nextEventId('trade_ok'),
    lastEventSummaryTh: summaryTh,
  };

  // Carrier secretly infects trading partner!
  nextState = markCarrierExposure(nextState, fromP.id, toP.id);
  return nextState;
}



export function endOutbreakActionTurn(
  state: OutbreakGameState,
  playerId: string,
  timedOut: boolean = false
): OutbreakGameState {
  if (state.subPhase !== 'action') return state;
  if (!timedOut && state.activePlayerId !== playerId) return state;

  const livingSet = new Set(getLivingHumans(state).map((p) => p.id));
  let nextIdx = state.activeTurnIndex + 1;
  while (nextIdx < state.turnOrderIds.length && !livingSet.has(state.turnOrderIds[nextIdx])) {
    nextIdx++;
  }

  let feed = state.activityFeed;
  if (timedOut && state.activePlayerId) {
    const skippedName = state.players[state.activePlayerId]?.name || 'ผู้เล่น';
    feed = pushActivity(feed, state.day, 'warn', `หมดเวลาเทิร์นของ ${skippedName} — ข้ามเทิร์นอัตโนมัติ`);
  }

  if (nextIdx < state.turnOrderIds.length) {
    const nextPlayerId = state.turnOrderIds[nextIdx];
    const nextName = state.players[nextPlayerId]?.name || '';
    return {
      ...state,
      pendingTrade: null,
      activeTurnIndex: nextIdx,
      activePlayerId: nextPlayerId,
      phaseDeadlineIso: buildPhaseDeadline(state.actionTimerSeconds),
      activityFeed: feed,
      lastEventId: nextEventId(`turn_${state.day}_${nextPlayerId}`),
      lastEventSummaryTh: `ตาปฏิบัติการของ ${nextName} (2 AP)`,
    };
  }

  // All living humans finished Action Phase -> signal transition to Phase 2 Horde Event
  return {
    ...state,
    pendingTrade: null,
    activePlayerId: null,
    subPhase: 'horde_event',
    phaseDeadlineIso: buildPhaseDeadline(8),
    activityFeed: feed,
    lastEventId: nextEventId(`to_horde_${state.day}`),
    lastEventType: 'horde_event',
    lastEventSummaryTh: `จบช่วงปฏิบัติการวันที่ ${state.day} — เตรียมเปิดการ์ดเหตุการณ์ฝูงซอมบี้!`,
  };
}
