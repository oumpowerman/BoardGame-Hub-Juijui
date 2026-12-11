import crypto from 'crypto';
import { getSupabaseAdmin } from '../supabaseClient.ts';
import {
  type ActorContext,
  type AuditLogEntry,
  type CommercialPackageTier,
  type CorePackageTierId,
  type EnterpriseLicensePackage,
  type EnterpriseUserProfile,
  PRIMARY_SUPER_ADMIN_EMAIL,
  normalizeCorePackageTier,
  normalizeEmail,
  normalizeLicenseCode,
} from '../types.ts';
import {
  getSlipStore,
  isMissingV3SchemaError,
  type VerifiedSlipRecord,
} from '../payments/slipTypesAndStore.ts';
import {
  appendAuditLog,
  getCommercialFallbackState,
  invalidateCommercialConfigCache,
  persistCommercialFallbackState,
} from './commercialShared.ts';
import { getUserByUid } from './commercialUserStore.ts';
import {
  adminUpdateUserCommercialStatus,
  getLicenseByCode,
} from './commercialLicenseStore.ts';

export interface AdminOverviewSnapshot {
  generatedAt: string;
  users: {
    total: number;
    plus: number;
    pro: number;
    ultra: number;
    enterprise: number;
    admins: number;
    banned: number;
    paidCount: number;
    newLast7Days: number;
  };
  revenue: {
    todayAmount: number;
    todayCount: number;
    last30DaysAmount: number;
    last30DaysCount: number;
    allTimeAmount: number;
    allTimeCount: number;
  };
  licenses: {
    total: number;
    active: number;
    expiringSoon: number;
    expired: number;
    inactive: number;
  };
  totalAuditLogs: number;
  expiringSoonLicenses: Array<{
    code: string;
    label: string;
    tier: string;
    maxSeats: number;
    usedSeats: number;
    expiresAt: string;
    notes: string;
  }>;
  recentSlips: VerifiedSlipRecord[];
}

export interface AdminUserDetailSnapshot {
  user: EnterpriseUserProfile;
  boundLicense: EnterpriseLicensePackage | null;
  recentSlips: VerifiedSlipRecord[];
  recentAuditLogs: AuditLogEntry[];
}

const OVERVIEW_CACHE_TTL_MS = 10_000;
let overviewCache: { data: AdminOverviewSnapshot; expiresAt: number } | null =
  null;

export function invalidateAdminOverviewCache(): void {
  overviewCache = null;
}

const BATCH_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomBatchSuffix(length = 5): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += BATCH_CHARSET[bytes[i] % BATCH_CHARSET.length];
  }
  return out;
}

export function sanitizeBatchPrefix(raw: string): string {
  const clean = (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 16);
  return clean || 'BATCH';
}

