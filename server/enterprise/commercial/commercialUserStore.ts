import { getSupabaseAdmin } from '../supabaseClient.ts';
import {
  type ActorContext,
  type CommercialPackageTierOption,
  DEFAULT_PACKAGE_TIERS,
  type EnterpriseCommercialConfig,
  type EnterpriseUserProfile,
  type PaginatedResult,
  isGameAllowedInTier,
  normalizeCorePackageTier,
  normalizeEmail,
  sanitizePackageTiers,
} from '../types.ts';
import { getCommercialConfig } from './commercialConfigStore.ts';
import {
  getCommercialFallbackState,
  mapDbUserRow,
  persistCommercialFallbackState,
  sanitizeCommercialIlikeTerm,
} from './commercialShared.ts';

export async function upsertUserProfile(
  profile: Partial<EnterpriseUserProfile> & { uid: string }
): Promise<EnterpriseUserProfile> {
  const nowIso = new Date().toISOString();
  const cfg = await getCommercialConfig();
  const normEmail = normalizeEmail(profile.email);
  const autoSuperAdmin =
    Boolean(profile.isSuperAdmin) ||
    (normEmail.length > 0 && cfg.adminEmails.includes(normEmail));

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: existing } = await sb
      .from('users')
      .select('*')
      .eq('uid', profile.uid)
      .maybeSingle();

    const row = {
      uid: profile.uid,
      account_name:
        profile.accountName?.trim() || existing?.account_name || 'ผู้เล่น',
      email: normEmail || existing?.email || null,
      avatar_url:
        profile.avatarUrl !== undefined
          ? profile.avatarUrl
          : existing?.avatar_url || null,
      elo: Number(profile.elo ?? existing?.elo ?? 1200),
      matches_played: Number(
        profile.matchesPlayed ?? existing?.matches_played ?? 0
      ),
      wins: Number(profile.wins ?? existing?.wins ?? 0),
      package_tier: autoSuperAdmin
        ? 'super_admin'
        : profile.packageTier || existing?.package_tier || 'free_4',
      license_code:
        profile.licenseCode !== undefined
          ? profile.licenseCode
          : existing?.license_code || null,
      is_super_admin: autoSuperAdmin || Boolean(existing?.is_super_admin),
      is_banned:
        profile.isBanned !== undefined
          ? Boolean(profile.isBanned)
          : Boolean(existing?.is_banned),
      ban_reason:
        profile.banReason !== undefined
          ? profile.banReason
          : existing?.ban_reason || '',
      last_seen_at: nowIso,
      created_at: existing?.created_at || profile.createdAt || nowIso,
      updated_at: nowIso,
    };

    const { error } = await sb.from('users').upsert(row);
    if (error) throw new Error(error.message);
    return mapDbUserRow(row);
  }

  const fallbackState = getCommercialFallbackState();
  const existing = fallbackState.users[profile.uid];
  const merged: EnterpriseUserProfile = {
    uid: profile.uid,
    accountName:
      profile.accountName?.trim() || existing?.accountName || 'ผู้เล่น',
    email: normEmail || existing?.email,
    avatarUrl:
      profile.avatarUrl !== undefined ? profile.avatarUrl : existing?.avatarUrl,
    elo: Number(profile.elo ?? existing?.elo ?? 1200),
    matchesPlayed: Number(profile.matchesPlayed ?? existing?.matchesPlayed ?? 0),
    wins: Number(profile.wins ?? existing?.wins ?? 0),
    packageTier: autoSuperAdmin
      ? 'super_admin'
      : profile.packageTier || existing?.packageTier || 'free_4',
    licenseCode:
      profile.licenseCode !== undefined
        ? profile.licenseCode
        : existing?.licenseCode || null,
    isSuperAdmin: autoSuperAdmin || Boolean(existing?.isSuperAdmin),
    isBanned:
      profile.isBanned !== undefined
        ? Boolean(profile.isBanned)
        : Boolean(existing?.isBanned),
    banReason:
      profile.banReason !== undefined
        ? profile.banReason
        : existing?.banReason || '',
    lastSeenAt: nowIso,
    createdAt: existing?.createdAt || profile.createdAt || nowIso,
  };
  fallbackState.users[profile.uid] = merged;
  persistCommercialFallbackState();
  return merged;
}

