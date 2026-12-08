import { getSupabaseAdmin } from './supabaseClient.ts';
import type {
  LobbyRoomHeader,
  PaginatedResult,
  RoomFullDocument,
} from './types.ts';

const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

interface CachedRoomEntry {
  doc: RoomFullDocument;
  header: LobbyRoomHeader;
  lastAccessedMs: number;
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

export function extractLobbyHeader(
  roomId: string,
  room: Record<string, unknown>
): LobbyRoomHeader {
  const nowIso = new Date().toISOString();
  const createdAt = String(room.createdAt || nowIso);
  const lastActivityAt = String(room.lastActivityAt || room.updatedAt || createdAt);
  const defaultExpiry = new Date(
    new Date(lastActivityAt).getTime() + ROOM_TTL_MS
  ).toISOString();

  return {
    id: roomId,
    roomCode: String(room.roomCode || '0000'),
    roomName: String(room.roomName || 'โต๊ะเกม'),
    gameId: String(room.gameId || 'cheese-thief'),
    hostId: String(room.hostId || ''),
    hostName: String(room.hostName || 'โฮสต์'),
    status: String(room.status || 'lobby'),
    playerCount: Number(room.playerCount ?? 1),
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
    expiresAt: String(room.expiresAt || defaultExpiry),
    createdAt,
    updatedAt: String(room.updatedAt || nowIso),
  };
}

function splitRoomPayload(roomId: string, room: Record<string, unknown>) {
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

function mergeRoomFromSplit(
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
      clone[rawKey] = value;
      continue;
    }
    const parts = rawKey.split('.');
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

function isHeaderExpired(header: LobbyRoomHeader, nowMs = Date.now()): boolean {
  const expMs = new Date(header.expiresAt).getTime();
  return Number.isFinite(expMs) && expMs < nowMs;
}

async function persistRoomToSupabase(entry: CachedRoomEntry): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const { header, envelopeFields, gameState } = splitRoomPayload(
    entry.doc.id,
    entry.doc.room
  );

  await sb.from('lobby_rooms').upsert({
    id: header.id,
    room_code: header.roomCode,
    room_name: header.roomName,
    game_id: header.gameId,
    host_id: header.hostId,
    host_name: header.hostName,
    status: header.status,
    player_count: header.playerCount,
    max_players: header.maxPlayers,
    ipad_connected: header.ipadConnected,
    speaker_mode: header.speakerMode,
    last_activity_at: header.lastActivityAt,
    expires_at: header.expiresAt,
    created_at: header.createdAt,
    updated_at: header.updatedAt,
  });

  await sb.from('room_board_states').upsert({
    room_id: header.id,
    version: entry.doc.version,
    envelope_fields: envelopeFields,
    game_state: gameState,
    updated_at: header.updatedAt,
  });
}

async function persistPlayerToSupabase(
  roomId: string,
  playerId: string,
  playerData: Record<string, unknown>
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const nowIso = new Date().toISOString();
  const { id: _id, name, avatarUrl, isHost, isReady, isFriendSeat, joinedAt, ...rest } =
    playerData;

  await sb.from('room_players').upsert({
    room_id: roomId,
    player_id: playerId,
    name: String(name || 'ผู้เล่น'),
    avatar_url: avatarUrl ? String(avatarUrl) : null,
    is_host: Boolean(isHost),
    is_ready: isReady !== undefined ? Boolean(isReady) : true,
    is_friend_seat: Boolean(isFriendSeat),
    player_state: rest,
    joined_at: String(joinedAt || nowIso),
    updated_at: nowIso,
  });
}

function mapSupabaseLobbyRow(r: Record<string, unknown>): LobbyRoomHeader {
  return {
    id: String(r.id),
    roomCode: String(r.room_code),
    roomName: String(r.room_name),
    gameId: String(r.game_id),
    hostId: String(r.host_id),
    hostName: String(r.host_name),
    status: String(r.status || 'lobby'),
    playerCount: Number(r.player_count ?? 1),
    maxPlayers: Number(r.max_players ?? 8),
    ipadConnected: Boolean(r.ipad_connected),
    speakerMode: r.speaker_mode === 'host' ? 'host' : 'ipad',
    lastActivityAt: String(r.last_activity_at || r.updated_at || new Date().toISOString()),
    expiresAt: String(r.expires_at || new Date(Date.now() + ROOM_TTL_MS).toISOString()),
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

/**
 * Lightweight Lobby listing: ONLY reads `lobby_rooms`, NEVER loads heavy game board JSON.
 * Designed for 1,000+ concurrent players browsing the lobby simultaneously.
 */
export async function listLobbyRoomsPaginated(params?: {
  gameId?: string;
  hostId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<LobbyRoomHeader>> {
  const page = Math.max(1, Number(params?.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params?.pageSize) || 30));
  const nowIso = new Date().toISOString();
  const sb = getSupabaseAdmin();

  if (sb) {
    let q = sb
      .from('lobby_rooms')
      .select('*', { count: 'exact' })
      .gt('expires_at', nowIso);

    if (params?.gameId && params.gameId !== 'all') {
      q = q.eq('game_id', params.gameId);
    }
    if (params?.hostId) {
      q = q.eq('host_id', params.hostId);
    }
    if (params?.search?.trim()) {
      const term = params.search.trim().replace(/[%_,()]/g, '').slice(0, 60);
      q = q.or(`room_name.ilike.%${term}%,room_code.ilike.%${term}%,host_name.ilike.%${term}%`);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw new Error(error.message);
    const totalCount = Number(count || 0);
    return {
      items: (data || []).map((r) => mapSupabaseLobbyRow(r as Record<string, unknown>)),
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  const nowMs = Date.now();
  const lower = (params?.search || '').trim().toLowerCase();
  const active: LobbyRoomHeader[] = [];
  for (const [id, entry] of hotRooms.entries()) {
    if (isHeaderExpired(entry.header, nowMs)) {
      hotRooms.delete(id);
      continue;
    }
    if (params?.gameId && params.gameId !== 'all' && entry.header.gameId !== params.gameId) {
      continue;
    }
    if (params?.hostId && entry.header.hostId !== params.hostId) {
      continue;
    }
    if (
      lower &&
      !entry.header.roomName.toLowerCase().includes(lower) &&
      !entry.header.roomCode.toLowerCase().includes(lower) &&
      !entry.header.hostName.toLowerCase().includes(lower)
    ) {
      continue;
    }
    active.push(entry.header);
  }
  active.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const totalCount = active.length;
  const start = (page - 1) * pageSize;
  return {
    items: active.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  };
}

export async function findRoomByCode(code: string): Promise<LobbyRoomHeader | null> {
  const clean = code.trim();
  if (!clean) return null;
  const nowIso = new Date().toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('lobby_rooms')
      .select('*')
      .eq('room_code', clean)
      .gt('expires_at', nowIso)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    return data ? mapSupabaseLobbyRow(data as Record<string, unknown>) : null;
  }

  const nowMs = Date.now();
  for (const entry of hotRooms.values()) {
    if (entry.header.roomCode === clean && !isHeaderExpired(entry.header, nowMs)) {
      return entry.header;
    }
  }
  return null;
}

export async function getRoomFull(roomId: string): Promise<RoomFullDocument | null> {
  const cached = hotRooms.get(roomId);
  if (cached) {
    if (isHeaderExpired(cached.header)) {
      await deleteRoom(roomId);
      return null;
    }
    cached.lastAccessedMs = Date.now();
    return structuredClone(cached.doc);
  }

  const sb = getSupabaseAdmin();
  if (!sb) return null;

  const [{ data: lobbyRow }, { data: boardRow }, { data: playerRows }] =
    await Promise.all([
      sb.from('lobby_rooms').select('*').eq('id', roomId).maybeSingle(),
      sb.from('room_board_states').select('*').eq('room_id', roomId).maybeSingle(),
      sb
        .from('room_players')
        .select('*')
        .eq('room_id', roomId)
        .order('joined_at', { ascending: true }),
    ]);

  if (!lobbyRow) return null;
  const header = mapSupabaseLobbyRow(lobbyRow as Record<string, unknown>);
  if (isHeaderExpired(header)) {
    await deleteRoom(roomId);
    return null;
  }

  const fullRoom = mergeRoomFromSplit(
    header,
    ((boardRow?.envelope_fields as Record<string, unknown>) || {}),
    boardRow?.game_state ?? null
  );

  const players: Record<string, Record<string, unknown>> = {};
  for (const pr of playerRows || []) {
    const pid = String(pr.player_id);
    players[pid] = {
      ...((pr.player_state as Record<string, unknown>) || {}),
      id: pid,
      name: String(pr.name || 'ผู้เล่น'),
      ...(pr.avatar_url ? { avatarUrl: String(pr.avatar_url) } : {}),
      isHost: Boolean(pr.is_host),
      isReady: Boolean(pr.is_ready),
      isFriendSeat: Boolean(pr.is_friend_seat),
      joinedAt: String(pr.joined_at || new Date().toISOString()),
    };
  }

  const doc: RoomFullDocument = {
    id: roomId,
    version: Number(boardRow?.version ?? 1),
    room: fullRoom,
    players,
  };

  hotRooms.set(roomId, { doc, header, lastAccessedMs: Date.now() });
  return structuredClone(doc);
}

export async function createOrReplaceRoom(
  roomId: string,
  roomData: Record<string, unknown>
): Promise<{ doc: RoomFullDocument; header: LobbyRoomHeader }> {
  const existing = await getRoomFull(roomId);
  const fullRoom: Record<string, unknown> = {
    ...roomData,
    id: roomId,
  };
  const header = extractLobbyHeader(roomId, fullRoom);
  const doc: RoomFullDocument = {
    id: roomId,
    version: (existing?.version ?? 0) + 1,
    room: fullRoom,
    players: existing?.players || {},
  };

  const entry: CachedRoomEntry = { doc, header, lastAccessedMs: Date.now() };
  hotRooms.set(roomId, entry);
  await persistRoomToSupabase(entry);
  return { doc: structuredClone(doc), header };
}

export async function patchRoom(
  roomId: string,
  updates: Record<string, unknown>,
  expectedVersion?: number
): Promise<{ doc: RoomFullDocument; header: LobbyRoomHeader; conflict?: boolean } | null> {
  const existing = await getRoomFull(roomId);
  if (!existing) return null;

  if (expectedVersion !== undefined && existing.version !== expectedVersion) {
    return {
      doc: existing,
      header: extractLobbyHeader(roomId, existing.room),
      conflict: true,
    };
  }

  const nextRoom = applyDotPatch(existing.room, {
    ...updates,
    id: roomId,
    updatedAt: updates.updatedAt || new Date().toISOString(),
  });
  const header = extractLobbyHeader(roomId, nextRoom);
  const doc: RoomFullDocument = {
    id: roomId,
    version: existing.version + 1,
    room: nextRoom,
    players: existing.players,
  };

  const entry: CachedRoomEntry = { doc, header, lastAccessedMs: Date.now() };
  hotRooms.set(roomId, entry);
  await persistRoomToSupabase(entry);
  return { doc: structuredClone(doc), header };
}

export async function upsertRoomPlayer(
  roomId: string,
  playerId: string,
  data: Record<string, unknown>,
  merge: boolean
): Promise<{ doc: RoomFullDocument; header: LobbyRoomHeader } | null> {
  const existing = await getRoomFull(roomId);
  if (!existing) return null;

  const prevPlayer = existing.players[playerId] || {};
  const nextPlayer = merge
    ? applyDotPatch(prevPlayer, { ...data, id: playerId })
    : { ...data, id: playerId };

  existing.players[playerId] = nextPlayer;
  existing.version += 1;
  const header = extractLobbyHeader(roomId, existing.room);

  hotRooms.set(roomId, {
    doc: existing,
    header,
    lastAccessedMs: Date.now(),
  });
  await persistPlayerToSupabase(roomId, playerId, nextPlayer);
  return { doc: structuredClone(existing), header };
}

export async function deleteRoomPlayer(
  roomId: string,
  playerId: string
): Promise<{ doc: RoomFullDocument; header: LobbyRoomHeader } | null> {
  const existing = await getRoomFull(roomId);
  if (!existing) return null;

  delete existing.players[playerId];
  existing.version += 1;
  const header = extractLobbyHeader(roomId, existing.room);

  hotRooms.set(roomId, {
    doc: existing,
    header,
    lastAccessedMs: Date.now(),
  });

  const sb = getSupabaseAdmin();
  if (sb) {
    await sb
      .from('room_players')
      .delete()
      .eq('room_id', roomId)
      .eq('player_id', playerId);
  }
  return { doc: structuredClone(existing), header };
}

export async function deleteRoom(roomId: string): Promise<void> {
  hotRooms.delete(roomId);
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from('lobby_rooms').delete().eq('id', roomId);
  }
}

export interface RoomBatchOp {
  type: 'set' | 'update' | 'delete';
  target: 'room' | 'player';
  roomId: string;
  playerId?: string;
  data?: Record<string, unknown>;
}

export async function commitRoomBatch(
  ops: RoomBatchOp[]
): Promise<{ touchedRoomIds: string[]; deletedRoomIds: string[] }> {
  const touched = new Set<string>();
  const deleted = new Set<string>();

  for (const op of ops) {
    if (op.target === 'room') {
      if (op.type === 'delete') {
        await deleteRoom(op.roomId);
        deleted.add(op.roomId);
        touched.delete(op.roomId);
      } else if (op.type === 'set') {
        await createOrReplaceRoom(op.roomId, op.data || {});
        touched.add(op.roomId);
      } else if (op.type === 'update') {
        await patchRoom(op.roomId, op.data || {});
        touched.add(op.roomId);
      }
    } else if (op.target === 'player' && op.playerId) {
      if (op.type === 'delete') {
        await deleteRoomPlayer(op.roomId, op.playerId);
        touched.add(op.roomId);
      } else {
        await upsertRoomPlayer(
          op.roomId,
          op.playerId,
          op.data || {},
          op.type === 'update'
        );
        touched.add(op.roomId);
      }
    }
  }

  return {
    touchedRoomIds: Array.from(touched),
    deletedRoomIds: Array.from(deleted),
  };
}
