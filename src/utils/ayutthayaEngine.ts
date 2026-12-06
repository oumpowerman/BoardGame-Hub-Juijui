// บุกเบิกอโยธยา (Ayutthaya: Golden Trade) — Core Rules Engine (Setup, Harvest, Monsoon Flood & Building)

import {
  AYUTTHAYA_RESOURCE_IDS,
  AYUTTHAYA_RESOURCES,
  AYUTTHAYA_TRADE_PORTS,
  AyutthayaGameState,
  AyutthayaMerchantState,
  AyutthayaResourceId,
} from '../data/ayutthayaData';
import {
  buildShuffledRoyalDecreeDeck,
  computeLongestCanalForPlayer,
  createSeededRng,
  generateAyutthayaBoard,
} from './ayutthayaMapTopology';
import {
  buyRoyalDecreeCard,
  canAffordAction,
  endAyutthayaTurn,
  executeBankOrPortTrade,
  executeNextAyutthayaBotStep,
  getPlayerTradeRates,
  playRoyalDecreeCard,
  PlayRoyalDecreePayload,
  proposePlayerTrade,
  respondToPlayerTrade,
} from './ayutthayaBotAndTrade';

export {
  buyRoyalDecreeCard,
  canAffordAction,
  endAyutthayaTurn,
  executeBankOrPortTrade,
  executeNextAyutthayaBotStep,
  getPlayerTradeRates,
  playRoyalDecreeCard,
  proposePlayerTrade,
  respondToPlayerTrade,
};
export type { PlayRoyalDecreePayload };

export interface AyutthayaPlayerInput {
  id: string;
  name: string;
}

export function createEmptyResources(): Record<AyutthayaResourceId, number> {
  return {
    rice: 0,
    teak: 0,
    silk: 0,
    brick: 0,
    spices: 0,
  };
}

export function getTotalResourceCount(
  resources: Record<AyutthayaResourceId, number>
): number {
  return (
    resources.rice +
    resources.teak +
    resources.silk +
    resources.brick +
    resources.spices
  );
}

function appendLog(logs: readonly string[], entry: string): string[] {
  return [...logs, entry].slice(-28);
}

export function buildDefaultLobbyAyutthayaState(
  roundNumber: number = 1,
  mapSeed: number = 1656099
): AyutthayaGameState {
  const board = generateAyutthayaBoard(mapSeed);
  const rng = createSeededRng(mapSeed + 77);
  return {
    roundNumber,
    targetPrestige: 10,
    mapSeed,
    subPhase: 'setup_village',
    turnNumber: 1,
    turnOrderIds: [],
    activePlayerId: '',
    setupSequencePlayerIds: [],
    setupStepIndex: 0,
    setupLastVillageVertexId: null,
    lastDice: null,
    decreePlayedThisTurn: false,
    freeCanalsRemaining: 0,
    hexes: board.hexes,
    vertices: board.vertices,
    edges: board.edges,
    decreeDeck: buildShuffledRoyalDecreeDeck(rng),
    merchants: {},
    longestCanalOwnerId: null,
    largestPatrolOwnerId: null,
    pendingTradeOffer: null,
    winnerId: null,
    winnerName: null,
    eloRecorded: false,
    actionLog: ['เตรียมพร้อมเปิดศึกการค้าแห่งลุ่มน้ำเจ้าพระยา'],
    lastEventId: `lobby_${roundNumber}_${mapSeed}`,
    lastEventSummaryTh: 'รอเจ้าสัวพร้อมหน้าเพื่อเริ่มบุกเบิกอโยธยา',
  };
}

