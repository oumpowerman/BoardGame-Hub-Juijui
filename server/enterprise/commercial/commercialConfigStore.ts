import { sanitizeHowToPlayCards } from '../../../src/utils/howToPlayMedia.ts';
import {
  hashPinScrypt,
  isEnvPinConfigured,
  verifyEnvPin,
  verifyPinScrypt,
} from '../authGuard.ts';
import {
  getPromptPayServerSettings,
  isSlipOkReadyForPublicPayments,
  updatePromptPayServerSettings,
} from '../slipRepository.ts';
import { getSupabaseAdmin } from '../supabaseClient.ts';
import { getAppBrandingPublicMeta } from './appBrandingStore.ts';
import {
  type ActorContext,
  type AuditActionType,
  COMMERCIAL_CONFIG_ID,
  DEFAULT_PACKAGE_TIERS,
  type EnterpriseCommercialConfig,
  LANDING_MEDIA_CONFIG_ID,
  MAINTENANCE_CONFIG_ID,
  PRIMARY_SUPER_ADMIN_EMAIL,
  buildDefaultCommercialConfig,
  normalizeEmail,
  sanitizeMaintenanceSettings,
  sanitizePackageTiers,
} from '../types.ts';
import {
  appendAuditLog,
  getCommercialConfigCache,
  getCommercialFallbackState,
  invalidateCommercialConfigCache,
  mapSeatClaimsToConfigFields,
  persistCommercialFallbackState,
  setCommercialConfigCache,
  type SeatClaimRecord,
} from './commercialShared.ts';