export async function getUserByUid(
  uid: string
): Promise<EnterpriseUserProfile | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('users')
      .select('*')
      .eq('uid', uid)
      .maybeSingle();
    return data ? mapDbUserRow(data) : null;
  }
  return getCommercialFallbackState().users[uid] || null;
}

export interface HostRoomEntitlementResult {
  allowed: boolean;
  isSuperAdmin: boolean;
  tierId: string;
  tierName: string;
  maxSeats: number;
  reason?: string;
}

/**
 * Pure entitlement evaluator decoupled from I/O so tier unlock rules can be unit-tested directly.
 */
export function resolveHostRoomEntitlementFromSnapshot(params: {
  config: Pick<EnterpriseCommercialConfig, 'packageTiers' | 'adminEmails'>;
  userProfile: Pick<
    EnterpriseUserProfile,
    'isSuperAdmin' | 'packageTier' | 'email'
  > | null;
  actor?: Partial<ActorContext> | null;
  gameId?: string;
}): HostRoomEntitlementResult {
  const tiers: CommercialPackageTierOption[] = sanitizePackageTiers(
    params.config.packageTiers
  );
  const isAdmin =
    Boolean(params.actor?.isSuperAdmin) ||
    Boolean(params.userProfile?.isSuperAdmin) ||
    params.userProfile?.packageTier === 'super_admin' ||
    (params.userProfile?.email
      ? params.config.adminEmails.includes(
          normalizeEmail(params.userProfile.email)
        )
      : false);

  if (isAdmin) {
    const highest = tiers[tiers.length - 1] || DEFAULT_PACKAGE_TIERS[3];
    return {
      allowed: true,
      isSuperAdmin: true,
      tierId: 'super_admin',
      tierName: 'Super Admin',
      maxSeats: Math.max(20, highest.maxSeats),
    };
  }

  const coreTierId = normalizeCorePackageTier(params.userProfile?.packageTier);
  const tier = tiers.find((t) => t.id === coreTierId) || tiers[0];
  const gameId = String(params.gameId || '').trim();

  if (gameId && !isGameAllowedInTier(tier, gameId)) {
    const minUnlockTier = tiers.find((t) => isGameAllowedInTier(t, gameId));
    const unlockHint = minUnlockTier
      ? `ปลดล็อกตั้งแต่แพ็กเกจ ${minUnlockTier.name}`
      : 'กรุณาติดต่อแอดมินเพื่อปลดล็อกเกมนี้';
    return {
      allowed: false,
      isSuperAdmin: false,
      tierId: tier.id,
      tierName: tier.name,
      maxSeats: tier.maxSeats,
      reason: `เกมนี้ถูกล็อกสำหรับแพ็กเกจ ${tier.name} (${unlockHint})`,
    };
  }

  return {
    allowed: true,
    isSuperAdmin: false,
    tierId: tier.id,
    tierName: tier.name,
    maxSeats: tier.maxSeats,
  };
}

export async function evaluateHostRoomEntitlement(params: {
  hostUid?: string;
  gameId?: string;
  actor?: ActorContext | null;
}): Promise<HostRoomEntitlementResult> {
  const cfg = await getCommercialConfig();
  const hostUid = (params.actor?.uid || params.hostUid || '').trim();
  const userProfile = hostUid ? await getUserByUid(hostUid) : null;
  return resolveHostRoomEntitlementFromSnapshot({
    config: cfg,
    userProfile,
    actor: params.actor,
    gameId: params.gameId,
  });
}

export type AdminUserSortBy =
  | 'last_seen_desc'
  | 'created_desc'
  | 'name_asc'
  | 'tier_desc';

