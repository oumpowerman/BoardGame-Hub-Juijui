/**
 * Zero-Touch Enterprise Persistence & Realtime Bridge for all 11 TabletopNexus Games.
 *
 * Exposes Firestore-compatible primitives (`doc`, `collection`, `getDoc`, `getDocs`,
 * `setDoc`, `updateDoc`, `deleteDoc`, `runTransaction`, `writeBatch`, `query`, `where`,
 * `orderBy`, `limit`, `onSnapshot`) for `rooms` and `rooms/{roomId}/players`.
 *
 * - Lobby queries read ONLY lightweight `lobby_rooms` headers (zero heavy board JSON).
 * - Room operations sync instantaneously over room-isolated WebSocket channels (`room:<id>`)
 *   and persist durably to Supabase PostgreSQL (or server hybrid fallback) via `/api/enterprise/*`.
 * - Non-room collections (e.g. `room_invites`) pass through cleanly to Firebase Firestore.
 * - Zero lines of game rules or state machine logic need modification.
 */
import {
  collection as fbCollection,
  doc as fbDoc,
  getDoc as fbGetDoc,
  getDocs as fbGetDocs,
  setDoc as fbSetDoc,
  updateDoc as fbUpdateDoc,
  deleteDoc as fbDeleteDoc,
  query as fbQuery,
  where as fbWhere,
  orderBy as fbOrderBy,
  limit as fbLimit,
  onSnapshot as fbOnSnapshot,
  runTransaction as fbRunTransaction,
  writeBatch as fbWriteBatch,
  FieldPath as FbFieldPath,
  Timestamp,
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { enterpriseFetch } from './enterpriseAuthSession';
import { enterpriseWsClient, EnterpriseWsEvent } from './enterpriseWsClient';

export { Timestamp };
export type { Transaction, Unsubscribe };

export class FieldPath {
  public readonly segments: string[];
  constructor(...fieldNames: string[]) {
    this.segments = fieldNames;
  }
  toDotPath(): string {
    return this.segments.join('.');
  }
  isEqual(other: FieldPath): boolean {
    return (
      other instanceof FieldPath &&
      this.segments.length === other.segments.length &&
      this.segments.every((s, idx) => s === other.segments[idx])
    );
  }
}

export interface BridgeDocSnapshot {
  id: string;
  ref: BridgeDocRef;
  exists(): boolean;
  data(): Record<string, any> | undefined;
}

export interface BridgeQuerySnapshot {
  docs: BridgeDocSnapshot[];
  empty: boolean;
  size: number;
  forEach(cb: (d: BridgeDocSnapshot) => void): void;
}

interface BridgeDocRef {
  __bridgeType: 'doc';
  target: 'room' | 'player';
  roomId: string;
  playerId?: string;
  id: string;
  path: string;
}

interface BridgeCollectionRef {
  __bridgeType: 'collection';
  target: 'rooms' | 'players';
  roomId?: string;
  path: string;
}

interface BridgeConstraint {
  __bridgeConstraint: true;
  kind: 'where' | 'orderBy' | 'limit';
  field?: string;
  op?: string;
  value?: unknown;
  direction?: string;
  limitCount?: number;
}

interface BridgeQueryRef {
  __bridgeType: 'query';
  base: BridgeCollectionRef;
  constraints: BridgeConstraint[];
}

interface RoomFullPayload {
  id: string;
  version: number;
  room: Record<string, unknown>;
  players: Record<string, Record<string, unknown>>;
}

function isBridgeDoc(ref: unknown): ref is BridgeDocRef {
  return Boolean(ref && typeof ref === 'object' && (ref as BridgeDocRef).__bridgeType === 'doc');
}

function isBridgeCollection(ref: unknown): ref is BridgeCollectionRef {
  return Boolean(
    ref && typeof ref === 'object' && (ref as BridgeCollectionRef).__bridgeType === 'collection'
  );
}

function isBridgeQuery(ref: unknown): ref is BridgeQueryRef {
  return Boolean(
    ref && typeof ref === 'object' && (ref as BridgeQueryRef).__bridgeType === 'query'
  );
}

function isRoomSegments(segments: string[]): boolean {
  return segments[0] === 'rooms';
}

function makeRoomDocRef(roomId: string): BridgeDocRef {
  return {
    __bridgeType: 'doc',
    target: 'room',
    roomId,
    id: roomId,
    path: `rooms/${roomId}`,
  };
}

function makePlayerDocRef(roomId: string, playerId: string): BridgeDocRef {
  return {
    __bridgeType: 'doc',
    target: 'player',
    roomId,
    playerId,
    id: playerId,
    path: `rooms/${roomId}/players/${playerId}`,
  };
}

function makeDocSnap(
  id: string,
  data: Record<string, unknown> | null,
  ref?: BridgeDocRef
): BridgeDocSnapshot {
  return {
    id,
    ref: ref || makeRoomDocRef(id),
    exists: () => data !== null,
    data: () => (data ? (structuredClone(data) as Record<string, any>) : undefined),
  };
}

function makeQuerySnap(
  rows: Array<{ id: string; data: Record<string, unknown>; ref?: BridgeDocRef }>
): BridgeQuerySnapshot {
  const docs = rows.map((r) => makeDocSnap(r.id, r.data, r.ref));
  return {
    docs,
    empty: docs.length === 0,
    size: docs.length,
    forEach: (cb: (d: BridgeDocSnapshot) => void) => docs.forEach(cb),
  };
}

function normalizeUpdatePayload(
  dataOrField: any,
  moreFieldsAndValues: any[]
): Record<string, unknown> {
  if (
    moreFieldsAndValues.length > 0 ||
    dataOrField instanceof FieldPath ||
    typeof dataOrField === 'string'
  ) {
    const args = [dataOrField, ...moreFieldsAndValues];
    const out: Record<string, unknown> = {};
    for (let i = 0; i < args.length; i += 2) {
      const rawKey = args[i];
      const key =
        rawKey instanceof FieldPath ? rawKey.toDotPath() : String(rawKey);
      out[key] = args[i + 1];
    }
    return out;
  }
  return (dataOrField || {}) as Record<string, unknown>;
}

function applyClientDotPatch(
  base: Record<string, unknown>,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const clone = structuredClone(base);
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (!k.includes('.')) {
      clone[k] = v;
      continue;
    }
    const parts = k.split('.');
    let cur: Record<string, unknown> = clone;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!cur[part] || typeof cur[part] !== 'object' || Array.isArray(cur[part])) {
        cur[part] = {};
      }
      cur = cur[part] as Record<string, unknown>;
    }
    cur[parts[parts.length - 1]] = v;
  }
  return clone;
}

