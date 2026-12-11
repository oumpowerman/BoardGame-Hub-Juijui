import {
  buildShuffledInfectionDeck,
  OUTBREAK_ITEMS,
  OUTBREAK_TILES,
  OutbreakGameState,
} from '../../data/outbreakData';
import {
  buildPhaseDeadline,
  evaluateOutbreakVictory,
  getAdjacentTileIndices,
  getCraftableRecipesForPlayer,
  getEffectiveWeaponAttack,
  getLivingHumans,
  getPlayersOnTile,
  pushActivity,
} from './outbreakMapAndSetup';
import {
  craftOutbreakRecipe,
  endOutbreakActionTurn,
  lootOutbreakTile,
  moveOutbreakPlayer,
  respondOutbreakTrade,
  triggerOutbreakEscape,
  useOutbreakItemOrSkill,
} from './outbreakActionEngine';
import {
  advanceFromDefenseReveal,
  advanceFromHordeEvent,
  performAlphaZombieAction,
  resolveActiveScapegoatVote,
  resolveBlindDefensePhase,
  submitBlindDefenseChoice,
  submitScapegoatVote,
  triggerHordeEventCard,
} from './outbreakHordeDefenseEngine';

export function drawSecretInfectionCard(
  state: OutbreakGameState,
  playerId: string,
  rng: () => number = Math.random
): OutbreakGameState {
  if (state.subPhase !== 'infection_check') return state;
  const player = state.players[playerId];
  if (!player || !player.needsInfectionDraw) return state;

  const deck =
    state.infectionDeck.length > 0
      ? [...state.infectionDeck]
      : buildShuffledInfectionDeck(state.turnOrderIds.length, rng);
  const drawn = deck.pop() || 'safe';

  let nextStatus = player.infectionStatus;
  let nextCountdown = player.infectionCountdown;

  if (player.infectionStatus !== 'immune' && player.infectionStatus !== 'carrier') {
    if (drawn === 'carrier') {
      nextStatus = 'carrier';
      nextCountdown = null;
    } else if (drawn === 'infected') {
      nextStatus = 'infected';
      nextCountdown = nextCountdown === null ? 2 : nextCountdown;
    } else if (nextStatus === 'none') {
      nextStatus = 'safe';
    }
  }

  const nextPlayers = {
    ...state.players,
    [playerId]: {
      ...player,
      needsInfectionDraw: false,
      lastDrawnInfectionCard: drawn,
      infectionStatus: nextStatus,
      infectionCountdown: nextCountdown,
    },
  };

  // Public feed NEVER reveals actual infection result!
  const publicNote = `${player.name} ตรวจบาดแผลลับเรียบร้อยแล้ว`;
  const updated: OutbreakGameState = {
    ...state,
    infectionDeck: deck,
    players: nextPlayers,
    activityFeed: pushActivity(state.activityFeed, state.day, 'info', publicNote),
    lastEventSummaryTh: publicNote,
  };

  const remainingDraws = Object.values(nextPlayers).filter(
    (p) => !p.isAlphaZombie && !p.escaped && p.needsInfectionDraw
  );
  if (remainingDraws.length === 0) {
    const livingIds = getLivingHumans(updated).map((p) => p.id);
    const eodMsg = `จบวันที่ ${state.day} — ผู้รอดชีวิตทุกคนต้องบริโภคเสบียง 1 ชิ้น`;
    return {
      ...updated,
      subPhase: 'end_of_day',
      foodPendingIds: livingIds,
      phaseDeadlineIso: buildPhaseDeadline(20),
      activityFeed: pushActivity(updated.activityFeed, state.day, 'info', eodMsg),
      lastEventId: `eod_${state.day}_${Date.now().toString(36)}`,
      lastEventType: 'end_of_day',
      lastEventSummaryTh: eodMsg,
    };
  }

  return updated;
}

export function resolveAllPendingInfectionDraws(
  state: OutbreakGameState,
  rng: () => number = Math.random
): OutbreakGameState {
  let current = state;
  for (const pid of current.turnOrderIds) {
    if (current.players[pid]?.needsInfectionDraw) {
      current = drawSecretInfectionCard(current, pid, rng);
    }
  }
  return current;
}

