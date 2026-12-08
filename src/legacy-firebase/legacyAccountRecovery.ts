import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { getLegacyFirebaseDb } from './firebaseClient';

export interface LegacyFirestoreAccountRecord {
  uid: string;
  accountName: string;
  accountNameLower?: string;
  pinHash?: string;
  email?: string;
  avatarUrl?: string;
  friendCode?: string;
  friends?: string[];
  isSuperAdmin?: boolean;
  packageTier?: string;
  licenseKey?: string;
}

export type LegacyFirestoreAuthResult =
  | { status: 'matched'; record: LegacyFirestoreAccountRecord }
  | { status: 'wrong_pin' }
  | { status: 'requires_legacy_friend_code'; accountName: string }
  | { status: 'not_found' };

export interface LegacyAdminMigrationScanResult {
  users: Array<Record<string, unknown>>;
  leaderboard: Array<Record<string, unknown>>;
  friendRequests: Array<Record<string, unknown>>;
  roomInvites: Array<Record<string, unknown>>;
  scannedAt: string;
}

async function computeLegacySha256Pin(pin: string): Promise<string> {
  const salted = `tabletop_nexus_pin_v1:${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return computeLegacyFallbackPin(pin);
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

function mapFirestoreUserDoc(
  docId: string,
  data: Record<string, unknown>
): LegacyFirestoreAccountRecord | null {
  const accountName = String(data.accountName || '').trim();
  if (!accountName) return null;
  return {
    uid: String(data.uid || docId).trim() || docId,
    accountName,
    accountNameLower: data.accountNameLower
      ? String(data.accountNameLower).trim().toLowerCase()
      : accountName.toLowerCase(),
    pinHash: typeof data.pinHash === 'string' ? data.pinHash.trim() : undefined,
    email: typeof data.email === 'string' ? data.email.trim().toLowerCase() : undefined,
    avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
    friendCode: typeof data.friendCode === 'string' ? data.friendCode.trim() : undefined,
    friends: Array.isArray(data.friends)
      ? data.friends.map((f) => String(f)).filter(Boolean)
      : [],
    isSuperAdmin: Boolean(data.isSuperAdmin),
    packageTier:
      typeof data.packageTier === 'string' ? data.packageTier : undefined,
    licenseKey: typeof data.licenseKey === 'string' ? data.licenseKey : undefined,
  };
}

function toIsoString(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

/**
 * Read-only lookup against legacy Firebase Firestore `users` collection.
 * Used only when Supabase reports an account is not yet present,
 * enabling zero-friction automatic migration on existing player sign-in.
 */
export async function recoverAndAuthenticateLegacyFirestoreAccount(
  identifier: string,
  pin: string,
  legacyFriendCode?: string
): Promise<LegacyFirestoreAuthResult> {
  const cleanId = identifier.trim();
  const cleanPin = pin.trim();
  if (!cleanId || !/^\d{4}$/.test(cleanPin)) {
    return { status: 'not_found' };
  }

  const db = getLegacyFirebaseDb();
  const qLower = cleanId.toLowerCase();
  const qUpper = cleanId.toUpperCase();
  const usersRef = collection(db, 'users');
  const candidateMap = new Map<string, LegacyFirestoreAccountRecord>();

  const collectSnapshot = (
    docs: Array<{ id: string; data: () => Record<string, unknown> }>
  ) => {
    for (const d of docs) {
      const mapped = mapFirestoreUserDoc(d.id, d.data());
      if (mapped) {
        candidateMap.set(mapped.uid, mapped);
      }
    }
  };

  try {
    const queries = [
      getDocs(query(usersRef, where('accountNameLower', '==', qLower), limit(10))),
      getDocs(query(usersRef, where('accountName', '==', cleanId), limit(10))),
      getDocs(query(usersRef, where('friendCode', '==', qUpper), limit(10))),
    ];
    if (cleanId.includes('@')) {
      queries.push(
        getDocs(query(usersRef, where('email', '==', qLower), limit(10)))
      );
    }

    const snapshots = await Promise.allSettled(queries);
    for (const res of snapshots) {
      if (res.status === 'fulfilled') {
        collectSnapshot(
          res.value.docs as Array<{
            id: string;
            data: () => Record<string, unknown>;
          }>
        );
      }
    }

    if (/^[a-zA-Z0-9_-]{3,128}$/.test(cleanId)) {
      const directSnap = await getDoc(doc(db, 'users', cleanId)).catch(() => null);
      if (directSnap && directSnap.exists()) {
        const mapped = mapFirestoreUserDoc(
          directSnap.id,
          directSnap.data() as Record<string, unknown>
        );
        if (mapped) candidateMap.set(mapped.uid, mapped);
      }
    }

    if (candidateMap.size === 0) {
      const boundedSnap = await getDocs(query(usersRef, limit(120))).catch(
        () => null
      );
      if (boundedSnap) {
        for (const d of boundedSnap.docs) {
          const mapped = mapFirestoreUserDoc(
            d.id,
            d.data() as Record<string, unknown>
          );
          if (!mapped) continue;
          const matchesName = mapped.accountName.toLowerCase() === qLower;
          const matchesCode = (mapped.friendCode || '').toUpperCase() === qUpper;
          const matchesEmail = (mapped.email || '').toLowerCase() === qLower;
          const matchesUid = mapped.uid.toLowerCase() === qLower;
          if (matchesName || matchesCode || matchesEmail || matchesUid) {
            candidateMap.set(mapped.uid, mapped);
          }
        }
      }
    }
  } catch {
    return { status: 'not_found' };
  }

  const candidates = Array.from(candidateMap.values());
  if (candidates.length === 0) {
    return { status: 'not_found' };
  }

  const expectedSha = await computeLegacySha256Pin(cleanPin);
  const expectedFb = computeLegacyFallbackPin(cleanPin);

  for (const cand of candidates) {
    if (!cand.pinHash) continue;
    if (cand.pinHash === expectedSha || cand.pinHash === expectedFb) {
      return { status: 'matched', record: cand };
    }
  }

  const legacyNoPin = candidates.find((c) => !c.pinHash);
  if (!legacyNoPin) {
    return { status: 'wrong_pin' };
  }

  const cleanVerifyCode = (legacyFriendCode || '').trim().toLowerCase();
  const isIdentifierCode =
    (legacyNoPin.friendCode || '').trim().toLowerCase() === qLower ||
    legacyNoPin.uid.trim().toLowerCase() === qLower;

  if (
    !isIdentifierCode &&
    cleanVerifyCode !== (legacyNoPin.friendCode || '').trim().toLowerCase()
  ) {
    return {
      status: 'requires_legacy_friend_code',
      accountName: legacyNoPin.accountName,
    };
  }

  return { status: 'matched', record: legacyNoPin };
}

/**
 * Super Admin one-click scanner that reads legacy Firestore collections
 * so records can be smart-merged into Supabase PostgreSQL.
 */
export async function scanLegacyFirestoreForAdminMigration(): Promise<LegacyAdminMigrationScanResult> {
  const db = getLegacyFirebaseDb();
  const [usersSnap, lbSnap, reqSnap, invSnap] = await Promise.all([
    getDocs(query(collection(db, 'users'), limit(1000))),
    getDocs(query(collection(db, 'leaderboard'), limit(1000))),
    getDocs(query(collection(db, 'friend_requests'), limit(1000))),
    getDocs(query(collection(db, 'room_invites'), limit(1000))),
  ]);

  const users = usersSnap.docs.map((d) => {
    const raw = d.data() as Record<string, unknown>;
    return {
      uid: String(raw.uid || d.id),
      accountName: String(raw.accountName || 'ผู้เล่น'),
      accountNameLower: raw.accountNameLower
        ? String(raw.accountNameLower)
        : undefined,
      email: raw.email ? String(raw.email) : undefined,
      avatarUrl: raw.avatarUrl ? String(raw.avatarUrl) : undefined,
      pinHash: raw.pinHash ? String(raw.pinHash) : undefined,
      friendCode: raw.friendCode ? String(raw.friendCode) : undefined,
      friends: Array.isArray(raw.friends)
        ? raw.friends.map(String).filter(Boolean)
        : [],
      packageTier: raw.packageTier ? String(raw.packageTier) : undefined,
      licenseKey: raw.licenseKey ? String(raw.licenseKey) : undefined,
      isSuperAdmin: Boolean(raw.isSuperAdmin),
      isBanned: Boolean(raw.isBanned),
      createdAt: toIsoString(raw.createdAt),
      updatedAt: toIsoString(raw.updatedAt),
    };
  });

  const leaderboard = lbSnap.docs.map((d) => {
    const raw = d.data() as Record<string, unknown>;
    return {
      uid: d.id,
      playerName: raw.playerName ? String(raw.playerName) : undefined,
      overallElo: Number(raw.overallElo ?? 1500),
      matchesPlayed: Number(raw.matchesPlayed ?? 0),
      wins: Number(raw.wins ?? 0),
      favoriteGame: raw.favoriteGame ? String(raw.favoriteGame) : undefined,
      updatedAt: toIsoString(raw.updatedAt),
    };
  });

  const friendRequests = reqSnap.docs.map((d) => {
    const raw = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      fromUid: String(raw.fromUid || ''),
      fromName: String(raw.fromName || 'ผู้เล่น'),
      fromFriendCode: String(raw.fromFriendCode || ''),
      toUid: String(raw.toUid || ''),
      toName: String(raw.toName || 'ผู้เล่น'),
      status:
        raw.status === 'accepted' || raw.status === 'declined'
          ? raw.status
          : 'pending',
      createdAt: toIsoString(raw.createdAt) || new Date().toISOString(),
    };
  });

  const roomInvites = invSnap.docs.map((d) => {
    const raw = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      roomId: String(raw.roomId || ''),
      roomCode: String(raw.roomCode || ''),
      roomName: String(raw.roomName || 'ห้องเกม'),
      fromUid: String(raw.fromUid || ''),
      fromName: String(raw.fromName || 'ผู้เล่น'),
      toUid: String(raw.toUid || ''),
      createdAt: toIsoString(raw.createdAt) || new Date().toISOString(),
    };
  });

  return {
    users,
    leaderboard,
    friendRequests,
    roomInvites,
    scannedAt: new Date().toLocaleTimeString('th-TH'),
  };
}
