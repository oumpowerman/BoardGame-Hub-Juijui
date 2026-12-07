import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ChevronDown,
  Crown,
  Dices,
  Gamepad2,
  KeyRound,
  Lock,
  LogOut,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { UserProfile } from '../firebase/userService';
import {
  GAME_REGISTRY,
  GameScreenSectionId,
  PlayableGameSlug,
  getPluginBySection,
} from '../config/gameRegistry';

export type ActiveSection =
  | 'catalog'
  | GameScreenSectionId
  | 'sub-forums'
  | 'leaderboard'
  | 'architecture'
  | 'admin-dashboard';

interface NavbarProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  onEnterGame: (slug: PlayableGameSlug) => void;
  onOpenFriendModal: () => void;
  onOpenSeatModal?: () => void;
  onSignOut: () => void;
  currentUser: UserProfile;
  friendsCount: number;
  pendingRequestsCount: number;
  liveRoomCountsByGame: Record<string, number>;
  isSuperAdmin?: boolean;
  seatQuotaLabel?: string;
  lockedGamesMap?: Partial<Record<PlayableGameSlug, { requiredTierName: string }>>;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onSelectSection,
  onEnterGame,
  onOpenFriendModal,
  onOpenSeatModal,
  onSignOut,
  currentUser,
  friendsCount,
  pendingRequestsCount,
  liveRoomCountsByGame,
  isSuperAdmin = false,
  seatQuotaLabel,
  lockedGamesMap,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isGamesMenuOpen, setIsGamesMenuOpen] = useState<boolean>(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState<boolean>(false);

  const gamesDropdownRef = useRef<HTMLDivElement>(null);
  const accountDropdownRef = useRef<HTMLDivElement>(null);

  const totalLiveRooms = GAME_REGISTRY.reduce(
    (sum, plugin) =>
      sum + (plugin.supportsLiveRooms ? liveRoomCountsByGame[plugin.slug] || 0 : 0),
    0
  );

  const isCurrentGameActive = Boolean(getPluginBySection(activeSection));

  // Close menus on outside click or Escape key
  useEffect(() => {
    if (!isGamesMenuOpen && !isAccountMenuOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        isGamesMenuOpen &&
        gamesDropdownRef.current &&
        !gamesDropdownRef.current.contains(target)
      ) {
        setIsGamesMenuOpen(false);
      }
      if (
        isAccountMenuOpen &&
        accountDropdownRef.current &&
        !accountDropdownRef.current.contains(target)
      ) {
        setIsAccountMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsGamesMenuOpen(false);
        setIsAccountMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isGamesMenuOpen, isAccountMenuOpen]);

  const closeAllMenus = () => {
    setIsGamesMenuOpen(false);
    setIsAccountMenuOpen(false);
  };

  const handleSelectGame = (slug: PlayableGameSlug) => {
    closeAllMenus();
    onEnterGame(slug);
  };

  const handleNavClick = (section: ActiveSection) => {
    closeAllMenus();
    onSelectSection(section);
  };

  const desktopNavItems: Array<{
    id: ActiveSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
  }> = [
    {
      id: 'catalog',
      label: 'คลังบอร์ดเกม',
      icon: Gamepad2,
      iconClass: 'text-pink-500',
    },
    {
      id: 'leaderboard',
      label: 'ตารางอันดับ',
      icon: Trophy,
      iconClass: 'text-amber-500',
    },
    ...(isSuperAdmin
      ? [
          {
            id: 'admin-dashboard' as const,
            label: 'แอดมิน',
            icon: Crown,
            iconClass: 'text-amber-600',
          },
        ]
      : []),
  ];

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 w-full max-w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          {/* Zone 1: Clean Single-Line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('catalog');
            }}
            className="inline-flex items-center gap-2.5 text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
              <Dices className="w-4 h-4 text-amber-700" />
            </span>
            <span className="font-display font-extrabold tracking-tight text-base sm:text-lg text-slate-900">
              <span className="inline sm:hidden">Tabletop</span>
              <span className="hidden sm:inline">TabletopNexus</span>
            </span>
          </a>

          {/* Zone 2: Clean Typographic Nav Links (Zero-Pill Single Line) */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-6 text-sm font-medium h-full"
          >
            {/* คลังบอร์ดเกม */}
            <button
              type="button"
              onClick={() => handleNavClick('catalog')}
              className={`relative h-full inline-flex items-center gap-1.5 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'catalog'
                  ? 'text-slate-950 font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Gamepad2 className="w-4 h-4 text-pink-500 shrink-0" />
              <span>คลังบอร์ดเกม</span>
              {activeSection === 'catalog' && (
                <motion.span
                  layoutId="navbar-active-underline"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 34 }
                  }
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-600 rounded-full"
                />
              )}
            </button>

            {/* โต๊ะเล่นสด Dropdown */}
            <div className="relative h-full flex items-center" ref={gamesDropdownRef}>
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={isGamesMenuOpen}
                onClick={() => {
                  setIsAccountMenuOpen(false);
                  setIsGamesMenuOpen((prev) => !prev);
                }}
                className={`relative h-full inline-flex items-center gap-1.5 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isCurrentGameActive || isGamesMenuOpen
                    ? 'text-slate-950 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>โต๊ะเล่นสด</span>
                <span className="font-mono tabular-nums text-xs text-slate-400">
                  ({totalLiveRooms})
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                    isGamesMenuOpen ? 'rotate-180' : ''
                  }`}
                />
                {isCurrentGameActive && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 34 }
                    }
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-600 rounded-full"
                  />
                )}
              </button>

              <AnimatePresence>
                {isGamesMenuOpen && (
                  <motion.div
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, y: 6, scale: 0.98 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: 0, y: 4, scale: 0.98 }
                    }
                    transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                    className="absolute left-0 top-full mt-2 w-80 max-h-[75dvh] overflow-y-auto bg-white rounded-xl p-2 shadow-lg border border-slate-200 z-50 space-y-0.5"
                  >
                    <div className="px-2.5 py-1.5 border-b border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>เลือกห้องเล่นเกมสด</span>
                      <span className="font-mono tabular-nums text-slate-700">
                        {totalLiveRooms} ห้องเปิดอยู่
                      </span>
                    </div>

                    {GAME_REGISTRY.map((plugin) => {
                      const roomCount = liveRoomCountsByGame[plugin.slug] || 0;
                      const lockedInfo = lockedGamesMap?.[plugin.slug];
                      const badgeText = plugin.staticLiveBadgeText
                        ? plugin.staticLiveBadgeText
                        : `${roomCount} ห้อง`;

                      return (
                        <button
                          key={plugin.slug}
                          type="button"
                          onClick={() => handleSelectGame(plugin.slug)}
                          className={`w-full text-left p-2 rounded-lg ${plugin.navRowHoverClass} transition-colors flex items-center justify-between gap-3 group cursor-pointer`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-lg ${plugin.navIconClass} flex items-center justify-center font-bold text-sm shrink-0`}
                            >
                              {plugin.emoji}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                                <span className="truncate">{plugin.navTitle}</span>
                                <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                  ({plugin.playerRangeLabel})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {plugin.navSubtitle}
                              </div>
                            </div>
                          </div>
                          {lockedInfo ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 shrink-0">
                              <Lock className="w-3 h-3 shrink-0" />
                              <span>{lockedInfo.requiredTierName}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-mono tabular-nums font-medium text-slate-500 shrink-0">
                              {badgeText}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* ตารางอันดับ & แอดมิน */}
            {desktopNavItems
              .filter((item) => item.id !== 'catalog')
              .map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative h-full inline-flex items-center gap-1.5 px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-slate-950 font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${item.iconClass}`} />
                    <span>{item.label}</span>
                    {isActive && (
                      <motion.span
                        layoutId="navbar-active-underline"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 34 }
                        }
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-600 rounded-full"
                      />
                    )}
                  </button>
                );
              })}
          </nav>

          {/* Zone 3: Single Unified Account & Actions Dropdown Trigger */}
          <div className="relative shrink-0" ref={accountDropdownRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={isAccountMenuOpen}
              onClick={() => {
                setIsGamesMenuOpen(false);
                setIsAccountMenuOpen((prev) => !prev);
              }}
              className={`inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                isAccountMenuOpen
                  ? 'bg-slate-100 border-slate-300 text-slate-950'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <span className="relative w-7 h-7 rounded-full bg-amber-100 border border-amber-300/80 flex items-center justify-center font-bold text-amber-950 text-[11px] overflow-hidden shrink-0">
                {currentUser.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.accountName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  currentUser.accountName.slice(0, 2).toUpperCase()
                )}
              </span>

              <span className="text-xs font-semibold text-slate-900 truncate max-w-[110px] sm:max-w-[140px]">
                {currentUser.accountName}
              </span>

              {pendingRequestsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono tabular-nums text-[10px] font-bold leading-none">
                  {pendingRequestsCount}
                </span>
              )}

              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 shrink-0 ${
                  isAccountMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {isAccountMenuOpen && (
                <motion.div
                  role="menu"
                  aria-label="เมนูบัญชีผู้ใช้"
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 6, scale: 0.98 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : { opacity: 0, y: 4, scale: 0.98 }
                  }
                  transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                  className="absolute right-0 top-full mt-2 w-64 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-50"
                >
                  {/* Account Identity Summary */}
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                      <span className="truncate">{currentUser.accountName}</span>
                      {isSuperAdmin && (
                        <span className="text-[11px] font-medium text-amber-700 shrink-0">
                          · แอดมิน
                        </span>
                      )}
                    </div>
                    {currentUser.email && (
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {currentUser.email}
                      </div>
                    )}
                  </div>

                  {/* Account Utilities */}
                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeAllMenus();
                        onOpenFriendModal();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Users className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>เพื่อนและคำเชิญ</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-slate-500">
                        <span>{friendsCount}</span>
                        {pendingRequestsCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold leading-none">
                            +{pendingRequestsCount}
                          </span>
                        )}
                      </span>
                    </button>

                    {onOpenSeatModal && seatQuotaLabel && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeAllMenus();
                          onOpenSeatModal();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <KeyRound className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>สิทธิ์ที่นั่งแพ็กเกจ</span>
                        </span>
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-emerald-700">
                          {seatQuotaLabel}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Sign Out Action */}
                  <div className="pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeAllMenus();
                        onSignOut();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>ออกจากระบบ</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Compact Mobile Navigation Strip */}
        <nav
          aria-label="เมนูมือถือ"
          className="flex md:hidden items-center justify-around gap-1 px-2 py-1 border-t border-slate-100 bg-slate-50/80 w-full max-w-full"
        >
          <button
            type="button"
            onClick={() => handleNavClick('catalog')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSection === 'catalog'
                ? 'bg-white text-slate-950 shadow-2xs'
                : 'text-slate-600'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5 text-pink-500 shrink-0" />
            <span>คลังเกม</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsAccountMenuOpen(false);
              setIsGamesMenuOpen((prev) => !prev);
            }}
            className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              isCurrentGameActive || isGamesMenuOpen
                ? 'bg-white text-slate-950 shadow-2xs'
                : 'text-slate-600'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="font-mono tabular-nums">โต๊ะสด ({totalLiveRooms})</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('leaderboard')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSection === 'leaderboard'
                ? 'bg-white text-slate-950 shadow-2xs'
                : 'text-slate-600'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>อันดับ</span>
          </button>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => handleNavClick('admin-dashboard')}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeSection === 'admin-dashboard'
                  ? 'bg-slate-900 text-amber-300'
                  : 'text-slate-700'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>แอดมิน</span>
            </button>
          )}
        </nav>
      </header>
      <div className="h-[92px] md:h-16" aria-hidden="true" />

      {/* Mobile Live Rooms Sheet */}
      <AnimatePresence>
        {isGamesMenuOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-3">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: 24 }}
              transition={{ duration: 0.18, ease: SMOOTH_EASE }}
              className="w-full max-w-sm max-h-[82dvh] overflow-y-auto bg-white rounded-2xl p-4 shadow-2xl border border-slate-200 space-y-2"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900">
                  เลือกห้องเล่นเกมสด ({totalLiveRooms} ห้อง)
                </span>
                <button
                  type="button"
                  onClick={() => setIsGamesMenuOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="ปิดหน้าต่างเลือกเกม"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {GAME_REGISTRY.map((plugin) => {
                const roomCount = liveRoomCountsByGame[plugin.slug] || 0;
                const lockedInfo = lockedGamesMap?.[plugin.slug];
                const badgeText = plugin.staticLiveBadgeText
                  ? plugin.staticLiveBadgeText
                  : `${roomCount} ห้อง`;

                return (
                  <button
                    key={plugin.slug}
                    type="button"
                    onClick={() => handleSelectGame(plugin.slug)}
                    className={`w-full text-left p-2.5 rounded-xl border ${plugin.mobileRowClass} flex items-center justify-between gap-3 cursor-pointer`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xl shrink-0">{plugin.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {plugin.mobileTitle}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {plugin.mobileSubtitle}
                        </div>
                      </div>
                    </div>
                    {lockedInfo ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 shrink-0">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>{lockedInfo.requiredTierName}</span>
                      </span>
                    ) : (
                      <span className="text-xs font-semibold font-mono tabular-nums text-slate-600 shrink-0">
                        {badgeText}
                      </span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
