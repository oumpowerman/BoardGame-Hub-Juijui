/**
 * Zero-Firebase Enterprise Persistence & Realtime Bridge for all 11 TabletopNexus Games.
 *
 * Exposes familiar document/collection primitives (`doc`, `collection`, `getDoc`, `getDocs`,
 * `setDoc`, `updateDoc`, `deleteDoc`, `runTransaction`, `writeBatch`, `query`, `where`,
 * `orderBy`, `limit`, `onSnapshot`) backed 100% by Supabase PostgreSQL (`/api/enterprise/*`)
 * and Supabase Realtime (with automatic local WebSocket fallback in dev).
 *
 * Zero bytes of `firebase/*` SDK are imported here.
 */
import { enterpriseFetch } from './enterpriseAuthSession';
import { enterpriseWsClient, EnterpriseWsEvent } from './enterpriseWsClient';
import { createRequestCoalescer } from '../utils/sharedWifiThrottle';
import {
  acquireRoomAdaptivePoller,
  attachJitteredWakeListener,
  attachLobbyAdaptivePoller,
} from './roomAdaptivePoller';

export type Unsubscribe = () => void;

export interface Transaction {
  get(ref: any): Promise<BridgeDocSnapshot>;
  set(ref: any, data: any, opts?: { merge?: boolean }): Transaction;
  update(ref: any, dataOrField: any, ...more: any[]): Transaction;
  delete(ref: any): Transaction;
}

export class Timestamp {
  public readonly seconds: number;
  public readonly nanoseconds: number;

  constructor(seconds: number, nanoseconds = 0) {
    this.seconds = Math.floor(seconds);
    this.nanoseconds = Math.floor(nanoseconds);
  }

  static now(): Timestamp {
    return Timestamp.fromMillis(Date.now());
  }

  static fromDate(date: Date): Timestamp {
    return Timestamp.fromMillis(date.getTime());
  }

  static fromMillis(milliseconds: number): Timestamp {
    const seconds = Math.floor(milliseconds / 1000);
    const nanoseconds = Math.floor((milliseconds - seconds * 1000) * 1e6);
    return new Timestamp(seconds, nanoseconds);
  }

  toMillis(): number {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6);
  }

  toDate(): Date {
    return new Date(this.toMillis());
  }

  toJSON(): string {
    return this.toDate().toISOString();
  }
}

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

interface RoomBatchCommitResponse {
  ok: boolean;
  touchedRoomIds?: string[];
  deletedRoomIds?: string[];
  snapshots?: RoomFullPayload[];
}

function isRoomFullPayload(value: unknown): value is RoomFullPayload {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<RoomFullPayload>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    Boolean(candidate.room && typeof candidate.room === 'object') &&
    Boolean(candidate.players && typeof candidate.players === 'object')
  );
}

const roomFetchCoalescer = createRequestCoalescer<RoomFullPayload | null>(2_500);
const lobbyFetchCoalescer = createRequestCoalescer<{
  items: Array<Record<string, unknown>>;
}>(2_500);


function applyAuthoritativeRoomDoc(doc: unknown): void {
  if (isRoomFullPayload(doc)) {
    roomFetchCoalescer.invalidate(doc.id);
    lobbyFetchCoalescer.invalidate();
    enterpriseWsClient.publishLocalRoomSnapshot(doc);
  }
}

function applyBatchCommitResult(res: RoomBatchCommitResponse | undefined): void {
  if (!res) return;
  if (Array.isArray(res.deletedRoomIds)) {
    for (const deletedId of res.deletedRoomIds) {
      if (typeof deletedId === 'string' && deletedId.trim()) {
        roomFetchCoalescer.invalidate(deletedId);
        lobbyFetchCoalescer.invalidate();
        enterpriseWsClient.publishLocalRoomDeleted(deletedId);
      }
    }
  }
  if (Array.isArray(res.snapshots)) {
    for (const snap of res.snapshots) {
      applyAuthoritativeRoomDoc(snap);
    }
  }
}

function isBridgeDoc(ref: unknown): ref is BridgeDocRef {
  return Boolean(
    ref && typeof ref === 'object' && (ref as BridgeDocRef).__bridgeType === 'doc'
  );
}

function isBridgeCollection(ref: unknown): ref is BridgeCollectionRef {
  return Boolean(
    ref &&
      typeof ref === 'object' &&
      (ref as BridgeCollectionRef).__bridgeType === 'collection'
  );
}

