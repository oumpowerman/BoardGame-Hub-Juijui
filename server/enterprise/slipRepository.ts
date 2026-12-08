import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { parsePromptPayTarget } from '../../src/utils/promptpayQr.ts';
import { getSupabaseAdmin } from './supabaseClient.ts';
import { COMMERCIAL_CONFIG_ID, type PaginatedResult } from './types.ts';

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

interface SlipStoreFile {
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
  return path.resolve(resolveCurrentDir(), '../../.enterprise-slips.json');
}

const SLIP_STORE_FILE = resolveSlipStorePath();

function createEmptyStore(): SlipStoreFile {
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
      const base = createEmptyStore();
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
  return createEmptyStore();
}

let slipStore: SlipStoreFile = loadSlipStore();
let slipVerifyMutex: Promise<void> = Promise.resolve();

function persistSlipStore(): void {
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

export async function withSlipVerifyLock<T>(fn: () => Promise<T>): Promise<T> {
  const previous = slipVerifyMutex;
  let release!: () => void;
  slipVerifyMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function resetSlipStoreForTests(): void {
  slipStore = createEmptyStore();
  persistSlipStore();
}

function maskSecretKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

function sanitizeIlikeTerm(raw: string): string {
  return raw.trim().replace(/[%,()*]/g, '').slice(0, 80);
}

function isMissingV3SchemaError(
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

let cachedV3Ready: { ready: boolean; checkedAt: number } | null = null;

export async function checkSupabaseV3SlipSchemaReady(
  force = false
): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (!sb) return false;
  if (!force && cachedV3Ready && Date.now() - cachedV3Ready.checkedAt < 20_000) {
    return cachedV3Ready.ready;
  }
  const [cfgRes, slipsRes] = await Promise.all([
    sb
      .from('commercial_config')
      .select('id, promptpay_target, slipok_enabled')
      .eq('id', COMMERCIAL_CONFIG_ID)
      .limit(1),
    sb.from('verified_slips').select('id').limit(1),
  ]);
  const ready = !cfgRes.error && !slipsRes.error;
  cachedV3Ready = { ready, checkedAt: Date.now() };
  return ready;
}

export async function getPromptPayServerSettings(): Promise<PromptPayServerSettings> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from('commercial_config')
      .select('promptpay_target, promptpay_account_name, updated_at')
      .eq('id', COMMERCIAL_CONFIG_ID)
      .maybeSingle();
    if (!error && data) {
      return {
        target: String(data.promptpay_target || ''),
        accountName: String(data.promptpay_account_name || ''),
        updatedAt: String(data.updated_at || slipStore.promptPay.updatedAt),
      };
    }
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  return { ...slipStore.promptPay };
}

export async function updatePromptPayServerSettings(patch: {
  target?: string;
  accountName?: string;
}): Promise<PromptPayServerSettings> {
  const nowIso = new Date().toISOString();
  const current = await getPromptPayServerSettings();
  let nextTarget = current.target;
  let nextAccountName = current.accountName;

  if (patch.target !== undefined) {
    const trimmed = String(patch.target || '').trim();
    if (!trimmed) {
      nextTarget = '';
    } else {
      const parsed = parsePromptPayTarget(trimmed);
      if (!parsed) {
        throw new Error(
          'เลขพร้อมเพย์ไม่ถูกต้อง กรุณากรอกเบอร์มือถือ 10 หลัก, เลขบัตร 13 หลัก หรือ e-Wallet 15 หลัก'
        );
      }
      nextTarget = parsed.normalized;
    }
  }
  if (patch.accountName !== undefined) {
    nextAccountName = String(patch.accountName || '').trim().slice(0, 80);
  }

  slipStore.promptPay = {
    target: nextTarget,
    accountName: nextAccountName,
    updatedAt: nowIso,
  };
  persistSlipStore();

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from('commercial_config').upsert({
      id: COMMERCIAL_CONFIG_ID,
      promptpay_target: nextTarget,
      promptpay_account_name: nextAccountName,
      updated_at: nowIso,
    });
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  return { ...slipStore.promptPay };
}

export async function getEffectiveSlipOkCredentials(): Promise<{
  enabled: boolean;
  branchId: string;
  apiKey: string;
  managedByEnv: boolean;
  isConfigured: boolean;
  updatedAt: string;
}> {
  const envBranch = (process.env.SLIPOK_BRANCH_ID || '').trim();
  const envKey = (process.env.SLIPOK_API_KEY || '').trim();
  const hasEnvCreds = Boolean(envBranch && envKey);

  let storedEnabled: boolean | null = slipStore.slipOk.enabled;
  let storedBranch = slipStore.slipOk.branchId.trim();
  let storedApiKey = slipStore.slipOk.apiKey.trim();
  let updatedAt = slipStore.slipOk.updatedAt;

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from('commercial_config')
      .select('slipok_enabled, slipok_branch_id, slipok_api_key, updated_at')
      .eq('id', COMMERCIAL_CONFIG_ID)
      .maybeSingle();
    if (!error && data) {
      storedEnabled =
        typeof data.slipok_enabled === 'boolean' ? data.slipok_enabled : null;
      storedBranch = String(data.slipok_branch_id || '').trim();
      storedApiKey = String(data.slipok_api_key || '').trim();
      updatedAt = String(data.updated_at || updatedAt);
    } else if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  if (hasEnvCreds) {
    const envDisabledExplicitly =
      String(process.env.SLIPOK_ENABLED || '').toLowerCase() === 'false';
    const enabled =
      storedEnabled !== null ? storedEnabled : !envDisabledExplicitly;
    return {
      enabled,
      branchId: envBranch,
      apiKey: envKey,
      managedByEnv: true,
      isConfigured: true,
      updatedAt,
    };
  }

  const isConfigured = Boolean(storedBranch && storedApiKey);
  return {
    enabled: Boolean(storedEnabled === true && isConfigured),
    branchId: storedBranch,
    apiKey: storedApiKey,
    managedByEnv: false,
    isConfigured,
    updatedAt,
  };
}

export async function getPublicSlipOkAdminView(): Promise<PublicSlipOkAdminView> {
  const effective = await getEffectiveSlipOkCredentials();
  return {
    enabled: effective.enabled,
    branchId: effective.branchId,
    hasApiKey: Boolean(effective.apiKey),
    maskedApiKey: maskSecretKey(effective.apiKey),
    managedByEnv: effective.managedByEnv,
    isConfigured: effective.isConfigured,
    updatedAt: effective.updatedAt,
  };
}

export async function updateSlipOkServerSettings(patch: {
  enabled?: boolean;
  branchId?: string;
  apiKey?: string;
}): Promise<PublicSlipOkAdminView> {
  const nowIso = new Date().toISOString();
  const envBranch = (process.env.SLIPOK_BRANCH_ID || '').trim();
  const envKey = (process.env.SLIPOK_API_KEY || '').trim();
  const managedByEnv = Boolean(envBranch && envKey);

  const current = await getEffectiveSlipOkCredentials();
  let nextBranchId = managedByEnv ? current.branchId : current.branchId;
  let nextApiKey = managedByEnv ? current.apiKey : current.apiKey;
  let nextEnabled: boolean | null =
    typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled;

  if (!managedByEnv && patch.branchId !== undefined) {
    nextBranchId = String(patch.branchId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);
  }
  if (!managedByEnv && patch.apiKey !== undefined) {
    const cleanKey = String(patch.apiKey || '').trim().slice(0, 256);
    if (cleanKey.length > 0) {
      nextApiKey = cleanKey;
      if (patch.enabled === undefined) {
        nextEnabled = true;
      }
    }
  }

  slipStore.slipOk = {
    enabled: nextEnabled,
    branchId: managedByEnv ? slipStore.slipOk.branchId : nextBranchId,
    apiKey: managedByEnv ? slipStore.slipOk.apiKey : nextApiKey,
    updatedAt: nowIso,
  };
  persistSlipStore();

  const sb = getSupabaseAdmin();
  if (sb) {
    const dbPatch: Record<string, unknown> = {
      id: COMMERCIAL_CONFIG_ID,
      slipok_enabled: nextEnabled,
      updated_at: nowIso,
    };
    if (!managedByEnv) {
      dbPatch.slipok_branch_id = nextBranchId;
      dbPatch.slipok_api_key = nextApiKey;
    }
    const { error } = await sb.from('commercial_config').upsert(dbPatch);
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  return getPublicSlipOkAdminView();
}

export async function isSlipOkReadyForPublicPayments(): Promise<boolean> {
  const effective = await getEffectiveSlipOkCredentials();
  return Boolean(effective.enabled && effective.branchId && effective.apiKey);
}

export function normalizeTransRef(raw: string | null | undefined): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function mapDbSlipRow(row: Record<string, unknown>): VerifiedSlipRecord {
  return {
    id: String(row.id),
    transRef: String(row.trans_ref),
    tierId: (String(row.tier_id) as PaidCoreTierId) || 'pro',
    tierName: String(row.tier_name || ''),
    expectedAmount: Number(row.expected_amount || 0),
    verifiedAmount: Number(row.verified_amount || 0),
    sendingBank: String(row.sending_bank || ''),
    receivingBank: String(row.receiving_bank || ''),
    senderName: String(row.sender_name || ''),
    receiverName: String(row.receiver_name || ''),
    transDate: String(row.trans_date || ''),
    transTime: String(row.trans_time || ''),
    issuedLicenseCode: String(row.issued_license_code || ''),
    status: 'verified',
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function isTransRefAlreadyUsed(rawTransRef: string): Promise<boolean> {
  const clean = normalizeTransRef(rawTransRef);
  if (!clean) return false;

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from('verified_slips')
      .select('id')
      .eq('trans_ref', clean)
      .limit(1);
    if (!error) {
      return Array.isArray(data) && data.length > 0;
    }
    if (!isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  return slipStore.slips.some((s) => normalizeTransRef(s.transRef) === clean);
}

export async function recordVerifiedSlip(
  input: Omit<VerifiedSlipRecord, 'id' | 'status' | 'createdAt'>
): Promise<VerifiedSlipRecord> {
  const cleanRef = normalizeTransRef(input.transRef);
  if (!cleanRef) {
    throw new Error('ไม่พบเลขอ้างอิงธุรกรรม (transRef) ในสลิป');
  }
  if (await isTransRefAlreadyUsed(cleanRef)) {
    throw new Error('สลิปนี้ถูกใช้งานเปิดสิทธิ์แพ็กเกจไปแล้ว');
  }

  const entry: VerifiedSlipRecord = {
    ...input,
    id: `slip_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    transRef: cleanRef,
    status: 'verified',
    createdAt: new Date().toISOString(),
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from('verified_slips')
      .insert({
        id: entry.id,
        trans_ref: entry.transRef,
        tier_id: entry.tierId,
        tier_name: entry.tierName,
        expected_amount: entry.expectedAmount,
        verified_amount: entry.verifiedAmount,
        sending_bank: entry.sendingBank,
        receiving_bank: entry.receivingBank,
        sender_name: entry.senderName,
        receiver_name: entry.receiverName,
        trans_date: entry.transDate,
        trans_time: entry.transTime,
        issued_license_code: entry.issuedLicenseCode,
        status: 'verified',
        created_at: entry.createdAt,
      })
      .select('*')
      .maybeSingle();

    if (!error && data) {
      return mapDbSlipRow(data as Record<string, unknown>);
    }
    if (error?.code === '23505') {
      throw new Error('สลิปนี้ถูกใช้งานเปิดสิทธิ์แพ็กเกจไปแล้ว');
    }
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  slipStore.slips = [entry, ...slipStore.slips];
  persistSlipStore();
  return entry;
}

export async function listVerifiedSlipsPaginated(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<VerifiedSlipRecord>> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(50, Number(params.pageSize) || 15));
  const rawSearch = sanitizeIlikeTerm(params.search || '');

  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from('verified_slips').select('*', { count: 'exact' });
    if (rawSearch) {
      q = q.or(
        `trans_ref.ilike.%${rawSearch}%,issued_license_code.ilike.%${rawSearch}%,sender_name.ilike.%${rawSearch}%,tier_name.ilike.%${rawSearch}%`
      );
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q
      .order('created_at', { ascending: false })
      .range(from, to);

    if (!error) {
      const totalCount = Number(count || 0);
      return {
        items: (data || []).map((r) => mapDbSlipRow(r as Record<string, unknown>)),
        totalCount,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      };
    }
    if (!isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  const search = rawSearch.toLowerCase();
  const filtered = slipStore.slips.filter((item) => {
    if (!search) return true;
    return (
      item.transRef.toLowerCase().includes(search) ||
      item.issuedLicenseCode.toLowerCase().includes(search) ||
      item.senderName.toLowerCase().includes(search) ||
      item.tierName.toLowerCase().includes(search)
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

export function generateAutoCouponCode(tierId: PaidCoreTierId): string {
  const prefix =
    tierId === 'enterprise' ? 'ENT' : tierId === 'ultra' ? 'ULTRA' : 'PRO';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
}

const ALLOWED_SLIP_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export function parseSlipDataUrl(
  rawDataUrl: string,
  declaredMime?: string
): { buffer: Buffer; mimeType: string; extension: string } {
  const trimmed = String(rawDataUrl || '').trim();
  if (!trimmed) {
    throw new Error('กรุณาเลือกรูปภาพสลิปโอนเงิน');
  }

  let base64Part = trimmed;
  let mime = String(declaredMime || 'image/jpeg').trim().toLowerCase();

  const dataUrlMatch = trimmed.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    mime = dataUrlMatch[1].toLowerCase();
    base64Part = dataUrlMatch[2];
  }

  if (mime === 'image/jpg') mime = 'image/jpeg';
  if (!ALLOWED_SLIP_MIMES.has(mime)) {
    throw new Error('รองรับเฉพาะไฟล์รูปสลิป JPG, PNG หรือ WEBP เท่านั้น');
  }

  const buffer = Buffer.from(base64Part, 'base64');
  if (buffer.byteLength < 128) {
    throw new Error('ไฟล์รูปสลิปไม่สมบูรณ์ กรุณาลองใหม่อีกครั้ง');
  }
  if (buffer.byteLength > 5 * 1024 * 1024) {
    throw new Error('ไฟล์รูปสลิปต้องมีขนาดไม่เกิน 5 MB');
  }

  const extension =
    mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { buffer, mimeType: mime, extension };
}

function mapSlipOkErrorCodeToThai(
  code: string | undefined,
  fallback?: string
): string {
  switch (String(code || '')) {
    case '1002':
      return 'การเชื่อมต่อ SlipOK API Key ไม่ถูกต้อง กรุณาแจ้งผู้ดูแลระบบ';
    case '1007':
      return 'ไม่พบ QR Code ในรูปสลิป หรือ QR หมดอายุ กรุณาใช้รูปสลิปจากแอปธนาคารที่คมชัด';
    case '1012':
      return 'สลิปนี้ถูกตรวจสอบซ้ำแล้วในระบบ ไม่สามารถใช้ซ้ำได้';
    case '1013':
      return 'ยอดเงินในสลิปไม่ตรงกับราคาแพ็กเกจที่เลือก';
    case '1014':
      return 'บัญชีปลายทางในสลิปไม่ตรงกับบัญชีรับเงินของร้าน';
    default:
      return fallback || 'ไม่สามารถตรวจสอบสลิปได้ กรุณาตรวจสอบรูปภาพและลองอีกครั้ง';
  }
}

export async function verifySlipImageWithSlipOk(params: {
  imageBuffer: Buffer;
  mimeType: string;
  extension: string;
  expectedAmount: number;
  fetcher?: typeof fetch;
}): Promise<SlipOkVerifyApiResult> {
  const creds = await getEffectiveSlipOkCredentials();
  if (!creds.enabled || !creds.branchId || !creds.apiKey) {
    return {
      ok: false,
      errorCode: 'SLIPOK_NOT_CONFIGURED',
      message: 'ระบบตรวจสลิปอัตโนมัติยังไม่เปิดใช้งาน กรุณาส่งสลิปทาง LINE แทน',
    };
  }

  const formData = new FormData();
  const blob = new Blob([new Uint8Array(params.imageBuffer)], {
    type: params.mimeType,
  });
  formData.append('files', blob, `slip.${params.extension}`);
  formData.append('log', 'true');
  if (params.expectedAmount > 0) {
    formData.append('amount', params.expectedAmount.toFixed(2));
  }

  const endpoint = `https://api.slipok.com/api/line/apikey/${encodeURIComponent(
    creds.branchId
  )}`;
  const doFetch = params.fetcher || fetch;

  let response: Response;
  try {
    response = await doFetch(endpoint, {
      method: 'POST',
      headers: {
        'x-authorization': creds.apiKey,
      },
      body: formData,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      message:
        'ไม่สามารถเชื่อมต่อระบบตรวจสลิป SlipOK ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
    };
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      errorCode: 'INVALID_RESPONSE',
      message: 'ได้รับข้อมูลตอบกลับไม่ถูกต้องจาก SlipOK',
    };
  }

  const rawCode = body.code !== undefined ? String(body.code) : undefined;
  const dataObj =
    body.data && typeof body.data === 'object'
      ? (body.data as Record<string, unknown>)
      : null;

  if (!response.ok || body.success === false || !dataObj || dataObj.success === false) {
    return {
      ok: false,
      errorCode: rawCode,
      message: mapSlipOkErrorCodeToThai(
        rawCode,
        typeof body.message === 'string' ? body.message : undefined
      ),
    };
  }

  const transRef = normalizeTransRef(String(dataObj.transRef || ''));
  const verifiedAmount = Number(dataObj.amount || 0);
  if (!transRef) {
    return {
      ok: false,
      errorCode: 'MISSING_TRANS_REF',
      message: 'ไม่พบเลขอ้างอิงธุรกรรมในผลตรวจสลิป',
    };
  }

  if (params.expectedAmount > 0 && verifiedAmount + 0.01 < params.expectedAmount) {
    return {
      ok: false,
      errorCode: '1013',
      message: `ยอดโอนในสลิป (${verifiedAmount.toLocaleString()} บาท) น้อยกว่าราคาแพ็กเกจ (${params.expectedAmount.toLocaleString()} บาท)`,
    };
  }

  if (await isTransRefAlreadyUsed(transRef)) {
    return {
      ok: false,
      errorCode: '1012',
      message: 'สลิปนี้ถูกใช้เปิดสิทธิ์แพ็กเกจไปแล้ว ไม่สามารถใช้ซ้ำได้',
    };
  }

  const senderObj =
    dataObj.sender && typeof dataObj.sender === 'object'
      ? (dataObj.sender as Record<string, unknown>)
      : {};
  const receiverObj =
    dataObj.receiver && typeof dataObj.receiver === 'object'
      ? (dataObj.receiver as Record<string, unknown>)
      : {};

  return {
    ok: true,
    transRef,
    verifiedAmount,
    sendingBank: String(dataObj.sendingBank || ''),
    receivingBank: String(dataObj.receivingBank || ''),
    senderName: String(senderObj.displayName || ''),
    receiverName: String(receiverObj.displayName || ''),
    transDate: String(dataObj.transDate || ''),
    transTime: String(dataObj.transTime || ''),
  };
}