export function createInitialAyutthayaMatchState(
  players: readonly AyutthayaPlayerInput[],
  mapSeed: number = Date.now(),
  roundNumber: number = 1,
  targetPrestige: number = 10
): AyutthayaGameState {
  const board = generateAyutthayaBoard(mapSeed);
  const rng = createSeededRng(mapSeed + 101);
  const turnOrderIds = players.map((p) => p.id);
  const setupSequencePlayerIds = [
    ...turnOrderIds,
    ...[...turnOrderIds].reverse(),
  ];

  const merchants: Record<string, AyutthayaMerchantState> = {};
  players.forEach((p, idx) => {
    merchants[p.id] = {
      playerId: p.id,
      playerName: p.name,
      colorIndex: idx % 4,
      resources: createEmptyResources(),
      decreeHand: [],
      playedPatrolCount: 0,
      longestCanalLength: 0,
      villageCount: 0,
      citadelCount: 0,
      publicPrestige: 0,
      totalPrestige: 0,
      pendingDiscardCount: 0,
    };
  });

  const firstPlayerId = setupSequencePlayerIds[0] ?? '';
  const firstPlayerName = merchants[firstPlayerId]?.playerName ?? 'เจ้าสัว';

  return {
    roundNumber,
    targetPrestige,
    mapSeed,
    subPhase: 'setup_village',
    turnNumber: 1,
    turnOrderIds,
    activePlayerId: firstPlayerId,
    setupSequencePlayerIds,
    setupStepIndex: 0,
    setupLastVillageVertexId: null,
    lastDice: null,
    decreePlayedThisTurn: false,
    freeCanalsRemaining: 0,
    hexes: board.hexes,
    vertices: board.vertices,
    edges: board.edges,
    decreeDeck: buildShuffledRoyalDecreeDeck(rng),
    merchants,
    longestCanalOwnerId: null,
    largestPatrolOwnerId: null,
    pendingTradeOffer: null,
    winnerId: null,
    winnerName: null,
    eloRecorded: false,
    actionLog: [
      `เริ่มศึกบุกเบิกอโยธยา รอบที่ ${roundNumber}! ให้ ${firstPlayerName} เลือกจุดตั้งหมู่บ้านแรก`,
    ],
    lastEventId: `start_${roundNumber}_${mapSeed}`,
    lastEventSummaryTh: `เริ่มช่วงก่อตั้งอโยธยา! ตาของ ${firstPlayerName} วางเรือนแพ/หมู่บ้านแห่งแรก`,
  };
}

export function getValidSetupVillageVertices(state: AyutthayaGameState): number[] {
  return state.vertices
    .filter((v) => v.building === null && v.neighborVertexIds.every((nId) => state.vertices[nId]?.building === null))
    .map((v) => v.id);
}

export function getValidSetupCanalEdges(state: AyutthayaGameState): number[] {
  const anchorVertexId = state.setupLastVillageVertexId;
  if (anchorVertexId === null) return [];
  const vertex = state.vertices[anchorVertexId];
  return vertex ? vertex.incidentEdgeIds.filter((edgeId) => state.edges[edgeId]?.ownerId === null) : [];
}

export function getValidBuildCanalEdges(state: AyutthayaGameState, playerId: string): number[] {
  return state.edges
    .filter((edge) => {
      if (edge.ownerId !== null) return false;
      const connectsAtVertex = (vId: number): boolean => {
        const v = state.vertices[vId];
        if (!v) return false;
        if (v.ownerId === playerId) return true;
        if (v.ownerId !== null && v.ownerId !== playerId) return false;
        return v.incidentEdgeIds.some((eId) => state.edges[eId]?.ownerId === playerId);
      };
      return connectsAtVertex(edge.v1) || connectsAtVertex(edge.v2);
    })
    .map((e) => e.id);
}

export function getValidBuildVillageVertices(state: AyutthayaGameState, playerId: string): number[] {
  return state.vertices
    .filter(
      (v) =>
        v.building === null &&
        v.neighborVertexIds.every((nId) => state.vertices[nId]?.building === null) &&
        v.incidentEdgeIds.some((eId) => state.edges[eId]?.ownerId === playerId)
    )
    .map((v) => v.id);
}

export function getValidUpgradeCitadelVertices(state: AyutthayaGameState, playerId: string): number[] {
  return state.vertices.filter((v) => v.ownerId === playerId && v.building === 'village').map((v) => v.id);
}

