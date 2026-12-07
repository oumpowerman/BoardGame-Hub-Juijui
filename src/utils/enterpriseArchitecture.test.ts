import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adminUpdateUserCommercialStatus,
  claimActiveSeatAtomic,
  deleteLicensePackageByAdmin,
  evaluateHostRoomEntitlement,
  getCommercialConfig,
  listActiveSeatsPaginated,
  listAuditLogsPaginated,
  releaseActiveSeatAtomic,
  updateCommercialConfig,
  upsertLicensePackageByAdmin,
  upsertUserProfile,
} from '../../server/enterprise/commercialRepository.ts';
import {
  DEFAULT_PACKAGE_TIERS,
  normalizeCorePackageTier,
  sanitizePackageTiers,
} from '../../server/enterprise/types.ts';
import {
  createOrReplaceRoom,
  deleteRoom,
  getRoomFull,
  listLobbyRoomsPaginated,
  patchRoom,
  upsertRoomPlayer,
} from '../../server/enterprise/roomRepository.ts';
import {
  hashPinScrypt,
  signEnterpriseSessionToken,
  verifyEnterpriseSessionToken,
  verifyPinScrypt,
} from '../../server/enterprise/authGuard.ts';

test('Enterprise Seat Quota Transaction prevents race conditions under concurrent claims', async () => {
  const testCode = `TEST_RACE_${Date.now()}`;
  const adminActor = {
    uid: 'admin_test',
    email: 'jengwaachanel@gmail.com',
    isSuperAdmin: true,
  };

  await upsertLicensePackageByAdmin(
    {
      code: testCode,
      label: 'Race Condition Test Pack (4 Seats)',
      tier: 'free_4',
      maxSeats: 4,
      isActive: true,
      expiresAt: null,
    },
    adminActor
  );

  try {
    // Simulate 8 concurrent accounts racing for 4 seats at the exact same tick
    const results = await Promise.all(
      Array.from({ length: 8 }).map((_, idx) =>
        claimActiveSeatAtomic({
          scopeType: 'license',
          scopeId: testCode,
          userUid: `race_user_${idx + 1}`,
          accountName: `Player ${idx + 1}`,
        })
      )
    );

    const granted = results.filter((r) => r.allowed);
    const blocked = results.filter((r) => !r.allowed && r.reason === 'quota_full');

    assert.equal(granted.length, 4, 'Exactly 4 accounts must be granted seats');
    assert.equal(blocked.length, 4, 'Exactly 4 overflow accounts must be blocked');

    // Release 1 seat and confirm 5th user can now claim cleanly
    await releaseActiveSeatAtomic({
      scopeType: 'license',
      scopeId: testCode,
      targetUid: granted[0].activeSeatUids[0],
      actor: adminActor,
    });

    const swapped = await claimActiveSeatAtomic({
      scopeType: 'license',
      scopeId: testCode,
      userUid: 'race_user_99',
      accountName: 'Swapped Friend',
    });
    assert.equal(swapped.allowed, true);
    assert.equal(swapped.usedSeats, 4);

    // Verify Audit Logs captured license & seat operations
    const logs = await listAuditLogsPaginated({ search: testCode, page: 1, pageSize: 20 });
    assert.ok(logs.totalCount >= 2, 'Audit log must record enterprise license/seat actions');
  } finally {
    await deleteLicensePackageByAdmin(testCode, adminActor);
  }
});