export function doc(firestoreDb: unknown, ...pathSegments: string[]): any {
  const flat = pathSegments.flatMap((s) => s.split('/').filter(Boolean));
  if (isRoomSegments(flat)) {
    if (flat.length === 2) {
      return {
        __bridgeType: 'doc',
        target: 'room',
        roomId: flat[1],
        id: flat[1],
        path: `rooms/${flat[1]}`,
      } satisfies BridgeDocRef;
    }
    if (flat.length === 4 && flat[2] === 'players') {
      return {
        __bridgeType: 'doc',
        target: 'player',
        roomId: flat[1],
        playerId: flat[3],
        id: flat[3],
        path: `rooms/${flat[1]}/players/${flat[3]}`,
      } satisfies BridgeDocRef;
    }
  }
  return (fbDoc as (...args: unknown[]) => unknown)(firestoreDb, ...pathSegments);
}

export function collection(firestoreDb: unknown, ...pathSegments: string[]): any {
  const flat = pathSegments.flatMap((s) => s.split('/').filter(Boolean));
  if (isRoomSegments(flat)) {
    if (flat.length === 1) {
      return {
        __bridgeType: 'collection',
        target: 'rooms',
        path: 'rooms',
      } satisfies BridgeCollectionRef;
    }
    if (flat.length === 3 && flat[2] === 'players') {
      return {
        __bridgeType: 'collection',
        target: 'players',
        roomId: flat[1],
        path: `rooms/${flat[1]}/players`,
      } satisfies BridgeCollectionRef;
    }
  }
  return (fbCollection as (...args: unknown[]) => unknown)(firestoreDb, ...pathSegments);
}

export function where(field: string, op: string, value: unknown): any {
  return {
    __bridgeConstraint: true,
    kind: 'where',
    field,
    op,
    value,
    __fb: fbWhere(field, op as any, value),
  };
}

export function orderBy(field: string, direction: 'asc' | 'desc' = 'asc'): any {
  return {
    __bridgeConstraint: true,
    kind: 'orderBy',
    field,
    direction,
    __fb: fbOrderBy(field, direction),
  };
}

