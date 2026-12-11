import { PLAYABLE_GAME_SLUGS } from '../../src/config/gameSlugs.ts';
import {
  CENTRAL_PACKAGE_TIER_MAX_SEATS,
  CENTRAL_PACKAGE_TIER_NAMES,
} from '../../src/config/packageTierLimits.ts';
import {
  DEFAULT_HOW_TO_PLAY_CARDS,
  type HowToPlayMediaCard,
} from '../../src/utils/howToPlayMedia.ts';
import {
  type AppBrandingPublicMeta,
  buildDefaultAppBrandingMeta,
} from '../../src/types/appBranding.ts';

export { CENTRAL_PACKAGE_TIER_MAX_SEATS, CENTRAL_PACKAGE_TIER_NAMES };

export const PRIMARY_SUPER_ADMIN_EMAIL = 'jengwaachanel@gmail.com';
export const COMMERCIAL_CONFIG_ID = 'commercial_config';
export const LANDING_MEDIA_CONFIG_ID = 'landing_how_to_play_media';
export const MAINTENANCE_CONFIG_ID = 'server_maintenance_config';
export const APP_BRANDING_CONFIG_ID = 'app_branding_config';

export const DEFAULT_MAINTENANCE_TITLE = 'กำลังปิดปรับปรุงเซิร์ฟเวอร์ชั่วคราว';
export const DEFAULT_MAINTENANCE_MESSAGE =
  'ทีมงานกำลังอัปเดตระบบและปรับปรุงความเสถียร เพื่อให้การเล่นลื่นไหลยิ่งขึ้น กรุณากลับมาลองใหม่อีกครั้งในอีกสักครู่ครับ';

export interface MaintenanceModeSettings {
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceEstimatedReturn: string;
  maintenanceUpdatedAt: string;
}

export function sanitizeMaintenanceSettings(
  raw?: unknown,
  fallback?: Partial<MaintenanceModeSettings>
): MaintenanceModeSettings {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const fallbackTitle = fallback?.maintenanceTitle || DEFAULT_MAINTENANCE_TITLE;
  const fallbackMessage =
    fallback?.maintenanceMessage || DEFAULT_MAINTENANCE_MESSAGE;
  const fallbackReturn = fallback?.maintenanceEstimatedReturn || '';

  const rawTitle =
    typeof src.maintenanceTitle === 'string'
      ? src.maintenanceTitle.trim().slice(0, 100)
      : fallbackTitle;
  const rawMessage =
    typeof src.maintenanceMessage === 'string'
      ? src.maintenanceMessage.trim().slice(0, 400)
      : fallbackMessage;
  const rawReturn =
    typeof src.maintenanceEstimatedReturn === 'string'
      ? src.maintenanceEstimatedReturn.trim().slice(0, 80)
      : fallbackReturn;

  return {
    maintenanceMode:
      typeof src.maintenanceMode === 'boolean'
        ? src.maintenanceMode
        : Boolean(fallback?.maintenanceMode),
    maintenanceTitle: rawTitle || DEFAULT_MAINTENANCE_TITLE,
    maintenanceMessage: rawMessage || DEFAULT_MAINTENANCE_MESSAGE,
    maintenanceEstimatedReturn: rawReturn,
    maintenanceUpdatedAt:
      typeof src.maintenanceUpdatedAt === 'string' && src.maintenanceUpdatedAt
        ? src.maintenanceUpdatedAt
        : fallback?.maintenanceUpdatedAt || '',
  };
}

export type CorePackageTierId = 'plus' | 'pro' | 'ultra' | 'enterprise';

export type CommercialPackageTier =
  | CorePackageTierId
  | 'free_4'
  | 'starter_4'
  | 'party_8'
  | 'vip_12'
  | 'custom'
  | 'super_admin';

export interface CommercialPackageTierOption {
  id: string;
  name: string;
  maxSeats: number;
  priceLabel: string;
  badgeText?: string;
  description: string;
  allowedGames: string[];
  allowAllGames?: boolean;
  highlight?: boolean;
}

