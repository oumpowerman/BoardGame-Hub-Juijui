import test from 'node:test';
import assert from 'node:assert/strict';

// Ensure tests always run against the isolated local fallback store rather than live Supabase
delete process.env.SUPABASE_URL;
delete process.env.VITE_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

import {
  bulkUpdateUsersPackageTier,
  generateBatchLicensePackages,
  getAdminOverviewSnapshot,
  sanitizeBatchPrefix,
} from './commercial/commercialAnalyticsStore.ts';
import {
  getCommercialFallbackState,
  persistCommercialFallbackState,
} from './commercial/commercialShared.ts';
import { PRIMARY_SUPER_ADMIN_EMAIL, type ActorContext } from './types.ts';
import {
  buildAdminCsvContent,
  escapeAdminCsvCell,
} from '../../src/utils/adminCsvExport.ts';

const TEST_ACTOR: ActorContext = {
  uid: 'admin-test-uid',
  email: PRIMARY_SUPER_ADMIN_EMAIL,
  isSuperAdmin: true,
};

test('sanitizeBatchPrefix normalizes characters, clamps length, and falls back to BATCH', () => {
  assert.equal(sanitizeBatchPrefix('  cafe-2026!!  '), 'CAFE-2026');
  assert.equal(sanitizeBatchPrefix('---event---vip---'), 'EVENT-VIP');
  assert.equal(sanitizeBatchPrefix('   '), 'BATCH');
  assert.equal(sanitizeBatchPrefix('ABCDEFGHIJKLMNOPQRSTUV').length, 16);
});

test('generateBatchLicensePackages generates unique codes within 2..50 bounds and logs audit entry', async () => {
  const created = await generateBatchLicensePackages(
    {
      prefix: 'board-cafe',
      count: 6,
      label: 'ชุดคูปองร้านบอร์ดเกม',
      tier: 'pro',
      maxSeats: 12,
      expiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      notes: 'batch test',
    },
    TEST_ACTOR
  );

  assert.equal(created.length, 6);
  const uniqueCodes = new Set(created.map((c) => c.code));
  assert.equal(uniqueCodes.size, 6);
  for (const pkg of created) {
    assert.match(pkg.code, /^BOARD-CAFE-[A-Z0-9]{5}$/);
    assert.equal(pkg.tier, 'pro');
    assert.equal(pkg.maxSeats, 12);
    assert.equal(pkg.isActive, true);
  }

  // Clamping check: count < 2 becomes 2, count > 50 becomes 50
  const minClamped = await generateBatchLicensePackages(
    {
      prefix: 'MIN',
      count: 1,
      label: 'Min Test',
      tier: 'plus',
      maxSeats: 4,
      expiresAt: null,
    },
    TEST_ACTOR
  );
  assert.equal(minClamped.length, 2);

  const state = getCommercialFallbackState();
  assert.ok(
    state.auditLogs.some(
      (entry) =>
        entry.targetType === 'license_batch' && entry.targetId === 'BOARD-CAFE'
    )
  );

  // Overview snapshot should reflect expiringSoon licenses
  const overview = await getAdminOverviewSnapshot(true);
  assert.ok(overview.licenses.expiringSoon >= 6);
});

test('bulkUpdateUsersPackageTier updates regular users while skipping Super Admins and missing UIDs', async () => {
  const state = getCommercialFallbackState();
  const nowIso = new Date().toISOString();

  state.users['user-regular-1'] = {
    uid: 'user-regular-1',
    accountName: 'Customer One',
    email: 'customer1@example.com',
    elo: 1000,
    matchesPlayed: 0,
    wins: 0,
    packageTier: 'plus',
    isSuperAdmin: false,
    isBanned: false,
    banReason: '',
    licenseCode: null,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  };
  state.users['user-regular-2'] = {
    uid: 'user-regular-2',
    accountName: 'Customer Two',
    email: 'customer2@example.com',
    elo: 1000,
    matchesPlayed: 0,
    wins: 0,
    packageTier: 'pro',
    isSuperAdmin: false,
    isBanned: false,
    banReason: '',
    licenseCode: null,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  };
  state.users['user-super-admin'] = {
    uid: 'user-super-admin',
    accountName: 'Boss',
    email: PRIMARY_SUPER_ADMIN_EMAIL,
    elo: 1200,
    matchesPlayed: 10,
    wins: 8,
    packageTier: 'super_admin',
    isSuperAdmin: true,
    isBanned: false,
    banReason: '',
    licenseCode: null,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  };
  persistCommercialFallbackState();

  const result = await bulkUpdateUsersPackageTier(
    {
      uids: [
        'user-regular-1',
        'user-regular-2',
        'user-regular-1', // duplicate should be deduplicated
        'user-super-admin', // must be skipped
        'non-existent-uid', // must be skipped
      ],
      packageTier: 'ultra',
    },
    TEST_ACTOR
  );

  assert.equal(result.updatedCount, 2);
  assert.equal(result.skippedCount, 2);
  assert.deepEqual(result.failedUids, []);

  const updatedState = getCommercialFallbackState();
  assert.equal(updatedState.users['user-regular-1'].packageTier, 'ultra');
  assert.equal(updatedState.users['user-regular-2'].packageTier, 'ultra');
  assert.equal(updatedState.users['user-super-admin'].packageTier, 'super_admin');
  assert.equal(updatedState.users['user-super-admin'].isSuperAdmin, true);
});

test('CSV export neutralizes spreadsheet formula injection and prepends UTF-8 BOM', () => {
  assert.equal(escapeAdminCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"` );
  assert.equal(escapeAdminCsvCell('+SUM(A1:A2)'), "'+SUM(A1:A2)");
  assert.equal(escapeAdminCsvCell('-1+1'), "'-1+1");
  assert.equal(escapeAdminCsvCell('@evil'), "'@evil");
  assert.equal(escapeAdminCsvCell('ธรรมดา, มีลูกน้ำ'), '"ธรรมดา, มีลูกน้ำ"');

  const csv = buildAdminCsvContent(
    ['ชื่อ', 'สูตร'],
    [['สมชาย', '=HYPERLINK("https://evil.test")']]
  );
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.ok(csv.includes(`"'=HYPERLINK(""https://evil.test"")"`));
});
