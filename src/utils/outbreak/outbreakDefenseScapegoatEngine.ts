import {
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
  getEffectiveWeaponAttack,
  getLivingHumans,
  getPlayersOnTile,
  getTileTotalThreat,
  nextEventId,
  pushActivity,
} from './outbreakMapAndSetup';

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
    lastEventId: nextEventId(`bdef_${state.day}`),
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
        const nextHp = Math.max(0, p.hp - 1);
        const turnedNow = nextHp <= 0;
        nextPlayers[pid] = {
          ...p,
          hp: nextHp,
          isAlphaZombie: turnedNow ? true : p.isAlphaZombie,
          zombieAp: turnedNow ? 2 : p.zombieAp,
          bittenThisRound: turnedNow ? false : p.bittenThisRound,
          needsInfectionDraw: turnedNow ? false : p.needsInfectionDraw,
          infectionCountdown: turnedNow ? 0 : p.infectionCountdown,
        };
        if (turnedNow) {
          feed = pushActivity(
            feed,
            state.day,
            'zombie',
            `☣️ ${p.name} เสียชีวิตจากแรงระเบิดและกลายร่างเป็น Alpha Zombie!`
          );
        }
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
      // DIY Molotov forces players to flee to a revealed adjacent tile (or reveals the escape tile)
      if (diyMolotovUsed) {
        const adj = getAdjacentTileIndices(dt.tileIndex, state.gridRows, state.gridCols);
        const fleeTarget =
          adj.find((idx) => nextTiles[idx]?.revealed) ?? adj[0] ?? dt.tileIndex;
        if (nextTiles[fleeTarget] && !nextTiles[fleeTarget].revealed) {
          nextTiles[fleeTarget] = { ...nextTiles[fleeTarget], revealed: true };
        }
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
      let turnedSuffix = '';
      if (victim) {
        const nextHp = Math.max(0, victim.hp - 1);
        const turnedNow = nextHp <= 0;
        nextPlayers[victimId] = {
          ...victim,
          hp: nextHp,
          isAlphaZombie: turnedNow ? true : victim.isAlphaZombie,
          zombieAp: turnedNow ? 2 : victim.zombieAp,
          bittenThisRound: !turnedNow,
          needsInfectionDraw: !turnedNow && victim.infectionStatus !== 'immune',
          infectionCountdown: turnedNow ? 0 : victim.infectionCountdown,
        };
        if (turnedNow) {
          turnedSuffix = ` และกลายร่างเป็น Alpha Zombie!`;
          feed = pushActivity(
            feed,
            state.day,
            'zombie',
            `☣️ ${victim.name} ถูกกัดจนสิ้นชีพและกลายร่างเป็น Alpha Zombie!`
          );
        }
      }
      nextTiles[dt.tileIndex] = { ...tile, zombies: 0, tankHp: 0 };
      const failText = `🩸 [${tileDef.nameTh}] ป้องกันล้มเหลว! (${totalAttack} vs ${dt.totalThreat}) — ${victim?.name || 'ผู้เล่น'} ถูกซอมบี้กัดเสีย 1 HP!${turnedSuffix}`;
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
    lastEventId: nextEventId(`def_rev_${state.day}`),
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
      lastEventId: nextEventId(`scape_start_${state.day}_0`),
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
  let feed = state.activityFeed;
  victimIds.forEach((vid) => {
    const p = nextPlayers[vid];
    if (!p) return;
    const nextHp = Math.max(0, p.hp - 1);
    const turnedNow = nextHp <= 0;
    nextPlayers[vid] = {
      ...p,
      hp: nextHp,
      isAlphaZombie: turnedNow ? true : p.isAlphaZombie,
      zombieAp: turnedNow ? 2 : p.zombieAp,
      bittenThisRound: !turnedNow,
      needsInfectionDraw: !turnedNow && p.infectionStatus !== 'immune',
      infectionCountdown: turnedNow ? 0 : p.infectionCountdown,
    };
    if (turnedNow) {
      feed = pushActivity(
        feed,
        state.day,
        'zombie',
        `☣️ ${p.name} ถูกรุมกัดจนเสียชีวิตและกลายร่างเป็น Alpha Zombie!`
      );
    }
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
    activityFeed: pushActivity(feed, state.day, 'danger', summaryTh),
    lastEventId: nextEventId(`scape_res_${state.day}_${state.activeScapegoatIndex}`),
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
  const immediateVictory = evaluateOutbreakVictory(state, false);
  if (immediateVictory) {
    return {
      ...state,
      subPhase: 'game_over',
      phaseDeadlineIso: null,
      victory: immediateVictory,
      activityFeed: pushActivity(
        state.activityFeed,
        state.day,
        immediateVictory.winType === 'zombie' ? 'zombie' : 'success',
        immediateVictory.headlineTh
      ),
      lastEventId: nextEventId('win'),
      lastEventType: 'game_over',
      lastEventSummaryTh: immediateVictory.headlineTh,
    };
  }

  const living = getLivingHumans(state);
  const needsDraw = living.filter((p) => p.needsInfectionDraw);
  if (needsDraw.length > 0) {
    const names = needsDraw.map((p) => p.name).join(', ');
    const summaryTh = `ช่วงตรวจเชื้อลับ! ผู้ที่ถูกกัด (${names}) กรุณาจั่วการ์ดติดเชื้อลับบนมือถือของตน`;
    return {
      ...state,
      subPhase: 'infection_check',
      phaseDeadlineIso: buildPhaseDeadline(20),
      activityFeed: pushActivity(state.activityFeed, state.day, 'warn', summaryTh),
      lastEventId: nextEventId(`inf_chk_${state.day}`),
      lastEventType: 'infection_check',
      lastEventSummaryTh: summaryTh,
    };
  }

  const livingIds = living.map((p) => p.id);
  const summaryTh = `จบวันที่ ${state.day} — ถึงเวลาบริโภคเสบียงประจำวัน (อาหารหรือน้ำดื่ม 1 ชิ้น)`;
  return {
    ...state,
    subPhase: 'end_of_day',
    foodPendingIds: livingIds,
    phaseDeadlineIso: buildPhaseDeadline(20),
    activityFeed: pushActivity(state.activityFeed, state.day, 'info', summaryTh),
    lastEventId: nextEventId(`eod_${state.day}`),
    lastEventType: 'end_of_day',
    lastEventSummaryTh: summaryTh,
  };
}
