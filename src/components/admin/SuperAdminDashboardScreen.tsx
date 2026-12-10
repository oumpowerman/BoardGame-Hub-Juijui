import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Gamepad2,
  KeyRound,
  Loader2,
  Lock,
  Settings,
  ShieldCheck,
  Store,
  Users,
  X,
} from 'lucide-react';
import { UserProfile } from '../../firebase/userService';
import {
  CommercialConfigDoc,
  PRIMARY_SUPER_ADMIN_EMAIL,
  claimInitialSuperAdminPin,
  fetchAdminAuditLogsPaginated,
  fetchAdminLicensesPaginated,
  fetchAdminUsersPaginated,
  listenToLiveAuditLogs,
  verifySuperAdminEmailAndPin,
} from '../../firebase/commercialService';
import { FirestoreRoom } from '../../firebase/tableService';
import { AnimatedCounter } from './AnimatedCounter';
import { SuperAdminPackagesTab } from './SuperAdminPackagesTab';
import { SuperAdminActiveRoomsTab } from './SuperAdminActiveRoomsTab';
import { SuperAdminUsersTab } from './SuperAdminUsersTab';
import { SuperAdminLicensesTab } from './SuperAdminLicensesTab';
import { SuperAdminStorefrontTab } from './SuperAdminStorefrontTab';
import { SuperAdminSystemAndAuditTab } from './SuperAdminSystemAndAuditTab';
import { getEffectivePackageTiers } from '../../utils/packageEntitlement';

interface SuperAdminDashboardScreenProps {
  currentUser: UserProfile;
  config: CommercialConfigDoc;
  activeRooms: FirestoreRoom[];
  onBackToCatalog?: () => void;
}

type AdminTabId =
  | 'quota'
  | 'rooms'
  | 'users'
  | 'licenses'
  | 'storefront'
  | 'system';

