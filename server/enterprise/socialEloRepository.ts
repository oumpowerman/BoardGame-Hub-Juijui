import type {
  EnterpriseFriendRequest,
  EnterpriseLeaderboardEntry,
  EnterpriseRoomInvite,
  EnterpriseUserProfile,
} from './types.ts';
import {
  type InternalSocialUserRecord,
  generateFriendCode,
  getSupabaseIfV2Ready,
  mapSupabaseSocialRow,
  mirrorUserToCommercialFallback,
  persistSocialState,
  sanitizePublicProfile,
  socialState,
} from './socialStore.ts';
import {
  getSocialUserProfileServer,
  registerOrUpdateAccountServer,
} from './socialAuthRepository.ts';

export {
  authenticateAccountByPinServer,
  checkSupabaseSocialSchemaReady,
  getSocialUserProfileServer,
  getSocialUserProfilesBatchServer,
  isAccountNameTakenServer,
  isValidFourDigitPin,
  registerOrUpdateAccountServer,
  updateAccountAvatarServer,
  updateAccountPinServer,
  verifyUserPinHash,
} from './socialAuthRepository.ts';

// ----------------------------------------------------------------------------
// 2. Social Search, Friends & Room Invites
// ----------------------------------------------------------------------------

export async function searchSocialUsersServer(
  searchText: string,
  excludeUid?: string
): Promise<EnterpriseUserProfile[]> {
  const trimmed = searchText.trim();
  if (!trimmed) return [];
  const escaped = trimmed.replace(/[%_\\]/g, '');

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const [byName, byCode, byUid] = await Promise.all([
      sb
        .from('users')
        .select('*')
        .ilike('account_name', `%${escaped}%`)
        .limit(20),
      sb
        .from('users')
        .select('*')
        .ilike('friend_code', `%${escaped}%`)
        .limit(15),
      sb.from('users').select('*').eq('uid', trimmed).limit(5),
    ]);
    const dedup = new Map<string, EnterpriseUserProfile>();
    for (const r of [
      ...(byName.data || []),
      ...(byCode.data || []),
      ...(byUid.data || []),
    ]) {
      const pub = sanitizePublicProfile(mapSupabaseSocialRow(r));
      if (!excludeUid || pub.uid !== excludeUid) {
        dedup.set(pub.uid, pub);
      }
    }
    return Array.from(dedup.values()).slice(0, 25);
  }

  const lower = trimmed.toLowerCase();
  return Object.values(socialState.users)
    .filter((u) => {
      if (excludeUid && u.uid === excludeUid) return false;
      return (
        u.accountName.toLowerCase().includes(lower) ||
        (u.friendCode || '').toLowerCase().includes(lower) ||
        u.uid.toLowerCase() === lower
      );
    })
    .slice(0, 25)
    .map(sanitizePublicProfile);
}