export function submitDailyFoodChoice(
  state: OutbreakGameState,
  playerId: string,
  itemInstanceId: string | null
): OutbreakGameState {
  if (state.subPhase !== 'end_of_day') return state;
  if (!state.foodPendingIds.includes(playerId)) return state;
  const player = state.players[playerId];
  if (!player || player.isAlphaZombie || player.escaped) {
    return {
      ...state,
      foodPendingIds: state.foodPendingIds.filter((id) => id !== playerId),
    };
  }

  let chosenFood = itemInstanceId
    ? player.hand.find(
        (h) => h.instanceId === itemInstanceId && OUTBREAK_ITEMS[h.itemId].isFood
      )
    : player.hand.find((h) => OUTBREAK_ITEMS[h.itemId].isFood);

  let nextPlayer = { ...player, foodConsumedOnDay: state.day };
  let feed = state.activityFeed;

  if (chosenFood) {
    nextPlayer.hand = player.hand.filter((h) => h.instanceId !== chosenFood!.instanceId);
    feed = pushActivity(
      feed,
      state.day,
      'info',
      `${player.name} บริโภค [${OUTBREAK_ITEMS[chosenFood.itemId].nameTh}] ประทังชีวิต`
    );
  } else {
    nextPlayer.hp = Math.max(0, player.hp - 1);
    feed = pushActivity(
      feed,
      state.day,
      'warn',
      `${player.name} ไม่มีอาหาร/น้ำดื่ม! อดอาหารเสีย 1 HP`
    );
  }

  const remainingFoodIds = state.foodPendingIds.filter((id) => id !== playerId);
  const updated: OutbreakGameState = {
    ...state,
    players: { ...state.players, [playerId]: nextPlayer },
    foodPendingIds: remainingFoodIds,
    activityFeed: feed,
  };

  return remainingFoodIds.length === 0 ? finalizeEndOfDay(updated) : updated;
}

