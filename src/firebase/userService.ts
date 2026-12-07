import type { Unsubscribe } from 'firebase/firestore';
import { auth } from './config';
import { recordFriendPlayedWith } from '../utils/friendSortUtils';
import {
  enterpriseFetch,
  exchangeEnterpriseSession,
  hasInMemoryEnterpriseToken,
  setInMemoryEnterpriseToken,
} from '../services/enterpriseAuthSession';
import { enterpriseWsClient } from '../services/enterpriseWsClient';
import {
  mirrorAccountBackupToFirestore,
  recoverAndAuthenticateLegacyFirestoreAccount,
} from './legacyFirestoreAuthFallback';

export interface UserProfile {
  uid: string;
  accountName: string;
  accountNameLower?: string;
  hasPin?: boolean;
  /** @deprecated Server no longer exposes raw PIN hashes; use hasPin instead. */
  pinHash?: string;
  avatarUrl?: string;
  email?: string;
  isSuperAdmin?: boolean;
  licenseKey?: string;
  packageTier?:
    | 'plus'
    | 'pro'
    | 'ultra'
    | 'enterprise'
    | 'starter_4'
    | 'party_8'
    | 'vip_12'
    | 'custom'
    | 'super_admin';
  customSeatLimit?: number;
  isBanned?: boolean;
  friendCode: string;
  friends: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FriendRequestDoc {
  id: string;
  fromUid: string;
  fromName: string;
  fromFriendCode: string;
  toUid: string;
  toName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface RoomInviteDoc {
  id: string;
  roomId: string;
  roomCode: string;
  roomName: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  createdAt: string;
}

interface ServerProfileDto {
  uid: string;
  accountName: string;
  accountNameLower?: string;
  hasPin?: boolean;
  avatarUrl?: string;
  email?: string;
  isSuperAdmin?: boolean;
  licenseCode?: string | null;
  packageTier?: UserProfile['packageTier'];
  isBanned?: boolean;
  friendCode?: string;
  friends?: string[];
  createdAt?: string;
  updatedAt?: string;
  lastSeenAt?: string;
}

interface SocialStateDto {
  profile: ServerProfileDto | null;
  incomingRequests: FriendRequestDoc[];
  outgoingRequests: FriendRequestDoc[];
  roomInvites: RoomInviteDoc[];
}

function mapServerProfile(dto: ServerProfileDto): UserProfile {
  const now = new Date().toISOString();
  return {
    uid: dto.uid,
    accountName: dto.accountName || 'ผู้เล่น',
    accountNameLower:
      dto.accountNameLower || (dto.accountName || '').trim().toLowerCase(),
    hasPin: Boolean(dto.hasPin),
    avatarUrl: dto.avatarUrl || undefined,
    email: dto.email || undefined,
    isSuperAdmin: Boolean(dto.isSuperAdmin),
    licenseKey: dto.licenseCode || undefined,
    packageTier: dto.packageTier || 'plus',
    isBanned: Boolean(dto.isBanned),
    friendCode: dto.friendCode || `CT00${dto.uid.slice(-4).toUpperCase()}`,
    friends: Array.isArray(dto.friends) ? dto.friends : [],
    createdAt: dto.createdAt || now,
    updatedAt: dto.updatedAt || dto.lastSeenAt || now,
  };
}

export function isValidFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export async function hashAccountPin(pin: string): Promise<string> {
  const cleanPin = pin.trim();
  if (!isValidFourDigitPin(cleanPin)) {
    throw new Error('รหัส PIN ต้องเป็นตัวเลข 4 หลักเท่านั้น (เช่น 1234)');
  }
  const salted = `tabletop_nexus_pin_v1:${cleanPin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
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

export class LegacyPinMigrationRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LegacyPinMigrationRequiredError';
  }
}

async function ensureSessionForMutation(
  uid?: string,
  accountName?: string
): Promise<void> {
  if (hasInMemoryEnterpriseToken()) return;
  if (!uid) return;
  await exchangeEnterpriseSession({
    uid,
    accountName: accountName || 'ผู้เล่น',
  });
}

// ----------------------------------------------------------------------------
// Shared WebSocket + HTTP Social State Cache per UID (Zero Firestore Listeners)
// ----------------------------------------------------------------------------

interface SocialChannelBucket {
  latest: {
    profile: UserProfile | null;
    incomingRequests: FriendRequestDoc[];
    outgoingRequests: FriendRequestDoc[];
    roomInvites: RoomInviteDoc[];
  } | null;
  listeners: Set<
    (state: {
      profile: UserProfile | null;
      incomingRequests: FriendRequestDoc[];
      outgoingRequests: FriendRequestDoc[];
      roomInvites: RoomInviteDoc[];
    }) => void
  >;
  unsubWs: (() => void) | null;
  inflight: Promise<void> | null;
}

const socialBuckets = new Map<string, SocialChannelBucket>();

async function refreshUserSocialBucket(uid: string): Promise<void> {
  const bucket = socialBuckets.get(uid);
  if (!bucket) return;
  if (bucket.inflight) return bucket.inflight;

  const task = (async () => {
    try {
      const dto = await enterpriseFetch<SocialStateDto>(
        `/api/enterprise/friends/state/${encodeURIComponent(uid)}`
      );
      const inviteMaxAgeMs = 24 * 60 * 60 * 1000;
      const nowMs = Date.now();
      const activeInvites = (dto.roomInvites || []).filter((inv) => {
        const ts = inv.createdAt ? Date.parse(inv.createdAt) : Number.NaN;
        return Number.isNaN(ts) || nowMs - ts < inviteMaxAgeMs;
      });

      const normalized = {
        profile: dto.profile ? mapServerProfile(dto.profile) : null,
        incomingRequests: dto.incomingRequests || [],
        outgoingRequests: dto.outgoingRequests || [],
        roomInvites: activeInvites,
      };
      bucket.latest = normalized;
      bucket.listeners.forEach((cb) => {
        try {
          cb(normalized);
        } catch {
          // Isolate listener errors
        }
      });
    } catch {
      // Keep last known state on transient network errors
    } finally {
      bucket.inflight = null;
    }
  })();

  bucket.inflight = task;
  return task;
}

function subscribeUserSocialBucket(
  uid: string,
  listener: (state: {
    profile: UserProfile | null;
    incomingRequests: FriendRequestDoc[];
    outgoingRequests: FriendRequestDoc[];
    roomInvites: RoomInviteDoc[];
  }) => void
): Unsubscribe {
  let bucket = socialBuckets.get(uid);
  if (!bucket) {
    bucket = {
      latest: null,
      listeners: new Set(),
      unsubWs: null,
      inflight: null,
    };
    socialBuckets.set(uid, bucket);
    bucket.unsubWs = enterpriseWsClient.subscribe(`user:${uid}`, () => {
      void refreshUserSocialBucket(uid);
    });
  }

  bucket.listeners.add(listener);
  if (bucket.latest) {
    queueMicrotask(() => {
      if (bucket?.latest) listener(bucket.latest);
    });
  }
  void refreshUserSocialBucket(uid);

  return () => {
    const current = socialBuckets.get(uid);
    if (!current) return;
    current.listeners.delete(listener);
    if (current.listeners.size === 0) {
      current.unsubWs?.();
      socialBuckets.delete(uid);
    }
  };
}

// ----------------------------------------------------------------------------
// Account & PIN Auth (Supabase-backed via Express Enterprise API)
// ----------------------------------------------------------------------------

export async function isAccountNameTaken(
  accountName: string,
  excludeUid?: string
): Promise<boolean> {
  const clean = accountName.trim();
  if (!clean) return false;
  const qs = new URLSearchParams({ name: clean });
  if (excludeUid) qs.set('excludeUid', excludeUid);
  const res = await enterpriseFetch<{ taken: boolean }>(
    `/api/enterprise/users/check-name?${qs.toString()}`
  );
  return Boolean(res.taken);
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;
  try {
    const res = await enterpriseFetch<{ profile: ServerProfileDto }>(
      `/api/enterprise/users/${encodeURIComponent(cleanUid)}`
    );
    return res.profile ? mapServerProfile(res.profile) : null;
  } catch (err) {
    const e = err as Error & { status?: number };
    if (e.status === 404) return null;
    return null;
  }
}

export async function registerOrUpdateUserProfile(
  uid: string,
  accountName: string,
  options?: {
    pin?: string;
    allowAutoSuffix?: boolean;
    email?: string | null;
    isSuperAdmin?: boolean;
    avatarUrl?: string | null;
    friendCode?: string;
    friends?: string[];
  }
): Promise<UserProfile> {
  const cleanName = accountName.trim().slice(0, 50);
  if (cleanName.length < 2) {
    throw new Error('กรุณาตั้งชื่อ Account อย่างน้อย 2 ตัวอักษร');
  }

  let firebaseIdToken: string | undefined;
  try {
    if (auth.currentUser && auth.currentUser.uid === uid) {
      firebaseIdToken = await auth.currentUser.getIdToken().catch(() => undefined);
    }
  } catch {
    // Ignore Firebase token errors for non-Google PIN users
  }

  const res = await enterpriseFetch<{
    token: string;
    profile: ServerProfileDto;
  }>('/api/enterprise/users/register', {
    method: 'POST',
    body: JSON.stringify({
      uid,
      accountName: cleanName,
      pin: options?.pin,
      allowAutoSuffix: options?.allowAutoSuffix,
      email: options?.email,
      avatarUrl: options?.avatarUrl,
      friendCode: options?.friendCode,
      friends: options?.friends,
      firebaseIdToken,
    }),
  });

  if (res.token) {
    setInMemoryEnterpriseToken(res.token);
  }
  const mapped = mapServerProfile(res.profile);
  if (typeof window !== 'undefined') {
    localStorage.setItem('tabletop_player_name', mapped.accountName);
    localStorage.setItem('tabletop_account_logged_in', '1');
  }
  void mirrorAccountBackupToFirestore({
    uid: mapped.uid,
    accountName: mapped.accountName,
    pin: options?.pin,
    email: mapped.email,
    friendCode: mapped.friendCode,
    friends: mapped.friends,
    isSuperAdmin: mapped.isSuperAdmin,
    packageTier: mapped.packageTier,
    createdAt: mapped.createdAt,
    updatedAt: mapped.updatedAt,
  });
  void refreshUserSocialBucket(mapped.uid);
  return mapped;
}

export async function updateAccountPin(
  uid: string,
  newPin: string
): Promise<UserProfile | null> {
  if (!isValidFourDigitPin(newPin)) {
    throw new Error('รหัส PIN ต้องเป็นตัวเลข 4 หลักเท่านั้น (เช่น 1234)');
  }
  await ensureSessionForMutation(uid);
  const res = await enterpriseFetch<{ profile: ServerProfileDto }>(
    `/api/enterprise/users/${encodeURIComponent(uid)}/pin`,
    {
      method: 'PATCH',
      body: JSON.stringify({ newPin: newPin.trim() }),
    }
  );
  void refreshUserSocialBucket(uid);
  const mapped = res.profile ? mapServerProfile(res.profile) : null;
  if (mapped) {
    void mirrorAccountBackupToFirestore({
      uid: mapped.uid,
      accountName: mapped.accountName,
      pin: newPin.trim(),
      email: mapped.email,
      friendCode: mapped.friendCode,
      friends: mapped.friends,
      isSuperAdmin: mapped.isSuperAdmin,
      packageTier: mapped.packageTier,
      createdAt: mapped.createdAt,
      updatedAt: mapped.updatedAt,
    });
  }
  return mapped;
}

export async function findUsersByQuery(
  searchText: string,
  excludeUid?: string
): Promise<UserProfile[]> {
  const trimmed = searchText.trim();
  if (!trimmed) return [];
  const qs = new URLSearchParams({ q: trimmed });
  if (excludeUid) qs.set('excludeUid', excludeUid);
  const res = await enterpriseFetch<{ items: ServerProfileDto[] }>(
    `/api/enterprise/users/search?${qs.toString()}`
  );
  return (res.items || []).map(mapServerProfile);
}

export async function authenticateExistingAccount(
  identifier: string,
  pin: string,
  legacyFriendCode?: string
): Promise<UserProfile> {
  const cleanId = identifier.trim();
  if (!cleanId) {
    throw new Error('กรุณากรอกชื่อ Account หรือรหัสเพื่อน (Friend Code)');
  }
  const cleanPin = pin.trim();
  if (!isValidFourDigitPin(cleanPin)) {
    throw new Error('กรุณากรอกรหัส PIN 4 หลัก (ตัวเลข 0–9)');
  }

  try {
    const res = await enterpriseFetch<{
      token: string;
      profile: ServerProfileDto;
    }>('/api/enterprise/users/login-pin', {
      method: 'POST',
      body: JSON.stringify({
        identifier: cleanId,
        pin: cleanPin,
        legacyFriendCode,
      }),
    });

    if (res.token) {
      setInMemoryEnterpriseToken(res.token);
    }
    const mapped = mapServerProfile(res.profile);
    void refreshUserSocialBucket(mapped.uid);
    return mapped;
  } catch (err) {
    const e = err as Error & {
      status?: number;
      data?: {
        requiresLegacyFriendCode?: boolean;
        notFound?: boolean;
        error?: string;
      };
    };
    if (e.status === 409 && e.data?.requiresLegacyFriendCode) {
      throw new LegacyPinMigrationRequiredError(
        e.data.error ||
          'กรุณากรอกรหัสเพื่อน (Friend Code) เพื่อยืนยันตัวตนบัญชีเดิม'
      );
    }

    // Automatic legacy Firestore recovery when account is not yet migrated to Enterprise Server
    const looksNotFound =
      Boolean(e.data?.notFound) ||
      (e.status === 401 && (e.message || '').includes('ไม่พบบัญชี'));
    if (looksNotFound) {
      const recovered = await recoverAndAuthenticateLegacyFirestoreAccount(
        cleanId,
        cleanPin,
        legacyFriendCode
      );
      if (recovered.status === 'requires_legacy_friend_code') {
        throw new LegacyPinMigrationRequiredError(
          'บัญชีเดิมนี้สร้างก่อนระบบ PIN 4 หลัก กรุณากรอกรหัสเพื่อน (Friend Code เช่น CT...) เพื่อยืนยันตัวตนและตั้งรหัส PIN นี้'
        );
      }
      if (recovered.status === 'wrong_pin') {
        throw new Error('รหัส PIN 4 หลักไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
      }
      if (recovered.status === 'matched') {
        const rec = recovered.record;
        const syncedProfile = await registerOrUpdateUserProfile(
          rec.uid,
          rec.accountName,
          {
            pin: cleanPin,
            email: rec.email,
            avatarUrl: rec.avatarUrl,
            friendCode: rec.friendCode,
            friends: rec.friends,
            allowAutoSuffix: false,
          }
        );
        return syncedProfile;
      }
    }

    throw err;
  }
}

export function listenToUserProfile(
  uid: string,
  onUpdate: (profile: UserProfile | null) => void
): Unsubscribe {
  return subscribeUserSocialBucket(uid, (state) => {
    onUpdate(state.profile);
  });
}

// ----------------------------------------------------------------------------
// Friends & Room Invites (Supabase-backed via Express Enterprise API)
// ----------------------------------------------------------------------------

export async function sendFriendRequest(
  fromProfile: UserProfile,
  toProfile: UserProfile
): Promise<void> {
  if (fromProfile.uid === toProfile.uid) {
    throw new Error('ไม่สามารถเพิ่มตัวเองเป็นเพื่อนได้');
  }
  if (fromProfile.friends.includes(toProfile.uid)) {
    throw new Error(`คุณเป็นเพื่อนกับ ${toProfile.accountName} อยู่แล้ว`);
  }
  await ensureSessionForMutation(fromProfile.uid, fromProfile.accountName);
  await enterpriseFetch('/api/enterprise/friends/request', {
    method: 'POST',
    body: JSON.stringify({ toUid: toProfile.uid }),
  });
  void refreshUserSocialBucket(fromProfile.uid);
}

export async function respondToFriendRequest(
  request: FriendRequestDoc,
  accept: boolean
): Promise<void> {
  await ensureSessionForMutation(request.toUid, request.toName);
  await enterpriseFetch('/api/enterprise/friends/respond', {
    method: 'POST',
    body: JSON.stringify({ requestId: request.id, accept }),
  });
  void refreshUserSocialBucket(request.toUid);
}

export function listenToIncomingFriendRequests(
  uid: string,
  onUpdate: (requests: FriendRequestDoc[]) => void
): Unsubscribe {
  return subscribeUserSocialBucket(uid, (state) => {
    onUpdate(state.incomingRequests);
  });
}

export function listenToOutgoingFriendRequests(
  uid: string,
  onUpdate: (requests: FriendRequestDoc[]) => void
): Unsubscribe {
  return subscribeUserSocialBucket(uid, (state) => {
    onUpdate(state.outgoingRequests);
  });
}

export async function getFriendsProfiles(
  friendUids: string[]
): Promise<UserProfile[]> {
  if (!friendUids || friendUids.length === 0) return [];
  const res = await enterpriseFetch<{ items: ServerProfileDto[] }>(
    '/api/enterprise/users/batch',
    {
      method: 'POST',
      body: JSON.stringify({ uids: friendUids }),
    }
  );
  return (res.items || []).map(mapServerProfile);
}

export async function sendRoomInviteToFriend(
  room: { id: string; roomCode: string; roomName?: string },
  fromProfile: UserProfile,
  toUid: string
): Promise<void> {
  await ensureSessionForMutation(fromProfile.uid, fromProfile.accountName);
  await enterpriseFetch('/api/enterprise/invites', {
    method: 'POST',
    body: JSON.stringify({
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName || `โต๊ะหนูขโมยชีส #${room.roomCode}`,
      fromName: fromProfile.accountName,
      toUid,
    }),
  });
  recordFriendPlayedWith(toUid);
}

