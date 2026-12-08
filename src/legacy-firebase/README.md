# Legacy Firebase Migration Module (Removable)

This folder contains **100% of remaining Firebase SDK usage** in TabletopNexus, isolated exclusively for:
1. Returning players signing in with legacy Firestore PIN accounts (automatic one-time migration into Supabase).
2. Super Admin bulk scanning & migrating legacy Firestore collections into Supabase.
3. Optional legacy Google (Firebase) login fallback during transition.

## How to Completely Remove Firebase After Migration
1. Set `DISABLE_LEGACY_FIREBASE=true` in Vercel Environment Variables (to immediately disable without deleting code).
2. Delete this entire folder `src/legacy-firebase/` and `firebase-applet-config.json`.
3. In `src/services/legacyFirebaseLoader.ts`, change `loadLegacyFirebaseModule()` to simply `return null;`.
4. Run `npm uninstall firebase` — core gameplay, Supabase Auth, Supabase Realtime, SlipOK, and Vercel Serverless continue running at 100%.
