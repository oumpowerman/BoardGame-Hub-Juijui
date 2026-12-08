import type {
  LegacyAdminMigrationScanResult,
  LegacyFirestoreAuthResult,
} from '../legacy-firebase/legacyAccountRecovery';

export interface LegacyFirebaseModuleApi {
  signInWithLegacyFirebaseGoogle: () => Promise<{
    uid: string;
    displayName: string | null;
    email: string | null;
    idToken: string;
  }>;
  signOutLegacyFirebaseQuietly: () => Promise<void>;
  recoverAndAuthenticateLegacyFirestoreAccount: (
    identifier: string,
    pin: string,
    legacyFriendCode?: string
  ) => Promise<LegacyFirestoreAuthResult>;
  scanLegacyFirestoreForAdminMigration: () => Promise<LegacyAdminMigrationScanResult>;
}

let cachedEnabled: boolean | null = null;
let cachedModulePromise: Promise<LegacyFirebaseModuleApi | null> | null = null;

export function setLegacyFirebaseEnabledHint(enabled: boolean): void {
  cachedEnabled = enabled;
}

export function isLegacyFirebaseEnabled(): boolean {
  if (String(import.meta.env.VITE_DISABLE_LEGACY_FIREBASE || '').toLowerCase() === 'true') {
    return false;
  }
  return cachedEnabled !== false;
}

/**
 * Dynamically lazy-loads `src/legacy-firebase` ONLY when needed.
 * Core app boot, rooms, lobby, and Supabase Auth never pull the Firebase SDK bundle.
 *
 * To permanently delete Firebase after migration:
 *   1. Delete `src/legacy-firebase/`
 *   2. Replace the dynamic import below with `return null;`
 *   3. Uninstall the `firebase` npm package
 */
export async function loadLegacyFirebaseModule(): Promise<LegacyFirebaseModuleApi | null> {
  if (!isLegacyFirebaseEnabled()) return null;
  if (!cachedModulePromise) {
    cachedModulePromise = import('../legacy-firebase/index')
      .then((mod) => ({
        signInWithLegacyFirebaseGoogle: mod.signInWithLegacyFirebaseGoogle,
        signOutLegacyFirebaseQuietly: mod.signOutLegacyFirebaseQuietly,
        recoverAndAuthenticateLegacyFirestoreAccount:
          mod.recoverAndAuthenticateLegacyFirestoreAccount,
        scanLegacyFirestoreForAdminMigration:
          mod.scanLegacyFirestoreForAdminMigration,
      }))
      .catch(() => null);
  }
  return cachedModulePromise;
}
