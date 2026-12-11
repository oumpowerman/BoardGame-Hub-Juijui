import {
  OUTBREAK_ITEMS,
  OUTBREAK_TILES,
  OutbreakGameState,
  OutbreakHandItem,
} from '../../data/outbreakData';
import {
  evaluateOutbreakVictory,
  getAdjacentTileIndices,
  getPlayersOnTile,
  nextEventId,
  pushActivity,
  spawnZombiesOnTile,
} from './outbreakMapAndSetup';
import { endOutbreakActionTurn } from './outbreakActionEngine';

export interface OutbreakUsePayload {
  kind: 'item' | 'character_skill' | 'broadcast_lure' | 'clear_rubble';
  itemInstanceId?: string;
  targetPlayerId?: string;
  targetTileIndex?: number;
  sourceTileIndex?: number;
  splitHealWithPlayerId?: string;
}

export function useOutbreakItemOrSkill(
  state: OutbreakGameState,
  playerId: string,
  payload: OutbreakUsePayload
): OutbreakGameState {
  if (state.subPhase !== 'action' || state.activePlayerId !== playerId) {
    return state;
  }
  const player = state.players[playerId];
  if (!player || player.isAlphaZombie || player.escaped) return state;
  const currentTile = state.tiles[player.tileIndex];
  const currentTileDef = OUTBREAK_TILES[currentTile.typeId];

  // Clear Rubble using Crowbar (0 AP)
  if (payload.kind === 'clear_rubble') {
    const hasCrowbar = player.hand.some((i) => i.itemId === 'crowbar');
    if (!hasCrowbar || !currentTile.rubbleBlocked) return state;
    const nextTiles = [...state.tiles];
    nextTiles[currentTile.index] = { ...currentTile, rubbleBlocked: false };
    const summaryTh = `${player.name} ใช้ชะแลงงัดซากประตูที่ [${currentTileDef.nameTh}] เปิดทางสำเร็จ!`;
    return {
      ...state,
      tiles: nextTiles,
      activityFeed: pushActivity(state.activityFeed, state.day, 'success', summaryTh),
      lastEventSummaryTh: summaryTh,
    };
  }

  // Broadcast Tower Tile Action (1 AP: move up to 2 zombies from source -> target)
  if (payload.kind === 'broadcast_lure') {
    if (!currentTileDef.allowsBroadcastLure || player.ap < 1) return state;
    const srcIdx = payload.sourceTileIndex;
    const dstIdx = payload.targetTileIndex;
    if (
      srcIdx === undefined ||
      dstIdx === undefined ||
      srcIdx === dstIdx ||
      !state.tiles[srcIdx] ||
      !state.tiles[dstIdx] ||
      state.tiles[srcIdx].zombies <= 0
    ) {
      return state;
    }
    const moved = Math.min(2, state.tiles[srcIdx].zombies);
    const nextTiles = [...state.tiles];
    nextTiles[srcIdx] = { ...nextTiles[srcIdx], zombies: nextTiles[srcIdx].zombies - moved };
    const spawnRes = spawnZombiesOnTile(nextTiles[dstIdx], moved);
    nextTiles[dstIdx] = spawnRes.tile;
    const trapNote =
      spawnRes.trappedKilled > 0
        ? ` (กับดักประตูสังหาร ${spawnRes.trappedKilled} ตัว!)`
        : '';
    const summaryTh = `${player.name} เปิดหอกระจายข่าวล่อซอมบี้ ${moved} ตัวไปยัง [${OUTBREAK_TILES[nextTiles[dstIdx].typeId].nameTh}]!${trapNote}`;
    return {
      ...state,
      tiles: nextTiles,
      players: { ...state.players, [playerId]: { ...player, ap: player.ap - 1 } },
      activityFeed: pushActivity(state.activityFeed, state.day, 'warn', summaryTh),
      lastEventId: nextEventId('broadcast_lure'),
      lastEventSummaryTh: summaryTh,
    };
  }

  // Character Active Skills (disabled during Blackout)
  if (payload.kind === 'character_skill') {
    if (state.blackoutActive || player.skillUsedOnDay >= state.day) return state;

    if (player.characterId === 'local_student') {
      const targetIdx = payload.targetTileIndex;
      const adj = getAdjacentTileIndices(player.tileIndex, state.gridRows, state.gridCols);
      if (targetIdx === undefined || !adj.includes(targetIdx) || state.tiles[targetIdx].revealed) {
        return state;
      }
      const nextTiles = [...state.tiles];
      nextTiles[targetIdx] = { ...nextTiles[targetIdx], revealed: true };
      const summaryTh = `${player.name} (เด็กนักเรียนเจ้าถิ่น) สอดแนมเปิดหมอก [${OUTBREAK_TILES[nextTiles[targetIdx].typeId].nameTh}] ฟรี!`;
      return {
        ...state,
        tiles: nextTiles,
        players: { ...state.players, [playerId]: { ...player, skillUsedOnDay: state.day } },
        activityFeed: pushActivity(state.activityFeed, state.day, 'info', summaryTh),
        lastEventSummaryTh: summaryTh,
      };
    }

    if (player.characterId === 'night_guard') {
      if (state.stage !== 'panic' || currentTileDef.noPvp || player.ap < 1) return state;
      const nextTiles = [...state.tiles];
      nextTiles[currentTile.index] = { ...currentTile, lockedUntilDay: state.day };
      const summaryTh = `${player.name} (รปภ. กะดึก) ล็อกประตูเหล็กที่ [${currentTileDef.nameTh}] ห้ามใครเข้าออกจนจบวัน!`;
      return {
        ...state,
        tiles: nextTiles,
        players: {
          ...state.players,
          [playerId]: { ...player, ap: player.ap - 1, skillUsedOnDay: state.day },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'warn', summaryTh),
        lastEventSummaryTh: summaryTh,
      };
    }

    if (player.characterId === 'nurse') {
      const targetId = payload.targetPlayerId;
      const target = targetId ? state.players[targetId] : null;
      if (!target || target.id === playerId || target.isAlphaZombie) return state;
      if (target.infectionStatus === 'none' && !target.bittenThisRound) return state;
      const summaryTh = `${player.name} (พยาบาล) แอบตรวจชีพจรของ ${target.name} เป็นการส่วนตัว`;
      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: {
            ...player,
            skillUsedOnDay: state.day,
            nursePeekedMap: {
              ...player.nursePeekedMap,
              [target.id]: target.infectionStatus,
            },
          },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'info', summaryTh),
        lastEventSummaryTh: summaryTh,
      };
    }

    if (player.characterId === 'livestreamer') {
      if (player.ap < 1) return state;
      const srcIdx = payload.sourceTileIndex;
      const dstIdx = payload.targetTileIndex;
      if (
        srcIdx === undefined ||
        dstIdx === undefined ||
        srcIdx === dstIdx ||
        !state.tiles[srcIdx] ||
        !state.tiles[dstIdx] ||
        state.tiles[srcIdx].zombies <= 0
      ) {
        return state;
      }
      const nextTiles = [...state.tiles];
      nextTiles[srcIdx] = { ...nextTiles[srcIdx], zombies: nextTiles[srcIdx].zombies - 1 };
      const spawnRes = spawnZombiesOnTile(nextTiles[dstIdx], 1);
      nextTiles[dstIdx] = spawnRes.tile;
      const trapNote =
        spawnRes.trappedKilled > 0 ? ' (กับดักประตูสังหารทันที!)' : '';
      const summaryTh = `${player.name} (ยูทูบเบอร์) เปิดไลฟ์สดล่อซอมบี้ 1 ตัวไปที่ [${OUTBREAK_TILES[nextTiles[dstIdx].typeId].nameTh}]!${trapNote}`;
      return {
        ...state,
        tiles: nextTiles,
        players: {
          ...state.players,
          [playerId]: { ...player, ap: player.ap - 1, skillUsedOnDay: state.day },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'warn', summaryTh),
        lastEventId: nextEventId('livestream_lure'),
        lastEventSummaryTh: summaryTh,
      };
    }
    return state;
  }

  // Item Usage
  if (payload.kind === 'item' && payload.itemInstanceId) {
    const item = player.hand.find((i) => i.instanceId === payload.itemInstanceId);
    if (!item || item.usedThisRound) return state;
    const def = OUTBREAK_ITEMS[item.itemId];
    const removeItemFromHand = (hand: OutbreakHandItem[]) =>
      hand.filter((i) => i.instanceId !== item.instanceId);

    // Medical & Ration Healing (0 AP)
    if (
      item.itemId === 'bandage' ||
      item.itemId === 'first_aid_kit' ||
      item.itemId === 'emergency_ration'
    ) {
      const nextPlayers = { ...state.players };
      if (item.itemId === 'emergency_ration' && payload.splitHealWithPlayerId) {
        const ally = state.players[payload.splitHealWithPlayerId];
        if (!ally || ally.tileIndex !== player.tileIndex || ally.isAlphaZombie) return state;
        nextPlayers[playerId] = {
          ...player,
          hp: Math.min(player.maxHp, player.hp + 1),
          hand: removeItemFromHand(player.hand),
        };
        nextPlayers[ally.id] = {
          ...ally,
          hp: Math.min(ally.maxHp, ally.hp + 1),
        };
        const summaryTh = `${player.name} แบ่งชุดเสบียงฉุกเฉินฟื้น +1 HP ให้ตัวเองและ ${ally.name}!`;
        return {
          ...state,
          players: nextPlayers,
          activityFeed: pushActivity(state.activityFeed, state.day, 'success', summaryTh),
          lastEventSummaryTh: summaryTh,
        };
      }
      const healAmount = def.healHp || 1;
      nextPlayers[playerId] = {
        ...player,
        hp: Math.min(player.maxHp, player.hp + healAmount),
        hand: removeItemFromHand(player.hand),
      };
      const summaryTh = `${player.name} ใช้ [${def.nameTh}] ฟื้นฟู +${healAmount} HP`;
      return {
        ...state,
        players: nextPlayers,
        activityFeed: pushActivity(state.activityFeed, state.day, 'success', summaryTh),
        lastEventSummaryTh: summaryTh,
      };
    }

    // Antivirus & Immunity Serum (0 AP)
    if (item.itemId === 'antivirus' || item.itemId === 'immunity_serum') {
      const isSerum = item.itemId === 'immunity_serum';
      const nextInfectionStatus = isSerum
        ? ('immune' as const)
        : player.infectionStatus === 'carrier'
        ? ('carrier' as const)
        : ('safe' as const);
      const summaryTh = isSerum
        ? `${player.name} ฉีด [เซรุ่มภูมิคุ้มกัน] ป้องกันไวรัสถาวรตลอดเกม!`
        : `${player.name} ใช้ [ยาต้านไวรัส] ยับยั้งเชื้อได้ทันเวลา!`;
      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: {
            ...player,
            infectionStatus: nextInfectionStatus,
            infectionCountdown: null,
            hand: removeItemFromHand(player.hand),
          },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'success', summaryTh),
        lastEventId: nextEventId('cure'),
        lastEventSummaryTh: summaryTh,
      };
    }

    // Door Barricade Trap (1 AP)
    if (item.itemId === 'door_barricade_trap') {
      if (player.ap < 1) return state;
      const nextTiles = [...state.tiles];
      nextTiles[currentTile.index] = {
        ...currentTile,
        trapCharges: currentTile.trapCharges + 3,
      };
      const summaryTh = `${player.name} ติดตั้ง [กับดักขวางประตู] ที่ [${currentTileDef.nameTh}] (สังหารซอมบี้ 3 ตัวแรกอัตโนมัติ)`;
      return {
        ...state,
        tiles: nextTiles,
        players: {
          ...state.players,
          [playerId]: { ...player, ap: player.ap - 1, hand: removeItemFromHand(player.hand) },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'success', summaryTh),
        lastEventSummaryTh: summaryTh,
      };
    }

    // Lure Bomb Trap (1 AP: pulls adjacent zombies & explodes!)
    if (item.itemId === 'lure_bomb_trap') {
      if (player.ap < 1) return state;
      const adj = getAdjacentTileIndices(currentTile.index, state.gridRows, state.gridCols);
      const nextTiles = [...state.tiles];
      let pulled = currentTile.zombies;
      adj.forEach((idx) => {
        if (nextTiles[idx].zombies > 0) {
          pulled += nextTiles[idx].zombies;
          nextTiles[idx] = { ...nextTiles[idx], zombies: 0 };
        }
      });
      nextTiles[currentTile.index] = {
        ...currentTile,
        zombies: 0,
        tankHp: Math.max(0, currentTile.tankHp - 3),
      };
      const summaryTh = `${player.name} จุด [กับดักระเบิดล่อฝูง] กวาดล้างซอมบี้ ${pulled} ตัวรอบบริเวณราบคาบ!`;
      return {
        ...state,
        tiles: nextTiles,
        pendingLoudSpawns:
          state.pendingLoudSpawns + (player.characterId === 'veteran' ? 0 : 1),
        players: {
          ...state.players,
          [playerId]: { ...player, ap: player.ap - 1, hand: removeItemFromHand(player.hand) },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'danger', summaryTh),
        lastEventId: nextEventId('lurebomb'),
        lastEventType: 'explosion',
        lastEventSummaryTh: summaryTh,
      };
    }

    // Whistle / Flare (1 AP: pull 1 zombie from adjacent tiles to target tile)
    if (item.itemId === 'whistle_flare') {
      if (player.ap < 1 || payload.targetTileIndex === undefined) return state;
      const dstIdx = payload.targetTileIndex;
      if (!state.tiles[dstIdx]) return state;
      const adjToDst = getAdjacentTileIndices(dstIdx, state.gridRows, state.gridCols);
      const nextTiles = [...state.tiles];
      let moved = 0;
      adjToDst.forEach((idx) => {
        if (nextTiles[idx].zombies > 0) {
          nextTiles[idx] = { ...nextTiles[idx], zombies: nextTiles[idx].zombies - 1 };
          moved += 1;
        }
      });
      if (moved === 0) return state;
      const spawnRes = spawnZombiesOnTile(nextTiles[dstIdx], moved);
      nextTiles[dstIdx] = spawnRes.tile;
      const trapNote =
        spawnRes.trappedKilled > 0
          ? ` (กับดักประตูสังหาร ${spawnRes.trappedKilled} ตัว!)`
          : '';
      const summaryTh = `${player.name} ยิงพลุไฟล่อซอมบี้ ${moved} ตัวไปรวมที่ [${OUTBREAK_TILES[nextTiles[dstIdx].typeId].nameTh}]!${trapNote}`;
      return {
        ...state,
        tiles: nextTiles,
        players: {
          ...state.players,
          [playerId]: { ...player, ap: player.ap - 1, hand: removeItemFromHand(player.hand) },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'warn', summaryTh),
        lastEventId: nextEventId('whistle'),
        lastEventSummaryTh: summaryTh,
      };
    }

    // Handcuffs (Panic Only + Not Church, 1 AP)
    if (item.itemId === 'handcuffs') {
      if (state.stage !== 'panic' || currentTileDef.noPvp || player.ap < 1) return state;
      const target = payload.targetPlayerId ? state.players[payload.targetPlayerId] : null;
      if (
        !target ||
        target.id === playerId ||
        target.tileIndex !== player.tileIndex ||
        target.isAlphaZombie
      ) {
        return state;
      }
      const summaryTh = `${player.name} สวม [กุญแจมือ] ล็อก ${target.name} ไว้กับที่จนจบวัน!`;
      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: { ...player, ap: player.ap - 1, hand: removeItemFromHand(player.hand) },
          [target.id]: { ...target, handcuffedUntilDay: state.day },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'danger', summaryTh),
        lastEventSummaryTh: summaryTh,
      };
    }

    // Shotgun Threaten Steal (Panic Only + Not Church, 1 AP, marks shotgun usedThisRound!)
    if (item.itemId === 'shotgun') {
      if (state.stage !== 'panic' || currentTileDef.noPvp || player.ap < 1) return state;
      const target = payload.targetPlayerId ? state.players[payload.targetPlayerId] : null;
      if (
        !target ||
        target.id === playerId ||
        target.tileIndex !== player.tileIndex ||
        target.isAlphaZombie ||
        target.hand.length === 0
      ) {
        return state;
      }
      const stolenItem = target.hand[0];
      const nextMyHand = player.hand.map((i) =>
        i.instanceId === item.instanceId ? { ...i, usedThisRound: true } : i
      );
      nextMyHand.push(stolenItem);
      const summaryTh = `${player.name} ยกปืนลูกซองข่มขู่ปล้น [${OUTBREAK_ITEMS[stolenItem.itemId].nameTh}] จาก ${target.name}!`;
      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: { ...player, ap: player.ap - 1, hand: nextMyHand },
          [target.id]: { ...target, hand: target.hand.slice(1) },
        },
        activityFeed: pushActivity(state.activityFeed, state.day, 'danger', summaryTh),
        lastEventId: nextEventId('shotgun_rob'),
        lastEventType: 'gunshot',
        lastEventSummaryTh: summaryTh,
      };
    }
  }

  return state;
}

