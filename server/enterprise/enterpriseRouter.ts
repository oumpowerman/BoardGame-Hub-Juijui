import express from 'express';
import {
  getSupabaseAdmin,
  getSupabasePublicConfig,
  isSupabaseConfigured,
} from './supabaseClient.ts';
import {
  type AuthenticatedRequest,
  createAuthMiddlewares,
  isSuperAdminEmailAllowed,
  signEnterpriseSessionToken,
  verifyFirebaseIdTokenServerSide,
  verifySupabaseAccessTokenServerSide,
} from './authGuard.ts';
import {
  adminUpdateUserCommercialStatus,
  appendAuditLog,
  claimActiveSeatAtomic,
  claimInitialAdminPin,
  deleteLicensePackageByAdmin,
  evaluateHostRoomEntitlement,
  getAllowedAdminEmails,
  getCommercialConfig,
  getLicenseByCode,
  getPinAuthStatus,
  getUserByUid,
  listActiveSeatsPaginated,
  listAuditLogsPaginated,
  listLicensesPaginated,
  listUsersPaginated,
  redeemLicenseKeyAtomic,
  releaseActiveSeatAtomic,
  setQuotaGroupLeader,
  updateCommercialConfig,
  updateServerAdminPin,
  upsertLicensePackageByAdmin,
  upsertUserProfile,
  verifyServerAdminPin,
} from './commercialRepository.ts';
import {
  type RoomBatchOp,
  commitRoomBatch,
  createOrReplaceRoom,
  deleteRoom,
  deleteRoomPlayer,
  findRoomByCode,
  getRoomFull,
  listLobbyRoomsPaginated,
  patchRoom,
  upsertRoomPlayer,
} from './roomRepository.ts';
import {
  COMMERCIAL_CONFIG_ID,
  type CommercialPackageTier,
  normalizeEmail,
  normalizeLicenseCode,
} from './types.ts';
import { buildRoomCapacityReachedMessage } from '../../src/config/packageTierLimits.ts';
import { enterpriseWsHub } from './wsHub.ts';
import { checkSupabaseSocialSchemaReady } from './socialStore.ts';
import { createSocialEloRouter } from './socialEloRouter.ts';
import { parsePriceAmountFromLabel } from '../../src/utils/promptpayQr.ts';
import {
  type PaidCoreTierId,
  checkSupabaseV3SlipSchemaReady,
  generateAutoCouponCode,
  getPublicSlipOkAdminView,
  listVerifiedSlipsPaginated,
  parseSlipDataUrl,
  recordVerifiedSlip,
  updateSlipOkServerSettings,
  verifySlipImageWithSlipOk,
  withSlipVerifyLock,
} from './slipRepository.ts';

