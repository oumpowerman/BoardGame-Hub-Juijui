import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_ROOM_TTL_MS,
  ROOM_TTL_MS,
  applyDotPatch,
  extractLobbyHeader,
  getHotRoomsMap,
  getLruRoom,
  hasLobbyHeaderChanged,
  isHeaderExpired,
  resetLruRoomsForTests,
  setLruRoom,
  splitRoomPayload,
  mergeRoomFromSplit,
} from '../rooms/roomCacheAndPatch.ts';
import type { LobbyRoomHeader } from '../types.ts';

function makeHeader(overrides: Partial<LobbyRoomHeader> = {}): LobbyRoomHeader {
  const nowIso = new Date('2026-01-01T12:00:00.000Z').toISOString();
  return {
    id: 'room_1',
    roomCode: '4821',
    roomName: 'โต๊ะปาร์ตี้',
    gameId: 'cheese-thief',
    hostId: 'host_1',
    hostName: 'หัวหน้าโต๊ะ',
    status: 'lobby',
    playerCount: 3,
    maxPlayers: 8,
    ipadConnected: false,
    speakerMode: 'ipad',
    lastActivityAt: nowIso,
    expiresAt: new Date(Date.parse(nowIso) + ROOM_TTL_MS).toISOString(),
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

describe('Room Cache, Lobby Header Diff & Dot-Patch Engine', () => {
  beforeEach(() => {
    resetLruRoomsForTests();
  });

  it('extractLobbyHeader computes 2h TTL for active rooms and 15m TTL for empty rooms', () => {
    const baseMs = Date.parse('2026-01-01T12:00:00.000Z');
    const baseIso = new Date(baseMs).toISOString();

    const active = extractLobbyHeader(
      'room_active',
      {
        roomCode: '1234',
        gameId: 'werewolf',
        playerCount: 4,
        ctIpadConnected: true,
        lastActivityAt: baseIso,
      },
      baseMs
    );
    assert.equal(active.ipadConnected, true);
    assert.equal(Date.parse(active.expiresAt), baseMs + ROOM_TTL_MS);

    const empty = extractLobbyHeader(
      'room_empty',
      {
        roomCode: '9999',
        gameId: 'werewolf',
        playerCount: 0,
        lastActivityAt: baseIso,
      },
      baseMs
    );
    assert.equal(Date.parse(empty.expiresAt), baseMs + EMPTY_ROOM_TTL_MS);
  });

  it('hasLobbyHeaderChanged ignores pure in-game updates and detects lobby-visible changes', () => {
    const prev = makeHeader();

    // Pure in-game activity only updates timestamps / ipad flags — lobby stays quiet
    const sameLobbyView = makeHeader({
      updatedAt: '2026-01-01T12:05:00.000Z',
      lastActivityAt: '2026-01-01T12:05:00.000Z',
      ipadConnected: true,
    });
    assert.equal(hasLobbyHeaderChanged(prev, sameLobbyView), false);

    // Player join/leave, status transition, or room rename MUST broadcast to Lobby
    assert.equal(
      hasLobbyHeaderChanged(prev, makeHeader({ playerCount: 4 })),
      true
    );
    assert.equal(
      hasLobbyHeaderChanged(prev, makeHeader({ status: 'playing' })),
      true
    );
    assert.equal(
      hasLobbyHeaderChanged(prev, makeHeader({ roomName: 'เปลี่ยนชื่อห้อง' })),
      true
    );
    assert.equal(hasLobbyHeaderChanged(null, prev), true);
  });

  it('applyDotPatch updates nested paths immutably and blocks prototype pollution', () => {
    const original: Record<string, unknown> = {
      status: 'playing',
      gameState: { round: 1, votes: { p1: 'p2' } },
    };

    const patched = applyDotPatch(original, {
      'gameState.round': 2,
      'gameState.votes.p2': 'p3',
      '__proto__.polluted': true,
      'constructor.prototype.polluted': true,
      'gameState.prototype.hack': 'bad',
      __proto__: { evil: true },
    });

    // Immutability & nested updates
    assert.equal((original.gameState as Record<string, unknown>).round, 1);
    assert.equal((patched.gameState as Record<string, unknown>).round, 2);
    assert.deepEqual((patched.gameState as Record<string, unknown>).votes, {
      p1: 'p2',
      p2: 'p3',
    });

    // Zero prototype pollution
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
    assert.equal(({} as Record<string, unknown>).evil, undefined);
    assert.equal(
      Object.prototype.hasOwnProperty.call(
        patched.gameState as Record<string, unknown>,
        'prototype'
      ),
      false
    );
  });

  it('splitRoomPayload and mergeRoomFromSplit preserve envelope fields and gameState', () => {
    const payload: Record<string, unknown> = {
      roomCode: '7777',
      roomName: 'Ayutthaya Table',
      gameId: 'ayutthaya',
      hostId: 'u_host',
      hostName: 'Host',
      status: 'playing',
      playerCount: 5,
      maxPlayers: 8,
      hostTierId: 'pro',
      gameState: { phase: 'day', turn: 3 },
    };
    const { header, envelopeFields, gameState } = splitRoomPayload(
      'room_ay',
      payload
    );
    assert.equal(envelopeFields.hostTierId, 'pro');
    assert.deepEqual(gameState, { phase: 'day', turn: 3 });

    const merged = mergeRoomFromSplit(header, envelopeFields, gameState);
    assert.equal(merged.id, 'room_ay');
    assert.equal(merged.hostTierId, 'pro');
    assert.deepEqual(merged.gameState, { phase: 'day', turn: 3 });
  });

  it('isHeaderExpired enforces 15m TTL for empty rooms and 2h TTL for active rooms', () => {
    const baseMs = Date.parse('2026-01-01T12:00:00.000Z');
    const active = makeHeader({
      playerCount: 3,
      lastActivityAt: new Date(baseMs).toISOString(),
      expiresAt: new Date(baseMs + ROOM_TTL_MS).toISOString(),
    });
    assert.equal(isHeaderExpired(active, baseMs + 60 * 60 * 1000), false);
    assert.equal(isHeaderExpired(active, baseMs + ROOM_TTL_MS + 1000), true);

    const empty = makeHeader({
      playerCount: 0,
      lastActivityAt: new Date(baseMs).toISOString(),
      expiresAt: new Date(baseMs + ROOM_TTL_MS).toISOString(),
    });
    assert.equal(isHeaderExpired(empty, baseMs + 10 * 60 * 1000), false);
    assert.equal(isHeaderExpired(empty, baseMs + EMPTY_ROOM_TTL_MS + 1), true);
  });

  it('bounded LRU cache evicts the least-recently-used room when capacity is exceeded', () => {
    const makeEntry = (id: string) => ({
      doc: { id, room: { id }, players: {}, version: 1 },
      header: makeHeader({ id }),
      lastAccessedMs: Date.now(),
      lastSyncedDbMs: Date.now(),
    });

    setLruRoom('r1', makeEntry('r1'), 2);
    setLruRoom('r2', makeEntry('r2'), 2);
    // Access r1 so r2 becomes the least recently used entry
    assert.ok(getLruRoom('r1'));

    setLruRoom('r3', makeEntry('r3'), 2);

    assert.equal(getHotRoomsMap().size, 2);
    assert.equal(getLruRoom('r2'), undefined);
    assert.ok(getLruRoom('r1'));
    assert.ok(getLruRoom('r3'));
  });
});
