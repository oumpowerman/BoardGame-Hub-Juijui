import {
  buildShuffledEventDeck,
  OUTBREAK_EVENTS,
  OUTBREAK_ITEMS,
  OUTBREAK_TILES,
  OutbreakDefenseTileState,
  OutbreakGameState,
  OutbreakScapegoatVoteState,
} from '../../data/outbreakData';
import {
  buildPhaseDeadline,
  evaluateOutbreakVictory,
  getAdjacentTileIndices,
  getAlphaZombies,
  getEffectiveWeaponAttack,
  getLivingHumans,
  getPlayersOnTile,
  getTileTotalThreat,
  pushActivity,
  spawnZombiesOnTile,
} from './outbreakMapAndSetup';

export type AlphaZombieActionPayload =
  | { kind: 'move_zombie'; fromTileIndex: number; toTileIndex: number }
  | { kind: 'spawn_zombie'; targetTileIndex: number }
  | { kind: 'block_door'; targetTileIndex: number }
  | { kind: 'end_alpha_turn' };

export function triggerHordeEventCard(
  state: OutbreakGameState,
  rng: () => number = Math.random
): OutbreakGameState {
  if (state.subPhase !== 'horde_event' || state.activeEventId) {
    return state;
  }

  const deck =
    state.eventDeck.length > 0 ? [...state.eventDeck] : buildShuffledEventDeck(rng);
  const eventId = deck.pop() || 'event_city_horde';
  const eventDef = OUTBREAK_EVENTS[eventId];

  const nextTiles = state.tiles.map((t) => ({ ...t }));
  let helicopterArrivesDay = state.helicopterArrivesDay;
  let blackoutActive = false;
  let extraNotes: string[] = [];

  // 1. Starting Day 2, Crossroads Start Tile is overrun (+2 zombies every day)
  if (state.day >= 2) {
    const startTileIdx = nextTiles.findIndex((t) => t.typeId === 'crossroads_start');
    if (startTileIdx !== -1) {
      const res = spawnZombiesOnTile(nextTiles[startTileIdx], 2);
      nextTiles[startTileIdx] = res.tile;
      extraNotes.push('สี่แยกกลางเมืองถูกฝูงซอมบี้ทะลัก +2 ตัว');
    }
  }

  // 2. Apply pending loud spawns from gunshots
  if (state.pendingLoudSpawns > 0) {
    const humans = getLivingHumans(state);
    if (humans.length > 0) {
      const targetTile = humans[0].tileIndex;
      const res = spawnZombiesOnTile(nextTiles[targetTile], state.pendingLoudSpawns);
      nextTiles[targetTile] = res.tile;
      extraNotes.push(`เสียงปืนดึงซอมบี้เพิ่ม +${state.pendingLoudSpawns} ตัว`);
    }
  }

  const humans = getLivingHumans(state);
  const countByTile = new Map<number, string[]>();
  humans.forEach((p) => {
    const arr = countByTile.get(p.tileIndex) || [];
    arr.push(p.id);
    countByTile.set(p.tileIndex, arr);
  });

  // 3. Apply Event Card effect
  if (eventId === 'event_noise_swarm') {
    let crowdedTile = -1;
    let maxCount = 0;
    countByTile.forEach((pids, tileIdx) => {
      if (pids.length > maxCount) {
        maxCount = pids.length;
        crowdedTile = tileIdx;
      }
    });
    if (crowdedTile !== -1) {
      const res = spawnZombiesOnTile(nextTiles[crowdedTile], 3);
      nextTiles[crowdedTile] = res.tile;
      extraNotes.push(
        `บุก [${OUTBREAK_TILES[nextTiles[crowdedTile].typeId].nameTh}] +3 ซอมบี้`
      );
    }
  } else if (eventId === 'event_solo_ambush') {
    countByTile.forEach((pids, tileIdx) => {
      if (pids.length === 1) {
        const tDef = OUTBREAK_TILES[nextTiles[tileIdx].typeId];
        if (!tDef.stealthIfAlone) {
          const res = spawnZombiesOnTile(nextTiles[tileIdx], 2);
          nextTiles[tileIdx] = res.tile;
        }
      }
    });
  } else if (eventId === 'event_city_horde') {
    countByTile.forEach((_pids, tileIdx) => {
      const res = spawnZombiesOnTile(nextTiles[tileIdx], 1);
      nextTiles[tileIdx] = res.tile;
    });
  } else if (eventId === 'event_mutant_tank') {
    const revealedTiles = nextTiles.filter((t) => t.revealed);
    const targetTile = revealedTiles[revealedTiles.length - 1] || nextTiles[0];
    nextTiles[targetTile.index] = {
      ...nextTiles[targetTile.index],
      tankHp: nextTiles[targetTile.index].tankHp + 3,
    };
    extraNotes.push(
      `ซอมบี้ Tank (3 HP) โผล่ที่ [${OUTBREAK_TILES[targetTile.typeId].nameTh}]!`
    );
  } else if (eventId === 'event_city_blackout') {
    blackoutActive = true;
  } else if (eventId === 'event_mysterious_scream') {
    const richest = [...humans].sort((a, b) => b.hand.length - a.hand.length)[0];
    if (richest) {
      const res = spawnZombiesOnTile(nextTiles[richest.tileIndex], 2);
      nextTiles[richest.tileIndex] = res.tile;
      extraNotes.push(`ฝูงพุ่งเข้าหา ${richest.name} ที่ถือของเยอะสุด (+2 ซอมบี้)`);
    }
  } else if (eventId === 'event_collapsed_door') {
    const candidates = nextTiles.filter((t) => t.revealed && !t.rubbleBlocked);
    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(rng() * candidates.length)];
      nextTiles[chosen.index] = { ...nextTiles[chosen.index], rubbleBlocked: true };
      extraNotes.push(
        `ประตูถล่มขวางที่ [${OUTBREAK_TILES[chosen.typeId].nameTh}]`
      );
    }
  } else if (eventId === 'event_rescue_rumor') {
    helicopterArrivesDay = Math.min(state.maxDays, state.day + 1);
    extraNotes.push(`เฮลิคอปเตอร์จะลงจอดที่ดาดฟ้าห้างในวันที่ ${helicopterArrivesDay}!`);
  }

  // Arcade Shop safe-for-1-round (max 2 players) negates zombies this round once
  nextTiles.forEach((tile, idx) => {
    const def = OUTBREAK_TILES[tile.typeId];
    if (def.safeOneRoundMaxTwo && tile.safeUsedOnDay === 0) {
      const occupants = countByTile.get(idx) || [];
      if (occupants.length > 0 && occupants.length <= 2 && getTileTotalThreat(tile) > 0) {
        nextTiles[idx] = {
          ...tile,
          zombies: 0,
          tankHp: 0,
          safeUsedOnDay: state.day,
        };
        extraNotes.push('ประตูเหล็กร้านเกมกันซอมบี้ให้ผู้หลบภัยได้ 1 รอบ!');
      }
    }
  });

  const detailText = [eventDef.descriptionTh, ...extraNotes].join(' · ');
  const summaryTh = `การ์ดเหตุการณ์: ${eventDef.emoji} ${eventDef.nameTh}! ${detailText}`;

  return {
    ...state,
    tiles: nextTiles,
    eventDeck: deck,
    activeEventId: eventId,
    activeEventSummaryTh: detailText,
    helicopterArrivesDay,
    blackoutActive,
    pendingLoudSpawns: 0,
    phaseDeadlineIso: buildPhaseDeadline(7),
    activityFeed: pushActivity(state.activityFeed, state.day, 'danger', summaryTh),
    lastEventId: `horde_${state.day}_${eventId}_${Date.now().toString(36)}`,
    lastEventType: 'horde_event',
    lastEventSummaryTh: summaryTh,
  };
}

