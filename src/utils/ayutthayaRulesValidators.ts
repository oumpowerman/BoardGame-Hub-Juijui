// บุกเบิกอโยธยา (Ayutthaya: Golden Trade) — Resource Counters, Placement Validators, Monsoon Targets & Prestige Calculator

import {
  AyutthayaGameState,
  AyutthayaMerchantState,
  AyutthayaResourceId,
} from '../data/ayutthayaData';
import { computeLongestCanalForPlayer } from './ayutthayaMapTopology';

let ayutthayaEventNonce = 0;

export function createAyutthayaEventId(prefix: string): string {
  ayutthayaEventNonce = (ayutthayaEventNonce + 1) % 1000000;
  return `${prefix}_${Date.now()}_${ayutthayaEventNonce}`;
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

export function getValidSetupVillageVertices(
  state: AyutthayaGameState
): number[] {
  return state.vertices
    .filter(
      (v) =>
        v.building === null &&
        v.neighborVertexIds.every((nId) => state.vertices[nId]?.building === null)
    )
    .map((v) => v.id);
}

export function getValidSetupCanalEdges(state: AyutthayaGameState): number[] {
  const anchorVertexId = state.setupLastVillageVertexId;
  if (anchorVertexId === null) return [];
  const vertex = state.vertices[anchorVertexId];
  return vertex
    ? vertex.incidentEdgeIds.filter(
        (edgeId) => state.edges[edgeId]?.ownerId === null
      )
    : [];
}

export function getValidBuildCanalEdges(
  state: AyutthayaGameState,
  playerId: string
): number[] {
  return state.edges
    .filter((edge) => {
      if (edge.ownerId !== null) return false;
      const connectsAtVertex = (vId: number): boolean => {
        const v = state.vertices[vId];
        if (!v) return false;
        if (v.ownerId === playerId) return true;
        if (v.ownerId !== null && v.ownerId !== playerId) return false;
        return v.incidentEdgeIds.some(
          (eId) => state.edges[eId]?.ownerId === playerId
        );
      };
      return connectsAtVertex(edge.v1) || connectsAtVertex(edge.v2);
    })
    .map((e) => e.id);
}

export function getValidBuildVillageVertices(
  state: AyutthayaGameState,
  playerId: string
): number[] {
  return state.vertices
    .filter(
      (v) =>
        v.building === null &&
        v.neighborVertexIds.every(
          (nId) => state.vertices[nId]?.building === null
        ) &&
        v.incidentEdgeIds.some(
          (eId) => state.edges[eId]?.ownerId === playerId
        )
    )
    .map((v) => v.id);
}

export function getValidUpgradeCitadelVertices(
  state: AyutthayaGameState,
  playerId: string
): number[] {
  return state.vertices
    .filter((v) => v.ownerId === playerId && v.building === 'village')
    .map((v) => v.id);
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
  const canalLengths = state.turnOrderIds.map((pid) => ({
    pid,
    len: nextMerchants[pid]?.longestCanalLength ?? 0,
  }));
  const maxCanalLen = canalLengths.reduce(
    (best, item) => Math.max(best, item.len),
    0
  );
  if (maxCanalLen < 5) {
    longestCanalOwnerId = null;
  } else {
    const currentOwnerLen = longestCanalOwnerId
      ? (nextMerchants[longestCanalOwnerId]?.longestCanalLength ?? 0)
      : 0;
    const topCanalPlayers = canalLengths.filter(
      (item) => item.len === maxCanalLen
    );
    if (longestCanalOwnerId && currentOwnerLen === maxCanalLen) {
      // Current holder remains tied for or strictly ahead at the top -> retains award
    } else if (topCanalPlayers.length === 1) {
      longestCanalOwnerId = topCanalPlayers[0].pid;
    } else {
      // Previous holder lost ownership and 2+ challengers tie -> nobody holds Longest Canal
      longestCanalOwnerId = null;
    }
  }

  let largestPatrolOwnerId = state.largestPatrolOwnerId;
  const patrolCounts = state.turnOrderIds.map((pid) => ({
    pid,
    count: nextMerchants[pid]?.playedPatrolCount ?? 0,
  }));
  const maxPatrolCount = patrolCounts.reduce(
    (best, item) => Math.max(best, item.count),
    0
  );
  if (maxPatrolCount < 3) {
    largestPatrolOwnerId = null;
  } else {
    const currentPatrolLen = largestPatrolOwnerId
      ? (nextMerchants[largestPatrolOwnerId]?.playedPatrolCount ?? 0)
      : 0;
    const topPatrolPlayers = patrolCounts.filter(
      (item) => item.count === maxPatrolCount
    );
    if (largestPatrolOwnerId && currentPatrolLen === maxPatrolCount) {
      // Current holder remains tied or ahead
    } else if (topPatrolPlayers.length === 1) {
      largestPatrolOwnerId = topPatrolPlayers[0].pid;
    } else {
      largestPatrolOwnerId = null;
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
      lastEventId = createAyutthayaEventId(`win_${pid}`);
      lastEventSummaryTh = `ขอสดุดี "${m.playerName}" บรรลุ ${m.totalPrestige} คะแนนบารมี ขึ้นแท่นเจ้าสัวเอกแห่งอโยธยา!`;
      actionLog = [...actionLog, `🏆 ${lastEventSummaryTh}`].slice(-28);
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
