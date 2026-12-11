/**
 * Backward-compatible facade for Enterprise Commercial & Seat Quota Repository.
 * Domain implementation lives under `server/enterprise/commercial/`:
 * - `commercialShared.ts`: Shared state, scope locks, DB row mappers, ILIKE sanitizer & audit logs
 * - `commercialConfigStore.ts`: Commercial settings, storefront config & server-side scrypt admin PIN
 * - `commercialUserStore.ts`: User directory, profile upsert & host room entitlement evaluator
 * - `commercialSeatQuotaStore.ts`: Atomic seat claim/release, group leader & paginated seats
 * - `commercialLicenseStore.ts`: License packages CRUD, atomic redemption & admin user overrides
 */

export {
  type SeatClaimRecord,
  invalidateCommercialConfigCache,
  sanitizeCommercialIlikeTerm,
  mapSeatClaimsToConfigFields,
  appendAuditLog,
  listAuditLogsPaginated,
} from './commercial/commercialShared.ts';

export {
  getCommercialConfig,
  getAllowedAdminEmails,
  getPinAuthStatus,
  claimInitialAdminPin,
  verifyServerAdminPin,
  updateServerAdminPin,
  updateCommercialConfig,
} from './commercial/commercialConfigStore.ts';

export {
  getAppBrandingPublicMeta,
  getCustomAppIconPngBuffer,
  updateAppBranding,
  resetAppBranding,
} from './commercial/appBrandingStore.ts';

export {
  type AdminUserSortBy,
  type HostRoomEntitlementResult,
  upsertUserProfile,
  getUserByUid,
  listUsersPaginated,
  resolveHostRoomEntitlementFromSnapshot,
  evaluateHostRoomEntitlement,
} from './commercial/commercialUserStore.ts';

export {
  listActiveSeatsPaginated,
  claimActiveSeatAtomic,
  releaseActiveSeatAtomic,
  setQuotaGroupLeader,
} from './commercial/commercialSeatQuotaStore.ts';

export {
  getLicenseByCode,
  listLicensesPaginated,
  redeemLicenseKeyAtomic,
  upsertLicensePackageByAdmin,
  deleteLicensePackageByAdmin,
  adminUpdateUserCommercialStatus,
} from './commercial/commercialLicenseStore.ts';

export {
  type AdminOverviewSnapshot,
  type AdminUserDetailSnapshot,
  invalidateAdminOverviewCache,
  sanitizeBatchPrefix,
  getAdminOverviewSnapshot,
  getAdminUserDetailSnapshot,
  bulkUpdateUsersPackageTier,
  generateBatchLicensePackages,
} from './commercial/commercialAnalyticsStore.ts';