export function listenToRoomInvites(
  uid: string,
  onUpdate: (invites: RoomInviteDoc[]) => void
): Unsubscribe {
  return subscribeUserSocialBucket(uid, (state) => {
    onUpdate(state.roomInvites);
  });
}

export async function dismissRoomInvite(inviteId: string): Promise<void> {
  await enterpriseFetch(
    `/api/enterprise/invites/${encodeURIComponent(inviteId)}`,
    { method: 'DELETE' }
  );
  for (const uid of socialBuckets.keys()) {
    void refreshUserSocialBucket(uid);
  }
}

export async function updateUserAvatar(
  uid: string,
  avatarUrl: string
): Promise<UserProfile | null> {
  await ensureSessionForMutation(uid);
  const res = await enterpriseFetch<{ profile: ServerProfileDto }>(
    `/api/enterprise/users/${encodeURIComponent(uid)}/avatar`,
    {
      method: 'PATCH',
      body: JSON.stringify({ avatarUrl }),
    }
  );
  if (typeof window !== 'undefined') {
    localStorage.setItem('tabletop_player_avatar', avatarUrl);
  }
  void refreshUserSocialBucket(uid);
  return res.profile ? mapServerProfile(res.profile) : null;
}

export async function addInstantMutualFriendByCodeOrUid(
  myProfile: UserProfile,
  codeOrUid: string
): Promise<UserProfile> {
  const clean = codeOrUid.trim();
  if (!clean) throw new Error('ไม่พบรหัสเพื่อนจาก QR Code หรือลิงก์');

  let extractedCode = clean;
  try {
    if (clean.includes('addFriend=')) {
      const urlObj = new URL(clean, window.location.origin);
      const param = urlObj.searchParams.get('addFriend');
      if (param) extractedCode = param.trim();
    }
  } catch {
    // Keep raw string
  }

  await ensureSessionForMutation(myProfile.uid, myProfile.accountName);
  const res = await enterpriseFetch<{ friend: ServerProfileDto }>(
    '/api/enterprise/friends/instant',
    {
      method: 'POST',
      body: JSON.stringify({ targetCodeOrUid: extractedCode }),
    }
  );
  void refreshUserSocialBucket(myProfile.uid);
  return mapServerProfile(res.friend);
}

export async function addInstantFriendFromRoomSeat(
  myProfile: UserProfile,
  seatPlayer: { id: string; name: string; avatarUrl?: string }
): Promise<UserProfile> {
  if (seatPlayer.id === myProfile.uid) {
    throw new Error('ไม่สามารถแอดตัวเองเป็นเพื่อนได้');
  }
  await ensureSessionForMutation(myProfile.uid, myProfile.accountName);
  const res = await enterpriseFetch<{ friend: ServerProfileDto }>(
    '/api/enterprise/friends/instant',
    {
      method: 'POST',
      body: JSON.stringify({
        targetCodeOrUid: seatPlayer.id,
        fallbackAccountName: seatPlayer.name,
        fallbackAvatarUrl: seatPlayer.avatarUrl,
      }),
    }
  );
  recordFriendPlayedWith(seatPlayer.id);
  void refreshUserSocialBucket(myProfile.uid);
  return mapServerProfile(res.friend);
}
