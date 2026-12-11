import express from 'express';
import { type AuthenticatedRequest } from '../authGuard.ts';
import {
  type AdminUserSortBy,
  adminUpdateUserCommercialStatus,
  appendAuditLog,
  bulkUpdateUsersPackageTier,
  deleteLicensePackageByAdmin,
  generateBatchLicensePackages,
  getAdminOverviewSnapshot,
  getAdminUserDetailSnapshot,
  getCommercialConfig,
  getLicenseByCode,
  invalidateAdminOverviewCache,
  listActiveSeatsPaginated,
  listAuditLogsPaginated,
  listLicensesPaginated,
  listUsersPaginated,
  resetAppBranding,
  setQuotaGroupLeader,
  updateAppBranding,
  updateCommercialConfig,
  updateServerAdminPin,
  upsertLicensePackageByAdmin,
} from '../commercialRepository.ts';
import {
  COMMERCIAL_CONFIG_ID,
  type CommercialPackageTier,
  type CorePackageTierId,
  normalizeLicenseCode,
} from '../types.ts';
import { enterpriseWsHub } from '../wsHub.ts';
import {
  getPublicSlipOkAdminView,
  listVerifiedSlipsPaginated,
  updateSlipOkServerSettings,
} from '../slipRepository.ts';

/**
 * Mounted under `/admin` with `requireSuperAdmin` enforced uniformly at mount level.
 * Every route defined in this router inherits strict server-side Super Admin RBAC.
 */
export function createAdminRoutes(): express.Router {
  const router = express.Router();

  router.get('/overview', async (req, res) => {
    try {
      const force = req.query.refresh === '1' || req.query.refresh === 'true';
      res.json(await getAdminOverviewSnapshot(force));
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดข้อมูลภาพรวมระบบได้',
      });
    }
  });

  router.patch('/config', async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await updateCommercialConfig(req.body || {}, req.actor!);
      enterpriseWsHub.broadcastCommercialConfig(updated);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Update config failed' });
    }
  });

  router.put('/app-branding', async (req: AuthenticatedRequest, res) => {
    try {
      const appBranding = await updateAppBranding(req.body || {}, req.actor!);
      const updatedConfig = await getCommercialConfig(true);
      enterpriseWsHub.broadcastCommercialConfig(updatedConfig);
      res.json({ appBranding, config: updatedConfig });
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถบันทึกไอคอนและข้อมูล PWA ได้',
      });
    }
  });

  router.post('/app-branding/reset', async (req: AuthenticatedRequest, res) => {
    try {
      const appBranding = await resetAppBranding(req.actor!);
      const updatedConfig = await getCommercialConfig(true);
      enterpriseWsHub.broadcastCommercialConfig(updatedConfig);
      res.json({ appBranding, config: updatedConfig });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถรีเซ็ตไอคอนกลับเป็นค่าเริ่มต้นได้',
      });
    }
  });

  router.post('/pin', async (req: AuthenticatedRequest, res) => {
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

  router.post('/leader', async (req: AuthenticatedRequest, res) => {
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

  router.get('/seats', async (req, res) => {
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

  router.get('/users', async (req, res) => {
    try {
      const rawSort = String(req.query.sortBy || 'last_seen_desc');
      const allowedSorts: AdminUserSortBy[] = [
        'last_seen_desc',
        'created_desc',
        'name_asc',
        'tier_desc',
      ];
      const sortBy: AdminUserSortBy = allowedSorts.includes(
        rawSort as AdminUserSortBy
      )
        ? (rawSort as AdminUserSortBy)
        : 'last_seen_desc';
      const result = await listUsersPaginated({
        search: String(req.query.search || ''),
        filter:
          (req.query.filter as
            | 'all'
            | 'plus'
            | 'pro'
            | 'ultra_enterprise'
            | 'active_seat'
            | 'unseated'
            | 'vip_admin'
            | 'banned') || 'all',
        sortBy,
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'List users failed' });
    }
  });

  router.post('/users/bulk', async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      const result = await bulkUpdateUsersPackageTier(
        {
          uids: Array.isArray(body.uids) ? body.uids : [],
          packageTier: String(body.packageTier || 'plus') as CorePackageTierId,
        },
        req.actor!
      );
      enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถอัปเดตแพ็กเกจหลายคนพร้อมกันได้',
      });
    }
  });

  router.get('/users/:uid/detail', async (req, res) => {
    try {
      const detail = await getAdminUserDetailSnapshot(req.params.uid);
      if (!detail) {
        res.status(404).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้นี้' });
        return;
      }
      res.json(detail);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดรายละเอียดผู้ใช้ได้',
      });
    }
  });

  router.patch('/users/:uid', async (req: AuthenticatedRequest, res) => {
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
      invalidateAdminOverviewCache();
      enterpriseWsHub.broadcastCommercialConfig(await getCommercialConfig());
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Update user failed' });
    }
  });

  router.get('/licenses', async (req, res) => {
    try {
      const result = await listLicensesPaginated({
        search: String(req.query.search || ''),
        statusFilter:
          (req.query.status as
            | 'all'
            | 'active'
            | 'expiring_soon'
            | 'inactive'
            | 'expired') || 'all',
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'List licenses failed' });
    }
  });

  router.post('/licenses/batch', async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      const items = await generateBatchLicensePackages(
        {
          prefix: String(body.prefix || 'BATCH'),
          count: Number(body.count) || 5,
          label: String(body.label || ''),
          tier: (body.tier as CommercialPackageTier) || 'pro',
          maxSeats: Number(body.maxSeats) || 6,
          expiresAt: body.expiresAt || null,
          notes: body.notes ? String(body.notes) : '',
        },
        req.actor!
      );
      res.json({ items, count: items.length });
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถสร้างคูปองเป็นชุดได้',
      });
    }
  });

  router.put('/licenses/:code', async (req: AuthenticatedRequest, res) => {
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
      invalidateAdminOverviewCache();
      enterpriseWsHub.broadcastLicenseUpdate(saved.code, saved);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upsert license failed' });
    }
  });

  router.delete('/licenses/:code', async (req: AuthenticatedRequest, res) => {
    try {
      const code = normalizeLicenseCode(req.params.code);
      await deleteLicensePackageByAdmin(code, req.actor!);
      invalidateAdminOverviewCache();
      enterpriseWsHub.broadcastLicenseUpdate(code, null);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Delete license failed' });
    }
  });

  router.get('/audit-logs', async (req, res) => {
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

  router.get('/slipok', async (_req, res) => {
    try {
      res.json(await getPublicSlipOkAdminView());
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'โหลดการตั้งค่า SlipOK ไม่สำเร็จ',
      });
    }
  });

  router.patch('/slipok', async (req: AuthenticatedRequest, res) => {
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

  router.get('/slips', async (req, res) => {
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

  return router;
}
