import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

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
  return path.resolve(process.cwd(), 'server', 'enterprise', 'payments');
}

export type PaidCoreTierId = 'pro' | 'ultra' | 'enterprise';

export interface SlipOkServerSettings {
  enabled: boolean | null;
  branchId: string;
  apiKey: string;
  updatedAt: string;
}

export interface PromptPayServerSettings {
  target: string;
  accountName: string;
  updatedAt: string;
}

export interface PublicSlipOkAdminView {
  enabled: boolean;
  branchId: string;
  hasApiKey: boolean;
  maskedApiKey: string;
  managedByEnv: boolean;
  isConfigured: boolean;
  updatedAt: string;
}

export interface VerifiedSlipRecord {
  id: string;
  transRef: string;
  tierId: PaidCoreTierId;
  tierName: string;
  expectedAmount: number;
  verifiedAmount: number;
  sendingBank: string;
  receivingBank: string;
  senderName: string;
  receiverName: string;
  transDate: string;
  transTime: string;
  issuedLicenseCode: string;
  status: 'verified';
  createdAt: string;
}

export interface SlipStoreFile {
  promptPay: PromptPayServerSettings;
  slipOk: SlipOkServerSettings;
  slips: VerifiedSlipRecord[];
}

export interface SlipOkVerifyApiResult {
  ok: boolean;
  errorCode?: string;
  message?: string;
  transRef?: string;
  verifiedAmount?: number;
  sendingBank?: string;
  receivingBank?: string;
  senderName?: string;
  receiverName?: string;
  transDate?: string;
  transTime?: string;
}

export function normalizeTransRef(raw: string | null | undefined): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function resolveSlipStorePath(): string {
  const explicitDir = (process.env.ENTERPRISE_DATA_DIR || '').trim();
  if (explicitDir) {
    try {
      fs.mkdirSync(explicitDir, { recursive: true });
      return path.resolve(explicitDir, '.enterprise-slips.json');
    } catch {
      // Fallback to tmpdir below
    }
  }
  const isNodeTest =
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.includes('--test') ||
    process.argv.includes('--test');
  if (isNodeTest) {
    const tmpDir = path.join(os.tmpdir(), `tabletop-nexus-test-${process.pid}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, '.enterprise-slips.json');
  }
  if (process.env.VERCEL === '1' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'tabletop-nexus-slips.json');
  }
  return path.resolve(resolveCurrentDir(), '../../../.enterprise-slips.json');
}

const SLIP_STORE_FILE = resolveSlipStorePath();

export function createEmptySlipStore(): SlipStoreFile {
  const nowIso = new Date().toISOString();
  return {
    promptPay: {
      target: '',
      accountName: '',
      updatedAt: nowIso,
    },
    slipOk: {
      enabled: null,
      branchId: '',
      apiKey: '',
      updatedAt: nowIso,
    },
    slips: [],
  };
}

function loadSlipStore(): SlipStoreFile {
  try {
    if (fs.existsSync(SLIP_STORE_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(SLIP_STORE_FILE, 'utf8')
      ) as Partial<SlipStoreFile>;
      const base = createEmptySlipStore();
      return {
        promptPay: {
          ...base.promptPay,
          ...(parsed.promptPay || {}),
        },
        slipOk: {
          ...base.slipOk,
          ...(parsed.slipOk || {}),
          enabled:
            typeof parsed.slipOk?.enabled === 'boolean'
              ? parsed.slipOk.enabled
              : null,
        },
        slips: Array.isArray(parsed.slips) ? parsed.slips : [],
      };
    }
  } catch {
    // Fallback to clean empty store
  }
  return createEmptySlipStore();
}

let slipStore: SlipStoreFile = loadSlipStore();

export function getSlipStore(): SlipStoreFile {
  return slipStore;
}

export function persistSlipStore(): void {
  try {
    const dir = path.dirname(SLIP_STORE_FILE);
    fs.mkdirSync(dir, { recursive: true });
    const tmpFile = `${SLIP_STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(slipStore, null, 2), 'utf8');
    fs.renameSync(tmpFile, SLIP_STORE_FILE);
  } catch {
    // Ignore write failures in read-only serverless environments
  }
}

export function resetSlipStoreInternal(): void {
  slipStore = createEmptySlipStore();
  slipRateLimitBuckets.clear();
  persistSlipStore();
}

// Per-transRef in-memory lock for local fallback (never blocks unrelated buyers)
const transRefLocks = new Map<string, Promise<void>>();

export async function withTransRefLock<T>(
  rawTransRef: string,
  fn: () => Promise<T>
): Promise<T> {
  const key = normalizeTransRef(rawTransRef) || '__default__';
  const previous = transRefLocks.get(key) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  transRefLocks.set(key, chained);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (transRefLocks.get(key) === chained) {
      transRefLocks.delete(key);
    }
  }
}

/**
 * @deprecated Kept for backwards compatibility. SlipOK API verification now runs
 * concurrently without blocking unrelated buyers; duplicate prevention is enforced
 * atomically by DB unique constraint on `verified_slips.trans_ref`.
 */
export async function withSlipVerifyLock<T>(fn: () => Promise<T>): Promise<T> {
  return fn();
}

// Sliding-window rate limiter: max 5 slip verify attempts per 60s per user/IP
const SLIP_RATE_LIMIT_MAX_ATTEMPTS = 5;
const SLIP_RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_RATE_LIMIT_BUCKETS = 10_000;
const slipRateLimitBuckets = new Map<string, number[]>();

export interface SlipRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkSlipVerifyRateLimit(
  rawKey: string,
  nowMs: number = Date.now()
): SlipRateLimitResult {
  const key = String(rawKey || 'anonymous').trim().slice(0, 128) || 'anonymous';
  const cutoff = nowMs - SLIP_RATE_LIMIT_WINDOW_MS;

  if (
    slipRateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS &&
    !slipRateLimitBuckets.has(key)
  ) {
    for (const [k, timestamps] of slipRateLimitBuckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        slipRateLimitBuckets.delete(k);
      } else {
        slipRateLimitBuckets.set(k, fresh);
      }
      if (slipRateLimitBuckets.size < MAX_RATE_LIMIT_BUCKETS) break;
    }
    if (slipRateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
      const oldestKey = slipRateLimitBuckets.keys().next().value;
      if (oldestKey !== undefined) slipRateLimitBuckets.delete(oldestKey);
    }
  }

  const existing = (slipRateLimitBuckets.get(key) || []).filter(
    (ts) => ts > cutoff
  );
  if (existing.length >= SLIP_RATE_LIMIT_MAX_ATTEMPTS) {
    slipRateLimitBuckets.set(key, existing);
    const oldestInWindow = existing[0] || nowMs;
    const retryAfterMs = Math.max(
      1000,
      oldestInWindow + SLIP_RATE_LIMIT_WINDOW_MS - nowMs
    );
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  existing.push(nowMs);
  slipRateLimitBuckets.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, SLIP_RATE_LIMIT_MAX_ATTEMPTS - existing.length),
    retryAfterSeconds: 0,
  };
}

export function resetSlipRateLimitForTests(): void {
  slipRateLimitBuckets.clear();
}

export function maskSecretKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function sanitizeSlipIlikeTerm(raw: string): string {
  return raw.trim().replace(/[%,()*]/g, '').slice(0, 80);
}

export function isMissingV3SchemaError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return (
    code === '42703' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('verified_slips') ||
    msg.includes('promptpay_target') ||
    msg.includes('slipok_')
  );
}
