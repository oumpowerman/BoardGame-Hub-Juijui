export {
  getLegacyFirebaseAuth,
  getLegacyFirebaseDb,
  signInWithLegacyFirebaseGoogle,
  signOutLegacyFirebaseQuietly,
} from './firebaseClient';
export {
  recoverAndAuthenticateLegacyFirestoreAccount,
  scanLegacyFirestoreForAdminMigration,
  type LegacyAdminMigrationScanResult,
  type LegacyFirestoreAccountRecord,
  type LegacyFirestoreAuthResult,
} from './legacyAccountRecovery';
