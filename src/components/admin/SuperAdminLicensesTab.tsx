import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CommercialConfigDoc,
  LicensePackageDoc,
  PaginatedResponse,
  deleteLicensePackageByAdmin,
  fetchAdminLicensesPaginated,
  releaseSeatFromQuota,
  upsertLicensePackageByAdmin,
} from '../../firebase/commercialService';
import { getEffectivePackageTiers } from '../../utils/packageEntitlement';
import { downloadAdminCsvFile } from '../../utils/adminCsvExport';
import { AnimatedCounter } from './AnimatedCounter';
import { SuperAdminBatchLicenseModal } from './SuperAdminBatchLicenseModal';
import { SuperAdminLicenseModal } from './SuperAdminLicenseModal';
import { SuperAdminLicenseRow } from './SuperAdminLicenseRow';

type LicenseStatusFilterId =
  | 'all'
  | 'active'
  | 'expiring_soon'
  | 'inactive'
  | 'expired';

interface SuperAdminLicensesTabProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  onTotalCountChange?: (total: number) => void;
  onLicensesMutated?: () => void;
  initialStatusFilter?: LicenseStatusFilterId;
  openBatchModalTrigger?: number;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const MAX_LICENSE_SEATS = 100000;

export const SuperAdminLicensesTab: React.FC<SuperAdminLicensesTabProps> = ({
  config,
  notify,
  onTotalCountChange,
  onLicensesMutated,
  initialStatusFilter = 'all',
  openBatchModalTrigger = 0,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] =
    useState<LicenseStatusFilterId>(initialStatusFilter);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [pageJumpInput, setPageJumpInput] = useState<string>('');

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [listError, setListError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [batchModalOpen, setBatchModalOpen] = useState<boolean>(false);
  const [editingLicense, setEditingLicense] = useState<LicensePackageDoc | null>(
    null
  );
  const lastBatchTriggerRef = useRef<number>(openBatchModalTrigger);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
    setPage(1);
  }, [initialStatusFilter]);

  useEffect(() => {
    if (
      openBatchModalTrigger > 0 &&
      openBatchModalTrigger !== lastBatchTriggerRef.current
    ) {
      lastBatchTriggerRef.current = openBatchModalTrigger;
      setBatchModalOpen(true);
    }
  }, [openBatchModalTrigger]);

  const [paged, setPaged] = useState<PaginatedResponse<LicensePackageDoc>>({
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 20,
    totalPages: 1,
  });

  const hasLoadedRef = useRef<boolean>(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadLicenses = useCallback(
    async (opts?: { silent?: boolean }) => {
      const showSkeleton = !opts?.silent && !hasLoadedRef.current;
      if (showSkeleton) {
        setIsInitialLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setListError(null);

      try {
        const res = await fetchAdminLicensesPaginated({
          search: debouncedSearch,
          status: statusFilter,
          page,
          pageSize,
        });
        setPaged(res);
        hasLoadedRef.current = true;
        if (!debouncedSearch && statusFilter === 'all') {
          onTotalCountChange?.(res.totalCount);
        }
      } catch (err) {
        setListError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการคูปองได้'
        );
      } finally {
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [debouncedSearch, statusFilter, page, pageSize, onTotalCountChange]
  );

  useEffect(() => {
    void loadLicenses();
  }, [loadLicenses]);

  const handleCopyKey = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      notify('error', 'ไม่สามารถคัดลอกรหัสคูปองได้');
    }
  };

  const handleSeedDefaultLicenses = async () => {
    setIsSeeding(true);
    try {
      const tiers = getEffectivePackageTiers(config);
      const findTier = (id: 'plus' | 'pro' | 'ultra' | 'enterprise', fallbackSeats: number) =>
        tiers.find((t) => t.id === id) || {
          id,
          name: id.toUpperCase(),
          maxSeats: fallbackSeats,
          description: '',
        };

      const plus = findTier('plus', 4);
      const pro = findTier('pro', 6);
      const ultra = findTier('ultra', 10);
      const enterprise = findTier('enterprise', 20);

      await upsertLicensePackageByAdmin({
        licenseKey: `PLUS-${plus.maxSeats}`,
        packageName: `${plus.name} (${plus.maxSeats} ที่นั่ง)`,
        tier: 'plus',
        maxSeats: plus.maxSeats,
        customerNote: plus.description || 'แพ็กเกจเพื่อนสนิทเริ่มต้น',
      });
      await upsertLicensePackageByAdmin({
        licenseKey: `PRO-${pro.maxSeats}`,
        packageName: `${pro.name} (${pro.maxSeats} ที่นั่ง)`,
        tier: 'pro',
        maxSeats: pro.maxSeats,
        customerNote: pro.description || 'แพ็กเกจปาร์ตี้ 6 คน',
      });
      await upsertLicensePackageByAdmin({
        licenseKey: `ULTRA-${ultra.maxSeats}`,
        packageName: `${ultra.name} (${ultra.maxSeats} ที่นั่ง)`,
        tier: 'ultra',
        maxSeats: ultra.maxSeats,
        customerNote: ultra.description || 'แพ็กเกจปลดล็อกทุกเกม 10 คน',
      });
      await upsertLicensePackageByAdmin({
        licenseKey: `ENT-${enterprise.maxSeats}`,
        packageName: `${enterprise.name} (${enterprise.maxSeats} ที่นั่ง)`,
        tier: 'enterprise',
        maxSeats: enterprise.maxSeats,
        customerNote: enterprise.description || 'แพ็กเกจร้านบอร์ดเกม/องค์กร',
      });

      notify(
        'success',
        `สร้างชุดคูปองมาตรฐาน PLUS-${plus.maxSeats}, PRO-${pro.maxSeats}, ULTRA-${ultra.maxSeats} และ ENT-${enterprise.maxSeats} แล้ว`
      );
      await loadLicenses({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถสร้างชุดคูปองมาตรฐานได้'
      );
    } finally {
      setIsSeeding(false);
    }
  };

  const handleQuickPatchLicense = async (
    lic: LicensePackageDoc,
    patch: { maxSeats?: number; isActive?: boolean },
    successText: string
  ) => {
    setBusyKey(lic.licenseKey);
    try {
      await upsertLicensePackageByAdmin({
        licenseKey: lic.licenseKey,
        packageName: lic.packageName,
        tier: lic.tier,
        maxSeats: Math.max(
          1,
          Math.min(MAX_LICENSE_SEATS, patch.maxSeats ?? lic.maxSeats)
        ),
        customerNote: lic.customerNote,
        isActive: patch.isActive ?? lic.isActive,
        expiresAt: lic.expiresAt,
      });
      notify('success', successText);
      onLicensesMutated?.();
      await loadLicenses({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถอัปเดตคูปองได้'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmDelete = async (licenseKey: string) => {
    setBusyKey(licenseKey);
    try {
      await deleteLicensePackageByAdmin(licenseKey);
      setConfirmDeleteKey(null);
      if (expandedKey === licenseKey) setExpandedKey(null);
      notify('success', `ลบรหัสคูปอง ${licenseKey} เรียบร้อยแล้ว`);
      onLicensesMutated?.();
      await loadLicenses({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถลบรหัสคูปองได้'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportCouponsCsv = () => {
    if (paged.items.length === 0) {
      notify('error', 'ไม่มีรายการคูปองสำหรับส่งออก');
      return;
    }
    downloadAdminCsvFile(
      'tabletopnexus-coupons',
      [
        'LicenseKey',
        'PackageName',
        'Tier',
        'UsedSeats',
        'MaxSeats',
        'IsActive',
        'ExpiresAt',
        'CustomerNote',
        'CreatedAt',
      ],
      paged.items.map((lic) => [
        lic.licenseKey,
        lic.packageName,
        lic.tier,
        lic.activeMemberUids.length,
        lic.maxSeats,
        lic.isActive ? 'ACTIVE' : 'INACTIVE',
        lic.expiresAt || 'ไม่มีกำหนด',
        lic.customerNote || '',
        lic.createdAt,
      ])
    );
    notify(
      'success',
      `ส่งออกรายการคูปอง ${paged.items.length} รหัสเป็นไฟล์ CSV แล้ว`
    );
  };

  const handleRemoveMember = async (
    licenseKey: string,
    uid: string,
    memberName: string
  ) => {
    setBusyKey(`${licenseKey}:${uid}`);
    try {
      await releaseSeatFromQuota(uid, licenseKey);
      notify('success', `ถอด ${memberName} ออกจากคูปอง ${licenseKey} แล้ว`);
      await loadLicenses({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถถอดสมาชิกออกได้'
      );
    } finally {
      setBusyKey(null);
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

  return (
    <>
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
        transition={{ duration: 0.2, ease: SMOOTH_EASE }}
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
      >
        {/* Full-Width Single-Focal Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหารหัสคูปอง ชื่อแพ็กเกจ หรือหมายเหตุลูกค้า..."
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
              รหัส
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as LicenseStatusFilterId);
                setPage(1);
              }}
              aria-label="กรองตามสถานะคูปอง"
              className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-slate-50 text-slate-800 cursor-pointer"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="active">เปิดใช้งาน (ยังไม่หมดอายุ)</option>
              <option value="expiring_soon">ใกล้หมดอายุ (ใน 7 วัน)</option>
              <option value="inactive">ปิดใช้งาน</option>
              <option value="expired">หมดอายุแล้ว</option>
            </select>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="จำนวนรายการต่อหน้า"
              className="px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-slate-50 text-slate-700 cursor-pointer"
            >
              <option value={20}>20 / หน้า</option>
              <option value={50}>50 / หน้า</option>
              <option value={100}>100 / หน้า</option>
            </select>

            <button
              type="button"
              onClick={handleExportCouponsCsv}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="ส่งออกรายการคูปองเป็น CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => void loadLicenses({ silent: true })}
              className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
              title="รีเฟรช"
              aria-label="รีเฟรชรายการคูปอง"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
            </button>

            <button
              type="button"
              disabled={isSeeding}
              onClick={() => void handleSeedDefaultLicenses()}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              title="สร้างชุดคูปองมาตรฐาน 4 ระดับ (Plus, Pro, Ultra, Enterprise)"
            >
              {isSeeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              )}
              <span>ชุดมาตรฐาน</span>
            </button>

            <button
              type="button"
              onClick={() => setBatchModalOpen(true)}
              className="px-3 py-2 rounded-lg border border-slate-900 bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="สร้างคูปองทีละ 2–50 รหัสพร้อมกัน"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>สร้างเป็นชุด</span>
            </button>

            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              onClick={() => {
                setEditingLicense(null);
                setModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>สร้าง 1 โค้ด</span>
            </motion.button>
          </div>
        </div>

        {/* Error Banner */}
        {listError && (
          <div className="m-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
            <span>{listError}</span>
            <button
              type="button"
              onClick={() => void loadLicenses()}
              className="underline font-semibold whitespace-nowrap cursor-pointer"
            >
              ลองใหม่
            </button>
          </div>
        )}

        {/* Full-Width High-Density Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4 whitespace-nowrap">รหัสคูปอง</th>
                <th className="py-2.5 px-4">แพ็กเกจ / ลูกค้า</th>
                <th className="py-2.5 px-4 whitespace-nowrap">โควตาที่นั่ง</th>
                <th className="py-2.5 px-4 whitespace-nowrap">สถานะ / หมดอายุ</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">จัดการ</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-xs">
              {isInitialLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="h-14">
                    <td className="px-4 py-3">
                      <div className="h-4 w-28 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-44 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-24 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-28 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="h-6 w-28 bg-slate-200 rounded animate-pulse ml-auto" />
                    </td>
                  </tr>
                ))
              ) : paged.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-4 text-center space-y-2.5">
                    <div className="text-sm font-semibold text-slate-700">
                      {debouncedSearch || statusFilter !== 'all'
                        ? 'ไม่พบรหัสคูปองที่ตรงกับตัวกรอง'
                        : 'ยังไม่มีรหัสคูปองแพ็กเกจ'}
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      {debouncedSearch || statusFilter !== 'all' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch('');
                            setStatusFilter('all');
                            setPage(1);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          ล้างตัวกรอง
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLicense(null);
                            setModalOpen(true);
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>สร้างคูปองแรก</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paged.items.map((lic) => (
                  <SuperAdminLicenseRow
                    key={lic.licenseKey}
                    lic={lic}
                    maxLicenseSeats={MAX_LICENSE_SEATS}
                    busyKey={busyKey}
                    copiedKey={copiedKey}
                    isExpanded={expandedKey === lic.licenseKey}
                    isConfirmingDelete={confirmDeleteKey === lic.licenseKey}
                    onCopyKey={(key) => void handleCopyKey(key)}
                    onToggleExpand={(key) =>
                      setExpandedKey((prev) => (prev === key ? null : key))
                    }
                    onQuickPatch={(item, patch, text) =>
                      void handleQuickPatchLicense(item, patch, text)
                    }
                    onEdit={(item) => {
                      setEditingLicense(item);
                      setModalOpen(true);
                    }}
                    onRequestDelete={(key) => setConfirmDeleteKey(key)}
                    onCancelDelete={() => setConfirmDeleteKey(null)}
                    onConfirmDelete={(key) => void handleConfirmDelete(key)}
                    onRemoveMember={(key, uid, name) =>
                      void handleRemoveMember(key, uid, name)
                    }
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            แสดง {startIdx.toLocaleString()}–{endIdx.toLocaleString()} จาก{' '}
            {paged.totalCount.toLocaleString()} รายการ
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {paged.totalPages > 5 && (
              <form
                onSubmit={handlePageJump}
                className="inline-flex items-center"
              >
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
              หน้า {paged.page.toLocaleString()} /{' '}
              {paged.totalPages.toLocaleString()}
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

      {/* Portal Modal for Create / Edit Single License */}
      <SuperAdminLicenseModal
        isOpen={modalOpen}
        config={config}
        editingLicense={editingLicense}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          onLicensesMutated?.();
          void loadLicenses({ silent: true });
        }}
        notify={notify}
      />

      {/* Batch Coupon Generator Modal */}
      <SuperAdminBatchLicenseModal
        isOpen={batchModalOpen}
        config={config}
        onClose={() => setBatchModalOpen(false)}
        onGenerated={() => {
          onLicensesMutated?.();
          void loadLicenses({ silent: true });
        }}
        notify={notify}
      />
    </>
  );
};