export function limit(limitCount: number): any {
  return {
    __bridgeConstraint: true,
    kind: 'limit',
    limitCount,
    __fb: fbLimit(limitCount),
  };
}

export function query(baseRef: any, ...constraints: any[]): any {
  if (isBridgeCollection(baseRef)) {
    return {
      __bridgeType: 'query',
      base: baseRef,
      constraints: constraints.filter((c) => c && c.__bridgeConstraint),
    } satisfies BridgeQueryRef;
  }
  const fbConstraints = constraints.map((c) => (c && c.__fb ? c.__fb : c));
  return (fbQuery as (...args: unknown[]) => unknown)(baseRef, ...fbConstraints);
}

async function fetchRoomFullSafe(roomId: string): Promise<RoomFullPayload | null> {
  try {
    return await enterpriseFetch<RoomFullPayload>(
      `/api/enterprise/rooms/${encodeURIComponent(roomId)}`
    );
  } catch (err) {
    const e = err as { status?: number };
    if (e.status === 404) return null;
    throw err;
  }
}

export async function getDoc(ref: any): Promise<BridgeDocSnapshot> {
  if (isBridgeDoc(ref)) {
    const full = await fetchRoomFullSafe(ref.roomId);
    if (!full) return makeDocSnap(ref.id, null, ref);
    if (ref.target === 'room') {
      return makeDocSnap(ref.roomId, full.room, ref);
    }
    const player = ref.playerId ? full.players[ref.playerId] || null : null;
    return makeDocSnap(ref.id, player, ref);
  }
  return (await fbGetDoc(ref)) as unknown as BridgeDocSnapshot;
}

export async function getDocs(refOrQuery: any): Promise<BridgeQuerySnapshot> {
  const isCol = isBridgeCollection(refOrQuery);
  const isQ = isBridgeQuery(refOrQuery);
  if (!isCol && !isQ) {
    return (await fbGetDocs(refOrQuery)) as unknown as BridgeQuerySnapshot;
  }

  const base = isQ ? refOrQuery.base : refOrQuery;
  const constraints: BridgeConstraint[] = isQ ? refOrQuery.constraints : [];

  if (base.target === 'players' && base.roomId) {
    const full = await fetchRoomFullSafe(base.roomId);
    const list = full
      ? Object.entries(full.players).map(([pid, pdata]) => ({
          id: pid,
          data: pdata,
          ref: makePlayerDocRef(base.roomId!, pid),
        }))
      : [];
    return makeQuerySnap(list);
  }

  // Lightweight Lobby header query
  const qs = new URLSearchParams();
  let codeLookup: string | null = null;

  for (const c of constraints) {
    if (c.kind === 'where' && c.op === '==') {
      if (c.field === 'roomCode') codeLookup = String(c.value || '');
      else if (c.field === 'hostId') qs.set('hostId', String(c.value || ''));
      else if (c.field === 'gameId') qs.set('gameId', String(c.value || ''));
    } else if (c.kind === 'limit' && c.limitCount) {
      qs.set('pageSize', String(c.limitCount));
    }
  }

  if (codeLookup) {
    try {
      const found = await enterpriseFetch<Record<string, unknown>>(
        `/api/enterprise/lobby/rooms/by-code/${encodeURIComponent(codeLookup)}`
      );
      const roomId = String(found.id);
      return makeQuerySnap([{ id: roomId, data: found, ref: makeRoomDocRef(roomId) }]);
    } catch (err) {
      const e = err as { status?: number };
      if (e.status === 404) return makeQuerySnap([]);
      throw err;
    }
  }

  const res = await enterpriseFetch<{ items: Array<Record<string, unknown>> }>(
    `/api/enterprise/lobby/rooms?${qs.toString()}`
  );
  return makeQuerySnap(
    (res.items || []).map((item) => {
      const roomId = String(item.id);
      return { id: roomId, data: item, ref: makeRoomDocRef(roomId) };
    })
  );
}

