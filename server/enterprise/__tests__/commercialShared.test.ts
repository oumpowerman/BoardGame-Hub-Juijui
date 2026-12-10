import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapSeatClaimsToConfigFields,
  sanitizeCommercialIlikeTerm,
  type SeatClaimRecord,
} from '../commercial/commercialShared.ts';
import { resolveHostRoomEntitlementFromSnapshot } from '../commercial/commercialUserStore.ts';
import {
  DEFAULT_PACKAGE_TIERS,
  PRIMARY_SUPER_ADMIN_EMAIL,
  isGameAllowedInTier,
} from '../types.ts';

describe('Commercial Domain Helpers & Host Room Entitlement', () => {
  it('sanitizeCommercialIlikeTerm strips PostgREST filter chars while preserving underscores in UIDs', () => {
    assert.equal(
      sanitizeCommercialIlikeTerm('  user_12345%(test),*  '),
      'user_12345test'
    );
    assert.equal(sanitizeCommercialIlikeTerm('a'.repeat(120)).length, 80);
  });

  it('mapSeatClaimsToConfigFields orders chronologically, deduplicates UIDs, and resolves leader fallback', () => {
    const claims: SeatClaimRecord[] = [
      {
        scopeType: 'global',
        scopeId: 'commercial_config',
        userUid: 'u_second',
        accountName: 'คนที่สอง',
        isLeader: false,
        claimedAt: '2026-01-01T10:05:00.000Z',
      },
      {
        scopeType: 'global',
        scopeId: 'commercial_config',
        userUid: 'u_first',
        accountName: 'คนแรก',
        isLeader: true,
        claimedAt: '2026-01-01T10:00:00.000Z',
      },
      {
        scopeType: 'global',
        scopeId: 'commercial_config',
        userUid: 'u_first',
        accountName: 'ซ้ำไม่ควรทับ',
        isLeader: false,
        claimedAt: '2026-01-01T10:06:00.000Z',
      },
    ];

    const withValidLeader = mapSeatClaimsToConfigFields(claims, 'u_second');
    assert.deepEqual(withValidLeader.uids, ['u_first', 'u_second']);
    assert.equal(withValidLeader.names.u_first, 'คนแรก');
    assert.equal(withValidLeader.effectiveLeader, 'u_second');

    // When configured leader is no longer seated, fallback to earliest claimant
    const withMissingLeader = mapSeatClaimsToConfigFields(claims, 'u_gone');
    assert.equal(withMissingLeader.effectiveLeader, 'u_first');
  });

  it('resolveHostRoomEntitlementFromSnapshot enforces Plus/Pro/Ultra game locks and Super Admin override', () => {
    const config = {
      packageTiers: DEFAULT_PACKAGE_TIERS,
      adminEmails: [PRIMARY_SUPER_ADMIN_EMAIL],
    };

    const plusTier = DEFAULT_PACKAGE_TIERS.find((t) => t.id === 'plus')!;
    const ultraTier = DEFAULT_PACKAGE_TIERS.find((t) => t.id === 'ultra')!;
    const allowedInPlus = plusTier.allowedGames[0];
    const lockedInPlus = ultraTier.allowedGames.find(
      (g) => !isGameAllowedInTier(plusTier, g)
    );

    // 1. Plus user can host a game included in Plus
    const plusAllowed = resolveHostRoomEntitlementFromSnapshot({
      config,
      userProfile: { packageTier: 'plus', isSuperAdmin: false },
      gameId: allowedInPlus,
    });
    assert.equal(plusAllowed.allowed, true);
    assert.equal(plusAllowed.tierId, 'plus');
    assert.equal(plusAllowed.maxSeats, plusTier.maxSeats);

    // 2. Plus user is blocked from a locked higher-tier game with a Thai unlock hint
    assert.ok(lockedInPlus, 'Expected at least one game locked in Plus tier');
    const plusDenied = resolveHostRoomEntitlementFromSnapshot({
      config,
      userProfile: { packageTier: 'free_4', isSuperAdmin: false },
      gameId: lockedInPlus,
    });
    assert.equal(plusDenied.allowed, false);
    assert.match(plusDenied.reason || '', /ถูกล็อก/);
    assert.match(plusDenied.reason || '', /ปลดล็อกตั้งแต่แพ็กเกจ/);

    // 3. Ultra user can host all games
    const ultraAllowed = resolveHostRoomEntitlementFromSnapshot({
      config,
      userProfile: { packageTier: 'ultra', isSuperAdmin: false },
      gameId: lockedInPlus,
    });
    assert.equal(ultraAllowed.allowed, true);
    assert.equal(ultraAllowed.tierId, 'ultra');
    assert.equal(ultraAllowed.maxSeats, ultraTier.maxSeats);

    // 4. Super Admin always bypasses tier locks with >= 20 seats
    const adminAllowed = resolveHostRoomEntitlementFromSnapshot({
      config,
      userProfile: {
        packageTier: 'plus',
        isSuperAdmin: false,
        email: PRIMARY_SUPER_ADMIN_EMAIL,
      },
      gameId: lockedInPlus,
    });
    assert.equal(adminAllowed.allowed, true);
    assert.equal(adminAllowed.isSuperAdmin, true);
    assert.equal(adminAllowed.tierId, 'super_admin');
    assert.ok(adminAllowed.maxSeats >= 20);
  });
});
