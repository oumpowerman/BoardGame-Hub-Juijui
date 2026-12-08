/**
 * Zero-Firebase-SDK Client Identity & Compatibility Facade.
 * ---------------------------------------------------------------------------
 * All 11 board game engines and screens import client UID helpers and the
 * `db` handle from here. Under the hood, everything runs 100% on Supabase
 * (Supabase Auth + Supabase Postgres/Realtime via `/api/enterprise/*`).
 *
 * No `firebase/*` SDK packages are imported here — legacy Firebase exists
 * solely in `src/legacy-firebase/` (lazy-loaded only during migration/recovery).
 */
import {
  signInWithSupabaseGoogle,
  signOutSupabaseSession,
} from '../services/supabaseBrowserClient';
import {
  isLegacyFirebaseEnabled,
  loadLegacyFirebaseModule,
} from '../services/legacyFirebaseLoader';

export interface SupabaseDatabaseHandle {
  readonly __engine: 'supabase-enterprise-bridge';
}

export const db: SupabaseDatabaseHandle = {
  __engine: 'supabase-enterprise-bridge',
};

export async function testFirestoreConnection(): Promise<boolean> {
  return true;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const message = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: message,
    authInfo: {
      userId: getClientUid(),
    },
    operationType,
    path,
  };
  console.error('Tabletop Storage Error:', JSON.stringify(errInfo));
  throw new Error(message);
}

const UID_STORAGE_KEY = 'tabletop_client_uid';

export function getClientUid(): string {
  if (typeof window !== 'undefined') {
    const customUid = localStorage.getItem(UID_STORAGE_KEY);
    if (customUid) return customUid;
    const generated =
      'user_' +
      Math.random().toString(36).substring(2, 8) +
      '_' +
      Date.now().toString(36).slice(-4);
    localStorage.setItem(UID_STORAGE_KEY, generated);
    return generated;
  }
  return 'user_guest';
}

export function setCustomClientUid(uid: string): void {
  if (typeof window !== 'undefined' && uid.trim()) {
    localStorage.setItem(UID_STORAGE_KEY, uid.trim());
  }
}

/**
 * Initiates Supabase Google OAuth Sign-In (full-page redirect back to app).
 */
export async function signInWithGoogleOAuth(): Promise<void> {
  await signInWithSupabaseGoogle();
}

/**
 * Optional legacy Firebase Google popup fallback during transition period only.
 */
export async function signInWithLegacyGooglePopup(): Promise<{
  uid: string;
  displayName: string | null;
  email: string | null;
  idToken: string;
}> {
  if (!isLegacyFirebaseEnabled()) {
    throw new Error('โหมดบัญชี Google เก่า (Firebase) ถูกปิดใช้งานแล้ว');
  }
  const legacy = await loadLegacyFirebaseModule();
  if (!legacy) {
    throw new Error('ไม่พบโมดูลบัญชี Google เก่า (Firebase)');
  }
  const cred = await legacy.signInWithLegacyFirebaseGoogle();
  setCustomClientUid(cred.uid);
  return cred;
}

export async function signOutAccount(): Promise<void> {
  await signOutSupabaseSession();
  try {
    if (isLegacyFirebaseEnabled()) {
      const legacy = await loadLegacyFirebaseModule();
      await legacy?.signOutLegacyFirebaseQuietly();
    }
  } catch {
    // Ignore optional legacy cleanup errors
  }

  if (typeof window !== 'undefined') {
    const nextUid =
      'user_' +
      Math.random().toString(36).substring(2, 8) +
      '_' +
      Date.now().toString(36).slice(-4);
    localStorage.setItem(UID_STORAGE_KEY, nextUid);
    localStorage.removeItem('tabletop_account_logged_in');
    localStorage.removeItem('tabletop_player_name');
  }
}

export async function ensureAuthUser(): Promise<{ uid: string }> {
  return { uid: getClientUid() };
}
