import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  WerewolfGameState,
  WerewolfRoleId,
  getRecommendedDeckForPlayerCount,
} from '../data/werewolfData';
import {
  applyWerewolfNightAction,
  buildNightQueue,
  createInitialWerewolfMatchState,
  resolveWerewolfVotes,
  validateWerewolfDeck,
} from './werewolfEngine';

function buildFixtureState(
  seatDefs: Array<{ id: string; name: string; role: WerewolfRoleId }>,
  centers: [WerewolfRoleId, WerewolfRoleId, WerewolfRoleId]
): WerewolfGameState {
  const deck: WerewolfRoleId[] = [
    ...seatDefs.map((s) => s.role),
    ...centers,
  ];
  const seatRoles: WerewolfGameState['seatRoles'] = {};
  for (const s of seatDefs) {
    seatRoles[s.id] = {
      playerId: s.id,
      playerName: s.name,
      initialRole: s.role,
      currentRole: s.role,
      hasPeekedDeal: true,
      hasActedNight: false,
      nightResultTh: '',
    };
  }
  return {
    roundNumber: 1,
    selectedDeck: deck,
    discussionMinutes: 5,
    discussionEndsAt: null,
    centerCards: [
      {
        slotIndex: 0,
        labelTh: 'กลางซ้าย',
        initialRole: centers[0],
        currentRole: centers[0],
      },
      {
        slotIndex: 1,
        labelTh: 'กลางตรงกลาง',
        initialRole: centers[1],
        currentRole: centers[1],
      },
      {
        slotIndex: 2,
        labelTh: 'กลางขวา',
        initialRole: centers[2],
        currentRole: centers[2],
      },
    ],
    seatRoles,
    nightQueue: buildNightQueue(deck),
    nightStepIndex: 0,
    nightStepStartedAt: null,
    nightLog: [],
    votes: {},
    resolution: null,
    eloRecorded: false,
    lastEventId: 'test',
    lastEventSummaryTh: '',
  };
}

