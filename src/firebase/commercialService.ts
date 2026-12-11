export type Unsubscribe = () => void;
import { getClientUid } from './config';
import { UserProfile } from './userService';
import {
  claimSuperAdminPinServer,
  enterpriseFetch,
  exchangeEnterpriseSession,
  fetchEnterpriseStatus,
  getEnterpriseAuthHeaders,
  loginSuperAdminWithPinServer,
  type EnterpriseServerStatus,
} from '../services/enterpriseAuthSession';
import { enterpriseWsClient, EnterpriseWsEvent } from '../services/enterpriseWsClient';
import { sanitizeHowToPlayCards } from '../utils/howToPlayMedia';
import {
  computeJitterMs,
  createRequestCoalescer,
  shouldTriggerWakeResync,
} from '../utils/sharedWifiThrottle';
import {
  PRIMARY_SUPER_ADMIN_EMAIL,
  buildDefaultCommercialConfig,
  mapServerConfigToDoc,
  mapServerLicenseToDoc,
  mapServerUserToProfile,
  normalizeLicenseKey,
  type ActiveSeatHolderItem,
  type AdminOverviewSnapshot,
  type AdminUserDetailSnapshot,
  type AdminUserSortBy,
  type AuditLogRecord,
  type BulkUsersUpdateResult,
  type CommercialConfigDoc,
  type CommercialPackageTier,
  type LicensePackageDoc,
  type PaginatedResponse,
  type SeatQuotaEvaluationResult,
  type SlipOkAdminSettingsView,
  type VerifiedSlipItem,
  type VerifySlipResponse,
} from './commercialModels';

export {
  COMMERCIAL_CONFIG_DOC_ID,
  DEFAULT_MAINTENANCE_MESSAGE,
  DEFAULT_MAINTENANCE_TITLE,
  DEFAULT_PRICING_TIERS,
  PRIMARY_SUPER_ADMIN_EMAIL,
  buildDefaultCommercialConfig,
  normalizeLicenseKey,
  parsePricingTiers,
  type ActiveSeatHolderItem,
  type AdminOverviewSnapshot,
  type AdminUserDetailSnapshot,
  type AdminUserSortBy,
  type AuditLogRecord,
  type BulkUsersUpdateResult,
  type CommercialConfigDoc,
  type CommercialPackageTier,
  type LicensePackageDoc,
  type PaginatedResponse,
  type PricingTierCard,
  type SeatQuotaEvaluationResult,
  type SlipOkAdminSettingsView,
  type VerifiedSlipItem,
  type VerifySlipResponse,
} from './commercialModels';

export function isSuperAdminUser(
  userProfile: UserProfile | null | undefined,
  config?: CommercialConfigDoc | null
): boolean {
  const emailCandidates = [
    userProfile?.email,
    typeof window !== 'undefined'
      ? localStorage.getItem('tabletop_admin_email')
      : null,
  ]
    .filter(Boolean)
    .map((e) => String(e).trim().toLowerCase());

  if (userProfile?.isSuperAdmin || userProfile?.packageTier === 'super_admin') {
    return true;
  }
  const allowed = new Set<string>([
    PRIMARY_SUPER_ADMIN_EMAIL.toLowerCase(),
    ...(config?.adminEmails || []).map((e) => e.trim().toLowerCase()),
  ]);
  return emailCandidates.some((e) => allowed.has(e));
}

/**
 * Strict check used for security-sensitive gates such as Maintenance Mode bypass.
 * Requires an authenticated UserProfile rather than relying on localStorage alone.
 */
export function isAuthenticatedSuperAdminUser(
  userProfile: UserProfile | null | undefined,
  config?: CommercialConfigDoc | null
): boolean {
  if (!userProfile) return false;
  if (userProfile.isSuperAdmin || userProfile.packageTier === 'super_admin') {
    return true;
  }
  const email = (userProfile.email || '').trim().toLowerCase();
  if (!email) return false;
  const allowed = new Set<string>([
    PRIMARY_SUPER_ADMIN_EMAIL.toLowerCase(),
    ...(config?.adminEmails || []).map((e) => e.trim().toLowerCase()),
  ]);
  return allowed.has(email);
}