export async function getAdminOverviewSnapshot(
  forceRefresh = false
): Promise<AdminOverviewSnapshot> {
  const nowMs = Date.now();
  if (!forceRefresh && overviewCache && overviewCache.expiresAt > nowMs) {
    return overviewCache.data;
  }

  const nowIso = new Date(nowMs).toISOString();
  const sevenDaysAgoIso = new Date(nowMs - 7 * 86_400_000).toISOString();
  const sevenDaysAheadIso = new Date(nowMs + 7 * 86_400_000).toISOString();
  const thirtyDaysAgoIso = new Date(nowMs - 30 * 86_400_000).toISOString();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTodayIso = startOfToday.toISOString();

  const sb = getSupabaseAdmin();
  if (sb) {
    const [
      totalUsersRes,
      plusUsersRes,
      proUsersRes,
      ultraUsersRes,
      entUsersRes,
      adminUsersRes,
      bannedUsersRes,
      new7dUsersRes,
      totalLicRes,
      activeLicRes,
      inactiveLicRes,
      expiredLicRes,
      expiringSoonRes,
      auditCountRes,
      slipsRes,
    ] = await Promise.all([
      sb.from('users').select('uid', { count: 'exact', head: true }),
      sb
        .from('users')
        .select('uid', { count: 'exact', head: true })
        .eq('is_super_admin', false)
        .in('package_tier', ['plus', 'free_4', 'starter_4']),
      sb
        .from('users')
        .select('uid', { count: 'exact', head: true })
        .eq('is_super_admin', false)
        .in('package_tier', ['pro', 'party_8']),
      sb
        .from('users')
        .select('uid', { count: 'exact', head: true })
        .eq('is_super_admin', false)
        .in('package_tier', ['ultra', 'vip_12']),
      sb
        .from('users')
        .select('uid', { count: 'exact', head: true })
        .eq('is_super_admin', false)
        .eq('package_tier', 'enterprise'),
      sb
        .from('users')
        .select('uid', { count: 'exact', head: true })
        .or('is_super_admin.eq.true,package_tier.eq.super_admin'),
      sb
        .from('users')
        .select('uid', { count: 'exact', head: true })
        .eq('is_banned', true),
      sb
        .from('users')
        .select('uid', { count: 'exact', head: true })
        .gte('created_at', sevenDaysAgoIso),
      sb.from('license_packages').select('code', { count: 'exact', head: true }),
      sb
        .from('license_packages')
        .select('code', { count: 'exact', head: true })
        .eq('is_active', true)
        .or(`expires_at.is.null,expires_at.gte.${nowIso}`),
      sb
        .from('license_packages')
        .select('code', { count: 'exact', head: true })
        .eq('is_active', false),
      sb
        .from('license_packages')
        .select('code', { count: 'exact', head: true })
        .lt('expires_at', nowIso),
      sb
        .from('license_packages')
        .select('code, label, tier, max_seats, expires_at, notes', {
          count: 'exact',
        })
        .eq('is_active', true)
        .gte('expires_at', nowIso)
        .lte('expires_at', sevenDaysAheadIso)
        .order('expires_at', { ascending: true })
        .limit(8),
      sb
        .from('admin_audit_logs')
        .select('id', { count: 'exact', head: true }),
      sb
        .from('verified_slips')
        .select(
          'id, trans_ref, tier_id, tier_name, expected_amount, verified_amount, sending_bank, receiving_bank, sender_name, receiver_name, trans_date, trans_time, issued_license_code, status, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(500),
    ]);

    const expRows = expiringSoonRes.data || [];
    const expCodes = expRows.map((r) => String(r.code));
    const usedSeatCountMap = new Map<string, number>();
    if (expCodes.length > 0) {
      const { data: claimRows } = await sb
        .from('active_seat_claims')
        .select('scope_id')
        .eq('scope_type', 'license')
        .in('scope_id', expCodes);
      for (const row of claimRows || []) {
        const sid = String(row.scope_id);
        usedSeatCountMap.set(sid, (usedSeatCountMap.get(sid) || 0) + 1);
      }
    }

    const slipRows =
      !slipsRes.error || isMissingV3SchemaError(slipsRes.error)
        ? slipsRes.data || []
        : [];
    let todayAmount = 0;
    let todayCount = 0;
    let last30DaysAmount = 0;
    let last30DaysCount = 0;
    let allTimeAmount = 0;

    const recentSlips: VerifiedSlipRecord[] = [];
    for (const r of slipRows) {
      const amt = Number(r.verified_amount || 0);
      const created = String(r.created_at || '');
      allTimeAmount += amt;
      if (created >= thirtyDaysAgoIso) {
        last30DaysAmount += amt;
        last30DaysCount += 1;
      }
      if (created >= startOfTodayIso) {
        todayAmount += amt;
        todayCount += 1;
      }
      if (recentSlips.length < 5) {
        recentSlips.push({
          id: String(r.id),
          transRef: String(r.trans_ref || ''),
          tierId: (String(r.tier_id) as 'pro' | 'ultra' | 'enterprise') || 'pro',
          tierName: String(r.tier_name || ''),
          expectedAmount: Number(r.expected_amount || 0),
          verifiedAmount: amt,
          sendingBank: String(r.sending_bank || ''),
          receivingBank: String(r.receiving_bank || ''),
          senderName: String(r.sender_name || ''),
          receiverName: String(r.receiver_name || ''),
          transDate: String(r.trans_date || ''),
          transTime: String(r.trans_time || ''),
          issuedLicenseCode: String(r.issued_license_code || ''),
          status: 'verified',
          createdAt: created,
        });
      }
    }

    const pro = Number(proUsersRes.count || 0);
    const ultra = Number(ultraUsersRes.count || 0);
    const enterprise = Number(entUsersRes.count || 0);

    const snapshot: AdminOverviewSnapshot = {
      generatedAt: nowIso,
      users: {
        total: Number(totalUsersRes.count || 0),
        plus: Number(plusUsersRes.count || 0),
        pro,
        ultra,
        enterprise,
        admins: Number(adminUsersRes.count || 0),
        banned: Number(bannedUsersRes.count || 0),
        paidCount: pro + ultra + enterprise,
        newLast7Days: Number(new7dUsersRes.count || 0),
      },
      revenue: {
        todayAmount,
        todayCount,
        last30DaysAmount,
        last30DaysCount,
        allTimeAmount,
        allTimeCount: slipRows.length,
      },
      licenses: {
        total: Number(totalLicRes.count || 0),
        active: Number(activeLicRes.count || 0),
        expiringSoon: Number(expiringSoonRes.count || expRows.length),
        expired: Number(expiredLicRes.count || 0),
        inactive: Number(inactiveLicRes.count || 0),
      },
      totalAuditLogs: Number(auditCountRes.count || 0),
      expiringSoonLicenses: expRows.map((r) => ({
        code: String(r.code),
        label: String(r.label || r.code),
        tier: String(r.tier || 'pro'),
        maxSeats: Number(r.max_seats || 4),
        usedSeats: usedSeatCountMap.get(String(r.code)) || 0,
        expiresAt: String(r.expires_at || ''),
        notes: String(r.notes || ''),
      })),
      recentSlips,
    };

    overviewCache = { data: snapshot, expiresAt: nowMs + OVERVIEW_CACHE_TTL_MS };
    return snapshot;
  }

  // Local fallback computation
  const state = getCommercialFallbackState();
  const usersList = Object.values(state.users);
  let plus = 0;
  let pro = 0;
  let ultra = 0;
  let enterprise = 0;
  let admins = 0;
  let banned = 0;
  let newLast7Days = 0;

  for (const u of usersList) {
    if (u.isBanned) banned += 1;
    if (u.createdAt && u.createdAt >= sevenDaysAgoIso) newLast7Days += 1;
    if (u.isSuperAdmin || u.packageTier === 'super_admin') {
      admins += 1;
      continue;
    }
    const core = normalizeCorePackageTier(u.packageTier);
    if (core === 'enterprise') enterprise += 1;
    else if (core === 'ultra') ultra += 1;
    else if (core === 'pro') pro += 1;
    else plus += 1;
  }

  const licList = Object.values(state.licenses);
  let active = 0;
  let inactive = 0;
  let expired = 0;
  const expiringSoonItems: AdminOverviewSnapshot['expiringSoonLicenses'] = [];
  for (const lic of licList) {
    const isExp = Boolean(lic.expiresAt && lic.expiresAt < nowIso);
    if (isExp) expired += 1;
    if (!lic.isActive) inactive += 1;
    if (lic.isActive && !isExp) {
      active += 1;
      if (lic.expiresAt && lic.expiresAt <= sevenDaysAheadIso) {
        const usedSeats = state.seatClaims.filter(
          (c) => c.scopeType === 'license' && c.scopeId === lic.code
        ).length;
        expiringSoonItems.push({
          code: lic.code,
          label: lic.label,
          tier: lic.tier,
          maxSeats: lic.maxSeats,
          usedSeats,
          expiresAt: lic.expiresAt,
          notes: lic.notes || '',
        });
      }
    }
  }
  expiringSoonItems.sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));

  const slips = getSlipStore().slips || [];
  let todayAmount = 0;
  let todayCount = 0;
  let last30DaysAmount = 0;
  let last30DaysCount = 0;
  let allTimeAmount = 0;
  for (const s of slips) {
    allTimeAmount += s.verifiedAmount;
    if (s.createdAt >= thirtyDaysAgoIso) {
      last30DaysAmount += s.verifiedAmount;
      last30DaysCount += 1;
    }
    if (s.createdAt >= startOfTodayIso) {
      todayAmount += s.verifiedAmount;
      todayCount += 1;
    }
  }

  const fallbackSnapshot: AdminOverviewSnapshot = {
    generatedAt: nowIso,
    users: {
      total: usersList.length,
      plus,
      pro,
      ultra,
      enterprise,
      admins,
      banned,
      paidCount: pro + ultra + enterprise,
      newLast7Days,
    },
    revenue: {
      todayAmount,
      todayCount,
      last30DaysAmount,
      last30DaysCount,
      allTimeAmount,
      allTimeCount: slips.length,
    },
    licenses: {
      total: licList.length,
      active,
      expiringSoon: expiringSoonItems.length,
      expired,
      inactive,
    },
    totalAuditLogs: state.auditLogs.length,
    expiringSoonLicenses: expiringSoonItems.slice(0, 8),
    recentSlips: slips.slice(0, 5),
  };

  overviewCache = {
    data: fallbackSnapshot,
    expiresAt: nowMs + OVERVIEW_CACHE_TTL_MS,
  };
  return fallbackSnapshot;
}