export function advanceFromHordeEvent(state: OutbreakGameState): OutbreakGameState {
  if (state.subPhase !== 'horde_event') return state;
  const alphas = getAlphaZombies(state);
  if (alphas.length > 0) {
    const nextPlayers = { ...state.players };
    alphas.forEach((a) => {
      nextPlayers[a.id] = { ...a, zombieAp: 2 };
    });
    const firstAlpha = alphas[0];
    const summaryTh = `เทิร์น Alpha Zombie! ${firstAlpha.name} มี 2 Zombie AP (15 วินาที)`;
    return {
      ...state,
      players: nextPlayers,
      subPhase: 'alpha_turn',
      alphaTurnIndex: 0,
      activeAlphaId: firstAlpha.id,
      phaseDeadlineIso: buildPhaseDeadline(15),
      activityFeed: pushActivity(state.activityFeed, state.day, 'zombie', summaryTh),
      lastEventId: `alpha_${state.day}_${firstAlpha.id}_${Date.now().toString(36)}`,
      lastEventType: 'alpha_turn',
      lastEventSummaryTh: summaryTh,
    };
  }
  return startBlindDefensePhase(state);
}

export function performAlphaZombieAction(
  state: OutbreakGameState,
  alphaId: string,
  action: AlphaZombieActionPayload,
  timedOut: boolean = false
): OutbreakGameState {
  if (state.subPhase !== 'alpha_turn') return state;
  if (!timedOut && state.activeAlphaId !== alphaId) return state;

  const alpha = state.players[alphaId];
  const advanceAlpha = (current: OutbreakGameState): OutbreakGameState => {
    const alphas = getAlphaZombies(current);
    const nextIdx = current.alphaTurnIndex + 1;
    if (nextIdx < alphas.length) {
      const nextAlpha = alphas[nextIdx];
      return {
        ...current,
        alphaTurnIndex: nextIdx,
        activeAlphaId: nextAlpha.id,
        phaseDeadlineIso: buildPhaseDeadline(15),
        lastEventSummaryTh: `เทิร์น Alpha Zombie ของ ${nextAlpha.name} (2 Zombie AP)`,
      };
    }
    return startBlindDefensePhase({ ...current, activeAlphaId: null });
  };

  if (timedOut || !alpha || action.kind === 'end_alpha_turn') {
    return advanceAlpha(state);
  }
  if (alpha.zombieAp < 1) return advanceAlpha(state);

  const nextTiles = [...state.tiles];
  let summaryTh = '';

  if (action.kind === 'move_zombie') {
    const adj = getAdjacentTileIndices(action.fromTileIndex, state.gridRows, state.gridCols);
    if (
      !adj.includes(action.toTileIndex) ||
      !nextTiles[action.fromTileIndex] ||
      nextTiles[action.fromTileIndex].zombies <= 0
    ) {
      return state;
    }
    nextTiles[action.fromTileIndex] = {
      ...nextTiles[action.fromTileIndex],
      zombies: nextTiles[action.fromTileIndex].zombies - 1,
    };
    const res = spawnZombiesOnTile(nextTiles[action.toTileIndex], 1);
    nextTiles[action.toTileIndex] = res.tile;
    summaryTh = `Alpha Zombie (${alpha.name}) สั่งเคลื่อนซอมบี้เข้าสู่ [${OUTBREAK_TILES[res.tile.typeId].nameTh}]!`;
  } else if (action.kind === 'spawn_zombie') {
    const occupants = getPlayersOnTile(state, action.targetTileIndex);
    if (occupants.length === 0 || !nextTiles[action.targetTileIndex]) return state;
    const res = spawnZombiesOnTile(nextTiles[action.targetTileIndex], 1);
    nextTiles[action.targetTileIndex] = res.tile;
    summaryTh = `Alpha Zombie (${alpha.name}) เรียกซอมบี้โผล่เพิ่มใน [${OUTBREAK_TILES[res.tile.typeId].nameTh}]!`;
  } else if (action.kind === 'block_door') {
    const tile = nextTiles[action.targetTileIndex];
    if (!tile || !tile.revealed) return state;
    nextTiles[action.targetTileIndex] = { ...tile, lockedUntilDay: state.day + 1 };
    summaryTh = `Alpha Zombie (${alpha.name}) ขวางประตูที่ [${OUTBREAK_TILES[tile.typeId].nameTh}]!`;
  }

  const remainingAp = alpha.zombieAp - 1;
  const updated: OutbreakGameState = {
    ...state,
    tiles: nextTiles,
    players: {
      ...state.players,
      [alphaId]: { ...alpha, zombieAp: remainingAp },
    },
    activityFeed: pushActivity(state.activityFeed, state.day, 'zombie', summaryTh),
    lastEventSummaryTh: summaryTh,
  };

  return remainingAp <= 0 ? advanceAlpha(updated) : updated;
}

