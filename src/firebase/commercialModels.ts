import { UserProfile } from './userService';
import { PLAYABLE_GAME_SLUGS } from '../config/gameSlugs';
import {
  CENTRAL_PACKAGE_TIER_MAX_SEATS,
  CENTRAL_PACKAGE_TIER_NAMES,
} from '../config/packageTierLimits';
import {
  DEFAULT_HOW_TO_PLAY_CARDS,
  HowToPlayMediaCard,
  sanitizeHowToPlayCards,
} from '../utils/howToPlayMedia';
import {
  type AppBrandingPublicMeta,
  buildDefaultAppBrandingMeta,
  sanitizeAppBrandingPublicMeta,
} from '../types/appBranding';

export { CENTRAL_PACKAGE_TIER_MAX_SEATS, CENTRAL_PACKAGE_TIER_NAMES };

export const PRIMARY_SUPER_ADMIN_EMAIL = 'jengwaachanel@gmail.com';
export const COMMERCIAL_CONFIG_DOC_ID = 'commercial_config';
export const DEFAULT_MAINTENANCE_TITLE = 'กำลังปิดปรับปรุงเซิร์ฟเวอร์ชั่วคราว';
export const DEFAULT_MAINTENANCE_MESSAGE =
  'ทีมงานกำลังอัปเดตระบบและปรับปรุงความเสถียร เพื่อให้การเล่นลื่นไหลยิ่งขึ้น กรุณากลับมาลองใหม่อีกครั้งในอีกสักครู่ครับ';

export type CommercialPackageTier =
  | 'plus'
  | 'pro'
  | 'ultra'
  | 'enterprise'
  | 'starter_4'
  | 'party_8'
  | 'vip_12'
  | 'custom'
  | 'super_admin';

export interface PricingTierCard {
  id: string;
  name: string;
  seatsLabel: string;
  maxSeats: number;
  priceLabel: string;
  badgeText: string;
  description?: string;
  allowedGames: string[];
  allowAllGames?: boolean;
  features: string[];
  highlight?: boolean;
}

export interface CommercialConfigDoc {
  enforceGlobalQuota: boolean;
  baseMaxSeats: number;
  excludeIpadFromQuota: boolean;
  activeSeatUids: string[];
  activeSeatNames: Record<string, string>;
  activeSeatCount?: number;
  leaderUid?: string;
  adminEmails: string[];
  adminPinHash?: string;
  gateHeadline: string;
  gateMessage: string;
  contactLineId: string;
  contactUrl: string;
  paymentPromptPayId: string;
  paymentPromptPayTarget?: string;
  paymentPromptPayAccountName?: string;
  slipOkEnabled?: boolean;
  pricingTiersJson: string;
  packageTiers?: PricingTierCard[];
  howToPlayCards?: HowToPlayMediaCard[];
  maintenanceMode?: boolean;
  maintenanceTitle?: string;
  maintenanceMessage?: string;
  maintenanceEstimatedReturn?: string;
  maintenanceUpdatedAt?: string;
  appBranding?: AppBrandingPublicMeta;
  gameTutorialVideos?: Record<string, string>;
  updatedAt: string;
  hasPinConfigured?: boolean;
  pinManagedByEnv?: boolean;
}

export interface SlipOkAdminSettingsView {
  enabled: boolean;
  branchId: string;
  hasApiKey: boolean;
  maskedApiKey: string;
  managedByEnv: boolean;
  isConfigured: boolean;
  updatedAt: string;
}

