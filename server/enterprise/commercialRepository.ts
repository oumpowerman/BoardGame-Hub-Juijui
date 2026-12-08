import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { getSupabaseAdmin } from './supabaseClient.ts';
import {
  type ActiveSeatHolderItem,
  type ActorContext,
  type AuditActionType,
  type AuditLogEntry,
  COMMERCIAL_CONFIG_ID,
  type CommercialPackageTier,
  type CommercialPackageTierOption,
  DEFAULT_PACKAGE_TIERS,
  type EnterpriseCommercialConfig,
  type EnterpriseLicensePackage,
  type EnterpriseUserProfile,
  LANDING_MEDIA_CONFIG_ID,
  PRIMARY_SUPER_ADMIN_EMAIL,
  type PaginatedResult,
  buildDefaultCommercialConfig,
  isGameAllowedInTier,
  normalizeCorePackageTier,
  normalizeEmail,
  normalizeLicenseCode,
  sanitizePackageTiers,
} from './types.ts';
import { sanitizeHowToPlayCards } from '../../src/utils/howToPlayMedia.ts';
import {
  hashPinScrypt,
  isEnvPinConfigured,
  verifyEnvPin,
  verifyPinScrypt,
} from './authGuard.ts';
import {
  getPromptPayServerSettings,
  isSlipOkReadyForPublicPayments,
  updatePromptPayServerSettings,
} from './slipRepository.ts';

function resolveCurrentDir(): string {
  try {
    if (typeof import.meta?.url === 'string' && import.meta.url.startsWith('file:')) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // Ignore when bundled as CJS (e.g. Vercel @vercel/node)
  }
  return path.resolve(process.cwd(), 'server', 'enterprise');
}

