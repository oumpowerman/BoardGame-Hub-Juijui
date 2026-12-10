/**
 * Backward-compatible facade for Realtime Room Repository.
 * Domain implementation lives under `server/enterprise/rooms/`:
 * - `roomCacheAndPatch.ts`: LRU cache, Lobby header extraction/diffing, TTL expiry, dot-patcher
 * - `roomSupabaseAdapter.ts`: Supabase row mapping, persistence & debounced expiry sweep
 * - `roomQueries.ts`: Paginated lobby queries, 4-digit lookup, full room read & deletion
 * - `roomMutations.ts`: Room create/patch, player mutations & single-trip batch engine
 */

export {
  ROOM_TTL_MS,
  EMPTY_ROOM_TTL_MS,
  MAX_LRU_HOT_ROOMS,
  extractLobbyHeader,
  hasLobbyHeaderChanged,
  applyDotPatch,
  isHeaderExpired,
  resetLruRoomsForTests,
} from './rooms/roomCacheAndPatch.ts';

export {
  deleteRoom,
  listLobbyRoomsPaginated,
  findRoomByCode,
  getRoomFull,
} from './rooms/roomQueries.ts';

export {
  createOrReplaceRoom,
  patchRoom,
  upsertRoomPlayer,
  deleteRoomPlayer,
  commitRoomBatch,
  type RoomBatchOp,
} from './rooms/roomMutations.ts';
