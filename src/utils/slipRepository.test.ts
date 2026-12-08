import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAutoCouponCode,
  getPublicSlipOkAdminView,
  isTransRefAlreadyUsed,
  listVerifiedSlipsPaginated,
  parseSlipDataUrl,
  recordVerifiedSlip,
  resetSlipStoreForTests,
  updatePromptPayServerSettings,
  updateSlipOkServerSettings,
  verifySlipImageWithSlipOk,
} from '../../server/enterprise/slipRepository.ts';

test('SlipRepository masks API keys, persists PromptPay target, and blocks duplicate transRef slips', async () => {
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