export function triggerOutbreakEscape(
  state: OutbreakGameState,
  playerId: string,
  method: 'car' | 'sports_car' | 'helicopter',
  passengerIds: string[] = []
): OutbreakGameState {
  if (state.subPhase !== 'action' || state.activePlayerId !== playerId) {
    return state;
  }
  if (state.stage !== 'panic' || state.escapeSeatsRemaining <= 0) {
    return state;
  }
  const player = state.players[playerId];
  if (!player || player.isAlphaZombie || player.escaped) return state;
  const tile = state.tiles[player.tileIndex];
  const tileDef = OUTBREAK_TILES[tile.typeId];

  let nextHand = [...player.hand];
  let maxSeatsForVehicle = state.escapeSeatsRemaining;

  if (method === 'car') {
    if (tileDef.id !== 'rescue_parking') return state;
    const keyIdx = nextHand.findIndex((i) => i.itemId === 'car_keys');
    const fuelIdx = nextHand.findIndex((i) => i.itemId === 'fuel_can');
    if (keyIdx === -1 || fuelIdx === -1) return state;
    nextHand = nextHand.filter((_, idx) => idx !== keyIdx && idx !== fuelIdx);
  } else if (method === 'sports_car') {
    if (tileDef.id !== 'rescue_parking') return state;
    const carIdx = nextHand.findIndex((i) => i.itemId === 'tuned_sports_car');
    if (carIdx === -1) return state;
    nextHand.splice(carIdx, 1);
    maxSeatsForVehicle = Math.min(2, state.escapeSeatsRemaining);
  } else if (method === 'helicopter') {
    if (
      tileDef.id !== 'mall_rooftop' ||
      state.helicopterArrivesDay === null ||
      state.day < state.helicopterArrivesDay
    ) {
      return state;
    }
  }

  const sameTileHumans = getPlayersOnTile(state, player.tileIndex);
  const chosenEscapers: string[] = [playerId];
  for (const pid of passengerIds) {
    if (chosenEscapers.length >= maxSeatsForVehicle) break;
    if (
      pid !== playerId &&
      !chosenEscapers.includes(pid) &&
      sameTileHumans.some((p) => p.id === pid)
    ) {
      chosenEscapers.push(pid);
    }
  }
  if (passengerIds.length === 0) {
    for (const mate of sameTileHumans) {
      if (chosenEscapers.length >= maxSeatsForVehicle) break;
      if (!chosenEscapers.includes(mate.id)) chosenEscapers.push(mate.id);
    }
  }

  const nextPlayers = { ...state.players };
  chosenEscapers.forEach((uid) => {
    const p = nextPlayers[uid];
    if (!p) return;
    nextPlayers[uid] = {
      ...p,
      escaped: true,
      escapeMethod: method,
      hand: uid === playerId ? nextHand : p.hand,
    };
  });

  const remainingSeats = Math.max(0, state.escapeSeatsRemaining - chosenEscapers.length);
  const escaperNames = chosenEscapers.map((id) => nextPlayers[id]?.name || id).join(', ');
  const vehicleLabel =
    method === 'helicopter'
      ? 'เฮลิคอปเตอร์กู้ภัย'
      : method === 'sports_car'
      ? 'รถสปอร์ตแต่งซิ่ง (จำกัด 2 ที่นั่ง)'
      : 'รถกู้ภัย';
  const summaryTh = `${escaperNames} สตาร์ท${vehicleLabel}หลบหนีออกจากเขตกักกันสำเร็จ! (เหลือที่นั่ง ${remainingSeats})`;

  const updated: OutbreakGameState = {
    ...state,
    escapeSeatsRemaining: remainingSeats,
    players: nextPlayers,
    activityFeed: pushActivity(state.activityFeed, state.day, 'success', summaryTh),
    lastEventId: nextEventId('escape'),
    lastEventType: 'escape',
    lastEventSummaryTh: summaryTh,
  };

  const vic = evaluateOutbreakVictory(updated);
  if (vic) {
    return {
      ...updated,
      subPhase: 'game_over',
      victory: vic,
      phaseDeadlineIso: null,
      lastEventId: nextEventId('win'),
      lastEventType: 'game_over',
      lastEventSummaryTh: vic.headlineTh,
    };
  }

  return endOutbreakActionTurn(updated, playerId, false);
}