describe('One Night Ultimate Werewolf Engine', () => {
  it('validates exact N+3 presets for all player counts 3..10', () => {
    for (let n = 3; n <= 10; n += 1) {
      const deck = getRecommendedDeckForPlayerCount(n);
      const result = validateWerewolfDeck(deck, n);
      assert.equal(result.valid, true, `Expected valid deck for ${n} players`);
      assert.equal(deck.length, n + 3);
    }
  });

  it('executes chained Robber -> Troublemaker -> Drunk -> Insomniac swaps accurately', () => {
    let state = buildFixtureState(
      [
        { id: 'p1', name: 'P1', role: 'werewolf' },
        { id: 'p2', name: 'P2', role: 'robber' },
        { id: 'p3', name: 'P3', role: 'troublemaker' },
        { id: 'p4', name: 'P4', role: 'drunk' },
        { id: 'p5', name: 'P5', role: 'insomniac' },
      ],
      ['villager', 'seer', 'hunter']
    );

    // Step 0: werewolf (lone wolf peeks center 1 -> seer)
    state = applyWerewolfNightAction(state, 'p1', {
      type: 'werewolf_peek_center',
      centerIndex: 1,
    });
    assert.ok(state.seatRoles.p1.nightResultTh.includes('นักพยากรณ์'));

    // Advance to robber
    state.nightStepIndex = state.nightQueue.indexOf('robber');
    state = applyWerewolfNightAction(state, 'p2', {
      type: 'robber_swap',
      targetPlayerId: 'p1',
    });
    assert.equal(state.seatRoles.p2.currentRole, 'werewolf');
    assert.equal(state.seatRoles.p1.currentRole, 'robber');

    // Advance to troublemaker: swaps p2 (now werewolf) with p5 (insomniac)
    state.nightStepIndex = state.nightQueue.indexOf('troublemaker');
    state = applyWerewolfNightAction(state, 'p3', {
      type: 'troublemaker_swap',
      targetAId: 'p2',
      targetBId: 'p5',
    });
    assert.equal(state.seatRoles.p5.currentRole, 'werewolf');
    assert.equal(state.seatRoles.p2.currentRole, 'insomniac');

    // Advance to drunk: swaps p4 with center 0 (villager)
    state.nightStepIndex = state.nightQueue.indexOf('drunk');
    state = applyWerewolfNightAction(state, 'p4', {
      type: 'drunk_swap_center',
      centerIndex: 0,
    });
    assert.equal(state.seatRoles.p4.currentRole, 'villager');
    assert.equal(state.centerCards[0].currentRole, 'drunk');

    // Advance to insomniac (p5 initialRole): wakes and sees their card became werewolf!
    state.nightStepIndex = state.nightQueue.indexOf('insomniac');
    state = applyWerewolfNightAction(state, 'p5', { type: 'acknowledge' });
    assert.ok(state.seatRoles.p5.nightResultTh.includes('มนุษย์หมาป่า'));
  });

  it('triggers Hunter chain elimination to catch a Werewolf', () => {
    const state = buildFixtureState(
      [
        { id: 'p1', name: 'Wolf', role: 'werewolf' },
        { id: 'p2', name: 'Hunter', role: 'hunter' },
        { id: 'p3', name: 'Seer', role: 'seer' },
        { id: 'p4', name: 'Villager', role: 'villager' },
      ],
      ['werewolf', 'robber', 'drunk']
    );

    // P1, P3, P4 vote out Hunter (p2); Hunter shoots Wolf (p1)!
    state.votes = {
      p1: 'p2',
      p2: 'p1',
      p3: 'p2',
      p4: 'p2',
    };

    const res = resolveWerewolfVotes(state);
    assert.equal(res.hunterChainFromId, 'p2');
    assert.equal(res.hunterChainTargetId, 'p1');
    assert.ok(res.eliminatedIds.includes('p1'));
    assert.ok(res.eliminatedIds.includes('p2'));
    assert.deepEqual(res.winningTeams, ['village']);
  });

  it('awards Tanner solo win when Tanner is eliminated alone, and co-win if tied with Werewolf', () => {
    const state = buildFixtureState(
      [
        { id: 'p1', name: 'Wolf', role: 'werewolf' },
        { id: 'p2', name: 'Tanner', role: 'tanner' },
        { id: 'p3', name: 'Seer', role: 'seer' },
        { id: 'p4', name: 'Villager', role: 'villager' },
      ],
      ['werewolf', 'robber', 'drunk']
    );

    // Solo Tanner death
    state.votes = { p1: 'p2', p2: 'p1', p3: 'p2', p4: 'p2' };
    const soloRes = resolveWerewolfVotes(state);
    assert.deepEqual(soloRes.winningTeams, ['tanner']);
    assert.deepEqual(soloRes.winnerPlayerIds, ['p2']);

    // Tied death between Tanner and Werewolf
    state.votes = { p1: 'p2', p2: 'p1', p3: 'p1', p4: 'p2' };
    const tieRes = resolveWerewolfVotes(state);
    assert.deepEqual(tieRes.winningTeams.sort(), ['tanner', 'village']);
    assert.ok(!tieRes.winnerPlayerIds.includes('p1'));
    assert.ok(tieRes.winnerPlayerIds.includes('p2'));
    assert.ok(tieRes.winnerPlayerIds.includes('p3'));
  });

  it('resolves circle vote and no-werewolf Minion cases per official rules', () => {
    const state = buildFixtureState(
      [
        { id: 'p1', name: 'Minion', role: 'minion' },
        { id: 'p2', name: 'Seer', role: 'seer' },
        { id: 'p3', name: 'Robber', role: 'robber' },
        { id: 'p4', name: 'Villager', role: 'villager' },
      ],
      ['werewolf', 'werewolf', 'drunk']
    );

    // Circle vote: everyone gets 1 vote -> nobody dies -> Village wins!
    state.votes = { p1: 'p2', p2: 'p3', p3: 'p4', p4: 'p1' };
    const circleRes = resolveWerewolfVotes(state);
    assert.equal(circleRes.isCircleVote, true);
    assert.equal(circleRes.eliminatedIds.length, 0);
    assert.deepEqual(circleRes.winningTeams, ['village']);

    // Villager dies while Minion survives and no Werewolf in play -> Minion (werewolf team) wins!
    state.votes = { p1: 'p4', p2: 'p4', p3: 'p4', p4: 'p1' };
    const minionWinRes = resolveWerewolfVotes(state);
    assert.deepEqual(minionWinRes.winningTeams, ['werewolf']);
    assert.deepEqual(minionWinRes.winnerPlayerIds, ['p1']);
  });

  it('creates initial match state with bots pre-ready for role peek', () => {
    const players = [
      { id: 'u1', name: 'Host' },
      { id: 'bot_1', name: 'Bot 1' },
      { id: 'bot_2', name: 'Bot 2' },
      { id: 'bot_3', name: 'Bot 3' },
    ];
    const deck = getRecommendedDeckForPlayerCount(4);
    const match = createInitialWerewolfMatchState(players, deck, 5, 1);
    assert.equal(match.centerCards.length, 3);
    assert.equal(match.seatRoles.u1.hasPeekedDeal, false);
    assert.equal(match.seatRoles.bot_1.hasPeekedDeal, true);
  });
});
