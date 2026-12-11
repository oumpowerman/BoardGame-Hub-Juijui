import {
  buildShuffledEventDeck,
  buildShuffledInfectionDeck,
  buildShuffledLootDeck,
  getOutbreakModeConfig,
  OUTBREAK_CHARACTER_IDS,
  OUTBREAK_CHARACTERS,
  OUTBREAK_CRAFTING_RECIPES,
  OUTBREAK_ITEMS,
  OUTBREAK_NON_CORE_TILE_IDS,
  OUTBREAK_TILES,
  OutbreakActivityEntry,
  OutbreakBoardTile,
  OutbreakGameMode,
  OutbreakGameState,
  OutbreakHandItem,
  OutbreakItemId,
  OutbreakPlayerState,
  OutbreakRecipeDefinition,
  OutbreakTileTypeId,
  OutbreakVictoryResult,
  shuffleArray,
} from '../../data/outbreakData';

let instanceSeq = 1;
let eventSeq = 1;

export function nextEventId(prefix: string): string {
  eventSeq = (eventSeq + 1) % 1000000;
  return `${prefix}_${Date.now().toString(36)}_${eventSeq}`;
}

export function createHandItem(
  itemId: OutbreakItemId,
  rng: () => number = Math.random
): OutbreakHandItem {
  instanceSeq = (instanceSeq + 1) % 100000;
  const suffix = Math.floor(rng() * 10000)
    .toString(36)
    .padStart(2, '0');
  return {
    instanceId: `${itemId}_${Date.now().toString(36)}_${instanceSeq}_${suffix}`,
    itemId,
    usedThisRound: false,
  };
}

export function buildPhaseDeadline(seconds: number): string {
  return new Date(Date.now() + Math.max(5, seconds) * 1000).toISOString();
}

export function pushActivity(
  feed: OutbreakActivityEntry[],
  day: number,
  tone: OutbreakActivityEntry['tone'],
  textTh: string
): OutbreakActivityEntry[] {
  const entry: OutbreakActivityEntry = {
    id: nextEventId('ev'),
    day,
    tone,
    textTh,
    timestamp: new Date().toISOString(),
  };
  return [entry, ...feed].slice(0, 36);
}

export function getAdjacentTileIndices(
  tileIndex: number,
  rows: number,
  cols: number
): number[] {
  const row = Math.floor(tileIndex / cols);
  const col = tileIndex % cols;
  const neighbors: number[] = [];
  if (row > 0) neighbors.push((row - 1) * cols + col);
  if (row < rows - 1) neighbors.push((row + 1) * cols + col);
  if (col > 0) neighbors.push(row * cols + (col - 1));
  if (col < cols - 1) neighbors.push(row * cols + (col + 1));
  return neighbors;
}

export function getTileTotalThreat(tile: OutbreakBoardTile): number {
  return tile.zombies + tile.tankHp;
}

export function spawnZombiesOnTile(
  tile: OutbreakBoardTile,
  count: number
): { tile: OutbreakBoardTile; trappedKilled: number; spawned: number } {
  if (count <= 0) return { tile, trappedKilled: 0, spawned: 0 };
  const trappedKilled = Math.min(tile.trapCharges, count);
  const remainingToSpawn = count - trappedKilled;
  return {
    tile: {
      ...tile,
      trapCharges: tile.trapCharges - trappedKilled,
      zombies: tile.zombies + remainingToSpawn,
    },
    trappedKilled,
    spawned: remainingToSpawn,
  };
}

export function getEffectiveWeaponAttack(
  player: OutbreakPlayerState,
  itemId: OutbreakItemId
): number {
  const def = OUTBREAK_ITEMS[itemId];
  if (!def || def.attackPower <= 0) return 0;
  const mechanicBonus =
    player.characterId === 'mechanic' && def.isMelee ? 1 : 0;
  return def.attackPower + mechanicBonus;
}

export function getCraftableRecipesForPlayer(
  player: OutbreakPlayerState
): OutbreakRecipeDefinition[] {
  const counts = new Map<OutbreakItemId, number>();
  for (const item of player.hand) {
    counts.set(item.itemId, (counts.get(item.itemId) || 0) + 1);
  }
  return OUTBREAK_CRAFTING_RECIPES.filter((recipe) => {
    const [a, b] = recipe.ingredients;
    if (a === b) {
      return (counts.get(a) || 0) >= 2;
    }
    return (counts.get(a) || 0) >= 1 && (counts.get(b) || 0) >= 1;
  });
}