export function startBlindDefensePhase(state: OutbreakGameState): OutbreakGameState {
  const contested: OutbreakDefenseTileState[] = [];
  state.tiles.forEach((tile) => {
    const threat = getTileTotalThreat(tile);
    if (threat <= 0) return;
    const occupants = getPlayersOnTile(state, tile.index);
    if (occupants.length === 0) return;
    contested.push({
      tileIndex: tile.index,
      playerIds: occupants.map((p) => p.id),
      initialZombies: tile.zombies,
      initialTankHp: tile.tankHp,
      submissions: {},
      resolved: false,
      totalAttack: 0,
      totalThreat: threat,
      succeeded: false,
      loudTriggered: false,
      gasExploded: false,
      summaryTh: '',
    });
  });

  if (contested.length === 0) {
    return transitionToInfectionOrEndOfDay(state);
  }

  const summaryTh = `ช่วงป้องกันฝูงซอมบี้แบบปิด (Blind Defense)! มี ${contested.length} พื้นที่กำลังถูกโจมตี เลือกอาวุธบนมือถือได้เลย`;
  return {
    ...state,
    subPhase: 'blind_defense',
    defenseTiles: contested,
    scapegoatQueue: [],
    activeScapegoatIndex: 0,
    phaseDeadlineIso: buildPhaseDeadline(state.voteTimerSeconds),
    activityFeed: pushActivity(state.activityFeed, state.day, 'danger', summaryTh),
    lastEventId: `bdef_${state.day}_${Date.now().toString(36)}`,
    lastEventType: 'blind_defense',
    lastEventSummaryTh: summaryTh,
  };
}

