import { getSupabaseAdmin } from '../supabaseClient.ts';
import type { LobbyRoomHeader } from '../types.ts';
import {
  EMPTY_ROOM_TTL_MS,
  ROOM_TTL_MS,
  getHotRoomsMap,
  isHeaderExpired,
  splitRoomPayload,
  type CachedRoomEntry,
} from './roomCacheAndPatch.ts';

const SWEEP_INTERVAL_MS = 60 * 1000;
let lastExpiredSweepMs = 0;

/**
 * Debounced background garbage collection for expired (>2h inactive)
 * and abandoned 0-player (>15m) rooms. Executes at most once per 60s.
 */
export function triggerDebouncedExpiredRoomSweep(): void {
  const nowMs = Date.now();
  if (nowMs - lastExpiredSweepMs < SWEEP_INTERVAL_MS) return;
  lastExpiredSweepMs = nowMs;

  const hotRooms = getHotRoomsMap();
  for (const [id, entry] of hotRooms.entries()) {
    if (isHeaderExpired(entry.header, nowMs)) {
      hotRooms.delete(id);
    }
  }

  const sb = getSupabaseAdmin();
  if (!sb) return;

  const nowIso = new Date(nowMs).toISOString();
  const emptyCutoffIso = new Date(nowMs - EMPTY_ROOM_TTL_MS).toISOString();
  const inactiveCutoffIso = new Date(nowMs - ROOM_TTL_MS).toISOString();

  void Promise.allSettled([
    sb.from('lobby_rooms').delete().lt('expires_at', nowIso),
    sb.from('lobby_rooms').delete().lt('last_activity_at', inactiveCutoffIso),
    sb
      .from('lobby_rooms')
      .delete()
      .lte('player_count', 0)
      .lt('updated_at', emptyCutoffIso),
  ]);
}

export async function persistRoomToSupabase(
  entry: CachedRoomEntry
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const { header, envelopeFields, gameState } = splitRoomPayload(
    entry.doc.id,
    entry.doc.room
  );

  await Promise.all([
    sb.from('lobby_rooms').upsert({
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
    }),
    sb.from('room_board_states').upsert({
      room_id: header.id,
      version: entry.doc.version,
      envelope_fields: envelopeFields,
      game_state: gameState,
      updated_at: header.updatedAt,
    }),
  ]);
}

export function buildSupabasePlayerRow(
  roomId: string,
  playerId: string,
  playerData: Record<string, unknown>,
  nowIso: string
) {
  const {
    id: _id,
    name,
    avatarUrl,
    isHost,
    isReady,
    isFriendSeat,
    joinedAt,
    ...rest
  } = playerData;

  return {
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
  };
}

export async function persistPlayersBatchToSupabase(
  roomId: string,
  playersMap: Record<string, Record<string, unknown>>
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const entries = Object.entries(playersMap);
  if (entries.length === 0) return;
  const nowIso = new Date().toISOString();
  const rows = entries.map(([pid, pdata]) =>
    buildSupabasePlayerRow(roomId, pid, pdata, nowIso)
  );
  await sb.from('room_players').upsert(rows);
}

export function mapSupabaseLobbyRow(
  r: Record<string, unknown>
): LobbyRoomHeader {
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
    lastActivityAt: String(
      r.last_activity_at || r.updated_at || new Date().toISOString()
    ),
    expiresAt: String(
      r.expires_at || new Date(Date.now() + ROOM_TTL_MS).toISOString()
    ),
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}
