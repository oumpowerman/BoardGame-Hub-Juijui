import { getSupabaseAdmin } from '../supabaseClient.ts';
import {
  type ActorContext,
  type AuditActionType,
  COMMERCIAL_CONFIG_ID,
  type CommercialPackageTier,
  type EnterpriseLicensePackage,
  type EnterpriseUserProfile,
  type PaginatedResult,
  normalizeLicenseCode,
} from '../types.ts';
import {
  claimActiveSeatAtomic,
  releaseActiveSeatAtomic,
} from './commercialSeatQuotaStore.ts';
import {
  appendAuditLog,
  getCommercialFallbackState,
  invalidateCommercialConfigCache,
  mapSeatClaimsToConfigFields,
  persistCommercialFallbackState,
  sanitizeCommercialIlikeTerm,
  type SeatClaimRecord,
} from './commercialShared.ts';
import { getUserByUid, upsertUserProfile } from './commercialUserStore.ts';

export async function getLicenseByCode(
  rawCode: string
): Promise<EnterpriseLicensePackage | null> {
  const code = normalizeLicenseCode(rawCode);
  if (!code) return null;

  const sb = getSupabaseAdmin();
  if (sb) {
    const [{ data: lic }, { data: claims }] = await Promise.all([
      sb.from('license_packages').select('*').eq('code', code).maybeSingle(),
      sb
        .from('active_seat_claims')
        .select('user_uid, account_name, is_leader, claimed_at')
        .eq('scope_type', 'license')
        .eq('scope_id', code)
        .order('claimed_at', { ascending: true }),
    ]);
    if (!lic) return null;
    const mappedClaims: SeatClaimRecord[] = (claims || []).map((c) => ({
      scopeType: 'license',
      scopeId: code,
      userUid: String(c.user_uid),
      accountName: String(c.account_name || 'ผู้เล่น'),
      isLeader: Boolean(c.is_leader),
      claimedAt: String(c.claimed_at || new Date().toISOString()),
    }));
    const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
      mappedClaims,
      String(lic.leader_uid || '')
    );
    return {
      code: String(lic.code),
      label: String(lic.label || code),
      tier: (lic.tier as CommercialPackageTier) || 'party_8',
      maxSeats: Number(lic.max_seats) || 8,
      isActive: Boolean(lic.is_active),
      activeMemberUids: uids,
      activeMemberNames: names,
      leaderUid: effectiveLeader,
      expiresAt: lic.expires_at ? String(lic.expires_at) : null,
      notes: String(lic.notes || ''),
      createdBy: String(lic.created_by || 'system'),
      createdAt: String(lic.created_at || new Date().toISOString()),
      updatedAt: String(lic.updated_at || new Date().toISOString()),
    };
  }

  const fallbackState = getCommercialFallbackState();
  const existing = fallbackState.licenses[code];
  if (!existing) return null;
  const claims = fallbackState.seatClaims.filter(
    (c) => c.scopeType === 'license' && c.scopeId === code
  );
  const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
    claims,
    existing.leaderUid
  );
  return {
    ...existing,
    activeMemberUids: uids,
    activeMemberNames: names,
    leaderUid: effectiveLeader,
  };
}