export function getLivingHumans(
  state: OutbreakGameState
): OutbreakPlayerState[] {
  return state.turnOrderIds
    .map((id) => state.players[id])
    .filter((p): p is OutbreakPlayerState => Boolean(p && !p.isAlphaZombie && !p.escaped && p.hp > 0));
}

export function getAlphaZombies(
  state: OutbreakGameState
): OutbreakPlayerState[] {
  return state.turnOrderIds
    .map((id) => state.players[id])
    .filter((p): p is OutbreakPlayerState => Boolean(p && p.isAlphaZombie));
}

export function getPlayersOnTile(
  state: OutbreakGameState,
  tileIndex: number
): OutbreakPlayerState[] {
  return getLivingHumans(state).filter((p) => p.tileIndex === tileIndex);
}

export function generateOutbreakBoard(
  rows: number,
  cols: number,
  rng: () => number = Math.random
): { tiles: OutbreakBoardTile[]; startIndex: number } {
  const totalTiles = rows * cols;
  const centerRow = Math.floor(rows / 2);
  const centerCol = Math.floor(cols / 2);
  const startIndex = centerRow * cols + centerCol;

  const outerIndices: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (idx === startIndex) continue;
      if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) {
        outerIndices.push(idx);
      }
    }
  }

  const shuffledOuter = shuffleArray(outerIndices, rng);
  const parkingIndex = shuffledOuter[0];
  const rooftopIndex = shuffledOuter[1] ?? shuffledOuter[0];

  const remainingSlotsCount = totalTiles - 3;
  const fillerPool: OutbreakTileTypeId[] = [];
  let shuffledExtras = shuffleArray(OUTBREAK_NON_CORE_TILE_IDS, rng);
  while (fillerPool.length < remainingSlotsCount) {
    if (shuffledExtras.length === 0) {
      shuffledExtras = shuffleArray(OUTBREAK_NON_CORE_TILE_IDS, rng);
    }
    fillerPool.push(shuffledExtras.pop()!);
  }

  const tiles: OutbreakBoardTile[] = [];
  let extraCursor = 0;

  for (let idx = 0; idx < totalTiles; idx++) {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    let typeId: OutbreakTileTypeId;
    if (idx === startIndex) {
      typeId = 'crossroads_start';
    } else if (idx === parkingIndex) {
      typeId = 'rescue_parking';
    } else if (idx === rooftopIndex) {
      typeId = 'mall_rooftop';
    } else {
      typeId = fillerPool[extraCursor++];
    }

    const def = OUTBREAK_TILES[typeId];
    tiles.push({
      index: idx,
      row,
      col,
      typeId,
      revealed: idx === startIndex,
      zombies: 0,
      tankHp: 0,
      lootRemaining: def.defaultLoot,
      lockedUntilDay: 0,
      trapCharges: 0,
      lureBombArmed: false,
      mineTriggered: false,
      safeUsedOnDay: 0,
      rubbleBlocked: false,
      exploded: false,
    });
  }

  return { tiles, startIndex };
}

export function buildDefaultLobbyOutbreakState(
  mode: OutbreakGameMode = 'quick',
  playerCount: number = 4,
  roundMatchNumber: number = 0
): OutbreakGameState {
  const cfg = getOutbreakModeConfig(mode, playerCount);
  return {
    engine: 'outbreak-district',
    version: 1,
    roundMatchNumber,
    mode,
    gridRows: cfg.gridRows,
    gridCols: cfg.gridCols,
    day: 1,
    maxDays: cfg.maxDays,
    stage: 'coop',
    panicStartDay: cfg.panicStartDay,
    actionTimerSeconds: cfg.actionTimerSeconds,
    voteTimerSeconds: cfg.voteTimerSeconds,
    escapeSeats: cfg.escapeSeats,
    escapeSeatsRemaining: cfg.escapeSeats,
    subPhase: 'lobby',
    phaseDeadlineIso: null,
    helicopterArrivesDay: null,
    blackoutActive: false,
    pendingLoudSpawns: 0,
    turnOrderIds: [],
    activeTurnIndex: 0,
    activePlayerId: null,
    alphaTurnIndex: 0,
    activeAlphaId: null,
    tiles: [],
    players: {},
    lootDeck: [],
    infectionDeck: [],
    eventDeck: [],
    activeEventId: null,
    activeEventSummaryTh: '',
    pendingTrade: null,
    defenseTiles: [],
    scapegoatQueue: [],
    activeScapegoatIndex: 0,
    foodPendingIds: [],
    panicAlertTriggered: false,
    activityFeed: [],
    lastEventId: `lobby_${mode}_${roundMatchNumber}`,
    lastEventType: 'lobby',
    lastEventSummaryTh: `เตรียมเปิดเขตกักกัน OUTBREAK DISTRICT (${cfg.labelTh})`,
    victory: null,
    eloRecorded: false,
  };
}

