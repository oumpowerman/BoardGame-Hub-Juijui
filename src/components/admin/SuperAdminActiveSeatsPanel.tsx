import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Crown,
  Loader2,
  RefreshCw,
  Search,
  UserMinus,
  X,
} from 'lucide-react';
import {
  ActiveSeatHolderItem,
  CommercialConfigDoc,
  PaginatedResponse,
  fetchAdminActiveSeatsPaginated,
  releaseSeatFromQuota,
  setQuotaGroupLeader,
  updateCommercialConfig,
} from '../../firebase/commercialService';
import { AnimatedCounter } from './AnimatedCounter';

interface SuperAdminActiveSeatsPanelProps {
  config: CommercialConfigDoc;
  activeSeatCount: number;
  maxSeats: number;
  isParentSaving: boolean;
  notify: (type: 'success' | 'error', text: string) => void;
  onSeatsMutated: () => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SuperAdminActiveSeatsPanel: React.FC<
  SuperAdminActiveSeatsPanelProps
> = ({
  config,
  activeSeatCount,
  maxSeats,
  isParentSaving,
  notify,
  onSeatsMutated,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [seatSearch, setSeatSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [seatPage, setSeatPage] = useState<number>(1);
  const [seatPageSize, setSeatPageSize] = useState<number>(10);
  const [pageJumpInput, setPageJumpInput] = useState<string>('');
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshingSeats, setIsRefreshingSeats] = useState<boolean>(false);
  const [seatsError, setSeatsError] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [isResettingAll, setIsResettingAll] = useState<boolean>(false);

  const [pagedSeats, setPagedSeats] = useState<
    PaginatedResponse<ActiveSeatHolderItem>
  >({
    items: [],
    totalCount: activeSeatCount,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });

  const hasLoadedOnceRef = useRef<boolean>(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(seatSearch.trim());
      setSeatPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [seatSearch]);

  const loadActiveSeats = useCallback(
    async (opts?: { silent?: boolean }) => {
      const showSkeleton = !opts?.silent && !hasLoadedOnceRef.current;
      if (showSkeleton) {
        setIsInitialLoading(true);
      } else {
        setIsRefreshingSeats(true);
      }
      setSeatsError(null);

      try {
        const res = await fetchAdminActiveSeatsPaginated({
          search: debouncedSearch,
          page: seatPage,
          pageSize: seatPageSize,
        });
        setPagedSeats(res);
        hasLoadedOnceRef.current = true;
      } catch (err) {
        setSeatsError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดรายชื่อผู้ครองที่นั่งได้'
        );
      } finally {
        setIsInitialLoading(false);
        setIsRefreshingSeats(false);
      }
    },
    [debouncedSearch, seatPage, seatPageSize]
  );

  useEffect(() => {
    void loadActiveSeats();
  }, [loadActiveSeats]);

  useEffect(() => {
    if (!hasLoadedOnceRef.current) return;
    void loadActiveSeats({ silent: true });
  }, [activeSeatCount, config.leaderUid, config.updatedAt, loadActiveSeats]);

  const handleConfirmResetAllSeats = async () => {
    setIsResettingAll(true);
    try {
      await updateCommercialConfig({ resetAllSeats: true });
      setConfirmResetOpen(false);
      setSeatPage(1);
      notify(
        'success',
        'รีเซ็ตที่นั่ง Active Accounts กลางทั้งหมดเป็น 0 ที่นั่งเรียบร้อยแล้ว'
      );
      onSeatsMutated();
      void loadActiveSeats({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถรีเซ็ตที่นั่งทั้งหมดได้'
      );
    } finally {
      setIsResettingAll(false);
    }
  };

  const handlePromoteLeader = async (seat: ActiveSeatHolderItem) => {
    setBusyUid(seat.uid);
    try {
      await setQuotaGroupLeader(seat.uid);
      notify('success', `ตั้ง ${seat.accountName} เป็นหัวหน้ากลุ่มเรียบร้อยแล้ว`);
      void loadActiveSeats({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถตั้งหัวหน้ากลุ่มได้'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleKickSeat = async (seat: ActiveSeatHolderItem) => {
    setBusyUid(seat.uid);
    try {
      await releaseSeatFromQuota(seat.uid);
      notify('success', `ปลดที่นั่งของ ${seat.accountName} เรียบร้อยแล้ว`);
      onSeatsMutated();
      void loadActiveSeats({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถปลดที่นั่งผู้เล่นได้'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number.parseInt(pageJumpInput, 10);
    if (Number.isFinite(target) && target >= 1 && target <= pagedSeats.totalPages) {
      setSeatPage(target);
      setPageJumpInput('');
    }
  };

  const startRow =
    pagedSeats.totalCount === 0
      ? 0
      : (pagedSeats.page - 1) * pagedSeats.pageSize + 1;
  const endRow = Math.min(
    pagedSeats.totalCount,
    pagedSeats.page * pagedSeats.pageSize
  );
  const isBusy = isParentSaving || isResettingAll;

  return (
    <motion.section
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay: 0.11, ease: SMOOTH_EASE }}
      className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden"
    >
      {/* Header + Safe Reset Controls */}
      <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            ผู้ครองที่นั่งปัจจุบัน (
            <AnimatedCounter value={activeSeatCount} durationMs={400} /> /{' '}
            <AnimatedCounter value={maxSeats} durationMs={400} />)
          </h2>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isRefreshingSeats}
              onClick={() => void loadActiveSeats({ silent: true })}
              className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
              title="รีเฟรชรายชื่อที่นั่ง"
              aria-label="รีเฟรชรายชื่อที่นั่ง"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshingSeats ? 'animate-spin' : ''}`}
              />
            </button>

            {activeSeatCount > 0 && !confirmResetOpen && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmResetOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>รีเซ็ตที่นั่งทั้งหมด</span>
              </button>
            )}
          </div>
        </div>

        {/* 2-Step Inline Reset Confirmation */}
        <AnimatePresence>
          {confirmResetOpen && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: SMOOTH_EASE }}
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-xs text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  ยืนยันปลดที่นั่งผู้ใช้งานทั้งหมด{' '}
                  <strong className="font-mono tabular-nums">
                    {activeSeatCount.toLocaleString()}
                  </strong>{' '}
                  แอคเคาท์ใช่หรือไม่? ผู้เล่นจะต้องรับสิทธิ์ที่นั่งใหม่อีกครั้ง
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleConfirmResetAllSeats()}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isResettingAll && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>ยืนยันล้างทั้งหมด</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search & Page Size Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={seatSearch}
              onChange={(e) => setSeatSearch(e.target.value)}
              placeholder="ค้นหาชื่อผู้ครองที่นั่ง หรือ UID..."
              className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900 transition-colors"
            />
            {seatSearch && (
              <button
                type="button"
                onClick={() => setSeatSearch('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={seatPageSize}
            onChange={(e) => {
              setSeatPageSize(Number(e.target.value));
              setSeatPage(1);
            }}
            aria-label="จำนวนรายการต่อหน้า"
            className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-mono tabular-nums text-slate-700 cursor-pointer"
          >
            <option value={10}>10 / หน้า</option>
            <option value={20}>20 / หน้า</option>
            <option value={50}>50 / หน้า</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {seatsError && (
        <div className="m-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
          <span>{seatsError}</span>
          <button
            type="button"
            onClick={() => void loadActiveSeats()}
            className="underline font-semibold cursor-pointer whitespace-nowrap"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Body: Loading / Empty / Animated Rows */}
      {isInitialLoading ? (
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="px-5 py-3.5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-4 w-8 bg-slate-200 rounded animate-pulse" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-36 bg-slate-200 rounded animate-pulse" />
                  <div className="h-3 w-48 bg-slate-100 rounded animate-pulse" />
                </div>
              </div>
              <div className="h-7 w-28 bg-slate-200 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : pagedSeats.items.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <div className="text-sm font-semibold text-slate-700">
            {debouncedSearch
              ? `ไม่พบผู้ครองที่นั่งที่ตรงกับ “${debouncedSearch}”`
              : `ยังไม่มีผู้เล่นครองที่นั่งในโควตากลาง (0/${maxSeats.toLocaleString()})`}
          </div>
          <p className="text-xs text-slate-500">
            {debouncedSearch
              ? 'ลองค้นหาด้วยชื่อบัญชีอื่น หรือรหัส UID บางส่วน'
              : `ผู้เล่นที่ล็อกอินเข้ามาจะได้รับที่นั่งอัตโนมัติสูงสุด ${maxSeats.toLocaleString()} คนแรก`}
          </p>
          {debouncedSearch && (
            <button
              type="button"
              onClick={() => setSeatSearch('')}
              className="mt-2 px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              ล้างคำค้นหา
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          <AnimatePresence initial={false} mode="popLayout">
            {pagedSeats.items.map((seat) => {
              const isRowBusy = busyUid === seat.uid;
              return (
                <motion.div
                  key={seat.uid}
                  layout={!prefersReducedMotion}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : { opacity: 0, x: -12, transition: { duration: 0.16 } }
                  }
                  transition={{ duration: 0.2, ease: SMOOTH_EASE }}
                  className="px-5 py-3 bg-white hover:bg-slate-50/70 transition-colors flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono tabular-nums text-xs font-bold text-slate-400 w-12 shrink-0">
                      #{seat.seatNumber.toLocaleString()}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {seat.accountName}
                        {seat.isLeader && (
                          <span className="text-amber-700 font-semibold">
                            {' '}
                            · หัวหน้ากลุ่ม
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {seat.uid}
                        {seat.claimedAt && (
                          <span className="text-slate-400">
                            {' '}
                            · เข้ารับสิทธิ์{' '}
                            {new Date(seat.claimedAt).toLocaleTimeString(
                              'th-TH',
                              { hour: '2-digit', minute: '2-digit' }
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!seat.isLeader && (
                      <button
                        type="button"
                        disabled={isRowBusy || isBusy}
                        onClick={() => void handlePromoteLeader(seat)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40 transition-colors"
                      >
                        {isRowBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Crown className="w-3.5 h-3.5 text-amber-600" />
                        )}
                        <span>ตั้งหัวหน้ากลุ่ม</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isRowBusy || isBusy}
                      onClick={() => void handleKickSeat(seat)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40 transition-colors"
                    >
                      {isRowBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserMinus className="w-3.5 h-3.5" />
                      )}
                      <span>เตะออก</span>
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Enterprise Pagination Footer */}
      <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <span className="font-mono tabular-nums">
          แสดง {startRow.toLocaleString()}–{endRow.toLocaleString()} จาก{' '}
          {pagedSeats.totalCount.toLocaleString()} ที่นั่ง
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {pagedSeats.totalPages > 5 && (
            <form
              onSubmit={handlePageJump}
              className="inline-flex items-center gap-1"
            >
              <input
                type="number"
                min={1}
                max={pagedSeats.totalPages}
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
            disabled={pagedSeats.page <= 1 || isRefreshingSeats}
            onClick={() => setSeatPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>ก่อนหน้า</span>
          </button>

          <span className="font-mono tabular-nums px-1.5">
            หน้า {pagedSeats.page.toLocaleString()} /{' '}
            {pagedSeats.totalPages.toLocaleString()}
          </span>

          <button
            type="button"
            disabled={
              pagedSeats.page >= pagedSeats.totalPages || isRefreshingSeats
            }
            onClick={() =>
              setSeatPage((p) => Math.min(pagedSeats.totalPages, p + 1))
            }
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>ถัดไป</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </motion.section>
  );
};
