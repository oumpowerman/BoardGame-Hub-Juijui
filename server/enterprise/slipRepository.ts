import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { parsePromptPayTarget } from '../../src/utils/promptpayQr.ts';
import { PaginatedResult } from './types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type PaidCoreTierId = 'pro' | 'ultra' | 'enterprise';

export interface SlipOkServerSettings {
  enabled: boolean;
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
    fs.mkdirSync(explicitDir, { recursive: true });
    return path.resolve(explicitDir, '.enterprise-slips.json');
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
  return path.resolve(__dirname, '../../.enterprise-slips.json');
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
      enabled: false,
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
    // Ignore write failures in read-only environments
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

export function getPromptPayServerSettings(): PromptPayServerSettings {
  return { ...slipStore.promptPay };
}

export function updatePromptPayServerSettings(patch: {
  target?: string;
  accountName?: string;
}): PromptPayServerSettings {
  const nowIso = new Date().toISOString();
  if (patch.target !== undefined) {
    const trimmed = String(patch.target || '').trim();
    if (!trimmed) {
      slipStore.promptPay.target = '';
    } else {
      const parsed = parsePromptPayTarget(trimmed);
      if (!parsed) {
        throw new Error(
          'เลขพร้อมเพย์ไม่ถูกต้อง กรุณากรอกเบอร์มือถือ 10 หลัก, เลขบัตร 13 หลัก หรือ e-Wallet 15 หลัก'
        );
      }
      slipStore.promptPay.target = parsed.normalized;
    }
  }
  if (patch.accountName !== undefined) {
    slipStore.promptPay.accountName = String(patch.accountName || '')
      .trim()
      .slice(0, 80);
  }
  slipStore.promptPay.updatedAt = nowIso;
  persistSlipStore();
  return getPromptPayServerSettings();
}

export function getEffectiveSlipOkCredentials(): {
  enabled: boolean;
  branchId: string;
  apiKey: string;
  managedByEnv: boolean;
  isConfigured: boolean;
} {
  const envBranch = (process.env.SLIPOK_BRANCH_ID || '').trim();
  const envKey = (process.env.SLIPOK_API_KEY || '').trim();
  if (envBranch && envKey) {
    return {
      enabled: slipStore.slipOk.updatedAt ? slipStore.slipOk.enabled : true,
      branchId: envBranch,
      apiKey: envKey,
      managedByEnv: true,
      isConfigured: true,
    };
  }
  const branchId = slipStore.slipOk.branchId.trim();
  const apiKey = slipStore.slipOk.apiKey.trim();
  const isConfigured = Boolean(branchId && apiKey);
  return {
    enabled: Boolean(slipStore.slipOk.enabled && isConfigured),
    branchId,
    apiKey,
    managedByEnv: false,
    isConfigured,
  };
}

export function getPublicSlipOkAdminView(): PublicSlipOkAdminView {
  const effective = getEffectiveSlipOkCredentials();
  return {
    enabled: effective.enabled,
    branchId: effective.branchId,
    hasApiKey: Boolean(effective.apiKey),
    maskedApiKey: maskSecretKey(effective.apiKey),
    managedByEnv: effective.managedByEnv,
    isConfigured: effective.isConfigured,
    updatedAt: slipStore.slipOk.updatedAt,
  };
}

export function updateSlipOkServerSettings(patch: {
  enabled?: boolean;
  branchId?: string;
  apiKey?: string;
}): PublicSlipOkAdminView {
  const nowIso = new Date().toISOString();
  const envBranch = (process.env.SLIPOK_BRANCH_ID || '').trim();
  const envKey = (process.env.SLIPOK_API_KEY || '').trim();

  if (patch.branchId !== undefined && !(envBranch && envKey)) {
    slipStore.slipOk.branchId = String(patch.branchId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);
  }
  if (patch.apiKey !== undefined && !(envBranch && envKey)) {
    const cleanKey = String(patch.apiKey || '').trim().slice(0, 256);
    if (cleanKey.length > 0) {
      slipStore.slipOk.apiKey = cleanKey;
    }
  }
  if (typeof patch.enabled === 'boolean') {
    slipStore.slipOk.enabled = patch.enabled;
  } else if (patch.apiKey && patch.apiKey.trim().length > 0) {
    slipStore.slipOk.enabled = true;
  }

  slipStore.slipOk.updatedAt = nowIso;
  persistSlipStore();
  return getPublicSlipOkAdminView();
}

export function isSlipOkReadyForPublicPayments(): boolean {
  const effective = getEffectiveSlipOkCredentials();
  return Boolean(effective.enabled && effective.branchId && effective.apiKey);
}

export function normalizeTransRef(raw: string | null | undefined): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function isTransRefAlreadyUsed(rawTransRef: string): boolean {
  const clean = normalizeTransRef(rawTransRef);
  if (!clean) return false;
  return slipStore.slips.some((s) => normalizeTransRef(s.transRef) === clean);
}

export function recordVerifiedSlip(
  input: Omit<VerifiedSlipRecord, 'id' | 'status' | 'createdAt'>
): VerifiedSlipRecord {
  const cleanRef = normalizeTransRef(input.transRef);
  if (!cleanRef) {
    throw new Error('ไม่พบเลขอ้างอิงธุรกรรม (transRef) ในสลิป');
  }
  if (isTransRefAlreadyUsed(cleanRef)) {
    throw new Error('สลิปนี้ถูกใช้งานเปิดสิทธิ์แพ็กเกจไปแล้ว');
  }
  const entry: VerifiedSlipRecord = {
    ...input,
    id: `slip_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    transRef: cleanRef,
    status: 'verified',
    createdAt: new Date().toISOString(),
  };
  slipStore.slips = [entry, ...slipStore.slips];
  persistSlipStore();
  return entry;
}

export function listVerifiedSlipsPaginated(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): PaginatedResult<VerifiedSlipRecord> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(50, Number(params.pageSize) || 15));
  const search = String(params.search || '').trim().toLowerCase();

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

function mapSlipOkErrorCodeToThai(code: string | undefined, fallback?: string): string {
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
  const creds = getEffectiveSlipOkCredentials();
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
      message: 'ไม่สามารถเชื่อมต่อระบบตรวจสลิป SlipOK ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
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

  if (isTransRefAlreadyUsed(transRef)) {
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
