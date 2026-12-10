/**
 * Backward-compatible facade for PromptPay & SlipOK Payment Repository.
 * Domain implementation lives under `server/enterprise/payments/`:
 * - `slipTypesAndStore.ts`: Types, local fallback store, per-transRef lock & sliding-window rate limiter
 * - `slipSettingsStore.ts`: PromptPay & SlipOK credentials store with 5s TTL cache
 * - `slipLedger.ts`: Atomic DB-first slip claim, rollback, paginated ledger & auto-coupon generator
 * - `slipVerificationClient.ts`: Slip data-URL parser, shop receiver matcher & SlipOK HTTP client
 */

import { invalidateSlipSettingsCache } from './payments/slipSettingsStore.ts';
import { resetSlipStoreInternal } from './payments/slipTypesAndStore.ts';

export {
  type PaidCoreTierId,
  type SlipOkServerSettings,
  type PromptPayServerSettings,
  type PublicSlipOkAdminView,
  type VerifiedSlipRecord,
  type SlipOkVerifyApiResult,
  type SlipRateLimitResult,
  normalizeTransRef,
  withTransRefLock,
  withSlipVerifyLock,
  checkSlipVerifyRateLimit,
  resetSlipRateLimitForTests,
} from './payments/slipTypesAndStore.ts';

export {
  invalidateSlipSettingsCache,
  checkSupabaseV3SlipSchemaReady,
  getPromptPayServerSettings,
  updatePromptPayServerSettings,
  getEffectiveSlipOkCredentials,
  getPublicSlipOkAdminView,
  updateSlipOkServerSettings,
  isSlipOkReadyForPublicPayments,
} from './payments/slipSettingsStore.ts';

export {
  DuplicateSlipError,
  isTransRefAlreadyUsed,
  claimVerifiedSlipAtomic,
  releaseClaimedSlipAtomic,
  recordVerifiedSlip,
  listVerifiedSlipsPaginated,
  generateAutoCouponCode,
} from './payments/slipLedger.ts';

export {
  parseSlipDataUrl,
  mapSlipOkErrorCodeToThai,
  normalizeAccountNameForMatch,
  doesSlipReceiverMatchShop,
  verifySlipImageWithSlipOk,
} from './payments/slipVerificationClient.ts';

export function resetSlipStoreForTests(): void {
  resetSlipStoreInternal();
  invalidateSlipSettingsCache();
}