test('Lobby vs Heavy Board State split isolates heavy gameState from Lobby headers and enforces optimistic versioning', async () => {
  const roomId = `room_test_split_${Date.now()}`;
  try {
    await createOrReplaceRoom(roomId, {
      roomCode: '7788',
      roomName: 'โต๊ะทดสอบอโยธยา',
      gameId: 'ayutthaya',
      hostId: 'host_1',
      hostName: 'โฮสต์ทดสอบ',
      status: 'ayu_playing',
      playerCount: 4,
      maxPlayers: 4,
      ipadConnected: true,
      speakerMode: 'ipad',
      gameState: {
        mapSeed: 123456,
        hexes: Array.from({ length: 19 }).map((_, i) => ({ id: i, resource: 'rice' })),
      },
    });

    await upsertRoomPlayer(
      roomId,
      'host_1',
      { id: 'host_1', name: 'โฮสต์ทดสอบ', isHost: true, isReady: true, secretRole: 'seer' },
      false
    );

    // Lobby listing must return ONLY lightweight header (no heavy gameState!)
    const lobby = await listLobbyRoomsPaginated({ gameId: 'ayutthaya', page: 1, pageSize: 20 });
    const header = lobby.items.find((r) => r.id === roomId);
    assert.ok(header, 'Room header must appear in lightweight Lobby list');
    assert.equal(header.roomCode, '7788');
    assert.equal(header.ipadConnected, true);
    assert.equal(
      'gameState' in (header as unknown as Record<string, unknown>),
      false,
      'Heavy gameState must never leak into lightweight Lobby headers'
    );

    // Full room fetch must preserve complete gameState and players untouched
    const full = await getRoomFull(roomId);
    assert.ok(full);
    assert.equal((full.room.gameState as { mapSeed: number }).mapSeed, 123456);
    assert.equal(full.players.host_1.secretRole, 'seer');

    // Optimistic concurrency conflict check
    const staleVersion = full.version;
    const okPatch = await patchRoom(roomId, { 'gameState.mapSeed': 999999 }, staleVersion);
    assert.ok(okPatch && !okPatch.conflict);
    assert.equal((okPatch.doc.room.gameState as { mapSeed: number }).mapSeed, 999999);

    const conflictPatch = await patchRoom(roomId, { status: 'ayu_finished' }, staleVersion);
    assert.ok(conflictPatch?.conflict === true, 'Stale expectedVersion must trigger optimistic conflict');
  } finally {
    await deleteRoom(roomId);
  }
});

test('Auth guard hashes PINs via scrypt and verifies signed session tokens securely', () => {
  const hash = hashPinScrypt('482910');
  assert.ok(hash.startsWith('scrypt:'));
  assert.equal(verifyPinScrypt('482910', hash), true);
  assert.equal(verifyPinScrypt('000000', hash), false);

  const token = signEnterpriseSessionToken({
    uid: 'admin_1',
    email: 'jengwaachanel@gmail.com',
    isSuperAdmin: true,
  });
  const verified = verifyEnterpriseSessionToken(token);
  assert.ok(verified);
  assert.equal(verified.isSuperAdmin, true);
  assert.equal(verified.email, 'jengwaachanel@gmail.com');
  assert.equal(verifyEnterpriseSessionToken(`${token}tampered`), null);
});

test('Enterprise 10,000+ quota ceiling and server-side paginated active seat search', async () => {
  const adminActor = {
    uid: 'admin_scale_test',
    email: 'jengwaachanel@gmail.com',
    isSuperAdmin: true,
  };
  const testCode = `ENT_10K_${Date.now()}`;
  const prevConfig = await getCommercialConfig();

  await upsertLicensePackageByAdmin(
    {
      code: testCode,
      label: 'Enterprise 10,000 Seats Pack',
      tier: 'custom',
      maxSeats: 10000,
      isActive: true,
      expiresAt: null,
    },
    adminActor
  );

  try {
    // Verify global base quota supports 10,000+ seats and clamps ceiling at 100,000
    const scaledCfg = await updateCommercialConfig({ baseMaxSeats: 10000 }, adminActor);
    assert.equal(scaledCfg.baseMaxSeats, 10000);
    const maxClampedCfg = await updateCommercialConfig({ baseMaxSeats: 250000 }, adminActor);
    assert.equal(maxClampedCfg.baseMaxSeats, 100000);

    // Seed 25 active seats on license scope and test server-side pagination + search
    for (let i = 1; i <= 25; i++) {
      const claim = await claimActiveSeatAtomic({
        scopeType: 'license',
        scopeId: testCode,
        userUid: `ent_u_${String(i).padStart(3, '0')}`,
        accountName: i === 17 ? 'Enterprise VIP Somchai' : `Customer ${i}`,
      });
      assert.equal(claim.allowed, true);
    }

    const page1 = await listActiveSeatsPaginated({
      scopeType: 'license',
      scopeId: testCode,
      page: 1,
      pageSize: 10,
    });
    assert.equal(page1.totalCount, 25);
    assert.equal(page1.totalPages, 3);
    assert.equal(page1.items.length, 10);
    assert.equal(page1.items[0].seatNumber, 1);

    const page3 = await listActiveSeatsPaginated({
      scopeType: 'license',
      scopeId: testCode,
      page: 3,
      pageSize: 10,
    });
    assert.equal(page3.items.length, 5);
    assert.equal(page3.items[4].seatNumber, 25);

    const searched = await listActiveSeatsPaginated({
      scopeType: 'license',
      scopeId: testCode,
      search: 'Somchai',
      page: 1,
      pageSize: 10,
    });
    assert.equal(searched.totalCount, 1);
    assert.equal(searched.items[0].uid, 'ent_u_017');
    assert.equal(searched.items[0].seatNumber, 17);
  } finally {
    await updateCommercialConfig({ baseMaxSeats: prevConfig.baseMaxSeats }, adminActor);
    await deleteLicensePackageByAdmin(testCode, adminActor);
  }
});

