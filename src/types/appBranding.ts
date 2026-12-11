export const APP_ICON_VARIANTS = [
  '64',
  '180',
  '192',
  '512',
  'maskable-512',
] as const;

export type AppIconVariant = (typeof APP_ICON_VARIANTS)[number];

export interface AppIconVariantSpec {
  variant: AppIconVariant;
  width: number;
  height: number;
  labelTh: string;
  usageTh: string;
  purpose: 'any' | 'maskable' | 'apple-touch-icon';
  opaque: boolean;
  maxBytes: number;
  fallbackPublicFile: string;
}

export const APP_ICON_VARIANT_SPECS: Record<AppIconVariant, AppIconVariantSpec> = {
  '64': {
    variant: '64',
    width: 64,
    height: 64,
    labelTh: '64×64 px',
    usageTh: 'ไอคอนในแอป & แท็บเบราว์เซอร์',
    purpose: 'any',
    opaque: false,
    maxBytes: 120 * 1024,
    fallbackPublicFile: 'pwa-192x192.png',
  },
  '180': {
    variant: '180',
    width: 180,
    height: 180,
    labelTh: '180×180 px',
    usageTh: 'Apple Touch Icon (iOS)',
    purpose: 'apple-touch-icon',
    opaque: true,
    maxBytes: 250 * 1024,
    fallbackPublicFile: 'apple-touch-icon.png',
  },
  '192': {
    variant: '192',
    width: 192,
    height: 192,
    labelTh: '192×192 px',
    usageTh: 'PWA Launcher มาตรฐาน',
    purpose: 'any',
    opaque: false,
    maxBytes: 300 * 1024,
    fallbackPublicFile: 'pwa-192x192.png',
  },
  '512': {
    variant: '512',
    width: 512,
    height: 512,
    labelTh: '512×512 px',
    usageTh: 'PWA Splash & Store',
    purpose: 'any',
    opaque: false,
    maxBytes: 900 * 1024,
    fallbackPublicFile: 'pwa-512x512.png',
  },
  'maskable-512': {
    variant: 'maskable-512',
    width: 512,
    height: 512,
    labelTh: '512×512 px',
    usageTh: 'Android Maskable (Safe Zone)',
    purpose: 'maskable',
    opaque: true,
    maxBytes: 900 * 1024,
    fallbackPublicFile: 'pwa-maskable-512x512.png',
  },
};

export const DEFAULT_PWA_APP_NAME =
  'Boardgame ฮับ — เว็บบอร์ดเกม & Master Server ออนไลน์';
export const DEFAULT_PWA_SHORT_NAME = 'Boardgame ฮับ';
export const DEFAULT_PWA_DESCRIPTION =
  'แพลตฟอร์มคอมมูนิตี้บอร์ดเกมออนไลน์และ Master Server รองรับการเล่นสดบนโต๊ะและแท็บเล็ต';
export const DEFAULT_PWA_THEME_COLOR = '#FFFBEB';
export const DEFAULT_PWA_BACKGROUND_COLOR = '#FFFBEB';

export interface AppBrandingPublicMeta {
  hasCustomIcon: boolean;
  iconVersion: string;
  pwaShortName: string;
  pwaThemeColor: string;
  pwaBackgroundColor: string;
  updatedAt: string;
}

export type AppBrandingIconPayloadMap = Record<AppIconVariant, string>;

export interface AppBrandingStoredPayload extends AppBrandingPublicMeta {
  icons: Partial<Record<AppIconVariant, string>>;
}

export interface UpdateAppBrandingRequest {
  pwaShortName?: string;
  pwaThemeColor?: string;
  pwaBackgroundColor?: string;
  icons?: Partial<Record<AppIconVariant, string>>;
}

export function isAppIconVariant(value: string): value is AppIconVariant {
  return (APP_ICON_VARIANTS as readonly string[]).includes(value);
}

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const match = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (match) {
    return `#${match[1].toUpperCase()}`;
  }
  const shortMatch = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].toUpperCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function sanitizePwaShortName(
  raw: unknown,
  fallback = DEFAULT_PWA_SHORT_NAME
): string {
  if (typeof raw !== 'string') return fallback;
  const clean = raw.replace(/\s+/g, ' ').trim().slice(0, 24);
  return clean || fallback;
}

export function buildDefaultAppBrandingMeta(): AppBrandingPublicMeta {
  return {
    hasCustomIcon: false,
    iconVersion: '',
    pwaShortName: DEFAULT_PWA_SHORT_NAME,
    pwaThemeColor: DEFAULT_PWA_THEME_COLOR,
    pwaBackgroundColor: DEFAULT_PWA_BACKGROUND_COLOR,
    updatedAt: '',
  };
}