function mapFriendRequestRow(
  r: Record<string, unknown>
): EnterpriseFriendRequest {
  return {
    id: String(r.id),
    fromUid: String(r.from_uid),
    fromName: String(r.from_name || 'ผู้เล่น'),
    fromFriendCode: String(r.from_friend_code || ''),
    toUid: String(r.to_uid),
    toName: String(r.to_name || 'ผู้เล่น'),
    status: (r.status as EnterpriseFriendRequest['status']) || 'pending',
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

function mapRoomInviteRow(r: Record<string, unknown>): EnterpriseRoomInvite {
  return {
    id: String(r.id),
    roomId: String(r.room_id),
    roomCode: String(r.room_code),
    roomName: String(r.room_name),
    ...(r.game_id ? { gameId: String(r.game_id) } : {}),
    fromUid: String(r.from_uid),
    fromName: String(r.from_name),
    toUid: String(r.to_uid),
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

export async function getUserSocialStateServer(uid: string): Promise<{
  profile: EnterpriseUserProfile | null;
  incomingRequests: EnterpriseFriendRequest[];
  outgoingRequests: EnterpriseFriendRequest[];
  roomInvites: EnterpriseRoomInvite[];
}> {
  const cleanUid = uid.trim();
  if (!cleanUid) {
    return {
      profile: null,
      incomingRequests: [],
      outgoingRequests: [],
      roomInvites: [],
    };
  }

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const [uRes, inRes, outRes, invRes] = await Promise.all([
      sb.from('users').select('*').eq('uid', cleanUid).maybeSingle(),
      sb
        .from('friend_requests')
        .select('*')
        .eq('to_uid', cleanUid)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(50),
      sb
        .from('friend_requests')
        .select('*')
        .eq('from_uid', cleanUid)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(50),
      sb
        .from('room_invites')
        .select('*')
        .eq('to_uid', cleanUid)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    return {
      profile: uRes.data
        ? sanitizePublicProfile(mapSupabaseSocialRow(uRes.data))
        : null,
      incomingRequests: (inRes.data || []).map(mapFriendRequestRow),
      outgoingRequests: (outRes.data || []).map(mapFriendRequestRow),
      roomInvites: (invRes.data || []).map(mapRoomInviteRow),
    };
  }

  const profile = socialState.users[cleanUid]
    ? sanitizePublicProfile(socialState.users[cleanUid])
    : null;
  const incomingRequests = Object.values(socialState.friendRequests)
    .filter((r) => r.toUid === cleanUid && r.status === 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const outgoingRequests = Object.values(socialState.friendRequests)
    .filter((r) => r.fromUid === cleanUid && r.status === 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const roomInvites = Object.values(socialState.roomInvites)
    .filter((i) => i.toUid === cleanUid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { profile, incomingRequests, outgoingRequests, roomInvites };
}

async function addMutualFriendship(uidA: string, uidB: string): Promise<void> {
  if (!uidA || !uidB || uidA === uidB) return;
  const nowIso = new Date().toISOString();

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data } = await sb
      .from('users')
      .select('uid, friends')
      .in('uid', [uidA, uidB]);
    for (const row of data || []) {
      const uid = String(row.uid);
      const other = uid === uidA ? uidB : uidA;
      const existing = Array.isArray(row.friends)
        ? row.friends.map((x: unknown) => String(x))
        : [];
      if (!existing.includes(other)) {
        await sb
          .from('users')
          .update({ friends: [...existing, other], updated_at: nowIso })
          .eq('uid', uid);
      }
    }
    return;
  }

  for (const [selfId, otherId] of [
    [uidA, uidB],
    [uidB, uidA],
  ]) {
    const rec = socialState.users[selfId];
    if (rec) {
      const cur = Array.isArray(rec.friends) ? rec.friends : [];
      if (!cur.includes(otherId)) {
        rec.friends = [...cur, otherId];
        rec.updatedAt = nowIso;
      }
    }
  }
  persistSocialState();
}

export async function sendFriendRequestServer(params: {
  fromUid: string;
  toUid: string;
}): Promise<EnterpriseFriendRequest> {
  if (params.fromUid === params.toUid) {
    throw new Error('ไม่สามารถส่งคำขอเป็นเพื่อนหาตัวเองได้');
  }
  const [fromUser, toUser] = await Promise.all([
    getSocialUserProfileServer(params.fromUid),
    getSocialUserProfileServer(params.toUid),
  ]);
  if (!fromUser || !toUser) {
    throw new Error('ไม่พบข้อมูลบัญชีผู้เล่น');
  }

  const reqId = `${fromUser.uid}_${toUser.uid}`;
  const nowIso = new Date().toISOString();
  const payload: EnterpriseFriendRequest = {
    id: reqId,
    fromUid: fromUser.uid,
    fromName: fromUser.accountName,
    fromFriendCode: fromUser.friendCode || '',
    toUid: toUser.uid,
    toName: toUser.accountName,
    status: 'pending',
    createdAt: nowIso,
  };

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { error } = await sb.from('friend_requests').upsert({
      id: payload.id,
      from_uid: payload.fromUid,
      from_name: payload.fromName,
      from_friend_code: payload.fromFriendCode,
      to_uid: payload.toUid,
      to_name: payload.toName,
      status: 'pending',
      created_at: nowIso,
      updated_at: nowIso,
    });
    if (error) throw new Error(error.message);
    return payload;
  }

  socialState.friendRequests[reqId] = payload;
  persistSocialState();
  return payload;
}

export async function respondFriendRequestServer(params: {
  requestId: string;
  actorUid: string;
  accept: boolean;
}): Promise<{ fromUid: string; toUid: string; status: 'accepted' | 'declined' }> {
  const status = params.accept ? 'accepted' : 'declined';
  const nowIso = new Date().toISOString();

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data: reqRow } = await sb
      .from('friend_requests')
      .select('*')
      .eq('id', params.requestId)
      .maybeSingle();
    if (!reqRow) throw new Error('ไม่พบคำขอเป็นเพื่อนนี้');
    if (String(reqRow.to_uid) !== params.actorUid) {
      throw new Error('ไม่มีสิทธิ์ตอบรับคำขอเป็นเพื่อนนี้');
    }

    const { error } = await sb
      .from('friend_requests')
      .update({ status, updated_at: nowIso })
      .eq('id', params.requestId);
    if (error) throw new Error(error.message);

    const fromUid = String(reqRow.from_uid);
    const toUid = String(reqRow.to_uid);
    if (params.accept) {
      await addMutualFriendship(fromUid, toUid);
    }
    return { fromUid, toUid, status };
  }

  const existing = socialState.friendRequests[params.requestId];
  if (!existing) throw new Error('ไม่พบคำขอเป็นเพื่อนนี้');
  if (existing.toUid !== params.actorUid) {
    throw new Error('ไม่มีสิทธิ์ตอบรับคำขอเป็นเพื่อนนี้');
  }
  existing.status = status;
  if (params.accept) {
    await addMutualFriendship(existing.fromUid, existing.toUid);
  }
  persistSocialState();
  return { fromUid: existing.fromUid, toUid: existing.toUid, status };
}

export async function addInstantMutualFriendServer(params: {
  myUid: string;
  targetCodeOrUid: string;
  fallbackAccountName?: string;
  fallbackAvatarUrl?: string;
}): Promise<EnterpriseUserProfile> {
  const clean = params.targetCodeOrUid.trim();
  if (!clean) throw new Error('รหัสเพื่อนไม่ถูกต้อง');

  let target = await getSocialUserProfileServer(clean);
  if (!target) {
    const found = await searchSocialUsersServer(clean, params.myUid);
    const upper = clean.toUpperCase();
    target =
      found.find(
        (u) =>
          (u.friendCode || '').toUpperCase() === upper ||
          u.uid === clean ||
          u.accountName.toLowerCase() === clean.toLowerCase()
      ) ||
      found[0] ||
      null;
  }

  if (!target && params.fallbackAccountName) {
    target = await registerOrUpdateAccountServer({
      uid: clean,
      accountName: params.fallbackAccountName.slice(0, 50) || 'ผู้เล่น',
      avatarUrl: params.fallbackAvatarUrl,
      allowAutoSuffix: true,
    });
  }

  if (!target) throw new Error(`ไม่พบบัญชีเพื่อนจากรหัส "${clean}"`);
  if (target.uid === params.myUid) {
    throw new Error('ไม่สามารถเพิ่มบัญชีของตัวเองเป็นเพื่อนได้');
  }

  await addMutualFriendship(params.myUid, target.uid);
  return (await getSocialUserProfileServer(target.uid)) || target;
}

export async function sendRoomInviteServer(params: {
  roomId: string;
  roomCode: string;
  roomName: string;
  gameId?: string;
  fromUid: string;
  fromName: string;
  toUid: string;
}): Promise<EnterpriseRoomInvite> {
  const nowIso = new Date().toISOString();
  const id = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const invite: EnterpriseRoomInvite = {
    id,
    roomId: params.roomId,
    roomCode: params.roomCode,
    roomName: params.roomName,
    ...(params.gameId ? { gameId: params.gameId } : {}),
    fromUid: params.fromUid,
    fromName: params.fromName,
    toUid: params.toUid,
    createdAt: nowIso,
  };

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { error } = await sb.from('room_invites').insert({
      id: invite.id,
      room_id: invite.roomId,
      room_code: invite.roomCode,
      room_name: invite.roomName,
      from_uid: invite.fromUid,
      from_name: invite.fromName,
      to_uid: invite.toUid,
      created_at: nowIso,
    });
    if (error) throw new Error(error.message);
    return invite;
  }

  socialState.roomInvites[id] = invite;
  persistSocialState();
  return invite;
}

export async function dismissRoomInviteServer(
  inviteId: string,
  actorUid?: string
): Promise<string | null> {
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data: existing } = await sb
      .from('room_invites')
      .select('to_uid')
      .eq('id', inviteId)
      .maybeSingle();
    if (!existing) return null;
    if (actorUid && String(existing.to_uid) !== actorUid) {
      throw new Error('ไม่มีสิทธิ์ลบคำเชิญห้องนี้');
    }
    await sb.from('room_invites').delete().eq('id', inviteId);
    return String(existing.to_uid);
  }

  const existing = socialState.roomInvites[inviteId];
  if (!existing) return null;
  if (actorUid && existing.toUid !== actorUid) {
    throw new Error('ไม่มีสิทธิ์ลบคำเชิญห้องนี้');
  }
  delete socialState.roomInvites[inviteId];
  persistSocialState();
  return existing.toUid;
}