export function finalizeEndOfDay(state: OutbreakGameState): OutbreakGameState {
  // Auto-consume food for anyone still pending on timeout
  let current = state;
  if (current.foodPendingIds.length > 0) {
    for (const pid of [...current.foodPendingIds]) {
      const p = current.players[pid];
      const autoFood = p?.hand.find((h) => OUTBREAK_ITEMS[h.itemId].isFood);
      current = submitDailyFoodChoice(current, pid, autoFood?.instanceId ?? null);
      if (current.subPhase !== 'end_of_day') return current;
    }
  }

  const nextPlayers = { ...current.players };
  let feed = current.activityFeed;

  // 1. Carrier secret end-of-day tile-sharing infection
  const carriers = Object.values(nextPlayers).filter(
    (p) => !p.isAlphaZombie && !p.escaped && p.hp > 0 && p.infectionStatus === 'carrier'
  );
  carriers.forEach((carrier) => {
    const roommates = Object.values(nextPlayers).filter(
      (other) =>
        other.id !== carrier.id &&
        !other.isAlphaZombie &&
        !other.escaped &&
        other.hp > 0 &&
        other.tileIndex === carrier.tileIndex &&
        other.infectionStatus !== 'immune'
    );
    roommates.forEach((target) => {
      const cState = nextPlayers[carrier.id];
      if (!cState.carrierInfectedIds.includes(target.id)) {
        nextPlayers[carrier.id] = {
          ...cState,
          carrierInfectedIds: [...cState.carrierInfectedIds, target.id],
        };
      }
      if (target.infectionStatus !== 'infected' && target.infectionStatus !== 'carrier') {
        nextPlayers[target.id] = {
          ...target,
          infectionStatus: 'infected',
          infectionCountdown: 2,
        };
      }
    });
  });

  // 2. Reset weapon `usedThisRound = false`, decrement infection timers, turn 0 HP / 0 countdown into Alpha Zombie
  Object.keys(nextPlayers).forEach((pid) => {
    const p = nextPlayers[pid];
    if (p.escaped) return;
    if (p.isAlphaZombie) {
      nextPlayers[pid] = { ...p, zombieAp: 2 };
      return;
    }

    let nextCountdown = p.infectionCountdown;
    if (p.infectionStatus === 'infected' && nextCountdown !== null) {
      nextCountdown = Math.max(0, nextCountdown - 1);
    }

    const turnedZombie = p.hp <= 0 || (p.infectionStatus === 'infected' && nextCountdown === 0);
    if (turnedZombie) {
      nextPlayers[pid] = {
        ...p,
        hp: 0,
        isAlphaZombie: true,
        zombieAp: 2,
        bittenThisRound: false,
        needsInfectionDraw: false,
        infectionCountdown: 0,
      };
      feed = pushActivity(
        feed,
        current.day,
        'zombie',
        `☣️ ${p.name} กลายร่างเป็น Alpha Zombie! ปลดล็อกโหมดบัญชาการฝูงซอมบี้!`
      );
    } else {
      nextPlayers[pid] = {
        ...p,
        ap: 2,
        bittenThisRound: false,
        needsInfectionDraw: false,
        infectionCountdown: nextCountdown,
        hand: p.hand.map((item) => ({ ...item, usedThisRound: false })),
      };
    }
  });

  const postEodState: OutbreakGameState = {
    ...current,
    players: nextPlayers,
    activityFeed: feed,
  };

  // 3. Check Victory Conditions (after final day or wipeout / carrier win)
  const isFinalDay = current.day >= current.maxDays;
  const victory = evaluateOutbreakVictory(postEodState, isFinalDay);
  if (victory) {
    return {
      ...postEodState,
      subPhase: 'game_over',
      phaseDeadlineIso: null,
      victory,
      activityFeed: pushActivity(feed, current.day, 'success', victory.headlineTh),
      lastEventId: `win_${Date.now().toString(36)}`,
      lastEventType: 'game_over',
      lastEventSummaryTh: victory.headlineTh,
    };
  }

  // 4. Advance to Next Day & Check Co-op -> Panic & Betrayal transition!
  const nextDay = current.day + 1;
  const enteredPanicNow = current.stage === 'coop' && nextDay >= current.panicStartDay;
  const nextStage = nextDay >= current.panicStartDay ? 'panic' : 'coop';

  const living = getLivingHumans(postEodState);
  const firstTurnIndex = postEodState.turnOrderIds.findIndex((id) =>
    living.some((l) => l.id === id)
  );
  const firstPlayerId =
    firstTurnIndex !== -1 ? postEodState.turnOrderIds[firstTurnIndex] : null;
  const firstPlayerName = firstPlayerId ? nextPlayers[firstPlayerId]?.name : '';

  const dayHeadline = enteredPanicNow
    ? `🚨 วันที่ ${nextDay}: เข้าสู่โหมดตื่นตระหนกและหักหลัง (PANIC & BETRAYAL)! ปลดล็อก PvP, เส้นทางหนี และโหวตแพะรับบาป! ตาของ ${firstPlayerName}`
    : `🌅 เข้าสู่วันที่ ${nextDay}/${current.maxDays} — ตาปฏิบัติการของ ${firstPlayerName}`;

  return {
    ...postEodState,
    day: nextDay,
    stage: nextStage,
    panicAlertTriggered: enteredPanicNow ? true : postEodState.panicAlertTriggered,
    subPhase: 'action',
    activeTurnIndex: Math.max(0, firstTurnIndex),
    activePlayerId: firstPlayerId,
    activeEventId: null,
    activeEventSummaryTh: '',
    defenseTiles: [],
    scapegoatQueue: [],
    foodPendingIds: [],
    phaseDeadlineIso: buildPhaseDeadline(current.actionTimerSeconds),
    activityFeed: pushActivity(
      feed,
      nextDay,
      enteredPanicNow ? 'danger' : 'info',
      dayHeadline
    ),
    lastEventId: enteredPanicNow
      ? `panic_day_${nextDay}_${Date.now().toString(36)}`
      : `day_${nextDay}_${Date.now().toString(36)}`,
    lastEventType: enteredPanicNow ? 'panic_trigger' : 'match_start',
    lastEventSummaryTh: dayHeadline,
  };
}