function isBridgeQuery(ref: unknown): ref is BridgeQueryRef {
  return Boolean(
    ref &&
      typeof ref === 'object' &&
      (ref as BridgeQueryRef).__bridgeType === 'query'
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

export function doc(_firestoreDb: unknown, ...pathSegments: string[]): any {
  const flat = pathSegments.flatMap((s) => s.split('/').filter(Boolean));
  if (isRoomSegments(flat)) {
    if (flat.length === 2) {
      return makeRoomDocRef(flat[1]);
    }
    if (flat.length === 4 && flat[2] === 'players') {
      return makePlayerDocRef(flat[1], flat[3]);
    }
  }
  throw new Error(
    `Unsupported collection path "${flat.join('/')}" — all non-room records use Supabase /api/enterprise endpoints.`
  );
}

export function collection(_firestoreDb: unknown, ...pathSegments: string[]): any {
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
  throw new Error(
    `Unsupported collection path "${flat.join('/')}" — all non-room records use Supabase /api/enterprise endpoints.`
  );
}

export function where(field: string, op: string, value: unknown): any {
  return {
    __bridgeConstraint: true,
    kind: 'where',
    field,
    op,
    value,
  } satisfies BridgeConstraint;
}

export function orderBy(field: string, direction: 'asc' | 'desc' = 'asc'): any {
  return {
    __bridgeConstraint: true,
    kind: 'orderBy',
    field,
    direction,
  } satisfies BridgeConstraint;
}

export function limit(limitCount: number): any {
  return {
    __bridgeConstraint: true,
    kind: 'limit',
    limitCount,
  } satisfies BridgeConstraint;
}

export function query(baseRef: any, ...constraints: any[]): any {
  if (!isBridgeCollection(baseRef)) {
    throw new Error('Unsupported non-room query in Supabase room bridge');
  }
  return {
    __bridgeType: 'query',
    base: baseRef,
    constraints: constraints.filter((c) => c && c.__bridgeConstraint),
  } satisfies BridgeQueryRef;
}

async function fetchRoomFullSafe(
  roomId: string,
  options?: { force?: boolean }
): Promise<RoomFullPayload | null> {
  return roomFetchCoalescer.run(
    roomId,
    async () => {
      try {
        return await enterpriseFetch<RoomFullPayload>(
          `/api/enterprise/rooms/${encodeURIComponent(roomId)}`
        );
      } catch (err) {
        const e = err as { status?: number };
        if (e.status === 404) return null;
        throw err;
      }
    },
    options
  );
}

export async function getDoc(ref: any): Promise<BridgeDocSnapshot> {
  if (!isBridgeDoc(ref)) {
    return makeDocSnap('unknown', null);
  }
  const full = await fetchRoomFullSafe(ref.roomId, { force: true });
  if (!full) return makeDocSnap(ref.id, null, ref);
  if (ref.target === 'room') {
    return makeDocSnap(ref.roomId, full.room, ref);
  }
  const player = ref.playerId ? full.players[ref.playerId] || null : null;
  return makeDocSnap(ref.id, player, ref);
}

export async function getDocs(refOrQuery: any): Promise<BridgeQuerySnapshot> {
  const isCol = isBridgeCollection(refOrQuery);
  const isQ = isBridgeQuery(refOrQuery);
  if (!isCol && !isQ) {
    return makeQuerySnap([]);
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
  if (!isBridgeDoc(ref)) return;
  if (ref.target === 'room') {
    if (options?.merge) {
      const updated = await enterpriseFetch<RoomFullPayload>(
        `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(data),
        }
      );
      applyAuthoritativeRoomDoc(updated);
    } else {
      const created = await enterpriseFetch<RoomFullPayload>(
        `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}`,
        {
          method: 'PUT',
          body: JSON.stringify(data),
        }
      );
      applyAuthoritativeRoomDoc(created);
    }
    return;
  }
  if (ref.target === 'player' && ref.playerId) {
    const updated = await enterpriseFetch<RoomFullPayload>(
      `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}/players/${encodeURIComponent(
        ref.playerId
      )}?merge=${options?.merge ? 'true' : 'false'}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      }
    );
    applyAuthoritativeRoomDoc(updated);
  }
}

export async function updateDoc(
  ref: any,
  dataOrField: any,
  ...moreFieldsAndValues: any[]
): Promise<void> {
  if (!isBridgeDoc(ref)) return;
  const payload = normalizeUpdatePayload(dataOrField, moreFieldsAndValues);
  if (ref.target === 'room') {
    const updated = await enterpriseFetch<RoomFullPayload>(
      `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    applyAuthoritativeRoomDoc(updated);
    return;
  }
  if (ref.target === 'player' && ref.playerId) {
    const updated = await enterpriseFetch<RoomFullPayload>(
      `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}/players/${encodeURIComponent(
        ref.playerId
      )}?merge=true`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
    applyAuthoritativeRoomDoc(updated);
  }
}

export async function deleteDoc(ref: any): Promise<void> {
  if (!isBridgeDoc(ref)) return;
  if (ref.target === 'room') {
    await enterpriseFetch(`/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}`, {
      method: 'DELETE',
    });
    roomFetchCoalescer.invalidate(ref.roomId);
    lobbyFetchCoalescer.invalidate();
    enterpriseWsClient.publishLocalRoomDeleted(ref.roomId);
    return;
  }
  if (ref.target === 'player' && ref.playerId) {
    const res = await enterpriseFetch<{ ok: boolean; doc?: RoomFullPayload | null }>(
      `/api/enterprise/rooms/${encodeURIComponent(ref.roomId)}/players/${encodeURIComponent(
        ref.playerId
      )}`,
      {
        method: 'DELETE',
      }
    );
    if (res?.doc) {
      applyAuthoritativeRoomDoc(res.doc);
    }
  }
}

export function writeBatch(_firestoreDb: unknown): any {
  const bridgeOps: Array<{
    type: 'set' | 'update' | 'delete';
    target: 'room' | 'player';
    roomId: string;
    playerId?: string;
    data?: Record<string, unknown>;
  }> = [];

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
      }
      return this;
    },
    async commit() {
      if (bridgeOps.length > 0) {
        const res = await enterpriseFetch<RoomBatchCommitResponse>(
          '/api/enterprise/rooms/batch',
          {
            method: 'POST',
            body: JSON.stringify({ ops: bridgeOps }),
          }
        );
        applyBatchCommitResult(res);
      }
    },
  };
}

/**
 * Optimistic Concurrency Transaction backed by Supabase PostgreSQL versioning.
 * Automatically retries up to 4 times on HTTP 409 version conflicts.
 */
export async function runTransaction<T>(
  _firestoreDb: unknown,
  updateFunction: (tx: Transaction) => Promise<T>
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

    const tx: Transaction = {
      async get(ref: any) {
        if (!isBridgeDoc(ref)) {
          return makeDocSnap('unknown', null);
        }
        const full = await fetchRoomFullSafe(ref.roomId, { force: true });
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
        }
        return tx;
      },
    };

    const result = await updateFunction(tx);
    if (pendingOps.length === 0) return result;

    if (
      pendingOps.length === 1 &&
      pendingOps[0].target === 'room' &&
      pendingOps[0].type === 'update'
    ) {
      const op = pendingOps[0];
      const expectedVersion = readVersions.get(op.roomId);
      try {
        const updated = await enterpriseFetch<RoomFullPayload>(
          `/api/enterprise/rooms/${encodeURIComponent(op.roomId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              ...(op.data || {}),
              ...(expectedVersion !== undefined ? { expectedVersion } : {}),
            }),
          }
        );
        applyAuthoritativeRoomDoc(updated);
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

    try {
      const expectedVersions = Object.fromEntries(readVersions.entries());
      const batchRes = await enterpriseFetch<RoomBatchCommitResponse>(
        '/api/enterprise/rooms/batch',
        {
          method: 'POST',
          body: JSON.stringify({ ops: pendingOps, expectedVersions }),
        }
      );
      applyBatchCommitResult(batchRes);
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

  throw new Error('Room transaction failed after maximum optimistic retries');
}