test('4-Tier SaaS Packaging (Plus 4, Pro 6, Ultra 10, Enterprise 20) enforces host game locks and dynamic Super Admin toggles', async () => {
  const adminActor = {
    uid: 'admin_pkg_test',
    email: 'jengwaachanel@gmail.com',
    isSuperAdmin: true,
  };
  const prevConfig = await getCommercialConfig();

  // Verify legacy tier aliases map cleanly into the 4 core tiers
  assert.equal(normalizeCorePackageTier('free_4'), 'plus');
  assert.equal(normalizeCorePackageTier('starter_4'), 'plus');
  assert.equal(normalizeCorePackageTier('party_8'), 'pro');
  assert.equal(normalizeCorePackageTier('vip_12'), 'ultra');
  assert.equal(normalizeCorePackageTier('enterprise'), 'enterprise');

  // Verify sanitizer strips unknown/injected game IDs and guarantees all 4 tiers exist
  const sanitized = sanitizePackageTiers([
    {
      id: 'plus',
      name: 'Plus',
      maxSeats: 4,
      priceLabel: 'ฟรี',
      description: 'Test',
      allowedGames: ['cheese-thief', 'not-a-real-game-slug'],
    },
  ]);
  assert.equal(sanitized.length, 4);
  assert.deepEqual(sanitized[0].allowedGames, ['cheese-thief']);
  assert.equal(sanitized[1].id, 'pro');
  assert.equal(sanitized[2].id, 'ultra');
  assert.equal(sanitized[3].id, 'enterprise');

  const plusUid = `pkg_plus_${Date.now()}`;
  const proUid = `pkg_pro_${Date.now()}`;
  const ultraUid = `pkg_ultra_${Date.now()}`;

  await upsertUserProfile({ uid: plusUid, accountName: 'Plus Host', packageTier: 'plus' });
  await upsertUserProfile({ uid: proUid, accountName: 'Pro Host', packageTier: 'pro' });
  await upsertUserProfile({ uid: ultraUid, accountName: 'Ultra Host', packageTier: 'ultra' });
  await adminUpdateUserCommercialStatus(plusUid, { packageTier: 'plus' }, adminActor);
  await adminUpdateUserCommercialStatus(proUid, { packageTier: 'pro' }, adminActor);
  await adminUpdateUserCommercialStatus(ultraUid, { packageTier: 'ultra' }, adminActor);

  try {
    // Reset to defaults (Plus 4, Pro 6, Ultra 10, Enterprise 20)
    await updateCommercialConfig({ packageTiers: DEFAULT_PACKAGE_TIERS }, adminActor);

    // Plus host can host cheese-thief (clamped to 4 seats), blocked from avalon (Ultra)
    const plusCheese = await evaluateHostRoomEntitlement({ hostUid: plusUid, gameId: 'cheese-thief' });
    assert.equal(plusCheese.allowed, true);
    assert.equal(plusCheese.maxSeats, 4);

    const plusAvalon = await evaluateHostRoomEntitlement({ hostUid: plusUid, gameId: 'avalon' });
    assert.equal(plusAvalon.allowed, false);
    assert.equal(plusAvalon.tierId, 'plus');
    assert.ok(plusAvalon.reason);

    // Pro host can host detective-club (clamped to 6 seats), still blocked from avalon
    const proDetective = await evaluateHostRoomEntitlement({ hostUid: proUid, gameId: 'detective-club' });
    assert.equal(proDetective.allowed, true);
    assert.equal(proDetective.maxSeats, 6);

    const proAvalon = await evaluateHostRoomEntitlement({ hostUid: proUid, gameId: 'avalon' });
    assert.equal(proAvalon.allowed, false);

    // Ultra host can host avalon with up to 10 seats
    const ultraAvalon = await evaluateHostRoomEntitlement({ hostUid: ultraUid, gameId: 'avalon' });
    assert.equal(ultraAvalon.allowed, true);
    assert.equal(ultraAvalon.maxSeats, 10);

    // Super Admin always bypasses locks
    const adminBypass = await evaluateHostRoomEntitlement({
      hostUid: adminActor.uid,
      gameId: 'avalon',
      actor: adminActor,
    });
    assert.equal(adminBypass.allowed, true);
    assert.equal(adminBypass.isSuperAdmin, true);

    // Super Admin dynamically unlocks avalon for Plus tier -> Plus host immediately allowed
    const customTiers = DEFAULT_PACKAGE_TIERS.map((t) =>
      t.id === 'plus' ? { ...t, allowedGames: [...t.allowedGames, 'avalon'] } : t
    );
    await updateCommercialConfig({ packageTiers: customTiers }, adminActor);

    const plusAvalonUnlocked = await evaluateHostRoomEntitlement({
      hostUid: plusUid,
      gameId: 'avalon',
    });
    assert.equal(plusAvalonUnlocked.allowed, true);
  } finally {
    await updateCommercialConfig({ packageTiers: prevConfig.packageTiers }, adminActor);
  }
});