export async function getEnterpriseStatus(): Promise<EnterpriseServerStatus> {
  return fetchEnterpriseStatus();
}

export async function syncUserProfileToEnterprise(
  profile: UserProfile
): Promise<void> {
  await exchangeEnterpriseSession({
    uid: profile.uid,
    accountName: profile.accountName,
    email: profile.email || undefined,
    avatarUrl: profile.avatarUrl,
  });
}

const commercialConfigCoalescer = createRequestCoalescer<CommercialConfigDoc>(4_000);

export async function getOrCreateCommercialConfig(
  options?: { force?: boolean }
): Promise<CommercialConfigDoc> {
  return commercialConfigCoalescer.run(
    'commercial:config',
    async () => {
      try {
        const raw = await enterpriseFetch<Record<string, unknown>>(
          '/api/enterprise/commercial/config'
        );
        return mapServerConfigToDoc(raw);
      } catch {
        return buildDefaultCommercialConfig();
      }
    },
    options
  );
}

export function listenToCommercialConfig(
  callback: (config: CommercialConfigDoc) => void
): Unsubscribe {
  let active = true;
  let lastHiddenAt = 0;
  let lastResyncAt = Date.now();
  let jitterTimer: number | null = null;

  void getOrCreateCommercialConfig().then((cfg) => {
    if (active) callback(cfg);
  });

  const unsub = enterpriseWsClient.subscribe(
    'commercial:config',
    (evt: EnterpriseWsEvent) => {
      if (!active) return;
      if (evt.type === 'enterprise:commercial_config' && evt.payload) {
        commercialConfigCoalescer.invalidate('commercial:config');
        callback(mapServerConfigToDoc(evt.payload as Record<string, unknown>));
      }
    }
  );

  const handleVisibilityChange = () => {
    if (!active || typeof document === 'undefined') return;
    if (document.visibilityState === 'hidden') {
      lastHiddenAt = Date.now();
      return;
    }
    if (document.visibilityState === 'visible') {
      const now = Date.now();
      if (
        !shouldTriggerWakeResync(lastHiddenAt, lastResyncAt, now, {
          minHiddenMs: 5_000,
          cooldownMs: 15_000,
        })
      ) {
        return;
      }
      lastResyncAt = now;
      if (jitterTimer !== null) {
        window.clearTimeout(jitterTimer);
      }
      jitterTimer = window.setTimeout(() => {
        jitterTimer = null;
        if (!active || document.visibilityState !== 'visible') return;
        void getOrCreateCommercialConfig().then((cfg) => {
          if (active) callback(cfg);
        });
      }, computeJitterMs(200, 700));
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return () => {
    active = false;
    unsub();
    if (jitterTimer !== null) {
      window.clearTimeout(jitterTimer);
      jitterTimer = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };
}

export async function updateCommercialConfig(
  partial: Partial<CommercialConfigDoc> & { resetAllSeats?: boolean }
): Promise<CommercialConfigDoc> {
  const payload: Record<string, unknown> = {};
  if (partial.baseMaxSeats !== undefined) payload.baseMaxSeats = partial.baseMaxSeats;
  if (partial.enforceGlobalQuota !== undefined)
    payload.enforceGlobalQuota = partial.enforceGlobalQuota;
  if (partial.excludeIpadFromQuota !== undefined)
    payload.excludeIpadFromQuota = partial.excludeIpadFromQuota;
  if (partial.adminEmails !== undefined) payload.adminEmails = partial.adminEmails;
  if (partial.gateHeadline !== undefined) payload.gateHeadline = partial.gateHeadline;
  if (partial.gateMessage !== undefined) payload.announcement = partial.gateMessage;
  if (partial.contactLineId !== undefined) payload.contactLine = partial.contactLineId;
  if (partial.contactUrl !== undefined) payload.contactUrl = partial.contactUrl;
  if (partial.paymentPromptPayId !== undefined)
    payload.promptPayInfo = partial.paymentPromptPayId;
  if (partial.paymentPromptPayTarget !== undefined)
    payload.promptPayTarget = partial.paymentPromptPayTarget;
  if (partial.paymentPromptPayAccountName !== undefined)
    payload.promptPayAccountName = partial.paymentPromptPayAccountName;
  if (partial.leaderUid !== undefined) payload.leaderUid = partial.leaderUid;
  if (Array.isArray(partial.packageTiers)) {
    payload.packageTiers = partial.packageTiers.map((t) => ({
      id: t.id,
      name: t.name,
      maxSeats: t.maxSeats,
      priceLabel: t.priceLabel,
      badgeText: t.badgeText,
      description: t.description || t.features?.[0] || '',
      allowedGames: t.allowedGames || [],
      allowAllGames: Boolean(t.allowAllGames),
      highlight: Boolean(t.highlight),
    }));
  }
  if (Array.isArray(partial.howToPlayCards)) {
    payload.howToPlayCards = sanitizeHowToPlayCards(partial.howToPlayCards);
  }
  if (partial.maintenanceMode !== undefined) {
    payload.maintenanceMode = Boolean(partial.maintenanceMode);
  }
  if (partial.maintenanceTitle !== undefined) {
    payload.maintenanceTitle = partial.maintenanceTitle;
  }
  if (partial.maintenanceMessage !== undefined) {
    payload.maintenanceMessage = partial.maintenanceMessage;
  }
  if (partial.maintenanceEstimatedReturn !== undefined) {
    payload.maintenanceEstimatedReturn = partial.maintenanceEstimatedReturn;
  }
  if (
    partial.resetAllSeats ||
    (Array.isArray(partial.activeSeatUids) && partial.activeSeatUids.length === 0)
  ) {
    payload.resetAllSeats = true;
  }

  const raw = await enterpriseFetch<Record<string, unknown>>(
    '/api/enterprise/admin/config',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
  commercialConfigCoalescer.invalidate('commercial:config');
  return mapServerConfigToDoc(raw);
}

export async function updateSuperAdminPinOnServer(newPin: string): Promise<void> {
  await enterpriseFetch('/api/enterprise/admin/pin', {
    method: 'POST',
    body: JSON.stringify({ pin: newPin }),
  });
}

export function listenToLicensePackage(
  licenseKey: string | undefined | null,
  callback: (pkg: LicensePackageDoc | null) => void
): Unsubscribe {
  const cleanKey = licenseKey ? normalizeLicenseKey(licenseKey) : '';
  if (!cleanKey) {
    callback(null);
    return () => {};
  }

  let active = true;
  void enterpriseFetch<Record<string, unknown>>(
    `/api/enterprise/commercial/license/${encodeURIComponent(cleanKey)}`
  )
    .then((raw) => {
      if (active) callback(mapServerLicenseToDoc(raw));
    })
    .catch(() => {
      if (active) callback(null);
    });

  const unsub = enterpriseWsClient.subscribe(
    `license:${cleanKey}`,
    (evt: EnterpriseWsEvent) => {
      if (!active) return;
      if (evt.type === 'enterprise:license_updated') {
        callback(
          evt.payload
            ? mapServerLicenseToDoc(evt.payload as Record<string, unknown>)
            : null
        );
      }
    }
  );

  return () => {
    active = false;
    unsub();
  };
}

export async function fetchAdminOverviewSnapshot(
  forceRefresh = false
): Promise<AdminOverviewSnapshot> {
  const qs = forceRefresh ? '?refresh=1' : '';
  return enterpriseFetch<AdminOverviewSnapshot>(
    `/api/enterprise/admin/overview${qs}`
  );
}

export async function fetchAdminUsersPaginated(params: {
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
}): Promise<PaginatedResponse<UserProfile>> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.filter) qs.set('filter', params.filter);
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  qs.set('page', String(params.page || 1));
  qs.set('pageSize', String(params.pageSize || 20));

  const res = await enterpriseFetch<PaginatedResponse<Record<string, unknown>>>(
    `/api/enterprise/admin/users?${qs.toString()}`
  );
  return {
    ...res,
    items: (res.items || []).map(mapServerUserToProfile),
  };
}

export async function fetchAdminUserDetail(
  uid: string
): Promise<AdminUserDetailSnapshot> {
  const raw = await enterpriseFetch<{
    user: Record<string, unknown>;
    boundLicense: Record<string, unknown> | null;
    recentSlips: VerifiedSlipItem[];
    recentAuditLogs: AuditLogRecord[];
  }>(`/api/enterprise/admin/users/${encodeURIComponent(uid)}/detail`);
  return {
    user: mapServerUserToProfile(raw.user),
    boundLicense: raw.boundLicense
      ? mapServerLicenseToDoc(raw.boundLicense)
      : null,
    recentSlips: Array.isArray(raw.recentSlips) ? raw.recentSlips : [],
    recentAuditLogs: Array.isArray(raw.recentAuditLogs)
      ? raw.recentAuditLogs
      : [],
  };
}

export async function bulkUpdateUsersTierByAdmin(
  uids: string[],
  packageTier: 'plus' | 'pro' | 'ultra' | 'enterprise'
): Promise<BulkUsersUpdateResult> {
  return enterpriseFetch<BulkUsersUpdateResult>(
    '/api/enterprise/admin/users/bulk',
    {
      method: 'POST',
      body: JSON.stringify({ uids, packageTier }),
    }
  );
}

export async function fetchAdminLicensesPaginated(params: {
  search?: string;
  status?: 'all' | 'active' | 'expiring_soon' | 'inactive' | 'expired';
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<LicensePackageDoc>> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);
  qs.set('page', String(params.page || 1));
  qs.set('pageSize', String(params.pageSize || 20));

  const res = await enterpriseFetch<PaginatedResponse<Record<string, unknown>>>(
    `/api/enterprise/admin/licenses?${qs.toString()}`
  );
  return {
    ...res,
    items: (res.items || []).map(mapServerLicenseToDoc),
  };
}

export async function generateBatchLicensesByAdmin(payload: {
  prefix: string;
  count: number;
  label: string;
  tier: 'plus' | 'pro' | 'ultra' | 'enterprise';
  maxSeats: number;
  expiresAt?: string | null;
  notes?: string;
}): Promise<LicensePackageDoc[]> {
  const res = await enterpriseFetch<{
    items: Array<Record<string, unknown>>;
    count: number;
  }>('/api/enterprise/admin/licenses/batch', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return (res.items || []).map(mapServerLicenseToDoc);
}

export async function fetchAdminAuditLogsPaginated(params: {
  search?: string;
  actionType?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<AuditLogRecord>> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.actionType && params.actionType !== 'all')
    qs.set('actionType', params.actionType);
  qs.set('page', String(params.page || 1));
  qs.set('pageSize', String(params.pageSize || 25));

  return enterpriseFetch<PaginatedResponse<AuditLogRecord>>(
    `/api/enterprise/admin/audit-logs?${qs.toString()}`
  );
}

export function listenToLiveAuditLogs(
  onNewEntry: (entry: AuditLogRecord) => void
): Unsubscribe {
  return enterpriseWsClient.subscribe('admin:audit', (evt: EnterpriseWsEvent) => {
    if (evt.type === 'enterprise:audit_created' && evt.payload) {
      onNewEntry(evt.payload as AuditLogRecord);
    }
  });
}

// Backward-compatible helpers kept for any legacy caller
export function listenToAllLicensePackages(
  callback: (packages: LicensePackageDoc[]) => void
): Unsubscribe {
  let active = true;
  void fetchAdminLicensesPaginated({ page: 1, pageSize: 50 })
    .then((res) => {
      if (active) callback(res.items);
    })
    .catch(() => {
      if (active) callback([]);
    });
  return () => {
    active = false;
  };
}

export function listenToAllUsersForAdmin(
  callback: (users: UserProfile[]) => void
): Unsubscribe {
  let active = true;
  void fetchAdminUsersPaginated({ page: 1, pageSize: 50 })
    .then((res) => {
      if (active) callback(res.items);
    })
    .catch(() => {
      if (active) callback([]);
    });
  return () => {
    active = false;
  };
}

export function computeSeatQuotaStatus(
  userProfile: UserProfile,
  config: CommercialConfigDoc,
  licenseDoc?: LicensePackageDoc | null,
  isIpadBoardMode?: boolean
): SeatQuotaEvaluationResult {
  const baseMembers = (config.activeSeatUids || []).map((uid, idx) => ({
    uid,
    name: config.activeSeatNames?.[uid] || `สมาชิก #${idx + 1}`,
    isLeader: config.leaderUid ? config.leaderUid === uid : idx === 0,
  }));
  const baseLeaderUid = config.leaderUid || config.activeSeatUids[0];

  if (isSuperAdminUser(userProfile, config)) {
    return {
      allowed: true,
      reason: 'super_admin',
      scope: 'admin',
      currentSeats: baseMembers.length,
      maxSeats: config.baseMaxSeats,
      activeMembers: baseMembers,
      leaderUid: baseLeaderUid,
      isCurrentUserLeader: true,
      licenseDoc,
    };
  }

  if (userProfile.isBanned) {
    return {
      allowed: false,
      reason: 'banned',
      scope: 'base',
      currentSeats: baseMembers.length,
      maxSeats: config.baseMaxSeats,
      activeMembers: baseMembers,
      leaderUid: baseLeaderUid,
      isCurrentUserLeader: false,
      licenseDoc,
    };
  }

  if (isIpadBoardMode && config.excludeIpadFromQuota) {
    return {
      allowed: true,
      reason: 'ipad_board',
      scope: 'base',
      currentSeats: baseMembers.length,
      maxSeats: config.baseMaxSeats,
      activeMembers: baseMembers,
      leaderUid: baseLeaderUid,
      isCurrentUserLeader: false,
      licenseDoc,
    };
  }

  if (
    userProfile.packageTier === 'vip_12' ||
    userProfile.packageTier === 'ultra' ||
    userProfile.packageTier === 'enterprise' ||
    userProfile.packageTier === 'pro' ||
    userProfile.packageTier === 'party_8'
  ) {
    // If user also has an active licenseDoc that matches, reflect license members;
    // otherwise treat as direct admin-granted package tier
    if (!userProfile.licenseKey || !licenseDoc) {
      const tierMax =
        userProfile.packageTier === 'enterprise'
          ? 30
          : userProfile.packageTier === 'ultra' || userProfile.packageTier === 'vip_12'
          ? 12
          : 8;
      return {
        allowed: true,
        reason: 'vip_exempt',
        scope: 'admin',
        currentSeats: 1,
        maxSeats: Math.max(tierMax, config.baseMaxSeats),
        activeMembers: baseMembers,
        leaderUid: baseLeaderUid,
        isCurrentUserLeader: false,
        licenseDoc,
      };
    }
  }

  if (userProfile.licenseKey && licenseDoc) {
    const isExpired =
      Boolean(licenseDoc.expiresAt) &&
      new Date(licenseDoc.expiresAt!).getTime() < Date.now();
    const licMembers = (licenseDoc.activeMemberUids || []).map((uid, idx) => ({
      uid,
      name: licenseDoc.activeMemberNames?.[uid] || `สมาชิก #${idx + 1}`,
      isLeader: licenseDoc.leaderUid ? licenseDoc.leaderUid === uid : idx === 0,
    }));
    const licLeader = licenseDoc.leaderUid || licenseDoc.activeMemberUids[0];

    if (!licenseDoc.isActive || isExpired) {
      return {
        allowed: false,
        reason: 'license_expired_or_inactive',
        scope: 'license',
        currentSeats: licMembers.length,
        maxSeats: licenseDoc.maxSeats,
        activeMembers: licMembers,
        leaderUid: licLeader,
        isCurrentUserLeader: licLeader === userProfile.uid,
        licenseDoc,
      };
    }

    const isSeated = licenseDoc.activeMemberUids.includes(userProfile.uid);
    if (isSeated || licMembers.length < licenseDoc.maxSeats) {
      return {
        allowed: true,
        reason: 'license_seat_granted',
        scope: 'license',
        currentSeats: licMembers.length,
        maxSeats: licenseDoc.maxSeats,
        activeMembers: licMembers,
        leaderUid: licLeader,
        isCurrentUserLeader: licLeader === userProfile.uid,
        licenseDoc,
      };
    }

    return {
      allowed: false,
      reason: 'license_quota_full',
      scope: 'license',
      currentSeats: licMembers.length,
      maxSeats: licenseDoc.maxSeats,
      activeMembers: licMembers,
      leaderUid: licLeader,
      isCurrentUserLeader: false,
      licenseDoc,
    };
  }

  // Pure Package & Coupon Model: never block standard Plus users with legacy 4-seat global login cap
  return {
    allowed: true,
    reason: 'quota_disabled',
    scope: 'base',
    currentSeats: baseMembers.length,
    maxSeats: config.baseMaxSeats,
    activeMembers: baseMembers,
    leaderUid: baseLeaderUid,
    isCurrentUserLeader: baseLeaderUid === userProfile.uid,
    licenseDoc,
  };
}

export async function claimActiveSeatIfAvailable(
  userProfile: UserProfile,
  config?: CommercialConfigDoc,
  licenseDoc?: LicensePackageDoc | null
): Promise<{ granted: boolean; reason: string }> {
  if (isSuperAdminUser(userProfile, config)) {
    return { granted: true, reason: 'super_admin' };
  }
  if (userProfile.isBanned) {
    return { granted: false, reason: 'banned' };
  }
  if (userProfile.packageTier === 'vip_12') {
    return { granted: true, reason: 'vip_exempt' };
  }

  const res = await enterpriseFetch<{ allowed: boolean; reason: string }>(
    '/api/enterprise/commercial/claim-seat',
    {
      method: 'POST',
      body: JSON.stringify({
        uid: userProfile.uid,
        accountName: userProfile.accountName,
        licenseCode: userProfile.licenseKey || licenseDoc?.licenseKey || undefined,
      }),
    }
  );
  return { granted: Boolean(res.allowed), reason: res.reason };
}

export async function releaseSeatFromQuota(
  targetUid: string,
  licenseKey?: string | null,
  callerUid?: string
): Promise<void> {
  await enterpriseFetch('/api/enterprise/commercial/release-seat', {
    method: 'POST',
    body: JSON.stringify({
      targetUid,
      licenseCode: licenseKey || undefined,
      callerUid: callerUid || getClientUid(),
    }),
  });
}

export async function setQuotaGroupLeader(
  newLeaderUid: string,
  licenseKey?: string | null
): Promise<void> {
  await enterpriseFetch('/api/enterprise/admin/leader', {
    method: 'POST',
    body: JSON.stringify({
      newLeaderUid,
      licenseCode: licenseKey || undefined,
    }),
  });
}

export async function redeemLicenseKeyForUser(
  userProfile: UserProfile,
  rawKey: string
): Promise<{ license: LicensePackageDoc; updatedUser: UserProfile }> {
  const res = await enterpriseFetch<{
    ok: boolean;
    message: string;
    license?: Record<string, unknown>;
  }>('/api/enterprise/commercial/redeem-license', {
    method: 'POST',
    body: JSON.stringify({
      uid: userProfile.uid,
      accountName: userProfile.accountName,
      code: normalizeLicenseKey(rawKey),
    }),
  });
  if (!res.ok || !res.license) {
    throw new Error(res.message || 'ไม่สามารถแลกรหัสแพ็กเกจได้');
  }
  const license = mapServerLicenseToDoc(res.license);
  const updatedUser: UserProfile = {
    ...userProfile,
    licenseKey: license.licenseKey,
    packageTier: license.tier,
  };
  return { license, updatedUser };
}

export async function upsertLicensePackageByAdmin(input: {
  licenseKey: string;
  packageName: string;
  tier:
    | 'plus'
    | 'pro'
    | 'ultra'
    | 'enterprise'
    | 'starter_4'
    | 'party_8'
    | 'vip_12'
    | 'custom';
  maxSeats: number;
  customerNote?: string;
  isActive?: boolean;
  expiresAt?: string;
}): Promise<LicensePackageDoc> {
  const cleanKey = normalizeLicenseKey(input.licenseKey);
  const saved = await enterpriseFetch<Record<string, unknown>>(
    `/api/enterprise/admin/licenses/${encodeURIComponent(cleanKey)}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        label: input.packageName,
        tier: input.tier,
        maxSeats: input.maxSeats,
        notes: input.customerNote || '',
        isActive: input.isActive !== undefined ? input.isActive : true,
        expiresAt: input.expiresAt || null,
      }),
    }
  );
  return mapServerLicenseToDoc(saved);
}

export async function deleteLicensePackageByAdmin(
  licenseKey: string
): Promise<void> {
  const cleanKey = normalizeLicenseKey(licenseKey);
  await enterpriseFetch(
    `/api/enterprise/admin/licenses/${encodeURIComponent(cleanKey)}`,
    { method: 'DELETE' }
  );
}

export async function adminUpdateUserCommercialStatus(
  targetUid: string,
  updates: {
    packageTier?: CommercialPackageTier;
    licenseKey?: string | null;
    isSuperAdmin?: boolean;
    isBanned?: boolean;
    banReason?: string;
    seatAction?: 'grant_base_seat' | 'revoke_base_seat';
    accountName?: string;
  }
): Promise<void> {
  if (updates.seatAction === 'grant_base_seat') {
    await enterpriseFetch('/api/enterprise/commercial/claim-seat', {
      method: 'POST',
      body: JSON.stringify({
        uid: targetUid,
        accountName: updates.accountName || 'ผู้เล่น',
      }),
    });
    return;
  }
  if (updates.seatAction === 'revoke_base_seat') {
    await releaseSeatFromQuota(targetUid);
    return;
  }

  await enterpriseFetch(
    `/api/enterprise/admin/users/${encodeURIComponent(targetUid)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        packageTier: updates.packageTier,
        licenseCode: updates.licenseKey,
        isSuperAdmin: updates.isSuperAdmin,
        isBanned: updates.isBanned,
        banReason: updates.banReason,
      }),
    }
  );
}

export async function fetchAdminActiveSeatsPaginated(params: {
  search?: string;
  page?: number;
  pageSize?: number;
  licenseCode?: string;
}): Promise<PaginatedResponse<ActiveSeatHolderItem>> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.licenseCode) qs.set('licenseCode', params.licenseCode);
  return enterpriseFetch<PaginatedResponse<ActiveSeatHolderItem>>(
    `/api/enterprise/admin/seats?${qs.toString()}`
  );
}

