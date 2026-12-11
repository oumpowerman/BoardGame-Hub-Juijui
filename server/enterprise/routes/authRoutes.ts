import express from 'express';
import {
  getSupabaseAdmin,
  getSupabasePublicConfig,
  isSupabaseConfigured,
} from '../supabaseClient.ts';
import {
  type AuthenticatedRequest,
  type createAuthMiddlewares,
  isSuperAdminEmailAllowed,
  signEnterpriseSessionToken,
  verifyFirebaseIdTokenServerSide,
  verifySupabaseAccessTokenServerSide,
} from '../authGuard.ts';
import {
  appendAuditLog,
  claimInitialAdminPin,
  getAllowedAdminEmails,
  getPinAuthStatus,
  upsertUserProfile,
  verifyServerAdminPin,
} from '../commercialRepository.ts';
import { normalizeEmail } from '../types.ts';
import { enterpriseWsHub } from '../wsHub.ts';
import { checkSupabaseSocialSchemaReady } from '../socialStore.ts';
import { checkSupabaseV3SlipSchemaReady } from '../slipRepository.ts';

type EnterpriseAuthMiddlewares = ReturnType<typeof createAuthMiddlewares>;

export function createAuthRoutes(
  middlewares: Pick<EnterpriseAuthMiddlewares, 'optionalAuth'>
): express.Router {
  const router = express.Router();
  const { optionalAuth } = middlewares;

  // 1. Public Status (No secrets exposed)
  router.get('/status', async (req, res) => {
    try {
      const force = req.query.force === '1';
      const [pinAuth, schemaV2Ready, schemaV3Ready] = await Promise.all([
        getPinAuthStatus(),
        checkSupabaseSocialSchemaReady(force),
        checkSupabaseV3SlipSchemaReady(force),
      ]);
      const isServerless = Boolean(
        process.env.VERCEL === '1' || process.env.AWS_LAMBDA_FUNCTION_NAME
      );
      const supabasePublic = getSupabasePublicConfig();
      const realtimeMode = supabasePublic.realtimeEnabled
        ? 'supabase-realtime'
        : !isServerless
        ? 'local-ws'
        : 'polling';
      const legacyFirebaseEnabled =
        String(process.env.DISABLE_LEGACY_FIREBASE || '').toLowerCase() !== 'true';

      if (force) {
        res.setHeader('Cache-Control', 'no-store');
      } else {
        res.setHeader(
          'Cache-Control',
          'public, max-age=15, s-maxage=30, stale-while-revalidate=60'
        );
      }

      res.json({
        databaseMode: isSupabaseConfigured() ? 'supabase-postgres' : 'hybrid-local',
        schemaV2Ready,
        schemaV3Ready,
        wsEnabled: !isServerless,
        realtimeMode,
        legacyFirebaseEnabled,
        supabase: supabasePublic,
        pinAuth,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Status error' });
    }
  });

  // 2. Auth Session Exchange (Supabase Auth JWT primary, optional legacy Firebase ID token, or Profile Registration)
  router.post('/auth/session', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const {
        supabaseAccessToken,
        firebaseIdToken,
        uid,
        accountName,
        email,
        avatarUrl,
      } = req.body || {};
      const allowedAdmins = await getAllowedAdminEmails();
      let resolvedUid = typeof uid === 'string' ? uid.trim() : '';
      let resolvedEmail = normalizeEmail(email);
      let resolvedName = typeof accountName === 'string' ? accountName.trim() : '';
      let resolvedAvatar = typeof avatarUrl === 'string' ? avatarUrl : undefined;
      let verifiedSuperAdmin = Boolean(req.actor?.isSuperAdmin);
      let verifiedByExternalProvider = false;

      if (verifiedSuperAdmin && !resolvedEmail && req.actor?.email) {
        resolvedEmail = normalizeEmail(req.actor.email);
      }

      if (typeof supabaseAccessToken === 'string' && supabaseAccessToken.length > 30) {
        const verified = await verifySupabaseAccessTokenServerSide(supabaseAccessToken);
        if (verified) {
          verifiedByExternalProvider = true;
          resolvedUid = verified.uid;
          if (verified.email) resolvedEmail = verified.email;
          if (!resolvedName && verified.displayName) resolvedName = verified.displayName;
          if (!resolvedAvatar && verified.avatarUrl) resolvedAvatar = verified.avatarUrl;
          if (isSuperAdminEmailAllowed(verified.email, allowedAdmins)) {
            verifiedSuperAdmin = true;
          }
        }
      } else if (typeof firebaseIdToken === 'string' && firebaseIdToken.length > 30) {
        const verified = await verifyFirebaseIdTokenServerSide(firebaseIdToken);
        if (verified) {
          verifiedByExternalProvider = true;
          resolvedUid = verified.uid;
          if (verified.email) resolvedEmail = verified.email;
          if (isSuperAdminEmailAllowed(verified.email, allowedAdmins)) {
            verifiedSuperAdmin = true;
          }
        }
      }

      // If a verified Google/OAuth user already has a migrated profile under the same email,
      // reuse their canonical UID so packages, ELO, and friends merge seamlessly!
      if (verifiedByExternalProvider && resolvedEmail) {
        const sb = getSupabaseAdmin();
        if (sb) {
          const { data: existingByEmail } = await sb
            .from('users')
            .select('uid, account_name')
            .eq('email', resolvedEmail)
            .limit(1)
            .maybeSingle();
          if (existingByEmail?.uid) {
            resolvedUid = String(existingByEmail.uid);
            if (!resolvedName && existingByEmail.account_name) {
              resolvedName = String(existingByEmail.account_name);
            }
          }
        }
      }

      if (!resolvedUid) {
        res.status(400).json({ error: 'ต้องระบุรหัสผู้ใช้งาน (uid)' });
        return;
      }

      const profile = await upsertUserProfile({
        uid: resolvedUid,
        accountName: resolvedName || undefined,
        email: resolvedEmail || undefined,
        avatarUrl: resolvedAvatar,
        isSuperAdmin: verifiedSuperAdmin || undefined,
      });

      const token = signEnterpriseSessionToken({
        uid: profile.uid,
        email: profile.email || resolvedEmail || '',
        isSuperAdmin: verifiedSuperAdmin,
      });

      res.json({ token, profile, isSuperAdmin: verifiedSuperAdmin });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'ไม่สามารถสร้างเซสชันได้',
      });
    }
  });

  // 3. One-time First-Run Admin PIN Claim (only when SUPER_ADMIN_PIN env is unset & no hash exists)
  router.post('/auth/admin-pin/claim', async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const pin = String(req.body?.pin || '').trim();
      const allowed = await getAllowedAdminEmails();
      if (!isSuperAdminEmailAllowed(email, allowed)) {
        res.status(403).json({ error: 'อีเมลนี้ไม่ได้รับสิทธิ์ Super Admin' });
        return;
      }
      const result = await claimInitialAdminPin(email, pin);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      const adminUid = `admin_${email.replace(/[^a-z0-9]/g, '_')}`;
      const profile = await upsertUserProfile({
        uid: adminUid,
        accountName: 'Super Admin',
        email,
        isSuperAdmin: true,
        packageTier: 'super_admin',
      });
      const token = signEnterpriseSessionToken({
        uid: profile.uid,
        email,
        isSuperAdmin: true,
      });
      res.json({ ok: true, token, profile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Claim failed' });
    }
  });

  // 4. Super Admin Email + PIN Verification (Server-Side Only)
  router.post('/auth/admin-pin', async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const pin = String(req.body?.pin || '').trim();
      const allowed = await getAllowedAdminEmails();

      if (!isSuperAdminEmailAllowed(email, allowed)) {
        res.status(403).json({ error: 'อีเมลนี้ไม่ได้อยู่ในรายชื่อสิทธิ์ Super Admin' });
        return;
      }

      const pinStatus = await getPinAuthStatus();
      if (pinStatus.requiresInitialClaim) {
        res.status(409).json({
          requiresInitialClaim: true,
          error: 'ยังไม่ได้ตั้งค่ารหัส PIN แอดมินครั้งแรก กรุณากำหนดรหัส PIN เพื่อเปิดใช้งาน',
        });
        return;
      }

      if (!verifyServerAdminPin(pin)) {
        res.status(401).json({ error: 'รหัส PIN แอดมินไม่ถูกต้อง' });
        return;
      }

      const adminUid = `admin_${email.replace(/[^a-z0-9]/g, '_')}`;
      const profile = await upsertUserProfile({
        uid: adminUid,
        accountName: 'Super Admin',
        email,
        isSuperAdmin: true,
        packageTier: 'super_admin',
      });
      const token = signEnterpriseSessionToken({
        uid: profile.uid,
        email,
        isSuperAdmin: true,
      });

      const log = await appendAuditLog({
        actor: { uid: profile.uid, email, isSuperAdmin: true },
        actionType: 'ADMIN_AUTH',
        targetType: 'session',
        targetId: profile.uid,
        summaryTh: `Super Admin (${email}) เข้าสู่ระบบผ่านโหมดอีเมล + PIN สำเร็จ`,
      });
      enterpriseWsHub.broadcastAuditEntry(log);

      res.json({ ok: true, token, profile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Auth failed' });
    }
  });

  return router;
}