export async function getCommercialConfig(
  forceRefresh = false
): Promise<EnterpriseCommercialConfig> {
  const now = Date.now();
  const cached = getCommercialConfigCache();
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached.data;
  }

  const fallbackState = getCommercialFallbackState();
  const sb = getSupabaseAdmin();
  if (sb) {
    const [
      { data: cfgRow },
      { data: mediaRow },
      { data: maintenanceRow },
      { data: claimRows, count: totalSeatCount },
    ] = await Promise.all([
      sb
        .from('commercial_config')
        .select('*')
        .eq('id', COMMERCIAL_CONFIG_ID)
        .maybeSingle(),
      sb
        .from('commercial_config')
        .select('package_tiers')
        .eq('id', LANDING_MEDIA_CONFIG_ID)
        .maybeSingle(),
      sb
        .from('commercial_config')
        .select('package_tiers, updated_at')
        .eq('id', MAINTENANCE_CONFIG_ID)
        .maybeSingle(),
      sb
        .from('active_seat_claims')
        .select('user_uid, account_name, is_leader, claimed_at', {
          count: 'exact',
        })
        .eq('scope_type', 'global')
        .eq('scope_id', COMMERCIAL_CONFIG_ID)
        .order('claimed_at', { ascending: true })
        .limit(100),
    ]);

    const defaults = buildDefaultCommercialConfig();
    const claims: SeatClaimRecord[] = (claimRows || []).map((r) => ({
      scopeType: 'global',
      scopeId: COMMERCIAL_CONFIG_ID,
      userUid: String(r.user_uid),
      accountName: String(r.account_name || 'ผู้เล่น'),
      isLeader: Boolean(r.is_leader),
      claimedAt: String(r.claimed_at || new Date().toISOString()),
    }));
    const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
      claims,
      String(cfgRow?.leader_uid || '')
    );

    const tiers = sanitizePackageTiers(
      cfgRow?.package_tiers || DEFAULT_PACKAGE_TIERS
    );

    const [ppSettings, slipOkReady, appBranding] = await Promise.all([
      getPromptPayServerSettings(),
      isSlipOkReadyForPublicPayments(),
      getAppBrandingPublicMeta(),
    ]);

    const maintenance = sanitizeMaintenanceSettings(
      maintenanceRow?.package_tiers,
      {
        maintenanceUpdatedAt: String(maintenanceRow?.updated_at || ''),
      }
    );

    const result: EnterpriseCommercialConfig = {
      id: COMMERCIAL_CONFIG_ID,
      baseMaxSeats: Number(cfgRow?.base_max_seats) || defaults.baseMaxSeats,
      enforceGlobalQuota: false,
      excludeIpadFromQuota: true,
      activeSeatUids: uids,
      activeSeatNames: names,
      activeSeatCount:
        typeof totalSeatCount === 'number' ? totalSeatCount : uids.length,
      leaderUid: effectiveLeader,
      adminEmails: Array.from(
        new Set([
          PRIMARY_SUPER_ADMIN_EMAIL,
          ...(Array.isArray(cfgRow?.admin_emails) ? cfgRow.admin_emails : [])
            .map((e: unknown) => normalizeEmail(String(e)))
            .filter(Boolean),
        ])
      ),
      gateHeadline: String(cfgRow?.gate_headline || defaults.gateHeadline),
      announcement: String(cfgRow?.announcement || defaults.announcement),
      contactLine: String(cfgRow?.contact_line || defaults.contactLine),
      promptPayInfo: String(cfgRow?.promptpay_info || defaults.promptPayInfo),
      promptPayTarget: ppSettings.target,
      promptPayAccountName: ppSettings.accountName,
      slipOkEnabled: slipOkReady,
      packageTiers: tiers,
      howToPlayCards: sanitizeHowToPlayCards(mediaRow?.package_tiers),
      maintenanceMode: maintenance.maintenanceMode,
      maintenanceTitle: maintenance.maintenanceTitle,
      maintenanceMessage: maintenance.maintenanceMessage,
      maintenanceEstimatedReturn: maintenance.maintenanceEstimatedReturn,
      maintenanceUpdatedAt:
        maintenance.maintenanceUpdatedAt ||
        String(maintenanceRow?.updated_at || ''),
      appBranding,
      updatedAt: String(cfgRow?.updated_at || defaults.updatedAt),
      hasPinConfigured:
        isEnvPinConfigured() || Boolean(fallbackState.adminPinHash),
      pinManagedByEnv: isEnvPinConfigured(),
    };
    setCommercialConfigCache(result, 5000);
    return result;
  }

  const globalClaims = fallbackState.seatClaims.filter(
    (c) => c.scopeType === 'global' && c.scopeId === COMMERCIAL_CONFIG_ID
  );
  const { uids, names, effectiveLeader } = mapSeatClaimsToConfigFields(
    globalClaims,
    fallbackState.config.leaderUid
  );
  fallbackState.config.activeSeatUids = uids.slice(0, 100);
  fallbackState.config.activeSeatNames = names;
  fallbackState.config.leaderUid = effectiveLeader;
  fallbackState.config.enforceGlobalQuota = false;

  const [ppSettings, slipOkReady, appBranding] = await Promise.all([
    getPromptPayServerSettings(),
    isSlipOkReadyForPublicPayments(),
    getAppBrandingPublicMeta(),
  ]);

  const fallbackMaintenance = sanitizeMaintenanceSettings(fallbackState.config);

  const fallbackResult: EnterpriseCommercialConfig = {
    ...fallbackState.config,
    enforceGlobalQuota: false,
    promptPayTarget:
      ppSettings.target || fallbackState.config.promptPayTarget || '',
    promptPayAccountName:
      ppSettings.accountName || fallbackState.config.promptPayAccountName || '',
    slipOkEnabled: slipOkReady,
    packageTiers: sanitizePackageTiers(fallbackState.config.packageTiers),
    howToPlayCards: sanitizeHowToPlayCards(fallbackState.config.howToPlayCards),
    maintenanceMode: fallbackMaintenance.maintenanceMode,
    maintenanceTitle: fallbackMaintenance.maintenanceTitle,
    maintenanceMessage: fallbackMaintenance.maintenanceMessage,
    maintenanceEstimatedReturn: fallbackMaintenance.maintenanceEstimatedReturn,
    maintenanceUpdatedAt: fallbackMaintenance.maintenanceUpdatedAt,
    appBranding,
    activeSeatCount: uids.length,
    hasPinConfigured:
      isEnvPinConfigured() || Boolean(fallbackState.adminPinHash),
    pinManagedByEnv: isEnvPinConfigured(),
  };
  setCommercialConfigCache(fallbackResult, 5000);
  return fallbackResult;
}

export async function getAllowedAdminEmails(): Promise<string[]> {
  const cfg = await getCommercialConfig();
  return cfg.adminEmails;
}

export async function getPinAuthStatus(): Promise<{
  pinManagedByEnv: boolean;
  hasPinConfigured: boolean;
  requiresInitialClaim: boolean;
}> {
  const fallbackState = getCommercialFallbackState();
  const pinManagedByEnv = isEnvPinConfigured();
  const hasPinConfigured =
    pinManagedByEnv || Boolean(fallbackState.adminPinHash);
  return {
    pinManagedByEnv,
    hasPinConfigured,
    requiresInitialClaim: !hasPinConfigured,
  };
}