export function sanitizeAppBrandingPublicMeta(
  raw?: unknown,
  fallback?: Partial<AppBrandingPublicMeta>
): AppBrandingPublicMeta {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const defaults = buildDefaultAppBrandingMeta();
  return {
    hasCustomIcon:
      typeof src.hasCustomIcon === 'boolean'
        ? src.hasCustomIcon
        : Boolean(fallback?.hasCustomIcon),
    iconVersion:
      typeof src.iconVersion === 'string'
        ? src.iconVersion.trim().slice(0, 48)
        : fallback?.iconVersion || '',
    pwaShortName: sanitizePwaShortName(
      src.pwaShortName,
      fallback?.pwaShortName || defaults.pwaShortName
    ),
    pwaThemeColor: sanitizeHexColor(
      src.pwaThemeColor,
      fallback?.pwaThemeColor || defaults.pwaThemeColor
    ),
    pwaBackgroundColor: sanitizeHexColor(
      src.pwaBackgroundColor,
      fallback?.pwaBackgroundColor || defaults.pwaBackgroundColor
    ),
    updatedAt:
      typeof src.updatedAt === 'string'
        ? src.updatedAt
        : fallback?.updatedAt || '',
  };
}

export function stripPngDataUrlPrefix(raw: string): string {
  const trimmed = raw.trim();
  const prefixMatch = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    trimmed
  );
  const base64 = prefixMatch ? prefixMatch[1] : trimmed;
  return base64.replace(/\s+/g, '');
}

function decodeBase64Bytes(cleanBase64: string): Uint8Array | null {
  if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    return null;
  }
  try {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(cleanBase64, 'base64'));
    }
    if (typeof atob === 'function') {
      const bin = atob(cleanBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return bytes;
    }
  } catch {
    return null;
  }
  return null;
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export interface ParsedPngDimensions {
  cleanBase64: string;
  byteLength: number;
  width: number;
  height: number;
}

export function validateExactPngBase64(
  rawBase64OrDataUrl: string,
  expectedWidth: number,
  expectedHeight: number,
  maxBytes: number
):
  | { ok: true; data: ParsedPngDimensions }
  | { ok: false; error: string } {
  if (typeof rawBase64OrDataUrl !== 'string' || !rawBase64OrDataUrl.trim()) {
    return { ok: false, error: 'ไม่พบข้อมูลรูปภาพ PNG' };
  }
  const cleanBase64 = stripPngDataUrlPrefix(rawBase64OrDataUrl);
  const bytes = decodeBase64Bytes(cleanBase64);
  if (!bytes || bytes.length < 33) {
    return { ok: false, error: 'รูปแบบข้อมูล PNG ไม่ถูกต้อง' };
  }
  if (bytes.length > maxBytes) {
    const maxKb = Math.round(maxBytes / 1024);
    const actualKb = Math.round(bytes.length / 1024);
    return {
      ok: false,
      error: `ไฟล์ขนาด ${expectedWidth}×${expectedHeight} px ใหญ่เกินขีดจำกัด (${actualKb} KB / สูงสุด ${maxKb} KB)`,
    };
  }
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (bytes[i] !== PNG_MAGIC[i]) {
      return { ok: false, error: 'ไฟล์ต้องเป็น PNG เท่านั้น' };
    }
  }
  const ihdrTag =
    String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]) === 'IHDR';
  if (!ihdrTag) {
    return { ok: false, error: 'โครงสร้าง PNG IHDR ไม่ถูกต้อง' };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  if (width !== expectedWidth || height !== expectedHeight) {
    return {
      ok: false,
      error: `ขนาดรูปจริง (${width}×${height} px) ไม่ตรงกับเป้าหมาย ${expectedWidth}×${expectedHeight} px`,
    };
  }
  return {
    ok: true,
    data: {
      cleanBase64,
      byteLength: bytes.length,
      width,
      height,
    },
  };
}

export function resolveAppIconUrl(
  variant: AppIconVariant,
  branding?: AppBrandingPublicMeta | null
): string {
  if (branding?.hasCustomIcon && branding.iconVersion) {
    return `/api/pwa/icon/${variant}.png?v=${encodeURIComponent(
      branding.iconVersion
    )}`;
  }
  const fallback = `/${APP_ICON_VARIANT_SPECS[variant].fallbackPublicFile}`;
  return branding?.iconVersion
    ? `${fallback}?v=${encodeURIComponent(branding.iconVersion)}`
    : fallback;
}

export function resolveAppManifestUrl(
  branding?: AppBrandingPublicMeta | null
): string {
  const versionToken =
    branding?.iconVersion || (branding?.updatedAt ? branding.updatedAt : '');
  return versionToken
    ? `/api/pwa/manifest.webmanifest?v=${encodeURIComponent(versionToken)}`
    : '/api/pwa/manifest.webmanifest';
}