export function submitBlindDefenseChoice(
  state: OutbreakGameState,
  playerId: string,
  weaponInstanceIds: string[],
  pass: boolean,
  rng: () => number = Math.random
): OutbreakGameState {
  if (state.subPhase !== 'blind_defense') return state;
  const player = state.players[playerId];
  if (!player || player.isAlphaZombie || player.escaped) return state;

  const tileDefenseIdx = state.defenseTiles.findIndex((dt) =>
    dt.playerIds.includes(playerId)
  );
  if (tileDefenseIdx === -1) return state;

  const validWeapons = pass
    ? []
    : weaponInstanceIds
        .map((id) => player.hand.find((h) => h.instanceId === id))
        .filter((h): h is NonNullable<typeof h> => {
          if (!h || h.usedThisRound) return false;
          return OUTBREAK_ITEMS[h.itemId].attackPower > 0;
        });

  let attackPower = 0;
  let usedLoudWeapon = false;
  let usedFireOrGun = false;
  let usedMolotov = false;

  for (const w of validWeapons) {
    const def = OUTBREAK_ITEMS[w.itemId];
    attackPower += getEffectiveWeaponAttack(player, w.itemId);
    if (def.loud && player.characterId !== 'veteran') {
      usedLoudWeapon = true;
    }
    if (def.isFireOrGun) {
      usedFireOrGun = true;
    }
    if (w.itemId === 'diy_molotov') {
      usedMolotov = true;
    }
  }

  const nextDefenseTiles = state.defenseTiles.map((dt, idx) =>
    idx === tileDefenseIdx
      ? {
          ...dt,
          submissions: {
            ...dt.submissions,
            [playerId]: {
              playerId,
              passed: pass || validWeapons.length === 0,
              weaponInstanceIds: validWeapons.map((w) => w.instanceId),
              attackPower,
              usedLoudWeapon,
              usedFireOrGun,
              usedMolotov,
              submittedAt: new Date().toISOString(),
            },
          },
        }
      : dt
  );

  const updated: OutbreakGameState = {
    ...state,
    defenseTiles: nextDefenseTiles,
  };

  const allSubmitted = nextDefenseTiles.every((dt) =>
    dt.playerIds.every((pid) => Boolean(dt.submissions[pid]))
  );

  return allSubmitted ? resolveBlindDefensePhase(updated, false, rng) : updated;
}

