import { getSupabaseAdmin } from '../supabaseClient.ts';
import {
  type ActiveSeatHolderItem,
  type ActorContext,
  COMMERCIAL_CONFIG_ID,
  type PaginatedResult,
  normalizeLicenseCode,
} from '../types.ts';
import { getCommercialConfig } from './commercialConfigStore.ts';
import {
  appendAuditLog,
  getCommercialFallbackState,
  mapSeatClaimsToConfigFields,
  persistCommercialFallbackState,
  sanitizeCommercialIlikeTerm,
  withScopeLock,
  type SeatClaimRecord,
} from './commercialShared.ts';

export async function listActiveSeatsPaginated(params: {
  scopeType?: 'global' | 'license';
  scopeId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<ActiveSeatHolderItem>> {
  const scopeType = params.scopeType || 'global';
  const scopeId =
    scopeType === 'license'
      ? normalizeLicenseCode(params.scopeId)
      : COMMERCIAL_CONFIG_ID;
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 20));
  const search = sanitizeCommercialIlikeTerm(params.search || '');
  const cfg = await getCommercialConfig();
  const effectiveLeader = scopeType === 'global' ? cfg.leaderUid : '';

  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb
      .from('active_seat_claims')
      .select('user_uid, account_name, is_leader, claimed_at', {
        count: 'exact',
      })
      .eq('scope_type', scopeType)
      .eq('scope_id', scopeId);

    if (search) {
      q = q.or(`account_name.ilike.%${search}%,user_uid.ilike.%${search}%`);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q
      .order('claimed_at', { ascending: true })
      .range(from, to);

    if (error) throw new Error(error.message);
    const totalCount = Number(count || 0);
    const items: ActiveSeatHolderItem[] = (data || []).map((row, idx) => {
      const uid = String(row.user_uid);
      return {
        seatNumber: from + idx + 1,
        uid,
        accountName: String(row.account_name || 'ผู้เล่น'),
        isLeader:
          Boolean(row.is_leader) ||
          (Boolean(effectiveLeader) && effectiveLeader === uid),
        claimedAt: String(row.claimed_at || new Date().toISOString()),
      };
    });

    return {
      items,
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  const ordered = getCommercialFallbackState()
    .seatClaims.filter((c) => c.scopeType === scopeType && c.scopeId === scopeId)
    .sort((a, b) => a.claimedAt.localeCompare(b.claimedAt));

  const ranked = ordered.map((c, idx) => ({
    seatNumber: idx + 1,
    uid: c.userUid,
    accountName: c.accountName || 'ผู้เล่น',
    isLeader:
      c.isLeader ||
      (effectiveLeader ? effectiveLeader === c.userUid : idx === 0),
    claimedAt: c.claimedAt,
  }));

  const needle = search.toLowerCase();
  const filtered = needle
    ? ranked.filter(
        (r) =>
          r.accountName.toLowerCase().includes(needle) ||
          r.uid.toLowerCase().includes(needle)
      )
    : ranked;

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function claimActiveSeatAtomic(params: {
  scopeType: 'global' | 'license';
  scopeId: string;
  userUid: string;
  accountName: string;
}): Promise<{
  allowed: boolean;
  reason: string;
  maxSeats: number;
  usedSeats: number;
  leaderUid: string;
  activeSeatUids: string[];
  activeSeatNames: Record<string, string>;
}> {
  const scopeId =
    params.scopeType === 'license'
      ? normalizeLicenseCode(params.scopeId)
      : COMMERCIAL_CONFIG_ID;
  const lockKey = `${params.scopeType}:${scopeId}`;

  return withScopeLock(lockKey, async () => {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.rpc('claim_active_seat_tx', {
        p_scope_type: params.scopeType,
        p_scope_id: scopeId,
        p_user_uid: params.userUid,
        p_account_name: params.accountName || 'ผู้เล่น',
      });
      if (error) throw new Error(error.message);
      const res = (data || {}) as {
        allowed?: boolean;
        reason?: string;
        max_seats?: number;
        used_seats?: number;
        leader_uid?: string;
        seats?: Array<{ uid: string; accountName: string }>;
      };
      const seats = Array.isArray(res.seats) ? res.seats : [];
      const activeSeatUids = seats.map((s) => s.uid);
      const activeSeatNames: Record<string, string> = {};
      for (const s of seats) activeSeatNames[s.uid] = s.accountName;

      if (res.allowed) {
        await appendAuditLog({
          actor: { uid: params.userUid, email: '' },
          actionType: 'SEAT_CLAIMED',
          targetType: params.scopeType,
          targetId: scopeId,
          summaryTh: `${params.accountName || params.userUid} ครองที่นั่งใน ${
            params.scopeType === 'license' ? `แพ็กเกจ ${scopeId}` : 'โควตากลาง'
          } (${activeSeatUids.length}/${res.max_seats || 4})`,
        });
      }

      return {
        allowed: Boolean(res.allowed),
        reason: String(res.reason || 'quota_full'),
        maxSeats: Number(res.max_seats || 4),
        usedSeats: activeSeatUids.length,
        leaderUid: String(res.leader_uid || ''),
        activeSeatUids,
        activeSeatNames,
      };
    }

    const fallbackState = getCommercialFallbackState();
    let maxSeats = fallbackState.config.baseMaxSeats;
    let leaderUid = fallbackState.config.leaderUid;

    if (params.scopeType === 'license') {
      const lic = fallbackState.licenses[scopeId];
      if (!lic) {
        return {
          allowed: false,
          reason: 'license_not_found',
          maxSeats: 0,
          usedSeats: 0,
          leaderUid: '',
          activeSeatUids: [],
          activeSeatNames: {},
        };
      }
      if (!lic.isActive) {
        return {
          allowed: false,
          reason: 'license_inactive',
          maxSeats: lic.maxSeats,
          usedSeats: 0,
          leaderUid: lic.leaderUid,
          activeSeatUids: [],
          activeSeatNames: {},
        };
      }
      if (lic.expiresAt && lic.expiresAt < new Date().toISOString()) {
        return {
          allowed: false,
          reason: 'license_expired',
          maxSeats: lic.maxSeats,
          usedSeats: 0,
          leaderUid: lic.leaderUid,
          activeSeatUids: [],
          activeSeatNames: {},
        };
      }
      maxSeats = lic.maxSeats;
      leaderUid = lic.leaderUid;
    } else if (!fallbackState.config.enforceGlobalQuota) {
      const claims = fallbackState.seatClaims.filter(
        (c) => c.scopeType === 'global' && c.scopeId === scopeId
      );
      const mapped = mapSeatClaimsToConfigFields(claims, leaderUid);
      return {
        allowed: true,
        reason: 'quota_disabled',
        maxSeats,
        usedSeats: mapped.uids.length,
        leaderUid: mapped.effectiveLeader,
        activeSeatUids: mapped.uids,
        activeSeatNames: mapped.names,
      };
    }

    const scopeClaims = fallbackState.seatClaims.filter(
      (c) => c.scopeType === params.scopeType && c.scopeId === scopeId
    );
    const existing = scopeClaims.find((c) => c.userUid === params.userUid);
    let allowed = false;

    if (existing) {
      existing.accountName = params.accountName?.trim() || existing.accountName;
      allowed = true;
    } else if (scopeClaims.length < maxSeats) {
      const isFirst = scopeClaims.length === 0 || !leaderUid;
      const newClaim: SeatClaimRecord = {
        scopeType: params.scopeType,
        scopeId,
        userUid: params.userUid,
        accountName: params.accountName?.trim() || 'ผู้เล่น',
        isLeader: isFirst,
        claimedAt: new Date().toISOString(),
      };
      fallbackState.seatClaims.push(newClaim);
      if (isFirst) {
        leaderUid = params.userUid;
        if (params.scopeType === 'license') {
          fallbackState.licenses[scopeId].leaderUid = params.userUid;
        } else {
          fallbackState.config.leaderUid = params.userUid;
        }
      }
      allowed = true;
    }

    const updatedClaims = fallbackState.seatClaims.filter(
      (c) => c.scopeType === params.scopeType && c.scopeId === scopeId
    );
    const mapped = mapSeatClaimsToConfigFields(updatedClaims, leaderUid);
    persistCommercialFallbackState();

    if (allowed && !existing) {
      await appendAuditLog({
        actor: { uid: params.userUid, email: '' },
        actionType: 'SEAT_CLAIMED',
        targetType: params.scopeType,
        targetId: scopeId,
        summaryTh: `${params.accountName || params.userUid} ครองที่นั่งใน ${
          params.scopeType === 'license' ? `แพ็กเกจ ${scopeId}` : 'โควตากลาง'
        } (${mapped.uids.length}/${maxSeats})`,
      });
    }

    return {
      allowed,
      reason: allowed ? 'seated' : 'quota_full',
      maxSeats,
      usedSeats: mapped.uids.length,
      leaderUid: mapped.effectiveLeader,
      activeSeatUids: mapped.uids,
      activeSeatNames: mapped.names,
    };
  });
}

export async function releaseActiveSeatAtomic(params: {
  scopeType: 'global' | 'license';
  scopeId: string;
  targetUid: string;
  actor: ActorContext;
}): Promise<{ ok: boolean }> {
  const scopeId =
    params.scopeType === 'license'
      ? normalizeLicenseCode(params.scopeId)
      : COMMERCIAL_CONFIG_ID;
  const lockKey = `${params.scopeType}:${scopeId}`;

  return withScopeLock(lockKey, async () => {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.rpc('release_active_seat_tx', {
        p_scope_type: params.scopeType,
        p_scope_id: scopeId,
        p_target_uid: params.targetUid,
      });
      if (error) throw new Error(error.message);
    } else {
      const fallbackState = getCommercialFallbackState();
      fallbackState.seatClaims = fallbackState.seatClaims.filter(
        (c) =>
          !(
            c.scopeType === params.scopeType &&
            c.scopeId === scopeId &&
            c.userUid === params.targetUid
          )
      );
      const remaining = fallbackState.seatClaims.filter(
        (c) => c.scopeType === params.scopeType && c.scopeId === scopeId
      );
      const nextLeader = remaining[0]?.userUid || '';
      if (params.scopeType === 'license' && fallbackState.licenses[scopeId]) {
        fallbackState.licenses[scopeId].leaderUid = nextLeader;
      } else if (params.scopeType === 'global') {
        fallbackState.config.leaderUid = nextLeader;
      }
      persistCommercialFallbackState();
    }

    await appendAuditLog({
      actor: params.actor,
      actionType: 'SEAT_RELEASED',
      targetType: params.scopeType,
      targetId: params.targetUid,
      summaryTh: `ปลดที่นั่งของ ${params.targetUid} ออกจาก ${
        params.scopeType === 'license' ? `แพ็กเกจ ${scopeId}` : 'โควตากลาง'
      }`,
      metadata: { scopeType: params.scopeType, scopeId },
    });

    return { ok: true };
  });
}

export async function setQuotaGroupLeader(params: {
  scopeType: 'global' | 'license';
  scopeId: string;
  newLeaderUid: string;
  actor: ActorContext;
}): Promise<void> {
  const scopeId =
    params.scopeType === 'license'
      ? normalizeLicenseCode(params.scopeId)
      : COMMERCIAL_CONFIG_ID;
  const nowIso = new Date().toISOString();
  const sb = getSupabaseAdmin();
  if (sb) {
    if (params.scopeType === 'license') {
      await sb
        .from('license_packages')
        .update({ leader_uid: params.newLeaderUid, updated_at: nowIso })
        .eq('code', scopeId);
    } else {
      await sb
        .from('commercial_config')
        .update({ leader_uid: params.newLeaderUid, updated_at: nowIso })
        .eq('id', COMMERCIAL_CONFIG_ID);
    }
  } else {
    const fallbackState = getCommercialFallbackState();
    if (params.scopeType === 'license' && fallbackState.licenses[scopeId]) {
      fallbackState.licenses[scopeId].leaderUid = params.newLeaderUid;
    } else {
      fallbackState.config.leaderUid = params.newLeaderUid;
    }
    persistCommercialFallbackState();
  }

  await appendAuditLog({
    actor: params.actor,
    actionType: 'LEADER_CHANGED',
    targetType: params.scopeType,
    targetId: scopeId,
    summaryTh: `เปลี่ยนหัวหน้ากลุ่ม (${scopeId}) เป็น ${params.newLeaderUid}`,
  });
}
