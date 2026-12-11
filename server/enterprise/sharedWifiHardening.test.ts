import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeJitterMs,
  createRequestCoalescer,
  shouldTriggerWakeResync,
} from '../../src/utils/sharedWifiThrottle.ts';
import { shouldDeferAutoReload } from '../../src/utils/appAutoUpdate.ts';
import { isRateLimitOrCheckpointResponse } from '../../src/services/enterpriseAuthSession.ts';

test('createRequestCoalescer merges concurrent calls, serves fresh cache, and respects invalidation/force', async () => {
  let now = 10_000;
  let fetchCalls = 0;
  const coalescer = createRequestCoalescer<string>(2_500, () => now);

  const slowFetcher = async () => {
    fetchCalls += 1;
    const callNo = fetchCalls;
    await new Promise((r) => setTimeout(r, 15));
    return `payload-${callNo}`;
  };

  // Two simultaneous listeners (e.g. room + players) should trigger only 1 fetch
  const [a, b] = await Promise.all([
    coalescer.run('room-1', slowFetcher),
    coalescer.run('room-1', slowFetcher),
  ]);
  assert.equal(fetchCalls, 1);
  assert.equal(a, 'payload-1');
  assert.equal(b, 'payload-1');

  // Within freshness window (2.5s), returns cached value without network call
  now += 1_000;
  const cached = await coalescer.run('room-1', slowFetcher);
  assert.equal(fetchCalls, 1);
  assert.equal(cached, 'payload-1');

  // Force bypasses cache
  const forced = await coalescer.run('room-1', slowFetcher, { force: true });
  assert.equal(fetchCalls, 2);
  assert.equal(forced, 'payload-2');

  // Explicit invalidation clears cache immediately
  coalescer.invalidate('room-1');
  const afterInvalidate = await coalescer.run('room-1', slowFetcher);
  assert.equal(fetchCalls, 3);
  assert.equal(afterInvalidate, 'payload-3');
});

test('shouldTriggerWakeResync enforces hidden threshold and cooldown while allowing online reconnects', () => {
  const base = 100_000;

  // Brief 1s switch to notification -> skip
  assert.equal(
    shouldTriggerWakeResync(base - 1_000, base - 20_000, base, {
      minHiddenMs: 2_000,
      cooldownMs: 5_000,
    }),
    false
  );

  // Hidden 4s and cooldown passed -> resync allowed
  assert.equal(
    shouldTriggerWakeResync(base - 4_000, base - 20_000, base, {
      minHiddenMs: 2_000,
      cooldownMs: 5_000,
    }),
    true
  );

  // Within 5s cooldown -> skip even if hidden long enough
  assert.equal(
    shouldTriggerWakeResync(base - 10_000, base - 3_000, base, {
      minHiddenMs: 2_000,
      cooldownMs: 5_000,
    }),
    false
  );

  // Browser `online` event bypasses minHiddenMs when cooldown passed
  assert.equal(
    shouldTriggerWakeResync(base - 200, base - 10_000, base, {
      minHiddenMs: 2_000,
      cooldownMs: 5_000,
      isOnlineEvent: true,
    }),
    true
  );
});

test('computeJitterMs stays strictly within [min, max]', () => {
  assert.equal(computeJitterMs(150, 650, () => 0), 150);
  assert.equal(computeJitterMs(150, 650, () => 0.9999), 650);
  const mid = computeJitterMs(150, 650, () => 0.5);
  assert.ok(mid >= 150 && mid <= 650);
  assert.equal(computeJitterMs(500, 500, () => 0.3), 500);
});

test('shouldDeferAutoReload defers reload during active game room and allows reload in lobby', () => {
  assert.equal(shouldDeferAutoReload(true), true);
  assert.equal(shouldDeferAutoReload(false), false);
});

test('isRateLimitOrCheckpointResponse detects 429, 503, and Vercel Security Checkpoint HTML', () => {
  assert.equal(isRateLimitOrCheckpointResponse(429, '{"error":"too many"}'), true);
  assert.equal(isRateLimitOrCheckpointResponse(503, 'Service Unavailable'), true);
  assert.equal(
    isRateLimitOrCheckpointResponse(
      403,
      '<!DOCTYPE html><title>Vercel Security Checkpoint</title>'
    ),
    true
  );
  assert.equal(isRateLimitOrCheckpointResponse(200, '{"ok":true}'), false);
  assert.equal(isRateLimitOrCheckpointResponse(404, '{"error":"not found"}'), false);
});
