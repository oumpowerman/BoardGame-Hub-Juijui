import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, KeyRound, Layers, Loader2 } from 'lucide-react';
import { UserProfile } from '../../../firebase/userService';
import { PricingTierCard } from '../../../firebase/commercialService';
import { CorePackageTierId } from '../../../utils/packageEntitlement';
import { SMOOTH_EASE } from './usersTabTypes';

interface UsersActionBannersProps {
  prefersReducedMotion: boolean | null;
  selectedCount: number;
  bulkTier: CorePackageTierId;
  effectiveTiers: PricingTierCard[];
  confirmBulkApply: boolean;
  isBulkUpdating: boolean;
  onClearSelection: () => void;
  onBulkTierChange: (tier: CorePackageTierId) => void;
  onConfirmBulkApplyChange: (val: boolean) => void;
  onConfirmBulkTierUpdate: () => void;
  assignCouponUser: UserProfile | null;
  couponCodeInput: string;
  onCouponCodeChange: (val: string) => void;
  onCancelAssignCoupon: () => void;
  onSaveAssignCoupon: (user: UserProfile, couponCode: string) => void;
  confirmBanUser: UserProfile | null;
  banReasonInput: string;
  onBanReasonChange: (val: string) => void;
  onCancelBan: () => void;
  onConfirmBan: (user: UserProfile, reason: string) => void;
  busyUid: string | null;
}

export const UsersActionBanners: React.FC<UsersActionBannersProps> = ({
  prefersReducedMotion,
  selectedCount,
  bulkTier,
  effectiveTiers,
  confirmBulkApply,
  isBulkUpdating,
  onClearSelection,
  onBulkTierChange,
  onConfirmBulkApplyChange,
  onConfirmBulkTierUpdate,
  assignCouponUser,
  couponCodeInput,
  onCouponCodeChange,
  onCancelAssignCoupon,
  onSaveAssignCoupon,
  confirmBanUser,
  banReasonInput,
  onBanReasonChange,
  onCancelBan,
  onConfirmBan,
  busyUid,
}) => {
  return (
    <>
      {/* Contextual Bulk Action Bar */}
      <AnimatePresence>
        {selectedCount > 0 && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.15, ease: SMOOTH_EASE }}
            className="px-4 sm:px-5 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="font-semibold">
                เลือกอยู่{' '}
                <span className="font-mono tabular-nums">{selectedCount}</span>{' '}
                บัญชี
              </span>
              <button
                type="button"
                onClick={onClearSelection}
                className="text-slate-300 hover:text-white underline cursor-pointer"
              >
                ยกเลิกการเลือก
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="เลือกแพ็กเกจปลายทางสำหรับหลายคน"
                disabled={isBulkUpdating}
                value={bulkTier}
                onChange={(e) => {
                  onBulkTierChange(e.target.value as CorePackageTierId);
                  onConfirmBulkApplyChange(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs font-semibold cursor-pointer"
              >
                {effectiveTiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    ปรับเป็น {t.name} ({t.maxSeats} คน)
                  </option>
                ))}
              </select>

              {confirmBulkApply ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBulkUpdating}
                    onClick={() => onConfirmBulkApplyChange(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={isBulkUpdating}
                    onClick={onConfirmBulkTierUpdate}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isBulkUpdating && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>ยืนยันปรับ {selectedCount} บัญชี</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBulkUpdating}
                  onClick={() => onConfirmBulkApplyChange(true)}
                  className="px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 font-bold cursor-pointer"
                >
                  ปรับแพ็กเกจชุดนี้
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inline Coupon Assignment Bar */}
      <AnimatePresence>
        {assignCouponUser && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className="px-5 py-3.5 bg-sky-50 border-b border-sky-200 flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-sky-950 min-w-0">
              <KeyRound className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                ผูกคูปองแพ็กเกจให้{' '}
                <strong className="font-bold">
                  {assignCouponUser.accountName}
                </strong>
                :
              </span>
              <input
                type="text"
                value={couponCodeInput}
                onChange={(e) =>
                  onCouponCodeChange(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
                  )
                }
                placeholder="กรอกรหัสคูปอง เช่น ULTRA-10"
                className="w-48 px-2.5 py-1.5 rounded-md bg-white border border-sky-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-sky-600"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyUid === assignCouponUser.uid}
                onClick={onCancelAssignCoupon}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={
                  busyUid === assignCouponUser.uid || !couponCodeInput.trim()
                }
                onClick={() =>
                  onSaveAssignCoupon(assignCouponUser, couponCodeInput.trim())
                }
                className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {busyUid === assignCouponUser.uid && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>บันทึกคูปอง</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2-Step Inline Ban Confirmation Bar */}
      <AnimatePresence>
        {confirmBanUser && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className="px-5 py-3.5 bg-rose-50 border-b border-rose-200 flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-xs text-rose-900 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5 flex-1">
                <div>
                  ยืนยันแบนบัญชี{' '}
                  <strong className="font-bold">
                    {confirmBanUser.accountName}
                  </strong>{' '}
                  <span className="font-mono text-rose-700">
                    ({confirmBanUser.uid})
                  </span>
                  ?
                </div>
                <input
                  type="text"
                  value={banReasonInput}
                  onChange={(e) =>
                    onBanReasonChange(e.target.value.slice(0, 120))
                  }
                  placeholder="เหตุผลเพิ่มเติม (ไม่บังคับ)"
                  className="w-full sm:w-80 px-2.5 py-1.5 rounded-md bg-white border border-rose-200 text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyUid === confirmBanUser.uid}
                onClick={onCancelBan}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={busyUid === confirmBanUser.uid}
                onClick={() =>
                  onConfirmBan(confirmBanUser, banReasonInput.trim())
                }
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {busyUid === confirmBanUser.uid && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>ยืนยันแบน</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
