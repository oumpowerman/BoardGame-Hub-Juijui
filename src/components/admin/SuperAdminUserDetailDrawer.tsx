import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Ban,
  Calendar,
  ClipboardList,
  Clock,
  KeyRound,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { UserProfile } from '../../firebase/userService';
import {
  AdminUserDetailSnapshot,
  CommercialConfigDoc,
  CommercialPackageTier,
  PRIMARY_SUPER_ADMIN_EMAIL,
  adminUpdateUserCommercialStatus,
  fetchAdminUserDetail,
} from '../../firebase/commercialService';
import {
  getEffectivePackageTiers,
  getTierDisplayLabel,
  normalizeCoreTierId,
} from '../../utils/packageEntitlement';

interface SuperAdminUserDetailDrawerProps {
  user: UserProfile | null;
  config: CommercialConfigDoc;
  onClose: () => void;
  onUserMutated: () => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function formatDateTimeTh(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const SuperAdminUserDetailDrawer: React.FC<
  SuperAdminUserDetailDrawerProps
> = ({ user, config, onClose, onUserMutated, notify }) => {
  const prefersReducedMotion = useReducedMotion();
  const [detail, setDetail] = useState<AdminUserDetailSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [couponInput, setCouponInput] = useState<string>('');
  const [confirmBan, setConfirmBan] = useState<boolean>(false);
  const [banReason, setBanReason] = useState<string>('');

  const loadDetail = useCallback(async (uid: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const snap = await fetchAdminUserDetail(uid);
      setDetail(snap);
      setCouponInput(snap.user.licenseKey || '');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดรายละเอียดผู้ใช้ได้'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.uid) {
      setDetail(null);
      setConfirmBan(false);
      setBanReason('');
      return;
    }
    setConfirmBan(false);
    setBanReason(user.banReason || '');
    void loadDetail(user.uid);
  }, [user?.uid, user?.banReason, loadDetail]);

  const activeUser = detail?.user || user;
  const effectiveTiers = getEffectivePackageTiers(config);

  const isAdminAccount = activeUser
    ? Boolean(
        activeUser.isSuperAdmin ||
          activeUser.packageTier === 'super_admin' ||
          (activeUser.email || '').toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL
      )
    : false;

  const handleUpdate = async (
    updates: Parameters<typeof adminUpdateUserCommercialStatus>[1],
    successText: string
  ) => {
    if (!activeUser) return;
    setIsSaving(true);
    try {
      await adminUpdateUserCommercialStatus(activeUser.uid, {
        ...updates,
        accountName: activeUser.accountName,
      });
      notify('success', successText);
      setConfirmBan(false);
      onUserMutated();
      await loadDetail(activeUser.uid);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถอัปเดตข้อมูลผู้ใช้ได้'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {user && activeUser && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/35 z-40"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`ข้อมูลลูกค้า ${activeUser.accountName}`}
            initial={prefersReducedMotion ? false : { x: 420 }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? undefined : { x: 420 }}
            transition={{ duration: 0.22, ease: SMOOTH_EASE }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-white border-l border-slate-200 z-50 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {activeUser.accountName}
                    </h2>
                    <div className="text-[11px] text-slate-500 font-mono truncate">
                      {activeUser.email || activeUser.uid}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void loadDetail(activeUser.uid)}
                  aria-label="รีเฟรชข้อมูลผู้ใช้"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="ปิดหน้าต่างข้อมูลลูกค้า"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between gap-2">
                  <span>{errorMsg}</span>
                  <button
                    type="button"
                    onClick={() => void loadDetail(activeUser.uid)}
                    className="underline font-semibold cursor-pointer"
                  >
                    ลองใหม่
                  </button>
                </div>
              )}

              {/* Account Metadata */}
              <section className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">UID</span>
                  <span className="font-mono text-slate-800 select-all">
                    {activeUser.uid}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    สมัครเมื่อ
                  </span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {formatDateTimeTh(activeUser.createdAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    ใช้งานล่าสุด
                  </span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {formatDateTimeTh(activeUser.lastSeenAt || activeUser.updatedAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">สถานะบัญชี</span>
                  {isAdminAccount ? (
                    <span className="font-semibold text-indigo-700 inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Super Admin
                    </span>
                  ) : activeUser.isBanned ? (
                    <span className="font-semibold text-rose-700">
                      ถูกแบน{activeUser.banReason ? ` (${activeUser.banReason})` : ''}
                    </span>
                  ) : (
                    <span className="font-semibold text-emerald-700">
                      ใช้งานปกติ · {getTierDisplayLabel(activeUser.packageTier)}
                    </span>
                  )}
                </div>
              </section>

              {/* Quick Admin Controls */}
              {!isAdminAccount && (
                <section className="rounded-xl border border-slate-200 p-4 space-y-3.5">
                  <h3 className="font-bold text-slate-900">
                    จัดการสิทธิ์แพ็กเกจและคูปอง
                  </h3>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="drawer-tier"
                      className="text-[11px] font-semibold text-slate-600 block"
                    >
                      เปลี่ยนแพ็กเกจโดยตรง
                    </label>
                    <select
                      id="drawer-tier"
                      disabled={isSaving}
                      value={normalizeCoreTierId(activeUser.packageTier)}
                      onChange={(e) => {
                        const nextTier = e.target.value as CommercialPackageTier;
                        void handleUpdate(
                          { packageTier: nextTier, licenseKey: null },
                          `ปรับแพ็กเกจของ ${activeUser.accountName} เป็น ${getTierDisplayLabel(
                            nextTier
                          )} แล้ว`
                        );
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {effectiveTiers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} (สูงสุด {t.maxSeats} คน/ห้อง)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="drawer-coupon"
                      className="text-[11px] font-semibold text-slate-600 block"
                    >
                      ผูก / เปลี่ยนรหัสคูปอง
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="drawer-coupon"
                        type="text"
                        disabled={isSaving}
                        value={couponInput}
                        onChange={(e) =>
                          setCouponInput(
                            e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
                          )
                        }
                        placeholder="เช่น PRO-6 หรือ ULTRA-10"
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                      />
                      <button
                        type="button"
                        disabled={isSaving || !couponInput.trim()}
                        onClick={() =>
                          void handleUpdate(
                            { licenseKey: couponInput.trim() },
                            `ผูกคูปอง ${couponInput.trim()} ให้ ${activeUser.accountName} แล้ว`
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-40 whitespace-nowrap cursor-pointer"
                      >
                        บันทึก
                      </button>
                      {activeUser.licenseKey && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            void handleUpdate(
                              { licenseKey: null },
                              `ล้างคูปองของ ${activeUser.accountName} แล้ว`
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:text-rose-700 hover:border-rose-300 font-semibold whitespace-nowrap cursor-pointer"
                        >
                          ล้าง
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Ban / Unban Inline Control */}
                  <div className="pt-2 border-t border-slate-100">
                    {activeUser.isBanned ? (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void handleUpdate(
                            { isBanned: false },
                            `ปลดแบนบัญชี ${activeUser.accountName} แล้ว`
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Ban className="w-3.5 h-3.5" />
                        )}
                        <span>ปลดแบนบัญชีนี้</span>
                      </button>
                    ) : confirmBan ? (
                      <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 space-y-2">
                        <input
                          type="text"
                          value={banReason}
                          onChange={(e) => setBanReason(e.target.value.slice(0, 120))}
                          placeholder="เหตุผลในการแบน (ไม่บังคับ)"
                          className="w-full px-2.5 py-1.5 rounded border border-rose-200 bg-white text-slate-900"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmBan(false)}
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              void handleUpdate(
                                {
                                  isBanned: true,
                                  banReason: banReason.trim() || undefined,
                                },
                                `แบนบัญชี ${activeUser.accountName} เรียบร้อยแล้ว`
                              )
                            }
                            className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                          >
                            ยืนยันแบน
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setConfirmBan(true)}
                        className="w-full px-3 py-2 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>ระงับสิทธิ์ (แบนบัญชีนี้)</span>
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Bound License Details */}
              <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                  <span>ข้อมูลคูปองที่ผูกอยู่</span>
                </div>
                {isLoading && !detail ? (
                  <div className="h-12 bg-slate-100 rounded animate-pulse" />
                ) : detail?.boundLicense ? (
                  <div className="space-y-1.5 text-slate-700">
                    <div className="flex justify-between">
                      <span className="font-mono font-bold text-slate-900">
                        {detail.boundLicense.licenseKey}
                      </span>
                      <span
                        className={`font-semibold ${
                          detail.boundLicense.isActive
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                        }`}
                      >
                        {detail.boundLicense.isActive ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
                      </span>
                    </div>
                    <div className="text-slate-600">
                      {detail.boundLicense.packageName} · ใช้ไป{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {detail.boundLicense.activeMemberUids.length}/
                        {detail.boundLicense.maxSeats}
                      </span>{' '}
                      ที่นั่ง
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      หมดอายุ:{' '}
                      {detail.boundLicense.expiresAt
                        ? formatDateTimeTh(detail.boundLicense.expiresAt)
                        : 'ไม่มีกำหนด'}
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500">ไม่ได้ผูกกับรหัสคูปองใดๆ</p>
                )}
              </section>

              {/* Linked Verified Slips */}
              <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                  <span>ประวัติสลิปที่เกี่ยวข้อง ({detail?.recentSlips.length || 0})</span>
                </div>
                {isLoading && !detail ? (
                  <div className="h-12 bg-slate-100 rounded animate-pulse" />
                ) : detail && detail.recentSlips.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {detail.recentSlips.map((s) => (
                      <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {s.senderName || 'ผู้โอน'} · {s.tierName || s.tierId}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {formatDateTimeTh(s.createdAt)}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-emerald-700 tabular-nums shrink-0">
                          +{s.verifiedAmount.toLocaleString()} ฿
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">ไม่พบสลิปที่เชื่อมกับคูปองปัจจุบัน</p>
                )}
              </section>

              {/* Recent Audit Logs for User */}
              <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <ClipboardList className="w-3.5 h-3.5 text-slate-500" />
                  <span>ประวัติการจัดการจากแอดมิน</span>
                </div>
                {isLoading && !detail ? (
                  <div className="h-16 bg-slate-100 rounded animate-pulse" />
                ) : detail && detail.recentAuditLogs.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {detail.recentAuditLogs.map((log) => (
                      <div key={log.id} className="py-2 space-y-0.5">
                        <div className="text-slate-800">{log.summaryTh}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {log.actorEmail} · {formatDateTimeTh(log.createdAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">ยังไม่มีประวัติการเปลี่ยนแปลงโดยแอดมิน</p>
                )}
              </section>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
