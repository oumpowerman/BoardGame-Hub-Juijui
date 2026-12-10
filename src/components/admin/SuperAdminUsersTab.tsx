import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Ban,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { UserProfile } from '../../firebase/userService';
import {
  CommercialConfigDoc,
  CommercialPackageTier,
  PRIMARY_SUPER_ADMIN_EMAIL,
  PaginatedResponse,
  adminUpdateUserCommercialStatus,
  fetchAdminUsersPaginated,
} from '../../firebase/commercialService';
import { AnimatedCounter } from './AnimatedCounter';
import {
  getEffectivePackageTiers,
  getTierDisplayLabel,
  normalizeCoreTierId,
} from '../../utils/packageEntitlement';

interface SuperAdminUsersTabProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  onTotalCountChange: (total: number) => void;
  refreshTrigger: number;
}

type UserFilterId =
  | 'all'
  | 'plus'
  | 'pro'
  | 'ultra_enterprise'
  | 'vip_admin'
  | 'banned';

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const USER_FILTER_OPTIONS: ReadonlyArray<{ id: UserFilterId; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'plus', label: 'Plus (ทั่วไป)' },
  { id: 'pro', label: 'Pro' },
  { id: 'ultra_enterprise', label: 'Ultra / Enterprise' },
  { id: 'vip_admin', label: 'Admin / VIP' },
  { id: 'banned', label: 'ถูกแบน' },
];

