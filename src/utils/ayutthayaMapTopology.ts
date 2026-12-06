// Mathematical 19-Hex Chao Phraya Island Grid (54 Vertices, 72 Edges, 9 Ports) + Longest Canal DFS

import {
  AYUTTHAYA_DECREE_META,
  AYUTTHAYA_DECREE_META as DECREE_META,
  AYUTTHAYA_TRADE_PORTS,
  AyutthayaDecreeType,
  AyutthayaEdge,
  AyutthayaHexTile,
  AyutthayaTerrainId,
  AyutthayaVertex,
  STANDARD_NUMBER_TOKENS,
  STANDARD_TERRAIN_POOL,
} from '../data/ayutthayaData';

export const HEX_RADIUS = 56;
const SQRT3 = Math.sqrt(3);

// 19 canonical axial coordinates (q, r) forming the 3-4-5-4-3 island
export const CHAO_PHRAYA_AXIAL_COORDS: ReadonlyArray<
  readonly [number, number]
> = [
  // Row r = -2 (3 hexes)
  [0, -2],
  [1, -2],
  [2, -2],
  // Row r = -1 (4 hexes)
  [-1, -1],
  [0, -1],
  [1, -1],
  [2, -1],
  // Row r = 0 (5 hexes)
  [-2, 0],
  [-1, 0],
  [0, 0],
  [1, 0],
  [2, 0],
  // Row r = 1 (4 hexes)
  [-2, 1],
  [-1, 1],
  [0, 1],
  [1, 1],
  // Row r = 2 (3 hexes)
  [-2, 2],
  [-1, 2],
  [0, 2],
] as const;