export interface EnterpriseCommercialConfig {
  id: string;
  baseMaxSeats: number;
  enforceGlobalQuota: boolean;
  excludeIpadFromQuota: boolean;
  activeSeatUids: string[];
  activeSeatNames: Record<string, string>;
  activeSeatCount?: number;
  leaderUid: string;
  adminEmails: string[];
  gateHeadline: string;
  announcement: string;
  contactLine: string;
  contactUrl?: string;
  promptPayInfo: string;
  promptPayTarget?: string;
  promptPayAccountName?: string;
  slipOkEnabled?: boolean;
  packageTiers: CommercialPackageTierOption[];
  howToPlayCards?: HowToPlayMediaCard[];
  maintenanceMode?: boolean;
  maintenanceTitle?: string;
  maintenanceMessage?: string;
  maintenanceEstimatedReturn?: string;
  maintenanceUpdatedAt?: string;
  appBranding?: AppBrandingPublicMeta;
  updatedAt: string;
  hasPinConfigured?: boolean;
  pinManagedByEnv?: boolean;
}

export interface ActiveSeatHolderItem {
  seatNumber: number;
  uid: string;
  accountName: string;
  isLeader: boolean;
  claimedAt: string;
}

export interface EnterpriseLicensePackage {
  code: string;
  label: string;
  tier: CommercialPackageTier;
  maxSeats: number;
  isActive: boolean;
  activeMemberUids: string[];
  activeMemberNames: Record<string, string>;
  leaderUid: string;
  expiresAt: string | null;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnterpriseUserProfile {
  uid: string;
  accountName: string;
  accountNameLower?: string;
  friendCode?: string;
  friends?: string[];
  hasPin?: boolean;
  email?: string;
  avatarUrl?: string;
  elo: number;
  matchesPlayed: number;
  wins: number;
  favoriteGame?: string;
  packageTier?: CommercialPackageTier;
  licenseCode?: string | null;
  isSuperAdmin?: boolean;
  isBanned?: boolean;
  banReason?: string;
  lastSeenAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface EnterpriseFriendRequest {
  id: string;
  fromUid: string;
  fromName: string;
  fromFriendCode: string;
  toUid: string;
  toName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface EnterpriseRoomInvite {
  id: string;
  roomId: string;
  roomCode: string;
  roomName: string;
  gameId?: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  createdAt: string;
}

export interface EnterpriseLeaderboardEntry {
  id: string;
  playerName: string;
  overallElo: number;
  matchesPlayed: number;
  wins: number;
  winRate: number;
  favoriteGame: string;
  updatedAt: string;
}

export type AuditActionType =
  | 'QUOTA_UPDATED'
  | 'PACKAGES_UPDATED'
  | 'SEAT_CLAIMED'
  | 'SEAT_RELEASED'
  | 'LEADER_CHANGED'
  | 'LICENSE_UPSERTED'
  | 'LICENSE_DELETED'
  | 'LICENSE_REDEEMED'
  | 'USER_UPDATED'
  | 'USER_BANNED'
  | 'USER_UNBANNED'
  | 'STOREFRONT_UPDATED'
  | 'ADMIN_AUTH'
  | 'ROOM_CREATED'
  | 'ROOM_DELETED'
  | 'FIRESTORE_MIGRATED'
  | 'SLIP_VERIFIED'
  | 'MAINTENANCE_TOGGLED'
  | 'APP_BRANDING_UPDATED';

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  actionType: AuditActionType;
  targetType: string;
  targetId: string;
  summaryTh: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface LobbyRoomHeader {
  id: string;
  roomCode: string;
  roomName: string;
  gameId: string;
  hostId: string;
  hostName: string;
  status: string;
  playerCount: number;
  maxPlayers: number;
  ipadConnected: boolean;
  speakerMode: 'ipad' | 'host';
  lastActivityAt: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoomFullDocument {
  id: string;
  version: number;
  room: Record<string, unknown>;
  players: Record<string, Record<string, unknown>>;
}

export interface ActorContext {
  uid: string;
  email: string;
  isSuperAdmin: boolean;
}

export const ALL_PLAYABLE_GAME_IDS: string[] = [...PLAYABLE_GAME_SLUGS];
const VALID_GAME_SLUG_SET = new Set<string>(ALL_PLAYABLE_GAME_IDS);

export const PLUS_DEFAULT_GAMES: string[] = [
  'cheese-thief',
  'insider',
  'undercover',
  'hues-cues',
  'doraemon',
];

export const PRO_DEFAULT_GAMES: string[] = [
  ...PLUS_DEFAULT_GAMES,
  'detective-club',
  'dying-message',
  'saboteur',
  'dead-last',
];

export const DEFAULT_PACKAGE_TIERS: CommercialPackageTierOption[] = [
  {
    id: 'plus',
    name: CENTRAL_PACKAGE_TIER_NAMES.plus,
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.plus,
    priceLabel: 'เริ่มต้น / ฟรี',
    badgeText: `${CENTRAL_PACKAGE_TIER_MAX_SEATS.plus} คน · เกมปาร์ตี้พื้นฐาน`,
    description: `เหมาะกับกลุ่มเพื่อนขนาดเล็ก เล่นพร้อมกันได้สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.plus} คน พร้อมเกมปาร์ตี้ยอดนิยมและจอ iPad กลางโต๊ะ`,
    allowedGames: [...PLUS_DEFAULT_GAMES],
    allowAllGames: false,
  },
  {
    id: 'pro',
    name: CENTRAL_PACKAGE_TIER_NAMES.pro,
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.pro,
    priceLabel: '199 ฿ / เดือน',
    badgeText: `${CENTRAL_PACKAGE_TIER_MAX_SEATS.pro} คน · ปลดล็อกเกมเพิ่ม`,
    description: `อัปเกรดวงเพื่อนสูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.pro} คน ปลดล็อกเกมบลัฟและเกมสืบสวนเพิ่มครบเครื่อง โฮสต์เปิดห้องให้เพื่อนร่วมวงเล่นได้ทันที`,
    allowedGames: [...PRO_DEFAULT_GAMES],
    allowAllGames: false,
    highlight: true,
  },
  {
    id: 'ultra',
    name: CENTRAL_PACKAGE_TIER_NAMES.ultra,
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.ultra,
    priceLabel: '399 ฿ / เดือน',
    badgeText: `${CENTRAL_PACKAGE_TIER_MAX_SEATS.ultra} คน · ปลดล็อกครบทุกเกม`,
    description: `จัดเต็มสำหรับวงปาร์ตี้ใหญ่สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.ultra} คน ปลดล็อกครบทุก ${ALL_PLAYABLE_GAME_IDS.length} บอร์ดเกมในคลังครบทุกแนว`,
    allowedGames: [...ALL_PLAYABLE_GAME_IDS],
    allowAllGames: true,
  },
  {
    id: 'enterprise',
    name: CENTRAL_PACKAGE_TIER_NAMES.enterprise,
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise,
    priceLabel: '790 ฿ / เดือน',
    badgeText: `${CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise} คน · ร้านบอร์ดเกม & อีเวนต์`,
    description: `รองรับโต๊ะใหญ่ระดับร้านบอร์ดเกม คาเฟ่ ออฟฟิศ และงานอีเวนต์สูงสุด ${CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise} คนขึ้นไป ปลดล็อกครบทุกเกมในระบบ`,
    allowedGames: [...ALL_PLAYABLE_GAME_IDS],
    allowAllGames: true,
  },
];

export function normalizeCorePackageTier(raw?: string | null): CorePackageTierId {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'enterprise') return 'enterprise';
  if (val === 'ultra' || val === 'vip_12' || val === 'cafe_12') return 'ultra';
  if (val === 'pro' || val === 'party_8') return 'pro';
  return 'plus';
}

export function sanitizePackageTiers(
  rawTiers?: unknown
): CommercialPackageTierOption[] {
  const incomingList = Array.isArray(rawTiers)
    ? (rawTiers as Array<Record<string, unknown>>)
    : [];

  const byId = new Map<string, Record<string, unknown>>();
  for (const item of incomingList) {
    if (!item || typeof item !== 'object') continue;
    const rawId = String(item.id || '').trim().toLowerCase();
    if (!rawId) continue;
    // Only reuse explicitly migrated 4-tier IDs so old 3-tier defaults cleanly upgrade
    if (
      rawId === 'plus' ||
      rawId === 'pro' ||
      rawId === 'ultra' ||
      rawId === 'enterprise'
    ) {
      byId.set(rawId, item);
    }
  }

  return DEFAULT_PACKAGE_TIERS.map((def) => {
    const src = byId.get(def.id);
    if (!src) {
      return { ...def, allowedGames: [...def.allowedGames] };
    }

    const allowAllGames =
      typeof src.allowAllGames === 'boolean'
        ? src.allowAllGames
        : Boolean(def.allowAllGames);

    const sanitizedGames = allowAllGames
      ? [...ALL_PLAYABLE_GAME_IDS]
      : Array.isArray(src.allowedGames)
      ? Array.from(
          new Set(
            src.allowedGames
              .map((g) => String(g).trim())
              .filter((g) => VALID_GAME_SLUG_SET.has(g))
          )
        )
      : [...def.allowedGames];

    const parsedSeats = Number(src.maxSeats);
    const maxSeats = Number.isFinite(parsedSeats)
      ? Math.max(1, Math.min(100000, Math.round(parsedSeats)))
      : def.maxSeats;

    return {
      id: def.id,
      name: String(src.name || def.name).trim().slice(0, 60) || def.name,
      maxSeats,
      priceLabel: String(src.priceLabel ?? def.priceLabel).trim().slice(0, 80),
      badgeText: String(src.badgeText ?? def.badgeText ?? '').trim().slice(0, 80),
      description: String(src.description ?? def.description).trim().slice(0, 280),
      allowedGames: sanitizedGames,
      allowAllGames,
      highlight:
        typeof src.highlight === 'boolean' ? src.highlight : Boolean(def.highlight),
    };
  });
}

export function isGameAllowedInTier(
  tier: CommercialPackageTierOption,
  gameId: string
): boolean {
  if (tier.allowAllGames) return true;
  return tier.allowedGames.includes(gameId);
}

export function buildDefaultCommercialConfig(): EnterpriseCommercialConfig {
  return {
    id: COMMERCIAL_CONFIG_ID,
    baseMaxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS.plus,
    enforceGlobalQuota: true,
    excludeIpadFromQuota: true,
    activeSeatUids: [],
    activeSeatNames: {},
    leaderUid: '',
    adminEmails: [PRIMARY_SUPER_ADMIN_EMAIL],
    gateHeadline: 'โควตาที่นั่งแพ็กเกจเต็มแล้ว',
    announcement: `แพ็กเกจ ${CENTRAL_PACKAGE_TIER_NAMES.plus} รองรับ ${CENTRAL_PACKAGE_TIER_MAX_SEATS.plus} คนพร้อมกัน หากต้องการเพิ่มที่นั่งเป็น ${CENTRAL_PACKAGE_TIER_MAX_SEATS.pro}–${CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise} คนและปลดล็อกเกมเพิ่มเติม สามารถกรอกรหัสคูปองแพ็กเกจ ${CENTRAL_PACKAGE_TIER_NAMES.pro} / ${CENTRAL_PACKAGE_TIER_NAMES.ultra} / ${CENTRAL_PACKAGE_TIER_NAMES.enterprise} ได้ทันที`,
    contactLine: '@tabletopnexus',
    contactUrl: 'https://line.me',
    promptPayInfo:
      'พร้อมเพย์ 08X-XXX-XXXX (แจ้งสลิปทาง LINE เพื่อรับรหัส License Key ทันที)',
    promptPayTarget: '',
    promptPayAccountName: '',
    slipOkEnabled: false,
    packageTiers: DEFAULT_PACKAGE_TIERS.map((t) => ({
      ...t,
      allowedGames: [...t.allowedGames],
    })),
    howToPlayCards: DEFAULT_HOW_TO_PLAY_CARDS.map((c) => ({ ...c })),
    maintenanceMode: false,
    maintenanceTitle: DEFAULT_MAINTENANCE_TITLE,
    maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
    maintenanceEstimatedReturn: '',
    maintenanceUpdatedAt: '',
    appBranding: buildDefaultAppBrandingMeta(),
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function normalizeLicenseCode(raw?: string | null): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}