export async function listLicensesPaginated(params: {
  search?: string;
  statusFilter?: 'all' | 'active' | 'expiring_soon' | 'inactive' | 'expired';
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<EnterpriseLicensePackage>> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 20));
  const search = sanitizeCommercialIlikeTerm(params.search || '');
  const statusFilter = params.statusFilter || 'all';
  const nowIso = new Date().toISOString();
  const sevenDaysAheadIso = new Date(Date.now() + 7 * 86_400_000).toISOString();

  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from('license_packages').select('*', { count: 'exact' });
    if (search) {
      q = q.or(
        `code.ilike.%${search}%,label.ilike.%${search}%,notes.ilike.%${search}%`
      );
    }
    if (statusFilter === 'active') {
      q = q
        .eq('is_active', true)
        .or(`expires_at.is.null,expires_at.gte.${nowIso}`);
    } else if (statusFilter === 'expiring_soon') {
      q = q
        .eq('is_active', true)
        .gte('expires_at', nowIso)
        .lte('expires_at', sevenDaysAheadIso);
    } else if (statusFilter === 'inactive') {
      q = q.eq('is_active', false);
    } else if (statusFilter === 'expired') {
      q = q.lt('expires_at', nowIso);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const ordered =
      statusFilter === 'expiring_soon'
        ? q.order('expires_at', { ascending: true })
        : q.order('created_at', { ascending: false });
    const { data, count, error } = await ordered.range(from, to);

    if (error) throw new Error(error.message);

    const codes = (data || []).map((r) => String(r.code));
    const claimMap = new Map<string, SeatClaimRecord[]>();
    if (codes.length > 0) {
      const { data: claimRows } = await sb
        .from('active_seat_claims')
        .select('scope_id, user_uid, account_name, is_leader, claimed_at')
        .eq('scope_type', 'license')
        .in('scope_id', codes)
        .order('claimed_at', { ascending: true });

      for (const c of claimRows || []) {
        const sid = String(c.scope_id);
        const list = claimMap.get(sid) || [];
        list.push({
          scopeType: 'license',
          scopeId: sid,
          userUid: String(c.user_uid),
          accountName: String(c.account_name || 'ผู้เล่น'),
          isLeader: Boolean(c.is_leader),
          claimedAt: String(c.claimed_at || nowIso),
        });
        claimMap.set(sid, list);
      }
    }

    const items: EnterpriseLicensePackage[] = (data || []).map((lic) => {
      const code = String(lic.code);
      const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
        claimMap.get(code) || [],
        String(lic.leader_uid || '')
      );
      return {
        code,
        label: String(lic.label || code),
        tier: (lic.tier as CommercialPackageTier) || 'party_8',
        maxSeats: Number(lic.max_seats) || 8,
        isActive: Boolean(lic.is_active),
        activeMemberUids: uids,
        activeMemberNames: names,
        leaderUid: effectiveLeader,
        expiresAt: lic.expires_at ? String(lic.expires_at) : null,
        notes: String(lic.notes || ''),
        createdBy: String(lic.created_by || 'system'),
        createdAt: String(lic.created_at || nowIso),
        updatedAt: String(lic.updated_at || nowIso),
      };
    });

    const totalCount = Number(count || 0);
    return {
      items,
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  const lower = search.toLowerCase();
  const fallbackState = getCommercialFallbackState();
  const all = await Promise.all(
    Object.keys(fallbackState.licenses).map((code) => getLicenseByCode(code))
  );
  const filtered = all
    .filter((item): item is EnterpriseLicensePackage => Boolean(item))
    .filter((lic) => {
      const isExpired = Boolean(lic.expiresAt && lic.expiresAt < nowIso);
      const isExpiringSoon = Boolean(
        lic.isActive &&
          lic.expiresAt &&
          lic.expiresAt >= nowIso &&
          lic.expiresAt <= sevenDaysAheadIso
      );
      if (statusFilter === 'active' && (!lic.isActive || isExpired))
        return false;
      if (statusFilter === 'expiring_soon' && !isExpiringSoon) return false;
      if (statusFilter === 'inactive' && lic.isActive) return false;
      if (statusFilter === 'expired' && !isExpired) return false;
      if (!lower) return true;
      return (
        lic.code.toLowerCase().includes(lower) ||
        lic.label.toLowerCase().includes(lower) ||
        (lic.notes || '').toLowerCase().includes(lower)
      );
    })
    .sort((a, b) =>
      statusFilter === 'expiring_soon'
        ? (a.expiresAt || '').localeCompare(b.expiresAt || '')
        : b.createdAt.localeCompare(a.createdAt)
    );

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

export async function redeemLicenseKeyAtomic(params: {
  userUid: string;
  accountName: string;
  rawCode: string;
}): Promise<{
  ok: boolean;
  message: string;
  license?: EnterpriseLicensePackage;
}> {
  const code = normalizeLicenseCode(params.rawCode);
  if (!code) return { ok: false, message: 'กรุณากรอกรหัส License Key' };

  const lic = await getLicenseByCode(code);
  if (!lic) return { ok: false, message: `ไม่พบรหัสแพ็กเกจ "${code}" ในระบบ` };
  if (!lic.isActive) {
    return { ok: false, message: `รหัส "${code}" ถูกปิดใช้งานแล้ว` };
  }
  if (lic.expiresAt && lic.expiresAt < new Date().toISOString()) {
    return { ok: false, message: `รหัสแพ็กเกจ "${code}" หมดอายุแล้ว` };
  }

  const claim = await claimActiveSeatAtomic({
    scopeType: 'license',
    scopeId: code,
    userUid: params.userUid,
    accountName: params.accountName,
  });

  if (!claim.allowed) {
    return {
      ok: false,
      message: `แพ็กเกจ "${lic.label}" เต็มแล้ว (${claim.usedSeats}/${claim.maxSeats} ที่นั่ง)`,
    };
  }

  await upsertUserProfile({
    uid: params.userUid,
    accountName: params.accountName,
    licenseCode: code,
    packageTier: lic.tier,
  });

  await appendAuditLog({
    actor: { uid: params.userUid, email: '' },
    actionType: 'LICENSE_REDEEMED',
    targetType: 'license',
    targetId: code,
    summaryTh: `${params.accountName} แลกรหัสคูปอง ${code} (${lic.label}) สำเร็จ`,
  });

  const refreshed = await getLicenseByCode(code);
  return {
    ok: true,
    message: `เปิดใช้งานแพ็กเกจ "${lic.label}" (${lic.maxSeats} ที่นั่ง) สำเร็จ!`,
    license: refreshed || lic,
  };
}

export async function upsertLicensePackageByAdmin(
  payload: {
    code: string;
    label: string;
    tier: CommercialPackageTier;
    maxSeats: number;
    isActive: boolean;
    expiresAt: string | null;
    notes?: string;
  },
  actor: ActorContext
): Promise<EnterpriseLicensePackage> {
  const code = normalizeLicenseCode(payload.code);
  if (!code || code.length < 3) {
    throw new Error(
      'รหัส License Key ต้องมีอย่างน้อย 3 ตัวอักษร (A-Z, 0-9, -)'
    );
  }
  const maxSeats = Math.max(
    1,
    Math.min(100000, Math.round(Number(payload.maxSeats) || 4))
  );
  const nowIso = new Date().toISOString();

  const sb = getSupabaseAdmin();
  if (sb) {
    const existing = await getLicenseByCode(code);
    const { error } = await sb.from('license_packages').upsert({
      code,
      label: payload.label.trim() || `แพ็กเกจ ${maxSeats} ที่นั่ง`,
      tier: payload.tier || 'party_8',
      max_seats: maxSeats,
      is_active: Boolean(payload.isActive),
      leader_uid: existing?.leaderUid || '',
      expires_at: payload.expiresAt || null,
      notes: payload.notes?.trim() || '',
      created_by: existing?.createdBy || actor.email || actor.uid,
      created_at: existing?.createdAt || nowIso,
      updated_at: nowIso,
    });
    if (error) throw new Error(error.message);
  } else {
    const fallbackState = getCommercialFallbackState();
    const existing = fallbackState.licenses[code];
    fallbackState.licenses[code] = {
      code,
      label: payload.label.trim() || `แพ็กเกจ ${maxSeats} ที่นั่ง`,
      tier: payload.tier || 'party_8',
      maxSeats,
      isActive: Boolean(payload.isActive),
      activeMemberUids: existing?.activeMemberUids || [],
      activeMemberNames: existing?.activeMemberNames || {},
      leaderUid: existing?.leaderUid || '',
      expiresAt: payload.expiresAt || null,
      notes: payload.notes?.trim() || '',
      createdBy: existing?.createdBy || actor.email || actor.uid,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    persistCommercialFallbackState();
  }

  await appendAuditLog({
    actor,
    actionType: 'LICENSE_UPSERTED',
    targetType: 'license',
    targetId: code,
    summaryTh: `สร้าง/อัปเดตคูปอง ${code} (${maxSeats} ที่นั่ง, สถานะ: ${
      payload.isActive ? 'เปิดใช้งาน' : 'ปิดใช้งาน'
    })`,
    metadata: { maxSeats, tier: payload.tier, expiresAt: payload.expiresAt },
  });

  return (await getLicenseByCode(code))!;
}

export async function deleteLicensePackageByAdmin(
  rawCode: string,
  actor: ActorContext
): Promise<void> {
  const code = normalizeLicenseCode(rawCode);
  if (!code) return;
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb
      .from('active_seat_claims')
      .delete()
      .eq('scope_type', 'license')
      .eq('scope_id', code);
    await sb.from('license_packages').delete().eq('code', code);
  } else {
    const fallbackState = getCommercialFallbackState();
    delete fallbackState.licenses[code];
    fallbackState.seatClaims = fallbackState.seatClaims.filter(
      (c) => !(c.scopeType === 'license' && c.scopeId === code)
    );
    persistCommercialFallbackState();
  }

  await appendAuditLog({
    actor,
    actionType: 'LICENSE_DELETED',
    targetType: 'license',
    targetId: code,
    summaryTh: `ลบรหัสแพ็กเกจ ${code} ออกจากระบบ`,
  });
}

export async function adminUpdateUserCommercialStatus(
  targetUid: string,
  updates: {
    packageTier?: CommercialPackageTier;
    licenseCode?: string | null;
    isSuperAdmin?: boolean;
    isBanned?: boolean;
    banReason?: string;
  },
  actor: ActorContext
): Promise<EnterpriseUserProfile> {
  const existingUser = await getUserByUid(targetUid);
  const resolvedUpdates = { ...updates };

  // When admin explicitly changes packageTier without specifying a new licenseCode,
  // or explicitly clears licenseCode, release the user from any stale coupon seat claim
  // so old coupon state never overrides their new package tier.
  const shouldClearOldLicense =
    resolvedUpdates.licenseCode === null ||
    resolvedUpdates.licenseCode === '' ||
    (resolvedUpdates.packageTier !== undefined &&
      resolvedUpdates.licenseCode === undefined &&
      Boolean(existingUser?.licenseCode));

  if (shouldClearOldLicense) {
    if (existingUser?.licenseCode) {
      await releaseActiveSeatAtomic({
        scopeType: 'license',
        scopeId: existingUser.licenseCode,
        targetUid,
        actor,
      }).catch(() => {});
    }
    resolvedUpdates.licenseCode = null;
  } else if (
    typeof resolvedUpdates.licenseCode === 'string' &&
    resolvedUpdates.licenseCode.trim().length > 0
  ) {
    const cleanCode = normalizeLicenseCode(resolvedUpdates.licenseCode);
    resolvedUpdates.licenseCode = cleanCode;
    if (existingUser?.licenseCode && existingUser.licenseCode !== cleanCode) {
      await releaseActiveSeatAtomic({
        scopeType: 'license',
        scopeId: existingUser.licenseCode,
        targetUid,
        actor,
      }).catch(() => {});
    }
    const lic = await getLicenseByCode(cleanCode);
    if (lic) {
      if (!resolvedUpdates.packageTier) {
        resolvedUpdates.packageTier = lic.tier;
      }
      await claimActiveSeatAtomic({
        scopeType: 'license',
        scopeId: cleanCode,
        userUid: targetUid,
        accountName: existingUser?.accountName || 'ผู้เล่น',
      }).catch(() => {});
    }
  }

  const updated = await upsertUserProfile({
    uid: targetUid,
    ...resolvedUpdates,
  });

  if (resolvedUpdates.isBanned) {
    await releaseActiveSeatAtomic({
      scopeType: 'global',
      scopeId: COMMERCIAL_CONFIG_ID,
      targetUid,
      actor,
    }).catch(() => {});
    if (existingUser?.licenseCode) {
      await releaseActiveSeatAtomic({
        scopeType: 'license',
        scopeId: existingUser.licenseCode,
        targetUid,
        actor,
      }).catch(() => {});
    }
  }

  const actionType: AuditActionType =
    resolvedUpdates.isBanned === true
      ? 'USER_BANNED'
      : resolvedUpdates.isBanned === false
      ? 'USER_UNBANNED'
      : 'USER_UPDATED';

  await appendAuditLog({
    actor,
    actionType,
    targetType: 'user',
    targetId: targetUid,
    summaryTh:
      actionType === 'USER_BANNED'
        ? `ระงับสิทธิ์ (Ban) ผู้ใช้ ${updated.accountName} (${targetUid})`
        : actionType === 'USER_UNBANNED'
        ? `ปลดแบนผู้ใช้ ${updated.accountName} (${targetUid})`
        : `อัปเดตสิทธิ์ผู้ใช้ ${updated.accountName} (แพ็กเกจ: ${updated.packageTier}${
            updated.licenseCode ? `, คูปอง: ${updated.licenseCode}` : ''
          })`,
    metadata: resolvedUpdates as Record<string, unknown>,
  });

  invalidateCommercialConfigCache();
  return updated;
}