export function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffleWithRng<T>(
  items: readonly T[],
  rng: () => number
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildShuffledRoyalDecreeDeck(
  rng: () => number = Math.random
): AyutthayaDecreeType[] {
  const deck: AyutthayaDecreeType[] = [];
  (Object.keys(AYUTTHAYA_DECREE_META) as AyutthayaDecreeType[]).forEach(
    (type) => {
      const copies = DECREE_META[type].deckCopies;
      for (let i = 0; i < copies; i += 1) {
        deck.push(type);
      }
    }
  );
  return shuffleWithRng(deck, rng);
}

export interface GeneratedAyutthayaBoard {
  hexes: AyutthayaHexTile[];
  vertices: AyutthayaVertex[];
  edges: AyutthayaEdge[];
}

export function generateAyutthayaBoard(
  seed: number = Date.now()
): GeneratedAyutthayaBoard {
  const rng = createSeededRng(seed);
  const shuffledTerrains: AyutthayaTerrainId[] = shuffleWithRng(
    STANDARD_TERRAIN_POOL,
    rng
  );
  const shuffledNumbers: number[] = shuffleWithRng(
    STANDARD_NUMBER_TOKENS,
    rng
  );

  const vertexKeyToId = new Map<string, number>();
  const vertices: AyutthayaVertex[] = [];
  const edgeKeyToId = new Map<string, number>();
  const edges: AyutthayaEdge[] = [];
  const hexes: AyutthayaHexTile[] = [];

  const getOrCreateVertex = (x: number, y: number, hexId: number): number => {
    const key = `${Math.round(x * 10)},${Math.round(y * 10)}`;
    const existingId = vertexKeyToId.get(key);
    if (existingId !== undefined) {
      const v = vertices[existingId];
      if (!v.adjacentHexIds.includes(hexId)) {
        v.adjacentHexIds.push(hexId);
      }
      return existingId;
    }
    const newId = vertices.length;
    vertexKeyToId.set(key, newId);
    vertices.push({
      id: newId,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      adjacentHexIds: [hexId],
      neighborVertexIds: [],
      incidentEdgeIds: [],
      ownerId: null,
      building: null,
      portId: null,
    });
    return newId;
  };

  const getOrCreateEdge = (vA: number, vB: number): number => {
    const v1 = Math.min(vA, vB);
    const v2 = Math.max(vA, vB);
    const key = `${v1}_${v2}`;
    const existingId = edgeKeyToId.get(key);
    if (existingId !== undefined) return existingId;

    const vert1 = vertices[v1];
    const vert2 = vertices[v2];
    const newEdgeId = edges.length;
    edgeKeyToId.set(key, newEdgeId);
    edges.push({
      id: newEdgeId,
      v1,
      v2,
      x1: vert1.x,
      y1: vert1.y,
      x2: vert2.x,
      y2: vert2.y,
      mx: Number(((vert1.x + vert2.x) / 2).toFixed(2)),
      my: Number(((vert1.y + vert2.y) / 2).toFixed(2)),
      ownerId: null,
    });

    if (!vert1.neighborVertexIds.includes(v2)) {
      vert1.neighborVertexIds.push(v2);
    }
    if (!vert2.neighborVertexIds.includes(v1)) {
      vert2.neighborVertexIds.push(v1);
    }
    if (!vert1.incidentEdgeIds.includes(newEdgeId)) {
      vert1.incidentEdgeIds.push(newEdgeId);
    }
    if (!vert2.incidentEdgeIds.includes(newEdgeId)) {
      vert2.incidentEdgeIds.push(newEdgeId);
    }
    return newEdgeId;
  };

  let numberCursor = 0;

  CHAO_PHRAYA_AXIAL_COORDS.forEach(([q, r], hexId) => {
    // Pointy-top axial-to-pixel conversion centered at (0, 0)
    const cx = Number((HEX_RADIUS * SQRT3 * (q + r / 2)).toFixed(2));
    const cy = Number((HEX_RADIUS * 1.5 * r).toFixed(2));
    const terrain = shuffledTerrains[hexId];
    const isFloodplain = terrain === 'floodplain';
    const numberToken = isFloodplain ? null : shuffledNumbers[numberCursor++];

    const cornerVertexIds: number[] = [];
    for (let corner = 0; corner < 6; corner += 1) {
      const angleRad = ((60 * corner - 30) * Math.PI) / 180;
      const vx = cx + HEX_RADIUS * Math.cos(angleRad);
      const vy = cy + HEX_RADIUS * Math.sin(angleRad);
      const vId = getOrCreateVertex(vx, vy, hexId);
      cornerVertexIds.push(vId);
    }

    for (let corner = 0; corner < 6; corner += 1) {
      const vA = cornerVertexIds[corner];
      const vB = cornerVertexIds[(corner + 1) % 6];
      getOrCreateEdge(vA, vB);
    }

    hexes.push({
      id: hexId,
      q,
      r,
      cx,
      cy,
      terrain,
      numberToken,
      hasMonsoon: isFloodplain,
      vertexIds: cornerVertexIds,
    });
  });

  // Assign the 9 Foreign Trade Ports evenly around the 30 coastal edges
  // A coastal edge belongs to exactly 1 hex (both endpoints have <= 2 adjacent hexes and share only 1 hex)
  const coastalEdges = edges
    .filter((edge) => {
      const hexes1 = vertices[edge.v1].adjacentHexIds;
      const hexes2 = vertices[edge.v2].adjacentHexIds;
      const shared = hexes1.filter((h) => hexes2.includes(h));
      return shared.length === 1;
    })
    .sort((a, b) => Math.atan2(a.my, a.mx) - Math.atan2(b.my, b.mx));

  AYUTTHAYA_TRADE_PORTS.forEach((port, portIdx) => {
    const edgeIdx = Math.floor(
      (portIdx * coastalEdges.length) / AYUTTHAYA_TRADE_PORTS.length
    );
    const chosenEdge = coastalEdges[edgeIdx];
    if (chosenEdge) {
      if (!vertices[chosenEdge.v1].portId) {
        vertices[chosenEdge.v1].portId = port.id;
      }
      if (!vertices[chosenEdge.v2].portId) {
        vertices[chosenEdge.v2].portId = port.id;
      }
    }
  });

  return { hexes, vertices, edges };
}

/**
 * Computes the longest continuous chain of canals owned by `playerId` using DFS.
 * Respects opponent village/citadel road-breaking rules (an opponent building on a vertex
 * blocks a canal chain from continuing through that vertex).
 */
export function computeLongestCanalForPlayer(
  playerId: string,
  vertices: readonly AyutthayaVertex[],
  edges: readonly AyutthayaEdge[]
): number {
  const playerEdges = edges.filter((e) => e.ownerId === playerId);
  if (playerEdges.length === 0) return 0;

  const edgeById = new Map<number, AyutthayaEdge>();
  for (const e of playerEdges) {
    edgeById.set(e.id, e);
  }

  let maxLen = 0;

  const dfs = (
    currentVertexId: number,
    visitedEdgeIds: Set<number>,
    lengthSoFar: number
  ) => {
    if (lengthSoFar > maxLen) {
      maxLen = lengthSoFar;
    }

    const vertex = vertices[currentVertexId];
    // If an opponent owns a village/citadel on this vertex and we arrived here via an edge,
    // we cannot continue through this blocked intersection.
    if (
      lengthSoFar > 0 &&
      vertex.ownerId !== null &&
      vertex.ownerId !== playerId
    ) {
      return;
    }

    for (const edgeId of vertex.incidentEdgeIds) {
      if (visitedEdgeIds.has(edgeId)) continue;
      const edge = edgeById.get(edgeId);
      if (!edge) continue;

      const nextVertexId =
        edge.v1 === currentVertexId ? edge.v2 : edge.v1;
      visitedEdgeIds.add(edgeId);
      dfs(nextVertexId, visitedEdgeIds, lengthSoFar + 1);
      visitedEdgeIds.delete(edgeId);
    }
  };

  const candidateVertices = new Set<number>();
  for (const e of playerEdges) {
    candidateVertices.add(e.v1);
    candidateVertices.add(e.v2);
  }

  for (const startVertexId of candidateVertices) {
    dfs(startVertexId, new Set<number>(), 0);
  }

  return maxLen;
}
