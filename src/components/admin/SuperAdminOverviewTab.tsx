import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Clock,
  Gamepad2,
  KeyRound,
  Layers,
  Receipt,
  ShieldAlert,
  Users,
  Wrench,
} from 'lucide-react';
import {
  AdminOverviewSnapshot,
  CommercialConfigDoc,
} from '../../firebase/commercialService';
import { FirestoreRoom } from '../../firebase/tableService';
import { AnimatedCounter } from './AnimatedCounter';
import type { StorefrontSubTabId } from './SuperAdminStorefrontTab';

export type AdminSectionId =
  | 'overview'
  | 'rooms'
  | 'users'
  | 'licenses'
  | 'quota'
  | 'storefront'
  | 'system';

interface SuperAdminOverviewTabProps {
  config: CommercialConfigDoc;
  overview: AdminOverviewSnapshot | null;
  isLoadingOverview: boolean;
  overviewError: string | null;
  activeRooms: FirestoreRoom[];
  onRetryOverview: () => void;
  onNavigate: (
    section: AdminSectionId,
    opts?: {
      userFilter?: 'all' | 'plus' | 'pro' | 'ultra_enterprise' | 'banned';
      licenseStatus?: 'all' | 'active' | 'expiring_soon' | 'inactive' | 'expired';
      openBatchLicenseModal?: boolean;
      roomFilter?: 'all' | 'lobby' | 'playing' | 'stale';
      storefrontSubTab?: StorefrontSubTabId;
    }
  ) => void;
}

const STALE_ROOM_MS = 60 * 60 * 1000;

function formatThaiCurrency(amount: number): string {
  return `${Math.round(amount).toLocaleString('th-TH')} ฿`;
}

function formatDaysUntilExpiry(iso: string): { label: string; urgent: boolean } {
  const diffMs = new Date(iso).getTime() - Date.now();
  const hours = Math.max(0, Math.floor(diffMs / 3_600_000));
  if (hours < 24) {
    return { label: `เหลือ ${Math.max(1, hours)} ชม.`, urgent: true };
  }
  const days = Math.ceil(diffMs / 86_400_000);
  return { label: `เหลือ ${days} วัน`, urgent: days <= 2 };
}

function formatShortDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const SuperAdminOverviewTab: React.FC<SuperAdminOverviewTabProps> = ({
  config,
  overview,
  isLoadingOverview,
  overviewError,
  activeRooms,
  onRetryOverview,
  onNavigate,
}) => {
  const roomTelemetry = useMemo(() => {
    const now = Date.now();
    let totalPlayers = 0;
    let playingRooms = 0;
    let staleRooms = 0;
    for (const r of activeRooms) {
      const players = Number(r.playerCount) || 0;
      totalPlayers += players;
      if (r.status !== 'lobby') playingRooms += 1;
      const lastRef = r.updatedAt || r.createdAt;
      const ageMs = lastRef ? now - new Date(lastRef).getTime() : 0;
      if (players <= 0 || ageMs >= STALE_ROOM_MS) {
        staleRooms += 1;
      }
    }
    return {
      totalRooms: activeRooms.length,
      totalPlayers,
      playingRooms,
      lobbyRooms: Math.max(0, activeRooms.length - playingRooms),
      staleRooms,
    };
  }, [activeRooms]);

  const users = overview?.users;
  const revenue = overview?.revenue;
  const licenses = overview?.licenses;

  const tierDistribution = useMemo(() => {
    const total = Math.max(1, (users?.total || 0) - (users?.admins || 0));
    const segments = [
      {
        id: 'plus' as const,
        label: 'Plus (ฟรี)',
        count: users?.plus || 0,
        barClass: 'bg-slate-400',
        dotClass: 'bg-slate-400',
        filter: 'plus' as const,
      },
      {
        id: 'pro' as const,
        label: 'Pro',
        count: users?.pro || 0,
        barClass: 'bg-sky-600',
        dotClass: 'bg-sky-600',
        filter: 'pro' as const,
      },
      {
        id: 'ultra' as const,
        label: 'Ultra',
        count: users?.ultra || 0,
        barClass: 'bg-violet-600',
        dotClass: 'bg-violet-600',
        filter: 'ultra_enterprise' as const,
      },
      {
        id: 'enterprise' as const,
        label: 'Enterprise',
        count: users?.enterprise || 0,
        barClass: 'bg-emerald-600',
        dotClass: 'bg-emerald-600',
        filter: 'ultra_enterprise' as const,
      },
    ];
    return segments.map((s) => ({
      ...s,
      pct: Math.round((s.count / total) * 100),
    }));
  }, [users]);

  return (
    <div className="space-y-6">
      {overviewError && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
          <span>ไม่สามารถโหลดข้อมูลภาพรวมล่าสุดได้: {overviewError}</span>
          <button
            type="button"
            onClick={onRetryOverview}
            className="font-semibold underline whitespace-nowrap cursor-pointer"
          >
            ลองโหลดใหม่
          </button>
        </div>
      )}

      {/* 4-Column Single-Elevation KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Customers */}
        <button
          type="button"
          onClick={() => onNavigate('users', { userFilter: 'all' })}
          className="text-left bg-white rounded-xl border border-slate-200 hover:border-slate-300 p-4 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ลูกค้าทั้งหมด</span>
            <Users className="w-4 h-4 text-slate-400 group-hover:text-slate-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            {isLoadingOverview && !overview ? (
              <div className="h-7 w-20 bg-slate-100 rounded animate-pulse" />
            ) : (
              <AnimatedCounter
                value={users?.total || 0}
                className="text-2xl font-bold text-slate-900 font-mono tabular-nums"
              />
            )}
            <span className="text-xs text-slate-500">บัญชี</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="text-emerald-700 font-semibold">
              จ่ายเงิน {(users?.paidCount || 0).toLocaleString()} คน
            </span>
            <span className="text-slate-500">
              +{users?.newLast7Days || 0} ใน 7 วัน
            </span>
          </div>
        </button>

        {/* KPI 2: Verified Slip Revenue */}
        <button
          type="button"
          onClick={() =>
            onNavigate('storefront', { storefrontSubTab: 'slips' })
          }
          className="text-left bg-white rounded-xl border border-slate-200 hover:border-slate-300 p-4 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>รายได้สลิป (30 วัน)</span>
            <Banknote className="w-4 h-4 text-slate-400 group-hover:text-slate-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            {isLoadingOverview && !overview ? (
              <div className="h-7 w-28 bg-slate-100 rounded animate-pulse" />
            ) : (
              <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {formatThaiCurrency(revenue?.last30DaysAmount || 0)}
              </span>
            )}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="text-slate-700 font-medium">
              วันนี้ {formatThaiCurrency(revenue?.todayAmount || 0)}
            </span>
            <span className="text-slate-500">
              สะสม {formatThaiCurrency(revenue?.allTimeAmount || 0)}
            </span>
          </div>
        </button>

        {/* KPI 3: Online Players & Live Rooms */}
        <button
          type="button"
          onClick={() => onNavigate('rooms', { roomFilter: 'all' })}
          className="text-left bg-white rounded-xl border border-slate-200 hover:border-slate-300 p-4 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ผู้เล่นออนไลน์สด</span>
            <Gamepad2 className="w-4 h-4 text-slate-400 group-hover:text-slate-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <AnimatedCounter
              value={roomTelemetry.totalPlayers}
              className="text-2xl font-bold text-slate-900 font-mono tabular-nums"
            />
            <span className="text-xs text-slate-500">
              คน · {roomTelemetry.totalRooms} ห้อง
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="text-emerald-700 font-semibold">
              กำลังเล่น {roomTelemetry.playingRooms} · ล็อบบี้{' '}
              {roomTelemetry.lobbyRooms}
            </span>
            {roomTelemetry.staleRooms > 0 ? (
              <span className="text-amber-700 font-semibold">
                ค้าง {roomTelemetry.staleRooms}
              </span>
            ) : (
              <span className="text-slate-500">ปกติ</span>
            )}
          </div>
        </button>

        {/* KPI 4: Coupons & Expiring Soon */}
        <button
          type="button"
          onClick={() =>
            onNavigate('licenses', {
              licenseStatus:
                (licenses?.expiringSoon || 0) > 0 ? 'expiring_soon' : 'active',
            })
          }
          className="text-left bg-white rounded-xl border border-slate-200 hover:border-slate-300 p-4 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>คูปองที่เปิดใช้งาน</span>
            <KeyRound className="w-4 h-4 text-slate-400 group-hover:text-slate-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            {isLoadingOverview && !overview ? (
              <div className="h-7 w-16 bg-slate-100 rounded animate-pulse" />
            ) : (
              <AnimatedCounter
                value={licenses?.active || 0}
                className="text-2xl font-bold text-slate-900 font-mono tabular-nums"
              />
            )}
            <span className="text-xs text-slate-500">
              / {(licenses?.total || 0).toLocaleString()} รหัส
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono tabular-nums">
            {(licenses?.expiringSoon || 0) > 0 ? (
              <span className="text-amber-700 font-semibold">
                ใกล้หมดอายุ 7 วัน: {licenses?.expiringSoon}
              </span>
            ) : (
              <span className="text-emerald-700 font-medium">
                ไม่มีคูปองใกล้หมดอายุ
              </span>
            )}
            <span className="text-slate-500">
              หมดอายุแล้ว {licenses?.expired || 0}
            </span>
          </div>
        </button>
      </div>

      {/* Package Tier Distribution Strip */}
      <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              สัดส่วนลูกค้าตามแพ็กเกจ
            </h2>
            <p className="text-xs text-slate-500">
              คลิกที่ระดับแพ็กเกจเพื่อเปิดดูรายชื่อลูกค้ากลุ่มนั้นทันที
            </p>
          </div>
          {(users?.banned || 0) > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('users', { userFilter: 'banned' })}
              className="text-xs font-semibold text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>บัญชีที่ถูกแบน {users?.banned} บัญชี</span>
            </button>
          )}
        </div>

        {/* Stacked proportional bar */}
        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
          {tierDistribution.map((seg) =>
            seg.count > 0 ? (
              <div
                key={seg.id}
                style={{ width: `${Math.max(2, seg.pct)}%` }}
                className={`${seg.barClass} h-full transition-all`}
                title={`${seg.label}: ${seg.count} คน (${seg.pct}%)`}
              />
            ) : null
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {tierDistribution.map((seg) => (
            <button
              key={seg.id}
              type="button"
              onClick={() => onNavigate('users', { userFilter: seg.filter })}
              className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className={`w-2 h-2 rounded-full ${seg.dotClass}`} />
                <span className="font-medium truncate">{seg.label}</span>
              </div>
              <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-base font-bold text-slate-900">
                  {seg.count.toLocaleString()}
                </span>
                <span className="text-[11px] text-slate-500">({seg.pct}%)</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Operations Split: Left (Action Queue & Recent Slips) / Right (Quick Shortcuts & Server Health) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT 7 COLS: Expiring Coupons + Recent Verified Slips */}
        <div className="lg:col-span-7 space-y-5">
          {/* Expiring Soon Queue */}
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  คูปองที่กำลังจะหมดอายุ (ภายใน 7 วัน)
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigate('licenses', { licenseStatus: 'expiring_soon' })
                }
                className="text-xs font-semibold text-slate-700 hover:text-slate-950 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>ดูทั้งหมด</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {isLoadingOverview && !overview ? (
              <div className="p-4 space-y-2.5">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-10 bg-slate-100 rounded-lg animate-pulse"
                  />
                ))}
              </div>
            ) : !overview || overview.expiringSoonLicenses.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                ไม่มีคูปองที่ใกล้หมดอายุภายใน 7 วันข้างหน้า
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {overview.expiringSoonLicenses.map((lic) => {
                  const exp = formatDaysUntilExpiry(lic.expiresAt);
                  return (
                    <div
                      key={lic.code}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">
                            {lic.code}
                          </span>
                          <span className="text-slate-500 truncate">
                            {lic.label}
                          </span>
                        </div>
                        {lic.notes && (
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {lic.notes}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div
                          className={`font-semibold ${
                            exp.urgent ? 'text-rose-700' : 'text-amber-700'
                          }`}
                        >
                          {exp.label}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ใช้ไป {lic.usedSeats}/{lic.maxSeats} ที่นั่ง
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Verified Slips */}
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Receipt className="w-4 h-4 text-emerald-600 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  สลิปชำระเงินที่ตรวจผ่านล่าสุด
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigate('storefront', { storefrontSubTab: 'slips' })
                }
                className="text-xs font-semibold text-slate-700 hover:text-slate-950 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>ประวัติสลิปทั้งหมด</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {isLoadingOverview && !overview ? (
              <div className="p-4 space-y-2.5">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-10 bg-slate-100 rounded-lg animate-pulse"
                  />
                ))}
              </div>
            ) : !overview || overview.recentSlips.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                ยังไม่มีประวัติการตรวจสลิปอัตโนมัติในระบบ
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {overview.recentSlips.map((slip) => (
                  <div
                    key={slip.id}
                    className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {slip.senderName || 'ผู้โอน'} · {slip.tierName || slip.tierId}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                        โค้ด: {slip.issuedLicenseCode || '-'} ·{' '}
                        {formatShortDateTime(slip.createdAt)}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums font-bold text-emerald-700">
                      +{formatThaiCurrency(slip.verifiedAmount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT 5 COLS: Operational Alerts + Quick Actions */}
        <div className="lg:col-span-5 space-y-5">
          {/* Operational Status & Alerts */}
          <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              สถานะปฏิบัติการตอนนี้
            </h2>

            <div className="space-y-2.5 text-xs">
              <div
                className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                  config.maintenanceMode
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Wrench className="w-4 h-4 shrink-0" />
                  <span className="font-semibold truncate">
                    {config.maintenanceMode
                      ? 'เซิร์ฟเวอร์กำลังปิดปรับปรุง'
                      : 'เซิร์ฟเวอร์เปิดให้บริการปกติ'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('system')}
                  className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 font-semibold whitespace-nowrap cursor-pointer"
                >
                  {config.maintenanceMode ? 'เปิดกลับปกติ' : 'ตั้งค่า'}
                </button>
              </div>

              {roomTelemetry.staleRooms > 0 && (
                <div className="p-3 rounded-lg border bg-amber-50 border-amber-200 text-amber-950 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="font-semibold truncate">
                      พบห้องเกมค้าง/ว่าง {roomTelemetry.staleRooms} ห้อง
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('rooms', { roomFilter: 'stale' })}
                    className="px-2.5 py-1 rounded-md bg-white border border-amber-300 text-amber-900 hover:bg-amber-50 font-semibold whitespace-nowrap cursor-pointer"
                  >
                    ตรวจสอบ
                  </button>
                </div>
              )}

              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-slate-700">
                <span className="font-medium">ระบบตรวจสลิปอัตโนมัติ (SlipOK)</span>
                <span
                  className={`font-semibold ${
                    config.slipOkEnabled ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {config.slipOkEnabled ? 'เปิดใช้งาน' : 'ปิดอยู่'}
                </span>
              </div>
            </div>
          </section>

          {/* Quick Actions */}
          <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              คำสั่งลัดสำหรับแอดมิน
            </h2>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  onNavigate('licenses', { openBatchLicenseModal: true })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Layers className="w-4 h-4 text-slate-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      สร้างคูปองเป็นชุด (Batch 2–50 โค้ด)
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      เหมาะสำหรับขายให้ร้านบอร์ดเกม ออฟฟิศ หรือลูกค้ากลุ่มใหญ่
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('users', { userFilter: 'all' })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 text-slate-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      จัดการบัญชีผู้ใช้ & ส่งออก CSV
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      ค้นหา เรียงลำดับ ปรับแพ็กเกจทีละหลายคน และดูประวัติรายคน
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('rooms', { roomFilter: 'all' })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Gamepad2 className="w-4 h-4 text-slate-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      มอนิเตอร์ห้องเกมสด ({roomTelemetry.totalRooms} ห้อง)
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      ดูเกมยอดนิยม รีเซ็ตห้องค้าง และกวาดล้างห้องหมดอายุ
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
