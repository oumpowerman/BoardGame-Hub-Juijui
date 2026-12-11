import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEAD_LAST_GOLD_BARS_PER_ROUND,
  buildShuffledGoldDeck,
  drawGoldBars,
  getDeadLastTargetScore,
} from '../data/deadLastData';
import {
  countDeadLastPhaseLocks,
  evaluateDeadLastVictory,
  pickPendingBotAmbusher,
  resolveDeadLastAmbushRevengeStep,
  resolveDeadLastChampionId,
  resolveDeadLastShowdown,
  resolveDeadLastVotes,
} from './deadLastEngine';

const NAMES_6: Record<string, string> = {
  p1: 'อลิซ',
  p2: 'บ็อบ',
  p3: 'แครอล',
  p4: 'เดฟ',
  p5: 'อีฟ',
  p6: 'แฟรงก์',
};

describe('Dead Last Full End-to-End Game Flow Audit', () => {
  it('simulates a complete 6-player match from lobby through multi-turn voting, ambush revenge, showdown, carryover pot, and 15-pt victory', () => {
    const allIds = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
    const targetScore = getDeadLastTargetScore(allIds.length);
    assert.equal(targetScore, 15);

    let deck = buildShuffledGoldDeck();
    const scores: Record<string, number> = Object.fromEntries(
      allIds.map((id) => [id, 0])
    );

    // --- ROUND 1: 6 players -> Turn 1 majority + minority -> Turn 2 Ambush Revenge -> Final Showdown Double Steal ---
    const draw1 = drawGoldBars(deck, DEAD_LAST_GOLD_BARS_PER_ROUND);
    deck = draw1.remainingDeck;
    let centerPot = [...draw1.drawn];
    assert.equal(centerPot.length, 3);

    // Turn 1: p1,p2,p3,p4 vote p6 (target); p5 votes p1 (minority); p6 votes p2 (target dies)
    const r1t1 = resolveDeadLastVotes(
      allIds,
      { p1: 'p6', p2: 'p6', p3: 'p6', p4: 'p6', p5: 'p1', p6: 'p2' },
      NAMES_6
    );
    assert.deepEqual(r1t1.targetIds, ['p6']);
    assert.equal(r1t1.successfulAmbushers.length, 0);
    assert.deepEqual(r1t1.survivorsBeforeRevenge.sort(), ['p1', 'p2', 'p3', 'p4']);
    assert.equal(
      r1t1.eliminated.find((e) => e.playerId === 'p6')?.reason,
      'majority_target'
    );
    assert.equal(
      r1t1.eliminated.find((e) => e.playerId === 'p5')?.reason,
      'minority_vote'
    );

    // Turn 2: 4 alive [p1,p2,p3,p4]. p2,p3 vote p1; p1 plays AMBUSH; p4 votes p2 (minority -> dies!)
    const r1t2 = resolveDeadLastVotes(
      r1t1.survivorsBeforeRevenge,
      { p1: 'AMBUSH', p2: 'p1', p3: 'p1', p4: 'p2' },
      NAMES_6
    );
    assert.deepEqual(r1t2.targetIds, ['p1']);
    assert.equal(r1t2.successfulAmbushers.length, 1);
    assert.equal(r1t2.successfulAmbushers[0].ambusherId, 'p1');
    assert.deepEqual(r1t2.successfulAmbushers[0].voterIds.sort(), ['p2', 'p3']);

    // Ambush Revenge: p1 kills p3 -> leaves exactly 2 survivors [p1, p2] -> Final Showdown!
    const revenge1 = resolveDeadLastAmbushRevengeStep({
      aliveIds: r1t2.survivorsBeforeRevenge,
      pendingAmbushers: r1t2.successfulAmbushers,
      ambusherId: 'p1',
      victimId: 'p3',
    });
    assert.equal(revenge1.valid, true);
    assert.equal(revenge1.nextStatus, 'dl_vote_reveal');
    assert.deepEqual(revenge1.nextAliveIds.sort(), ['p1', 'p2']);

    // Final Showdown: p1 STEAL vs p2 STEAL -> Double Steal! Pot carries over, p3..p6 get 1 consolation bar each!
    const sd1 = resolveDeadLastShowdown(
      'p1',
      'steal',
      'p2',
      'steal',
      centerPot,
      allIds,
      deck,
      NAMES_6,
      false
    );
    deck = sd1.remainingDeck;
    centerPot = sd1.remainingCenterPot;
    assert.equal(sd1.isDoubleSteal, true);
    assert.equal(centerPot.length, 3);
    assert.deepEqual(Object.keys(sd1.consolationPayouts).sort(), ['p3', 'p4', 'p5', 'p6']);
    for (const [pid, bars] of Object.entries(sd1.consolationPayouts)) {
      scores[pid] += bars.reduce((s, v) => s + v, 0);
    }
    assert.equal(evaluateDeadLastVictory(scores, targetScore).status, 'continue');

    // --- ROUND 2: Carryover 3 bars + 3 new bars = 6 bars in pot! ---
    const draw2 = drawGoldBars(deck, DEAD_LAST_GOLD_BARS_PER_ROUND);
    deck = draw2.remainingDeck;
    centerPot = [...centerPot, ...draw2.drawn];
    assert.equal(centerPot.length, 6);

    // Final Showdown: p1 STEAL vs p2 SHARE -> p1 takes all 6 bars!
    const sd2 = resolveDeadLastShowdown(
      'p1',
      'steal',
      'p2',
      'share',
      [3, 3, 3, 2, 2, 2],
      allIds,
      deck,
      NAMES_6,
      false
    );
    assert.deepEqual(sd2.payouts.p1, [3, 3, 3, 2, 2, 2]);
    assert.deepEqual(sd2.payouts.p2, []);
    assert.deepEqual(sd2.remainingCenterPot, []);
    scores.p1 += sd2.payouts.p1.reduce((s, v) => s + v, 0);
    assert.equal(scores.p1, 15);

    const victory = evaluateDeadLastVictory(scores, targetScore);
    assert.equal(victory.status, 'winner');
    assert.equal(victory.winnerId, 'p1');
    assert.equal(
      resolveDeadLastChampionId(
        victory.winnerId,
        allIds.map((id) => ({ id })),
        scores
      ),
      'p1'
    );
  });

  it('handles simultaneous multi-ambusher revenge cascades cleanly without softlocks', () => {
    // p1 and p2 are tied targets (2 votes each) and BOTH played AMBUSH.
    // Voters for p1: [p3, p4], Voters for p2: [p5, p6]
    const res = resolveDeadLastVotes(
      ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
      {
        p1: 'AMBUSH',
        p2: 'AMBUSH',
        p3: 'p1',
        p4: 'p1',
        p5: 'p2',
        p6: 'p2',
      },
      NAMES_6
    );
    assert.deepEqual(res.targetIds.sort(), ['p1', 'p2']);
    assert.equal(res.successfulAmbushers.length, 2);

    // Suppose p1 is Human (index 0) and p2 is Bot (index 1): bot selector MUST find p2 immediately!
    const players = [
      { id: 'p1', isBot: false },
      { id: 'p2', isBot: true },
      { id: 'p3', isBot: false },
      { id: 'p4', isBot: false },
      { id: 'p5', isBot: false },
      { id: 'p6', isBot: false },
    ];
    const botMatch = pickPendingBotAmbusher(
      res.successfulAmbushers,
      res.survivorsBeforeRevenge,
      players,
      (p) => p.isBot
    );
    assert.equal(botMatch?.ambusher.id, 'p2');

    // Step 1: p2 kills p5 -> still waiting on p1
    const step1 = resolveDeadLastAmbushRevengeStep({
      aliveIds: res.survivorsBeforeRevenge,
      pendingAmbushers: res.successfulAmbushers,
      ambusherId: 'p2',
      victimId: 'p5',
    });
    assert.equal(step1.valid, true);
    assert.equal(step1.nextStatus, 'dl_ambush_revenge');
    assert.equal(step1.remainingPending.length, 1);
    assert.equal(step1.remainingPending[0].ambusherId, 'p1');

    // Invalid victim (p6 did not vote for p1) is rejected safely
    const invalidStep = resolveDeadLastAmbushRevengeStep({
      aliveIds: step1.nextAliveIds,
      pendingAmbushers: step1.remainingPending,
      ambusherId: 'p1',
      victimId: 'p6',
    });
    assert.equal(invalidStep.valid, false);

    // Step 2: p1 kills p3 -> transitions to dl_vote_reveal with 4 survivors
    const step2 = resolveDeadLastAmbushRevengeStep({
      aliveIds: step1.nextAliveIds,
      pendingAmbushers: step1.remainingPending,
      ambusherId: 'p1',
      victimId: 'p3',
    });
    assert.equal(step2.valid, true);
    assert.equal(step2.nextStatus, 'dl_vote_reveal');
    assert.deepEqual(step2.nextAliveIds.sort(), ['p1', 'p2', 'p4', 'p6']);
  });

  it('prunes secondary ambusher if first ambusher eliminates their only shared living voter', () => {
    const step = resolveDeadLastAmbushRevengeStep({
      aliveIds: ['p1', 'p2', 'p3'],
      pendingAmbushers: [
        { ambusherId: 'p1', voterIds: ['p3'] },
        { ambusherId: 'p2', voterIds: ['p3'] },
      ],
      ambusherId: 'p1',
      victimId: 'p3',
    });
    assert.equal(step.valid, true);
    assert.equal(step.nextStatus, 'dl_vote_reveal');
    assert.deepEqual(step.remainingPending, []);
    assert.deepEqual(step.nextAliveIds.sort(), ['p1', 'p2']);
  });

  it('handles total wipeout (0 survivors), empty aliveIds guard, and all-timeout / all-ambush edge cases', () => {
    // 4-player cycle: everyone ties at 1 vote -> all 4 die!
    const cycle = resolveDeadLastVotes(
      ['p1', 'p2', 'p3', 'p4'],
      { p1: 'p2', p2: 'p3', p3: 'p4', p4: 'p1' },
      NAMES_6
    );
    assert.equal(cycle.survivorsBeforeRevenge.length, 0);
    assert.equal(cycle.eliminated.length, 4);

    // Nobody voted (all AMBUSH or timed out) -> all die
    const noVotes = resolveDeadLastVotes(
      ['p1', 'p2', 'p3'],
      { p1: 'AMBUSH', p2: 'AMBUSH' },
      NAMES_6
    );
    assert.equal(noVotes.topVoteCount, 0);
    assert.equal(noVotes.survivorsBeforeRevenge.length, 0);
    assert.equal(
      noVotes.eliminated.find((e) => e.playerId === 'p3')?.reason,
      'no_vote'
    );

    // Empty aliveIds guard
    const empty = resolveDeadLastVotes([], {}, NAMES_6);
    assert.equal(empty.topVoteCount, 0);
    assert.deepEqual(empty.eliminated, []);
  });

  it('handles Grab+Grab with 3 bars, 1 bar, and 0 bars accurately, plus 12-pt 10-player target and 3-way tiebreaker', () => {
    const grab3 = resolveDeadLastShowdown(
      'p1',
      'grab',
      'p2',
      'grab',
      [2, 3, 1],
      ['p1', 'p2', 'p3', 'p4'],
      buildShuffledGoldDeck(),
      NAMES_6
    );
    assert.deepEqual(grab3.payouts.p1, [2]);
    assert.deepEqual(grab3.payouts.p2, [3]);
    assert.deepEqual(grab3.remainingCenterPot, [1]);

    const grab1 = resolveDeadLastShowdown(
      'p1',
      'grab',
      'p2',
      'grab',
      [3],
      ['p1', 'p2', 'p3', 'p4'],
      buildShuffledGoldDeck(),
      NAMES_6
    );
    assert.deepEqual(grab1.payouts.p1, [3]);
    assert.deepEqual(grab1.payouts.p2, []);
    assert.ok(grab1.summaryTh.includes('เหลือเพียง 1 แท่ง'));

    const grab0 = resolveDeadLastShowdown(
      'p1',
      'grab',
      'p2',
      'grab',
      [],
      ['p1', 'p2', 'p3', 'p4'],
      buildShuffledGoldDeck(),
      NAMES_6
    );
    assert.deepEqual(grab0.payouts.p1, []);
    assert.deepEqual(grab0.payouts.p2, []);

    // 10-player target is 12; 3-way tie at 13 triggers 3-player tiebreaker
    assert.equal(getDeadLastTargetScore(10), 12);
    const tie3 = evaluateDeadLastVictory(
      { p1: 13, p2: 13, p3: 13, p4: 9, p5: 5 },
      12
    );
    assert.equal(tie3.status, 'tiebreaker');
    assert.deepEqual(tie3.tiedIds?.sort(), ['p1', 'p2', 'p3']);
  });

  it('counts phase locks accurately for both dl_collusion and dl_showdown and prefers explicit winnerId', () => {
    const living = [
      { id: 'p1', dlVoteTargetId: 'p2', dlShowdownChoice: 'share' },
      { id: 'p2', dlVoteTargetId: null, dlShowdownChoice: null },
    ];
    assert.equal(countDeadLastPhaseLocks('dl_collusion', living), 1);
    assert.equal(countDeadLastPhaseLocks('dl_showdown', living), 1);

    const showdownOnly = [
      { id: 'p1', dlVoteTargetId: null, dlShowdownChoice: 'steal' },
      { id: 'p2', dlVoteTargetId: null, dlShowdownChoice: 'grab' },
    ];
    assert.equal(countDeadLastPhaseLocks('dl_showdown', showdownOnly), 2);
    assert.equal(countDeadLastPhaseLocks('dl_collusion', showdownOnly), 0);

    // Explicit dlWinnerId wins over score tie order
    const champId = resolveDeadLastChampionId(
      'p2',
      [{ id: 'p1' }, { id: 'p2' }],
      { p1: 15, p2: 15 }
    );
    assert.equal(champId, 'p2');
  });
});