export function resolveBlindDefensePhase(
  state: OutbreakGameState,
  forcedTimeout: boolean = false,
  rng: () => number = Math.random
): OutbreakGameState {
  if (state.subPhase !== 'blind_defense') return state;

  const nextTiles = state.tiles.map((t) => ({ ...t }));
  const nextPlayers = { ...state.players };
  const scapegoatQueue: OutbreakScapegoatVoteState[] = [];
  let loudSpawns = state.pendingLoudSpawns;
  let anyGunshot = false;
  let anyExplosion = false;
  let feed = state.activityFeed;

  const resolvedDefenses: OutbreakDefenseTileState[] = state.defenseTiles.map((dt) => {
    const tile = nextTiles[dt.tileIndex];
    const tileDef = OUTBREAK_TILES[tile.typeId];
    let totalAttack = 0;
    let loudTriggered = false;
    let fireOrGunUsed = false;
    let diyMolotovUsed = false;

    dt.playerIds.forEach((pid) => {
      const sub = dt.submissions[pid];
      if (!sub || sub.passed) return;
      totalAttack += sub.attackPower;
      if (sub.usedLoudWeapon) loudTriggered = true;
      if (sub.usedFireOrGun) fireOrGunUsed = true;
      if (sub.usedMolotov) diyMolotovUsed = true;

      // Consume single-use weapons & mark reusable weapons `usedThisRound = true`
      const p = nextPlayers[pid];
      if (p) {
        const usedSet = new Set(sub.weaponInstanceIds);
        nextPlayers[pid] = {
          ...p,
          hand: p.hand
            .filter((h) => !(usedSet.has(h.instanceId) && OUTBREAK_ITEMS[h.itemId].singleUse))
            .map((h) => (usedSet.has(h.instanceId) ? { ...h, usedThisRound: true } : h)),
        };
      }
    });

    if (loudTriggered) {
      loudSpawns += 1;
      anyGunshot = true;
    }

    // Gas Station Explosion if fire/gun used!
    let gasExploded = false;
    if (tileDef.explodesOnFire && fireOrGunUsed && !tile.exploded) {
      gasExploded = true;
      anyExplosion = true;
      nextTiles[dt.tileIndex] = {
        ...tile,
        zombies: 0,
        tankHp: 0,
        exploded: true,
      };
      dt.playerIds.forEach((pid) => {
        const p = nextPlayers[pid];
        if (!p) return;
        nextPlayers[pid] = {
          ...p,
          hp: Math.max(0, p.hp - 1),
        };
      });
      const explText = `💥 ปั๊มน้ำมันระเบิดสนั่นจากการยิงปืน/ไฟ! ซอมบี้ตายเรียบ แต่ทุกคนในช่องเสีย 1 HP!`;
      feed = pushActivity(feed, state.day, 'danger', explText);
      return {
        ...dt,
        resolved: true,
        totalAttack,
        succeeded: true,
        loudTriggered,
        gasExploded,
        summaryTh: explText,
      };
    }

    const succeeded = totalAttack >= dt.totalThreat;
    if (succeeded) {
      nextTiles[dt.tileIndex] = { ...tile, zombies: 0, tankHp: 0 };
      // DIY Molotov forces players to flee to an adjacent revealed/random tile
      if (diyMolotovUsed) {
        const adj = getAdjacentTileIndices(dt.tileIndex, state.gridRows, state.gridCols);
        const fleeTarget = adj[0] ?? dt.tileIndex;
        dt.playerIds.forEach((pid) => {
          if (nextPlayers[pid]) {
            nextPlayers[pid] = { ...nextPlayers[pid], tileIndex: fleeTarget };
          }
        });
      }
      const winText = `🛡️ [${tileDef.nameTh}] ต้านทานสำเร็จ! (พลังรวม ${totalAttack} vs ฝูง ${dt.totalThreat})${
        loudTriggered ? ' · เสียงปืนจะดึงซอมบี้เพิ่มพรุ่งนี้' : ''
      }`;
      feed = pushActivity(feed, state.day, 'success', winText);
      return {
        ...dt,
        resolved: true,
        totalAttack,
        succeeded: true,
        loudTriggered,
        gasExploded: false,
        summaryTh: winText,
      };
    }

    // Defense Failed!
    if (state.stage === 'coop' || dt.playerIds.length === 1) {
      // Co-op or solo player: 1 random player (or the solo player) takes 1 HP bite & zombies clear
      const victimId = dt.playerIds[Math.floor(rng() * dt.playerIds.length)];
      const victim = nextPlayers[victimId];
      if (victim) {
        nextPlayers[victimId] = {
          ...victim,
          hp: Math.max(0, victim.hp - 1),
          bittenThisRound: true,
          needsInfectionDraw: victim.infectionStatus !== 'immune',
        };
      }
      nextTiles[dt.tileIndex] = { ...tile, zombies: 0, tankHp: 0 };
      const failText = `🩸 [${tileDef.nameTh}] ป้องกันล้มเหลว! (${totalAttack} vs ${dt.totalThreat}) — ${victim?.name || 'ผู้เล่น'} ถูกซอมบี้กัดเสีย 1 HP!`;
      feed = pushActivity(feed, state.day, 'danger', failText);
      return {
        ...dt,
        resolved: true,
        totalAttack,
        succeeded: false,
        loudTriggered,
        gasExploded: false,
        summaryTh: failText,
      };
    }

    // Panic Phase + 2+ players in tile -> Queue Scapegoat Vote!
    scapegoatQueue.push({
      tileIndex: dt.tileIndex,
      voterIds: [...dt.playerIds],
      votes: {},
      resolved: false,
      victimIds: [],
      wasTieOrTimeout: false,
      summaryTh: '',
    });
    const panicFailText = `🚨 [${tileDef.nameTh}] แนวป้องกันแตก! (${totalAttack} vs ${dt.totalThreat}) — เข้าสู่การโหวตแพะรับบาป!`;
    feed = pushActivity(feed, state.day, 'danger', panicFailText);
    return {
      ...dt,
      resolved: true,
      totalAttack,
      succeeded: false,
      loudTriggered,
      gasExploded: false,
      summaryTh: panicFailText,
    };
  });

  const headline = resolvedDefenses.map((d) => d.summaryTh).join(' | ');
  return {
    ...state,
    tiles: nextTiles,
    players: nextPlayers,
    defenseTiles: resolvedDefenses,
    scapegoatQueue,
    activeScapegoatIndex: 0,
    pendingLoudSpawns: loudSpawns,
    subPhase: 'defense_reveal',
    phaseDeadlineIso: buildPhaseDeadline(forcedTimeout ? 6 : 8),
    activityFeed: feed,
    lastEventId: `def_rev_${state.day}_${Date.now().toString(36)}`,
    lastEventType: anyExplosion
      ? 'explosion'
      : anyGunshot
      ? 'gunshot'
      : 'defense_reveal',
    lastEventSummaryTh: headline || 'สรุปผลการป้องกันฝูงซอมบี้เรียบร้อย',
  };
}

