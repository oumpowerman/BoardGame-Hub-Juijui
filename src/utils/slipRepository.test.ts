import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DuplicateSlipError,
  checkSlipVerifyRateLimit,
  claimVerifiedSlipAtomic,
  doesSlipReceiverMatchShop,
  generateAutoCouponCode,
  getPublicSlipOkAdminView,
  isTransRefAlreadyUsed,
  listVerifiedSlipsPaginated,
  parseSlipDataUrl,
  recordVerifiedSlip,
  releaseClaimedSlipAtomic,
  resetSlipRateLimitForTests,
  resetSlipStoreForTests,
  updatePromptPayServerSettings,
  updateSlipOkServerSettings,
  verifySlipImageWithSlipOk,
} from '../../server/enterprise/slipRepository.ts';

test('SlipRepository masks API keys, persists PromptPay target, verifies receiver, and blocks duplicate transRef slips', async () => {
  resetSlipStoreForTests();

  const pp = await updatePromptPayServerSettings({
    target: '081-234-5678',
    accountName: 'TabletopNexus Studio',
  });
  assert.equal(pp.target, '0812345678');
  assert.equal(pp.accountName, 'TabletopNexus Studio');

  await assert.rejects(() =>
    updatePromptPayServerSettings({ target: '08X-XXX-XXXX' })
  );

  const adminView = await updateSlipOkServerSettings({
    enabled: true,
    branchId: '12345',
    apiKey: 'SLIPOK_SECRET_KEY_987654',
  });
  assert.equal(adminView.enabled, true);
  assert.equal(adminView.branchId, '12345');
  assert.equal(adminView.hasApiKey, true);
  assert.equal(adminView.maskedApiKey.includes('SLIP'), true);
  assert.equal(adminView.maskedApiKey.includes('987654'), false);

  const publicCheck = await getPublicSlipOkAdminView();
  assert.equal(publicCheck.isConfigured, true);

  const code = generateAutoCouponCode('ultra');
  assert.ok(code.startsWith('ULTRA-'));

  const validPngBase64 = Buffer.from(
    Array.from({ length: 180 }, (_, idx) => (idx % 250) + 1)
  ).toString('base64');
  const parsed = parseSlipDataUrl(`data:image/png;base64,${validPngBase64}`);
  assert.equal(parsed.mimeType, 'image/png');
  assert.equal(parsed.extension, 'png');

  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        success: true,
        data: {
          success: true,
          transRef: 'TXN_2026_0001',
          amount: 399,
          sendingBank: '004',
          receivingBank: '014',
          transDate: '20261207',
          transTime: '12:50:00',
          sender: { displayName: 'คุณ โอม' },
          receiver: { displayName: 'TabletopNexus Studio' },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  // Wrong receiver slip must be rejected with code 1014
  const wrongReceiverFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        success: true,
        data: {
          success: true,
          transRef: 'TXN_WRONG_RECEIVER_99',
          amount: 399,
          sendingBank: '004',
          receivingBank: '014',
          sender: { displayName: 'คุณ โอม' },
          receiver: {
            displayName: 'นาย สมชาย ขายข้าว',
            proxy: { value: 'xxx-xxx-9999' },
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  const wrongReceiverRes = await verifySlipImageWithSlipOk({
    imageBuffer: parsed.buffer,
    mimeType: parsed.mimeType,
    extension: parsed.extension,
    expectedAmount: 399,
    fetcher: wrongReceiverFetch,
  });
  assert.equal(wrongReceiverRes.ok, false);
  assert.equal(wrongReceiverRes.errorCode, '1014');

  // Masked PromptPay target last-4 match succeeds even when receiver name differs
  assert.equal(
    doesSlipReceiverMatchShop({
      shopTarget: '0812345678',
      shopAccountName: 'TabletopNexus Studio',
      receiverDisplayName: 'MR. T.',
      receiverProxyValue: 'xxx-xxx-5678',
    }),
    true
  );

  const verifyOk = await verifySlipImageWithSlipOk({
    imageBuffer: parsed.buffer,
    mimeType: parsed.mimeType,
    extension: parsed.extension,
    expectedAmount: 399,
    fetcher: mockFetch,
  });
  assert.equal(verifyOk.ok, true);
  assert.equal(verifyOk.transRef, 'TXN_2026_0001');
  assert.equal(verifyOk.verifiedAmount, 399);

  await recordVerifiedSlip({
    transRef: verifyOk.transRef!,
    tierId: 'ultra',
    tierName: 'Ultra',
    expectedAmount: 399,
    verifiedAmount: verifyOk.verifiedAmount!,
    sendingBank: verifyOk.sendingBank || '',
    receivingBank: verifyOk.receivingBank || '',
    senderName: verifyOk.senderName || '',
    receiverName: verifyOk.receiverName || '',
    transDate: verifyOk.transDate || '',
    transTime: verifyOk.transTime || '',
    issuedLicenseCode: code,
  });

  assert.equal(await isTransRefAlreadyUsed('txn_2026_0001'), true);

  // Duplicate atomic claim throws DuplicateSlipError
  await assert.rejects(
    () =>
      claimVerifiedSlipAtomic({
        transRef: 'TXN_2026_0001',
        tierId: 'ultra',
        tierName: 'Ultra',
        expectedAmount: 399,
        verifiedAmount: 399,
        sendingBank: '004',
        receivingBank: '014',
        senderName: 'คุณ โอม',
        receiverName: 'TabletopNexus Studio',
        transDate: '',
        transTime: '',
        issuedLicenseCode: 'ULTRA-DUP',
      }),
    DuplicateSlipError
  );

  // Claim + rollback frees transRef for retry
  const tempClaim = await claimVerifiedSlipAtomic({
    transRef: 'TXN_ROLLBACK_01',
    tierId: 'pro',
    tierName: 'Pro',
    expectedAmount: 199,
    verifiedAmount: 199,
    sendingBank: '004',
    receivingBank: '014',
    senderName: 'คุณ เอ',
    receiverName: 'TabletopNexus Studio',
    transDate: '',
    transTime: '',
    issuedLicenseCode: 'PRO-TEMP',
  });
  assert.equal(await isTransRefAlreadyUsed('TXN_ROLLBACK_01'), true);
  await releaseClaimedSlipAtomic(tempClaim.id);
  assert.equal(await isTransRefAlreadyUsed('TXN_ROLLBACK_01'), false);

  // Replay attempt must fail cleanly
  const replay = await verifySlipImageWithSlipOk({
    imageBuffer: parsed.buffer,
    mimeType: parsed.mimeType,
    extension: parsed.extension,
    expectedAmount: 399,
    fetcher: mockFetch,
  });
  assert.equal(replay.ok, false);
  assert.equal(replay.errorCode, '1012');

  const page1 = await listVerifiedSlipsPaginated({ page: 1, pageSize: 10 });
  assert.equal(page1.totalCount, 1);
  assert.equal(page1.items[0].issuedLicenseCode, code);
});

test('Slip verify rate limiter enforces 5 attempts per 60s window', () => {
  resetSlipRateLimitForTests();
  const baseTime = 1_700_000_000_000;
  for (let i = 0; i < 5; i++) {
    const res = checkSlipVerifyRateLimit('ip:203.0.113.10', baseTime + i * 1000);
    assert.equal(res.allowed, true);
    assert.equal(res.remaining, 4 - i);
  }
  const blocked = checkSlipVerifyRateLimit('ip:203.0.113.10', baseTime + 10_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 49);

  // Different user/IP is unaffected
  const otherUser = checkSlipVerifyRateLimit('uid:user_42', baseTime + 10_000);
  assert.equal(otherUser.allowed, true);

  // Window resets after 60s
  const afterWindow = checkSlipVerifyRateLimit('ip:203.0.113.10', baseTime + 61_000);
  assert.equal(afterWindow.allowed, true);
});