export async function claimInitialAdminPin(
  email: string,
  newPin: string
): Promise<{ ok: boolean; error?: string }> {
  const fallbackState = getCommercialFallbackState();
  if (isEnvPinConfigured()) {
    return {
      ok: false,
      error: 'รหัส PIN ถูกกำหนดผ่าน Environment Variable แล้ว',
    };
  }
  if (fallbackState.adminPinHash) {
    return { ok: false, error: 'ระบบมีการตั้งรหัส PIN แอดมินเรียบร้อยแล้ว' };
  }
  const cleanPin = newPin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    return { ok: false, error: 'กรุณากำหนดรหัส PIN อย่างน้อย 4 ตัวอักษร' };
  }
  fallbackState.adminPinHash = hashPinScrypt(cleanPin);
  persistCommercialFallbackState();
  await appendAuditLog({
    actor: { uid: `admin_${normalizeEmail(email)}`, email },
    actionType: 'ADMIN_AUTH',
    targetType: 'commercial_config',
    targetId: COMMERCIAL_CONFIG_ID,
    summaryTh: `ตั้งค่ารหัส PIN แอดมินครั้งแรกสำเร็จโดย ${normalizeEmail(email)}`,
  });
  return { ok: true };
}

export function verifyServerAdminPin(inputPin: string): boolean {
  if (isEnvPinConfigured()) {
    return verifyEnvPin(inputPin);
  }
  const fallbackState = getCommercialFallbackState();
  if (!fallbackState.adminPinHash) return false;
  return verifyPinScrypt(inputPin.trim(), fallbackState.adminPinHash);
}

export async function updateServerAdminPin(
  newPin: string,
  actor: ActorContext
): Promise<{ ok: boolean; error?: string }> {
  if (isEnvPinConfigured()) {
    return {
      ok: false,
      error: 'รหัส PIN ถูกควบคุมโดย SUPER_ADMIN_PIN บนเซิร์ฟเวอร์',
    };
  }
  const cleanPin = newPin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    return { ok: false, error: 'รหัส PIN ต้องมี 4–32 ตัวอักษร' };
  }
  const fallbackState = getCommercialFallbackState();
  fallbackState.adminPinHash = hashPinScrypt(cleanPin);
  persistCommercialFallbackState();
  await appendAuditLog({
    actor,
    actionType: 'STOREFRONT_UPDATED',
    targetType: 'commercial_config',
    targetId: COMMERCIAL_CONFIG_ID,
    summaryTh: 'อัปเดตรหัส PIN สำรองสำหรับ Super Admin เรียบร้อย',
  });
  return { ok: true };
}