export function createInitialOutbreakMatchState(
  seatedPlayers: Array<{ id: string; name: string }>,
  mode: OutbreakGameMode,
  roundMatchNumber: number = 1,
  rng: () => number = Math.random
): OutbreakGameState {
  const participants = seatedPlayers.slice(0, 8);
  const cfg = getOutbreakModeConfig(mode, participants.length);
  const { tiles, startIndex } = generateOutbreakBoard(cfg.gridRows, cfg.gridCols, rng);
  const lootDeck = buildShuffledLootDeck(rng);
  const infectionDeck = buildShuffledInfectionDeck(participants.length, rng);
  const eventDeck = buildShuffledEventDeck(rng);
  const shuffledChars = shuffleArray(OUTBREAK_CHARACTER_IDS, rng);
  const turnOrderIds = shuffleArray(
    participants.map((p) => p.id),
    rng
  );

  const playersMap: Record<string, OutbreakPlayerState> = {};
  participants.forEach((p, idx) => {
    const charId = shuffledChars[idx % shuffledChars.length];
    const charDef = OUTBREAK_CHARACTERS[charId];
    const hand: OutbreakHandItem[] = [createHandItem('canned_food', rng)];
    for (let extra = 0; extra < charDef.startingExtraLoot; extra++) {
      const drawn = lootDeck.pop();
      if (drawn) hand.push(createHandItem(drawn, rng));
    }

    playersMap[p.id] = {
      id: p.id,
      name: p.name,
      characterId: charId,
      hp: charDef.maxHp,
      maxHp: charDef.maxHp,
      ap: 2,
      tileIndex: startIndex,
      isAlphaZombie: false,
      zombieAp: 0,
      escaped: false,
      hand,
      infectionStatus: 'none',
      infectionCountdown: null,
      carrierInfectedIds: [],
      bittenThisRound: false,
      needsInfectionDraw: false,
      lastDrawnInfectionCard: null,
      handcuffedUntilDay: 0,
      skillUsedOnDay: 0,
      freeAthleteMoveUsedOnDay: 0,
      nursePeekedMap: {},
      foodConsumedOnDay: 0,
    };
  });

  const firstPlayerId = turnOrderIds[0] ?? null;
  const firstPlayerName = firstPlayerId ? playersMap[firstPlayerId]?.name : '';
  const summaryTh = `วันที่ 1 เริ่มขึ้นแล้ว! โหมดร่วมมือเอาตัวรอด (${cfg.gridRows}×${cfg.gridCols} ช่อง · ที่นั่งหลบหนี ${cfg.escapeSeats} ที่) ตาของ ${firstPlayerName}`;

  return {
    engine: 'outbreak-district',
    version: 1,
    roundMatchNumber,
    mode,
    gridRows: cfg.gridRows,
    gridCols: cfg.gridCols,
    day: 1,
    maxDays: cfg.maxDays,
    stage: 'coop',
    panicStartDay: cfg.panicStartDay,
    actionTimerSeconds: cfg.actionTimerSeconds,
    voteTimerSeconds: cfg.voteTimerSeconds,
    escapeSeats: cfg.escapeSeats,
    escapeSeatsRemaining: cfg.escapeSeats,
    subPhase: 'action',
    phaseDeadlineIso: buildPhaseDeadline(cfg.actionTimerSeconds),
    helicopterArrivesDay: null,
    blackoutActive: false,
    pendingLoudSpawns: 0,
    turnOrderIds,
    activeTurnIndex: 0,
    activePlayerId: firstPlayerId,
    alphaTurnIndex: 0,
    activeAlphaId: null,
    tiles,
    players: playersMap,
    lootDeck,
    infectionDeck,
    eventDeck,
    activeEventId: null,
    activeEventSummaryTh: '',
    pendingTrade: null,
    defenseTiles: [],
    scapegoatQueue: [],
    activeScapegoatIndex: 0,
    foodPendingIds: [],
    panicAlertTriggered: false,
    activityFeed: pushActivity([], 1, 'info', summaryTh),
    lastEventId: nextEventId(`start_${roundMatchNumber}`),
    lastEventType: 'match_start',
    lastEventSummaryTh: summaryTh,
    victory: null,
    eloRecorded: false,
  };
}

