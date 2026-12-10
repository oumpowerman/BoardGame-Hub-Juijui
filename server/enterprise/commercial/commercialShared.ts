import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { getSupabaseAdmin } from '../supabaseClient.ts';
import {
  type ActorContext,
  type AuditActionType,
  type AuditLogEntry,
  type CommercialPackageTier,
  type EnterpriseCommercialConfig,
  type EnterpriseLicensePackage,
  type EnterpriseUserProfile,
  PRIMARY_SUPER_ADMIN_EMAIL,
  type PaginatedResult,
  buildDefaultCommercialConfig,
  normalizeEmail,
  sanitizePackageTiers,
} from '../types.ts';
import { sanitizeHowToPlayCards } from '../../../src/utils/howToPlayMedia.ts';

function resolveCurrentDir(): string {
  try {
    if (
      typeof import.meta?.url === 'string' &&
      import.meta.url.startsWith('file:')
    ) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // Ignore when bundled as CJS (e.g. Vercel @vercel/node)
  }
  return path.resolve(process.cwd(), 'server', 'enterprise', 'commercial');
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
  return path.resolve(
    resolveCurrentDir(),
    '../../../.enterprise-commercial.json'
  );
}

const FALLBACK_FILE = resolveCommercialFallbackFile();

export interface SeatClaimRecord {
  scopeType: 'global' | 'license';
  scopeId: string;
  userUid: string;
  accountName: string;
  isLeader: boolean;
  claimedAt: string;
}

export interface FallbackCommercialState {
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
              ...(parsed.config?.adminEmails || [])
                .map(normalizeEmail)
                .filter(Boolean),
            ])
          ),
        },
        adminPinHash:
          typeof parsed.adminPinHash === 'string' ? parsed.adminPinHash : '',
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

const fallbackState: FallbackCommercialState = loadFallbackState();
let fallbackPersistTimer: ReturnType<typeof setTimeout> | null = null;

let commercialConfigCache: {
  data: EnterpriseCommercialConfig;
  expiresAt: number;
} | null = null;

export function getCommercialFallbackState(): FallbackCommercialState {
  return fallbackState;
}

export function getCommercialConfigCache() {
  return commercialConfigCache;
}

export function setCommercialConfigCache(
  data: EnterpriseCommercialConfig,
  ttlMs = 5000
): void {
  commercialConfigCache = { data, expiresAt: Date.now() + ttlMs };
}

export function invalidateCommercialConfigCache(): void {
  commercialConfigCache = null;
}

export function persistCommercialFallbackState(): void {
  invalidateCommercialConfigCache();
  const isNodeTest =
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.includes('--test') ||
    process.argv.includes('--test');
  if (isNodeTest) {
    try {
      fs.writeFileSync(
        FALLBACK_FILE,
        JSON.stringify(fallbackState, null, 2),
        'utf8'
      );
    } catch {
      // Ignore in read-only runtimes
    }
    return;
  }
  if (fallbackPersistTimer) {
    clearTimeout(fallbackPersistTimer);
  }
  fallbackPersistTimer = setTimeout(() => {
    fallbackPersistTimer = null;
    void fs.promises
      .writeFile(FALLBACK_FILE, JSON.stringify(fallbackState, null, 2), 'utf8')
      .catch(() => {
        // Ignore in read-only runtimes
      });
  }, 150);
}

// Per-scope async mutex to guarantee ACID-like serial execution for concurrent seat claims
const scopeLocks = new Map<string, Promise<unknown>>();

export async function withScopeLock<T>(
  key: string,
  fn: () => Promise<T>
): Promise<T> {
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

export function sanitizeCommercialIlikeTerm(raw: string): string {
  return raw.trim().replace(/[%,()*]/g, '').slice(0, 80);
}

export function mapSeatClaimsToConfigFields(
  claims: SeatClaimRecord[],
  leaderUid: string
): {
  uids: string[];
  names: Record<string, string>;
  effectiveLeader: string;
} {
  const ordered = [...claims].sort((a, b) =>
    a.claimedAt.localeCompare(b.claimedAt)
  );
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

export function mapDbUserRow(r: Record<string, unknown>): EnterpriseUserProfile {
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
  persistCommercialFallbackState();
  return entry;
}

export async function listAuditLogsPaginated(params: {
  search?: string;
  actionType?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<AuditLogEntry>> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(100, Number(params.pageSize) || 25));
  const search = sanitizeCommercialIlikeTerm(params.search || '');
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