export function recomputeAwardsAndPrestige(
  state: AyutthayaGameState
): AyutthayaGameState {
  const nextMerchants: Record<string, AyutthayaMerchantState> = {};

  for (const pid of state.turnOrderIds) {
    const m = state.merchants[pid];
    if (!m) continue;
    const villageCount = state.vertices.filter(
      (v) => v.ownerId === pid && v.building === 'village'
    ).length;
    const citadelCount = state.vertices.filter(
      (v) => v.ownerId === pid && v.building === 'citadel'
    ).length;
    const longestCanalLength = computeLongestCanalForPlayer(
      pid,
      state.vertices,
      state.edges
    );
    nextMerchants[pid] = {
      ...m,
      villageCount,
      citadelCount,
      longestCanalLength,
    };
  }

  let longestCanalOwnerId = state.longestCanalOwnerId;
  const currentCanalBest =
    longestCanalOwnerId && nextMerchants[longestCanalOwnerId]
      ? nextMerchants[longestCanalOwnerId].longestCanalLength
      : 4;
  if (longestCanalOwnerId && currentCanalBest < 5) {
    longestCanalOwnerId = null;
  }

  let bestCanalLen = longestCanalOwnerId ? currentCanalBest : 4;
  for (const pid of state.turnOrderIds) {
    const len = nextMerchants[pid]?.longestCanalLength ?? 0;
    if (len >= 5 && len > bestCanalLen) {
      bestCanalLen = len;
      longestCanalOwnerId = pid;
    }
  }

  let largestPatrolOwnerId = state.largestPatrolOwnerId;
  const currentPatrolBest =
    largestPatrolOwnerId && nextMerchants[largestPatrolOwnerId]
      ? nextMerchants[largestPatrolOwnerId].playedPatrolCount
      : 2;

  let bestPatrolCount = largestPatrolOwnerId ? currentPatrolBest : 2;
  for (const pid of state.turnOrderIds) {
    const count = nextMerchants[pid]?.playedPatrolCount ?? 0;
    if (count >= 3 && count > bestPatrolCount) {
      bestPatrolCount = count;
      largestPatrolOwnerId = pid;
    }
  }

  for (const pid of state.turnOrderIds) {
    const m = nextMerchants[pid];
    if (!m) continue;
    const buildingPoints = m.villageCount * 1 + m.citadelCount * 2;
    const canalAwardBonus = longestCanalOwnerId === pid ? 2 : 0;
    const patrolAwardBonus = largestPatrolOwnerId === pid ? 2 : 0;
    const heritageCards = m.decreeHand.filter(
      (c) => c.type === 'heritage_temple'
    ).length;

    const publicPrestige =
      buildingPoints + canalAwardBonus + patrolAwardBonus;
    const totalPrestige = publicPrestige + heritageCards;

    nextMerchants[pid] = {
      ...m,
      publicPrestige,
      totalPrestige,
    };
  }

  let subPhase = state.subPhase;
  let winnerId = state.winnerId;
  let winnerName = state.winnerName;
  let actionLog = state.actionLog;
  let lastEventId = state.lastEventId;
  let lastEventSummaryTh = state.lastEventSummaryTh;

  const candidates = [
    state.activePlayerId,
    ...state.turnOrderIds.filter((id) => id !== state.activePlayerId),
  ];
  for (const pid of candidates) {
    const m = nextMerchants[pid];
    if (m && m.totalPrestige >= state.targetPrestige && !winnerId) {
      winnerId = pid;
      winnerName = m.playerName;
      subPhase = 'finished';
      lastEventId = `win_${pid}_${Date.now()}`;
      lastEventSummaryTh = `ขอสดุดี "${m.playerName}" บรรลุ ${m.totalPrestige} คะแนนบารมี ขึ้นแท่นเจ้าสัวเอกแห่งอโยธยา!`;
      actionLog = appendLog(actionLog, `🏆 ${lastEventSummaryTh}`);
      break;
    }
  }

  return {
    ...state,
    subPhase,
    merchants: nextMerchants,
    longestCanalOwnerId,
    largestPatrolOwnerId,
    winnerId,
    winnerName,
    actionLog,
    lastEventId,
    lastEventSummaryTh,
  };
}