interface PastelCardTheme {
  idleSurface: string;
  activeSurface: string;
  iconBoxIdle: string;
  iconBoxActive: string;
  titleActive: string;
  barColor: string;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const PASTEL_CARD_THEMES: Record<AdminTabId, PastelCardTheme> = {
  quota: {
    idleSurface:
      'bg-amber-50/55 border-amber-200/75 hover:bg-amber-50/90 hover:border-amber-300',
    activeSurface:
      'bg-amber-50 border-amber-400 ring-2 ring-amber-300/60 shadow-lg shadow-amber-200/50',
    iconBoxIdle: 'bg-amber-100/80 text-amber-700',
    iconBoxActive: 'bg-amber-200/90 text-amber-900',
    titleActive: 'text-amber-950',
    barColor: 'bg-amber-500',
  },
  rooms: {
    idleSurface:
      'bg-emerald-50/55 border-emerald-200/75 hover:bg-emerald-50/90 hover:border-emerald-300',
    activeSurface:
      'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-300/60 shadow-lg shadow-emerald-200/50',
    iconBoxIdle: 'bg-emerald-100/80 text-emerald-700',
    iconBoxActive: 'bg-emerald-200/90 text-emerald-900',
    titleActive: 'text-emerald-950',
    barColor: 'bg-emerald-500',
  },
  users: {
    idleSurface:
      'bg-sky-50/55 border-sky-200/75 hover:bg-sky-50/90 hover:border-sky-300',
    activeSurface:
      'bg-sky-50 border-sky-400 ring-2 ring-sky-300/60 shadow-lg shadow-sky-200/50',
    iconBoxIdle: 'bg-sky-100/80 text-sky-700',
    iconBoxActive: 'bg-sky-200/90 text-sky-900',
    titleActive: 'text-sky-950',
    barColor: 'bg-sky-500',
  },
  licenses: {
    idleSurface:
      'bg-violet-50/55 border-violet-200/75 hover:bg-violet-50/90 hover:border-violet-300',
    activeSurface:
      'bg-violet-50 border-violet-400 ring-2 ring-violet-300/60 shadow-lg shadow-violet-200/50',
    iconBoxIdle: 'bg-violet-100/80 text-violet-700',
    iconBoxActive: 'bg-violet-200/90 text-violet-900',
    titleActive: 'text-violet-950',
    barColor: 'bg-violet-500',
  },
  storefront: {
    idleSurface:
      'bg-teal-50/55 border-teal-200/75 hover:bg-teal-50/90 hover:border-teal-300',
    activeSurface:
      'bg-teal-50 border-teal-400 ring-2 ring-teal-300/60 shadow-lg shadow-teal-200/50',
    iconBoxIdle: 'bg-teal-100/80 text-teal-700',
    iconBoxActive: 'bg-teal-200/90 text-teal-900',
    titleActive: 'text-teal-950',
    barColor: 'bg-teal-500',
  },
  system: {
    idleSurface:
      'bg-rose-50/55 border-rose-200/75 hover:bg-rose-50/90 hover:border-rose-300',
    activeSurface:
      'bg-rose-50 border-rose-400 ring-2 ring-rose-300/60 shadow-lg shadow-rose-200/50',
    iconBoxIdle: 'bg-rose-100/80 text-rose-700',
    iconBoxActive: 'bg-rose-200/90 text-rose-900',
    titleActive: 'text-rose-950',
    barColor: 'bg-rose-500',
  },
};

export const SuperAdminDashboardScreen: React.FC<
  SuperAdminDashboardScreenProps
> = ({ currentUser, config, activeRooms }) => {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AdminTabId>('quota');
  const [usersRefreshTick, setUsersRefreshTick] = useState<number>(0);
  const [bannerMsg, setBannerMsg] = useState<{
    id: number;
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [liveRoomsCount, setLiveRoomsCount] = useState<number>(activeRooms.length);
  const [totalUsersCount, setTotalUsersCount] = useState<number>(0);
  const [totalLicensesCount, setTotalLicensesCount] = useState<number>(0);
  const [totalAuditCount, setTotalAuditCount] = useState<number>(0);
  const [needsAdminReauth, setNeedsAdminReauth] = useState<boolean>(false);
  const [reauthPin, setReauthPin] = useState<string>('');
  const [isReauthing, setIsReauthing] = useState<boolean>(false);
  const [reauthError, setReauthError] = useState<string | null>(null);
  const [authGeneration, setAuthGeneration] = useState<number>(0);

  useEffect(() => {
    setLiveRoomsCount(activeRooms.length);
  }, [activeRooms.length]);

  const loadAdminOverviewCounts = useCallback(() => {
    void fetchAdminUsersPaginated({ page: 1, pageSize: 5 })
      .then((res) => {
        setTotalUsersCount(res.totalCount);
        setNeedsAdminReauth(false);
      })
      .catch((err) => {
        const e = err as Error & { status?: number };
        if (
          e.status === 401 ||
          e.status === 403 ||
          String(e.message || '').includes('Super Admin')
        ) {
          setNeedsAdminReauth(true);
        }
      });
    void fetchAdminLicensesPaginated({ page: 1, pageSize: 5 })
      .then((res) => setTotalLicensesCount(res.totalCount))
      .catch(() => {});
    void fetchAdminAuditLogsPaginated({ page: 1, pageSize: 5 })
      .then((res) => setTotalAuditCount(res.totalCount))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadAdminOverviewCounts();
  }, [loadAdminOverviewCounts, authGeneration]);

  const handleInlineAdminReauth = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = (
      currentUser.email ||
      (typeof window !== 'undefined'
        ? localStorage.getItem('tabletop_admin_email')
        : null) ||
      PRIMARY_SUPER_ADMIN_EMAIL
    )
      .trim()
      .toLowerCase();
    const pin = reauthPin.trim();
    if (pin.length < 4) {
      setReauthError('กรุณากรอกรหัส PIN แอดมินอย่างน้อย 4 ตัวอักษร');
      return;
    }
    setIsReauthing(true);
    setReauthError(null);
    try {
      let res = await verifySuperAdminEmailAndPin(email, pin);
      if (!res.ok && res.requiresInitialClaim) {
        res = await claimInitialSuperAdminPin(email, pin);
      }
      if (!res.ok) {
        setReauthError(res.error || 'รหัส PIN แอดมินไม่ถูกต้อง');
        return;
      }
      setNeedsAdminReauth(false);
      setReauthPin('');
      setAuthGeneration((g) => g + 1);
      setUsersRefreshTick((t) => t + 1);
      notify('success', 'ยืนยันตัวตน Super Admin เรียบร้อยแล้ว พร้อมใช้งานทุกเมนู');
    } catch (err) {
      setReauthError(
        err instanceof Error ? err.message : 'ยืนยันตัวตนไม่สำเร็จ'
      );
    } finally {
      setIsReauthing(false);
    }
  };

  // Keep Audit Card-Tab count ticking live as WebSocket events arrive
  useEffect(() => {
    return listenToLiveAuditLogs(() => {
      setTotalAuditCount((n) => n + 1);
    });
  }, []);

  useEffect(() => {
    if (!bannerMsg || bannerMsg.type !== 'success') return;
    const t = window.setTimeout(() => {
      setBannerMsg((prev) => (prev?.id === bannerMsg.id ? null : prev));
    }, 5500);
    return () => window.clearTimeout(t);
  }, [bannerMsg]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setBannerMsg({ id: Date.now(), type, text });
  }, []);