export async function updateCommercialConfig(
  patch: Partial<EnterpriseCommercialConfig> & { resetAllSeats?: boolean },
  actor: ActorContext
): Promise<EnterpriseCommercialConfig> {
  const nowIso = new Date().toISOString();
  const current = await getCommercialConfig();
  const nextAdminEmails = patch.adminEmails
    ? Array.from(
        new Set([
          PRIMARY_SUPER_ADMIN_EMAIL,
          ...patch.adminEmails.map(normalizeEmail).filter(Boolean),
        ])
      )
    : current.adminEmails;

  const nextBaseSeats =
    patch.baseMaxSeats !== undefined
      ? Math.max(
          1,
          Math.min(100000, Math.round(Number(patch.baseMaxSeats) || 4))
        )
      : current.baseMaxSeats;

  const hasPackageTiersPatch = Array.isArray(patch.packageTiers);
  const nextPackageTiers = hasPackageTiersPatch
    ? sanitizePackageTiers(patch.packageTiers)
    : sanitizePackageTiers(current.packageTiers);

  const hasHowToPlayCardsPatch = Array.isArray(patch.howToPlayCards);
  const nextHowToPlayCards = hasHowToPlayCardsPatch
    ? sanitizeHowToPlayCards(patch.howToPlayCards)
    : sanitizeHowToPlayCards(current.howToPlayCards);

  const hasMaintenancePatch =
    patch.maintenanceMode !== undefined ||
    patch.maintenanceTitle !== undefined ||
    patch.maintenanceMessage !== undefined ||
    patch.maintenanceEstimatedReturn !== undefined;

  const nextMaintenance = sanitizeMaintenanceSettings(
    {
      maintenanceMode:
        patch.maintenanceMode !== undefined
          ? Boolean(patch.maintenanceMode)
          : current.maintenanceMode,
      maintenanceTitle:
        patch.maintenanceTitle !== undefined
          ? patch.maintenanceTitle
          : current.maintenanceTitle,
      maintenanceMessage:
        patch.maintenanceMessage !== undefined
          ? patch.maintenanceMessage
          : current.maintenanceMessage,
      maintenanceEstimatedReturn:
        patch.maintenanceEstimatedReturn !== undefined
          ? patch.maintenanceEstimatedReturn
          : current.maintenanceEstimatedReturn,
      maintenanceUpdatedAt: hasMaintenancePatch
        ? nowIso
        : current.maintenanceUpdatedAt || '',
    },
    current
  );

  if (
    patch.promptPayTarget !== undefined ||
    patch.promptPayAccountName !== undefined
  ) {
    await updatePromptPayServerSettings({
      target: patch.promptPayTarget,
      accountName: patch.promptPayAccountName,
    });
  }

  const fallbackState = getCommercialFallbackState();
  const sb = getSupabaseAdmin();
  if (sb) {
    const dbPatch: Record<string, unknown> = {
      id: COMMERCIAL_CONFIG_ID,
      base_max_seats: nextBaseSeats,
      enforce_global_quota:
        patch.enforceGlobalQuota !== undefined
          ? Boolean(patch.enforceGlobalQuota)
          : current.enforceGlobalQuota,
      exclude_ipad_from_quota:
        patch.excludeIpadFromQuota !== undefined
          ? Boolean(patch.excludeIpadFromQuota)
          : current.excludeIpadFromQuota,
      leader_uid: patch.resetAllSeats
        ? ''
        : patch.leaderUid !== undefined
        ? patch.leaderUid
        : current.leaderUid,
      admin_emails: nextAdminEmails,
      gate_headline:
        patch.gateHeadline !== undefined
          ? patch.gateHeadline
          : current.gateHeadline,
      announcement:
        patch.announcement !== undefined
          ? patch.announcement
          : current.announcement,
      contact_line:
        patch.contactLine !== undefined
          ? patch.contactLine
          : current.contactLine,
      promptpay_info:
        patch.promptPayInfo !== undefined
          ? patch.promptPayInfo
          : current.promptPayInfo,
      package_tiers: nextPackageTiers,
      updated_at: nowIso,
    };

    const { error } = await sb.from('commercial_config').upsert(dbPatch);
    if (error) throw new Error(error.message);

    if (hasHowToPlayCardsPatch) {
      const { error: mediaErr } = await sb.from('commercial_config').upsert({
        id: LANDING_MEDIA_CONFIG_ID,
        package_tiers: nextHowToPlayCards,
        updated_at: nowIso,
      });
      if (mediaErr) throw new Error(mediaErr.message);
    }

    if (hasMaintenancePatch) {
      const { error: maintErr } = await sb.from('commercial_config').upsert({
        id: MAINTENANCE_CONFIG_ID,
        package_tiers: nextMaintenance,
        updated_at: nowIso,
      });
      if (maintErr) throw new Error(maintErr.message);
    }

    if (patch.resetAllSeats) {
      await sb
        .from('active_seat_claims')
        .delete()
        .eq('scope_type', 'global')
        .eq('scope_id', COMMERCIAL_CONFIG_ID);
    }
  } else {
    fallbackState.config = {
      ...fallbackState.config,
      baseMaxSeats: nextBaseSeats,
      enforceGlobalQuota:
        patch.enforceGlobalQuota !== undefined
          ? Boolean(patch.enforceGlobalQuota)
          : fallbackState.config.enforceGlobalQuota,
      excludeIpadFromQuota:
        patch.excludeIpadFromQuota !== undefined
          ? Boolean(patch.excludeIpadFromQuota)
          : fallbackState.config.excludeIpadFromQuota,
      leaderUid: patch.resetAllSeats
        ? ''
        : patch.leaderUid !== undefined
        ? patch.leaderUid
        : fallbackState.config.leaderUid,
      adminEmails: nextAdminEmails,
      gateHeadline:
        patch.gateHeadline !== undefined
          ? patch.gateHeadline
          : fallbackState.config.gateHeadline,
      announcement:
        patch.announcement !== undefined
          ? patch.announcement
          : fallbackState.config.announcement,
      contactLine:
        patch.contactLine !== undefined
          ? patch.contactLine
          : fallbackState.config.contactLine,
      contactUrl:
        patch.contactUrl !== undefined
          ? patch.contactUrl
          : fallbackState.config.contactUrl,
      promptPayInfo:
        patch.promptPayInfo !== undefined
          ? patch.promptPayInfo
          : fallbackState.config.promptPayInfo,
      packageTiers: nextPackageTiers,
      howToPlayCards: nextHowToPlayCards,
      maintenanceMode: nextMaintenance.maintenanceMode,
      maintenanceTitle: nextMaintenance.maintenanceTitle,
      maintenanceMessage: nextMaintenance.maintenanceMessage,
      maintenanceEstimatedReturn: nextMaintenance.maintenanceEstimatedReturn,
      maintenanceUpdatedAt: nextMaintenance.maintenanceUpdatedAt,
      updatedAt: nowIso,
    };
    if (patch.resetAllSeats) {
      fallbackState.seatClaims = fallbackState.seatClaims.filter(
        (c) => !(c.scopeType === 'global' && c.scopeId === COMMERCIAL_CONFIG_ID)
      );
    }
    persistCommercialFallbackState();
  }

  const isQuotaAction =
    patch.baseMaxSeats !== undefined ||
    patch.enforceGlobalQuota !== undefined ||
    patch.excludeIpadFromQuota !== undefined ||
    patch.resetAllSeats;

  const actionType: AuditActionType = hasMaintenancePatch
    ? 'MAINTENANCE_TOGGLED'
    : hasPackageTiersPatch
    ? 'PACKAGES_UPDATED'
    : isQuotaAction
    ? 'QUOTA_UPDATED'
    : 'STOREFRONT_UPDATED';

  const maintenanceModeChanged =
    patch.maintenanceMode !== undefined &&
    Boolean(patch.maintenanceMode) !== Boolean(current.maintenanceMode);

  const summaryTh = patch.resetAllSeats
    ? 'รีเซ็ตที่นั่ง Active Accounts กลางทั้งหมดเป็น 0 ที่นั่ง'
    : hasMaintenancePatch
    ? maintenanceModeChanged
      ? nextMaintenance.maintenanceMode
        ? `เปิดโหมดปิดปรับปรุงเซิร์ฟเวอร์ (${nextMaintenance.maintenanceTitle})`
        : 'ปิดโหมดปรับปรุงและเปิดเซิร์ฟเวอร์ให้บริการตามปกติแล้ว'
      : `อัปเดตประกาศปิดปรับปรุงเซิร์ฟเวอร์ (${
          nextMaintenance.maintenanceMode ? 'กำลังปิดปรับปรุง' : 'เซิร์ฟเวอร์เปิดปกติ'
        })`
    : hasPackageTiersPatch
    ? `อัปเดตแพ็กเกจและสิทธิ์ล็อกเกม (${nextPackageTiers
        .map((t) => `${t.name}:${t.maxSeats}คน/${t.allowedGames.length}เกม`)
        .join(' · ')})`
    : isQuotaAction
    ? `อัปเดตโควตากลางเป็น ${nextBaseSeats} ที่นั่ง (บังคับใช้: ${
        (patch.enforceGlobalQuota ?? current.enforceGlobalQuota) ? 'เปิด' : 'ปิด'
      })`
    : 'อัปเดตข้อความประกาศหน้าร้าน ช่องทางติดต่อ หรือรายชื่อ Super Admin';

  await appendAuditLog({
    actor,
    actionType,
    targetType: 'commercial_config',
    targetId: hasMaintenancePatch ? MAINTENANCE_CONFIG_ID : COMMERCIAL_CONFIG_ID,
    summaryTh,
    metadata: {
      baseMaxSeats: nextBaseSeats,
      resetAllSeats: Boolean(patch.resetAllSeats),
      ...(hasMaintenancePatch
        ? {
            maintenanceMode: nextMaintenance.maintenanceMode,
            maintenanceTitle: nextMaintenance.maintenanceTitle,
            maintenanceEstimatedReturn: nextMaintenance.maintenanceEstimatedReturn,
          }
        : {}),
      ...(hasPackageTiersPatch
        ? {
            tiers: nextPackageTiers.map((t) => ({
              id: t.id,
              maxSeats: t.maxSeats,
              gameCount: t.allowedGames.length,
              allowAllGames: Boolean(t.allowAllGames),
            })),
          }
        : {}),
    },
  });

  invalidateCommercialConfigCache();
  return getCommercialConfig(true);
}
