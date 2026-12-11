import express from 'express';
import {
  type AuthenticatedRequest,
  type createAuthMiddlewares,
} from '../authGuard.ts';
import {
  claimActiveSeatAtomic,
  getCommercialConfig,
  getLicenseByCode,
  getUserByUid,
  redeemLicenseKeyAtomic,
  releaseActiveSeatAtomic,
} from '../commercialRepository.ts';
import { COMMERCIAL_CONFIG_ID, normalizeLicenseCode } from '../types.ts';
import { enterpriseWsHub } from '../wsHub.ts';

type EnterpriseAuthMiddlewares = ReturnType<typeof createAuthMiddlewares>;

export function createCommercialRoutes(
  middlewares: Pick<EnterpriseAuthMiddlewares, 'optionalAuth'>
): express.Router {
  const router = express.Router();
  const { optionalAuth } = middlewares;

  router.get('/commercial/config', async (_req, res) => {
    try {
      const config = await getCommercialConfig();
      res.setHeader(
        'Cache-Control',
        'public, max-age=5, s-maxage=10, stale-while-revalidate=30'
      );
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

  return router;
}
