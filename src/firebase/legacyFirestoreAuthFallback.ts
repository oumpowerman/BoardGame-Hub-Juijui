import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from './config';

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

function mapToFirestoreSafeTier(
  tier?: string,
  isSuperAdmin?: boolean
): 'starter_4' | 'party_8' | 'vip_12' | 'custom' | 'super_admin' {
  if (isSuperAdmin || tier === 'super_admin') return 'super_admin';
  if (tier === 'pro' || tier === 'party_8') return 'party_8';
  if (tier === 'ultra' || tier === 'enterprise' || tier === 'vip_12') {
    return 'vip_12';
  }
  if (tier === 'custom') return 'custom';
  return 'starter_4';
}

/**
 * Best-effort write-through backup of player accounts to Firestore `users/{uid}`
 * (strictly conforming to firestore.rules validation) so accounts survive
 * hybrid-local sandbox restarts when Supabase is not yet connected.
 */
export async function mirrorAccountBackupToFirestore(params: {
  uid: string;
  accountName: string;
  pin?: string;
  email?: string;
  friendCode: string;
  friends?: string[];
  isSuperAdmin?: boolean;
  packageTier?: string;
  createdAt?: string;
  updatedAt?: string;
}): Promise<void> {
  const cleanUid = params.uid.trim();
  const cleanName = params.accountName.trim().slice(0, 50);
  const cleanFriendCode = params.friendCode.trim().slice(0, 16);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid) || !cleanName || !cleanFriendCode) {
    return;
  }

  try {
    const payload: Record<string, unknown> = {
      uid: cleanUid,
      accountName: cleanName,
      accountNameLower: cleanName.toLowerCase(),
      friendCode: cleanFriendCode,
      friends: Array.isArray(params.friends)
        ? params.friends.slice(0, 200)
        : [],
      isSuperAdmin: Boolean(params.isSuperAdmin),
      packageTier: mapToFirestoreSafeTier(
        params.packageTier,
        params.isSuperAdmin
      ),
      updatedAt: params.updatedAt || new Date().toISOString(),
    };
    if (params.createdAt) {
      payload.createdAt = params.createdAt;
    }
    if (params.email && params.email.trim().length <= 120) {
      payload.email = params.email.trim().toLowerCase();
    }
    if (params.pin && /^\d{4}$/.test(params.pin.trim())) {
      payload.pinHash = await computeLegacySha256Pin(params.pin.trim());
    }

    await setDoc(doc(db, 'users', cleanUid), payload, { merge: true });
  } catch {
    // Non-blocking fallback backup; never interrupt primary login/registration
  }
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

/**
 * Fallback lookup against legacy Firebase Firestore `users` collection.
 * Used only when the Enterprise Server reports an account is not yet present,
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

    // Direct document ID lookup if identifier looks like a valid UID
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

    // Case-insensitive bounded fallback for very old docs missing accountNameLower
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