function resolveCommercialFallbackFile(): string {
  const explicitDir = (process.env.ENTERPRISE_DATA_DIR || '').trim();
  if (explicitDir) {
    fs.mkdirSync(explicitDir, { recursive: true });
    return path.resolve(explicitDir, '.enterprise-commercial.json');
  }
  const isNodeTest =
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.includes('--test') ||
    process.argv.includes('--test');
  if (isNodeTest) {
    const tmpDir = path.join(os.tmpdir(), `tabletop-nexus-test-${process.pid}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, '.enterprise-commercial.json');
  }
  if (process.env.VERCEL === '1' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'tabletop-nexus-commercial.json');
  }
  return path.resolve(resolveCurrentDir(), '../../.enterprise-commercial.json');
}

const FALLBACK_FILE = resolveCommercialFallbackFile();

interface SeatClaimRecord {
  scopeType: 'global' | 'license';
  scopeId: string;
  userUid: string;
  accountName: string;
  isLeader: boolean;
  claimedAt: string;
}

interface FallbackCommercialState {
  config: EnterpriseCommercialConfig;
  adminPinHash: string;
  users: Record<string, EnterpriseUserProfile>;
  licenses: Record<string, EnterpriseLicensePackage>;
  seatClaims: SeatClaimRecord[];
  auditLogs: AuditLogEntry[];
}

function createInitialFallbackState(): FallbackCommercialState {
  return {
    config: buildDefaultCommercialConfig(),
    adminPinHash: '',
    users: {},
    licenses: {},
    seatClaims: [],
    auditLogs: [],
  };
}

let fallbackState: FallbackCommercialState = loadFallbackState();

function loadFallbackState(): FallbackCommercialState {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(FALLBACK_FILE, 'utf8')
      ) as Partial<FallbackCommercialState>;
      const base = createInitialFallbackState();
      return {
        config: {
          ...base.config,
          ...(parsed.config || {}),
          packageTiers: sanitizePackageTiers(parsed.config?.packageTiers),
          howToPlayCards: sanitizeHowToPlayCards(parsed.config?.howToPlayCards),
          adminEmails: Array.from(
            new Set([
              PRIMARY_SUPER_ADMIN_EMAIL,
              ...((parsed.config?.adminEmails || []).map(normalizeEmail).filter(Boolean)),
            ])
          ),
        },
        adminPinHash: typeof parsed.adminPinHash === 'string' ? parsed.adminPinHash : '',
        users: parsed.users || {},
        licenses: parsed.licenses || {},
        seatClaims: Array.isArray(parsed.seatClaims) ? parsed.seatClaims : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
    }
  } catch {
    // Use clean initial state
  }
  return createInitialFallbackState();
}

function persistFallbackState() {
  try {
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(fallbackState, null, 2), 'utf8');
  } catch {
    // Ignore in read-only runtimes
  }
}

// Per-scope async mutex to guarantee ACID-like serial execution for concurrent seat claims
const scopeLocks = new Map<string, Promise<unknown>>();

async function withScopeLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = scopeLocks.get(key) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => gate);
  scopeLocks.set(key, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (scopeLocks.get(key) === chained) {
      scopeLocks.delete(key);
    }
  }
}

function sanitizeIlikeTerm(raw: string): string {
  return raw.trim().replace(/[%,()*]/g, '').slice(0, 80);
}

function mapSeatClaimsToConfigFields(claims: SeatClaimRecord[], leaderUid: string) {
  const ordered = [...claims].sort((a, b) => a.claimedAt.localeCompare(b.claimedAt));
  const uids: string[] = [];
  const names: Record<string, string> = {};
  for (const c of ordered) {
    if (!uids.includes(c.userUid)) {
      uids.push(c.userUid);
      names[c.userUid] = c.accountName || 'ผู้เล่น';
    }
  }
  const effectiveLeader =
    leaderUid && uids.includes(leaderUid) ? leaderUid : uids[0] || '';
  return { uids, names, effectiveLeader };
}

export async function appendAuditLog(params: {
  actor?: Partial<ActorContext>;
  actionType: AuditActionType;
  targetType: string;
  targetId: string;
  summaryTh: string;
  metadata?: Record<string, unknown>;
}): Promise<AuditLogEntry> {
  const nowIso = new Date().toISOString();
  const entry: AuditLogEntry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    actorUid: params.actor?.uid || 'system',
    actorEmail: normalizeEmail(params.actor?.email) || 'system',
    actionType: params.actionType,
    targetType: params.targetType,
    targetId: params.targetId,
    summaryTh: params.summaryTh,
    metadata: params.metadata || {},
    createdAt: nowIso,
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('admin_audit_logs')
      .insert({
        actor_uid: entry.actorUid,
        actor_email: entry.actorEmail,
        action_type: entry.actionType,
        target_type: entry.targetType,
        target_id: entry.targetId,
        summary_th: entry.summaryTh,
        metadata: entry.metadata,
        created_at: entry.createdAt,
      })
      .select('id, created_at')
      .maybeSingle();
    if (data?.id) {
      entry.id = String(data.id);
      entry.createdAt = String(data.created_at || nowIso);
    }
    return entry;
  }

  fallbackState.auditLogs.unshift(entry);
  if (fallbackState.auditLogs.length > 5000) {
    fallbackState.auditLogs.length = 5000;
  }
  persistFallbackState();
  return entry;
}

export async function getCommercialConfig(): Promise<EnterpriseCommercialConfig> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const [
      { data: cfgRow },
      { data: mediaRow },
      { data: claimRows, count: totalSeatCount },
    ] = await Promise.all([
      sb
        .from('commercial_config')
        .select('*')
        .eq('id', COMMERCIAL_CONFIG_ID)
        .maybeSingle(),
      sb
        .from('commercial_config')
        .select('package_tiers')
        .eq('id', LANDING_MEDIA_CONFIG_ID)
        .maybeSingle(),
      sb
        .from('active_seat_claims')
        .select('user_uid, account_name, is_leader, claimed_at', { count: 'exact' })
        .eq('scope_type', 'global')
        .eq('scope_id', COMMERCIAL_CONFIG_ID)
        .order('claimed_at', { ascending: true })
        .limit(500),
    ]);

    const defaults = buildDefaultCommercialConfig();
    const claims: SeatClaimRecord[] = (claimRows || []).map((r) => ({
      scopeType: 'global',
      scopeId: COMMERCIAL_CONFIG_ID,
      userUid: String(r.user_uid),
      accountName: String(r.account_name || 'ผู้เล่น'),
      isLeader: Boolean(r.is_leader),
      claimedAt: String(r.claimed_at || new Date().toISOString()),
    }));
    const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
      claims,
      String(cfgRow?.leader_uid || '')
    );

    const tiers = sanitizePackageTiers(cfgRow?.package_tiers || DEFAULT_PACKAGE_TIERS);

    const [ppSettings, slipOkReady] = await Promise.all([
      getPromptPayServerSettings(),
      isSlipOkReadyForPublicPayments(),
    ]);

    return {
      id: COMMERCIAL_CONFIG_ID,
      baseMaxSeats: Number(cfgRow?.base_max_seats) || defaults.baseMaxSeats,
      enforceGlobalQuota:
        typeof cfgRow?.enforce_global_quota === 'boolean'
          ? cfgRow.enforce_global_quota
          : defaults.enforceGlobalQuota,
      excludeIpadFromQuota:
        typeof cfgRow?.exclude_ipad_from_quota === 'boolean'
          ? cfgRow.exclude_ipad_from_quota
          : defaults.excludeIpadFromQuota,
      activeSeatUids: uids,
      activeSeatNames: names,
      activeSeatCount: typeof totalSeatCount === 'number' ? totalSeatCount : uids.length,
      leaderUid: effectiveLeader,
      adminEmails: Array.from(
        new Set([
          PRIMARY_SUPER_ADMIN_EMAIL,
          ...((Array.isArray(cfgRow?.admin_emails) ? cfgRow.admin_emails : [])
            .map((e: unknown) => normalizeEmail(String(e)))
            .filter(Boolean)),
        ])
      ),
      gateHeadline: String(cfgRow?.gate_headline || defaults.gateHeadline),
      announcement: String(cfgRow?.announcement || defaults.announcement),
      contactLine: String(cfgRow?.contact_line || defaults.contactLine),
      promptPayInfo: String(cfgRow?.promptpay_info || defaults.promptPayInfo),
      promptPayTarget: ppSettings.target,
      promptPayAccountName: ppSettings.accountName,
      slipOkEnabled: slipOkReady,
      packageTiers: tiers,
      howToPlayCards: sanitizeHowToPlayCards(mediaRow?.package_tiers),
      updatedAt: String(cfgRow?.updated_at || defaults.updatedAt),
      hasPinConfigured: isEnvPinConfigured() || Boolean(fallbackState.adminPinHash),
      pinManagedByEnv: isEnvPinConfigured(),
    };
  }

  const globalClaims = fallbackState.seatClaims.filter(
    (c) => c.scopeType === 'global' && c.scopeId === COMMERCIAL_CONFIG_ID
  );
  const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
    globalClaims,
    fallbackState.config.leaderUid
  );
  fallbackState.config.activeSeatUids = uids.slice(0, 500);
  fallbackState.config.activeSeatNames = names;
  fallbackState.config.leaderUid = effectiveLeader;

  const [ppSettings, slipOkReady] = await Promise.all([
    getPromptPayServerSettings(),
    isSlipOkReadyForPublicPayments(),
  ]);

  return {
    ...fallbackState.config,
    promptPayTarget: ppSettings.target || fallbackState.config.promptPayTarget || '',
    promptPayAccountName:
      ppSettings.accountName || fallbackState.config.promptPayAccountName || '',
    slipOkEnabled: slipOkReady,
    packageTiers: sanitizePackageTiers(fallbackState.config.packageTiers),
    howToPlayCards: sanitizeHowToPlayCards(fallbackState.config.howToPlayCards),
    activeSeatCount: uids.length,
    hasPinConfigured: isEnvPinConfigured() || Boolean(fallbackState.adminPinHash),
    pinManagedByEnv: isEnvPinConfigured(),
  };
}

export async function evaluateHostRoomEntitlement(params: {
  hostUid?: string;
  gameId?: string;
  actor?: ActorContext | null;
}): Promise<{
  allowed: boolean;
  isSuperAdmin: boolean;
  tierId: string;
  tierName: string;
  maxSeats: number;
  reason?: string;
}> {
  const cfg = await getCommercialConfig();
  const tiers: CommercialPackageTierOption[] = sanitizePackageTiers(cfg.packageTiers);
  const hostUid = (params.actor?.uid || params.hostUid || '').trim();
  const userProfile = hostUid ? await getUserByUid(hostUid) : null;

  const isAdmin =
    Boolean(params.actor?.isSuperAdmin) ||
    Boolean(userProfile?.isSuperAdmin) ||
    userProfile?.packageTier === 'super_admin' ||
    (userProfile?.email
      ? cfg.adminEmails.includes(normalizeEmail(userProfile.email))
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

  const coreTierId = normalizeCorePackageTier(userProfile?.packageTier);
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
  const search = sanitizeIlikeTerm(params.search || '');
  const cfg = await getCommercialConfig();
  const effectiveLeader = scopeType === 'global' ? cfg.leaderUid : '';

  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb
      .from('active_seat_claims')
      .select('user_uid, account_name, is_leader, claimed_at', { count: 'exact' })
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
        isLeader: Boolean(row.is_leader) || (Boolean(effectiveLeader) && effectiveLeader === uid),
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

  const ordered = fallbackState.seatClaims
    .filter((c) => c.scopeType === scopeType && c.scopeId === scopeId)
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

export async function getAllowedAdminEmails(): Promise<string[]> {
  const cfg = await getCommercialConfig();
  return cfg.adminEmails;
}

export async function getPinAuthStatus(): Promise<{
  pinManagedByEnv: boolean;
  hasPinConfigured: boolean;
  requiresInitialClaim: boolean;
}> {
  const pinManagedByEnv = isEnvPinConfigured();
  const hasPinConfigured = pinManagedByEnv || Boolean(fallbackState.adminPinHash);
  return {
    pinManagedByEnv,
    hasPinConfigured,
    requiresInitialClaim: !hasPinConfigured,
  };
}

export async function claimInitialAdminPin(
  email: string,
  newPin: string
): Promise<{ ok: boolean; error?: string }> {
  if (isEnvPinConfigured()) {
    return { ok: false, error: 'รหัส PIN ถูกกำหนดผ่าน Environment Variable แล้ว' };
  }
  if (fallbackState.adminPinHash) {
    return { ok: false, error: 'ระบบมีการตั้งรหัส PIN แอดมินเรียบร้อยแล้ว' };
  }
  const cleanPin = newPin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    return { ok: false, error: 'กรุณากำหนดรหัส PIN อย่างน้อย 4 ตัวอักษร' };
  }
  fallbackState.adminPinHash = hashPinScrypt(cleanPin);
  persistFallbackState();
  await appendAuditLog({
    actor: { uid: `admin_${normalizeEmail(email)}`, email },
    actionType: 'ADMIN_AUTH',
    targetType: 'commercial_config',
    targetId: COMMERCIAL_CONFIG_ID,
    summaryTh: `ตั้งค่ารหัส PIN แอดมินครั้งแรกสำเร็จโดย ${normalizeEmail(email)}`,
  });
  return { ok: true };
}

export function verifyServerAdminPin(inputPin: string): boolean {
  if (isEnvPinConfigured()) {
    return verifyEnvPin(inputPin);
  }
  if (!fallbackState.adminPinHash) return false;
  return verifyPinScrypt(inputPin.trim(), fallbackState.adminPinHash);
}

export async function updateServerAdminPin(
  newPin: string,
  actor: ActorContext
): Promise<{ ok: boolean; error?: string }> {
  if (isEnvPinConfigured()) {
    return {
      ok: false,
      error: 'รหัส PIN ถูกควบคุมโดย SUPER_ADMIN_PIN บนเซิร์ฟเวอร์',
    };
  }
  const cleanPin = newPin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    return { ok: false, error: 'รหัส PIN ต้องมี 4–32 ตัวอักษร' };
  }
  fallbackState.adminPinHash = hashPinScrypt(cleanPin);
  persistFallbackState();
  await appendAuditLog({
    actor,
    actionType: 'STOREFRONT_UPDATED',
    targetType: 'commercial_config',
    targetId: COMMERCIAL_CONFIG_ID,
    summaryTh: 'อัปเดตรหัส PIN สำรองสำหรับ Super Admin เรียบร้อย',
  });
  return { ok: true };
}

export async function updateCommercialConfig(
  patch: Partial<EnterpriseCommercialConfig> & { resetAllSeats?: boolean },
  actor: ActorContext
): Promise<EnterpriseCommercialConfig> {
  const nowIso = new Date().toISOString();
  const current = await getCommercialConfig();
  const nextAdminEmails = patch.adminEmails
    ? Array.from(
        new Set([
          PRIMARY_SUPER_ADMIN_EMAIL,
          ...patch.adminEmails.map(normalizeEmail).filter(Boolean),
        ])
      )
    : current.adminEmails;

  const nextBaseSeats =
    patch.baseMaxSeats !== undefined
      ? Math.max(1, Math.min(100000, Math.round(Number(patch.baseMaxSeats) || 4)))
      : current.baseMaxSeats;

  const hasPackageTiersPatch = Array.isArray(patch.packageTiers);
  const nextPackageTiers = hasPackageTiersPatch
    ? sanitizePackageTiers(patch.packageTiers)
    : sanitizePackageTiers(current.packageTiers);

  const hasHowToPlayCardsPatch = Array.isArray(patch.howToPlayCards);
  const nextHowToPlayCards = hasHowToPlayCardsPatch
    ? sanitizeHowToPlayCards(patch.howToPlayCards)
    : sanitizeHowToPlayCards(current.howToPlayCards);

  if (
    patch.promptPayTarget !== undefined ||
    patch.promptPayAccountName !== undefined
  ) {
    await updatePromptPayServerSettings({
      target: patch.promptPayTarget,
      accountName: patch.promptPayAccountName,
    });
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    const dbPatch: Record<string, unknown> = {
      id: COMMERCIAL_CONFIG_ID,
      base_max_seats: nextBaseSeats,
      enforce_global_quota:
        patch.enforceGlobalQuota !== undefined
          ? Boolean(patch.enforceGlobalQuota)
          : current.enforceGlobalQuota,
      exclude_ipad_from_quota:
        patch.excludeIpadFromQuota !== undefined
          ? Boolean(patch.excludeIpadFromQuota)
          : current.excludeIpadFromQuota,
      leader_uid:
        patch.resetAllSeats
          ? ''
          : patch.leaderUid !== undefined
          ? patch.leaderUid
          : current.leaderUid,
      admin_emails: nextAdminEmails,
      gate_headline:
        patch.gateHeadline !== undefined ? patch.gateHeadline : current.gateHeadline,
      announcement:
        patch.announcement !== undefined ? patch.announcement : current.announcement,
      contact_line:
        patch.contactLine !== undefined ? patch.contactLine : current.contactLine,
      promptpay_info:
        patch.promptPayInfo !== undefined ? patch.promptPayInfo : current.promptPayInfo,
      package_tiers: nextPackageTiers,
      updated_at: nowIso,
    };

    const { error } = await sb.from('commercial_config').upsert(dbPatch);
    if (error) throw new Error(error.message);

    if (hasHowToPlayCardsPatch) {
      const { error: mediaErr } = await sb.from('commercial_config').upsert({
        id: LANDING_MEDIA_CONFIG_ID,
        package_tiers: nextHowToPlayCards,
        updated_at: nowIso,
      });
      if (mediaErr) throw new Error(mediaErr.message);
    }

    if (patch.resetAllSeats) {
      await sb
        .from('active_seat_claims')
        .delete()
        .eq('scope_type', 'global')
        .eq('scope_id', COMMERCIAL_CONFIG_ID);
    }
  } else {
    fallbackState.config = {
      ...fallbackState.config,
      baseMaxSeats: nextBaseSeats,
      enforceGlobalQuota:
        patch.enforceGlobalQuota !== undefined
          ? Boolean(patch.enforceGlobalQuota)
          : fallbackState.config.enforceGlobalQuota,
      excludeIpadFromQuota:
        patch.excludeIpadFromQuota !== undefined
          ? Boolean(patch.excludeIpadFromQuota)
          : fallbackState.config.excludeIpadFromQuota,
      leaderUid: patch.resetAllSeats
        ? ''
        : patch.leaderUid !== undefined
        ? patch.leaderUid
        : fallbackState.config.leaderUid,
      adminEmails: nextAdminEmails,
      gateHeadline:
        patch.gateHeadline !== undefined
          ? patch.gateHeadline
          : fallbackState.config.gateHeadline,
      announcement:
        patch.announcement !== undefined
          ? patch.announcement
          : fallbackState.config.announcement,
      contactLine:
        patch.contactLine !== undefined
          ? patch.contactLine
          : fallbackState.config.contactLine,
      contactUrl:
        patch.contactUrl !== undefined
          ? patch.contactUrl
          : fallbackState.config.contactUrl,
      promptPayInfo:
        patch.promptPayInfo !== undefined
          ? patch.promptPayInfo
          : fallbackState.config.promptPayInfo,
      packageTiers: nextPackageTiers,
      howToPlayCards: nextHowToPlayCards,
      updatedAt: nowIso,
    };
    if (patch.resetAllSeats) {
      fallbackState.seatClaims = fallbackState.seatClaims.filter(
        (c) => !(c.scopeType === 'global' && c.scopeId === COMMERCIAL_CONFIG_ID)
      );
    }
    persistFallbackState();
  }

  const isQuotaAction =
    patch.baseMaxSeats !== undefined ||
    patch.enforceGlobalQuota !== undefined ||
    patch.excludeIpadFromQuota !== undefined ||
    patch.resetAllSeats;

  const actionType: AuditActionType = hasPackageTiersPatch
    ? 'PACKAGES_UPDATED'
    : isQuotaAction
    ? 'QUOTA_UPDATED'
    : 'STOREFRONT_UPDATED';

  const summaryTh = patch.resetAllSeats
    ? 'รีเซ็ตที่นั่ง Active Accounts กลางทั้งหมดเป็น 0 ที่นั่ง'
    : hasPackageTiersPatch
    ? `อัปเดตแพ็กเกจและสิทธิ์ล็อกเกม (${nextPackageTiers
        .map((t) => `${t.name}:${t.maxSeats}คน/${t.allowedGames.length}เกม`)
        .join(' · ')})`
    : isQuotaAction
    ? `อัปเดตโควตากลางเป็น ${nextBaseSeats} ที่นั่ง (บังคับใช้: ${
        (patch.enforceGlobalQuota ?? current.enforceGlobalQuota) ? 'เปิด' : 'ปิด'
      })`
    : 'อัปเดตข้อความประกาศหน้าร้าน ช่องทางติดต่อ หรือรายชื่อ Super Admin';

  await appendAuditLog({
    actor,
    actionType,
    targetType: 'commercial_config',
    targetId: COMMERCIAL_CONFIG_ID,
    summaryTh,
    metadata: {
      baseMaxSeats: nextBaseSeats,
      resetAllSeats: Boolean(patch.resetAllSeats),
      ...(hasPackageTiersPatch
        ? {
            tiers: nextPackageTiers.map((t) => ({
              id: t.id,
              maxSeats: t.maxSeats,
              gameCount: t.allowedGames.length,
              allowAllGames: Boolean(t.allowAllGames),
            })),
          }
        : {}),
    },
  });

  return getCommercialConfig();
}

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
      matches_played: Number(profile.matchesPlayed ?? existing?.matches_played ?? 0),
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

  const existing = fallbackState.users[profile.uid];
  const merged: EnterpriseUserProfile = {
    uid: profile.uid,
    accountName: profile.accountName?.trim() || existing?.accountName || 'ผู้เล่น',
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
  persistFallbackState();
  return merged;
}

function mapDbUserRow(r: Record<string, unknown>): EnterpriseUserProfile {
  return {
    uid: String(r.uid),
    accountName: String(r.account_name || 'ผู้เล่น'),
    email: r.email ? String(r.email) : undefined,
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    elo: Number(r.elo ?? 1200),
    matchesPlayed: Number(r.matches_played ?? 0),
    wins: Number(r.wins ?? 0),
    packageTier: (r.package_tier as CommercialPackageTier) || 'free_4',
    licenseCode: r.license_code ? String(r.license_code) : null,
    isSuperAdmin: Boolean(r.is_super_admin),
    isBanned: Boolean(r.is_banned),
    banReason: String(r.ban_reason || ''),
    lastSeenAt: r.last_seen_at ? String(r.last_seen_at) : undefined,
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

export async function getUserByUid(uid: string): Promise<EnterpriseUserProfile | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('users')
      .select('*')
      .eq('uid', uid)
      .maybeSingle();
    return data ? mapDbUserRow(data) : null;
  }
  return fallbackState.users[uid] || null;
}

export async function listUsersPaginated(params: {
  search?: string;
  filter?: 'all' | 'active_seat' | 'unseated' | 'vip_admin' | 'banned';
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<EnterpriseUserProfile>> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 20));
  const search = sanitizeIlikeTerm(params.search || '');
  const filter = params.filter || 'all';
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
        q = q.not('uid', 'in', `(${cfg.activeSeatUids.map((id) => `"${id.replace(/"/g, '')}"`).join(',')})`);
      }
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q
      .order('last_seen_at', { ascending: false })
      .range(from, to);

    if (error) throw new Error(error.message);
    const totalCount = Number(count || 0);
    return {
      items: (data || []).map((row) => mapDbUserRow(row as Record<string, unknown>)),
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  const lower = search.toLowerCase();
  const filtered = Object.values(fallbackState.users)
    .filter((u) => {
      const isSeated = activeSet.has(u.uid);
      const isVipOrAdmin =
        Boolean(u.isSuperAdmin) ||
        u.packageTier === 'super_admin' ||
        u.packageTier === 'vip_12' ||
        u.packageTier === 'ultra' ||
        u.packageTier === 'enterprise';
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
    .sort((a, b) =>
      (b.lastSeenAt || b.createdAt).localeCompare(a.lastSeenAt || a.createdAt)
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
  statusFilter?: 'all' | 'active' | 'inactive' | 'expired';
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<EnterpriseLicensePackage>> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 20));
  const search = sanitizeIlikeTerm(params.search || '');
  const statusFilter = params.statusFilter || 'all';
  const nowIso = new Date().toISOString();

  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from('license_packages').select('*', { count: 'exact' });
    if (search) {
      q = q.or(`code.ilike.%${search}%,label.ilike.%${search}%,notes.ilike.%${search}%`);
    }
    if (statusFilter === 'active') {
      q = q.eq('is_active', true);
    } else if (statusFilter === 'inactive') {
      q = q.eq('is_active', false);
    } else if (statusFilter === 'expired') {
      q = q.lt('expires_at', nowIso);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q
      .order('created_at', { ascending: false })
      .range(from, to);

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
  const all = await Promise.all(
    Object.keys(fallbackState.licenses).map((code) => getLicenseByCode(code))
  );
  const filtered = all
    .filter((item): item is EnterpriseLicensePackage => Boolean(item))
    .filter((lic) => {
      const isExpired = Boolean(lic.expiresAt && lic.expiresAt < nowIso);
      if (statusFilter === 'active' && (!lic.isActive || isExpired)) return false;
      if (statusFilter === 'inactive' && lic.isActive) return false;
      if (statusFilter === 'expired' && !isExpired) return false;
      if (!lower) return true;
      return (
        lic.code.toLowerCase().includes(lower) ||
        lic.label.toLowerCase().includes(lower) ||
        (lic.notes || '').toLowerCase().includes(lower)
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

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

    // Atomic serialized fallback transaction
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
    persistFallbackState();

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
      persistFallbackState();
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
    if (params.scopeType === 'license' && fallbackState.licenses[scopeId]) {
      fallbackState.licenses[scopeId].leaderUid = params.newLeaderUid;
    } else {
      fallbackState.config.leaderUid = params.newLeaderUid;
    }
    persistFallbackState();
  }

  await appendAuditLog({
    actor: params.actor,
    actionType: 'LEADER_CHANGED',
    targetType: params.scopeType,
    targetId: scopeId,
    summaryTh: `เปลี่ยนหัวหน้ากลุ่ม (${scopeId}) เป็น ${params.newLeaderUid}`,
  });
}

export async function redeemLicenseKeyAtomic(params: {
  userUid: string;
  accountName: string;
  rawCode: string;
}): Promise<{ ok: boolean; message: string; license?: EnterpriseLicensePackage }> {
  const code = normalizeLicenseCode(params.rawCode);
  if (!code) return { ok: false, message: 'กรุณากรอกรหัส License Key' };

  const lic = await getLicenseByCode(code);
  if (!lic) return { ok: false, message: `ไม่พบรหัสแพ็กเกจ "${code}" ในระบบ` };
  if (!lic.isActive) return { ok: false, message: `รหัส "${code}" ถูกปิดใช้งานแล้ว` };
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
    throw new Error('รหัส License Key ต้องมีอย่างน้อย 3 ตัวอักษร (A-Z, 0-9, -)');
  }
  const maxSeats = Math.max(1, Math.min(100000, Math.round(Number(payload.maxSeats) || 4)));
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
    persistFallbackState();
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
    delete fallbackState.licenses[code];
    fallbackState.seatClaims = fallbackState.seatClaims.filter(
      (c) => !(c.scopeType === 'license' && c.scopeId === code)
    );
    persistFallbackState();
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
  const updated = await upsertUserProfile({
    uid: targetUid,
    ...updates,
  });

  if (updates.isBanned) {
    await releaseActiveSeatAtomic({
      scopeType: 'global',
      scopeId: COMMERCIAL_CONFIG_ID,
      targetUid,
      actor,
    });
  }

  const actionType: AuditActionType =
    updates.isBanned === true
      ? 'USER_BANNED'
      : updates.isBanned === false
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
        : `อัปเดตสิทธิ์ผู้ใช้ ${updated.accountName} (Tier: ${updated.packageTier})`,
    metadata: updates as Record<string, unknown>,
  });

  return updated;
}

export async function listAuditLogsPaginated(params: {
  search?: string;
  actionType?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<AuditLogEntry>> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 25));
  const search = sanitizeIlikeTerm(params.search || '');
  const actionType = (params.actionType || 'all').trim();

  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from('admin_audit_logs').select('*', { count: 'exact' });
    if (actionType && actionType !== 'all') {
      q = q.eq('action_type', actionType);
    }
    if (search) {
      q = q.or(
        `summary_th.ilike.%${search}%,actor_email.ilike.%${search}%,target_id.ilike.%${search}%,action_type.ilike.%${search}%`
      );
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw new Error(error.message);
    const totalCount = Number(count || 0);
    return {
      items: (data || []).map((r) => ({
        id: String(r.id),
        actorUid: String(r.actor_uid || 'system'),
        actorEmail: String(r.actor_email || 'system'),
        actionType: (r.action_type as AuditActionType) || 'USER_UPDATED',
        targetType: String(r.target_type || 'system'),
        targetId: String(r.target_id || ''),
        summaryTh: String(r.summary_th || ''),
        metadata: (r.metadata as Record<string, unknown>) || {},
        createdAt: String(r.created_at || new Date().toISOString()),
      })),
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  const lower = search.toLowerCase();
  const filtered = fallbackState.auditLogs.filter((entry) => {
    if (actionType && actionType !== 'all' && entry.actionType !== actionType) {
      return false;
    }
    if (!lower) return true;
    return (
      entry.summaryTh.toLowerCase().includes(lower) ||
      entry.actorEmail.toLowerCase().includes(lower) ||
      entry.targetId.toLowerCase().includes(lower) ||
      entry.actionType.toLowerCase().includes(lower)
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
