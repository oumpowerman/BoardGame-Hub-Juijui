import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkSlipVerifyRateLimit,
  maskSecretKey,
  normalizeTransRef,
  resetSlipRateLimitForTests,
  sanitizeSlipIlikeTerm,
  withTransRefLock,
} from '../payments/slipTypesAndStore.ts';
import {
  doesSlipReceiverMatchShop,
  mapSlipOkErrorCodeToThai,
  normalizeAccountNameForMatch,
  parseSlipDataUrl,
} from '../payments/slipVerificationClient.ts';

describe('Payment Guards, Rate Limiter, Lock & Slip Validation', () => {
  beforeEach(() => {
    resetSlipRateLimitForTests();
  });

  it('checkSlipVerifyRateLimit allows 5 attempts per 60s window and blocks the 6th', () => {
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 5; i++) {
      const res = checkSlipVerifyRateLimit('uid:buyer_1', t0 + i * 1000);
      assert.equal(res.allowed, true);
      assert.equal(res.remaining, 4 - i);
    }

    // 6th attempt inside 60s window is rejected
    const blocked = checkSlipVerifyRateLimit('uid:buyer_1', t0 + 10_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.ok(blocked.retryAfterSeconds > 0);

    // Unrelated user is unaffected
    const otherUser = checkSlipVerifyRateLimit('uid:buyer_2', t0 + 10_000);
    assert.equal(otherUser.allowed, true);

    // After 60s window passes, buyer_1 is allowed again
    const unblocked = checkSlipVerifyRateLimit('uid:buyer_1', t0 + 61_000);
    assert.equal(unblocked.allowed, true);
  });

  it('withTransRefLock serializes identical transRefs while allowing distinct refs concurrently', async () => {
    const events: string[] = [];

    const first = withTransRefLock('ref-001', async () => {
      events.push('A-start');
      await new Promise((r) => setTimeout(r, 35));
      events.push('A-end');
      return 'A';
    });

    // Different casing/whitespace resolves to the same normalized transRef key
    const secondSameRef = withTransRefLock('  REF-001 ', async () => {
      events.push('B-start');
      await new Promise((r) => setTimeout(r, 5));
      events.push('B-end');
      return 'B';
    });

    const thirdOtherRef = withTransRefLock('REF-999', async () => {
      events.push('C-start');
      await new Promise((r) => setTimeout(r, 5));
      events.push('C-end');
      return 'C';
    });

    const results = await Promise.all([first, secondSameRef, thirdOtherRef]);
    assert.deepEqual(results, ['A', 'B', 'C']);

    // B must strictly start AFTER A finishes
    assert.ok(events.indexOf('A-end') < events.indexOf('B-start'));
    // C (different transRef) starts before A finishes
    assert.ok(events.indexOf('C-start') < events.indexOf('A-end'));
  });

  it('parseSlipDataUrl validates MIME type and payload size bounds', () => {
    const validBytes = Buffer.alloc(256, 0xab).toString('base64');
    const parsedPng = parseSlipDataUrl(`data:image/png;base64,${validBytes}`);
    assert.equal(parsedPng.mimeType, 'image/png');
    assert.equal(parsedPng.extension, 'png');
    assert.equal(parsedPng.buffer.byteLength, 256);

    const parsedJpg = parseSlipDataUrl(`data:image/jpg;base64,${validBytes}`);
    assert.equal(parsedJpg.mimeType, 'image/jpeg');
    assert.equal(parsedJpg.extension, 'jpg');

    // Disallowed MIME (SVG / PDF)
    assert.throws(
      () => parseSlipDataUrl(`data:image/svg+xml;base64,${validBytes}`),
      /JPG, PNG หรือ WEBP/
    );

    // Payload too small (< 128 bytes)
    const tiny = Buffer.alloc(16, 1).toString('base64');
    assert.throws(
      () => parseSlipDataUrl(`data:image/jpeg;base64,${tiny}`),
      /ไม่สมบูรณ์/
    );

    // Payload too large (> 5 MB)
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1024, 2).toString('base64');
    assert.throws(
      () => parseSlipDataUrl(`data:image/webp;base64,${oversized}`),
      /ไม่เกิน 5 MB/
    );
  });

  it('doesSlipReceiverMatchShop verifies PromptPay digits, Thai title-stripped names, and rejects mismatches', () => {
    // 1. Matches masked PromptPay last 4 digits
    assert.equal(
      doesSlipReceiverMatchShop({
        shopTarget: '081-234-5678',
        shopAccountName: 'นายสมชาย ใจดี',
        receiverProxyValue: 'xxx-xxx-5678',
        receiverDisplayName: 'SOMCHAI J.',
      }),
      true
    );

    // 2. Matches Thai name even when prefixes differ (นาย vs คุณ)
    assert.equal(
      normalizeAccountNameForMatch('นาย สมชาย ใจดี'),
      'สมชาย ใจดี'
    );
    assert.equal(
      doesSlipReceiverMatchShop({
        shopTarget: '081-234-5678',
        shopAccountName: 'นาย สมชาย ใจดี',
        receiverDisplayName: 'คุณ สมชาย ใจดี',
      }),
      true
    );

    // 3. Rejects unrelated recipient
    assert.equal(
      doesSlipReceiverMatchShop({
        shopTarget: '081-234-5678',
        shopAccountName: 'นายสมชาย ใจดี',
        receiverProxyValue: 'xxx-xxx-9999',
        receiverDisplayName: 'นางสาววิภา มั่งมี',
      }),
      false
    );
  });

  it('helpers normalize transRef, mask secret keys, sanitize search terms, and map Thai errors', () => {
    assert.equal(normalizeTransRef('  abc 123  '), 'ABC123');
    assert.equal(maskSecretKey('sk_live_1234567890'), 'sk_l••••7890');
    assert.equal(maskSecretKey('short'), '••••••••');
    assert.equal(sanitizeSlipIlikeTerm('  %foo,(bar)*  '), 'foobar');
    assert.match(mapSlipOkErrorCodeToThai('1012'), /ซ้ำ/);
    assert.match(mapSlipOkErrorCodeToThai('1014'), /บัญชีปลายทาง/);
  });
});
