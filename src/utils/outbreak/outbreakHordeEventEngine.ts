import {
  buildShuffledEventDeck,
  OUTBREAK_EVENTS,
  OUTBREAK_TILES,
  OutbreakGameState,
} from '../../data/outbreakData';
import {
  buildPhaseDeadline,
  getAdjacentTileIndices,
  getAlphaZombies,
  getLivingHumans,
  getPlayersOnTile,
  getTileTotalThreat,
  nextEventId,
  pushActivity,
  spawnZombiesOnTile,
} from './outbreakMapAndSetup';
import { startBlindDefensePhase } from './outbreakDefenseScapegoatEngine';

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
  const extraNotes: string[] = [];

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
    helicopterArrivesDay = Math.min(
      state.maxDays,
      Math.max(state.panicStartDay, state.day + 1)
    );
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
    lastEventId: nextEventId(`horde_${state.day}_${eventId}`),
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
      lastEventId: nextEventId(`alpha_${state.day}_${firstAlpha.id}`),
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