export function advanceFromDefenseReveal(state: OutbreakGameState): OutbreakGameState {
  if (state.subPhase !== 'defense_reveal') return state;
  if (state.scapegoatQueue.length > 0) {
    const firstVote = state.scapegoatQueue[0];
    const tileName = OUTBREAK_TILES[state.tiles[firstVote.tileIndex].typeId].nameTh;
    const summaryTh = `เปิดโหวตแพะรับบาปที่ [${tileName}]! เลือก 1 คนให้รับเคราะห์ (ถ้าเสมอหรือหมดเวลา โดนกัดทุกคน!)`;
    return {
      ...state,
      subPhase: 'scapegoat_vote',
      activeScapegoatIndex: 0,
      phaseDeadlineIso: buildPhaseDeadline(state.voteTimerSeconds),
      activityFeed: pushActivity(state.activityFeed, state.day, 'danger', summaryTh),
      lastEventId: `scape_start_${state.day}_0_${Date.now().toString(36)}`,
      lastEventType: 'scapegoat_vote',
      lastEventSummaryTh: summaryTh,
    };
  }
  return transitionToInfectionOrEndOfDay(state);
}

export function submitScapegoatVote(
  state: OutbreakGameState,
  voterId: string,
  targetId: string
): OutbreakGameState {
  if (state.subPhase !== 'scapegoat_vote') return state;
  const activeVote = state.scapegoatQueue[state.activeScapegoatIndex];
  if (!activeVote || activeVote.resolved) return state;
  if (!activeVote.voterIds.includes(voterId) || !activeVote.voterIds.includes(targetId)) {
    return state;
  }

  const updatedVote: OutbreakScapegoatVoteState = {
    ...activeVote,
    votes: { ...activeVote.votes, [voterId]: targetId },
  };
  const nextQueue = state.scapegoatQueue.map((q, idx) =>
    idx === state.activeScapegoatIndex ? updatedVote : q
  );
  const updated = { ...state, scapegoatQueue: nextQueue };

  const allVoted = updatedVote.voterIds.every((id) => Boolean(updatedVote.votes[id]));
  return allVoted ? resolveActiveScapegoatVote(updated, false) : updated;
}

