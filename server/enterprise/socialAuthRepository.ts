import { hashPinScrypt } from './authGuard.ts';
import {
  type EnterpriseUserProfile,
  PRIMARY_SUPER_ADMIN_EMAIL,
  normalizeEmail,
} from './types.ts';
import { getCommercialConfig } from './commercialRepository.ts';
import {
  type InternalSocialUserRecord,
  checkSupabaseSocialSchemaReady,
  generateFriendCode,
  getSupabaseIfV2Ready,
  isMissingSchemaError,
  isValidFourDigitPin,
  mapSupabaseSocialRow,
  mirrorUserToCommercialFallback,
  persistSocialState,
  sanitizePublicProfile,
  socialState,
  verifyUserPinHash,
} from './socialStore.ts';

export { checkSupabaseSocialSchemaReady, isValidFourDigitPin, verifyUserPinHash };

export async function isAccountNameTakenServer(
  accountName: string,
  excludeUid?: string
): Promise<boolean> {
  const clean = accountName.trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const [exactLower, ilikeRes] = await Promise.all([
      sb
        .from('users')
        .select('uid, account_name')
        .eq('account_name_lower', lower)
        .limit(10),
      sb
        .from('users')
        .select('uid, account_name')
        .ilike('account_name', clean)
        .limit(10),
    ]);
    const rows = [...(exactLower.data || []), ...(ilikeRes.data || [])];
    return rows.some(
      (r) =>
        String(r.uid) !== excludeUid &&
        String(r.account_name || '').trim().toLowerCase() === lower
    );
  }

  return Object.values(socialState.users).some(
    (u) =>
      u.uid !== excludeUid && u.accountName.trim().toLowerCase() === lower
  );
}

export async function getSocialUserProfileServer(
  uid: string
): Promise<EnterpriseUserProfile | null> {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb
      .from('users')
      .select('*')
      .eq('uid', cleanUid)
      .maybeSingle();
    if (!error && data) {
      return sanitizePublicProfile(mapSupabaseSocialRow(data));
    }
    if (error && !isMissingSchemaError(error)) {
      throw new Error(error.message);
    }
  }

  const local = socialState.users[cleanUid];
  return local ? sanitizePublicProfile(local) : null;
}

export async function getSocialUserProfilesBatchServer(
  uids: string[]
): Promise<EnterpriseUserProfile[]> {
  const unique = Array.from(
    new Set(uids.map((u) => u.trim()).filter(Boolean))
  ).slice(0, 150);
  if (unique.length === 0) return [];

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb
      .from('users')
      .select('*')
      .in('uid', unique);
    if (!error && data) {
      return data.map((row) => sanitizePublicProfile(mapSupabaseSocialRow(row)));
    }
  }

  return unique
    .map((id) => socialState.users[id])
    .filter((u): u is InternalSocialUserRecord => Boolean(u))
    .map(sanitizePublicProfile);
}

