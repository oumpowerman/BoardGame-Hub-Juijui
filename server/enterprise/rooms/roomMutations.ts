import { getSupabaseAdmin } from '../supabaseClient.ts';
import type { LobbyRoomHeader, RoomFullDocument } from '../types.ts';
import {
  applyDotPatch,
  extractLobbyHeader,
  hasLobbyHeaderChanged,
  setLruRoom,
  type CachedRoomEntry,
} from './roomCacheAndPatch.ts';
import {
  persistPlayersBatchToSupabase,
  persistRoomToSupabase,
} from './roomSupabaseAdapter.ts';
import { deleteRoom, getRoomFull } from './roomQueries.ts';

export async function createOrReplaceRoom(
  roomId: string,
  roomData: Record<string, unknown>
): Promise<{ doc: RoomFullDocument; header: LobbyRoomHeader }> {
  const existing = await getRoomFull(roomId, { forceVersionCheck: true });
  const nowIso = new Date().toISOString();
  const fullRoom: Record<string, unknown> = {
    ...roomData,
    id: roomId,
    lastActivityAt: nowIso,
    updatedAt: nowIso,
  };
  const header = extractLobbyHeader(roomId, fullRoom);
  fullRoom.expiresAt = header.expiresAt;

  const doc: RoomFullDocument = {
    id: roomId,
    version: (existing?.version ?? 0) + 1,
    room: fullRoom,
    players: existing?.players || {},
  };

  const entry: CachedRoomEntry = {
    doc,
    header,
    lastAccessedMs: Date.now(),
    lastSyncedDbMs: Date.now(),
  };
  setLruRoom(roomId, entry);
  await persistRoomToSupabase(entry);
  return { doc: structuredClone(doc), header };
}

export async function patchRoom(
  roomId: string,
  updates: Record<string, unknown>,
  expectedVersion?: number
): Promise<{
  doc: RoomFullDocument;
  header: LobbyRoomHeader;
  lobbyChanged: boolean;
  conflict?: boolean;
} | null> {
  const existing = await getRoomFull(roomId, { forceVersionCheck: true });
  if (!existing) return null;

  const prevHeader = extractLobbyHeader(roomId, existing.room);

  if (expectedVersion !== undefined && existing.version !== expectedVersion) {
    return {
      doc: existing,
      header: prevHeader,
      lobbyChanged: false,
      conflict: true,
    };
  }

  const nowIso = new Date().toISOString();
  const nextRoom = applyDotPatch(existing.room, {
    ...updates,
    id: roomId,
    lastActivityAt: nowIso,
    updatedAt: updates.updatedAt || nowIso,
  });
  const header = extractLobbyHeader(roomId, nextRoom);
  nextRoom.expiresAt = header.expiresAt;
  const lobbyChanged = hasLobbyHeaderChanged(prevHeader, header);

  const doc: RoomFullDocument = {
    id: roomId,
    version: existing.version + 1,
    room: nextRoom,
    players: existing.players,
  };

  const entry: CachedRoomEntry = {
    doc,
    header,
    lastAccessedMs: Date.now(),
    lastSyncedDbMs: Date.now(),
  };
  setLruRoom(roomId, entry);
  await persistRoomToSupabase(entry);
  return { doc: structuredClone(doc), header, lobbyChanged };
}

