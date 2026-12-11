import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEAD_LAST_DEFAULT_TARGET_SCORE,
  DEAD_LAST_GOLD_BARS_PER_ROUND,
  buildShuffledGoldDeck,
  drawGoldBars,
  getDeadLastTargetScore,
} from '../data/deadLastData';
import {
  evaluateDeadLastVictory,
  resolveDeadLastShowdown,
  resolveDeadLastVotes,
} from './deadLastEngine';

const NAMES = {
  p1: 'อลิซ',
  p2: 'บ็อบ',
  p3: 'แครอล',
  p4: 'เดฟ',
};

describe('deadLastData gold economy balance', () => {
  it('builds an 80-card deck with values strictly between 1 and 3 points', () => {
    const deck = buildShuffledGoldDeck();
    assert.equal(deck.length, 80);

    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const val of deck) {
      assert.ok(val >= 1 && val <= 3, `Unexpected gold bar value: ${val}`);
      counts[val as 1 | 2 | 3] += 1;
    }
    assert.deepEqual(counts, { 1: 26, 2: 40, 3: 14 });
  });

  it('draws 3 gold bars per round capped between 3 and 9 total points', () => {
    assert.equal(DEAD_LAST_GOLD_BARS_PER_ROUND, 3);
    const { drawn, remainingDeck } = drawGoldBars(
      buildShuffledGoldDeck(),
      DEAD_LAST_GOLD_BARS_PER_ROUND
    );
    assert.equal(drawn.length, 3);
    assert.equal(remainingDeck.length, 77);
    const roundTotal = drawn.reduce((sum, v) => sum + v, 0);
    assert.ok(roundTotal >= 3 && roundTotal <= 9);
  });

  it('uses balanced 15-point target for 4-9 players and 12-point target for 10-12 players', () => {
    assert.equal(DEAD_LAST_DEFAULT_TARGET_SCORE, 15);
    assert.equal(getDeadLastTargetScore(4), 15);
    assert.equal(getDeadLastTargetScore(9), 15);
    assert.equal(getDeadLastTargetScore(10), 12);
    assert.equal(getDeadLastTargetScore(12), 12);
  });
});

describe('deadLastEngine flow & edge-case guards', () => {
  it('filters out dead tied-target voters from ambush revenge so round cannot softlock', () => {
    // 4-player turn:
    // p2 votes p1 (1 vote for p1), p1 plays AMBUSH.
    // p3 and p4 vote p2? No, make p1 and p2 tie at 1 vote each:
    // p2 -> p1 (1), p1 -> AMBUSH, p3 -> p2 (1), p4 -> AMBUSH (eliminated).
    // Result: targets = [p1, p2] (1 vote each). p1 survives via AMBUSH, p2 dies as majority_target.
    // Because p2 is already dead, p1 has zero living voters to eliminate!
    const res = resolveDeadLastVotes(
      ['p1', 'p2', 'p3', 'p4'],
      {
        p1: 'AMBUSH',
        p2: 'p1',
        p3: 'p2',
        p4: 'AMBUSH',
      },
      NAMES
    );

    assert.deepEqual(res.targetIds.sort(), ['p1', 'p2']);
    assert.deepEqual(res.survivorsBeforeRevenge.sort(), ['p1', 'p3']);
    assert.equal(res.successfulAmbushers.length, 0);
  });

  it('retains living voters for ambush revenge when a target ambushes successfully', () => {
    const res = resolveDeadLastVotes(
      ['p1', 'p2', 'p3', 'p4'],
      {
        p1: 'AMBUSH',
        p2: 'p1',
        p3: 'p1',
        p4: 'p2',
      },
      NAMES
    );

    assert.deepEqual(res.targetIds, ['p1']);
    assert.equal(res.successfulAmbushers.length, 1);
    assert.equal(res.successfulAmbushers[0].ambusherId, 'p1');
    assert.deepEqual(res.successfulAmbushers[0].voterIds.sort(), ['p2', 'p3']);
  });

  it('splits 3-bar showdown pot cleanly across Share, Steal, and Grab choices', () => {
    const shareRes = resolveDeadLastShowdown(
      'p1',
      'share',
      'p2',
      'share',
      [1, 2, 3],
      ['p1', 'p2', 'p3', 'p4'],
      buildShuffledGoldDeck(),
      NAMES
    );
    assert.deepEqual(shareRes.payouts.p1, [1]);
    assert.deepEqual(shareRes.payouts.p2, [2]);
    assert.deepEqual(shareRes.remainingCenterPot, [3]);

    const grabVsSteal = resolveDeadLastShowdown(
      'p1',
      'grab',
      'p2',
      'steal',
      [1, 2, 3],
      ['p1', 'p2', 'p3', 'p4'],
      buildShuffledGoldDeck(),
      NAMES
    );
    assert.deepEqual(grabVsSteal.payouts.p1, [1]);
    assert.deepEqual(grabVsSteal.payouts.p2, [2, 3]);
    assert.deepEqual(grabVsSteal.remainingCenterPot, []);

    const doubleStealTiebreaker = resolveDeadLastShowdown(
      'p1',
      'steal',
      'p2',
      'steal',
      [1, 2, 3],
      ['p1', 'p2', 'p3', 'p4'],
      buildShuffledGoldDeck(),
      NAMES,
      true
    );
    assert.equal(doubleStealTiebreaker.isDoubleSteal, true);
    assert.deepEqual(doubleStealTiebreaker.remainingCenterPot, [1, 2, 3]);
    assert.deepEqual(doubleStealTiebreaker.consolationPayouts, {});
  });

  it('evaluates victory and tiebreaker against the 15-point target', () => {
    assert.equal(
      evaluateDeadLastVictory({ p1: 9, p2: 6, p3: 4, p4: 2 }, 15).status,
      'continue'
    );
    const win = evaluateDeadLastVictory({ p1: 15, p2: 11, p3: 4, p4: 2 }, 15);
    assert.equal(win.status, 'winner');
    assert.equal(win.winnerId, 'p1');

    const tie = evaluateDeadLastVictory({ p1: 16, p2: 16, p3: 10, p4: 4 }, 15);
    assert.equal(tie.status, 'tiebreaker');
    assert.deepEqual(tie.tiedIds?.sort(), ['p1', 'p2']);
  });
});
