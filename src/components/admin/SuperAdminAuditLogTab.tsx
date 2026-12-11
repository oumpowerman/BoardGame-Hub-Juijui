import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  AuditLogRecord,
  PaginatedResponse,
  fetchAdminAuditLogsPaginated,
  listenToLiveAuditLogs,
} from '../../firebase/commercialService';
import { AnimatedCounter } from './AnimatedCounter';

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const ACTION_LABELS: Record<string, { label: string; toneClass: string }> = {
  PACKAGES_UPDATED: { label: 'ปรับแพ็กเกจ/ล็อกเกม', toneClass: 'text-violet-700' },
  QUOTA_UPDATED: { label: 'ปรับโควตากลาง', toneClass: 'text-amber-700' },
  SEAT_CLAIMED: { label: 'ครองที่นั่ง', toneClass: 'text-emerald-700' },
  SEAT_RELEASED: { label: 'ปลดที่นั่ง', toneClass: 'text-orange-700' },
  LEADER_CHANGED: { label: 'เปลี่ยนหัวหน้ากลุ่ม', toneClass: 'text-indigo-700' },
  LICENSE_UPSERTED: { label: 'สร้าง/แก้คูปอง', toneClass: 'text-purple-700' },
  LICENSE_DELETED: { label: 'ลบคูปอง', toneClass: 'text-rose-700' },
  LICENSE_REDEEMED: { label: 'แลกรหัสคูปอง', toneClass: 'text-emerald-700' },
  USER_UPDATED: { label: 'อัปเดตสิทธิ์ผู้ใช้', toneClass: 'text-sky-700' },
  USER_BANNED: { label: 'แบนผู้ใช้', toneClass: 'text-rose-700' },
  USER_UNBANNED: { label: 'ปลดแบนผู้ใช้', toneClass: 'text-emerald-700' },
  STOREFRONT_UPDATED: { label: 'ตั้งค่าหน้าร้าน', toneClass: 'text-slate-700' },
  ADMIN_AUTH: { label: 'สิทธิ์แอดมิน', toneClass: 'text-indigo-700' },
  FIRESTORE_MIGRATED: { label: 'ย้ายข้อมูล Firestore', toneClass: 'text-teal-700' },
  MAINTENANCE_TOGGLED: { label: 'ปิด/เปิดปรับปรุงเซิร์ฟเวอร์', toneClass: 'text-rose-700' },
  APP_BRANDING_UPDATED: { label: 'ไอคอนแอป & PWA', toneClass: 'text-amber-700' },
};

function formatThaiTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  // Guard against CSV formula injection in spreadsheet software
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function exportAuditRowsToCsv(rows: AuditLogRecord[]) {
  const headers = [
    'Timestamp',
    'ActionType',
    'ActionLabel',
    'Summary',
    'ActorEmail',
    'ActorUid',
    'TargetType',
    'TargetId',
    'Metadata',
  ];
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.createdAt,
        r.actionType,
        ACTION_LABELS[r.actionType]?.label || r.actionType,
        r.summaryTh,
        r.actorEmail,
        r.actorUid,
        r.targetType,
        r.targetId,
        JSON.stringify(r.metadata || {}),
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  // UTF-8 BOM so Thai characters open cleanly in Microsoft Excel
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `tabletopnexus-audit-log-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface SuperAdminAuditLogTabProps {
  onTotalCountChange?: (total: number) => void;
}

export const SuperAdminAuditLogTab: React.FC<SuperAdminAuditLogTabProps> = ({
  onTotalCountChange,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [actionType, setActionType] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [pageJumpInput, setPageJumpInput] = useState<string>('');

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [freshLiveIds, setFreshLiveIds] = useState<Record<string, true>>({});

  const [data, setData] = useState<PaginatedResponse<AuditLogRecord>>({
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 25,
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

  const loadLogs = useCallback(
    async (opts?: { silent?: boolean }) => {
      const showSkeleton = !opts?.silent && !hasLoadedRef.current;
      if (showSkeleton) {
        setIsInitialLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setErrorMsg(null);

      try {
        const res = await fetchAdminAuditLogsPaginated({
          search: debouncedSearch,
          actionType,
          page,
          pageSize,
        });
        setData(res);
        hasLoadedRef.current = true;
        if (!debouncedSearch && actionType === 'all') {
          onTotalCountChange?.(res.totalCount);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดประวัติการใช้งานระบบได้'
        );
      } finally {
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [debouncedSearch, actionType, page, pageSize, onTotalCountChange]
  );

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  // Real-time WebSocket stream on page 1 without active filters
  useEffect(() => {
    if (page !== 1 || debouncedSearch || actionType !== 'all') return;
    return listenToLiveAuditLogs((entry) => {
      setData((prev) => {
        if (prev.items.some((i) => i.id === entry.id)) return prev;
        const nextTotal = prev.totalCount + 1;
        return {
          ...prev,
          items: [entry, ...prev.items].slice(0, prev.pageSize),
          totalCount: nextTotal,
          totalPages: Math.max(1, Math.ceil(nextTotal / prev.pageSize)),
        };
      });
      setFreshLiveIds((prev) => ({ ...prev, [entry.id]: true }));
      window.setTimeout(() => {
        setFreshLiveIds((prev) => {
          const next = { ...prev };
          delete next[entry.id];
          return next;
        });
      }, 2400);
    });
  }, [page, debouncedSearch, actionType]);

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number.parseInt(pageJumpInput, 10);
    if (Number.isFinite(target) && target >= 1 && target <= data.totalPages) {
      setPage(target);
      setPageJumpInput('');
    }
  };

  const startIdx =
    data.totalCount === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const endIdx = Math.min(data.totalCount, data.page * data.pageSize);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
      transition={{ duration: 0.2, ease: SMOOTH_EASE }}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
    >
      {/* Compact Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหารหัสคูปอง อีเมล หรือเหตุการณ์..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-slate-300 bg-slate-50 text-slate-900 focus:outline-none focus:border-slate-900 transition-colors"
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
              value={data.totalCount}
              durationMs={400}
              className="font-semibold text-slate-800"
            />{' '}
            รายการ
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={actionType}
            onChange={(e) => {
              setActionType(e.target.value);
              setPage(1);
            }}
            aria-label="กรองตามประเภทเหตุการณ์"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-slate-50 text-slate-800 cursor-pointer"
          >
            <option value="all">ทุกเหตุการณ์</option>
            <option value="QUOTA_UPDATED">ปรับโควตากลาง</option>
            <option value="SEAT_CLAIMED">ครองที่นั่ง</option>
            <option value="SEAT_RELEASED">ปลดที่นั่ง</option>
            <option value="LEADER_CHANGED">เปลี่ยนหัวหน้ากลุ่ม</option>
            <option value="LICENSE_REDEEMED">แลกรหัสคูปอง</option>
            <option value="LICENSE_UPSERTED">สร้าง/แก้คูปอง</option>
            <option value="LICENSE_DELETED">ลบคูปอง</option>
            <option value="USER_BANNED">แบนผู้ใช้</option>
            <option value="USER_UNBANNED">ปลดแบนผู้ใช้</option>
            <option value="STOREFRONT_UPDATED">ตั้งค่าหน้าร้าน</option>
            <option value="APP_BRANDING_UPDATED">ไอคอนแอป &amp; PWA</option>
            <option value="ADMIN_AUTH">สิทธิ์แอดมิน</option>
            <option value="FIRESTORE_MIGRATED">ย้ายข้อมูล Firestore</option>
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
            <option value={25}>25 / หน้า</option>
            <option value={50}>50 / หน้า</option>
          </select>

          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void loadLogs({ silent: true })}
            className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
            title="รีเฟรช"
            aria-label="รีเฟรชประวัติระบบ"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
          </button>

          <button
            type="button"
            disabled={data.items.length === 0}
            onClick={() => exportAuditRowsToCsv(data.items)}
            className="px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="ส่งออกรายการหน้านี้เป็นไฟล์ CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ส่งออก CSV</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="m-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="underline font-semibold whitespace-nowrap cursor-pointer"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* High-Density Expandable Audit Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
              <th className="py-2.5 pl-4 pr-2 w-7" aria-label="ขยายรายละเอียด" />
              <th className="py-2.5 px-3 whitespace-nowrap">เวลา</th>
              <th className="py-2.5 px-3 whitespace-nowrap">ประเภท</th>
              <th className="py-2.5 px-3">รายละเอียด</th>
              <th className="py-2.5 px-3 whitespace-nowrap">ผู้ดำเนินการ</th>
              <th className="py-2.5 px-4 whitespace-nowrap text-right">เป้าหมาย</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs">
            {isInitialLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx} className="h-10">
                  <td className="pl-4 pr-2 py-2.5" />
                  <td className="px-3 py-2.5">
                    <div className="h-3.5 w-28 bg-slate-200 rounded animate-pulse" />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="h-3.5 w-24 bg-slate-200 rounded animate-pulse" />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="h-3.5 w-64 bg-slate-200 rounded animate-pulse" />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="h-3.5 w-32 bg-slate-200 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="h-3.5 w-20 bg-slate-200 rounded animate-pulse ml-auto" />
                  </td>
                </tr>
              ))
            ) : data.items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 px-4 text-center space-y-2">
                  <ClipboardList className="w-6 h-6 text-slate-300 mx-auto" />
                  <div className="text-sm font-semibold text-slate-700">
                    ไม่พบประวัติเหตุการณ์ที่ตรงกับตัวกรอง
                  </div>
                  {(debouncedSearch || actionType !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setActionType('all');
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
              data.items.map((row) => {
                const meta = ACTION_LABELS[row.actionType] || {
                  label: row.actionType,
                  toneClass: 'text-slate-700',
                };
                const isExpanded = expandedId === row.id;
                const isFresh = Boolean(freshLiveIds[row.id]);
                const metadataEntries = Object.entries(row.metadata || {});

                return (
                  <React.Fragment key={row.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : row.id)}
                      className={`cursor-pointer transition-colors ${
                        isFresh
                          ? 'bg-emerald-50/70'
                          : isExpanded
                          ? 'bg-slate-50'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-2.5 pl-4 pr-2 text-slate-400">
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            isExpanded ? 'rotate-180 text-slate-700' : ''
                          }`}
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
                        {formatThaiTimestamp(row.createdAt)}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-semibold whitespace-nowrap ${meta.toneClass}`}
                      >
                        {meta.label}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-medium">
                        {row.summaryTh}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                        {row.actorEmail || row.actorUid}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-500 font-mono text-[11px] whitespace-nowrap">
                        {row.targetType} · {row.targetId || '-'}
                      </td>
                    </tr>

                    {/* Progressive Disclosure: Row Metadata Inspector */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.tr
                          initial={
                            prefersReducedMotion ? false : { opacity: 0 }
                          }
                          animate={{ opacity: 1 }}
                          exit={
                            prefersReducedMotion ? undefined : { opacity: 0 }
                          }
                          transition={{ duration: 0.14 }}
                          className="bg-slate-50/70"
                        >
                          <td colSpan={6} className="px-6 py-3">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                              <div>
                                <div className="text-slate-400 font-medium">
                                  Event ID
                                </div>
                                <div className="font-mono text-slate-800 mt-0.5 break-all">
                                  {row.id}
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-400 font-medium">
                                  Actor UID
                                </div>
                                <div className="font-mono text-slate-800 mt-0.5 break-all">
                                  {row.actorUid || '-'}
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-400 font-medium">
                                  ISO Timestamp
                                </div>
                                <div className="font-mono tabular-nums text-slate-800 mt-0.5">
                                  {row.createdAt}
                                </div>
                              </div>
                            </div>

                            {metadataEntries.length > 0 && (
                              <div className="mt-3 pt-2.5 border-t border-slate-200/80">
                                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                                  Metadata
                                </div>
                                <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto leading-relaxed">
                                  {JSON.stringify(row.metadata, null, 2)}
                                </pre>
                              </div>
                            )}
                          </td>
                        </motion.tr>
                      )}
                    </AnimatePresence>
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer with Page Jump */}
      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="font-mono tabular-nums">
          แสดง {startIdx.toLocaleString()}–{endIdx.toLocaleString()} จาก{' '}
          {data.totalCount.toLocaleString()} รายการ
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.totalPages > 5 && (
            <form onSubmit={handlePageJump} className="inline-flex items-center">
              <input
                type="number"
                min={1}
                max={data.totalPages}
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
            disabled={data.page <= 1 || isRefreshing}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>ก่อนหน้า</span>
          </button>

          <span className="font-mono tabular-nums px-1.5">
            หน้า {data.page.toLocaleString()} / {data.totalPages.toLocaleString()}
          </span>

          <button
            type="button"
            disabled={data.page >= data.totalPages || isRefreshing}
            onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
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
