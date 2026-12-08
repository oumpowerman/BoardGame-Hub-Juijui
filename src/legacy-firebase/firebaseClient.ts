/**
 * ISOLATED LEGACY FIREBASE CLIENT (Migration & Recovery Only)
 * ---------------------------------------------------------------------------
 * This module is lazy-loaded ONLY when:
 *   1) A returning player logs in with a legacy Firestore PIN account not yet in Supabase
 *   2) Super Admin scans old Firestore records in the Migration Card
 *   3) A returning user clicks the optional "Legacy Google (Firebase)" fallback link
 *
 * Core gameplay, rooms, lobby, auth, friends, and payments NEVER import this file eagerly.
 * Safe to delete the entire `src/legacy-firebase/` folder once migration is finished.
 */
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;

function ensureLegacyApp(): FirebaseApp {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

export function getLegacyFirebaseDb(): Firestore {
  if (!cachedDb) {
    cachedDb = getFirestore(ensureLegacyApp(), firebaseConfig.firestoreDatabaseId);
  }
  return cachedDb;
}

export function getLegacyFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(ensureLegacyApp());
  }
  return cachedAuth;
}

export async function signInWithLegacyFirebaseGoogle(): Promise<{
  uid: string;
  displayName: string | null;
  email: string | null;
  idToken: string;
}> {
  const auth = getLegacyFirebaseAuth();
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken();
  return {
    uid: cred.user.uid,
    displayName: cred.user.displayName,
    email: cred.user.email,
    idToken,
  };
}

export async function signOutLegacyFirebaseQuietly(): Promise<void> {
  if (!cachedAuth) return;
  try {
    await firebaseSignOut(cachedAuth);
  } catch {
    // Ignore legacy sign-out failures
  }
}
