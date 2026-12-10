import { parsePromptPayTarget } from '../../../src/utils/promptpayQr.ts';
import { getSupabaseAdmin } from '../supabaseClient.ts';
import { COMMERCIAL_CONFIG_ID } from '../types.ts';
import {
  getSlipStore,
  isMissingV3SchemaError,
  maskSecretKey,
  persistSlipStore,
  type PromptPayServerSettings,
  type PublicSlipOkAdminView,
} from './slipTypesAndStore.ts';

const SLIP_SETTINGS_CACHE_TTL_MS = 5_000;

let cachedPromptPaySettings: {
  value: PromptPayServerSettings;
  fetchedAt: number;
} | null = null;

let cachedSlipOkCreds: {
  value: {
    enabled: boolean;
    branchId: string;
    apiKey: string;
    managedByEnv: boolean;
    isConfigured: boolean;
    updatedAt: string;
  };
  fetchedAt: number;
} | null = null;

let cachedV3Ready: { ready: boolean; checkedAt: number } | null = null;

export function invalidateSlipSettingsCache(): void {
  cachedPromptPaySettings = null;
  cachedSlipOkCreds = null;
}

export async function checkSupabaseV3SlipSchemaReady(
  force = false
): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (!sb) return false;
  if (
    !force &&
    cachedV3Ready &&
    Date.now() - cachedV3Ready.checkedAt < 20_000
  ) {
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

export async function getPromptPayServerSettings(
  forceFresh = false
): Promise<PromptPayServerSettings> {
  if (
    !forceFresh &&
    cachedPromptPaySettings &&
    Date.now() - cachedPromptPaySettings.fetchedAt < SLIP_SETTINGS_CACHE_TTL_MS
  ) {
    return { ...cachedPromptPaySettings.value };
  }
  const slipStore = getSlipStore();
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from('commercial_config')
      .select('promptpay_target, promptpay_account_name, updated_at')
      .eq('id', COMMERCIAL_CONFIG_ID)
      .maybeSingle();
    if (!error && data) {
      const result: PromptPayServerSettings = {
        target: String(data.promptpay_target || ''),
        accountName: String(data.promptpay_account_name || ''),
        updatedAt: String(data.updated_at || slipStore.promptPay.updatedAt),
      };
      cachedPromptPaySettings = { value: result, fetchedAt: Date.now() };
      return { ...result };
    }
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }
  const fallback = { ...slipStore.promptPay };
  cachedPromptPaySettings = { value: fallback, fetchedAt: Date.now() };
  return { ...fallback };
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

  const slipStore = getSlipStore();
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

  invalidateSlipSettingsCache();
  return { ...slipStore.promptPay };
}

export async function getEffectiveSlipOkCredentials(
  forceFresh = false
): Promise<{
  enabled: boolean;
  branchId: string;
  apiKey: string;
  managedByEnv: boolean;
  isConfigured: boolean;
  updatedAt: string;
}> {
  if (
    !forceFresh &&
    cachedSlipOkCreds &&
    Date.now() - cachedSlipOkCreds.fetchedAt < SLIP_SETTINGS_CACHE_TTL_MS
  ) {
    return { ...cachedSlipOkCreds.value };
  }

  const slipStore = getSlipStore();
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
    const result = {
      enabled,
      branchId: envBranch,
      apiKey: envKey,
      managedByEnv: true,
      isConfigured: true,
      updatedAt,
    };
    cachedSlipOkCreds = { value: result, fetchedAt: Date.now() };
    return { ...result };
  }

  const isConfigured = Boolean(storedBranch && storedApiKey);
  const result = {
    enabled: Boolean(storedEnabled === true && isConfigured),
    branchId: storedBranch,
    apiKey: storedApiKey,
    managedByEnv: false,
    isConfigured,
    updatedAt,
  };
  cachedSlipOkCreds = { value: result, fetchedAt: Date.now() };
  return { ...result };
}

export async function getPublicSlipOkAdminView(): Promise<PublicSlipOkAdminView> {
  const effective = await getEffectiveSlipOkCredentials(true);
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
  let nextBranchId = current.branchId;
  let nextApiKey = current.apiKey;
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

  const slipStore = getSlipStore();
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

  invalidateSlipSettingsCache();
  return getPublicSlipOkAdminView();
}

export async function isSlipOkReadyForPublicPayments(): Promise<boolean> {
  const effective = await getEffectiveSlipOkCredentials();
  return Boolean(effective.enabled && effective.branchId && effective.apiKey);
}