// ----------------------------------------------------------------------------
// 3. ELO & Leaderboard
// ----------------------------------------------------------------------------

function toLeaderboardEntry(u: EnterpriseUserProfile): EnterpriseLeaderboardEntry {
  const matches = Math.max(0, Number(u.matchesPlayed || 0));
  const wins = Math.max(0, Number(u.wins || 0));
  return {
    id: u.uid,
    playerName: u.accountName,
    overallElo: Number(u.elo || 1200),
    matchesPlayed: matches,
    wins,
    winRate: matches > 0 ? Math.round((wins / matches) * 100) : 0,
    favoriteGame: u.favoriteGame || 'โจรขโมยชีส',
    updatedAt: u.updatedAt || u.lastSeenAt || u.createdAt,
  };
}

export async function listLeaderboardServer(
  limitCount = 100
): Promise<EnterpriseLeaderboardEntry[]> {
  const safeLimit = Math.max(1, Math.min(200, Math.round(limitCount)));
  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb
      .from('users')
      .select(
        'uid, account_name, elo, matches_played, wins, favorite_game, updated_at, created_at'
      )
      .gt('matches_played', 0)
      .order('elo', { ascending: false })
      .limit(safeLimit);
    if (!error && data) {
      return data.map((r) => toLeaderboardEntry(mapSupabaseSocialRow(r)));
    }
  }

  return Object.values(socialState.users)
    .filter((u) => Number(u.matchesPlayed || 0) > 0)
    .sort((a, b) => Number(b.elo || 1200) - Number(a.elo || 1200))
    .slice(0, safeLimit)
    .map((u) => toLeaderboardEntry(sanitizePublicProfile(u)));
}