export async function verifySuperAdminEmailAndPin(
  email: string,
  pin: string,
  _config?: CommercialConfigDoc
): Promise<{
  ok: boolean;
  requiresInitialClaim?: boolean;
  error?: string;
  profile?: { uid: string; email?: string; accountName: string };
}> {
  return loginSuperAdminWithPinServer(email, pin);
}

export async function claimInitialSuperAdminPin(
  email: string,
  pin: string
): Promise<{
  ok: boolean;
  error?: string;
  profile?: { uid: string; email?: string; accountName: string };
}> {
  return claimSuperAdminPinServer(email, pin);
}

export async function verifyPaymentSlipWithSlipOk(params: {
  tierId: 'pro' | 'ultra' | 'enterprise';
  imageDataUrl: string;
  mimeType?: string;
}): Promise<VerifySlipResponse> {
  const headers = await getEnterpriseAuthHeaders();
  const res = await fetch('/api/enterprise/payments/verify-slip', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  let data: VerifySlipResponse = { ok: false };
  try {
    data = (await res.json()) as VerifySlipResponse;
  } catch {
    if (res.status === 413) {
      return {
        ok: false,
        errorCode: 'PAYLOAD_TOO_LARGE',
        message: 'ไฟล์รูปสลิปมีขนาดใหญ่เกินไป กรุณาใช้รูปที่ขนาดเล็กลงแล้วลองใหม่',
      };
    }
    return { ok: false, message: `ตรวจสอบสลิปไม่สำเร็จ (HTTP ${res.status})` };
  }
  if (!res.ok && !data.message) {
    return { ok: false, message: 'ตรวจสอบสลิปไม่สำเร็จ' };
  }
  return data;
}

export async function fetchAdminSlipOkSettings(): Promise<SlipOkAdminSettingsView> {
  return enterpriseFetch<SlipOkAdminSettingsView>('/api/enterprise/admin/slipok');
}

export async function updateAdminSlipOkSettings(patch: {
  enabled?: boolean;
  branchId?: string;
  apiKey?: string;
}): Promise<SlipOkAdminSettingsView> {
  return enterpriseFetch<SlipOkAdminSettingsView>('/api/enterprise/admin/slipok', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function fetchAdminVerifiedSlipsPaginated(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<VerifiedSlipItem>> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  qs.set('page', String(params.page || 1));
  qs.set('pageSize', String(params.pageSize || 15));
  return enterpriseFetch<PaginatedResponse<VerifiedSlipItem>>(
    `/api/enterprise/admin/slips?${qs.toString()}`
  );
}