export function onSnapshot(
  refOrQuery: any,
  onNext: (snap: BridgeDocSnapshot & BridgeQuerySnapshot) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const emitNext = onNext as unknown as (
    snap: BridgeDocSnapshot | BridgeQuerySnapshot
  ) => void;

  // 1. Single Room Document Listener -> Room-Isolated Realtime Channel `room:<id>`
  if (isBridgeDoc(refOrQuery) && refOrQuery.target === 'room') {
    const roomId = refOrQuery.roomId;
    const roomRef = refOrQuery;
    let active = true;

    const unsub = enterpriseWsClient.subscribe(`room:${roomId}`, (evt: EnterpriseWsEvent) => {
      if (!active) return;
      if (evt.type === 'enterprise:room_deleted') {
        emitNext(makeDocSnap(roomId, null, roomRef));
      } else if (evt.type === 'enterprise:room_snapshot') {
        const full = evt.payload as RoomFullPayload | null;
        emitNext(makeDocSnap(roomId, full ? full.room : null, roomRef));
      }
    });

    const refresh = (force = false) => {
      void fetchRoomFullSafe(roomId, { force })
        .then((full) => {
          if (!active) return;
          enterpriseWsClient.publishLocalRoomSnapshot(full, roomId);
        })
        .catch((err) => onError?.(err instanceof Error ? err : new Error(String(err))));
    };

    refresh();

    const releasePoller = acquireRoomAdaptivePoller(
      roomId,
      (id) => fetchRoomFullSafe(id, { force: true }),
      onError
    );

    const detachWake = attachJitteredWakeListener(
      () => {
        if (active) refresh(true);
      },
      { minHiddenMs: 2_000, cooldownMs: 5_000 }
    );

    return () => {
      active = false;
      unsub();
      releasePoller();
      detachWake();
    };
  }

  // 2. Room Players Subcollection Listener -> Room-Isolated Realtime Channel `room:<id>`
  if (
    isBridgeCollection(refOrQuery) &&
    refOrQuery.target === 'players' &&
    refOrQuery.roomId
  ) {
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

    const unsub = enterpriseWsClient.subscribe(`room:${roomId}`, (evt: EnterpriseWsEvent) => {
      if (!active) return;
      if (evt.type === 'enterprise:room_deleted') {
        emitPlayers(null);
      } else if (evt.type === 'enterprise:room_snapshot') {
        emitPlayers((evt.payload as RoomFullPayload | null) || null);
      }
    });

    const refresh = (force = false) => {
      void fetchRoomFullSafe(roomId, { force })
        .then((full) => {
          if (active) {
            enterpriseWsClient.publishLocalRoomSnapshot(full, roomId);
          }
        })
        .catch((err) => onError?.(err instanceof Error ? err : new Error(String(err))));
    };

    refresh();

    const releasePoller = acquireRoomAdaptivePoller(
      roomId,
      (id) => fetchRoomFullSafe(id, { force: true }),
      onError
    );

    const detachWake = attachJitteredWakeListener(
      () => {
        if (active) refresh(true);
      },
      { minHiddenMs: 2_000, cooldownMs: 5_000 }
    );

    return () => {
      active = false;
      unsub();
      releasePoller();
      detachWake();
    };
  }

  // 3. Lightweight Lobby Rooms List Listener -> Channel `lobby:updates` (NO heavy board JSON)
  const isLobbyCol = isBridgeCollection(refOrQuery) && refOrQuery.target === 'rooms';
  const isLobbyQuery = isBridgeQuery(refOrQuery) && refOrQuery.base.target === 'rooms';
  if (isLobbyCol || isLobbyQuery) {
    let active = true;
    const lobbyMap = new Map<string, Record<string, unknown>>();
    const constraints: BridgeConstraint[] = isLobbyQuery ? refOrQuery.constraints : [];
    const limitConstraint =
      constraints.find((c) => c.kind === 'limit')?.limitCount || 30;
    const gameFilter = constraints.find(
      (c) => c.kind === 'where' && c.field === 'gameId'
    )?.value;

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

    const lobbyUrl = `/api/enterprise/lobby/rooms?pageSize=${limitConstraint}${
      gameFilter ? `&gameId=${encodeURIComponent(String(gameFilter))}` : ''
    }`;

    const refreshLobby = (force = false) => {
      void lobbyFetchCoalescer
        .run(
          lobbyUrl,
          () => enterpriseFetch<{ items: Array<Record<string, unknown>> }>(lobbyUrl),
          { force }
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
    };

    refreshLobby();

    const cleanGameFilter =
      typeof gameFilter === 'string' ? gameFilter.trim().toLowerCase() : '';
    const lobbyChannel = cleanGameFilter
      ? `lobby:game:${cleanGameFilter}`
      : 'lobby:updates';

    const unsub = enterpriseWsClient.subscribe(lobbyChannel, (evt: EnterpriseWsEvent) => {
      if (!active) return;
      if (evt.type === 'enterprise:lobby_snapshot' && Array.isArray(evt.payload)) {
        lobbyMap.clear();
        for (const item of evt.payload as Array<Record<string, unknown>>) {
          lobbyMap.set(String(item.id), item);
        }
        emitLobby();
      } else if (evt.type === 'enterprise:lobby_upsert' && evt.payload) {
        const header = evt.payload as Record<string, unknown>;
        lobbyMap.set(
          String(header.id),
          applyClientDotPatch(lobbyMap.get(String(header.id)) || {}, header)
        );
        emitLobby();
      } else if (evt.type === 'enterprise:lobby_removed' && evt.roomId) {
        lobbyMap.delete(evt.roomId);
        emitLobby();
      }
    });

    const releaseLobbyPoller = attachLobbyAdaptivePoller(lobbyChannel, () =>
      refreshLobby(true)
    );

    const detachWake = attachJitteredWakeListener(
      () => {
        if (active) refreshLobby(true);
      },
      { minHiddenMs: 3_000, cooldownMs: 8_000 }
    );

    return () => {
      active = false;
      unsub();
      releaseLobbyPoller();
      detachWake();
    };
  }

  return () => {};
}