export async function registerOrUpdateAccountServer(params: {
  uid: string;
  accountName: string;
  pin?: string;
  allowAutoSuffix?: boolean;
  email?: string | null;
  avatarUrl?: string | null;
  friendCode?: string;
  friends?: string[];
  verifiedSuperAdmin?: boolean;
}): Promise<EnterpriseUserProfile> {
  const uid = params.uid.trim();
  if (!uid) throw new Error('ต้องระบุรหัสผู้ใช้งาน (uid)');

  let cleanName = params.accountName.trim().slice(0, 50);
  if (cleanName.length < 2) {
    throw new Error('กรุณาตั้งชื่อ Account อย่างน้อย 2 ตัวอักษร');
  }

  let hashedPin: string | undefined;
  if (params.pin !== undefined && params.pin.trim() !== '') {
    if (!isValidFourDigitPin(params.pin)) {
      throw new Error('รหัส PIN ต้องเป็นตัวเลข 4 หลักเท่านั้น (เช่น 1234)');
    }
    hashedPin = hashPinScrypt(params.pin.trim());
  }

  const taken = await isAccountNameTakenServer(cleanName, uid);
  if (taken) {
    if (params.allowAutoSuffix) {
      const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || '99';
      cleanName = `${cleanName.slice(0, 42)}_${suffix}`;
      if (await isAccountNameTakenServer(cleanName, uid)) {
        cleanName = `${cleanName.slice(0, 38)}_${Date.now().toString().slice(-4)}`;
      }
    } else {
      throw new Error(
        `ชื่อบัญชี "${cleanName}" มีผู้ใช้งานแล้ว กรุณาใช้ชื่ออื่น หรือเข้าสู่ระบบด้วยบัญชีเดิมพร้อมรหัส PIN`
      );
    }
  }

  const cfg = await getCommercialConfig();
  const cleanEmail = normalizeEmail(params.email);
  const autoSuperAdmin =
    Boolean(params.verifiedSuperAdmin) &&
    (cleanEmail === PRIMARY_SUPER_ADMIN_EMAIL ||
      (cleanEmail.length > 0 && cfg.adminEmails.includes(cleanEmail)));
  const nowIso = new Date().toISOString();
  const lower = cleanName.toLowerCase();

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data: existingRaw } = await sb
      .from('users')
      .select('*')
      .eq('uid', uid)
      .maybeSingle();

    const existing = existingRaw ? mapSupabaseSocialRow(existingRaw) : null;
    const nextRow: Record<string, unknown> = {
      uid,
      account_name: cleanName,
      account_name_lower: lower,
      friend_code:
        existing?.friendCode ||
        (params.friendCode && params.friendCode.trim().slice(0, 16)) ||
        generateFriendCode(uid),
      friends:
        existing?.friends && existing.friends.length > 0
          ? existing.friends
          : Array.isArray(params.friends)
          ? Array.from(new Set(params.friends.slice(0, 200)))
          : [],
      email: cleanEmail || existing?.email || null,
      avatar_url:
        params.avatarUrl !== undefined
          ? params.avatarUrl
          : existing?.avatarUrl || null,
      elo: existing?.elo ?? 1200,
      matches_played: existing?.matchesPlayed ?? 0,
      wins: existing?.wins ?? 0,
      favorite_game: existing?.favoriteGame || 'โจรขโมยชีส',
      package_tier: autoSuperAdmin
        ? 'super_admin'
        : existing?.packageTier || 'plus',
      license_code: existing?.licenseCode || null,
      is_super_admin: autoSuperAdmin || Boolean(existing?.isSuperAdmin),
      is_banned: Boolean(existing?.isBanned),
      ban_reason: existing?.banReason || '',
      last_seen_at: nowIso,
      created_at: existing?.createdAt || nowIso,
      updated_at: nowIso,
    };
    if (hashedPin) {
      nextRow.pin_hash = hashedPin;
    } else if (existing?.pinHash) {
      nextRow.pin_hash = existing.pinHash;
    }

    const { error } = await sb.from('users').upsert(nextRow);
    if (error) throw new Error(error.message);
    return sanitizePublicProfile(mapSupabaseSocialRow(nextRow));
  }

  const existing = socialState.users[uid];
  const nextRec: InternalSocialUserRecord = {
    uid,
    accountName: cleanName,
    accountNameLower: lower,
    friendCode:
      existing?.friendCode ||
      (params.friendCode && params.friendCode.trim().slice(0, 16)) ||
      generateFriendCode(uid),
    friends:
      existing?.friends && existing.friends.length > 0
        ? existing.friends
        : Array.isArray(params.friends)
        ? Array.from(new Set(params.friends.slice(0, 200)))
        : [],
    pinHash: hashedPin || existing?.pinHash,
    email: cleanEmail || existing?.email,
    avatarUrl:
      params.avatarUrl !== undefined
        ? params.avatarUrl || undefined
        : existing?.avatarUrl,
    elo: existing?.elo ?? 1200,
    matchesPlayed: existing?.matchesPlayed ?? 0,
    wins: existing?.wins ?? 0,
    favoriteGame: existing?.favoriteGame || 'โจรขโมยชีส',
    packageTier: autoSuperAdmin ? 'super_admin' : existing?.packageTier || 'plus',
    licenseCode: existing?.licenseCode || null,
    isSuperAdmin: autoSuperAdmin || Boolean(existing?.isSuperAdmin),
    isBanned: Boolean(existing?.isBanned),
    banReason: existing?.banReason || '',
    lastSeenAt: nowIso,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };
  socialState.users[uid] = nextRec;
  persistSocialState();
  await mirrorUserToCommercialFallback(nextRec);
  return sanitizePublicProfile(nextRec);
}