/**
 * Single-step deterministic Bot AI driver across every Outbreak District phase.
 */
export function executeNextOutbreakBotStep(
  state: OutbreakGameState,
  botId: string,
  rng: () => number = Math.random
): OutbreakGameState {
  if (state.subPhase === 'game_over' || state.subPhase === 'lobby') return state;

  // Pending Trade offered to Bot
  if (state.pendingTrade && state.pendingTrade.toPlayerId === botId) {
    return respondOutbreakTrade(state, botId, rng() < 0.65 ? 'accept' : 'decline');
  }

  // Phase 1: Action Turn
  if (state.subPhase === 'action' && state.activePlayerId === botId) {
    const bot = state.players[botId];
    if (!bot || bot.isAlphaZombie || bot.escaped) {
      return endOutbreakActionTurn(state, botId, false);
    }

    // Cure infection immediately if holding antivirus / serum
    if (bot.infectionStatus === 'infected') {
      const cure = bot.hand.find(
        (h) => h.itemId === 'antivirus' || h.itemId === 'immunity_serum'
      );
      if (cure) {
        return useOutbreakItemOrSkill(state, botId, {
          kind: 'item',
          itemInstanceId: cure.instanceId,
        });
      }
    }

    // Heal if HP <= 1
    if (bot.hp <= 1) {
      const heal = bot.hand.find(
        (h) =>
          h.itemId === 'first_aid_kit' ||
          h.itemId === 'bandage' ||
          h.itemId === 'emergency_ration'
      );
      if (heal) {
        return useOutbreakItemOrSkill(state, botId, {
          kind: 'item',
          itemInstanceId: heal.instanceId,
        });
      }
    }

    // Attempt Escape if in Panic Phase and standing on escape tile with requirements
    const tile = state.tiles[bot.tileIndex];
    if (state.stage === 'panic' && state.escapeSeatsRemaining > 0) {
      if (tile.typeId === 'rescue_parking') {
        if (bot.hand.some((h) => h.itemId === 'tuned_sports_car')) {
          return triggerOutbreakEscape(state, botId, 'sports_car');
        }
        if (
          bot.hand.some((h) => h.itemId === 'car_keys') &&
          bot.hand.some((h) => h.itemId === 'fuel_can')
        ) {
          return triggerOutbreakEscape(state, botId, 'car');
        }
      }
      if (
        tile.typeId === 'mall_rooftop' &&
        state.helicopterArrivesDay !== null &&
        state.day >= state.helicopterArrivesDay
      ) {
        return triggerOutbreakEscape(state, botId, 'helicopter');
      }
    }

    // Smart Craft if any recipe ready
    const craftable = getCraftableRecipesForPlayer(bot);
    if (craftable.length > 0 && (bot.ap >= 1 || bot.characterId === 'mechanic')) {
      return craftOutbreakRecipe(state, botId, craftable[0].id, rng);
    }

    // Loot current tile if available & bot has AP
    if (bot.ap >= 1 && tile.lootRemaining > 0 && bot.hand.length < 6) {
      return lootOutbreakTile(state, botId, rng);
    }

    // Move to unrevealed or loot-bearing adjacent tile (prefer escaping crossroads on Day 2+)
    if (bot.ap >= 1 && bot.handcuffedUntilDay < state.day) {
      const adj = getAdjacentTileIndices(bot.tileIndex, state.gridRows, state.gridCols);
      const unrevealed = adj.filter((i) => !state.tiles[i].revealed);
      const withLoot = adj.filter((i) => state.tiles[i].lootRemaining > 0);
      const candidates =
        unrevealed.length > 0 ? unrevealed : withLoot.length > 0 ? withLoot : adj;
      if (candidates.length > 0) {
        const dest = candidates[Math.floor(rng() * candidates.length)];
        const moved = moveOutbreakPlayer(state, botId, dest, rng);
        if (moved !== state) return moved;
      }
    }

    return endOutbreakActionTurn(state, botId, false);
  }

  // Phase 2B: Alpha Zombie Turn
  if (state.subPhase === 'alpha_turn' && state.activeAlphaId === botId) {
    const occupiedTiles = state.tiles.filter(
      (t) => getPlayersOnTile(state, t.index).length > 0
    );
    if (occupiedTiles.length > 0) {
      const pick = occupiedTiles[Math.floor(rng() * occupiedTiles.length)];
      return performAlphaZombieAction(state, botId, {
        kind: 'spawn_zombie',
        targetTileIndex: pick.index,
      });
    }
    return performAlphaZombieAction(state, botId, { kind: 'end_alpha_turn' });
  }

  // Phase 2C: Blind Defense
  if (state.subPhase === 'blind_defense') {
    const dt = state.defenseTiles.find(
      (d) => d.playerIds.includes(botId) && !d.submissions[botId]
    );
    if (dt) {
      const bot = state.players[botId];
      const weapons = (bot?.hand || []).filter(
        (h) => !h.usedThisRound && getEffectiveWeaponAttack(bot, h.itemId) > 0
      );
      // In Panic phase, bots occasionally bluff/hide weapons (~25%) if others are on tile
      const shouldBluff =
        state.stage === 'panic' && dt.playerIds.length > 1 && rng() < 0.25;
      if (weapons.length > 0 && !shouldBluff) {
        return submitBlindDefenseChoice(state, botId, [weapons[0].instanceId], false, rng);
      }
      return submitBlindDefenseChoice(state, botId, [], true, rng);
    }
  }

  // Phase 2E: Scapegoat Vote
  if (state.subPhase === 'scapegoat_vote') {
    const activeVote = state.scapegoatQueue[state.activeScapegoatIndex];
    if (
      activeVote &&
      activeVote.voterIds.includes(botId) &&
      !activeVote.votes[botId]
    ) {
      const others = activeVote.voterIds.filter((id) => id !== botId);
      const target = others[Math.floor(rng() * others.length)] || botId;
      return submitScapegoatVote(state, botId, target);
    }
  }

  // Phase 3: Secret Infection Draw
  if (state.subPhase === 'infection_check') {
    if (state.players[botId]?.needsInfectionDraw) {
      return drawSecretInfectionCard(state, botId, rng);
    }
  }

  // Phase 4: Daily Food Drain
  if (state.subPhase === 'end_of_day' && state.foodPendingIds.includes(botId)) {
    const bot = state.players[botId];
    const food = bot?.hand.find((h) => OUTBREAK_ITEMS[h.itemId].isFood);
    return submitDailyFoodChoice(state, botId, food?.instanceId ?? null);
  }

  return state;
}

/**
 * Host/Coordinator timeout resolver for whichever phase deadline expired.
 */
export function resolveOutbreakPhaseTimeout(
  state: OutbreakGameState,
  rng: () => number = Math.random
): OutbreakGameState {
  switch (state.subPhase) {
    case 'action':
      return endOutbreakActionTurn(state, state.activePlayerId || '', true);
    case 'horde_event':
      return state.activeEventId
        ? advanceFromHordeEvent(state)
        : triggerHordeEventCard(state, rng);
    case 'alpha_turn':
      return performAlphaZombieAction(
        state,
        state.activeAlphaId || '',
        { kind: 'end_alpha_turn' },
        true
      );
    case 'blind_defense':
      return resolveBlindDefensePhase(state, true, rng);
    case 'defense_reveal':
      return advanceFromDefenseReveal(state);
    case 'scapegoat_vote':
      return resolveActiveScapegoatVote(state, true);
    case 'infection_check':
      return resolveAllPendingInfectionDraws(state, rng);
    case 'end_of_day':
      return finalizeEndOfDay(state);
    default:
      return state;
  }
}