export async function listUsersPaginated(params: {
  search?: string;
  filter?:
    | 'all'
    | 'plus'
    | 'pro'
    | 'ultra_enterprise'
    | 'active_seat'
    | 'unseated'
    | 'vip_admin'
    | 'banned';
  sortBy?: AdminUserSortBy;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<EnterpriseUserProfile>> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 20));
  const search = sanitizeCommercialIlikeTerm(params.search || '');
  const filter = params.filter || 'all';
  const sortBy: AdminUserSortBy = params.sortBy || 'last_seen_desc';
  const cfg = await getCommercialConfig();
  const activeSet = new Set(cfg.activeSeatUids);

  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from('users').select('*', { count: 'exact' });
    if (search) {
      q = q.or(
        `account_name.ilike.%${search}%,email.ilike.%${search}%,uid.ilike.%${search}%,license_code.ilike.%${search}%`
      );
    }
    if (filter === 'banned') {
      q = q.eq('is_banned', true);
    } else if (filter === 'plus') {
      q = q
        .eq('is_super_admin', false)
        .in('package_tier', ['plus', 'free_4', 'starter_4']);
    } else if (filter === 'pro') {
      q = q.in('package_tier', ['pro', 'party_8']);
    } else if (filter === 'ultra_enterprise') {
      q = q.in('package_tier', ['ultra', 'vip_12', 'enterprise']);
    } else if (filter === 'vip_admin') {
      q = q.or(
        'is_super_admin.eq.true,package_tier.eq.vip_12,package_tier.eq.ultra,package_tier.eq.enterprise,package_tier.eq.super_admin'
      );
    } else if (filter === 'active_seat') {
      if (cfg.activeSeatUids.length === 0) {
        return { items: [], totalCount: 0, page, pageSize, totalPages: 1 };
      }
      q = q.in('uid', cfg.activeSeatUids);
    } else if (filter === 'unseated') {
      q = q
        .eq('is_super_admin', false)
        .neq('package_tier', 'vip_12')
        .neq('package_tier', 'ultra')
        .neq('package_tier', 'enterprise');
      if (cfg.activeSeatUids.length > 0) {
        q = q.not(
          'uid',
          'in',
          `(${cfg.activeSeatUids.map((id) => `"${id.replace(/"/g, '')}"`).join(',')})`
        );
      }
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    let orderedQuery = q;
    if (sortBy === 'created_desc') {
      orderedQuery = q.order('created_at', { ascending: false });
    } else if (sortBy === 'name_asc') {
      orderedQuery = q.order('account_name', { ascending: true });
    } else if (sortBy === 'tier_desc') {
      orderedQuery = q
        .order('is_super_admin', { ascending: false })
        .order('package_tier', { ascending: false })
        .order('last_seen_at', { ascending: false });
    } else {
      orderedQuery = q.order('last_seen_at', { ascending: false });
    }
    const { data, count, error } = await orderedQuery.range(from, to);

    if (error) throw new Error(error.message);
    const totalCount = Number(count || 0);
    return {
      items: (data || []).map((row) =>
        mapDbUserRow(row as Record<string, unknown>)
      ),
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  const lower = search.toLowerCase();
  const filtered = Object.values(getCommercialFallbackState().users)
    .filter((u) => {
      const isSeated = activeSet.has(u.uid);
      const coreTier = normalizeCorePackageTier(u.packageTier);
      const isVipOrAdmin =
        Boolean(u.isSuperAdmin) ||
        u.packageTier === 'super_admin' ||
        coreTier === 'ultra' ||
        coreTier === 'enterprise';
      if (filter === 'plus' && (u.isSuperAdmin || coreTier !== 'plus'))
        return false;
      if (filter === 'pro' && coreTier !== 'pro') return false;
      if (
        filter === 'ultra_enterprise' &&
        coreTier !== 'ultra' &&
        coreTier !== 'enterprise'
      ) {
        return false;
      }
      if (filter === 'active_seat' && !isSeated) return false;
      if (filter === 'unseated' && (isSeated || isVipOrAdmin)) return false;
      if (filter === 'vip_admin' && !isVipOrAdmin) return false;
      if (filter === 'banned' && !u.isBanned) return false;
      if (!lower) return true;
      return (
        u.accountName.toLowerCase().includes(lower) ||
        (u.email || '').toLowerCase().includes(lower) ||
        u.uid.toLowerCase().includes(lower) ||
        (u.licenseCode || '').toLowerCase().includes(lower)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'created_desc') {
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      }
      if (sortBy === 'name_asc') {
        return (a.accountName || '').localeCompare(b.accountName || '', 'th');
      }
      if (sortBy === 'tier_desc') {
        const rank = (u: EnterpriseUserProfile) => {
          if (u.isSuperAdmin || u.packageTier === 'super_admin') return 5;
          const core = normalizeCorePackageTier(u.packageTier);
          if (core === 'enterprise') return 4;
          if (core === 'ultra') return 3;
          if (core === 'pro') return 2;
          return 1;
        };
        const diff = rank(b) - rank(a);
        if (diff !== 0) return diff;
      }
      return (b.lastSeenAt || b.createdAt).localeCompare(
        a.lastSeenAt || a.createdAt
      );
    });

  const totalCount = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  };
}