export function resolveActiveScapegoatVote(
  state: OutbreakGameState,
  timedOut: boolean = false
): OutbreakGameState {
  if (state.subPhase !== 'scapegoat_vote') return state;
  const activeVote = state.scapegoatQueue[state.activeScapegoatIndex];
  if (!activeVote || activeVote.resolved) return state;

  const tally: Record<string, number> = {};
  Object.values(activeVote.votes).forEach((targetId) => {
    tally[targetId] = (tally[targetId] || 0) + 1;
  });

  const voteValues = Object.values(tally);
  const maxVotes = voteValues.length > 0 ? Math.max(...voteValues) : 0;
  const topTargets = Object.keys(tally).filter((id) => tally[id] === maxVotes);
  const missingVotes = activeVote.voterIds.some((id) => !activeVote.votes[id]);
  const isTieOrTimeout = timedOut || missingVotes || topTargets.length !== 1;

  const victimIds = isTieOrTimeout ? [...activeVote.voterIds] : [topTargets[0]];
  const nextPlayers = { ...state.players };
  victimIds.forEach((vid) => {
    const p = nextPlayers[vid];
    if (!p) return;
    nextPlayers[vid] = {
      ...p,
      hp: Math.max(0, p.hp - 1),
      bittenThisRound: true,
      needsInfectionDraw: p.infectionStatus !== 'immune',
    };
  });

  const nextTiles = [...state.tiles];
  nextTiles[activeVote.tileIndex] = {
    ...nextTiles[activeVote.tileIndex],
    zombies: 0,
    tankHp: 0,
  };

  const tileName = OUTBREAK_TILES[nextTiles[activeVote.tileIndex].typeId].nameTh;
  const victimNames = victimIds.map((id) => nextPlayers[id]?.name || id).join(', ');
  const summaryTh = isTieOrTimeout
    ? `ผลโหวตแพะที่ [${tileName}] เสมอ/หมดเวลา! ทุกคนในช่อง (${victimNames}) ถูกซอมบี้กัดเสียคนละ 1 HP!`
    : `ผลโหวตแพะที่ [${tileName}]: ${victimNames} ถูกผลักให้รับเคราะห์เสีย 1 HP และฝูงซอมบี้สลายตัว!`;

  const resolvedVote: OutbreakScapegoatVoteState = {
    ...activeVote,
    resolved: true,
    victimIds,
    wasTieOrTimeout: isTieOrTimeout,
    summaryTh,
  };
  const nextQueue = state.scapegoatQueue.map((q, idx) =>
    idx === state.activeScapegoatIndex ? resolvedVote : q
  );

  const nextVoteIdx = state.activeScapegoatIndex + 1;
  const baseState: OutbreakGameState = {
    ...state,
    tiles: nextTiles,
    players: nextPlayers,
    scapegoatQueue: nextQueue,
    activityFeed: pushActivity(state.activityFeed, state.day, 'danger', summaryTh),
    lastEventId: `scape_res_${state.day}_${state.activeScapegoatIndex}_${Date.now().toString(36)}`,
    lastEventSummaryTh: summaryTh,
  };

  if (nextVoteIdx < nextQueue.length) {
    return {
      ...baseState,
      activeScapegoatIndex: nextVoteIdx,
      phaseDeadlineIso: buildPhaseDeadline(state.voteTimerSeconds),
    };
  }

  return transitionToInfectionOrEndOfDay(baseState);
}

