import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RoomVersionGuard } from './roomVersionGuard.ts';
import {
  EnterpriseWsClient,
  type EnterpriseWsEvent,
  type LocalRoomSnapshotPayload,
} from './enterpriseWsClient.ts';

function makeSnapshot(
  id: string,
  version: number,
  status = 'playing'
): LocalRoomSnapshotPayload {
  return {
    id,
    version,
    room: { id, status, version },
    players: { p1: { id: 'p1', name: 'Alice' } },
  };
}

describe('RoomVersionGuard (Monotonic Version Ordering)', () => {
  it('accepts strictly increasing versions and rejects duplicates or stale out-of-order packets', () => {
    const guard = new RoomVersionGuard();

    assert.equal(guard.shouldAcceptSnapshot('room_1', 1), true);
    assert.equal(guard.shouldAcceptSnapshot('room_1', 2), true);
    assert.equal(guard.shouldAcceptSnapshot('room_1', 5), true);

    // Duplicate broadcast echo of version 5 must be dropped
    assert.equal(guard.shouldAcceptSnapshot('room_1', 5), false);
    // Delayed out-of-order packets must be dropped
    assert.equal(guard.shouldAcceptSnapshot('room_1', 4), false);
    assert.equal(guard.shouldAcceptSnapshot('room_1', 1), false);
    // Next newer version passes
    assert.equal(guard.shouldAcceptSnapshot('room_1', 6), true);
    assert.equal(guard.getVersion('room_1'), 6);
  });

  it('isolates version tracking per room and resets cleanly on deletion or clear', () => {
    const guard = new RoomVersionGuard();

    assert.equal(guard.shouldAcceptSnapshot('room_A', 12), true);
    assert.equal(guard.shouldAcceptSnapshot('room_B', 1), true);
    assert.equal(guard.shouldAcceptSnapshot('room_A', 11), false);

    guard.resetRoom('room_A');
    assert.equal(guard.getVersion('room_A'), undefined);
    assert.equal(guard.shouldAcceptSnapshot('room_A', 1), true);
    assert.equal(guard.getVersion('room_B'), 1);

    guard.clearAll();
    assert.equal(guard.getVersion('room_B'), undefined);
  });

  it('gracefully accepts legacy snapshots without numeric versions', () => {
    const guard = new RoomVersionGuard();
    assert.equal(guard.shouldAcceptSnapshot('room_legacy', undefined), true);
    assert.equal(guard.shouldAcceptSnapshot('room_legacy', 0), true);
    assert.equal(guard.shouldAcceptSnapshot('room_legacy', Number.NaN), true);
  });
});

describe('EnterpriseWsClient Immediate Authoritative Sync & Broadcast Deduplication', () => {
  it('applies local HTTP snapshot immediately and drops duplicate/older broadcasts', async () => {
    const client = new EnterpriseWsClient();
    const roomEvents: EnterpriseWsEvent[] = [];
    const playerEvents: EnterpriseWsEvent[] = [];

    const unsubRoom = client.subscribe('room:r1', (evt) => roomEvents.push(evt));
    const unsubPlayers = client.subscribe('room:r1', (evt) => playerEvents.push(evt));

    // 1. Acting client receives HTTP PATCH response (v5) and applies immediately
    client.publishLocalRoomSnapshot(makeSnapshot('r1', 5));
    assert.equal(roomEvents.length, 1);
    assert.equal(playerEvents.length, 1);
    assert.equal(
      (roomEvents[0].payload as LocalRoomSnapshotPayload).version,
      5
    );

    // 2. Duplicate Realtime Broadcast echo (v5) arrives 120ms later -> silently dropped!
    client.publishLocalRoomSnapshot(makeSnapshot('r1', 5));
    assert.equal(roomEvents.length, 1);
    assert.equal(playerEvents.length, 1);

    // 3. Delayed out-of-order refresh or packet (v4) arrives -> silently dropped!
    client.publishLocalRoomSnapshot(makeSnapshot('r1', 4));
    assert.equal(roomEvents.length, 1);

    // 4. Another player moves -> Broadcast (v6) arrives -> applied immediately!
    client.publishLocalRoomSnapshot(makeSnapshot('r1', 6));
    assert.equal(roomEvents.length, 2);
    assert.equal(
      (roomEvents[1].payload as LocalRoomSnapshotPayload).version,
      6
    );

    // 5. A newly mounted listener receives the latest cached v6 via microtask
    const lateEvents: EnterpriseWsEvent[] = [];
    const unsubLate = client.subscribe('room:r1', (evt) => lateEvents.push(evt));
    await Promise.resolve();
    assert.equal(lateEvents.length, 1);
    assert.equal(
      (lateEvents[0].payload as LocalRoomSnapshotPayload).version,
      6
    );

    unsubRoom();
    unsubPlayers();
    unsubLate();
  });

  it('publishLocalRoomDeleted clears room, resets version guard, and updates active lobby channels', () => {
    const client = new EnterpriseWsClient();
    const roomEvents: EnterpriseWsEvent[] = [];
    const lobbyAllEvents: EnterpriseWsEvent[] = [];
    const lobbyGameEvents: EnterpriseWsEvent[] = [];

    const unsubRoom = client.subscribe('room:r_del', (evt) => roomEvents.push(evt));
    const unsubLobbyAll = client.subscribe('lobby:updates', (evt) =>
      lobbyAllEvents.push(evt)
    );
    const unsubLobbyGame = client.subscribe('lobby:game:werewolf', (evt) =>
      lobbyGameEvents.push(evt)
    );

    client.publishLocalRoomSnapshot(makeSnapshot('r_del', 8));
    assert.equal(roomEvents.length, 1);

    client.publishLocalRoomDeleted('r_del');
    assert.equal(roomEvents.length, 2);
    assert.equal(roomEvents[1].type, 'enterprise:room_deleted');
    assert.equal(lobbyAllEvents.length, 1);
    assert.equal(lobbyAllEvents[0].type, 'enterprise:lobby_removed');
    assert.equal(lobbyAllEvents[0].roomId, 'r_del');
    assert.equal(lobbyGameEvents.length, 1);
    assert.equal(lobbyGameEvents[0].roomId, 'r_del');

    // After deletion reset, a recreated room with version 1 is accepted cleanly
    client.publishLocalRoomSnapshot(makeSnapshot('r_del', 1, 'lobby'));
    assert.equal(roomEvents.length, 3);
    assert.equal(
      (roomEvents[2].payload as LocalRoomSnapshotPayload).version,
      1
    );

    unsubRoom();
    unsubLobbyAll();
    unsubLobbyGame();
  });

  it('resets version tracking when the last subscriber leaves a room channel', () => {
    const client = new EnterpriseWsClient();
    const firstVisit: EnterpriseWsEvent[] = [];
    const unsub1 = client.subscribe('room:r_reenter', (evt) =>
      firstVisit.push(evt)
    );

    client.publishLocalRoomSnapshot(makeSnapshot('r_reenter', 10));
    assert.equal(firstVisit.length, 1);
    unsub1();

    // Re-entering later with a fresh room at version 2 must be accepted
    const secondVisit: EnterpriseWsEvent[] = [];
    const unsub2 = client.subscribe('room:r_reenter', (evt) =>
      secondVisit.push(evt)
    );
    client.publishLocalRoomSnapshot(makeSnapshot('r_reenter', 2));
    assert.equal(secondVisit.length, 1);
    assert.equal(
      (secondVisit[0].payload as LocalRoomSnapshotPayload).version,
      2
    );

    unsub2();
  });
});