export async function upsertRoomPlayer(
  roomId: string,
  playerId: string,
  data: Record<string, unknown>,
  merge: boolean
): Promise<{
  doc: RoomFullDocument;
  header: LobbyRoomHeader;
  lobbyChanged: boolean;
} | null> {
  const existing = await getRoomFull(roomId, { forceVersionCheck: true });
  if (!existing) return null;

  const prevHeader = extractLobbyHeader(roomId, existing.room);
  const prevPlayer = existing.players[playerId] || {};
  const nextPlayer = merge
    ? applyDotPatch(prevPlayer, { ...data, id: playerId })
    : { ...data, id: playerId };

  existing.players[playerId] = nextPlayer;
  existing.version += 1;
  const nowIso = new Date().toISOString();
  existing.room.playerCount = Object.keys(existing.players).length;
  existing.room.lastActivityAt = nowIso;
  existing.room.updatedAt = nowIso;

  const header = extractLobbyHeader(roomId, existing.room);
  existing.room.expiresAt = header.expiresAt;
  const lobbyChanged = hasLobbyHeaderChanged(prevHeader, header);

  const entry: CachedRoomEntry = {
    doc: existing,
    header,
    lastAccessedMs: Date.now(),
    lastSyncedDbMs: Date.now(),
  };
  setLruRoom(roomId, entry);

  await Promise.all([
    persistPlayersBatchToSupabase(roomId, { [playerId]: nextPlayer }),
    persistRoomToSupabase(entry),
  ]);
  return { doc: structuredClone(existing), header, lobbyChanged };
}

export async function deleteRoomPlayer(
  roomId: string,
  playerId: string
): Promise<{
  doc: RoomFullDocument;
  header: LobbyRoomHeader;
  lobbyChanged: boolean;
} | null> {
  const existing = await getRoomFull(roomId, { forceVersionCheck: true });
  if (!existing) return null;

  const prevHeader = extractLobbyHeader(roomId, existing.room);
  delete existing.players[playerId];
  existing.version += 1;
  const nowIso = new Date().toISOString();
  existing.room.playerCount = Object.keys(existing.players).length;
  existing.room.lastActivityAt = nowIso;
  existing.room.updatedAt = nowIso;

  const header = extractLobbyHeader(roomId, existing.room);
  existing.room.expiresAt = header.expiresAt;
  const lobbyChanged = hasLobbyHeaderChanged(prevHeader, header);

  const entry: CachedRoomEntry = {
    doc: existing,
    header,
    lastAccessedMs: Date.now(),
    lastSyncedDbMs: Date.now(),
  };
  setLruRoom(roomId, entry);

  const sb = getSupabaseAdmin();
  await Promise.all([
    sb
      ? sb
          .from('room_players')
          .delete()
          .eq('room_id', roomId)
          .eq('player_id', playerId)
      : Promise.resolve(),
    persistRoomToSupabase(entry),
  ]);
  return { doc: structuredClone(existing), header, lobbyChanged };
}

export interface RoomBatchOp {
  type: 'set' | 'update' | 'delete';
  target: 'room' | 'player';
  roomId: string;
  playerId?: string;
  data?: Record<string, unknown>;
}

/**
 * Room-Grouped Single-Trip Batch Engine:
 * Coalesces all player and room operations per `roomId`, increments the room version
 * once, and executes a single parallel bulk write to PostgreSQL instead of N+1 sequential queries.
 */