export function transitionToInfectionOrEndOfDay(
  state: OutbreakGameState
): OutbreakGameState {
  const needsDraw = getLivingHumans(state).filter((p) => p.needsInfectionDraw);
  if (needsDraw.length > 0) {
    const names = needsDraw.map((p) => p.name).join(', ');
    const summaryTh = `ช่วงตรวจเชื้อลับ! ผู้ที่ถูกกัด (${names}) กรุณาจั่วการ์ดติดเชื้อลับบนมือถือของตน`;
    return {
      ...state,
      subPhase: 'infection_check',
      phaseDeadlineIso: buildPhaseDeadline(20),
      activityFeed: pushActivity(state.activityFeed, state.day, 'warn', summaryTh),
      lastEventId: `inf_chk_${state.day}_${Date.now().toString(36)}`,
      lastEventType: 'infection_check',
      lastEventSummaryTh: summaryTh,
    };
  }

  const livingIds = getLivingHumans(state).map((p) => p.id);
  const summaryTh = `จบวันที่ ${state.day} — ถึงเวลาบริโภคเสบียงประจำวัน (อาหารหรือน้ำดื่ม 1 ชิ้น)`;
  return {
    ...state,
    subPhase: 'end_of_day',
    foodPendingIds: livingIds,
    phaseDeadlineIso: buildPhaseDeadline(20),
    activityFeed: pushActivity(state.activityFeed, state.day, 'info', summaryTh),
    lastEventId: `eod_${state.day}_${Date.now().toString(36)}`,
    lastEventType: 'end_of_day',
    lastEventSummaryTh: summaryTh,
  };
}