export const SuperAdminUsersTab: React.FC<SuperAdminUsersTabProps> = ({
  config,
  notify,
  onTotalCountChange,
  refreshTrigger,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [filter, setFilter] = useState<UserFilterId>('all');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [pageJumpInput, setPageJumpInput] = useState<string>('');

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // 2-step ban confirmation state
  const [confirmBanUser, setConfirmBanUser] = useState<UserProfile | null>(null);
  const [banReasonInput, setBanReasonInput] = useState<string>('');

  // Quick coupon assignment state
  const [assignCouponUser, setAssignCouponUser] = useState<UserProfile | null>(null);
  const [couponCodeInput, setCouponCodeInput] = useState<string>('');

  const [paged, setPaged] = useState<PaginatedResponse<UserProfile>>({
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 20,
    totalPages: 1,
  });

  const hasLoadedRef = useRef<boolean>(false);
  const lastRefreshTriggerRef = useRef<number>(refreshTrigger);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadUsers = useCallback(
    async (opts?: { silent?: boolean }) => {
      const showSkeleton = !opts?.silent && !hasLoadedRef.current;
      if (showSkeleton) {
        setIsInitialLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setErrorMsg(null);

      try {
        const res = await fetchAdminUsersPaginated({
          search: debouncedSearch,
          filter,
          page,
          pageSize,
        });
        setPaged(res);
        hasLoadedRef.current = true;
        if (!debouncedSearch && filter === 'all') {
          onTotalCountChange(res.totalCount);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้'
        );
      } finally {
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [debouncedSearch, filter, page, pageSize, onTotalCountChange]
  );

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  // Only re-fetch when explicit refreshTrigger increments (eliminates WebSocket loop lag)
  useEffect(() => {
    if (refreshTrigger === lastRefreshTriggerRef.current) return;
    lastRefreshTriggerRef.current = refreshTrigger;
    if (!hasLoadedRef.current) return;
    void loadUsers({ silent: true });
  }, [refreshTrigger, loadUsers]);

  const runUserAction = async (
    u: UserProfile,
    updates: Parameters<typeof adminUpdateUserCommercialStatus>[1],
    successText: string
  ) => {
    setBusyUid(u.uid);
    try {
      await adminUpdateUserCommercialStatus(u.uid, {
        ...updates,
        accountName: u.accountName,
      });

      // Instant local optimistic sync so the row updates without delay
      setPaged((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (item.uid !== u.uid) return item;
          const nextLicenseKey =
            updates.licenseKey === null || updates.licenseKey === ''
              ? undefined
              : updates.licenseKey !== undefined
              ? updates.licenseKey
              : updates.packageTier !== undefined
              ? undefined
              : item.licenseKey;
          return {
            ...item,
            ...(updates.packageTier !== undefined
              ? { packageTier: updates.packageTier }
              : {}),
            licenseKey: nextLicenseKey,
            ...(updates.isBanned !== undefined
              ? { isBanned: updates.isBanned }
              : {}),
            ...(updates.banReason !== undefined
              ? { banReason: updates.banReason }
              : {}),
          };
        }),
      }));

      notify('success', successText);
      if (confirmBanUser?.uid === u.uid) {
        setConfirmBanUser(null);
        setBanReasonInput('');
      }
      if (assignCouponUser?.uid === u.uid) {
        setAssignCouponUser(null);
        setCouponCodeInput('');
      }
      void loadUsers({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะผู้ใช้ได้'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number.parseInt(pageJumpInput, 10);
    if (Number.isFinite(target) && target >= 1 && target <= paged.totalPages) {
      setPage(target);
      setPageJumpInput('');
    }
  };

  const startIdx =
    paged.totalCount === 0 ? 0 : (paged.page - 1) * paged.pageSize + 1;
  const endIdx = Math.min(paged.totalCount, paged.page * paged.pageSize);
  const effectiveTiers = getEffectivePackageTiers(config);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
      transition={{ duration: 0.2, ease: SMOOTH_EASE }}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
    >
      {/* Clean Single-Row Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อบัญชี อีเมล UID หรือรหัสคูปอง..."
              className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <span className="hidden xl:inline text-xs text-slate-500 whitespace-nowrap shrink-0">
            <AnimatedCounter
              value={paged.totalCount}
              durationMs={400}
              className="font-semibold text-slate-800"
            />{' '}
            บัญชี
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {USER_FILTER_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setFilter(f.id);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  filter === f.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            aria-label="จำนวนรายการต่อหน้า"
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-mono tabular-nums text-slate-700 cursor-pointer"
          >
            <option value={20}>20 / หน้า</option>
            <option value={50}>50 / หน้า</option>
          </select>

          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void loadUsers({ silent: true })}
            className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
            title="รีเฟรช"
            aria-label="รีเฟรชรายชื่อผู้ใช้"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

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
                <strong className="font-bold">{assignCouponUser.accountName}</strong>:
              </span>
              <input
                type="text"
                value={couponCodeInput}
                onChange={(e) =>
                  setCouponCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                }
                placeholder="กรอกรหัสคูปอง เช่น ULTRA-10"
                className="w-48 px-2.5 py-1.5 rounded-md bg-white border border-sky-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-sky-600"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyUid === assignCouponUser.uid}
                onClick={() => {
                  setAssignCouponUser(null);
                  setCouponCodeInput('');
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={busyUid === assignCouponUser.uid || !couponCodeInput.trim()}
                onClick={() =>
                  void runUserAction(
                    assignCouponUser,
                    { licenseKey: couponCodeInput.trim() },
                    `ผูกคูปอง ${couponCodeInput.trim()} ให้ ${assignCouponUser.accountName} เรียบร้อยแล้ว`
                  )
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
                  <strong className="font-bold">{confirmBanUser.accountName}</strong>{' '}
                  <span className="font-mono text-rose-700">({confirmBanUser.uid})</span>?
                </div>
                <input
                  type="text"
                  value={banReasonInput}
                  onChange={(e) => setBanReasonInput(e.target.value.slice(0, 120))}
                  placeholder="เหตุผลเพิ่มเติม (ไม่บังคับ)"
                  className="w-full sm:w-80 px-2.5 py-1.5 rounded-md bg-white border border-rose-200 text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyUid === confirmBanUser.uid}
                onClick={() => {
                  setConfirmBanUser(null);
                  setBanReasonInput('');
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={busyUid === confirmBanUser.uid}
                onClick={() =>
                  void runUserAction(
                    confirmBanUser,
                    {
                      isBanned: true,
                      banReason: banReasonInput.trim() || undefined,
                    },
                    `แบนบัญชี ${confirmBanUser.accountName} เรียบร้อยแล้ว`
                  )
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

      {/* Error State */}
      {errorMsg && (
        <div className="m-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="underline font-semibold whitespace-nowrap cursor-pointer"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* High-Density Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
              <th className="py-2.5 px-4">ผู้ใช้งาน</th>
              <th className="py-2.5 px-4 whitespace-nowrap">ระดับแพ็กเกจ (สิทธิ์เปิดห้อง)</th>
              <th className="py-2.5 px-4 whitespace-nowrap">รหัสคูปองที่ผูกอยู่</th>
              <th className="py-2.5 px-4 text-right whitespace-nowrap">เปลี่ยนแพ็กเกจ & จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {isInitialLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx} className="h-12">
                  <td className="px-4 py-2.5">
                    <div className="h-3.5 w-44 bg-slate-200 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="h-3.5 w-28 bg-slate-200 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="h-3.5 w-24 bg-slate-200 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="h-6 w-48 bg-slate-200 rounded animate-pulse ml-auto" />
                  </td>
                </tr>
              ))
            ) : paged.items.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-12 px-4 text-center space-y-2">
                  <div className="text-sm font-semibold text-slate-700">
                    ไม่พบบัญชีผู้ใช้ที่ตรงกับเงื่อนไข
                  </div>
                  {(debouncedSearch || filter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setFilter('all');
                        setPage(1);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      ล้างตัวกรอง
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              paged.items.map((u) => {
                const coreTier = normalizeCoreTierId(u.packageTier);
                const tierLabel = getTierDisplayLabel(u.packageTier);
                const tierObj =
                  effectiveTiers.find((t) => t.id === coreTier) || effectiveTiers[0];
                const isAdmin =
                  u.isSuperAdmin ||
                  u.packageTier === 'super_admin' ||
                  (u.email || '').toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL;
                const isRowBusy = busyUid === u.uid;

                const tierToneClass =
                  coreTier === 'enterprise'
                    ? 'text-emerald-700 font-semibold'
                    : coreTier === 'ultra'
                    ? 'text-violet-700 font-semibold'
                    : coreTier === 'pro'
                    ? 'text-sky-700 font-semibold'
                    : 'text-slate-700 font-semibold';

                return (
                  <tr
                    key={u.uid}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {u.accountName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {u.email ? `${u.email} · ` : ''}
                        {u.uid}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-slate-700">
                        {isAdmin ? (
                          <span className="text-indigo-700 font-semibold">
                            Super Admin · ปลดล็อกทุกเกม
                          </span>
                        ) : u.isBanned ? (
                          <span className="text-rose-700 font-semibold">
                            ถูกแบน
                          </span>
                        ) : (
                          <>
                            <span className={tierToneClass}>{tierLabel}</span>
                            <span className="text-slate-500 font-mono tabular-nums">
                              {' '}
                              · โฮสต์รับได้ {tierObj.maxSeats} คน/ห้อง
                            </span>
                          </>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      {u.licenseKey ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-800">
                            {u.licenseKey}
                          </span>
                          {!isAdmin && (
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() =>
                                void runUserAction(
                                  u,
                                  { licenseKey: null },
                                  `ล้างรหัสคูปองของ ${u.accountName} แล้ว`
                                )
                              }
                              title="ถอดรหัสคูปองออกจากผู้ใช้นี้"
                              className="px-1.5 py-0.5 rounded border border-slate-300 hover:border-rose-300 text-[10px] text-slate-500 hover:text-rose-700 cursor-pointer"
                            >
                              ล้างคูปอง
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2 text-slate-400">
                          <span>—</span>
                          {!isAdmin && (
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => {
                                setAssignCouponUser(u);
                                setCouponCodeInput('');
                              }}
                              className="text-[11px] text-sky-700 hover:underline font-medium cursor-pointer"
                            >
                              + ผูกคูปอง
                            </button>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {!isAdmin && (
                          <select
                            aria-label={`เปลี่ยนแพ็กเกจของ ${u.accountName}`}
                            disabled={isRowBusy}
                            value={coreTier}
                            onChange={(e) => {
                              const nextTier = e.target
                                .value as CommercialPackageTier;
                              const nextLabel = getTierDisplayLabel(nextTier);
                              void runUserAction(
                                u,
                                { packageTier: nextTier, licenseKey: null },
                                `ปรับแพ็กเกจของ ${u.accountName} เป็น ${nextLabel} แล้ว`
                              );
                            }}
                            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 focus:outline-none focus:border-slate-900"
                          >
                            {effectiveTiers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.maxSeats} คน/ห้อง)
                              </option>
                            ))}
                          </select>
                        )}

                        {!isAdmin && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => {
                              if (u.isBanned) {
                                void runUserAction(
                                  u,
                                  { isBanned: false },
                                  `ปลดแบน ${u.accountName} แล้ว`
                                );
                              } else {
                                setConfirmBanUser(u);
                                setBanReasonInput('');
                              }
                            }}
                            className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 transition-colors ${
                              u.isBanned
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                                : 'bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-800'
                            }`}
                          >
                            {isRowBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Ban className="w-3 h-3" />
                            )}
                            <span>{u.isBanned ? 'ปลดแบน' : 'แบน'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer with Page Jump */}
      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <span className="font-mono tabular-nums">
          แสดง {startIdx.toLocaleString()}–{endIdx.toLocaleString()} จาก{' '}
          {paged.totalCount.toLocaleString()} บัญชี
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {paged.totalPages > 5 && (
            <form onSubmit={handlePageJump} className="inline-flex items-center">
              <input
                type="number"
                min={1}
                max={paged.totalPages}
                value={pageJumpInput}
                onChange={(e) => setPageJumpInput(e.target.value)}
                placeholder="ไปหน้า"
                aria-label="ข้ามไปยังหน้าที่"
                className="w-16 px-2 py-1 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-800 focus:outline-none focus:border-slate-900"
              />
            </form>
          )}

          <button
            type="button"
            disabled={paged.page <= 1 || isRefreshing}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>ก่อนหน้า</span>
          </button>

          <span className="font-mono tabular-nums px-1.5">
            หน้า {paged.page.toLocaleString()} / {paged.totalPages.toLocaleString()}
          </span>

          <button
            type="button"
            disabled={paged.page >= paged.totalPages || isRefreshing}
            onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span>ถัดไป</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