export async function recordGameEloUpdatesServer(params: {
  entries: Array<{ uid: string; name: string; won: boolean }>;
  favoriteGameTitle: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const favGame = params.favoriteGameTitle.trim().slice(0, 80) || 'โจรขโมยชีส';
  const validEntries = params.entries
    .filter((e) => e.uid && !e.uid.startsWith('bot_'))
    .slice(0, 30);

  const sb = await getSupabaseIfV2Ready();
  for (const item of validEntries) {
    const delta = item.won ? 25 : -15;
    if (sb) {
      const { data: existing } = await sb
        .from('users')
        .select('*')
        .eq('uid', item.uid)
        .maybeSingle();

      if (existing) {
        const prevElo = Number(existing.elo ?? 1500);
        const prevMatches = Number(existing.matches_played ?? 0);
        const prevWins = Number(existing.wins ?? 0);
        const baseElo = prevMatches === 0 && prevElo === 1200 ? 1500 : prevElo;
        await sb
          .from('users')
          .update({
            account_name: item.name.trim().slice(0, 50) || existing.account_name,
            elo: Math.max(1000, baseElo + delta),
            matches_played: prevMatches + 1,
            wins: prevWins + (item.won ? 1 : 0),
            favorite_game: favGame,
            updated_at: nowIso,
          })
          .eq('uid', item.uid);
      } else {
        const cleanName = item.name.trim().slice(0, 50) || 'ผู้เล่น';
        await sb.from('users').upsert({
          uid: item.uid,
          account_name: cleanName,
          account_name_lower: cleanName.toLowerCase(),
          friend_code: generateFriendCode(item.uid),
          friends: [],
          elo: 1500 + delta,
          matches_played: 1,
          wins: item.won ? 1 : 0,
          favorite_game: favGame,
          package_tier: 'plus',
          created_at: nowIso,
          updated_at: nowIso,
          last_seen_at: nowIso,
        });
      }
    } else {
      const existing = socialState.users[item.uid];
      if (existing) {
        const prevMatches = Number(existing.matchesPlayed || 0);
        const baseElo =
          prevMatches === 0 && existing.elo === 1200 ? 1500 : existing.elo;
        existing.elo = Math.max(1000, baseElo + delta);
        existing.matchesPlayed = prevMatches + 1;
        existing.wins = Number(existing.wins || 0) + (item.won ? 1 : 0);
        existing.favoriteGame = favGame;
        existing.updatedAt = nowIso;
        await mirrorUserToCommercialFallback(existing);
      } else {
        const cleanName = item.name.trim().slice(0, 50) || 'ผู้เล่น';
        const created: InternalSocialUserRecord = {
          uid: item.uid,
          accountName: cleanName,
          accountNameLower: cleanName.toLowerCase(),
          friendCode: generateFriendCode(item.uid),
          friends: [],
          elo: 1500 + delta,
          matchesPlayed: 1,
          wins: item.won ? 1 : 0,
          favoriteGame: favGame,
          packageTier: 'plus',
          createdAt: nowIso,
          updatedAt: nowIso,
          lastSeenAt: nowIso,
        };
        socialState.users[item.uid] = created;
        await mirrorUserToCommercialFallback(created);
      }
    }
  }
  if (!sb) persistSocialState();
}
