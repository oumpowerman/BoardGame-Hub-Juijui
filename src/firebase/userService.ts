import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  onSnapshot,
  Unsubscribe,
  arrayUnion,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './config';
import { recordFriendPlayedWith } from '../utils/friendSortUtils';

export interface UserProfile {
  uid: string;
  accountName: string;
  accountNameLower?: string;
  pinHash?: string;
  avatarUrl?: string;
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

function generateFriendCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = clean.slice(-4).padStart(4, '8');
  const randomDigits = Math.floor(10 + Math.random() * 90);
  return `CT${randomDigits}${suffix}`;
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
  // Fallback deterministic hash if SubtleCrypto is unavailable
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

// Check if an account name is already used (case-insensitive) by another UID
export async function isAccountNameTaken(
  accountName: string,
  excludeUid?: string
): Promise<boolean> {
  const clean = accountName.trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();

  try {
    const [byLowerSnap, byExactSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users'),
          where('accountNameLower', '==', lower),
          limit(10)
        )
      ),
      getDocs(
        query(
          collection(db, 'users'),
          where('accountName', '==', clean),
          limit(10)
        )
      ),
    ]);

    const directHits = [...byLowerSnap.docs, ...byExactSnap.docs];
    if (
      directHits.some((d) => {
        const data = d.data() as UserProfile;
        return data.uid !== excludeUid;
      })
    ) {
      return true;
    }

    // Fallback check for legacy accounts created before accountNameLower existed
    const legacySnap = await getDocs(query(collection(db, 'users'), limit(250)));
    return legacySnap.docs.some((d) => {
      const data = d.data() as UserProfile;
      if (excludeUid && data.uid === excludeUid) return false;
      return data.accountName.trim().toLowerCase() === lower;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

// 1. Get User Profile from Firestore
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// 2. Register or Update User Account Name (Enforces Unique Name + Optional 4-Digit PIN)
export async function registerOrUpdateUserProfile(
  uid: string,
  accountName: string,
  options?: { pin?: string; allowAutoSuffix?: boolean }
): Promise<UserProfile> {
  let cleanName = accountName.trim().slice(0, 50);
  if (cleanName.length < 2) {
    throw new Error('กรุณาตั้งชื่อ Account อย่างน้อย 2 ตัวอักษร');
  }

  const pinHash = options?.pin ? await hashAccountPin(options.pin) : undefined;
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;

  try {
    const existingSnap = await getDoc(userRef);

    // Check duplicate name against other users
    const taken = await isAccountNameTaken(cleanName, uid);
    if (taken) {
      if (options?.allowAutoSuffix) {
        const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || '99';
        cleanName = `${cleanName.slice(0, 42)}_${suffix}`;
        const suffixTaken = await isAccountNameTaken(cleanName, uid);
        if (suffixTaken) {
          cleanName = `${cleanName.slice(0, 38)}_${Date.now().toString().slice(-4)}`;
        }
      } else {
        throw new Error(
          `ชื่อบัญชี "${cleanName}" มีผู้ใช้งานแล้ว กรุณาใช้ชื่ออื่น หรือเข้าสู่ระบบด้วยบัญชีเดิมพร้อมรหัส PIN`
        );
      }
    }

    const now = new Date().toISOString();
    const accountNameLower = cleanName.toLowerCase();

    if (existingSnap.exists()) {
      const existing = existingSnap.data() as UserProfile;
      const updated: UserProfile = {
        ...existing,
        accountName: cleanName,
        accountNameLower,
        ...(pinHash ? { pinHash } : {}),
        updatedAt: now,
      };
      await setDoc(userRef, updated);
      if (typeof window !== 'undefined') {
        localStorage.setItem('tabletop_player_name', cleanName);
        localStorage.setItem('tabletop_account_logged_in', '1');
      }
      return updated;
    }

    const newProfile: UserProfile = {
      uid,
      accountName: cleanName,
      accountNameLower,
      ...(pinHash ? { pinHash } : {}),
      friendCode: generateFriendCode(uid),
      friends: [],
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(userRef, newProfile);
    if (typeof window !== 'undefined') {
      localStorage.setItem('tabletop_player_name', cleanName);
      localStorage.setItem('tabletop_account_logged_in', '1');
    }
    return newProfile;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('มีผู้ใช้งานแล้ว') ||
        error.message.includes('กรุณาตั้งชื่อ') ||
        error.message.includes('รหัส PIN'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// 2.5 Update or Set 4-Digit Account PIN
export async function updateAccountPin(
  uid: string,
  newPin: string
): Promise<UserProfile | null> {
  const pinHash = await hashAccountPin(newPin);
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    const existing = snap.data() as UserProfile;
    const now = new Date().toISOString();
    const updated: UserProfile = {
      ...existing,
      accountNameLower: existing.accountName.trim().toLowerCase(),
      pinHash,
      updatedAt: now,
    };
    await setDoc(userRef, updated);
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// 3. Direct Firestore Query Lookup by Account Name, Friend Code, or UID (No 50-doc blind cap)
export async function findUsersByQuery(
  searchText: string,
  excludeUid?: string
): Promise<UserProfile[]> {
  const trimmed = searchText.trim();
  if (!trimmed) return [];
  const qLower = trimmed.toLowerCase();
  const qUpper = trimmed.toUpperCase();
  const path = 'users';

  try {
    const [byLowerExact, byNamePrefix, byExactName, byFriendCode] =
      await Promise.all([
        getDocs(
          query(
            collection(db, 'users'),
            where('accountNameLower', '==', qLower),
            limit(10)
          )
        ),
        getDocs(
          query(
            collection(db, 'users'),
            where('accountNameLower', '>=', qLower),
            where('accountNameLower', '<=', `${qLower}\uf8ff`),
            limit(20)
          )
        ),
        getDocs(
          query(
            collection(db, 'users'),
            where('accountName', '==', trimmed),
            limit(10)
          )
        ),
        getDocs(
          query(
            collection(db, 'users'),
            where('friendCode', '==', qUpper),
            limit(10)
          )
        ),
      ]);

    const byUidMap = new Map<string, UserProfile>();
    const addDocIfMatch = (data: UserProfile) => {
      if (excludeUid && data.uid === excludeUid) return;
      if (!byUidMap.has(data.uid)) {
        byUidMap.set(data.uid, data);
      }
    };

    [
      ...byLowerExact.docs,
      ...byNamePrefix.docs,
      ...byExactName.docs,
      ...byFriendCode.docs,
    ].forEach((d) => addDocIfMatch(d.data() as UserProfile));

    // Direct UID lookup when search looks like a document ID
    if (!trimmed.includes(' ') && trimmed.length >= 8) {
      try {
        const directSnap = await getDoc(doc(db, 'users', trimmed));
        if (directSnap.exists()) {
          addDocIfMatch(directSnap.data() as UserProfile);
        }
      } catch {
        // Ignore invalid document ID format
      }
    }

    // Broaden substring / legacy fallback if direct indexed queries found < 10 results
    if (byUidMap.size < 10) {
      const legacySnap = await getDocs(
        query(collection(db, 'users'), limit(250))
      );
      legacySnap.docs.forEach((d) => {
        const data = d.data() as UserProfile;
        if (excludeUid && data.uid === excludeUid) return;
        const matchName = data.accountName.toLowerCase().includes(qLower);
        const matchCode = data.friendCode.toLowerCase().includes(qLower);
        const matchUid = data.uid.toLowerCase() === qLower;
        if (matchName || matchCode || matchUid) {
          addDocIfMatch(data);
        }
      });
    }

    return Array.from(byUidMap.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export class LegacyPinMigrationRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LegacyPinMigrationRequiredError';
  }
}

// 3.5 Authenticate Existing Account using Name/FriendCode + 4-Digit PIN
export async function authenticateExistingAccount(
  identifier: string,
  pin: string,
  legacyFriendCode?: string
): Promise<UserProfile> {
  const cleanId = identifier.trim();
  if (!cleanId) {
    throw new Error('กรุณากรอกชื่อ Account หรือรหัสเพื่อน (Friend Code)');
  }

  const matched = await findUsersByQuery(cleanId);
  const qLower = cleanId.toLowerCase();
  const exactMatches = matched.filter(
    (u) =>
      u.accountName.trim().toLowerCase() === qLower ||
      u.friendCode.trim().toLowerCase() === qLower ||
      u.uid.trim().toLowerCase() === qLower
  );

  const candidates = exactMatches.length > 0 ? exactMatches : matched;
  if (candidates.length === 0) {
    throw new Error(
      `ไม่พบบัญชี "${cleanId}" ในระบบ กรุณาตรวจสอบชื่อบัญชีหรือสมัครตั้งชื่อใหม่`
    );
  }

  const cleanPin = pin.trim();
  if (!isValidFourDigitPin(cleanPin)) {
    throw new Error('กรุณากรอกรหัส PIN 4 หลัก (ตัวเลข 0–9)');
  }
  const enteredPinHash = await hashAccountPin(cleanPin);

  // If multiple legacy accounts shared the same name, prefer the one whose PIN matches
  const pinMatchedCandidate = candidates.find(
    (c) => c.pinHash && c.pinHash === enteredPinHash
  );
  if (pinMatchedCandidate) {
    // Backfill accountNameLower if missing
    if (!pinMatchedCandidate.accountNameLower) {
      await setDoc(
        doc(db, 'users', pinMatchedCandidate.uid),
        {
          ...pinMatchedCandidate,
          accountNameLower: pinMatchedCandidate.accountName.trim().toLowerCase(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
    return pinMatchedCandidate;
  }

  // If any candidate already has a PIN set, reject wrong PIN
  const pinProtected = candidates.find((c) => Boolean(c.pinHash));
  if (pinProtected && !candidates.some((c) => !c.pinHash)) {
    throw new Error('รหัส PIN 4 หลักไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
  }

  // Handle legacy account created prior to PIN system (no pinHash yet)
  const legacyTarget = candidates.find((c) => !c.pinHash);
  if (!legacyTarget) {
    throw new Error('รหัส PIN 4 หลักไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
  }

  const cleanVerifyCode = (legacyFriendCode || '').trim().toLowerCase();
  const isIdentifierFriendCode =
    legacyTarget.friendCode.trim().toLowerCase() === qLower ||
    legacyTarget.uid.trim().toLowerCase() === qLower;

  if (
    !isIdentifierFriendCode &&
    cleanVerifyCode !== legacyTarget.friendCode.trim().toLowerCase()
  ) {
    throw new LegacyPinMigrationRequiredError(
      'บัญชีนี้สร้างไว้ก่อนระบบ PIN 4 หลัก กรุณากรอกรหัสเพื่อน (Friend Code เช่น CT...) เพื่อยืนยันตัวตนและตั้งรหัส PIN 4 หลักนี้เป็น PIN ประจำบัญชี'
    );
  }

  // Verify succeeded — migrate legacy account by saving the new 4-digit PIN & accountNameLower
  const updated: UserProfile = {
    ...legacyTarget,
    accountNameLower: legacyTarget.accountName.trim().toLowerCase(),
    pinHash: enteredPinHash,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'users', legacyTarget.uid), updated);
  return updated;
}

// 4. Listen to current user's profile in real time
export function listenToUserProfile(
  uid: string,
  onUpdate: (profile: UserProfile | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as UserProfile);
      } else {
        onUpdate(null);
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }
  );
}

// 5. Send a Friend Request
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

  const requestId = `freq_${fromProfile.uid}_${toProfile.uid}`;
  const path = `friend_requests/${requestId}`;

  const payload: Omit<FriendRequestDoc, 'id'> = {
    fromUid: fromProfile.uid,
    fromName: fromProfile.accountName,
    fromFriendCode: fromProfile.friendCode,
    toUid: toProfile.uid,
    toName: toProfile.accountName,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'friend_requests', requestId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// 6. Accept or Decline Friend Request
export async function respondToFriendRequest(
  request: FriendRequestDoc,
  accept: boolean
): Promise<void> {
  const reqRef = doc(db, 'friend_requests', request.id);
  try {
    if (accept) {
      await updateDoc(reqRef, { status: 'accepted' });
      // Add each other to friends list in /users/{uid}
      await updateDoc(doc(db, 'users', request.fromUid), {
        friends: arrayUnion(request.toUid),
        updatedAt: new Date().toISOString(),
      });
      await updateDoc(doc(db, 'users', request.toUid), {
        friends: arrayUnion(request.fromUid),
        updatedAt: new Date().toISOString(),
      });
    } else {
      await deleteDoc(reqRef);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friend_requests/${request.id}`);
  }
}

// 7. Listen to Incoming Pending Friend Requests
export function listenToIncomingFriendRequests(
  uid: string,
  onUpdate: (requests: FriendRequestDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'friend_requests'),
    where('toUid', '==', uid),
    where('status', '==', 'pending')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendRequestDoc[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FriendRequestDoc, 'id'>),
      }));
      onUpdate(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'friend_requests');
    }
  );
}

// 8. Listen to Outgoing Pending Friend Requests
export function listenToOutgoingFriendRequests(
  uid: string,
  onUpdate: (requests: FriendRequestDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'friend_requests'),
    where('fromUid', '==', uid),
    where('status', '==', 'pending')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendRequestDoc[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FriendRequestDoc, 'id'>),
      }));
      onUpdate(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'friend_requests');
    }
  );
}

// 9. Fetch Full UserProfiles for a list of Friend UIDs
export async function getFriendsProfiles(friendUids: string[]): Promise<UserProfile[]> {
  if (!friendUids || friendUids.length === 0) return [];
  const profiles: UserProfile[] = [];
  for (const fUid of friendUids) {
    try {
      const snap = await getDoc(doc(db, 'users', fUid));
      if (snap.exists()) {
        profiles.push(snap.data() as UserProfile);
      }
    } catch {
      // Skip missing friend doc
    }
  }
  return profiles;
}

// 10. Send Room Invite to an Accepted Friend
export async function sendRoomInviteToFriend(
  room: { id: string; roomCode: string; roomName?: string },
  fromProfile: UserProfile,
  toUid: string
): Promise<void> {
  const inviteId = `inv_${room.roomCode}_${fromProfile.uid}_${toUid}`;
  const path = `room_invites/${inviteId}`;
  try {
    await setDoc(doc(db, 'room_invites', inviteId), {
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName || `โต๊ะหนูขโมยชีส #${room.roomCode}`,
      fromUid: fromProfile.uid,
      fromName: fromProfile.accountName,
      toUid,
      createdAt: new Date().toISOString(),
    });
    recordFriendPlayedWith(toUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// 11. Listen to Incoming Room Invites from Friends
export function listenToRoomInvites(
  uid: string,
  onUpdate: (invites: RoomInviteDoc[]) => void
): Unsubscribe {
  const q = query(collection(db, 'room_invites'), where('toUid', '==', uid));
  const inviteMaxAgeMs = 24 * 60 * 60 * 1000;
  return onSnapshot(
    q,
    (snap) => {
      const nowMs = Date.now();
      const activeInvites: RoomInviteDoc[] = [];
      for (const d of snap.docs) {
        const inv = {
          id: d.id,
          ...(d.data() as Omit<RoomInviteDoc, 'id'>),
        };
        const createdMs = inv.createdAt ? Date.parse(inv.createdAt) : Number.NaN;
        if (!Number.isNaN(createdMs) && nowMs - createdMs >= inviteMaxAgeMs) {
          void deleteDoc(doc(db, 'room_invites', d.id)).catch(() => {});
        } else {
          activeInvites.push(inv);
        }
      }
      onUpdate(activeInvites);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'room_invites');
    }
  );
}

// 12. Dismiss / Delete a Room Invite
export async function dismissRoomInvite(inviteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'room_invites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `room_invites/${inviteId}`);
  }
}

// 13. Update User Profile Avatar (Photo or Preset Data URL)
export async function updateUserAvatar(
  uid: string,
  avatarUrl: string
): Promise<UserProfile | null> {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const now = new Date().toISOString();
    await updateDoc(userRef, {
      avatarUrl,
      updatedAt: now,
    });
    if (typeof window !== 'undefined') {
      localStorage.setItem('tabletop_player_avatar', avatarUrl);
    }
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// 14. Instant Mutual Friend by FriendCode or UID (Used by QR Code & Instant Link)
export async function addInstantMutualFriendByCodeOrUid(
  myProfile: UserProfile,
  codeOrUid: string
): Promise<UserProfile> {
  const clean = codeOrUid.trim();
  if (!clean) {
    throw new Error('ไม่พบรหัสเพื่อนจาก QR Code หรือลิงก์');
  }

  // Extract friend code if full URL was scanned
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

  const matches = await findUsersByQuery(extractedCode, myProfile.uid);
  const qLower = extractedCode.toLowerCase();
  const targetUser =
    matches.find(
      (u) =>
        u.friendCode.toLowerCase() === qLower ||
        u.uid.toLowerCase() === qLower ||
        u.accountName.toLowerCase() === qLower
    ) || matches[0];

  if (!targetUser) {
    throw new Error(`ไม่พบบัญชีผู้ใช้จากรหัส "${extractedCode}"`);
  }

  if (targetUser.uid === myProfile.uid) {
    throw new Error('ไม่สามารถแอดตัวเองเป็นเพื่อนได้');
  }

  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'users', myProfile.uid), {
      friends: arrayUnion(targetUser.uid),
      updatedAt: now,
    });
    await updateDoc(doc(db, 'users', targetUser.uid), {
      friends: arrayUnion(myProfile.uid),
      updatedAt: now,
    });
    return targetUser;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${myProfile.uid}`);
  }
}

// 15. Instant Mutual Friend from Same-Room Player Seat (1-Click Add in Lobby)
export async function addInstantFriendFromRoomSeat(
  myProfile: UserProfile,
  seatPlayer: { id: string; name: string; avatarUrl?: string }
): Promise<UserProfile> {
  if (seatPlayer.id === myProfile.uid) {
    throw new Error('ไม่สามารถแอดตัวเองเป็นเพื่อนได้');
  }

  const now = new Date().toISOString();
  const targetRef = doc(db, 'users', seatPlayer.id);

  try {
    const targetSnap = await getDoc(targetRef);
    let targetProfile: UserProfile;

    if (targetSnap.exists()) {
      const existing = targetSnap.data() as UserProfile;
      await updateDoc(targetRef, {
        friends: arrayUnion(myProfile.uid),
        updatedAt: now,
      });
      targetProfile = {
        ...existing,
        friends: existing.friends.includes(myProfile.uid)
          ? existing.friends
          : [...existing.friends, myProfile.uid],
      };
    } else {
      // Ensure target seat player has a UserProfile document
      targetProfile = {
        uid: seatPlayer.id,
        accountName: seatPlayer.name.slice(0, 50),
        ...(seatPlayer.avatarUrl ? { avatarUrl: seatPlayer.avatarUrl } : {}),
        friendCode: generateFriendCode(seatPlayer.id),
        friends: [myProfile.uid],
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(targetRef, targetProfile);
    }

    await updateDoc(doc(db, 'users', myProfile.uid), {
      friends: arrayUnion(seatPlayer.id),
      updatedAt: now,
    });
    recordFriendPlayedWith(seatPlayer.id);

    return targetProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${myProfile.uid}`);
  }
}