test('Supabase-backed PIN Auth (scrypt + legacy SHA-256 auto-upgrade), Friends, ELO Leaderboard & Firestore Smart Merge preserve existing packages', async () => {
  const {
    addInstantMutualFriendServer,
    authenticateAccountByPinServer,
    getSocialUserProfileServer,
    getUserSocialStateServer,
    listLeaderboardServer,
    recordGameEloUpdatesServer,
    registerOrUpdateAccountServer,
    respondFriendRequestServer,
    sendFriendRequestServer,
    sendRoomInviteServer,
    dismissRoomInviteServer,
  } = await import('../../server/enterprise/socialEloRepository.ts');
  const {
    computeLegacySha256Pin,
    socialState,
  } = await import('../../server/enterprise/socialStore.ts');
  const { migrateFirestoreBatchServer } = await import(
    '../../server/enterprise/firestoreMigrationService.ts'
  );

  const ts = Date.now();
  const aliceUid = `social_alice_${ts}`;
  const bobUid = `social_bob_${ts}`;
  const legacyUid = `social_legacy_${ts}`;
  const adminActor = {
    uid: 'admin_mig_test',
    email: 'jengwaachanel@gmail.com',
    isSuperAdmin: true,
  };

  // 1. Register Alice & Bob with 4-digit PINs (scrypt hashed, never exposed on public profile)
  const alice = await registerOrUpdateAccountServer({
    uid: aliceUid,
    accountName: `Alice_${ts}`,
    pin: '2468',
  });
  const bob = await registerOrUpdateAccountServer({
    uid: bobUid,
    accountName: `Bob_${ts}`,
    pin: '1357',
  });
  assert.equal(alice.hasPin, true);
  assert.equal('pinHash' in (alice as unknown as Record<string, unknown>), false);

  // 2. PIN auth succeeds with correct PIN and rejects wrong PIN
  const badLogin = await authenticateAccountByPinServer({
    identifier: alice.accountName,
    pin: '9999',
  });
  assert.equal(badLogin.profile, undefined);
  assert.ok(badLogin.error);

  const goodLogin = await authenticateAccountByPinServer({
    identifier: alice.accountName,
    pin: '2468',
  });
  assert.equal(goodLogin.profile?.uid, aliceUid);

  // 3. Friend request -> accept -> mutual friendship + room invite lifecycle
  const freq = await sendFriendRequestServer({ fromUid: aliceUid, toUid: bobUid });
  await respondFriendRequestServer({
    requestId: freq.id,
    actorUid: bobUid,
    accept: true,
  });
  const aliceState = await getUserSocialStateServer(aliceUid);
  const bobState = await getUserSocialStateServer(bobUid);
  assert.ok(aliceState.profile?.friends?.includes(bobUid));
  assert.ok(bobState.profile?.friends?.includes(aliceUid));

  const inv = await sendRoomInviteServer({
    roomId: `rm_${ts}`,
    roomCode: '9090',
    roomName: 'โต๊ะทดสอบ',
    fromUid: aliceUid,
    fromName: alice.accountName,
    toUid: bobUid,
  });
  const bobWithInv = await getUserSocialStateServer(bobUid);
  assert.ok(bobWithInv.roomInvites.some((i) => i.id === inv.id));
  await dismissRoomInviteServer(inv.id, bobUid);

  // 4. Record ELO updates and verify Leaderboard ordering
  await recordGameEloUpdatesServer({
    entries: [
      { uid: aliceUid, name: alice.accountName, won: true },
      { uid: bobUid, name: bob.accountName, won: false },
    ],
    favoriteGameTitle: 'โจรขโมยชีส',
  });
  const board = await listLeaderboardServer(100);
  const aliceLb = board.find((e) => e.id === aliceUid);
  const bobLb = board.find((e) => e.id === bobUid);
  assert.ok(aliceLb && bobLb);
  assert.equal(aliceLb.overallElo, 1525);
  assert.equal(bobLb.overallElo, 1485);

  // 5. Smart Merge Migration: preserve Alice's upgraded Pro package & license, upgrade ELO, union friends, import legacy SHA-256 PIN
  socialState.users[aliceUid].packageTier = 'pro';
  socialState.users[aliceUid].licenseCode = 'PRO-KEEP-99';

  const legacySha = computeLegacySha256Pin('4321');
  const migRes = await migrateFirestoreBatchServer(
    {
      users: [
        {
          uid: aliceUid,
          accountName: alice.accountName,
          packageTier: 'plus',
          friends: [legacyUid],
        },
        {
          uid: legacyUid,
          accountName: `LegacyPlayer_${ts}`,
          pinHash: legacySha,
          friendCode: `CT99${String(ts).slice(-4)}`,
          friends: [aliceUid],
        },
      ],
      leaderboard: [
        {
          uid: aliceUid,
          playerName: alice.accountName,
          overallElo: 1750,
          matchesPlayed: 12,
          wins: 9,
          favoriteGame: 'อโยธยา',
        },
      ],
      recordAuditSummary: true,
    },
    adminActor
  );

  assert.equal(migRes.usersCreated, 1);
  assert.equal(migRes.usersMerged, 1);
  assert.equal(migRes.eloMerged, 1);

  const mergedAlice = await getSocialUserProfileServer(aliceUid);
  assert.ok(mergedAlice);
  assert.equal(mergedAlice.packageTier, 'pro', 'Existing Supabase packageTier must be preserved');
  assert.equal(mergedAlice.licenseCode, 'PRO-KEEP-99', 'Existing Supabase licenseCode must be preserved');
  assert.equal(mergedAlice.elo, 1750, 'Higher Firestore ELO/matches must be merged');
  assert.ok(
    mergedAlice.friends?.includes(bobUid) &&
      mergedAlice.friends?.includes(legacyUid)
  );

  // 6. Legacy Firestore SHA-256 PIN login succeeds and transparently upgrades stored hash to scrypt
  const legacyLogin = await authenticateAccountByPinServer({
    identifier: `LegacyPlayer_${ts}`,
    pin: '4321',
  });
  assert.equal(legacyLogin.profile?.uid, legacyUid);
  assert.ok(
    socialState.users[legacyUid].pinHash?.startsWith('scrypt:'),
    'Legacy SHA-256 PIN hash must transparently upgrade to scrypt on login'
  );

  // 7. Instant mutual friend via friendCode
  const instantAdded = await addInstantMutualFriendServer({
    myUid: bobUid,
    targetCodeOrUid: legacyLogin.profile!.friendCode!,
  });
  assert.equal(instantAdded.uid, legacyUid);
});

