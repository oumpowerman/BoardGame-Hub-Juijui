import { getSupabaseAdmin } from '../supabaseClient.ts';
import type {
  LobbyRoomHeader,
  PaginatedResult,
  RoomFullDocument,
} from '../types.ts';
import {
  MULTI_INSTANCE_VERSION_CHECK_MS,
  deleteLruRoom,
  getHotRoomsMap,
  getLruRoom,
  isHeaderExpired,
  mergeRoomFromSplit,
  setLruRoom,
} from './roomCacheAndPatch.ts';
import {
  mapSupabaseLobbyRow,
  triggerDebouncedExpiredRoomSweep,
} from './roomSupabaseAdapter.ts';

export async function deleteRoom(
  roomId: string
): Promise<{ gameId?: string }> {
  const hotRooms = getHotRoomsMap();
  let gameId = hotRooms.get(roomId)?.header.gameId;
  deleteLruRoom(roomId);
  const sb = getSupabaseAdmin();
  if (sb) {
    if (!gameId) {
      const { data } = await sb
        .from('lobby_rooms')
        .select('game_id')
        .eq('id', roomId)
        .maybeSingle();
      if (data?.game_id) {
        gameId = String(data.game_id);
      }
    }
    await sb.from('lobby_rooms').delete().eq('id', roomId);
  }
  return { gameId };
}

/**
 * Lightweight Lobby listing: ONLY reads `lobby_rooms`, NEVER loads heavy game board JSON.
 * Designed for 10,000+ concurrent players browsing the lobby simultaneously.
 */
export async function listLobbyRoomsPaginated(params?: {
  gameId?: string;
  hostId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<LobbyRoomHeader>> {
  triggerDebouncedExpiredRoomSweep();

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
      q = q.or(
        `room_name.ilike.%${term}%,room_code.ilike.%${term}%,host_name.ilike.%${term}%`
      );
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw new Error(error.message);
    const totalCount = Number(count || 0);
    return {
      items: (data || []).map((r) =>
        mapSupabaseLobbyRow(r as Record<string, unknown>)
      ),
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  const hotRooms = getHotRoomsMap();
  const nowMs = Date.now();
  const lower = (params?.search || '').trim().toLowerCase();
  const active: LobbyRoomHeader[] = [];
  for (const [id, entry] of hotRooms.entries()) {
    if (isHeaderExpired(entry.header, nowMs)) {
      hotRooms.delete(id);
      continue;
    }
    if (
      params?.gameId &&
      params.gameId !== 'all' &&
      entry.header.gameId !== params.gameId
    ) {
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

export async function findRoomByCode(
  code: string
): Promise<LobbyRoomHeader | null> {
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
  for (const entry of getHotRoomsMap().values()) {
    if (
      entry.header.roomCode === clean &&
      !isHeaderExpired(entry.header, nowMs)
    ) {
      return entry.header;
    }
  }
  return null;
}

/**
 * Fetches full room state using Bounded LRU Cache (500 rooms max) + Multi-Instance
 * Version Verification when Supabase is active.
 */
export async function getRoomFull(
  roomId: string,
  opts?: { forceVersionCheck?: boolean }
): Promise<RoomFullDocument | null> {
  const nowMs = Date.now();
  const sb = getSupabaseAdmin();
  const cached = getLruRoom(roomId);

  if (!sb) {
    if (!cached) return null;
    if (isHeaderExpired(cached.header, nowMs)) {
      await deleteRoom(roomId);
      return null;
    }
    return structuredClone(cached.doc);
  }

  if (cached) {
    if (isHeaderExpired(cached.header, nowMs)) {
      await deleteRoom(roomId);
      return null;
    }
    if (
      !opts?.forceVersionCheck &&
      nowMs - cached.lastSyncedDbMs < MULTI_INSTANCE_VERSION_CHECK_MS
    ) {
      return structuredClone(cached.doc);
    }

    const { data: verRow } = await sb
      .from('room_board_states')
      .select('version, updated_at')
      .eq('room_id', roomId)
      .maybeSingle();

    if (verRow && Number(verRow.version) === cached.doc.version) {
      cached.lastSyncedDbMs = Date.now();
      return structuredClone(cached.doc);
    }
  }

  const [{ data: lobbyRow }, { data: boardRow }, { data: playerRows }] =
    await Promise.all([
      sb.from('lobby_rooms').select('*').eq('id', roomId).maybeSingle(),
      sb
        .from('room_board_states')
        .select('*')
        .eq('room_id', roomId)
        .maybeSingle(),
      sb
        .from('room_players')
        .select('*')
        .eq('room_id', roomId)
        .order('joined_at', { ascending: true }),
    ]);

  if (!lobbyRow) {
    deleteLruRoom(roomId);
    return null;
  }
  const header = mapSupabaseLobbyRow(lobbyRow as Record<string, unknown>);
  if (isHeaderExpired(header, nowMs)) {
    await deleteRoom(roomId);
    return null;
  }

  const fullRoom = mergeRoomFromSplit(
    header,
    (boardRow?.envelope_fields as Record<string, unknown>) || {},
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

  setLruRoom(roomId, {
    doc,
    header,
    lastAccessedMs: Date.now(),
    lastSyncedDbMs: Date.now(),
  });
  return structuredClone(doc);
}