export async function commitRoomBatch(
  ops: RoomBatchOp[],
  expectedVersions?: Record<string, number>
): Promise<{
  conflict?: boolean;
  conflictedRoomId?: string;
  conflictDoc?: RoomFullDocument;
  touchedRoomIds: string[];
  deletedRoomIds: string[];
  deletedRooms: Array<{ id: string; gameId?: string }>;
  touchedRooms: Array<{
    id: string;
    doc: RoomFullDocument;
    header: LobbyRoomHeader;
    lobbyChanged: boolean;
  }>;
}> {
  const opsByRoom = new Map<string, RoomBatchOp[]>();
  for (const op of ops) {
    if (!op.roomId) continue;
    let list = opsByRoom.get(op.roomId);
    if (!list) {
      list = [];
      opsByRoom.set(op.roomId, list);
    }
    list.push(op);
  }

  const touchedRooms: Array<{
    id: string;
    doc: RoomFullDocument;
    header: LobbyRoomHeader;
    lobbyChanged: boolean;
  }> = [];
  const deletedRooms: Array<{ id: string; gameId?: string }> = [];

  for (const [roomId, roomOps] of opsByRoom.entries()) {
    const hasRoomDelete = roomOps.some(
      (op) => op.target === 'room' && op.type === 'delete'
    );
    if (hasRoomDelete) {
      const { gameId } = await deleteRoom(roomId);
      deletedRooms.push({ id: roomId, gameId });
      continue;
    }

    let current = await getRoomFull(roomId, { forceVersionCheck: true });
    const expectedVersion = expectedVersions?.[roomId];
    if (
      typeof expectedVersion === 'number' &&
      current &&
      current.version !== expectedVersion
    ) {
      return {
        conflict: true,
        conflictedRoomId: roomId,
        conflictDoc: structuredClone(current),
        touchedRoomIds: [],
        deletedRoomIds: [],
        deletedRooms: [],
        touchedRooms: [],
      };
    }

    const prevHeader = current ? extractLobbyHeader(roomId, current.room) : null;
    const nowIso = new Date().toISOString();
    const upsertedPlayers: Record<string, Record<string, unknown>> = {};
    const deletedPlayerIds = new Set<string>();

    for (const op of roomOps) {
      if (op.target === 'room') {
        if (op.type === 'set') {
          const fullRoom: Record<string, unknown> = {
            ...(op.data || {}),
            id: roomId,
            lastActivityAt: nowIso,
            updatedAt: nowIso,
          };
          const header = extractLobbyHeader(roomId, fullRoom);
          fullRoom.expiresAt = header.expiresAt;
          current = {
            id: roomId,
            version: (current?.version ?? 0) + 1,
            room: fullRoom,
            players: current?.players || {},
          };
        } else if (op.type === 'update' && current) {
          current.room = applyDotPatch(current.room, {
            ...(op.data || {}),
            id: roomId,
            lastActivityAt: nowIso,
            updatedAt: nowIso,
          });
        }
      } else if (op.target === 'player' && op.playerId && current) {
        if (op.type === 'delete') {
          delete current.players[op.playerId];
          delete upsertedPlayers[op.playerId];
          deletedPlayerIds.add(op.playerId);
        } else {
          const prevPlayer = current.players[op.playerId] || {};
          const nextPlayer =
            op.type === 'update'
              ? applyDotPatch(prevPlayer, { ...(op.data || {}), id: op.playerId })
              : { ...(op.data || {}), id: op.playerId };
          current.players[op.playerId] = nextPlayer;
          upsertedPlayers[op.playerId] = nextPlayer;
          deletedPlayerIds.delete(op.playerId);
        }
      }
    }

    if (!current) continue;

    current.version += 1;
    current.room.playerCount = Object.keys(current.players).length;
    current.room.lastActivityAt = nowIso;
    current.room.updatedAt = nowIso;

    const header = extractLobbyHeader(roomId, current.room);
    current.room.expiresAt = header.expiresAt;
    const lobbyChanged = hasLobbyHeaderChanged(prevHeader, header);

    const entry: CachedRoomEntry = {
      doc: current,
      header,
      lastAccessedMs: Date.now(),
      lastSyncedDbMs: Date.now(),
    };
    setLruRoom(roomId, entry);

    const sb = getSupabaseAdmin();
    await Promise.all([
      persistRoomToSupabase(entry),
      Object.keys(upsertedPlayers).length > 0
        ? persistPlayersBatchToSupabase(roomId, upsertedPlayers)
        : Promise.resolve(),
      sb && deletedPlayerIds.size > 0
        ? sb
            .from('room_players')
            .delete()
            .eq('room_id', roomId)
            .in('player_id', Array.from(deletedPlayerIds))
        : Promise.resolve(),
    ]);

    touchedRooms.push({
      id: roomId,
      doc: structuredClone(current),
      header,
      lobbyChanged,
    });
  }

  return {
    touchedRoomIds: touchedRooms.map((r) => r.id),
    deletedRoomIds: deletedRooms.map((r) => r.id),
    deletedRooms,
    touchedRooms,
  };
}