export function placeSetupVillage(
  state: AyutthayaGameState,
  playerId: string,
  vertexId: number
): AyutthayaGameState {
  if (state.subPhase !== 'setup_village' || state.activePlayerId !== playerId) {
    return state;
  }
  const validVertices = getValidSetupVillageVertices(state);
  if (!validVertices.includes(vertexId)) return state;

  const merchant = state.merchants[playerId];
  if (!merchant) return state;

  const nextVertices = state.vertices.map((v) =>
    v.id === vertexId
      ? { ...v, ownerId: playerId, building: 'village' as const }
      : v
  );

  const isSecondRound = state.setupStepIndex >= state.turnOrderIds.length;
  const nextResources = { ...merchant.resources };
  const harvestedLabels: string[] = [];

  if (isSecondRound) {
    const vertex = state.vertices[vertexId];
    for (const hexId of vertex.adjacentHexIds) {
      const hex = state.hexes[hexId];
      if (hex && hex.terrain !== 'floodplain') {
        nextResources[hex.terrain] += 1;
        harvestedLabels.push(AYUTTHAYA_RESOURCES[hex.terrain].nameTh);
      }
    }
  }

  const harvestNote =
    harvestedLabels.length > 0
      ? ` และรับทรัพยากรเริ่มต้น (${harvestedLabels.join(', ')})`
      : '';
  const summary = `${merchant.playerName} ก่อตั้งเรือนแพ/หมู่บ้าน${harvestNote} — เลือกขุดคลองเชื่อมต่อ 1 เส้น`;

  const updated: AyutthayaGameState = {
    ...state,
    subPhase: 'setup_canal',
    setupLastVillageVertexId: vertexId,
    vertices: nextVertices,
    merchants: {
      ...state.merchants,
      [playerId]: { ...merchant, resources: nextResources },
    },
    actionLog: appendLog(state.actionLog, `🏡 ${summary}`),
    lastEventId: `setup_v_${state.setupStepIndex}_${vertexId}`,
    lastEventSummaryTh: summary,
  };

  return recomputeAwardsAndPrestige(updated);
}

export function placeSetupCanal(
  state: AyutthayaGameState,
  playerId: string,
  edgeId: number
): AyutthayaGameState {
  if (state.subPhase !== 'setup_canal' || state.activePlayerId !== playerId) {
    return state;
  }
  const validEdges = getValidSetupCanalEdges(state);
  if (!validEdges.includes(edgeId)) return state;

  const merchant = state.merchants[playerId];
  if (!merchant) return state;

  const nextEdges = state.edges.map((e) =>
    e.id === edgeId ? { ...e, ownerId: playerId } : e
  );

  const nextStepIndex = state.setupStepIndex + 1;
  const isSetupFinished =
    nextStepIndex >= state.setupSequencePlayerIds.length;

  const nextActivePlayerId = isSetupFinished
    ? state.turnOrderIds[0] ?? playerId
    : state.setupSequencePlayerIds[nextStepIndex] ?? playerId;
  const nextActiveName =
    state.merchants[nextActivePlayerId]?.playerName ?? 'เจ้าสัว';

  const summary = isSetupFinished
    ? `${merchant.playerName} ขุดคลองเริ่มต้นเสร็จสิ้น! เข้าสู่เทิร์นที่ 1 ของ ${nextActiveName} (ทอยลูกเต๋า)`
    : `${merchant.playerName} ขุดคลองเชื่อมต่อเรียบร้อย — ตาต่อไปให้ ${nextActiveName} ตั้งเรือนแพ`;

  const updated: AyutthayaGameState = {
    ...state,
    subPhase: isSetupFinished ? 'roll_phase' : 'setup_village',
    activePlayerId: nextActivePlayerId,
    setupStepIndex: nextStepIndex,
    setupLastVillageVertexId: null,
    edges: nextEdges,
    actionLog: appendLog(state.actionLog, `🛶 ${summary}`),
    lastEventId: `setup_e_${state.setupStepIndex}_${edgeId}`,
    lastEventSummaryTh: summary,
  };

  return recomputeAwardsAndPrestige(updated);
}

