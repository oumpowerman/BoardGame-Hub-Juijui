import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPromptPayQrPayload,
  computeEmvCrc16,
  parsePriceAmountFromLabel,
  parsePromptPayTarget,
} from './promptpayQr.ts';

test('PromptPay EMVCo QR formats 10-digit mobile number with fixed amount and valid CRC16', () => {
  const payload = buildPromptPayQrPayload('081-234-5678', 199);
  assert.ok(payload, 'Expected valid PromptPay payload');
  assert.ok(payload.startsWith('000201010212'));
  assert.ok(payload.includes('29370016A00000067701011101130066812345678'));
  assert.ok(payload.includes('5802TH'));
  assert.ok(payload.includes('5303764'));
  assert.ok(payload.includes('5406199.00'));

  const withoutChecksum = payload.slice(0, -4);
  const checksum = payload.slice(-4);
  assert.equal(computeEmvCrc16(withoutChecksum), checksum);
});

test('PromptPay EMVCo QR supports 13-digit National/Tax ID and static mode without amount', () => {
  const parsed = parsePromptPayTarget('1-1007-00123-45-6');
  assert.ok(parsed);
  assert.equal(parsed.type, 'national_id');
  assert.equal(parsed.subTag, '02');

  const payload = buildPromptPayQrPayload('1100700123456');
  assert.ok(payload);
  assert.ok(payload.startsWith('000201010211'));
  assert.ok(payload.includes('02131100700123456'));
  assert.equal(payload.includes('540'), false);
});

test('PromptPay parser rejects placeholder masks and parses Thai price labels cleanly', () => {
  assert.equal(parsePromptPayTarget('08X-XXX-XXXX'), null);
  assert.equal(parsePromptPayTarget(''), null);
  assert.equal(parsePriceAmountFromLabel('199 ฿ / เดือน'), 199);
  assert.equal(parsePriceAmountFromLabel('฿1,290 / เดือน'), 1290);
  assert.equal(parsePriceAmountFromLabel('เริ่มต้น / ฟรี'), 0);
});
