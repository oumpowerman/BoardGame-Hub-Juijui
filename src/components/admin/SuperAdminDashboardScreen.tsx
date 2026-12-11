import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Gamepad2,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  Store,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { UserProfile } from '../../firebase/userService';
import {
  AdminOverviewSnapshot,
  CommercialConfigDoc,
  PRIMARY_SUPER_ADMIN_EMAIL,
  claimInitialSuperAdminPin,
  fetchAdminOverviewSnapshot,
  listenToLiveAuditLogs,
  verifySuperAdminEmailAndPin,
} from '../../firebase/commercialService';
import { FirestoreRoom } from '../../firebase/tableService';
import {
  AdminSectionId,
  SuperAdminOverviewTab,
} from './SuperAdminOverviewTab';
import { SuperAdminPackagesTab } from './SuperAdminPackagesTab';
import { SuperAdminActiveRoomsTab } from './SuperAdminActiveRoomsTab';
import { SuperAdminUsersTab } from './SuperAdminUsersTab';
import { SuperAdminLicensesTab } from './SuperAdminLicensesTab';
import {
  StorefrontSubTabId,
  SuperAdminStorefrontTab,
} from './SuperAdminStorefrontTab';
import { SuperAdminSystemAndAuditTab } from './SuperAdminSystemAndAuditTab';