export function createEnterpriseRouter(): express.Router {
  const router = express.Router();
  const { optionalAuth, requireAuth, requireSuperAdmin } = createAuthMiddlewares(
    getAllowedAdminEmails
  );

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

  router.use(createSocialEloRouter({ optionalAuth, requireAuth, requireSuperAdmin }));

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

  // 5. Commercial Config & Atomic Seat Quota Endpoints
  router.get('/commercial/config', async (_req, res) => {
    try {
      const config = await getCommercialConfig();
      res.json(config);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Config error' });
    }
  });

  router.get('/commercial/license/:code', async (req, res) => {
    try {
      const lic = await getLicenseByCode(req.params.code);
      if (!lic) {
        res.status(404).json({ error: 'ไม่พบรหัสแพ็กเกจ' });
        return;
      }
      res.json(lic);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'License error' });
    }
  });

  router.post('/commercial/claim-seat', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const uid = req.actor?.uid || String(req.body?.uid || '').trim();
      const accountName = String(req.body?.accountName || 'ผู้เล่น').trim();
      const licenseCode = normalizeLicenseCode(req.body?.licenseCode);
      if (!uid) {
        res.status(400).json({ error: 'ต้องระบุรหัสผู้ใช้งาน' });
        return;
      }

      const existingUser = await getUserByUid(uid);
      if (existingUser?.isBanned) {
        res.json({ allowed: false, reason: 'banned', usedSeats: 0, maxSeats: 0 });
        return;
      }
      if (
        req.actor?.isSuperAdmin ||
        existingUser?.isSuperAdmin ||
        existingUser?.packageTier === 'super_admin' ||
        existingUser?.packageTier === 'vip_12'
      ) {
        res.json({ allowed: true, reason: 'exempt', usedSeats: 0, maxSeats: 999 });
        return;
      }

      const scopeType = licenseCode ? 'license' : 'global';
      const scopeId = licenseCode || COMMERCIAL_CONFIG_ID;
      const result = await claimActiveSeatAtomic({
        scopeType,
        scopeId,
        userUid: uid,
        accountName,
      });

      if (scopeType === 'global') {
        enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      } else {
        enterpriseWsHub.broadcastLicenseUpdate(scopeId, await getLicenseByCode(scopeId));
      }

      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Claim seat failed' });
    }
  });

  router.post('/commercial/release-seat', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const targetUid = String(req.body?.targetUid || '').trim();
      const licenseCode = normalizeLicenseCode(req.body?.licenseCode);
      const callerUid = req.actor?.uid || String(req.body?.callerUid || '').trim();
      if (!targetUid) {
        res.status(400).json({ error: 'ต้องระบุผู้เล่นที่ต้องการปลดที่นั่ง' });
        return;
      }

      const scopeType = licenseCode ? 'license' : 'global';
      const scopeId = licenseCode || COMMERCIAL_CONFIG_ID;

      // Enforce authorization: Super Admin, Group Leader, or self-release only
      let isAuthorized = Boolean(req.actor?.isSuperAdmin) || callerUid === targetUid;
      if (!isAuthorized) {
        if (scopeType === 'license') {
          const lic = await getLicenseByCode(scopeId);
          isAuthorized = Boolean(lic && lic.leaderUid && lic.leaderUid === callerUid);
        } else {
          const cfg = await getCommercialConfig();
          isAuthorized = Boolean(cfg.leaderUid && cfg.leaderUid === callerUid);
        }
      }
      if (!isAuthorized) {
        res.status(403).json({
          error: 'เฉพาะหัวหน้ากลุ่มหรือ Super Admin เท่านั้นที่สามารถปลดที่นั่งผู้อื่นได้',
        });
        return;
      }

      await releaseActiveSeatAtomic({
        scopeType,
        scopeId,
        targetUid,
        actor: req.actor || { uid: callerUid || 'user', email: '', isSuperAdmin: false },
      });

      if (scopeType === 'global') {
        enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      } else {
        enterpriseWsHub.broadcastLicenseUpdate(scopeId, await getLicenseByCode(scopeId));
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Release seat failed' });
    }
  });

  router.post('/commercial/redeem-license', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const uid = req.actor?.uid || String(req.body?.uid || '').trim();
      const accountName = String(req.body?.accountName || 'ผู้เล่น').trim();
      const rawCode = String(req.body?.code || '').trim();
      if (!uid || !rawCode) {
        res.status(400).json({ ok: false, message: 'กรุณาระบุผู้ใช้และรหัสคูปอง' });
        return;
      }
      const result = await redeemLicenseKeyAtomic({
        userUid: uid,
        accountName,
        rawCode,
      });
      if (result.ok && result.license) {
        enterpriseWsHub.broadcastLicenseUpdate(result.license.code, result.license);
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({
        ok: false,
        message: err instanceof Error ? err.message : 'ไม่สามารถแลกคูปองได้',
      });
    }
  });

  // 5b. Public SlipOK Slip Verification & Auto-Coupon Issuance
  router.post('/payments/verify-slip', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const rawTier = String(req.body?.tierId || '').trim().toLowerCase();
      if (rawTier !== 'pro' && rawTier !== 'ultra' && rawTier !== 'enterprise') {
        res.status(400).json({ ok: false, message: 'แพ็กเกจที่เลือกไม่ถูกต้อง' });
        return;
      }
      const tierId = rawTier as PaidCoreTierId;

      const parsedImage = parseSlipDataUrl(
        String(req.body?.imageDataUrl || ''),
        typeof req.body?.mimeType === 'string' ? req.body.mimeType : undefined
      );

      const cfg = await getCommercialConfig();
      const tierOption = (cfg.packageTiers || []).find(
        (t) => String(t.id).toLowerCase() === tierId
      );
      if (!tierOption) {
        res.status(404).json({ ok: false, message: 'ไม่พบข้อมูลแพ็กเกจในระบบ' });
        return;
      }

      const expectedAmount = parsePriceAmountFromLabel(tierOption.priceLabel);
      if (expectedAmount <= 0) {
        res.status(400).json({
          ok: false,
          message: 'ไม่พบราคาตัวเลขของแพ็กเกจ กรุณาติดต่อผู้ดูแลระบบ',
        });
        return;
      }

      const outcome = await withSlipVerifyLock(async () => {
        const verifyRes = await verifySlipImageWithSlipOk({
          imageBuffer: parsedImage.buffer,
          mimeType: parsedImage.mimeType,
          extension: parsedImage.extension,
          expectedAmount,
        });

        if (!verifyRes.ok || !verifyRes.transRef) {
          return {
            status: 400,
            payload: {
              ok: false,
              errorCode: verifyRes.errorCode || 'VERIFY_FAILED',
              message: verifyRes.message || 'ตรวจสอบสลิปไม่สำเร็จ',
            },
          };
        }

        const licenseCode = generateAutoCouponCode(tierId);
        const expiresAt = new Date(
          Date.now() + 31 * 24 * 60 * 60 * 1000
        ).toISOString();

        const createdLicense = await upsertLicensePackageByAdmin(
          {
            code: licenseCode,
            label: `${tierOption.name} (SlipOK Auto)`,
            tier: tierId,
            maxSeats: tierOption.maxSeats,
            isActive: true,
            expiresAt,
            notes: `SlipOK ${verifyRes.transRef} · ${verifyRes.verifiedAmount} THB${
              verifyRes.senderName ? ` · ${verifyRes.senderName}` : ''
            }`,
          },
          {
            uid: req.actor?.uid || 'slipok-auto',
            email: req.actor?.email || 'slipok-auto@tabletopnexus.local',
            isSuperAdmin: true,
          }
        );

        const slipRecord = await recordVerifiedSlip({
          transRef: verifyRes.transRef,
          tierId,
          tierName: tierOption.name,
          expectedAmount,
          verifiedAmount: verifyRes.verifiedAmount || expectedAmount,
          sendingBank: verifyRes.sendingBank || '',
          receivingBank: verifyRes.receivingBank || '',
          senderName: verifyRes.senderName || '',
          receiverName: verifyRes.receiverName || '',
          transDate: verifyRes.transDate || '',
          transTime: verifyRes.transTime || '',
          issuedLicenseCode: createdLicense.code,
        });

        await appendAuditLog({
          actor: req.actor || {
            uid: 'slipok-auto',
            email: 'slipok-auto',
            isSuperAdmin: false,
          },
          actionType: 'SLIP_VERIFIED',
          targetType: 'license',
          targetId: createdLicense.code,
          summaryTh: `ตรวจสลิป ${slipRecord.transRef} (${slipRecord.verifiedAmount.toLocaleString()} บาท) ออกคูปอง ${createdLicense.code} (${tierOption.name})`,
          metadata: {
            transRef: slipRecord.transRef,
            tierId,
            verifiedAmount: slipRecord.verifiedAmount,
          },
        });

        enterpriseWsHub.broadcastLicenseUpdate(createdLicense.code, createdLicense);

        return {
          status: 200,
          payload: {
            ok: true,
            licenseCode: createdLicense.code,
            tierId,
            tierName: tierOption.name,
            amount: slipRecord.verifiedAmount,
            transRef: slipRecord.transRef,
            verifiedAt: slipRecord.createdAt,
          },
        };
      });

      res.status(outcome.status).json(outcome.payload);
    } catch (err) {
      res.status(400).json({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'เกิดข้อผิดพลาดระหว่างตรวจสอบสลิป',
      });
    }
  });

  // 6. Super Admin Enterprise Routes (Strict Server-Side RBAC)
  router.patch('/admin/config', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await updateCommercialConfig(req.body || {}, req.actor!);
      enterpriseWsHub.broadcastCommercialConfig(updated);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Update config failed' });
    }
  });

  router.post('/admin/pin', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const result = await updateServerAdminPin(String(req.body?.pin || ''), req.actor!);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'PIN update failed' });
    }
  });

  router.post('/admin/leader', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const scopeType = req.body?.licenseCode ? 'license' : 'global';
      const scopeId = req.body?.licenseCode
        ? normalizeLicenseCode(req.body.licenseCode)
        : COMMERCIAL_CONFIG_ID;
      const newLeaderUid = String(req.body?.newLeaderUid || '').trim();
      if (!newLeaderUid) {
        res.status(400).json({ error: 'ต้องระบุหัวหน้ากลุ่มคนใหม่' });
        return;
      }
      await setQuotaGroupLeader({
        scopeType,
        scopeId,
        newLeaderUid,
        actor: req.actor!,
      });
      if (scopeType === 'global') {
        enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      } else {
        enterpriseWsHub.broadcastLicenseUpdate(scopeId, await getLicenseByCode(scopeId));
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Set leader failed' });
    }
  });

  router.get('/admin/seats', requireSuperAdmin, async (req, res) => {
    try {
      const result = await listActiveSeatsPaginated({
        scopeType: req.query.licenseCode ? 'license' : 'global',
        scopeId: req.query.licenseCode ? String(req.query.licenseCode) : undefined,
        search: String(req.query.search || ''),
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'List active seats failed' });
    }
  });

  router.get('/admin/users', requireSuperAdmin, async (req, res) => {
    try {
      const result = await listUsersPaginated({
        search: String(req.query.search || ''),
        filter: (req.query.filter as 'all' | 'active_seat' | 'unseated' | 'vip_admin' | 'banned') || 'all',
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'List users failed' });
    }
  });

  router.patch('/admin/users/:uid', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const targetUid = req.params.uid;
      const body = req.body || {};
      const updated = await adminUpdateUserCommercialStatus(
        targetUid,
        {
          packageTier: body.packageTier as CommercialPackageTier | undefined,
          licenseCode: body.licenseCode,
          isSuperAdmin: body.isSuperAdmin,
          isBanned: body.isBanned,
          banReason: body.banReason,
        },
        req.actor!
      );
      enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Update user failed' });
    }
  });

  router.get('/admin/licenses', requireSuperAdmin, async (req, res) => {
    try {
      const result = await listLicensesPaginated({
        search: String(req.query.search || ''),
        statusFilter:
          (req.query.status as 'all' | 'active' | 'inactive' | 'expired') || 'all',
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'List licenses failed' });
    }
  });

  router.put('/admin/licenses/:code', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      const saved = await upsertLicensePackageByAdmin(
        {
          code: req.params.code,
          label: String(body.label || req.params.code),
          tier: (body.tier as CommercialPackageTier) || 'party_8',
          maxSeats: Number(body.maxSeats) || 8,
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
          expiresAt: body.expiresAt || null,
          notes: body.notes,
        },
        req.actor!
      );
      enterpriseWsHub.broadcastLicenseUpdate(saved.code, saved);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upsert license failed' });
    }
  });

  router.delete('/admin/licenses/:code', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const code = normalizeLicenseCode(req.params.code);
      await deleteLicensePackageByAdmin(code, req.actor!);
      enterpriseWsHub.broadcastLicenseUpdate(code, null);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Delete license failed' });
    }
  });

  router.get('/admin/audit-logs', requireSuperAdmin, async (req, res) => {
    try {
      const result = await listAuditLogsPaginated({
        search: String(req.query.search || ''),
        actionType: String(req.query.actionType || 'all'),
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 25,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Audit log error' });
    }
  });

  router.get('/admin/slipok', requireSuperAdmin, async (_req, res) => {
    try {
      res.json(await getPublicSlipOkAdminView());
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'โหลดการตั้งค่า SlipOK ไม่สำเร็จ',
      });
    }
  });

  router.patch('/admin/slipok', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await updateSlipOkServerSettings({
        enabled:
          typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
        branchId:
          typeof req.body?.branchId === 'string' ? req.body.branchId : undefined,
        apiKey:
          typeof req.body?.apiKey === 'string' ? req.body.apiKey : undefined,
      });
      await appendAuditLog({
        actor: req.actor!,
        actionType: 'STOREFRONT_UPDATED',
        targetType: 'slipok_settings',
        targetId: 'slipok',
        summaryTh: `อัปเดตการตั้งค่า SlipOK (${updated.enabled ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}, Branch: ${updated.branchId || '-'})`,
      });
      enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'อัปเดตการตั้งค่า SlipOK ไม่สำเร็จ',
      });
    }
  });

  router.get('/admin/slips', requireSuperAdmin, async (req, res) => {
    try {
      const result = await listVerifiedSlipsPaginated({
        search: String(req.query.search || ''),
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 15,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติสลิปได้',
      });
    }
  });

  // 7. Lightweight Lobby & Heavy Room State Split Endpoints
  router.get('/lobby/rooms', async (req, res) => {
    try {
      const result = await listLobbyRoomsPaginated({
        gameId: req.query.gameId ? String(req.query.gameId) : undefined,
        hostId: req.query.hostId ? String(req.query.hostId) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 30,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Lobby list failed' });
    }
  });

  router.get('/lobby/rooms/by-code/:code', async (req, res) => {
    try {
      const header = await findRoomByCode(req.params.code);
      if (!header) {
        res.status(404).json({ error: 'ไม่พบห้องที่ระบุ' });
        return;
      }
      const full = await getRoomFull(header.id);
      res.json(full ? full.room : header);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Lookup failed' });
    }
  });

  router.get('/rooms/:roomId', async (req, res) => {
    try {
      const full = await getRoomFull(req.params.roomId);
      if (!full) {
        res.status(404).json({ error: 'ไม่พบห้อง' });
        return;
      }
      res.json(full);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Room fetch failed' });
    }
  });

  router.put('/rooms/:roomId', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const payload = { ...(req.body || {}) };
      const existing = await getRoomFull(req.params.roomId);
      if (!existing && payload.gameId) {
        const entitlement = await evaluateHostRoomEntitlement({
          hostUid: typeof payload.hostId === 'string' ? payload.hostId : undefined,
          gameId: String(payload.gameId),
          actor: req.actor,
        });
        if (!entitlement.allowed) {
          res.status(403).json({
            error: entitlement.reason || 'เกมนี้ถูกล็อกในแพ็กเกจปัจจุบัน',
            code: 'GAME_LOCKED_FOR_TIER',
            tierId: entitlement.tierId,
          });
          return;
        }
        const rawGameMax =
          typeof payload.gameRuleMaxPlayers === 'number'
            ? payload.gameRuleMaxPlayers
            : typeof payload.maxPlayers === 'number'
            ? payload.maxPlayers
            : 8;
        payload.gameRuleMaxPlayers = rawGameMax;
        payload.hostTierId = entitlement.tierId;
        payload.hostTierName = entitlement.tierName;
        payload.hostTierMaxSeats = entitlement.maxSeats;
        if (!entitlement.isSuperAdmin && typeof payload.maxPlayers === 'number') {
          payload.maxPlayers = Math.min(
            rawGameMax,
            Math.max(2, entitlement.maxSeats)
          );
        }
      }

      const { doc, header } = await createOrReplaceRoom(
        req.params.roomId,
        payload
      );
      enterpriseWsHub.broadcastLobbyUpsert(header);
      enterpriseWsHub.broadcastRoomUpdate(doc);
      res.json(doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Room create failed' });
    }
  });

  router.patch('/rooms/:roomId', async (req, res) => {
    try {
      const { expectedVersion, ...updates } = req.body || {};
      const result = await patchRoom(
        req.params.roomId,
        updates,
        typeof expectedVersion === 'number' ? expectedVersion : undefined
      );
      if (!result) {
        res.status(404).json({ error: 'ไม่พบห้อง' });
        return;
      }
      if (result.conflict) {
        res.status(409).json({ conflict: true, current: result.doc });
        return;
      }
      enterpriseWsHub.broadcastLobbyUpsert(result.header);
      enterpriseWsHub.broadcastRoomUpdate(result.doc);
      res.json(result.doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Room patch failed' });
    }
  });

  router.delete('/rooms/:roomId', async (req, res) => {
    try {
      await deleteRoom(req.params.roomId);
      enterpriseWsHub.broadcastLobbyRemoved(req.params.roomId);
      enterpriseWsHub.broadcastRoomDeleted(req.params.roomId);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Room delete failed' });
    }
  });

  router.put('/rooms/:roomId/players/:playerId', async (req, res) => {
    try {
      const existing = await getRoomFull(req.params.roomId);
      if (!existing) {
        res.status(404).json({ error: 'ไม่พบห้อง' });
        return;
      }
      const isAlreadySeated = Boolean(existing.players[req.params.playerId]);
      const currentSeatedCount = Object.keys(existing.players).length;
      const roomMaxPlayers = Math.max(2, Number(existing.room.maxPlayers) || 8);

      if (!isAlreadySeated && currentSeatedCount >= roomMaxPlayers) {
        const cfg = await getCommercialConfig();
        const errMessage = buildRoomCapacityReachedMessage({
          currentMaxPlayers: roomMaxPlayers,
          gameRuleMaxPlayers: Number(existing.room.gameRuleMaxPlayers) || 0,
          hostTierId:
            typeof existing.room.hostTierId === 'string'
              ? existing.room.hostTierId
              : undefined,
          hostTierName:
            typeof existing.room.hostTierName === 'string'
              ? existing.room.hostTierName
              : undefined,
          hostTierMaxSeats:
            typeof existing.room.hostTierMaxSeats === 'number'
              ? existing.room.hostTierMaxSeats
              : undefined,
          tiers: cfg.packageTiers,
        });
        res.status(403).json({
          error: errMessage,
          code: 'ROOM_CAPACITY_FULL',
        });
        return;
      }

      const merge = req.query.merge === 'true';
      const result = await upsertRoomPlayer(
        req.params.roomId,
        req.params.playerId,
        req.body || {},
        merge
      );
      if (!result) {
        res.status(404).json({ error: 'ไม่พบห้อง' });
        return;
      }
      enterpriseWsHub.broadcastRoomUpdate(result.doc);
      res.json(result.doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Player upsert failed' });
    }
  });

  router.delete('/rooms/:roomId/players/:playerId', async (req, res) => {
    try {
      const result = await deleteRoomPlayer(
        req.params.roomId,
        req.params.playerId
      );
      if (result) {
        enterpriseWsHub.broadcastRoomUpdate(result.doc);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Player delete failed' });
    }
  });

  router.post('/rooms/batch', async (req, res) => {
    try {
      const ops = Array.isArray(req.body?.ops) ? (req.body.ops as RoomBatchOp[]) : [];
      const { touchedRoomIds, deletedRoomIds } = await commitRoomBatch(ops);
      for (const id of deletedRoomIds) {
        enterpriseWsHub.broadcastLobbyRemoved(id);
        enterpriseWsHub.broadcastRoomDeleted(id);
      }
      for (const id of touchedRoomIds) {
        const full = await getRoomFull(id);
        if (full) {
          const headerList = await listLobbyRoomsPaginated({ page: 1, pageSize: 100 });
          const header = headerList.items.find((h) => h.id === id);
          if (header) enterpriseWsHub.broadcastLobbyUpsert(header);
          enterpriseWsHub.broadcastRoomUpdate(full);
        }
      }
      res.json({ ok: true, touchedRoomIds, deletedRoomIds });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Batch commit failed' });
    }
  });

  return router;
}