export async function setDoc(
  ref: any,
  data: any,
  options?: { merge?: boolean }
): Promise<void> {
  if (isBridgeDoc(ref)) {
    if (ref.target === 'room') {
      if (options?.merge) {
        await enterpriseFetch(`/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}`, {
          method: 'PATCH',
          body: JSON.stringify(data),
        });
      } else {
        await enterpriseFetch(`/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}`, {
          method: 'PUT',
          body: JSON.stringify(data),
        });
      }
      return;
    }
    if (ref.target === 'player' && ref.playerId) {
      await enterpriseFetch(
        `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}/players/${encodeURIComponent(
          ref.playerId
        )}?merge=${options?.merge ? 'true' : 'false'}`,
        {
          method: 'PUT',
          body: JSON.stringify(data),
        }
      );
      return;
    }
  }
  return fbSetDoc(ref, data as any, options as any);
}

export async function updateDoc(
  ref: any,
  dataOrField: any,
  ...moreFieldsAndValues: any[]
): Promise<void> {
  if (isBridgeDoc(ref)) {
    const payload = normalizeUpdatePayload(dataOrField, moreFieldsAndValues);
    if (ref.target === 'room') {
      await enterpriseFetch(`/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return;
    }
    if (ref.target === 'player' && ref.playerId) {
      await enterpriseFetch(
        `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}/players/${encodeURIComponent(
          ref.playerId
        )}?merge=true`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );
      return;
    }
  }
  if (moreFieldsAndValues.length > 0 || dataOrField instanceof FieldPath || typeof dataOrField === 'string') {
    const mappedFirst =
      dataOrField instanceof FieldPath ? new FbFieldPath(...dataOrField.segments) : dataOrField;
    const mappedRest = moreFieldsAndValues.map((arg, idx) =>
      idx % 2 === 1 && arg instanceof FieldPath ? new FbFieldPath(...arg.segments) : arg
    );
    return (fbUpdateDoc as (...args: any[]) => Promise<void>)(ref, mappedFirst, ...mappedRest);
  }
  return fbUpdateDoc(ref, dataOrField as any);
}

export async function deleteDoc(ref: any): Promise<void> {
  if (isBridgeDoc(ref)) {
    if (ref.target === 'room') {
      await enterpriseFetch(`/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}`, {
        method: 'DELETE',
      });
      return;
    }
    if (ref.target === 'player' && ref.playerId) {
      await enterpriseFetch(
        `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}/players/${encodeURIComponent(
          ref.playerId
        )}`,
        {
          method: 'DELETE',
        }
      );
      return;
    }
  }
  return fbDeleteDoc(ref);
}

export function writeBatch(firestoreDb: unknown): any {
  const bridgeOps: Array<{
    type: 'set' | 'update' | 'delete';
    target: 'room' | 'player';
    roomId: string;
    playerId?: string;
    data?: Record<string, unknown>;
  }> = [];
  let fbBatch: ReturnType<typeof fbWriteBatch> | null = null;

  return {
    set(ref: any, data: any, opts?: { merge?: boolean }) {
      if (isBridgeDoc(ref)) {
        bridgeOps.push({
          type: opts?.merge ? 'update' : 'set',
          target: ref.target,
          roomId: ref.roomId,
          playerId: ref.playerId,
          data: data as Record<string, unknown>,
        });
      } else {
        if (!fbBatch) fbBatch = fbWriteBatch(firestoreDb as any);
        fbBatch.set(ref, data as any, opts as any);
      }
      return this;
    },
    update(ref: any, dataOrField: any, ...more: any[]) {
      if (isBridgeDoc(ref)) {
        bridgeOps.push({
          type: 'update',
          target: ref.target,
          roomId: ref.roomId,
          playerId: ref.playerId,
          data: normalizeUpdatePayload(dataOrField, more),
        });
      } else {
        if (!fbBatch) fbBatch = fbWriteBatch(firestoreDb as any);
        (fbBatch.update as (...args: any[]) => any)(ref, dataOrField, ...more);
      }
      return this;
    },
    delete(ref: any) {
      if (isBridgeDoc(ref)) {
        bridgeOps.push({
          type: 'delete',
          target: ref.target,
          roomId: ref.roomId,
          playerId: ref.playerId,
        });
      } else {
        if (!fbBatch) fbBatch = fbWriteBatch(firestoreDb as any);
        fbBatch.delete(ref);
      }
      return this;
    },
    async commit() {
      if (bridgeOps.length > 0) {
        await enterpriseFetch('/api/enterprise/rooms/batch', {
          method: 'POST',
          body: JSON.stringify({ ops: bridgeOps }),
        });
      }
      if (fbBatch) {
        await fbBatch.commit();
      }
    },
  };
}

/**
 * Optimistic Concurrency Transaction matching Firestore `runTransaction` semantics.
 * Automatically retries up to 4 times on HTTP 409 version conflicts.
 */
export async function runTransaction<T>(
  firestoreDb: unknown,
  updateFunction: (tx: any) => Promise<T>
): Promise<T> {
  const MAX_RETRIES = 4;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const readVersions = new Map<string, number>();
    const pendingOps: Array<{
      type: 'set' | 'update' | 'delete';
      target: 'room' | 'player';
      roomId: string;
      playerId?: string;
      data?: Record<string, unknown>;
    }> = [];
    let touchedNonBridge = false;

    const tx = {
      async get(ref: any) {
        if (!isBridgeDoc(ref)) {
          touchedNonBridge = true;
          return fbGetDoc(ref);
        }
        const full = await fetchRoomFullSafe(ref.roomId);
        if (!full) return makeDocSnap(ref.id, null, ref);
        readVersions.set(ref.roomId, full.version);
        if (ref.target === 'room') {
          return makeDocSnap(ref.roomId, full.room, ref);
        }
        return makeDocSnap(
          ref.id,
          ref.playerId ? full.players[ref.playerId] || null : null,
          ref
        );
      },
      set(ref: any, data: any, opts?: { merge?: boolean }) {
        if (isBridgeDoc(ref)) {
          pendingOps.push({
            type: opts?.merge ? 'update' : 'set',
            target: ref.target,
            roomId: ref.roomId,
            playerId: ref.playerId,
            data: data as Record<string, unknown>,
          });
        } else {
          touchedNonBridge = true;
        }
        return tx;
      },
      update(ref: any, dataOrField: any, ...more: any[]) {
        if (isBridgeDoc(ref)) {
          pendingOps.push({
            type: 'update',
            target: ref.target,
            roomId: ref.roomId,
            playerId: ref.playerId,
            data: normalizeUpdatePayload(dataOrField, more),
          });
        } else {
          touchedNonBridge = true;
        }
        return tx;
      },
      delete(ref: any) {
        if (isBridgeDoc(ref)) {
          pendingOps.push({
            type: 'delete',
            target: ref.target,
            roomId: ref.roomId,
            playerId: ref.playerId,
          });
        } else {
          touchedNonBridge = true;
        }
        return tx;
      },
    };

    if (touchedNonBridge) {
      return fbRunTransaction(firestoreDb as any, updateFunction);
    }

    const result = await updateFunction(tx);
    if (pendingOps.length === 0) return result;

    // Fast path: single room update with optimistic version check
    if (
      pendingOps.length === 1 &&
      pendingOps[0].target === 'room' &&
      pendingOps[0].type === 'update'
    ) {
      const op = pendingOps[0];
      const expectedVersion = readVersions.get(op.roomId);
      try {
        await enterpriseFetch(`/api/enterprise/rooms/${encodeURIComponent(op.roomId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            ...(op.data || {}),
            ...(expectedVersion !== undefined ? { expectedVersion } : {}),
          }),
        });
        return result;
      } catch (err) {
        const e = err as { status?: number };
        if (e.status === 409 && attempt < MAX_RETRIES - 1) {
          await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }

    // Multi-op transaction commit via atomic batch
    await enterpriseFetch('/api/enterprise/rooms/batch', {
      method: 'POST',
      body: JSON.stringify({ ops: pendingOps }),
    });
    return result;
  }

  throw new Error('Room transaction failed after maximum optimistic retries');
}

