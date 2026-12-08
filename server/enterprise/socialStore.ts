import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getSupabaseAdmin } from './supabaseClient.ts';
import { verifyPinScrypt } from './authGuard.ts';
import type {
  CommercialPackageTier,
  EnterpriseFriendRequest,
  EnterpriseRoomInvite,
  EnterpriseUserProfile,
} from './types.ts';
import { upsertUserProfile } from './commercialRepository.ts';

export interface InternalSocialUserRecord extends EnterpriseUserProfile {
  pinHash?: string;
}

export interface SocialFallbackState {
  users: Record<string, InternalSocialUserRecord>;
  friendRequests: Record<string, EnterpriseFriendRequest>;
  roomInvites: Record<string, EnterpriseRoomInvite>;
}

function resolveSocialFallbackFile(): string {
  const explicitDir = (process.env.ENTERPRISE_DATA_DIR || '').trim();
  if (explicitDir) {
    fs.mkdirSync(explicitDir, { recursive: true });
    return path.resolve(explicitDir, '.enterprise-social.json');
  }
  const isNodeTest =
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.includes('--test') ||
    process.argv.includes('--test');
  if (isNodeTest) {
    const tmpDir = path.join(os.tmpdir(), `tabletop-nexus-test-${process.pid}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, '.enterprise-social.json');
  }
  if (process.env.VERCEL === '1' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'tabletop-nexus-social.json');
  }
  return path.resolve(process.cwd(), '.enterprise-social.json');
}

const FALLBACK_FILE = resolveSocialFallbackFile();

function loadFallbackSocialState(): SocialFallbackState {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const raw = fs.readFileSync(FALLBACK_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<SocialFallbackState>;
      return {
        users: parsed.users || {},
        friendRequests: parsed.friendRequests || {},
        roomInvites: parsed.roomInvites || {},
      };
    }
  } catch {
    // Fallback to clean state
  }
  return { users: {}, friendRequests: {}, roomInvites: {} };
}

export const socialState: SocialFallbackState = loadFallbackSocialState();

export function persistSocialState(): void {
  try {
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(socialState, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem errors
  }
}

export function isValidFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export function generateFriendCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = clean.slice(-4).padStart(4, '8');
  const randomDigits = Math.floor(10 + Math.random() * 90);
  return `CT${randomDigits}${suffix}`;
}

export function computeLegacySha256Pin(pin: string): string {
  return crypto
    .createHash('sha256')
    .update(`tabletop_nexus_pin_v1:${pin.trim()}`)
    .digest('hex');
}

function computeLegacyFallbackPin(pin: string): string {
  const salted = `tabletop_nexus_pin_v1:${pin.trim()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < salted.length; i++) {
    const c = salted.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fb_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0)
    .toString(16)
    .padStart(8, '0')}`;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies a 4-digit PIN against modern server scrypt hashes
 * or legacy SHA-256/fallback hashes migrated from Firestore.
 */
export function verifyUserPinHash(
  pin: string,
  storedHash?: string | null
): { matched: boolean; needsScryptUpgrade: boolean } {
  if (!storedHash) return { matched: false, needsScryptUpgrade: false };
  const clean = pin.trim();
  if (storedHash.startsWith('scrypt:')) {
    return {
      matched: verifyPinScrypt(clean, storedHash),
      needsScryptUpgrade: false,
    };
  }
  const legacySha = computeLegacySha256Pin(clean);
  if (timingSafeStringEqual(storedHash, legacySha)) {
    return { matched: true, needsScryptUpgrade: true };
  }
  const legacyFb = computeLegacyFallbackPin(clean);
  if (timingSafeStringEqual(storedHash, legacyFb)) {
    return { matched: true, needsScryptUpgrade: true };
  }
  return { matched: false, needsScryptUpgrade: false };
}

export function sanitizePublicProfile(
  rec: InternalSocialUserRecord
): EnterpriseUserProfile {
  const { pinHash, ...pub } = rec;
  return {
    ...pub,
    accountNameLower:
      pub.accountNameLower || pub.accountName.trim().toLowerCase(),
    friendCode: pub.friendCode || generateFriendCode(pub.uid),
    friends: Array.isArray(pub.friends) ? pub.friends : [],
    favoriteGame: pub.favoriteGame || 'โจรขโมยชีส',
    hasPin: Boolean(pinHash || pub.hasPin),
    updatedAt: pub.updatedAt || pub.lastSeenAt || pub.createdAt,
  };
}

export function mapSupabaseSocialRow(
  row: Record<string, unknown>
): InternalSocialUserRecord {
  const uid = String(row.uid);
  const accountName = String(row.account_name || 'ผู้เล่น');
  const nowIso = new Date().toISOString();
  return {
    uid,
    accountName,
    accountNameLower: row.account_name_lower
      ? String(row.account_name_lower)
      : accountName.trim().toLowerCase(),
    friendCode: row.friend_code
      ? String(row.friend_code)
      : generateFriendCode(uid),
    friends: Array.isArray(row.friends)
      ? row.friends.map((x) => String(x)).filter(Boolean)
      : [],
    pinHash: row.pin_hash ? String(row.pin_hash) : undefined,
    hasPin: Boolean(row.pin_hash),
    email: row.email ? String(row.email) : undefined,
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    elo: Number(row.elo ?? 1200),
    matchesPlayed: Number(row.matches_played ?? 0),
    wins: Number(row.wins ?? 0),
    favoriteGame: row.favorite_game ? String(row.favorite_game) : 'โจรขโมยชีส',
    packageTier: (row.package_tier as CommercialPackageTier) || 'plus',
    licenseCode: row.license_code ? String(row.license_code) : null,
    isSuperAdmin: Boolean(row.is_super_admin),
    isBanned: Boolean(row.is_banned),
    banReason: String(row.ban_reason || ''),
    lastSeenAt: row.last_seen_at ? String(row.last_seen_at) : nowIso,
    createdAt: row.created_at ? String(row.created_at) : nowIso,
    updatedAt: row.updated_at ? String(row.updated_at) : nowIso,
  };
}

export function isMissingSchemaError(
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
    msg.includes('friend_code') ||
    msg.includes('friend_requests') ||
    msg.includes('room_invites') ||
    msg.includes('pin_hash')
  );
}

let cachedV2Ready: { ready: boolean; checkedAt: number } | null = null;

export async function checkSupabaseSocialSchemaReady(
  force = false
): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (!sb) return false;
  if (!force && cachedV2Ready && Date.now() - cachedV2Ready.checkedAt < 20_000) {
    return cachedV2Ready.ready;
  }
  const [uRes, frRes, riRes] = await Promise.all([
    sb
      .from('users')
      .select('uid, friend_code, pin_hash, friends, favorite_game')
      .limit(1),
    sb.from('friend_requests').select('id').limit(1),
    sb.from('room_invites').select('id').limit(1),
  ]);
  const ready = !uRes.error && !frRes.error && !riRes.error;
  cachedV2Ready = { ready, checkedAt: Date.now() };
  return ready;
}

export async function getSupabaseIfV2Ready() {
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const ready = await checkSupabaseSocialSchemaReady();
  return ready ? sb : null;
}

export async function mirrorUserToCommercialFallback(
  rec: InternalSocialUserRecord
): Promise<void> {
  if (getSupabaseAdmin()) return;
  await upsertUserProfile({
    uid: rec.uid,
    accountName: rec.accountName,
    email: rec.email,
    avatarUrl: rec.avatarUrl,
    elo: rec.elo,
    matchesPlayed: rec.matchesPlayed,
    wins: rec.wins,
    packageTier: rec.packageTier,
    licenseCode: rec.licenseCode,
    isSuperAdmin: rec.isSuperAdmin,
    isBanned: rec.isBanned,
    banReason: rec.banReason,
    createdAt: rec.createdAt,
  });
}