export async function getAdminUserDetailSnapshot(
  uid: string
): Promise<AdminUserDetailSnapshot | null> {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return null;

  const user = await getUserByUid(cleanUid);
  if (!user) return null;

  const boundLicense = user.licenseCode
    ? await getLicenseByCode(user.licenseCode)
    : null;

  const sb = getSupabaseAdmin();
  if (sb) {
    const [auditRes, slipRes] = await Promise.all([
      sb
        .from('admin_audit_logs')
        .select('*')
        .eq('target_id', cleanUid)
        .order('created_at', { ascending: false })
        .limit(15),
      user.licenseCode
        ? sb
            .from('verified_slips')
            .select('*')
            .eq('issued_license_code', user.licenseCode)
            .order('created_at', { ascending: false })
            .limit(10)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const recentAuditLogs: AuditLogEntry[] = (auditRes.data || []).map((r) => ({
      id: String(r.id),
      actorUid: String(r.actor_uid || 'system'),
      actorEmail: String(r.actor_email || 'system'),
      actionType: r.action_type || 'USER_UPDATED',
      targetType: String(r.target_type || 'user'),
      targetId: String(r.target_id || cleanUid),
      summaryTh: String(r.summary_th || ''),
      metadata: (r.metadata as Record<string, unknown>) || {},
      createdAt: String(r.created_at || ''),
    }));

    const slipRows =
      !slipRes.error || isMissingV3SchemaError(slipRes.error)
        ? slipRes.data || []
        : [];
    const recentSlips: VerifiedSlipRecord[] = slipRows.map((r) => ({
      id: String(r.id),
      transRef: String(r.trans_ref || ''),
      tierId: (String(r.tier_id) as 'pro' | 'ultra' | 'enterprise') || 'pro',
      tierName: String(r.tier_name || ''),
      expectedAmount: Number(r.expected_amount || 0),
      verifiedAmount: Number(r.verified_amount || 0),
      sendingBank: String(r.sending_bank || ''),
      receivingBank: String(r.receiving_bank || ''),
      senderName: String(r.sender_name || ''),
      receiverName: String(r.receiver_name || ''),
      transDate: String(r.trans_date || ''),
      transTime: String(r.trans_time || ''),
      issuedLicenseCode: String(r.issued_license_code || ''),
      status: 'verified',
      createdAt: String(r.created_at || ''),
    }));

    return { user, boundLicense, recentSlips, recentAuditLogs };
  }

  const state = getCommercialFallbackState();
  const recentAuditLogs = state.auditLogs
    .filter((entry) => entry.targetId === cleanUid)
    .slice(0, 15);
  const recentSlips = user.licenseCode
    ? (getSlipStore().slips || [])
        .filter((s) => s.issuedLicenseCode === user.licenseCode)
        .slice(0, 10)
    : [];

  return { user, boundLicense, recentSlips, recentAuditLogs };
}

export async function bulkUpdateUsersPackageTier(
  payload: {
    uids: string[];
    packageTier: CorePackageTierId;
  },
  actor: ActorContext
): Promise<{
  updatedCount: number;
  skippedCount: number;
  failedUids: string[];
}> {
  const uniqueUids = Array.from(
    new Set(
      (Array.isArray(payload.uids) ? payload.uids : [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 50);

  if (uniqueUids.length === 0) {
    throw new Error('กรุณาเลือกบัญชีผู้ใช้อย่างน้อย 1 รายการ');
  }

  const validTiers: CorePackageTierId[] = ['plus', 'pro', 'ultra', 'enterprise'];
  const targetTier = validTiers.includes(payload.packageTier)
    ? payload.packageTier
    : null;
  if (!targetTier) {
    throw new Error('ระดับแพ็กเกจที่เลือกไม่ถูกต้อง');
  }

  let updatedCount = 0;
  let skippedCount = 0;
  const failedUids: string[] = [];

  for (const uid of uniqueUids) {
    try {
      const existing = await getUserByUid(uid);
      if (!existing) {
        skippedCount += 1;
        continue;
      }
      const isAdminAccount =
        Boolean(existing.isSuperAdmin) ||
        existing.packageTier === 'super_admin' ||
        normalizeEmail(existing.email) === PRIMARY_SUPER_ADMIN_EMAIL;
      if (isAdminAccount) {
        skippedCount += 1;
        continue;
      }

      await adminUpdateUserCommercialStatus(
        uid,
        { packageTier: targetTier, licenseCode: null },
        actor
      );
      updatedCount += 1;
    } catch {
      failedUids.push(uid);
    }
  }

  invalidateAdminOverviewCache();
  invalidateCommercialConfigCache();

  return { updatedCount, skippedCount, failedUids };
}

export async function generateBatchLicensePackages(
  payload: {
    prefix: string;
    count: number;
    label: string;
    tier: CommercialPackageTier;
    maxSeats: number;
    expiresAt: string | null;
    notes?: string;
  },
  actor: ActorContext
): Promise<EnterpriseLicensePackage[]> {
  const prefix = sanitizeBatchPrefix(payload.prefix);
  const count = Math.max(2, Math.min(50, Math.round(Number(payload.count) || 5)));
  const maxSeats = Math.max(
    1,
    Math.min(100000, Math.round(Number(payload.maxSeats) || 6))
  );
  const cleanTier = normalizeCorePackageTier(payload.tier);
  const label =
    (payload.label || '').trim().slice(0, 80) ||
    `แพ็กเกจ ${cleanTier.toUpperCase()} (${maxSeats} ที่นั่ง)`;
  const notes = (payload.notes || '').trim().slice(0, 200);
  const expiresAt = payload.expiresAt ? String(payload.expiresAt) : null;
  const nowIso = new Date().toISOString();

  const generatedCodes = new Set<string>();
  let guard = 0;
  while (generatedCodes.size < count && guard < count * 10) {
    guard += 1;
    const candidate = normalizeLicenseCode(`${prefix}-${randomBatchSuffix(5)}`);
    if (candidate.length >= 3) {
      generatedCodes.add(candidate);
    }
  }

  const codes = Array.from(generatedCodes);
  const createdPackages: EnterpriseLicensePackage[] = codes.map((code) => ({
    code,
    label,
    tier: cleanTier,
    maxSeats,
    isActive: true,
    activeMemberUids: [],
    activeMemberNames: {},
    leaderUid: '',
    expiresAt,
    notes,
    createdBy: actor.email || actor.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  const sb = getSupabaseAdmin();
  if (sb) {
    const rows = createdPackages.map((p) => ({
      code: p.code,
      label: p.label,
      tier: p.tier,
      max_seats: p.maxSeats,
      is_active: true,
      leader_uid: '',
      expires_at: p.expiresAt,
      notes: p.notes || '',
      created_by: p.createdBy,
      created_at: nowIso,
      updated_at: nowIso,
    }));
    const { error } = await sb.from('license_packages').upsert(rows);
    if (error) throw new Error(error.message);
  } else {
    const fallbackState = getCommercialFallbackState();
    for (const pkg of createdPackages) {
      fallbackState.licenses[pkg.code] = pkg;
    }
    persistCommercialFallbackState();
  }

  await appendAuditLog({
    actor,
    actionType: 'LICENSE_UPSERTED',
    targetType: 'license_batch',
    targetId: prefix,
    summaryTh: `สร้างคูปองเป็นชุด ${createdPackages.length} รหัส (นำหน้า ${prefix}-*, ${label})`,
    metadata: {
      prefix,
      count: createdPackages.length,
      tier: cleanTier,
      maxSeats,
      expiresAt,
    },
  });

  invalidateAdminOverviewCache();
  return createdPackages;
}
