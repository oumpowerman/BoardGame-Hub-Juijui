import type { LobbyRoomHeader, RoomFullDocument } from '../types.ts';

// 2-hour inactivity TTL & 15-minute empty-room (0 players) TTL for 10,000-user scale
export const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
export const EMPTY_ROOM_TTL_MS = 15 * 60 * 1000;

// Bounded LRU cache cap per serverless instance (prevents memory leaks)
export const MAX_LRU_HOT_ROOMS = 500;
// Short freshness window before checking DB version across multi-instance serverless nodes
export const MULTI_INSTANCE_VERSION_CHECK_MS = 1200;

export interface CachedRoomEntry {
  doc: RoomFullDocument;
  header: LobbyRoomHeader;
  lastAccessedMs: number;
  lastSyncedDbMs: number;
}

const hotRooms = new Map<string, CachedRoomEntry>();

const HEADER_KEYS = new Set([
  'id',
  'roomCode',
  'roomName',
  'gameId',
  'hostId',
  'hostName',
  'status',
  'playerCount',
  'maxPlayers',
  'ipadConnected',
  'speakerMode',
  'lastActivityAt',
  'expiresAt',
  'createdAt',
  'updatedAt',
]);

const FORBIDDEN_PATCH_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function getHotRoomsMap(): Map<string, CachedRoomEntry> {
  return hotRooms;
}

export function getLruRoom(roomId: string): CachedRoomEntry | undefined {
  const entry = hotRooms.get(roomId);
  if (!entry) return undefined;
  // Refresh LRU order by re-inserting at the tail of the Map
  hotRooms.delete(roomId);
  entry.lastAccessedMs = Date.now();
  hotRooms.set(roomId, entry);
  return entry;
}

export function setLruRoom(
  roomId: string,
  entry: CachedRoomEntry,
  maxCapacity = MAX_LRU_HOT_ROOMS
): void {
  if (hotRooms.has(roomId)) {
    hotRooms.delete(roomId);
  }
  hotRooms.set(roomId, entry);
  while (hotRooms.size > maxCapacity) {
    const oldestKey = hotRooms.keys().next().value;
    if (!oldestKey) break;
    hotRooms.delete(oldestKey);
  }
}

export function deleteLruRoom(roomId: string): void {
  hotRooms.delete(roomId);
}

export function resetLruRoomsForTests(): void {
  hotRooms.clear();
}

export function extractLobbyHeader(
  roomId: string,
  room: Record<string, unknown>,
  nowMs = Date.now()
): LobbyRoomHeader {
  const nowIso = new Date(nowMs).toISOString();
  const createdAt = String(room.createdAt || nowIso);
  const lastActivityAt = String(
    room.lastActivityAt || room.updatedAt || createdAt
  );
  const playerCount = Number(room.playerCount ?? 1);
  const effectiveTtlMs = playerCount <= 0 ? EMPTY_ROOM_TTL_MS : ROOM_TTL_MS;
  const activityMs = Date.parse(lastActivityAt);
  const baseMs = Number.isFinite(activityMs) ? activityMs : nowMs;
  const computedExpiry = new Date(baseMs + effectiveTtlMs).toISOString();

  return {
    id: roomId,
    roomCode: String(room.roomCode || '0000'),
    roomName: String(room.roomName || 'โต๊ะเกม'),
    gameId: String(room.gameId || 'cheese-thief'),
    hostId: String(room.hostId || ''),
    hostName: String(room.hostName || 'โฮสต์'),
    status: String(room.status || 'lobby'),
    playerCount,
    maxPlayers: Number(room.maxPlayers ?? 8),
    ipadConnected: Boolean(
      room.ipadConnected ||
        room.ctIpadConnected ||
        room.dmIpadConnected ||
        room.sabIpadConnected ||
        room.dlIpadConnected ||
        room.hcIpadConnected
    ),
    speakerMode: room.speakerMode === 'host' ? 'host' : 'ipad',
    lastActivityAt,
    expiresAt: computedExpiry,
    createdAt,
    updatedAt: String(room.updatedAt || nowIso),
  };
}