export function onSnapshot(
  refOrQuery: any,
  onNext: (snap: BridgeDocSnapshot & BridgeQuerySnapshot) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const emitNext = onNext as unknown as (snap: BridgeDocSnapshot | BridgeQuerySnapshot) => void;

  // 1. Single Room Document Listener -> Room-Isolated WS Channel `room:<id>`
  if (isBridgeDoc(refOrQuery) && refOrQuery.target === 'room') {
    const roomId = refOrQuery.roomId;
    const roomRef = refOrQuery;
    let active = true;

    void fetchRoomFullSafe(roomId)
      .then((full) => {
        if (!active) return;
        emitNext(makeDocSnap(roomId, full ? full.room : null, roomRef));
      })
      .catch((err) => onError?.(err instanceof Error ? err : new Error(String(err))));

    const unsub = enterpriseWsClient.subscribe(`room:${roomId}`, (evt: EnterpriseWsEvent) => {
      if (!active) return;
      if (evt.type === 'enterprise:room_deleted') {
        emitNext(makeDocSnap(roomId, null, roomRef));
      } else if (evt.type === 'enterprise:room_snapshot') {
        const full = evt.payload as RoomFullPayload | null;
        emitNext(makeDocSnap(roomId, full ? full.room : null, roomRef));
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }

  // 2. Room Players Subcollection Listener -> Room-Isolated WS Channel `room:<id>`
  if (isBridgeCollection(refOrQuery) && refOrQuery.target === 'players' && refOrQuery.roomId) {
    const roomId = refOrQuery.roomId;
    let active = true;

    const emitPlayers = (full: RoomFullPayload | null) => {
      const rows = full
        ? Object.entries(full.players).map(([pid, pdata]) => ({
            id: pid,
            data: pdata,
            ref: makePlayerDocRef(roomId, pid),
          }))
        : [];
      emitNext(makeQuerySnap(rows));
    };

    void fetchRoomFullSafe(roomId)
      .then((full) => {
        if (active) emitPlayers(full);
      })
      .catch((err) => onError?.(err instanceof Error ? err : new Error(String(err))));

    const unsub = enterpriseWsClient.subscribe(`room:${roomId}`, (evt: EnterpriseWsEvent) => {
      if (!active) return;
      if (evt.type === 'enterprise:room_deleted') {
        emitPlayers(null);
      } else if (evt.type === 'enterprise:room_snapshot') {
        emitPlayers((evt.payload as RoomFullPayload | null) || null);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }

  // 3. Lightweight Lobby Rooms List Listener -> Channel `lobby:updates` (NO heavy board JSON)
  const isLobbyCol = isBridgeCollection(refOrQuery) && refOrQuery.target === 'rooms';
  const isLobbyQuery = isBridgeQuery(refOrQuery) && refOrQuery.base.target === 'rooms';
  if (isLobbyCol || isLobbyQuery) {
    let active = true;
    const lobbyMap = new Map<string, Record<string, unknown>>();
    const constraints: BridgeConstraint[] = isLobbyQuery ? refOrQuery.constraints : [];
    const limitConstraint = constraints.find((c) => c.kind === 'limit')?.limitCount || 30;
    const gameFilter = constraints.find((c) => c.kind === 'where' && c.field === 'gameId')?.value;

    const emitLobby = () => {
      const rows = Array.from(lobbyMap.entries())
        .filter(([, data]) => (!gameFilter ? true : data.gameId === gameFilter))
        .sort((a, b) =>
          String(b[1].createdAt || '').localeCompare(String(a[1].createdAt || ''))
        )
        .slice(0, limitConstraint)
        .map(([id, data]) => ({ id, data, ref: makeRoomDocRef(id) }));
      emitNext(makeQuerySnap(rows));
    };

    void enterpriseFetch<{ items: Array<Record<string, unknown>> }>(
      `/api/enterprise/lobby/rooms?pageSize=${limitConstraint}${
        gameFilter ? `&gameId=${encodeURIComponent(String(gameFilter))}` : ''
      }`
    )
      .then((res) => {
        if (!active) return;
        lobbyMap.clear();
        for (const item of res.items || []) {
          lobbyMap.set(String(item.id), item);
        }
        emitLobby();
      })
      .catch((err) => onError?.(err instanceof Error ? err : new Error(String(err))));

    const unsub = enterpriseWsClient.subscribe('lobby:updates', (evt: EnterpriseWsEvent) => {
      if (!active) return;
      if (evt.type === 'enterprise:lobby_snapshot' && Array.isArray(evt.payload)) {
        lobbyMap.clear();
        for (const item of evt.payload as Array<Record<string, unknown>>) {
          lobbyMap.set(String(item.id), item);
        }
        emitLobby();
      } else if (evt.type === 'enterprise:lobby_upsert' && evt.payload) {
        const header = evt.payload as Record<string, unknown>;
        lobbyMap.set(String(header.id), applyClientDotPatch(lobbyMap.get(String(header.id)) || {}, header));
        emitLobby();
      } else if (evt.type === 'enterprise:lobby_removed' && evt.roomId) {
        lobbyMap.delete(evt.roomId);
        emitLobby();
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }

  return fbOnSnapshot(refOrQuery, onNext as any, onError as any);
}
