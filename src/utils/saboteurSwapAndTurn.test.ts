import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SabRoleId } from '../data/saboteurCards';
import {
  DEFAULT_SAB_ROLE_CONFIG,
  computeSaboteurRolePoolBreakdown,
  isSaboteurPathCardLocked,
  pickDistinctSwapRole,
} from './saboteurRoleConfig';
import { SABOTEUR_AUDIO_PACK } from '../components/saboteur/useSaboteurGameMaster';
import { FirestorePlayer, FirestoreRoom } from '../firebase/table/types';

function makeMockPlayers(): FirestorePlayer[] {
  return [
    {
      id: 'p1',
      name: 'นัท',
      isHost: true,
      isReady: true,
      role: 'sab_digger_blue',
      joinedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'p2',
      name: 'แพรว',
      isHost: false,
      isReady: true,
      role: 'sab_digger_green',
      joinedAt: '2026-01-01T00:00:01Z',
    },
    {
      id: 'p3',
      name: 'บอส',
      isHost: false,
      isReady: true,
      role: 'sab_saboteur',
      joinedAt: '2026-01-01T00:00:02Z',
    },
  ];
}

function makeMockRoom(
  eventType: NonNullable<FirestoreRoom['sabLastEvent']>['type'],
  nextPlayerId: string = 'p2',
  status: FirestoreRoom['status'] = 'saboteur_playing'
): FirestoreRoom {
  return {
    id: 'room_sab_test',
    roomCode: 'AB12',
    gameId: 'saboteur',
    hostId: 'p1',
    hostName: 'นัท',
    status,
    nightHour: 0,
    stolenHour: 0,
    winnerTeam: 'in_progress',
    sabRoundNumber: 1,
    sabTotalRounds: 3,
    sabCurrentPlayerId: nextPlayerId,
    sabTurnIndex: 1,
    sabLastEvent: {
      id: `evt_${eventType}_1`,
      type: eventType,
      actorId: 'p1',
      actorName: 'นัท',
      summaryTh: 'เหตุการณ์ทดสอบ',
      timestamp: '2026-01-01T00:01:00Z',
    },
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:01:00Z',
  };
}

describe('Saboteur 2 Swap Hats Role Pool & Distinct Swap Logic', () => {
  it('guarantees at least 2 spare role cards for all player counts (3–10)', () => {
    for (let count = 3; count <= 10; count += 1) {
      const breakdown = computeSaboteurRolePoolBreakdown(
        count,
        DEFAULT_SAB_ROLE_CONFIG
      );
      assert.ok(breakdown.spareCount >= 2);
      assert.equal(
        breakdown.counts.sab_digger_blue,
        breakdown.counts.sab_digger_green
      );
    }
  });

  it('never swaps a player into the same role even when unusedRoles starts with a duplicate', () => {
    const oldRole: SabRoleId = 'sab_digger_blue';
    const unused: SabRoleId[] = [
      'sab_digger_blue',
      'sab_saboteur',
      'sab_digger_blue',
    ];

    const { newRole, nextUnusedRoles } = pickDistinctSwapRole(
      oldRole,
      unused,
      ['sab_digger_blue', 'sab_digger_green', 'sab_saboteur'],
      () => 0
    );

    assert.equal(newRole, 'sab_saboteur');
    assert.notEqual(newRole, oldRole);
    assert.equal(nextUnusedRoles.length, 3);
    assert.deepEqual(nextUnusedRoles, [
      'sab_digger_blue',
      'sab_digger_blue',
      'sab_digger_blue',
    ]);
  });

  it('uses active-role fallback to guarantee a distinct role if all spare cards match oldRole', () => {
    const oldRole: SabRoleId = 'sab_digger_blue';
    const unused: SabRoleId[] = ['sab_digger_blue'];
    const activeRoles: SabRoleId[] = [
      'sab_digger_blue',
      'sab_digger_green',
      'sab_saboteur',
    ];

    const { newRole, nextUnusedRoles } = pickDistinctSwapRole(
      oldRole,
      unused,
      activeRoles,
      () => 0.99
    );

    assert.notEqual(newRole, oldRole);
    assert.ok(activeRoles.includes(newRole));
    assert.deepEqual(nextUnusedRoles, ['sab_digger_blue']);
  });

  it('always changes role across 50 sequential Swap Hats executions', () => {
    let currentRole: SabRoleId = 'sab_digger_blue';
    let unused: SabRoleId[] = ['sab_digger_blue', 'sab_digger_green', 'sab_boss'];
    const activeRoles: SabRoleId[] = [
      'sab_digger_blue',
      'sab_digger_green',
      'sab_boss',
      'sab_saboteur',
    ];

    for (let i = 0; i < 50; i += 1) {
      const prev = currentRole;
      const result = pickDistinctSwapRole(currentRole, unused, activeRoles);
      assert.notEqual(result.newRole, prev);
      assert.equal(result.nextUnusedRoles.length, 3);
      currentRole = result.newRole;
      unused = result.nextUnusedRoles;
    }
  });
});