export function rollAyutthayaDice(
  state: AyutthayaGameState,
  playerId: string,
  rng: () => number = Math.random,
  forcedDice?: [number, number]
): AyutthayaGameState {
  if (state.subPhase !== 'roll_phase' || state.activePlayerId !== playerId) {
    return state;
  }

  const d1 = forcedDice ? forcedDice[0] : Math.floor(rng() * 6) + 1;
  const d2 = forcedDice ? forcedDice[1] : Math.floor(rng() * 6) + 1;
  const sum = d1 + d2;
  const rollerName = state.merchants[playerId]?.playerName ?? 'เจ้าสัว';

  if (sum === 7) {
    const nextMerchants: Record<string, AyutthayaMerchantState> = {};
    let anyoneNeedsDiscard = false;

    for (const pid of state.turnOrderIds) {
      const m = state.merchants[pid];
      if (!m) continue;
      const total = getTotalResourceCount(m.resources);
      const pendingDiscardCount = total > 7 ? Math.floor(total / 2) : 0;
      if (pendingDiscardCount > 0) anyoneNeedsDiscard = true;
      nextMerchants[pid] = { ...m, pendingDiscardCount };
    }

    const summary = anyoneNeedsDiscard
      ? `${rollerName} ทอยได้ 7! พายุน้ำหลากพัดถล่มลุ่มน้ำเจ้าพระยา เจ้าสัวที่ถือการ์ดเกิน 7 ใบต้องสละทรัพยากรครึ่งหนึ่ง`
      : `${rollerName} ทอยได้ 7! พายุน้ำหลากพัดถล่มลุ่มน้ำเจ้าพระยา เลือกช่องย้ายพายุน้ำหลากเพื่อสกัดการผลิตและริบทรัพยากร`;

    return {
      ...state,
      subPhase: anyoneNeedsDiscard ? 'monsoon_discard' : 'monsoon_move',
      lastDice: [d1, d2],
      merchants: nextMerchants,
      actionLog: appendLog(state.actionLog, `🌊 ${summary}`),
      lastEventId: `roll7_${state.turnNumber}_${Date.now()}`,
      lastEventSummaryTh: summary,
    };
  }

  const nextMerchants: Record<string, AyutthayaMerchantState> = {};
  for (const pid of state.turnOrderIds) {
    const m = state.merchants[pid];
    if (m) nextMerchants[pid] = { ...m, resources: { ...m.resources } };
  }

  const gainByPlayer: Record<string, string[]> = {};

  for (const hex of state.hexes) {
    if (
      hex.numberToken !== sum ||
      hex.hasMonsoon ||
      hex.terrain === 'floodplain'
    ) {
      continue;
    }
    const resId = hex.terrain;
    for (const vId of hex.vertexIds) {
      const vertex = state.vertices[vId];
      if (!vertex || !vertex.ownerId || !vertex.building) continue;
      const m = nextMerchants[vertex.ownerId];
      if (!m) continue;
      const yieldCount = vertex.building === 'citadel' ? 2 : 1;
      m.resources[resId] += yieldCount;
      if (!gainByPlayer[vertex.ownerId]) gainByPlayer[vertex.ownerId] = [];
      gainByPlayer[vertex.ownerId].push(
        `${AYUTTHAYA_RESOURCES[resId].nameTh} +${yieldCount}`
      );
    }
  }

  const harvestParts = Object.entries(gainByPlayer).map(([pid, items]) => {
    const name = nextMerchants[pid]?.playerName ?? 'เจ้าสัว';
    return `${name} ได้รับ ${items.join(', ')}`;
  });

  const harvestSummary =
    harvestParts.length > 0
      ? harvestParts.join(' · ')
      : 'ไม่มีหัวเมืองใดเก็บเกี่ยวผลผลิตในรอบนี้';

  const summary = `${rollerName} ทอยได้ ${d1} + ${d2} = ${sum} (${harvestSummary})`;

  return {
    ...state,
    subPhase: 'action_phase',
    lastDice: [d1, d2],
    merchants: nextMerchants,
    actionLog: appendLog(state.actionLog, `🎲 ${summary}`),
    lastEventId: `roll_${state.turnNumber}_${sum}_${Date.now()}`,
    lastEventSummaryTh: summary,
  };
}

export function submitMonsoonDiscard(
  state: AyutthayaGameState,
  playerId: string,
  discardSelection: Record<AyutthayaResourceId, number>
): AyutthayaGameState {
  if (state.subPhase !== 'monsoon_discard') return state;
  const merchant = state.merchants[playerId];
  if (!merchant || merchant.pendingDiscardCount <= 0) return state;

  let totalSelected = 0;
  for (const res of AYUTTHAYA_RESOURCE_IDS) {
    const count = Math.max(0, Math.floor(discardSelection[res] ?? 0));
    if (count > merchant.resources[res]) return state;
    totalSelected += count;
  }

  if (totalSelected !== merchant.pendingDiscardCount) return state;

  const nextResources = { ...merchant.resources };
  for (const res of AYUTTHAYA_RESOURCE_IDS) {
    nextResources[res] -= Math.max(0, Math.floor(discardSelection[res] ?? 0));
  }

  const nextMerchants: Record<string, AyutthayaMerchantState> = {
    ...state.merchants,
    [playerId]: {
      ...merchant,
      resources: nextResources,
      pendingDiscardCount: 0,
    },
  };

  const anyStillPending = state.turnOrderIds.some(
    (pid) => (nextMerchants[pid]?.pendingDiscardCount ?? 0) > 0
  );

  const activeName =
    nextMerchants[state.activePlayerId]?.playerName ?? 'เจ้าสัว';
  const summary = anyStillPending
    ? `${merchant.playerName} สละทรัพยากรจากพายุน้ำหลาก ${totalSelected} ใบแล้ว`
    : `ทุกเจ้าสัวสละทรัพยากรครบแล้ว — ให้ ${activeName} เลือกช่องย้ายพายุน้ำหลาก`;

  return {
    ...state,
    subPhase: anyStillPending ? 'monsoon_discard' : 'monsoon_move',
    merchants: nextMerchants,
    actionLog: appendLog(state.actionLog, `🌊 ${summary}`),
    lastEventId: `discard_${playerId}_${Date.now()}`,
    lastEventSummaryTh: summary,
  };
}