export function evaluateOutbreakVictory(
  state: OutbreakGameState,
  isAfterFinalDay: boolean = false
): OutbreakVictoryResult | null {
  const allPlayers = state.turnOrderIds
    .map((id) => state.players[id])
    .filter((p): p is OutbreakPlayerState => Boolean(p));

  const escapedPlayers = allPlayers.filter((p) => p.escaped);
  const livingHumans = allPlayers.filter(
    (p) => !p.isAlphaZombie && !p.escaped && p.hp > 0
  );
  const alphaZombies = allPlayers.filter((p) => p.isAlphaZombie);

  // 1. Carrier Solo Win check (carrier alive or escaped and secretly infected >= 2 others)
  const winningCarrier = allPlayers.find(
    (p) =>
      p.infectionStatus === 'carrier' &&
      !p.isAlphaZombie &&
      p.hp > 0 &&
      p.carrierInfectedIds.length >= 2
  );
  if (winningCarrier && (isAfterFinalDay || livingHumans.length === 0 || state.escapeSeatsRemaining <= 0)) {
    return {
      winType: 'carrier',
      winnerIds: [winningCarrier.id],
      winnerNames: [winningCarrier.name],
      headlineTh: `พาหะไร้พ่ายชนะเดี่ยว! (${winningCarrier.name})`,
      detailTh: `${winningCarrier.name} แอบแพร่เชื้อให้เพื่อนสำเร็จ ${winningCarrier.carrierInfectedIds.length} คนโดยไม่มีใครจับได้!`,
    };
  }

  // 2. Immediate Escape Win once all escape seats are filled (or all remaining humans escaped)
  if (
    escapedPlayers.length > 0 &&
    (state.escapeSeatsRemaining <= 0 || livingHumans.length === 0)
  ) {
    return {
      winType: 'escape',
      winnerIds: escapedPlayers.map((p) => p.id),
      winnerNames: escapedPlayers.map((p) => p.name),
      headlineTh: `หลบหนีออกจากเขตกักกันสำเร็จ!`,
      detailTh: `ผู้รอดชีวิตที่หนีขึ้นรถ/เฮลิคอปเตอร์ทัน: ${escapedPlayers.map((p) => p.name).join(', ')}`,
    };
  }

  // 3. Zombie Win (no living humans left and nobody escaped)
  if (livingHumans.length === 0 && escapedPlayers.length === 0) {
    return {
      winType: 'zombie',
      winnerIds: alphaZombies.map((p) => p.id),
      winnerNames: alphaZombies.map((p) => p.name),
      headlineTh: 'ฝูงซอมบี้ยึดครองเขตกักกันทั้งหมด!',
      detailTh:
        alphaZombies.length > 0
          ? `มนุษย์ทุกคนล่มสลาย ฝ่าย Alpha Zombie (${alphaZombies.map((p) => p.name).join(', ')}) เป็นผู้ชนะ!`
          : 'ไม่มีผู้รอดชีวิตเหลืออยู่ในเขตกักกัน...',
    };
  }

  // 4. Final Day Survival Win (humans not infected/turned survive to end of final day)
  if (isAfterFinalDay) {
    const cleanSurvivors = [
      ...escapedPlayers,
      ...livingHumans.filter((p) => p.infectionStatus !== 'infected'),
    ];
    if (cleanSurvivors.length > 0) {
      return {
        winType: 'survival',
        winnerIds: cleanSurvivors.map((p) => p.id),
        winnerNames: cleanSurvivors.map((p) => p.name),
        headlineTh: `รอดชีวิตครบ ${state.maxDays} วัน! กองกำลังกู้ภัยมาถึงแล้ว`,
        detailTh: `ผู้รอดชีวิตที่ปลอดภัย: ${cleanSurvivors.map((p) => p.name).join(', ')}`,
      };
    }
    return {
      winType: 'zombie',
      winnerIds: alphaZombies.map((p) => p.id),
      winnerNames: alphaZombies.map((p) => p.name),
      headlineTh: 'เชื้อไวรัสกลืนกินทุกคนก่อนวันกู้ภัย!',
      detailTh: 'ผู้รอดชีวิตที่เหลือล้วนติดเชื้อระยะสุดท้าย ฝ่ายซอมบี้คว้าชัยชนะ',
    };
  }

  return null;
}