describe('Saboteur 2 Blocked / Cursed Path Card Lock', () => {
  it('locks path cards when blocked and not in discard mode', () => {
    assert.equal(isSaboteurPathCardLocked('path', true, false), true);
  });

  it('unlocks path cards in discard / 2-card repair mode', () => {
    assert.equal(isSaboteurPathCardLocked('path', true, true), false);
  });

  it('never locks action cards when blocked and never locks path cards when unblocked', () => {
    assert.equal(isSaboteurPathCardLocked('action', true, false), false);
    assert.equal(isSaboteurPathCardLocked('path', false, false), false);
  });
});

describe('Saboteur 2 End-of-Turn GM Voice Announcement', () => {
  const players = makeMockPlayers();

  it('announces next player name on standard turn-ending events', () => {
    const standardEvents: Array<
      NonNullable<FirestoreRoom['sabLastEvent']>['type']
    > = [
      'place_path',
      'discard',
      'discard_repair',
      'fix_tool',
      'free_jail',
      'swap_hats',
      'swap_hands',
      'map',
      'inspect',
      'theft',
      'hands_off',
    ];

    for (const evtType of standardEvents) {
      const room = makeMockRoom(evtType, 'p2');
      const instruction = SABOTEUR_AUDIO_PACK.resolveEventAudio?.(
        room,
        players
      );
      assert.deepEqual(instruction?.narration, {
        kind: 'text',
        text: 'ต่อไปถึงเทิร์นของคุณ แพรว',
      });
    }
  });

  it('appends next player announcement after dramatic sabotage/jail/rockfall/stone clips', () => {
    const dramaticCases: Array<{
      evt: NonNullable<FirestoreRoom['sabLastEvent']>['type'];
      clipId: string;
    }> = [
      { evt: 'break_tool', clipId: 'sab_sabotage' },
      { evt: 'jail', clipId: 'sab_jail' },
      { evt: 'rockfall', clipId: 'sab_rockfall' },
      { evt: 'goal_stone', clipId: 'sab_goal_stone' },
    ];

    for (const { evt, clipId } of dramaticCases) {
      const room = makeMockRoom(evt, 'p3');
      const instruction = SABOTEUR_AUDIO_PACK.resolveEventAudio?.(
        room,
        players
      );
      assert.deepEqual(instruction?.narration, {
        kind: 'clip',
        clipId,
        dynamicText: 'ต่อไปถึงเทิร์นของคุณ บอส',
        dynamicPosition: 'after',
      });
    }
  });

  it('does not attach redundant turn narration on round_start or round_end', () => {
    const startInstruction = SABOTEUR_AUDIO_PACK.resolveEventAudio?.(
      makeMockRoom('round_start', 'p1'),
      players
    );
    assert.equal(startInstruction?.narration, undefined);

    const endInstruction = SABOTEUR_AUDIO_PACK.resolveEventAudio?.(
      makeMockRoom('round_end', 'p1', 'saboteur_round_end'),
      players
    );
    assert.equal(endInstruction?.narration, undefined);
  });
});
