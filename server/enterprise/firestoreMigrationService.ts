import { getSupabaseAdmin } from './supabaseClient.ts';
import {
  type ActorContext,
  type CommercialPackageTier,
  type EnterpriseFriendRequest,
  type EnterpriseRoomInvite,
  PRIMARY_SUPER_ADMIN_EMAIL,
  normalizeEmail,
} from './types.ts';
import { appendAuditLog } from './commercialRepository.ts';
import { enterpriseWsHub } from './wsHub.ts';
import {
  type InternalSocialUserRecord,
  generateFriendCode,
  getSupabaseIfV2Ready,
  mapSupabaseSocialRow,
  mirrorUserToCommercialFallback,
  persistSocialState,
  socialState,
} from './socialStore.ts';

export interface FirestoreMigrationUserInput {
  uid: string;
  accountName: string;
  accountNameLower?: string;
  email?: string;
  avatarUrl?: string;
  pinHash?: string;
  friendCode?: string;
  friends?: string[];
  packageTier?: string;
  licenseKey?: string;
  isSuperAdmin?: boolean;
  isBanned?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface FirestoreMigrationLeaderboardInput {
  uid: string;
  playerName?: string;
  overallElo?: number;
  matchesPlayed?: number;
  wins?: number;
  favoriteGame?: string;
  updatedAt?: string;
}

export interface FirestoreMigrationBatchPayload {
  users?: FirestoreMigrationUserInput[];
  leaderboard?: FirestoreMigrationLeaderboardInput[];
  friendRequests?: EnterpriseFriendRequest[];
  roomInvites?: EnterpriseRoomInvite[];
  recordAuditSummary?: boolean;
  summaryTotals?: {
    usersCreated: number;
    usersMerged: number;
    eloMerged: number;
    friendRequestsImported: number;
    roomInvitesImported: number;
  };
}

export interface FirestoreMigrationBatchResult {
  usersCreated: number;
  usersMerged: number;
  eloMerged: number;
  friendRequestsImported: number;
  roomInvitesImported: number;
  databaseMode: 'supabase-postgres' | 'hybrid-local';
}

export async function migrateFirestoreBatchServer(
  payload: FirestoreMigrationBatchPayload,
  actor: ActorContext
): Promise<FirestoreMigrationBatchResult> {
  const sbRaw = getSupabaseAdmin();
  const sb = await getSupabaseIfV2Ready();
  if (sbRaw && !sb) {
    throw new Error(
      'ยังไม่ได้รันสคริปต์ SQL ส่วนเสริม (v2) ใน Supabase SQL Editor กรุณาคัดลอกสคริปต์และรันใน Supabase ก่อนเริ่มย้ายข้อมูล'
    );
  }

  const nowIso = new Date().toISOString();
  const incomingUsers = Array.isArray(payload.users)
    ? payload.users.slice(0, 150)
    : [];
  const incomingLb = Array.isArray(payload.leaderboard)
    ? payload.leaderboard.slice(0, 150)
    : [];
  const incomingReqs = Array.isArray(payload.friendRequests)
    ? payload.friendRequests.slice(0, 150)
    : [];
  const incomingInvites = Array.isArray(payload.roomInvites)
    ? payload.roomInvites.slice(0, 150)
    : [];

  const lbByUid = new Map<string, FirestoreMigrationLeaderboardInput>();
  for (const l of incomingLb) {
    if (l?.uid) lbByUid.set(l.uid.trim(), l);
  }

  const allUserUids = Array.from(
    new Set([
      ...incomingUsers.map((u) => u.uid?.trim()).filter(Boolean),
      ...incomingLb.map((l) => l.uid?.trim()).filter(Boolean),
    ])
  ) as string[];

  const existingMap = new Map<string, InternalSocialUserRecord>();
  if (sb && allUserUids.length > 0) {
    const { data } = await sb.from('users').select('*').in('uid', allUserUids);
    for (const row of data || []) {
      const mapped = mapSupabaseSocialRow(row);
      existingMap.set(mapped.uid, mapped);
    }
  } else {
    for (const id of allUserUids) {
      if (socialState.users[id]) existingMap.set(id, socialState.users[id]);
    }
  }

  let usersCreated = 0;
  let usersMerged = 0;
  let eloMerged = 0;
  const rowsToUpsert: Record<string, unknown>[] = [];
  const processedUids = new Set<string>();

  for (const u of incomingUsers) {
    const uid = String(u.uid || '').trim();
    if (!uid || processedUids.has(uid)) continue;
    processedUids.add(uid);

    const existing = existingMap.get(uid);
    const lb = lbByUid.get(uid);

    const mergedFriends = Array.from(
      new Set([
        ...(existing?.friends || []),
        ...(Array.isArray(u.friends)
          ? u.friends.map(String).filter(Boolean)
          : []),
      ])
    );

    const fsMatches = Number(lb?.matchesPlayed ?? 0);
    const fsWins = Number(lb?.wins ?? 0);
    const fsElo = Number(lb?.overallElo ?? 0);
    const curMatches = existing?.matchesPlayed ?? 0;
    const curWins = existing?.wins ?? 0;
    const curElo = existing?.elo ?? 1200;

    let finalMatches = curMatches;
    let finalWins = curWins;
    let finalElo = curElo;
    let finalFav = existing?.favoriteGame || 'โจรขโมยชีส';

    if (
      lb &&
      (fsMatches > curMatches || (fsMatches === curMatches && fsElo > curElo))
    ) {
      finalMatches = Math.max(curMatches, fsMatches);
      finalWins = Math.max(curWins, fsWins);
      finalElo = fsElo > 0 ? fsElo : curElo;
      if (lb.favoriteGame) finalFav = lb.favoriteGame.slice(0, 80);
      eloMerged++;
    }

    const accountName =
      existing?.accountName ||
      String(u.accountName || lb?.playerName || 'ผู้เล่น')
        .trim()
        .slice(0, 50);
    const email = existing?.email || normalizeEmail(u.email) || undefined;
    const isAdmin =
      Boolean(existing?.isSuperAdmin) ||
      Boolean(u.isSuperAdmin) ||
      email === PRIMARY_SUPER_ADMIN_EMAIL;

    // Smart Merge: ALWAYS preserve existing Supabase packageTier / licenseCode / isBanned
    const packageTier: CommercialPackageTier = existing?.packageTier
      ? existing.packageTier
      : isAdmin
      ? 'super_admin'
      : ((u.packageTier as CommercialPackageTier) || 'plus');

    const record: InternalSocialUserRecord = {
      uid,
      accountName,
      accountNameLower: accountName.toLowerCase(),
      friendCode: existing?.friendCode || u.friendCode || generateFriendCode(uid),
      friends: mergedFriends,
      pinHash: existing?.pinHash || u.pinHash || undefined,
      email,
      avatarUrl: existing?.avatarUrl || u.avatarUrl || undefined,
      elo: finalElo,
      matchesPlayed: finalMatches,
      wins: finalWins,
      favoriteGame: finalFav,
      packageTier,
      licenseCode: existing?.licenseCode ?? u.licenseKey ?? null,
      isSuperAdmin: isAdmin,
      isBanned:
        existing?.isBanned !== undefined
          ? existing.isBanned
          : Boolean(u.isBanned),
      banReason: existing?.banReason || '',
      createdAt: existing?.createdAt || u.createdAt || nowIso,
      updatedAt: nowIso,
      lastSeenAt: existing?.lastSeenAt || u.updatedAt || nowIso,
    };

    if (existing) usersMerged++;
    else usersCreated++;

    if (sb) {
      rowsToUpsert.push({
        uid: record.uid,
        account_name: record.accountName,
        account_name_lower: record.accountNameLower,
        friend_code: record.friendCode,
        friends: record.friends,
        pin_hash: record.pinHash || null,
        email: record.email || null,
        avatar_url: record.avatarUrl || null,
        elo: record.elo,
        matches_played: record.matchesPlayed,
        wins: record.wins,
        favorite_game: record.favoriteGame,
        package_tier: record.packageTier,
        license_code: record.licenseCode,
        is_super_admin: record.isSuperAdmin,
        is_banned: record.isBanned,
        ban_reason: record.banReason,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        last_seen_at: record.lastSeenAt,
      });
    } else {
      socialState.users[uid] = record;
      await mirrorUserToCommercialFallback(record);
    }
  }

  for (const lb of incomingLb) {
    const uid = String(lb.uid || '').trim();
    if (!uid || processedUids.has(uid)) continue;
    processedUids.add(uid);

    const existing = existingMap.get(uid);
    const fsMatches = Number(lb.matchesPlayed ?? 0);
    const fsWins = Number(lb.wins ?? 0);
    const fsElo = Number(lb.overallElo ?? 1500);

    if (existing) {
      if (
        fsMatches > existing.matchesPlayed ||
        (fsMatches === existing.matchesPlayed && fsElo > existing.elo)
      ) {
        const nextElo = Math.max(1000, fsElo);
        const nextMatches = Math.max(existing.matchesPlayed, fsMatches);
        const nextWins = Math.max(existing.wins, fsWins);
        const nextFav =
          lb.favoriteGame?.slice(0, 80) || existing.favoriteGame || 'โจรขโมยชีส';
        eloMerged++;
        if (sb) {
          rowsToUpsert.push({
            uid: existing.uid,
            account_name: existing.accountName,
            account_name_lower: existing.accountNameLower,
            friend_code: existing.friendCode,
            friends: existing.friends,
            pin_hash: existing.pinHash || null,
            email: existing.email || null,
            avatar_url: existing.avatarUrl || null,
            elo: nextElo,
            matches_played: nextMatches,
            wins: nextWins,
            favorite_game: nextFav,
            package_tier: existing.packageTier,
            license_code: existing.licenseCode,
            is_super_admin: existing.isSuperAdmin,
            is_banned: existing.isBanned,
            ban_reason: existing.banReason,
            created_at: existing.createdAt,
            updated_at: nowIso,
            last_seen_at: existing.lastSeenAt || nowIso,
          });
        } else {
          existing.elo = nextElo;
          existing.matchesPlayed = nextMatches;
          existing.wins = nextWins;
          existing.favoriteGame = nextFav;
          existing.updatedAt = nowIso;
          await mirrorUserToCommercialFallback(existing);
        }
      }
    } else if (fsMatches > 0) {
      const cleanName = String(lb.playerName || 'ผู้เล่น').trim().slice(0, 50);
      const created: InternalSocialUserRecord = {
        uid,
        accountName: cleanName,
        accountNameLower: cleanName.toLowerCase(),
        friendCode: generateFriendCode(uid),
        friends: [],
        elo: Math.max(1000, fsElo),
        matchesPlayed: fsMatches,
        wins: fsWins,
        favoriteGame: lb.favoriteGame?.slice(0, 80) || 'โจรขโมยชีส',
        packageTier: 'plus',
        createdAt: lb.updatedAt || nowIso,
        updatedAt: nowIso,
        lastSeenAt: lb.updatedAt || nowIso,
      };
      usersCreated++;
      eloMerged++;
      if (sb) {
        rowsToUpsert.push({
          uid: created.uid,
          account_name: created.accountName,
          account_name_lower: created.accountNameLower,
          friend_code: created.friendCode,
          friends: [],
          elo: created.elo,
          matches_played: created.matchesPlayed,
          wins: created.wins,
          favorite_game: created.favoriteGame,
          package_tier: 'plus',
          created_at: created.createdAt,
          updated_at: nowIso,
          last_seen_at: created.lastSeenAt,
        });
      } else {
        socialState.users[uid] = created;
        await mirrorUserToCommercialFallback(created);
      }
    }
  }

  if (sb && rowsToUpsert.length > 0) {
    const { error } = await sb.from('users').upsert(rowsToUpsert);
    if (error) throw new Error(error.message);
  }

  let friendRequestsImported = 0;
  if (incomingReqs.length > 0) {
    if (sb) {
      const reqRows = incomingReqs
        .filter((r) => r.id && r.fromUid && r.toUid)
        .map((r) => ({
          id: String(r.id).slice(0, 120),
          from_uid: String(r.fromUid).slice(0, 100),
          from_name: String(r.fromName || 'ผู้เล่น').slice(0, 60),
          from_friend_code: String(r.fromFriendCode || '').slice(0, 30),
          to_uid: String(r.toUid).slice(0, 100),
          to_name: String(r.toName || 'ผู้เล่น').slice(0, 60),
          status:
            r.status === 'accepted' || r.status === 'declined'
              ? r.status
              : 'pending',
          created_at: r.createdAt || nowIso,
          updated_at: nowIso,
        }));
      if (reqRows.length > 0) {
        const { error } = await sb
          .from('friend_requests')
          .upsert(reqRows, { onConflict: 'id', ignoreDuplicates: true });
        if (error) throw new Error(error.message);
        friendRequestsImported = reqRows.length;
      }
    } else {
      for (const r of incomingReqs) {
        if (!r.id || socialState.friendRequests[r.id]) continue;
        socialState.friendRequests[r.id] = r;
        friendRequestsImported++;
      }
    }
  }

  let roomInvitesImported = 0;
  if (incomingInvites.length > 0) {
    if (sb) {
      const invRows = incomingInvites
        .filter((i) => i.id && i.roomId && i.toUid)
        .map((i) => ({
          id: String(i.id).slice(0, 120),
          room_id: String(i.roomId).slice(0, 100),
          room_code: String(i.roomCode || '').slice(0, 20),
          room_name: String(i.roomName || 'ห้องเกม').slice(0, 100),
          from_uid: String(i.fromUid || '').slice(0, 100),
          from_name: String(i.fromName || 'ผู้เล่น').slice(0, 60),
          to_uid: String(i.toUid).slice(0, 100),
          created_at: i.createdAt || nowIso,
        }));
      if (invRows.length > 0) {
        const { error } = await sb
          .from('room_invites')
          .upsert(invRows, { onConflict: 'id', ignoreDuplicates: true });
        if (error) throw new Error(error.message);
        roomInvitesImported = invRows.length;
      }
    } else {
      for (const i of incomingInvites) {
        if (!i.id || socialState.roomInvites[i.id]) continue;
        socialState.roomInvites[i.id] = i;
        roomInvitesImported++;
      }
    }
  }

  if (!sb) persistSocialState();

  if (payload.recordAuditSummary) {
    const totals = payload.summaryTotals || {
      usersCreated,
      usersMerged,
      eloMerged,
      friendRequestsImported,
      roomInvitesImported,
    };
    const log = await appendAuditLog({
      actor,
      actionType: 'FIRESTORE_MIGRATED',
      targetType: 'database',
      targetId: sb ? 'supabase-postgres' : 'hybrid-local',
      summaryTh: `ย้ายและผสานข้อมูลจาก Firestore สำเร็จ (สร้างใหม่ ${totals.usersCreated} · ผสาน ${totals.usersMerged} · ELO ${totals.eloMerged} · คำขอเพื่อน ${totals.friendRequestsImported})`,
      metadata: totals,
    });
    enterpriseWsHub.broadcastAuditEntry(log);
  }

  return {
    usersCreated,
    usersMerged,
    eloMerged,
    friendRequestsImported,
    roomInvitesImported,
    databaseMode: sb ? 'supabase-postgres' : 'hybrid-local',
  };
}