  const effectiveTiers = getEffectivePackageTiers(config);

  const cardTabs: Array<{
    id: AdminTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    valueNode: React.ReactNode;
    meta: string;
  }> = [
    {
      id: 'quota',
      label: 'แพ็กเกจ & ล็อกเกม',
      icon: ShieldCheck,
      valueNode: (
        <>
          <AnimatedCounter value={effectiveTiers.length} durationMs={460} />
          <span className="text-sm font-sans font-medium text-slate-500 ml-1">
            ระดับ
          </span>
        </>
      ),
      meta: `${effectiveTiers.map((t) => `${t.name} ${t.maxSeats}`).join(' · ')}`,
    },
    {
      id: 'rooms',
      label: 'ห้องเกมที่เปิดสด',
      icon: Gamepad2,
      valueNode: (
        <>
          <AnimatedCounter value={liveRoomsCount} durationMs={460} />
          <span className="text-sm font-sans font-medium text-slate-500 ml-1">
            ห้อง
          </span>
        </>
      ),
      meta: 'ดูโต๊ะสด · ปิดห้องค้าง',
    },
    {
      id: 'users',
      label: 'บัญชีผู้ใช้',
      icon: Users,
      valueNode: <AnimatedCounter value={totalUsersCount} durationMs={540} />,
      meta: 'ปรับแพ็กเกจ · ผูกคูปอง',
    },
    {
      id: 'licenses',
      label: 'คูปองแพ็กเกจ',
      icon: KeyRound,
      valueNode: <AnimatedCounter value={totalLicensesCount} durationMs={540} />,
      meta: 'สร้างรหัส · วันหมดอายุ',
    },
    {
      id: 'storefront',
      label: 'หน้าร้าน & ชำระเงิน',
      icon: Store,
      valueNode: (
        <span className="text-base font-sans font-bold text-slate-800">
          {config.slipOkEnabled ? 'SlipOK เปิด' : 'พร้อมเพย์'}
        </span>
      ),
      meta: 'QR รับเงิน · ตรวจสลิป · วิธีเล่น',
    },
    {
      id: 'system',
      label: 'ตั้งค่าระบบ & ประวัติ',
      icon: Settings,
      valueNode: (
        <span className="inline-flex items-baseline gap-1">
          <AnimatedCounter value={totalAuditCount} durationMs={540} />
          <span className="text-xs font-sans font-medium text-slate-500">
            บันทึก
          </span>
        </span>
      ),
      meta: `PIN · แอดมิน (${config.adminEmails.length}) · CSV`,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Dark Command Header */}
      <motion.header
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: SMOOTH_EASE }}
        className="rounded-2xl bg-slate-900 text-white px-6 py-5 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
      >
        <div className="space-y-1 min-w-0">
          <div className="text-xs text-slate-400 font-medium truncate">
            Super Admin · {currentUser.email || PRIMARY_SUPER_ADMIN_EMAIL}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight text-balance">
            ศูนย์ควบคุมแพ็กเกจและโต๊ะเกมสด
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('rooms')}
          className="flex items-baseline sm:flex-col sm:items-end gap-2 sm:gap-0.5 shrink-0 text-left sm:text-right hover:opacity-90 cursor-pointer"
          title="คลิกเพื่อจัดการห้องเกมที่เปิดสด"
        >
          <span className="text-xs text-slate-400 font-medium">
            โต๊ะเกมที่เปิดสด (คลิกเพื่อจัดการ)
          </span>
          <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
            <AnimatedCounter
              value={liveRoomsCount}
              durationMs={480}
              className={`text-2xl font-bold ${
                liveRoomsCount > 0 ? 'text-emerald-400' : 'text-white'
              }`}
            />
            <span className="text-xs font-sans text-slate-400">ห้อง</span>
          </div>
        </button>
      </motion.header>

      {/* Unified 6 Interactive Card-Tabs */}
      <div
        role="tablist"
        aria-label="หมวดหมู่การจัดการระบบ Super Admin"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
      >
        {cardTabs.map((card, idx) => {
          const Icon = card.icon;
          const isActive = activeTab === card.id;
          const theme = PASTEL_CARD_THEMES[card.id];

          return (
            <motion.button
              key={card.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{
                opacity: 1,
                y: isActive && !prefersReducedMotion ? -3 : 0,
              }}
              whileHover={
                prefersReducedMotion
                  ? undefined
                  : { y: isActive ? -3 : -2 }
              }
              whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
              transition={{
                duration: 0.2,
                delay: prefersReducedMotion ? 0 : 0.03 * idx,
                ease: SMOOTH_EASE,
              }}
              onClick={() => setActiveTab(card.id)}
              className={`relative text-left p-3.5 rounded-2xl border overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                isActive ? theme.activeSurface : theme.idleSurface
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold truncate ${
                    isActive ? theme.titleActive : 'text-slate-600'
                  }`}
                >
                  {card.label}
                </span>
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isActive ? theme.iconBoxActive : theme.iconBoxIdle
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
              </div>

              <div className="text-xl font-bold text-slate-900 mt-2 font-mono tabular-nums leading-tight truncate">
                {card.valueNode}
              </div>

              <div className="text-[11px] text-slate-500 mt-1 truncate">
                {card.meta}
              </div>

              {isActive && (
                <motion.span
                  layoutId="super-admin-active-card-bar"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 34 }
                  }
                  className={`absolute bottom-0 left-0 right-0 h-1 ${theme.barColor}`}
                />
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Inline Super Admin Session Re-Verification Prompt (only if token missing/expired) */}
      {needsAdminReauth && (
        <form
          onSubmit={handleInlineAdminReauth}
          className="rounded-2xl bg-amber-50 border border-amber-300 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-amber-950">
                ยืนยันรหัส PIN แอดมินเพื่อเปิดใช้งานคำสั่งหลังบ้าน
              </div>
              <p className="text-xs text-amber-900/80 mt-0.5">
                กรุณากรอกรหัส PIN แอดมินของ {currentUser.email || PRIMARY_SUPER_ADMIN_EMAIL} เพื่อยืนยันสิทธิ์ในแท็บนี้
              </p>
              {reauthError && (
                <p className="text-xs font-semibold text-rose-700 mt-1.5">
                  {reauthError}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              type="password"
              value={reauthPin}
              onChange={(e) => {
                setReauthPin(e.target.value.slice(0, 32));
                if (reauthError) setReauthError(null);
              }}
              placeholder="กรอกรหัส PIN แอดมิน"
              aria-label="รหัส PIN แอดมิน"
              className="w-44 sm:w-52 px-3 py-2 rounded-lg bg-white border border-amber-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={isReauthing}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {isReauthing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>ยืนยันตัวตน</span>
            </button>
          </div>
        </form>
      )}

      {/* Animated Status Banner */}
      <AnimatePresence mode="wait">
        {bannerMsg && (
          <motion.div
            key={bannerMsg.id}
            role="status"
            aria-live="polite"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
              bannerMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {bannerMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span className="truncate">{bannerMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              aria-label="ปิดการแจ้งเตือน"
              className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Section Viewport */}
      <AnimatePresence mode="wait">
        {activeTab === 'quota' && (
          <SuperAdminPackagesTab
            key="tab-quota"
            config={config}
            notify={notify}
            onSeatsMutated={() => setUsersRefreshTick((n) => n + 1)}
          />
        )}

        {activeTab === 'rooms' && (
          <SuperAdminActiveRoomsTab
            key="tab-rooms"
            notify={notify}
            onActiveRoomCountChange={setLiveRoomsCount}
          />
        )}

        {activeTab === 'users' && (
          <SuperAdminUsersTab
            key="tab-users"
            config={config}
            notify={notify}
            onTotalCountChange={setTotalUsersCount}
            refreshTrigger={usersRefreshTick}
          />
        )}

        {activeTab === 'licenses' && (
          <SuperAdminLicensesTab
            key="tab-licenses"
            config={config}
            notify={notify}
            onTotalCountChange={setTotalLicensesCount}
          />
        )}

        {activeTab === 'storefront' && (
          <SuperAdminStorefrontTab
            key="tab-storefront"
            config={config}
            notify={notify}
          />
        )}

        {activeTab === 'system' && (
          <SuperAdminSystemAndAuditTab
            key="tab-system"
            config={config}
            notify={notify}
            onTotalCountChange={setTotalAuditCount}
            refreshTrigger={usersRefreshTick}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