export async function authenticateAccountByPinServer(params: {
  identifier: string;
  pin: string;
  legacyFriendCode?: string;
}): Promise<{
  profile?: EnterpriseUserProfile;
  requiresLegacyFriendCode?: boolean;
  notFound?: boolean;
  error?: string;
}> {
  const cleanId = params.identifier.trim();
  if (!cleanId) {
    return { error: 'กรุณากรอกชื่อ Account หรือรหัสเพื่อน (Friend Code)' };
  }
  const cleanPin = params.pin.trim();
  if (!isValidFourDigitPin(cleanPin)) {
    return { error: 'กรุณากรอกรหัส PIN 4 หลัก (ตัวเลข 0–9)' };
  }

  const qLower = cleanId.toLowerCase();
  const qUpper = cleanId.toUpperCase();
  let candidates: InternalSocialUserRecord[] = [];

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const [byNameLower, byCode, byUid, byNameIlike, byEmail] = await Promise.all([
      sb.from('users').select('*').eq('account_name_lower', qLower).limit(10),
      sb.from('users').select('*').ilike('friend_code', qUpper).limit(10),
      sb.from('users').select('*').eq('uid', cleanId).limit(5),
      sb.from('users').select('*').ilike('account_name', cleanId).limit(10),
      cleanId.includes('@')
        ? sb.from('users').select('*').ilike('email', qLower).limit(10)
        : Promise.resolve({ data: [] }),
    ]);
    const dedup = new Map<string, InternalSocialUserRecord>();
    for (const r of [
      ...(byNameLower.data || []),
      ...(byCode.data || []),
      ...(byUid.data || []),
      ...(byNameIlike.data || []),
      ...(byEmail.data || []),
    ]) {
      const mapped = mapSupabaseSocialRow(r);
      dedup.set(mapped.uid, mapped);
    }
    candidates = Array.from(dedup.values());
  } else {
    candidates = Object.values(socialState.users).filter(
      (u) =>
        u.accountName.trim().toLowerCase() === qLower ||
        (u.friendCode || '').trim().toUpperCase() === qUpper ||
        u.uid.trim().toLowerCase() === qLower ||
        (u.email || '').trim().toLowerCase() === qLower
    );
  }

  if (candidates.length === 0) {
    return {
      notFound: true,
      error: `ไม่พบบัญชี "${cleanId}" ในระบบ กรุณาตรวจสอบชื่อบัญชีหรือสมัครตั้งชื่อใหม่`,
    };
  }

  for (const cand of candidates) {
    if (!cand.pinHash) continue;
    const check = verifyUserPinHash(cleanPin, cand.pinHash);
    if (check.matched) {
      if (check.needsScryptUpgrade) {
        const upgradedHash = hashPinScrypt(cleanPin);
        const nowIso = new Date().toISOString();
        if (sb) {
          await sb
            .from('users')
            .update({
              pin_hash: upgradedHash,
              account_name_lower: cand.accountName.trim().toLowerCase(),
              last_seen_at: nowIso,
              updated_at: nowIso,
            })
            .eq('uid', cand.uid);
        } else {
          cand.pinHash = upgradedHash;
          cand.lastSeenAt = nowIso;
          cand.updatedAt = nowIso;
          socialState.users[cand.uid] = cand;
          persistSocialState();
        }
      }
      return { profile: sanitizePublicProfile(cand) };
    }
  }

  const legacyTarget = candidates.find((c) => !c.pinHash);
  if (!legacyTarget) {
    return { error: 'รหัส PIN 4 หลักไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง' };
  }

  const cleanVerifyCode = (params.legacyFriendCode || '').trim().toLowerCase();
  const isIdentifierCode =
    (legacyTarget.friendCode || '').trim().toLowerCase() === qLower ||
    legacyTarget.uid.trim().toLowerCase() === qLower;

  if (
    !isIdentifierCode &&
    cleanVerifyCode !== (legacyTarget.friendCode || '').trim().toLowerCase()
  ) {
    return {
      requiresLegacyFriendCode: true,
      error:
        'บัญชีนี้สร้างไว้ก่อนระบบ PIN 4 หลัก กรุณากรอกรหัสเพื่อน (Friend Code เช่น CT...) เพื่อยืนยันตัวตนและตั้งรหัส PIN 4 หลักนี้เป็น PIN ประจำบัญชี',
    };
  }

  const newScryptHash = hashPinScrypt(cleanPin);
  const nowIso = new Date().toISOString();
  if (sb) {
    await sb
      .from('users')
      .update({
        pin_hash: newScryptHash,
        account_name_lower: legacyTarget.accountName.trim().toLowerCase(),
        last_seen_at: nowIso,
        updated_at: nowIso,
      })
      .eq('uid', legacyTarget.uid);
  } else {
    legacyTarget.pinHash = newScryptHash;
    legacyTarget.lastSeenAt = nowIso;
    legacyTarget.updatedAt = nowIso;
    socialState.users[legacyTarget.uid] = legacyTarget;
    persistSocialState();
  }

  return {
    profile: sanitizePublicProfile({ ...legacyTarget, pinHash: newScryptHash }),
  };
}