/**
 * Compares only Lobby-visible room header fields so pure in-game moves
 * (dice rolls, card draws, votes, timers) do NOT trigger redundant Lobby broadcasts.
 */
export function hasLobbyHeaderChanged(
  prev: LobbyRoomHeader | null | undefined,
  next: LobbyRoomHeader
): boolean {
  if (!prev) return true;
  return (
    prev.roomCode !== next.roomCode ||
    prev.roomName !== next.roomName ||
    prev.gameId !== next.gameId ||
    prev.hostId !== next.hostId ||
    prev.hostName !== next.hostName ||
    prev.status !== next.status ||
    prev.playerCount !== next.playerCount ||
    prev.maxPlayers !== next.maxPlayers
  );
}

export function splitRoomPayload(
  roomId: string,
  room: Record<string, unknown>
): {
  header: LobbyRoomHeader;
  envelopeFields: Record<string, unknown>;
  gameState: unknown;
} {
  const header = extractLobbyHeader(roomId, room);
  const envelopeFields: Record<string, unknown> = {};
  let gameState: unknown = null;

  for (const [k, v] of Object.entries(room)) {
    if (k === 'gameState') {
      gameState = v;
    } else if (!HEADER_KEYS.has(k) && v !== undefined) {
      envelopeFields[k] = v;
    }
  }
  return { header, envelopeFields, gameState };
}

export function mergeRoomFromSplit(
  header: LobbyRoomHeader,
  envelopeFields: Record<string, unknown>,
  gameState: unknown
): Record<string, unknown> {
  const merged: Record<string, unknown> = {
    ...envelopeFields,
    id: header.id,
    roomCode: header.roomCode,
    roomName: header.roomName,
    gameId: header.gameId,
    hostId: header.hostId,
    hostName: header.hostName,
    status: header.status,
    playerCount: header.playerCount,
    maxPlayers: header.maxPlayers,
    ipadConnected: header.ipadConnected,
    speakerMode: header.speakerMode,
    lastActivityAt: header.lastActivityAt,
    expiresAt: header.expiresAt,
    createdAt: header.createdAt,
    updatedAt: header.updatedAt,
  };
  if (gameState !== null && gameState !== undefined) {
    merged.gameState = gameState;
  }
  return merged;
}

export function applyDotPatch(
  target: Record<string, unknown>,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const clone: Record<string, unknown> = structuredClone(target);
  for (const [rawKey, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    if (!rawKey.includes('.')) {
      if (FORBIDDEN_PATCH_KEYS.has(rawKey)) continue;
      clone[rawKey] = value;
      continue;
    }
    const parts = rawKey.split('.');
    if (parts.some((segment) => !segment || FORBIDDEN_PATCH_KEYS.has(segment))) {
      continue;
    }
    let cursor: Record<string, unknown> = clone;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      const next = cursor[part];
      if (!next || typeof next !== 'object' || Array.isArray(next)) {
        cursor[part] = {};
      }
      cursor = cursor[part] as Record<string, unknown>;
    }
    cursor[parts[parts.length - 1]] = value;
  }
  return clone;
}

export function isHeaderExpired(
  header: LobbyRoomHeader,
  nowMs = Date.now()
): boolean {
  const expMs = Date.parse(header.expiresAt);
  if (Number.isFinite(expMs) && expMs < nowMs) {
    return true;
  }
  const lastActMs = Date.parse(
    header.lastActivityAt || header.updatedAt || header.createdAt
  );
  if (Number.isFinite(lastActMs)) {
    if (header.playerCount <= 0 && nowMs - lastActMs >= EMPTY_ROOM_TTL_MS) {
      return true;
    }
    if (nowMs - lastActMs >= ROOM_TTL_MS) {
      return true;
    }
  }
  return false;
}