interface SuperAdminDashboardScreenProps {
  currentUser: UserProfile;
  config: CommercialConfigDoc;
  activeRooms: FirestoreRoom[];
  onBackToCatalog?: () => void;
  onConfigUpdated?: (nextConfig: CommercialConfigDoc) => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface NavItemDef {
  id: AdminSectionId;
  label: string;
  group: 'operations' | 'configuration';
  icon: React.ComponentType<{ className?: string }>;
}

const SIDEBAR_ITEMS: ReadonlyArray<NavItemDef> = [
  {
    id: 'overview',
    label: 'ภาพรวม Overview',
    group: 'operations',
    icon: LayoutDashboard,
  },
  {
    id: 'rooms',
    label: 'ห้องเกมสด',
    group: 'operations',
    icon: Gamepad2,
  },
  {
    id: 'users',
    label: 'บัญชีผู้ใช้',
    group: 'operations',
    icon: Users,
  },
  {
    id: 'licenses',
    label: 'คูปองแพ็กเกจ',
    group: 'operations',
    icon: KeyRound,
  },
  {
    id: 'quota',
    label: 'แพ็กเกจ & ล็อกเกม',
    group: 'configuration',
    icon: ShieldCheck,
  },
  {
    id: 'storefront',
    label: 'หน้าร้าน & สลิป',
    group: 'configuration',
    icon: Store,
  },
  {
    id: 'system',
    label: 'ปิดปรับปรุง & ระบบ',
    group: 'configuration',
    icon: Settings,
  },
];

export const SuperAdminDashboardScreen: React.FC<
  SuperAdminDashboardScreenProps
> = ({ currentUser, config, activeRooms, onConfigUpdated }) => {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AdminSectionId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // Cross-tab deep-link state from Overview shortcuts
  const [usersInitialFilter, setUsersInitialFilter] = useState<
    'all' | 'plus' | 'pro' | 'ultra_enterprise' | 'banned'
  >('all');
  const [licenseInitialStatus, setLicenseInitialStatus] = useState<
    'all' | 'active' | 'expiring_soon' | 'inactive' | 'expired'
  >('all');
  const [batchModalTrigger, setBatchModalTrigger] = useState<number>(0);
  const [roomInitialFilter, setRoomInitialFilter] = useState<
    'all' | 'lobby' | 'playing' | 'stale'
  >('all');
  const [storefrontInitialSubTab, setStorefrontInitialSubTab] =
    useState<StorefrontSubTabId>('storefront');
  const [storefrontSubTabTrigger, setStorefrontSubTabTrigger] =
    useState<number>(0);

  const [usersRefreshTick, setUsersRefreshTick] = useState<number>(0);
  const [bannerMsg, setBannerMsg] = useState<{
    id: number;
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [overview, setOverview] = useState<AdminOverviewSnapshot | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState<boolean>(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [liveRoomsCount, setLiveRoomsCount] = useState<number>(
    activeRooms.length
  );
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

  const loadOverview = useCallback(async (forceRefresh = false) => {
    setIsLoadingOverview(true);
    setOverviewError(null);
    try {
      const snap = await fetchAdminOverviewSnapshot(forceRefresh);
      setOverview(snap);
      setTotalUsersCount(snap.users.total);
      setTotalLicensesCount(snap.licenses.total);
      setTotalAuditCount(snap.totalAuditLogs);
      setNeedsAdminReauth(false);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (
        e.status === 401 ||
        e.status === 403 ||
        String(e.message || '').includes('Super Admin')
      ) {
        setNeedsAdminReauth(true);
      } else {
        setOverviewError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดภาพรวมระบบได้'
        );
      }
    } finally {
      setIsLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview, authGeneration]);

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

  const handleNavigate = useCallback(
    (
      section: AdminSectionId,
      opts?: {
        userFilter?: 'all' | 'plus' | 'pro' | 'ultra_enterprise' | 'banned';
        licenseStatus?: 'all' | 'active' | 'expiring_soon' | 'inactive' | 'expired';
        openBatchLicenseModal?: boolean;
        roomFilter?: 'all' | 'lobby' | 'playing' | 'stale';
        storefrontSubTab?: StorefrontSubTabId;
      }
    ) => {
      if (opts?.userFilter) setUsersInitialFilter(opts.userFilter);
      if (opts?.licenseStatus) setLicenseInitialStatus(opts.licenseStatus);
      if (opts?.openBatchLicenseModal) {
        setBatchModalTrigger((n) => n + 1);
      }
      if (opts?.roomFilter) setRoomInitialFilter(opts.roomFilter);
      if (opts?.storefrontSubTab) {
        setStorefrontInitialSubTab(opts.storefrontSubTab);
        setStorefrontSubTabTrigger((n) => n + 1);
      } else if (section === 'storefront') {
        setStorefrontInitialSubTab('storefront');
        setStorefrontSubTabTrigger((n) => n + 1);
      }
      setActiveTab(section);
      setMobileNavOpen(false);
    },
    []
  );

  const handleGlobalRefresh = () => {
    void loadOverview(true);
    setUsersRefreshTick((n) => n + 1);
  };

  const currentNavItem =
    SIDEBAR_ITEMS.find((item) => item.id === activeTab) || SIDEBAR_ITEMS[0];

  const renderBadgeForNav = (id: AdminSectionId): React.ReactNode => {
    if (id === 'rooms') {
      return (
        <span
          className={`font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded ${
            liveRoomsCount > 0
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {liveRoomsCount}
        </span>
      );
    }
    if (id === 'users' && totalUsersCount > 0) {
      return (
        <span className="font-mono tabular-nums text-[11px] font-medium text-slate-500">
          {totalUsersCount.toLocaleString()}
        </span>
      );
    }
    if (id === 'licenses') {
      const expSoon = overview?.licenses.expiringSoon || 0;
      if (expSoon > 0) {
        return (
          <span
            className="font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800"
            title={`ใกล้หมดอายุ ${expSoon} รหัส`}
          >
            {expSoon}!
          </span>
        );
      }
      if (totalLicensesCount > 0) {
        return (
          <span className="font-mono tabular-nums text-[11px] font-medium text-slate-500">
            {totalLicensesCount.toLocaleString()}
          </span>
        );
      }
    }
    if (id === 'system' && config.maintenanceMode) {
      return (
        <span
          className="w-2 h-2 rounded-full bg-rose-600 animate-pulse shrink-0"
          title="กำลังปิดปรับปรุงเซิร์ฟเวอร์"
        />
      );
    }
    return null;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand / Identity Block */}
      <div className="px-4 py-4 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Admin Command Center
            </div>
            <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
              Boardgame ฮับ Ops
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="ปิดเมนู"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="text-[11px] text-slate-500 font-mono truncate mt-1.5">
          {currentUser.email || PRIMARY_SUPER_ADMIN_EMAIL}
        </div>
      </div>

      {/* Navigation Groups */}
      <nav
        aria-label="เมนูจัดการระบบ Super Admin"
        className="flex-1 overflow-y-auto p-3 space-y-5"
      >
        {(
          [
            { key: 'operations', heading: 'การปฏิบัติการ (Operations)' },
            { key: 'configuration', heading: 'การตั้งค่าและระบบ' },
          ] as const
        ).map((grp) => (
          <div key={grp.key} className="space-y-1">
            <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {grp.heading}
            </div>
            {SIDEBAR_ITEMS.filter((i) => i.group === grp.key).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer relative ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {!isActive && renderBadgeForNav(item.id)}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Compact Footer Summary */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/70">
        <button
          type="button"
          onClick={() => handleNavigate('system')}
          className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
            config.maintenanceMode
              ? 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100/70'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                config.maintenanceMode
                  ? 'bg-rose-600 animate-pulse'
                  : 'bg-emerald-600'
              }`}
            />
            <span className="truncate">
              {config.maintenanceMode ? 'ปิดปรับปรุงอยู่' : 'เซิร์ฟเวอร์ออนไลน์'}
            </span>
          </span>
          <Wrench className="w-3.5 h-3.5 shrink-0 opacity-70" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto bg-[#F8FAFC] rounded-2xl border border-slate-200 overflow-hidden min-h-[78vh] flex relative">
      {/* Desktop Fixed Left Sidebar (248px) */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 bg-white border-r border-slate-200 flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Slide-Over Sidebar Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-slate-950/35 z-40 lg:hidden"
            />
            <motion.aside
              initial={prefersReducedMotion ? false : { x: -260 }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? undefined : { x: -260 }}
              transition={{ duration: 0.2, ease: SMOOTH_EASE }}
              className="fixed top-0 bottom-0 left-0 w-[260px] bg-white border-r border-slate-200 z-50 lg:hidden shadow-xl"
            >
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Breadcrumb & Quick Actions Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="เปิดเมนูแอดมิน"
              className="lg:hidden p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                <span className="hidden sm:inline">ศูนย์ควบคุม</span>
                <span className="hidden sm:inline text-slate-300">/</span>
                <span className="font-bold text-slate-900 truncate">
                  {currentNavItem.label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('system')}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                config.maintenanceMode
                  ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  config.maintenanceMode
                    ? 'bg-rose-600 animate-pulse'
                    : 'bg-emerald-600'
                }`}
              />
              <span className="hidden sm:inline">
                {config.maintenanceMode ? 'ปิดปรับปรุงอยู่' : 'ออนไลน์ปกติ'}
              </span>
              <Wrench className="w-3.5 h-3.5 sm:hidden" />
            </button>

            <button
              type="button"
              disabled={isLoadingOverview}
              onClick={handleGlobalRefresh}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              title="รีเฟรชข้อมูลล่าสุด"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingOverview ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">รีเฟรช</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <div className="p-4 sm:p-6 space-y-5 flex-1">
          {/* Inline Super Admin Session Re-Verification Prompt */}
          {needsAdminReauth && (
            <form
              onSubmit={handleInlineAdminReauth}
              className="rounded-xl bg-amber-50 border border-amber-300 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-amber-950">
                    ยืนยันรหัส PIN แอดมินเพื่อเปิดใช้งานคำสั่งหลังบ้าน
                  </div>
                  <p className="text-xs text-amber-900/80 mt-0.5">
                    กรุณากรอกรหัส PIN แอดมินของ{' '}
                    {currentUser.email || PRIMARY_SUPER_ADMIN_EMAIL}{' '}
                    เพื่อยืนยันสิทธิ์ในหน้านี้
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
                initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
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
            {activeTab === 'overview' && (
              <motion.div
                key="tab-overview"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: SMOOTH_EASE }}
              >
                <SuperAdminOverviewTab
                  config={config}
                  overview={overview}
                  isLoadingOverview={isLoadingOverview}
                  overviewError={overviewError}
                  activeRooms={activeRooms}
                  onRetryOverview={() => void loadOverview(true)}
                  onNavigate={handleNavigate}
                />
              </motion.div>
            )}

            {activeTab === 'rooms' && (
              <SuperAdminActiveRoomsTab
                key="tab-rooms"
                notify={notify}
                initialFilter={roomInitialFilter}
                onActiveRoomCountChange={setLiveRoomsCount}
              />
            )}

            {activeTab === 'users' && (
              <SuperAdminUsersTab
                key="tab-users"
                config={config}
                notify={notify}
                initialFilter={usersInitialFilter}
                onTotalCountChange={setTotalUsersCount}
                onUsersMutated={() => void loadOverview(true)}
                refreshTrigger={usersRefreshTick}
              />
            )}

            {activeTab === 'licenses' && (
              <SuperAdminLicensesTab
                key="tab-licenses"
                config={config}
                notify={notify}
                initialStatusFilter={licenseInitialStatus}
                openBatchModalTrigger={batchModalTrigger}
                onTotalCountChange={setTotalLicensesCount}
                onLicensesMutated={() => void loadOverview(true)}
              />
            )}

            {activeTab === 'quota' && (
              <SuperAdminPackagesTab
                key="tab-quota"
                config={config}
                notify={notify}
                onSeatsMutated={() => {
                  setUsersRefreshTick((n) => n + 1);
                  void loadOverview(true);
                }}
              />
            )}

            {activeTab === 'storefront' && (
              <SuperAdminStorefrontTab
                key="tab-storefront"
                config={config}
                notify={notify}
                initialSubTab={storefrontInitialSubTab}
                subTabTrigger={storefrontSubTabTrigger}
              />
            )}

            {activeTab === 'system' && (
              <SuperAdminSystemAndAuditTab
                key="tab-system"
                config={config}
                notify={notify}
                onTotalCountChange={setTotalAuditCount}
                refreshTrigger={usersRefreshTick}
                onConfigUpdated={onConfigUpdated}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