export async function updateAccountPinServer(
  uid: string,
  newPin: string
): Promise<EnterpriseUserProfile | null> {
  if (!isValidFourDigitPin(newPin)) {
    throw new Error('รหัส PIN ต้องเป็นตัวเลข 4 หลักเท่านั้น (เช่น 1234)');
  }
  const hashed = hashPinScrypt(newPin.trim());
  const nowIso = new Date().toISOString();

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb
      .from('users')
      .update({ pin_hash: hashed, updated_at: nowIso })
      .eq('uid', uid)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? sanitizePublicProfile(mapSupabaseSocialRow(data)) : null;
  }

  const existing = socialState.users[uid];
  if (!existing) return null;
  existing.pinHash = hashed;
  existing.updatedAt = nowIso;
  persistSocialState();
  return sanitizePublicProfile(existing);
}

export async function updateAccountAvatarServer(
  uid: string,
  avatarUrl: string
): Promise<EnterpriseUserProfile | null> {
  const cleanUrl = avatarUrl.trim().slice(0, 600);
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith('/')) {
    throw new Error('ลิงก์รูปโปรไฟล์ต้องขึ้นต้นด้วย http:// หรือ https://');
  }
  const nowIso = new Date().toISOString();

  const sb = await getSupabaseIfV2Ready();
  if (sb) {
    const { data, error } = await sb
      .from('users')
      .update({ avatar_url: cleanUrl || null, updated_at: nowIso })
      .eq('uid', uid)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? sanitizePublicProfile(mapSupabaseSocialRow(data)) : null;
  }

  const existing = socialState.users[uid];
  if (!existing) return null;
  existing.avatarUrl = cleanUrl || undefined;
  existing.updatedAt = nowIso;
  persistSocialState();
  await mirrorUserToCommercialFallback(existing);
  return sanitizePublicProfile(existing);
}
