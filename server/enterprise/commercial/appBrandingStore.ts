import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  APP_ICON_VARIANTS,
  APP_ICON_VARIANT_SPECS,
  type AppBrandingPublicMeta,
  type AppBrandingStoredPayload,
  type AppIconVariant,
  DEFAULT_PWA_BACKGROUND_COLOR,
  DEFAULT_PWA_SHORT_NAME,
  DEFAULT_PWA_THEME_COLOR,
  type UpdateAppBrandingRequest,
  buildDefaultAppBrandingMeta,
  sanitizeAppBrandingPublicMeta,
  sanitizeHexColor,
  sanitizePwaShortName,
  validateExactPngBase64,
} from '../../../src/types/appBranding.ts';
import { getSupabaseAdmin } from '../supabaseClient.ts';
import { APP_BRANDING_CONFIG_ID, type ActorContext } from '../types.ts';
import {
  appendAuditLog,
  invalidateCommercialConfigCache,
} from './commercialShared.ts';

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

function resolveBrandingFallbackFile(): string {
  const explicitDir = (process.env.ENTERPRISE_DATA_DIR || '').trim();
  if (explicitDir) {
    fs.mkdirSync(explicitDir, { recursive: true });
    return path.resolve(explicitDir, '.enterprise-app-branding.json');
  }
  const isNodeTest =
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.includes('--test') ||
    process.argv.includes('--test');
  if (isNodeTest) {
    const tmpDir = path.join(os.tmpdir(), `tabletop-nexus-test-${process.pid}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, '.enterprise-app-branding.json');
  }
  if (process.env.VERCEL === '1' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'tabletop-nexus-app-branding.json');
  }
  return path.resolve(
    resolveCurrentDir(),
    '../../../.enterprise-app-branding.json'
  );
}

const BRANDING_FALLBACK_FILE = resolveBrandingFallbackFile();

function buildDefaultStoredPayload(): AppBrandingStoredPayload {
  return {
    ...buildDefaultAppBrandingMeta(),
    icons: {},
  };
}

function sanitizeStoredPayload(raw?: unknown): AppBrandingStoredPayload {
  const meta = sanitizeAppBrandingPublicMeta(raw);
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawIcons =
    src.icons && typeof src.icons === 'object'
      ? (src.icons as Record<string, unknown>)
      : {};

  const icons: Partial<Record<AppIconVariant, string>> = {};
  for (const variant of APP_ICON_VARIANTS) {
    const val = rawIcons[variant];
    if (typeof val === 'string' && val.trim().length > 0) {
      icons[variant] = val.trim();
    }
  }

  const hasAllRequiredIcons =
    Boolean(icons['64']) &&
    Boolean(icons['180']) &&
    Boolean(icons['192']) &&
    Boolean(icons['512']) &&
    Boolean(icons['maskable-512']);

  return {
    ...meta,
    hasCustomIcon: meta.hasCustomIcon && hasAllRequiredIcons,
    icons,
  };
}

let brandingCache: {
  data: AppBrandingStoredPayload;
  expiresAt: number;
} | null = null;

export function invalidateAppBrandingCache(): void {
  brandingCache = null;
}

export function toAppBrandingPublicMeta(
  stored: AppBrandingStoredPayload
): AppBrandingPublicMeta {
  return {
    hasCustomIcon: Boolean(stored.hasCustomIcon),
    iconVersion: stored.iconVersion || '',
    pwaShortName: stored.pwaShortName || DEFAULT_PWA_SHORT_NAME,
    pwaThemeColor: stored.pwaThemeColor || DEFAULT_PWA_THEME_COLOR,
    pwaBackgroundColor:
      stored.pwaBackgroundColor || DEFAULT_PWA_BACKGROUND_COLOR,
    updatedAt: stored.updatedAt || '',
  };
}

function loadFallbackBranding(): AppBrandingStoredPayload {
  try {
    if (fs.existsSync(BRANDING_FALLBACK_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(BRANDING_FALLBACK_FILE, 'utf8')
      ) as unknown;
      return sanitizeStoredPayload(parsed);
    }
  } catch {
    // Fall back to defaults
  }
  return buildDefaultStoredPayload();
}

function saveFallbackBranding(payload: AppBrandingStoredPayload): void {
  try {
    fs.writeFileSync(
      BRANDING_FALLBACK_FILE,
      JSON.stringify(payload, null, 2),
      'utf8'
    );
  } catch {
    // Ignore read-only file systems
  }
}

export async function getAppBrandingStored(
  forceRefresh = false
): Promise<AppBrandingStoredPayload> {
  const now = Date.now();
  if (!forceRefresh && brandingCache && brandingCache.expiresAt > now) {
    return brandingCache.data;
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data: row } = await sb
        .from('commercial_config')
        .select('package_tiers, updated_at')
        .eq('id', APP_BRANDING_CONFIG_ID)
        .maybeSingle();

      const stored = sanitizeStoredPayload({
        ...(row?.package_tiers && typeof row.package_tiers === 'object'
          ? (row.package_tiers as Record<string, unknown>)
          : {}),
        updatedAt:
          row?.updated_at ||
          (row?.package_tiers &&
          typeof row.package_tiers === 'object' &&
          typeof (row.package_tiers as Record<string, unknown>).updatedAt ===
            'string'
            ? (row.package_tiers as Record<string, unknown>).updatedAt
            : ''),
      });
      brandingCache = { data: stored, expiresAt: now + 5000 };
      return stored;
    } catch {
      // Fallback below if table query fails transiently
    }
  }

  const fallbackStored = loadFallbackBranding();
  brandingCache = { data: fallbackStored, expiresAt: now + 5000 };
  return fallbackStored;
}

export async function getAppBrandingPublicMeta(
  forceRefresh = false
): Promise<AppBrandingPublicMeta> {
  const stored = await getAppBrandingStored(forceRefresh);
  return toAppBrandingPublicMeta(stored);
}

export async function getCustomAppIconPngBuffer(
  variant: AppIconVariant
): Promise<{ buffer: Buffer; version: string } | null> {
  const stored = await getAppBrandingStored();
  if (!stored.hasCustomIcon) return null;
  const rawBase64 = stored.icons[variant];
  if (!rawBase64) return null;
  const spec = APP_ICON_VARIANT_SPECS[variant];
  const check = validateExactPngBase64(
    rawBase64,
    spec.width,
    spec.height,
    spec.maxBytes
  );
  if (!check.ok) return null;
  return {
    buffer: Buffer.from(check.data.cleanBase64, 'base64'),
    version: stored.iconVersion || '1',
  };
}

export async function updateAppBranding(
  input: UpdateAppBrandingRequest,
  actor: ActorContext
): Promise<AppBrandingPublicMeta> {
  const current = await getAppBrandingStored(true);
  const nowIso = new Date().toISOString();

  const nextShortName =
    input.pwaShortName !== undefined
      ? sanitizePwaShortName(input.pwaShortName, DEFAULT_PWA_SHORT_NAME)
      : current.pwaShortName;
  const nextThemeColor =
    input.pwaThemeColor !== undefined
      ? sanitizeHexColor(input.pwaThemeColor, DEFAULT_PWA_THEME_COLOR)
      : current.pwaThemeColor;
  const nextBackgroundColor =
    input.pwaBackgroundColor !== undefined
      ? sanitizeHexColor(input.pwaBackgroundColor, DEFAULT_PWA_BACKGROUND_COLOR)
      : current.pwaBackgroundColor;

  let nextHasCustomIcon = current.hasCustomIcon;
  let nextIcons: Partial<Record<AppIconVariant, string>> = { ...current.icons };
  const iconByteSummary: Record<string, number> = {};

  const incomingIcons = input.icons;
  const hasIncomingIconPayload =
    Boolean(incomingIcons) &&
    typeof incomingIcons === 'object' &&
    Object.keys(incomingIcons || {}).length > 0;

  if (hasIncomingIconPayload && incomingIcons) {
    const validatedIcons: Partial<Record<AppIconVariant, string>> = {};
    for (const variant of APP_ICON_VARIANTS) {
      const spec = APP_ICON_VARIANT_SPECS[variant];
      const raw = incomingIcons[variant];
      if (typeof raw !== 'string' || !raw.trim()) {
        throw new Error(
          `กรุณาส่งไฟล์ PNG ขนาด ${spec.width}×${spec.height} px (${variant}) ให้ครบทุกขนาด`
        );
      }
      const checked = validateExactPngBase64(
        raw,
        spec.width,
        spec.height,
        spec.maxBytes
      );
      if (!checked.ok) {
        throw new Error(`ไอคอนขนาด ${spec.labelTh}: ${checked.error}`);
      }
      validatedIcons[variant] = checked.data.cleanBase64;
      iconByteSummary[variant] = checked.data.byteLength;
    }
    nextIcons = validatedIcons;
    nextHasCustomIcon = true;
  }

  const nextVersion = String(Date.now());
  const nextStored: AppBrandingStoredPayload = {
    hasCustomIcon: nextHasCustomIcon,
    iconVersion: nextVersion,
    pwaShortName: nextShortName,
    pwaThemeColor: nextThemeColor,
    pwaBackgroundColor: nextBackgroundColor,
    updatedAt: nowIso,
    icons: nextIcons,
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from('commercial_config').upsert({
      id: APP_BRANDING_CONFIG_ID,
      package_tiers: nextStored,
      updated_at: nowIso,
    });
    if (error) {
      throw new Error(error.message);
    }
  } else {
    saveFallbackBranding(nextStored);
  }

  invalidateAppBrandingCache();
  invalidateCommercialConfigCache();

  await appendAuditLog({
    actor,
    actionType: 'APP_BRANDING_UPDATED',
    targetType: 'commercial_config',
    targetId: APP_BRANDING_CONFIG_ID,
    summaryTh: hasIncomingIconPayload
      ? `อัปเดตไอคอนแอป & PWA (${nextShortName}, สี ${nextThemeColor})`
      : `อัปเดตข้อมูลแบรนด์ PWA (${nextShortName}, สี ${nextThemeColor})`,
    metadata: {
      hasCustomIcon: nextHasCustomIcon,
      iconVersion: nextVersion,
      pwaShortName: nextShortName,
      pwaThemeColor: nextThemeColor,
      pwaBackgroundColor: nextBackgroundColor,
      ...(hasIncomingIconPayload ? { iconBytes: iconByteSummary } : {}),
    },
  });

  return toAppBrandingPublicMeta(nextStored);
}

export async function resetAppBranding(
  actor: ActorContext
): Promise<AppBrandingPublicMeta> {
  const nowIso = new Date().toISOString();
  const nextVersion = String(Date.now());
  const nextStored: AppBrandingStoredPayload = {
    ...buildDefaultStoredPayload(),
    iconVersion: nextVersion,
    updatedAt: nowIso,
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from('commercial_config').upsert({
      id: APP_BRANDING_CONFIG_ID,
      package_tiers: nextStored,
      updated_at: nowIso,
    });
    if (error) {
      throw new Error(error.message);
    }
  } else {
    saveFallbackBranding(nextStored);
  }

  invalidateAppBrandingCache();
  invalidateCommercialConfigCache();

  await appendAuditLog({
    actor,
    actionType: 'APP_BRANDING_UPDATED',
    targetType: 'commercial_config',
    targetId: APP_BRANDING_CONFIG_ID,
    summaryTh: 'รีเซ็ตไอคอนแอปและข้อมูล PWA กลับเป็นค่าเริ่มต้นของระบบ',
    metadata: {
      resetToDefault: true,
      iconVersion: nextVersion,
    },
  });

  return toAppBrandingPublicMeta(nextStored);
}