export interface VerifiedSlipItem {
  id: string;
  transRef: string;
  tierId: 'pro' | 'ultra' | 'enterprise';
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

export interface VerifySlipResponse {
  ok: boolean;
  errorCode?: string;
  message?: string;
  licenseCode?: string;
  tierId?: 'pro' | 'ultra' | 'enterprise';
  tierName?: string;
  amount?: number;
  transRef?: string;
  verifiedAt?: string;
  autoActivated?: boolean;
  retryAfterSeconds?: number;
}

export interface ActiveSeatHolderItem {
  seatNumber: number;
  uid: string;
  accountName: string;
  isLeader: boolean;
  claimedAt: string;
}

export interface LicensePackageDoc {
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
  activeMemberUids: string[];
  activeMemberNames: Record<string, string>;
  leaderUid?: string;
  customerNote?: string;
  isActive: boolean;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actionType: string;
  targetType: string;
  targetId: string;
  summaryTh: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type AdminUserSortBy =
  | 'last_seen_desc'
  | 'created_desc'
  | 'name_asc'
  | 'tier_desc';

export interface AdminOverviewSnapshot {
  generatedAt: string;
  users: {
    total: number;
    plus: number;
    pro: number;
    ultra: number;
    enterprise: number;
    admins: number;
    banned: number;
    paidCount: number;
    newLast7Days: number;
  };
  revenue: {
    todayAmount: number;
    todayCount: number;
    last30DaysAmount: number;
    last30DaysCount: number;
    allTimeAmount: number;
    allTimeCount: number;
  };
  licenses: {
    total: number;
    active: number;
    expiringSoon: number;
    expired: number;
    inactive: number;
  };
  totalAuditLogs: number;
  expiringSoonLicenses: Array<{
    code: string;
    label: string;
    tier: string;
    maxSeats: number;
    usedSeats: number;
    expiresAt: string;
    notes: string;
  }>;
  recentSlips: VerifiedSlipItem[];
}

export interface AdminUserDetailSnapshot {
  user: UserProfile;
  boundLicense: LicensePackageDoc | null;
  recentSlips: VerifiedSlipItem[];
  recentAuditLogs: AuditLogRecord[];
}

export interface BulkUsersUpdateResult {
  updatedCount: number;
  skippedCount: number;
  failedUids: string[];
}

export interface SeatQuotaEvaluationResult {
  allowed: boolean;
  reason:
    | 'super_admin'
    | 'vip_exempt'
    | 'ipad_board'
    | 'quota_disabled'
    | 'active_seat_granted'
    | 'license_seat_granted'
    | 'base_quota_full'
    | 'license_quota_full'
    | 'license_expired_or_inactive'
    | 'banned';
  scope: 'base' | 'license' | 'admin';
  currentSeats: number;
  maxSeats: number;
  activeMembers: { uid: string; name: string; isLeader: boolean }[];
  leaderUid?: string;
  isCurrentUserLeader: boolean;
  licenseDoc?: LicensePackageDoc | null;
}

const PLUS_DEFAULT_GAME_LIST: string[] = [
  'cheese-thief',
  'insider',
  'undercover',
  'hues-cues',
  'doraemon',
  'outbreak-district',
];

const PRO_DEFAULT_GAME_LIST: string[] = [
  ...PLUS_DEFAULT_GAME_LIST,
  'detective-club',
  'dying-message',
  'saboteur',
  'dead-last',
];

export const DEFAULT_PRICING_TIERS: PricingTierCard[] = [
  {
    id: 'plus',
    name: CENTRAL_PACKAGE_TIER_NAMES.plus,
    seatsLabel: `สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.plus} คนต่อห้อง`,
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.plus,
    priceLabel: 'เริ่มต้น / ฟรี',
    badgeText: `${CENTRAL_PACKAGE_TIER_MAX_SEATS.plus} คน · เกมปาร์ตี้พื้นฐาน`,
    description: `เหมาะกับกลุ่มเพื่อนขนาดเล็ก เล่นพร้อมกันได้สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.plus} คน พร้อมเกมปาร์ตี้ยอดนิยมและจอ iPad กลางโต๊ะ`,
    allowedGames: [...PLUS_DEFAULT_GAME_LIST],
    allowAllGames: false,
    features: [
      `รองรับผู้เล่นสูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.plus} คนพร้อมกัน`,
      'ปลดล็อกเกมปาร์ตี้พื้นฐาน (ปรับแต่งได้จากหน้า Super Admin)',
      'รองรับจอ iPad กลางโต๊ะ + AI Bot ช่วยเติมวง',
    ],
  },
  {
    id: 'pro',
    name: CENTRAL_PACKAGE_TIER_NAMES.pro,
    seatsLabel: `สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.pro} คนต่อห้อง`,
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.pro,
    priceLabel: '199 ฿ / เดือน',
    badgeText: `${CENTRAL_PACKAGE_TIER_MAX_SEATS.pro} คน · ปลดล็อกเกมเพิ่ม`,
    description: `อัปเกรดวงเพื่อนสูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.pro} คน ปลดล็อกเกมบลัฟและเกมสืบสวนเพิ่มครบเครื่อง โฮสต์เปิดห้องให้เพื่อนร่วมวงเล่นได้ทันที`,
    allowedGames: [...PRO_DEFAULT_GAME_LIST],
    allowAllGames: false,
    highlight: true,
    features: [
      `รองรับผู้เล่นสูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.pro} คนต่อห้อง`,
      'ปลดล็อกเกมสืบสวนและบลัฟเพิ่ม (Detective Club, ซาโบทัว 2, Dead Last ฯลฯ)',
      'โฮสต์เปิดห้องให้เพื่อนในวงร่วมเล่นเกมที่ปลดล็อกได้ด้วยทันที',
    ],
  },
  {
    id: 'ultra',
    name: CENTRAL_PACKAGE_TIER_NAMES.ultra,
    seatsLabel: `สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.ultra} คนต่อห้อง`,
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.ultra,
    priceLabel: '399 ฿ / เดือน',
    badgeText: `${CENTRAL_PACKAGE_TIER_MAX_SEATS.ultra} คน · ปลดล็อกครบทุกเกม`,
    description: `จัดเต็มสำหรับวงปาร์ตี้ใหญ่สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.ultra} คน ปลดล็อกครบทุก ${PLAYABLE_GAME_SLUGS.length} บอร์ดเกมในคลังครบทุกแนว`,
    allowedGames: [...PLAYABLE_GAME_SLUGS],
    allowAllGames: true,
    features: [
      `รองรับผู้เล่นสูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.ultra} คนเต็มพิกัด`,
      `ปลดล็อกครบทุก ${PLAYABLE_GAME_SLUGS.length} บอร์ดเกมในคลังแบบไม่จำกัด`,
      'เหมาะกับวงปาร์ตี้ใหญ่ที่ต้องการครบทุกเกม',
    ],
  },
  {
    id: 'enterprise',
    name: CENTRAL_PACKAGE_TIER_NAMES.enterprise,
    seatsLabel: `สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise}+ คนต่อห้อง`,
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise,
    priceLabel: '790 ฿ / เดือน',
    badgeText: `${CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise} คน · ร้านบอร์ดเกม & อีเวนต์`,
    description: `รองรับโต๊ะใหญ่ระดับร้านบอร์ดเกม คาเฟ่ ออฟฟิศ และงานอีเวนต์สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise} คนขึ้นไป ปลดล็อกครบทุกเกมในระบบ`,
    allowedGames: [...PLAYABLE_GAME_SLUGS],
    allowAllGames: true,
    features: [
      `รองรับผู้เล่นสูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise} คนขึ้นไป (ขยายได้ตามตกลง)`,
      `ปลดล็อกครบทุก ${PLAYABLE_GAME_SLUGS.length} เกม + เกมใหม่อนาคต`,
      'เหมาะสำหรับร้านบอร์ดเกม คาเฟ่ และงานกิจกรรมองค์กร',
    ],
  },
];

export function buildDefaultCommercialConfig(): CommercialConfigDoc {
  return {
    enforceGlobalQuota: false,
    baseMaxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.plus,
    excludeIpadFromQuota: true,
    activeSeatUids: [],
    activeSeatNames: {},
    adminEmails: [PRIMARY_SUPER_ADMIN_EMAIL],
    gateHeadline: 'โควตาแพ็กเกจเต็มแล้ว',
    gateMessage: `แพ็กเกจ ${CENTRAL_PACKAGE_TIER_NAMES.plus} รองรับผู้เล่น ${CENTRAL_PACKAGE_TIER_MAX_SEATS.plus} คน หากต้องการเพิ่มเป็น ${CENTRAL_PACKAGE_TIER_MAX_SEATS.pro}–${CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise} คนและปลดล็อกเกมเพิ่ม กรุณากรอกรหัสคูปองแพ็กเกจ ${CENTRAL_PACKAGE_TIER_NAMES.pro} / ${CENTRAL_PACKAGE_TIER_NAMES.ultra} / ${CENTRAL_PACKAGE_TIER_NAMES.enterprise} หรือติดต่อแอดมินได้เลยครับ`,
    contactLineId: '@tabletopnexus',
    contactUrl: 'https://line.me',
    paymentPromptPayId: '08X-XXX-XXXX (ติดต่อแอดมินเพื่อรับรหัสแพ็กเกจ)',
    paymentPromptPayTarget: '',
    paymentPromptPayAccountName: '',
    slipOkEnabled: false,
    pricingTiersJson: JSON.stringify(DEFAULT_PRICING_TIERS),
    packageTiers: DEFAULT_PRICING_TIERS,
    howToPlayCards: DEFAULT_HOW_TO_PLAY_CARDS.map((c) => ({ ...c })),
    maintenanceMode: false,
    maintenanceTitle: DEFAULT_MAINTENANCE_TITLE,
    maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
    maintenanceEstimatedReturn: '',
    maintenanceUpdatedAt: '',
    appBranding: buildDefaultAppBrandingMeta(),
    gameTutorialVideos: {},
    updatedAt: new Date().toISOString(),
  };
}

export function parsePricingTiers(jsonStr?: string): PricingTierCard[] {
  if (!jsonStr) return DEFAULT_PRICING_TIERS;
  try {
    const parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback
  }
  return DEFAULT_PRICING_TIERS;
}

export function normalizeLicenseKey(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function mapRawTiersToCards(rawTiers: unknown): PricingTierCard[] {
  if (!Array.isArray(rawTiers) || rawTiers.length === 0) {
    return DEFAULT_PRICING_TIERS;
  }
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of rawTiers as Array<Record<string, unknown>>) {
    const id = String(item?.id || '').trim().toLowerCase();
    if (id === 'plus' || id === 'pro' || id === 'ultra' || id === 'enterprise') {
      byId.set(id, item);
    }
  }
  if (byId.size === 0) {
    return DEFAULT_PRICING_TIERS;
  }
  return DEFAULT_PRICING_TIERS.map((def) => {
    const t = byId.get(def.id);
    if (!t) return def;
    const maxSeats = Number(t.maxSeats) || def.maxSeats;
    const allowAllGames =
      typeof t.allowAllGames === 'boolean' ? t.allowAllGames : def.allowAllGames;
    const allowedGames = allowAllGames
      ? [...PLAYABLE_GAME_SLUGS]
      : Array.isArray(t.allowedGames)
      ? (t.allowedGames as string[])
      : def.allowedGames;
    const description = String(t.description ?? def.description ?? '');
    return {
      id: def.id,
      name: String(t.name || def.name),
      seatsLabel: `สูงสุด ${maxSeats.toLocaleString()} คนต่อห้อง`,
      maxSeats,
      priceLabel: String(t.priceLabel ?? def.priceLabel),
      badgeText: String(
        t.badgeText || `${maxSeats.toLocaleString()} คน · ${allowedGames.length} เกม`
      ),
      description,
      allowedGames,
      allowAllGames,
      features: Array.isArray(t.features)
        ? (t.features as string[])
        : [
            `รองรับผู้เล่นสูงสุด ${maxSeats.toLocaleString()} คนต่อห้อง`,
            allowAllGames
              ? `ปลดล็อกครบทุก ${PLAYABLE_GAME_SLUGS.length} เกมในคลัง`
              : `ปลดล็อก ${allowedGames.length} / ${PLAYABLE_GAME_SLUGS.length} เกม`,
            ...(description ? [description] : []),
          ],
      highlight:
        typeof t.highlight === 'boolean' ? t.highlight : Boolean(def.highlight),
    };
  });
}

export function mapServerConfigToDoc(raw: Record<string, unknown>): CommercialConfigDoc {
  const defaults = buildDefaultCommercialConfig();
  return {
    enforceGlobalQuota:
      typeof raw.enforceGlobalQuota === 'boolean'
        ? raw.enforceGlobalQuota
        : defaults.enforceGlobalQuota,
    baseMaxSeats: Number(raw.baseMaxSeats) || defaults.baseMaxSeats,
    excludeIpadFromQuota:
      typeof raw.excludeIpadFromQuota === 'boolean'
        ? raw.excludeIpadFromQuota
        : defaults.excludeIpadFromQuota,
    activeSeatUids: Array.isArray(raw.activeSeatUids)
      ? (raw.activeSeatUids as string[])
      : [],
    activeSeatNames:
      (raw.activeSeatNames as Record<string, string>) || {},
    activeSeatCount:
      typeof raw.activeSeatCount === 'number'
        ? raw.activeSeatCount
        : Array.isArray(raw.activeSeatUids)
        ? raw.activeSeatUids.length
        : 0,
    leaderUid: typeof raw.leaderUid === 'string' ? raw.leaderUid : '',
    adminEmails:
      Array.isArray(raw.adminEmails) && raw.adminEmails.length > 0
        ? (raw.adminEmails as string[])
        : [PRIMARY_SUPER_ADMIN_EMAIL],
    gateHeadline: String(raw.gateHeadline || defaults.gateHeadline),
    gateMessage: String(raw.announcement || raw.gateMessage || defaults.gateMessage),
    contactLineId: String(raw.contactLine || raw.contactLineId || defaults.contactLineId),
    contactUrl: String(raw.contactUrl || defaults.contactUrl),
    paymentPromptPayId: String(
      raw.promptPayInfo || raw.paymentPromptPayId || defaults.paymentPromptPayId
    ),
    paymentPromptPayTarget: String(
      raw.promptPayTarget || raw.paymentPromptPayTarget || ''
    ),
    paymentPromptPayAccountName: String(
      raw.promptPayAccountName || raw.paymentPromptPayAccountName || ''
    ),
    slipOkEnabled: Boolean(raw.slipOkEnabled),
    pricingTiersJson: (() => {
      const mapped = mapRawTiersToCards(raw.packageTiers);
      return JSON.stringify(mapped);
    })(),
    packageTiers: mapRawTiersToCards(raw.packageTiers),
    howToPlayCards: sanitizeHowToPlayCards(raw.howToPlayCards),
    maintenanceMode: Boolean(raw.maintenanceMode),
    maintenanceTitle:
      typeof raw.maintenanceTitle === 'string' && raw.maintenanceTitle.trim()
        ? raw.maintenanceTitle.trim()
        : defaults.maintenanceTitle,
    maintenanceMessage:
      typeof raw.maintenanceMessage === 'string' && raw.maintenanceMessage.trim()
        ? raw.maintenanceMessage.trim()
        : defaults.maintenanceMessage,
    maintenanceEstimatedReturn:
      typeof raw.maintenanceEstimatedReturn === 'string'
        ? raw.maintenanceEstimatedReturn.trim()
        : '',
    maintenanceUpdatedAt:
      typeof raw.maintenanceUpdatedAt === 'string'
        ? raw.maintenanceUpdatedAt
        : '',
    appBranding: sanitizeAppBrandingPublicMeta(raw.appBranding),
    updatedAt: String(raw.updatedAt || defaults.updatedAt),
    hasPinConfigured: Boolean(raw.hasPinConfigured),
    pinManagedByEnv: Boolean(raw.pinManagedByEnv),
  };
}

export function mapServerLicenseToDoc(raw: Record<string, unknown>): LicensePackageDoc {
  const rawTier = String(raw.tier || 'pro').toLowerCase();
  const tier: LicensePackageDoc['tier'] =
    rawTier === 'enterprise'
      ? 'enterprise'
      : rawTier === 'ultra' || rawTier === 'vip_12'
      ? 'ultra'
      : rawTier === 'pro' || rawTier === 'party_8'
      ? 'pro'
      : rawTier === 'custom'
      ? 'custom'
      : 'plus';

  const defaultTierSeats =
    tier === 'enterprise' || tier === 'ultra' || tier === 'pro' || tier === 'plus'
      ? CENTRAL_PACKAGE_TIER_MAX_SEATS[tier]
      : CENTRAL_PACKAGE_TIER_MAX_SEATS.pro;

  return {
    licenseKey: String(raw.code || raw.licenseKey || ''),
    packageName: String(raw.label || raw.packageName || ''),
    tier,
    maxSeats: Number(raw.maxSeats) || defaultTierSeats,
    activeMemberUids: Array.isArray(raw.activeMemberUids)
      ? (raw.activeMemberUids as string[])
      : [],
    activeMemberNames:
      (raw.activeMemberNames as Record<string, string>) || {},
    leaderUid: typeof raw.leaderUid === 'string' ? raw.leaderUid : '',
    customerNote: String(raw.notes || raw.customerNote || ''),
    isActive: Boolean(raw.isActive),
    expiresAt: raw.expiresAt ? String(raw.expiresAt) : undefined,
    createdAt: String(raw.createdAt || new Date().toISOString()),
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
  };
}

export function mapServerUserToProfile(raw: Record<string, unknown>): UserProfile {
  const rawTier = String(raw.packageTier || 'plus').toLowerCase();
  const mappedTier: CommercialPackageTier =
    rawTier === 'super_admin'
      ? 'super_admin'
      : rawTier === 'enterprise'
      ? 'enterprise'
      : rawTier === 'ultra' || rawTier === 'vip_12'
      ? 'ultra'
      : rawTier === 'pro' || rawTier === 'party_8'
      ? 'pro'
      : rawTier === 'custom'
      ? 'custom'
      : 'plus';
  const nowIso = new Date().toISOString();
  return {
    uid: String(raw.uid),
    accountName: String(raw.accountName || 'ผู้เล่น'),
    email: raw.email ? String(raw.email) : undefined,
    avatarUrl: raw.avatarUrl ? String(raw.avatarUrl) : undefined,
    packageTier: mappedTier,
    licenseKey: raw.licenseCode ? String(raw.licenseCode) : undefined,
    isSuperAdmin: Boolean(raw.isSuperAdmin),
    isBanned: Boolean(raw.isBanned),
    banReason: raw.banReason ? String(raw.banReason) : undefined,
    lastSeenAt: raw.lastSeenAt ? String(raw.lastSeenAt) : undefined,
    friendCode: String(raw.friendCode || String(raw.uid || '').slice(0, 6).toUpperCase()),
    friends: Array.isArray(raw.friends) ? (raw.friends as string[]) : [],
    createdAt: String(raw.createdAt || nowIso),
    updatedAt: String(raw.updatedAt || raw.createdAt || nowIso),
  };
}