export function getMonsoonStealCandidates(
  state: AyutthayaGameState,
  actingPlayerId: string,
  targetHexId: number
): string[] {
  const hex = state.hexes[targetHexId];
  if (!hex) return [];
  const candidateIds = new Set<string>();
  for (const vId of hex.vertexIds) {
    const v = state.vertices[vId];
    if (v && v.ownerId && v.ownerId !== actingPlayerId) {
      const m = state.merchants[v.ownerId];
      if (m && getTotalResourceCount(m.resources) > 0) {
        candidateIds.add(v.ownerId);
      }
    }
  }
  return Array.from(candidateIds);
}

export function moveMonsoonAndSteal(
  state: AyutthayaGameState,
  playerId: string,
  targetHexId: number,
  victimPlayerId?: string,
  rng: () => number = Math.random
): AyutthayaGameState {
  if (state.subPhase !== 'monsoon_move' || state.activePlayerId !== playerId) {
    return state;
  }
  const targetHex = state.hexes[targetHexId];
  if (!targetHex || targetHex.hasMonsoon) return state;

  const actor = state.merchants[playerId];
  if (!actor) return state;

  const nextHexes = state.hexes.map((h) => ({
    ...h,
    hasMonsoon: h.id === targetHexId,
  }));

  const candidates = getMonsoonStealCandidates(state, playerId, targetHexId);
  const chosenVictimId =
    victimPlayerId && candidates.includes(victimPlayerId)
      ? victimPlayerId
      : candidates[0] ?? null;

  const nextMerchants = { ...state.merchants };
  let stealText = '';

  if (chosenVictimId && nextMerchants[chosenVictimId]) {
    const victim = nextMerchants[chosenVictimId];
    const pool: AyutthayaResourceId[] = [];
    for (const res of AYUTTHAYA_RESOURCE_IDS) {
      for (let i = 0; i < victim.resources[res]; i += 1) {
        pool.push(res);
      }
    }
    if (pool.length > 0) {
      const stolenRes = pool[Math.floor(rng() * pool.length)];
      nextMerchants[chosenVictimId] = {
        ...victim,
        resources: {
          ...victim.resources,
          [stolenRes]: victim.resources[stolenRes] - 1,
        },
      };
      nextMerchants[playerId] = {
        ...actor,
        resources: {
          ...actor.resources,
          [stolenRes]: actor.resources[stolenRes] + 1,
        },
      };
      stealText = ` และริบ ${AYUTTHAYA_RESOURCES[stolenRes].nameTh} 1 ใบจาก ${victim.playerName}`;
    }
  }

  const terrainName =
    targetHex.terrain === 'floodplain'
      ? 'พื้นที่น้ำหลาก'
      : AYUTTHAYA_RESOURCES[targetHex.terrain].sourceLabelTh;
  const summary = `${actor.playerName} เคลื่อนพายุน้ำหลากไปสกัด ${terrainName}${
    targetHex.numberToken ? ` (เลข ${targetHex.numberToken})` : ''
  }${stealText}`;

  return {
    ...state,
    subPhase: 'action_phase',
    hexes: nextHexes,
    merchants: nextMerchants,
    actionLog: appendLog(state.actionLog, `🌊 ${summary}`),
    lastEventId: `monsoon_move_${targetHexId}_${Date.now()}`,
    lastEventSummaryTh: summary,
  };
}

export function buildAyutthayaCanal(
  state: AyutthayaGameState,
  playerId: string,
  edgeId: number
): AyutthayaGameState {
  if (state.subPhase !== 'action_phase' || state.activePlayerId !== playerId) return state;
  const merchant = state.merchants[playerId];
  if (!merchant || !canAffordAction(merchant.resources, 'canal', state.freeCanalsRemaining)) return state;
  if (!getValidBuildCanalEdges(state, playerId).includes(edgeId)) return state;

  const usingFree = state.freeCanalsRemaining > 0;
  const nextResources = usingFree
    ? { ...merchant.resources }
    : { ...merchant.resources, teak: merchant.resources.teak - 1, brick: merchant.resources.brick - 1 };
  const nextEdges = state.edges.map((e) => (e.id === edgeId ? { ...e, ownerId: playerId } : e));
  const summary = usingFree
    ? `${merchant.playerName} ใช้สิทธิ์ขุดคลองลัดฟรี (เหลือสิทธิ์ฟรี ${state.freeCanalsRemaining - 1} เส้น)`
    : `${merchant.playerName} ขุดคลอง/ทางเกวียนขยายเส้นทางค้าขาย`;

  return recomputeAwardsAndPrestige({
    ...state,
    freeCanalsRemaining: usingFree ? state.freeCanalsRemaining - 1 : state.freeCanalsRemaining,
    edges: nextEdges,
    merchants: { ...state.merchants, [playerId]: { ...merchant, resources: nextResources } },
    actionLog: appendLog(state.actionLog, `🛶 ${summary}`),
    lastEventId: `canal_${edgeId}_${Date.now()}`,
    lastEventSummaryTh: summary,
  });
}

export function buildAyutthayaVillage(
  state: AyutthayaGameState,
  playerId: string,
  vertexId: number
): AyutthayaGameState {
  if (state.subPhase !== 'action_phase' || state.activePlayerId !== playerId) return state;
  const merchant = state.merchants[playerId];
  if (!merchant || !canAffordAction(merchant.resources, 'village')) return state;
  if (!getValidBuildVillageVertices(state, playerId).includes(vertexId)) return state;

  const nextResources = {
    ...merchant.resources,
    rice: merchant.resources.rice - 1,
    teak: merchant.resources.teak - 1,
    silk: merchant.resources.silk - 1,
    brick: merchant.resources.brick - 1,
  };
  const nextVertices = state.vertices.map((v) =>
    v.id === vertexId ? { ...v, ownerId: playerId, building: 'village' as const } : v
  );
  const port = state.vertices[vertexId]?.portId
    ? AYUTTHAYA_TRADE_PORTS.find((p) => p.id === state.vertices[vertexId].portId)
    : null;
  const summary = `${merchant.playerName} สร้างเรือนแพ/หมู่บ้านแห่งใหม่ (+1 คะแนนบารมี)${port ? ` และเปิดสิทธิ์ ${port.nameTh}!` : ''}`;

  return recomputeAwardsAndPrestige({
    ...state,
    vertices: nextVertices,
    merchants: { ...state.merchants, [playerId]: { ...merchant, resources: nextResources } },
    actionLog: appendLog(state.actionLog, `🏡 ${summary}`),
    lastEventId: `village_${vertexId}_${Date.now()}`,
    lastEventSummaryTh: summary,
  });
}

export function upgradeAyutthayaCitadel(
  state: AyutthayaGameState,
  playerId: string,
  vertexId: number
): AyutthayaGameState {
  if (state.subPhase !== 'action_phase' || state.activePlayerId !== playerId) return state;
  const merchant = state.merchants[playerId];
  if (!merchant || !canAffordAction(merchant.resources, 'citadel')) return state;
  if (!getValidUpgradeCitadelVertices(state, playerId).includes(vertexId)) return state;

  const nextResources = {
    ...merchant.resources,
    rice: merchant.resources.rice - 2,
    spices: merchant.resources.spices - 3,
  };
  const nextVertices = state.vertices.map((v) =>
    v.id === vertexId ? { ...v, ownerId: playerId, building: 'citadel' as const } : v
  );
  const summary = `${merchant.playerName} อัปเกรดเรือนแพขึ้นเป็น เมืองท่า/ป้อมปราการ (+2 คะแนนบารมี เก็บเกี่ยว 2 เท่า!)`;

  return recomputeAwardsAndPrestige({
    ...state,
    vertices: nextVertices,
    merchants: { ...state.merchants, [playerId]: { ...merchant, resources: nextResources } },
    actionLog: appendLog(state.actionLog, `🏯 ${summary}`),
    lastEventId: `citadel_${vertexId}_${Date.now()}`,
    lastEventSummaryTh: summary,
  });
}

