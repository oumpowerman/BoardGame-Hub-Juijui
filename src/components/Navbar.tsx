import React, { Suspense, useEffect, useRef, useState } from 'react';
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
import { BrandWordmark } from './common/BrandWordmark';
import type { NavbarHoveredZone } from './navbar/navbarHeistEngine';

const NavbarCheeseThief3D = React.lazy(() =>
  import('./navbar/NavbarCheeseThief3D').then((m) => ({
    default: m.NavbarCheeseThief3D,
  }))
);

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
  const [isBrandHovered, setIsBrandHovered] = useState<boolean>(false);
  const [isProfileHovered, setIsProfileHovered] = useState<boolean>(false);

  const headerRef = useRef<HTMLElement>(null);
  const brandAnchorRef = useRef<HTMLAnchorElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const gamesDropdownRef = useRef<HTMLDivElement>(null);
  const accountDropdownRef = useRef<HTMLDivElement>(null);

  const hoveredZone: NavbarHoveredZone = isBrandHovered
    ? 'brand'
    : isProfileHovered
    ? 'profile'
    : null;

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
      iconClass: 'text-[#B08952]',
    },
    {
      id: 'leaderboard',
      label: 'ตารางอันดับ',
      icon: Trophy,
      iconClass: 'text-[#B08952]',
    },
    ...(isSuperAdmin
      ? [
          {
            id: 'admin-dashboard' as const,
            label: 'แอดมิน',
            icon: Crown,
            iconClass: 'text-[#B08952]',
          },
        ]
      : []),
  ];

  return (
    <>
      <header
        ref={headerRef}
        className="fixed top-0 left-0 right-0 z-30 w-full max-w-full bg-[#FDFBF7]/92 backdrop-blur-md border-b border-[#E8DFD1]"
      >
        <div className="max-w-7xl mx-auto h-12 sm:h-16 flex items-center justify-between gap-4 sm:gap-8 px-3.5 sm:px-6">
          {/* Zone 1: Clean Single-Line Brand Wordmark */}
          <a
            ref={brandAnchorRef}
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('catalog');
            }}
            onMouseEnter={() => setIsBrandHovered(true)}
            onMouseLeave={() => setIsBrandHovered(false)}
            onFocus={() => setIsBrandHovered(true)}
            onBlur={() => setIsBrandHovered(false)}
            className="inline-flex items-center gap-2 text-[#1C1917] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 py-1"
          >
            <span
              data-brand-glyph="true"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#1C1917] text-[#E8CFA0] border border-[#C8A46B]/40 flex items-center justify-center shrink-0 origin-bottom will-change-transform"
            >
              <Dices className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
            <BrandWordmark
              interactivePhysics
              className="text-[15px] sm:text-lg tracking-tight"
            />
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
                  ? 'text-[#1C1917] font-semibold'
                  : 'text-[#6E604E] hover:text-[#1C1917]'
              }`}
            >
              <Gamepad2 className="w-4 h-4 text-[#B08952] shrink-0" />
              <span>คลังบอร์ดเกม</span>
              {activeSection === 'catalog' && (
                <motion.span
                  layoutId="navbar-active-underline"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 34 }
                  }
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#B08952] rounded-full"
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
                    ? 'text-[#1C1917] font-semibold'
                    : 'text-[#6E604E] hover:text-[#1C1917]'
                }`}
              >
                <Sparkles className="w-4 h-4 text-[#B08952] shrink-0" />
                <span>โต๊ะเล่นสด</span>
                <span className="font-mono tabular-nums text-xs text-stone-400">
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
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#B08952] rounded-full"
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
                        ? 'text-[#1C1917] font-semibold'
                        : 'text-[#6E604E] hover:text-[#1C1917]'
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
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#B08952] rounded-full"
                      />
                    )}
                  </button>
                );
              })}
          </nav>

          {/* Zone 3: Slim Circular Avatar (Mobile) / Account Trigger (Tablet & Desktop) */}
          <div
            className="relative shrink-0"
            ref={accountDropdownRef}
            onMouseEnter={() => setIsProfileHovered(true)}
            onMouseLeave={() => setIsProfileHovered(false)}
          >
            <button
              ref={profileTriggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={isAccountMenuOpen}
              aria-label={`เมนูบัญชี ${currentUser.accountName}`}
              onFocus={() => setIsProfileHovered(true)}
              onBlur={() => setIsProfileHovered(false)}
              onClick={() => {
                setIsGamesMenuOpen(false);
                setIsAccountMenuOpen((prev) => !prev);
              }}
              className={`relative inline-flex items-center justify-center sm:justify-start gap-0 sm:gap-2 w-11 h-11 sm:w-auto sm:h-auto sm:min-h-[40px] sm:pl-1.5 sm:pr-2.5 sm:py-1 rounded-full sm:rounded-lg sm:border transition-colors cursor-pointer whitespace-nowrap origin-center will-change-transform ${
                isAccountMenuOpen
                  ? 'sm:bg-[#F5EFE4] sm:border-[#D4C3AA] text-[#1C1917]'
                  : 'sm:bg-white sm:hover:bg-[#FAF7F2] sm:border-[#E5DAC8] text-[#1C1917]'
              }`}
            >
              <span
                className={`relative w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-[#F4E7CF] border flex items-center justify-center font-bold text-[#3D2E1C] text-[11px] overflow-hidden shrink-0 ${
                  isAccountMenuOpen
                    ? 'border-[#B08952] ring-2 ring-[#B08952]/25 sm:ring-0'
                    : 'border-[#C8A46B]/80'
                }`}
              >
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

              {pendingRequestsCount > 0 && (
                <span className="sm:hidden absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white font-mono tabular-nums text-[9px] font-bold leading-none flex items-center justify-center ring-2 ring-[#FDFBF7]">
                  {pendingRequestsCount}
                </span>
              )}

              <span className="hidden sm:inline text-xs font-semibold text-[#1C1917] truncate max-w-[140px]">
                {currentUser.accountName}
              </span>

              {pendingRequestsCount > 0 && (
                <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono tabular-nums text-[10px] font-bold leading-none">
                  {pendingRequestsCount}
                </span>
              )}

              <ChevronDown
                className={`hidden sm:block w-3.5 h-3.5 text-[#8C7454] transition-transform duration-150 shrink-0 ${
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
        <Suspense fallback={null}>
          <NavbarCheeseThief3D
            headerRef={headerRef}
            brandAnchorRef={brandAnchorRef}
            profileTriggerRef={profileTriggerRef}
            hoveredZone={hoveredZone}
            isMenuOpen={isGamesMenuOpen || isAccountMenuOpen}
          />
        </Suspense>
      </header>
      <div className="h-12 sm:h-16" aria-hidden="true" />

      {/* One-Handed Floating Ivory-Champagne Mobile Bottom Dock */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 pointer-events-none px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
        <nav
          aria-label="เมนูมือถือ"
          className="pointer-events-auto mx-auto max-w-md flex items-center justify-around gap-1 p-1 rounded-2xl bg-[#FDFBF7]/94 backdrop-blur-md border border-[#E2D6C3] shadow-[0_12px_32px_-12px_rgba(28,25,23,0.22)]"
        >
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            onClick={() => handleNavClick('catalog')}
            className={`relative z-10 flex-1 min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl whitespace-nowrap cursor-pointer ${
              activeSection === 'catalog' && !isGamesMenuOpen
                ? 'text-[#1C1917] font-bold'
                : 'text-[#7A6C5B] font-medium'
            }`}
          >
            {activeSection === 'catalog' && !isGamesMenuOpen && (
              <motion.span
                layoutId="mobile-bottom-dock-active"
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 440, damping: 34 }
                }
                className="absolute inset-0 -z-10 rounded-xl bg-[#F4EBDD] ring-1 ring-[#D9C6A8]/80"
              />
            )}
            <Gamepad2
              className={`w-[18px] h-[18px] shrink-0 ${
                activeSection === 'catalog' && !isGamesMenuOpen
                  ? 'text-[#9A7440]'
                  : 'text-[#8C7454]'
              }`}
            />
            <span className="text-[11px] leading-tight">คลังเกม</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            onClick={() => {
              setIsAccountMenuOpen(false);
              setIsGamesMenuOpen((prev) => !prev);
            }}
            className={`relative z-10 flex-1 min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl whitespace-nowrap cursor-pointer ${
              isCurrentGameActive || isGamesMenuOpen
                ? 'text-[#1C1917] font-bold'
                : 'text-[#7A6C5B] font-medium'
            }`}
          >
            {(isCurrentGameActive || isGamesMenuOpen) && (
              <motion.span
                layoutId="mobile-bottom-dock-active"
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 440, damping: 34 }
                }
                className="absolute inset-0 -z-10 rounded-xl bg-[#F4EBDD] ring-1 ring-[#D9C6A8]/80"
              />
            )}
            <Sparkles
              className={`w-[18px] h-[18px] shrink-0 ${
                isCurrentGameActive || isGamesMenuOpen
                  ? 'text-[#9A7440]'
                  : 'text-[#8C7454]'
              }`}
            />
            <span className="text-[11px] leading-tight font-mono tabular-nums">
              โต๊ะสด ({totalLiveRooms})
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            onClick={() => handleNavClick('leaderboard')}
            className={`relative z-10 flex-1 min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl whitespace-nowrap cursor-pointer ${
              activeSection === 'leaderboard' && !isGamesMenuOpen
                ? 'text-[#1C1917] font-bold'
                : 'text-[#7A6C5B] font-medium'
            }`}
          >
            {activeSection === 'leaderboard' && !isGamesMenuOpen && (
              <motion.span
                layoutId="mobile-bottom-dock-active"
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 440, damping: 34 }
                }
                className="absolute inset-0 -z-10 rounded-xl bg-[#F4EBDD] ring-1 ring-[#D9C6A8]/80"
              />
            )}
            <Trophy
              className={`w-[18px] h-[18px] shrink-0 ${
                activeSection === 'leaderboard' && !isGamesMenuOpen
                  ? 'text-[#9A7440]'
                  : 'text-[#8C7454]'
              }`}
            />
            <span className="text-[11px] leading-tight">อันดับ</span>
          </motion.button>

          {isSuperAdmin && (
            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
              onClick={() => handleNavClick('admin-dashboard')}
              className={`relative z-10 flex-1 min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl whitespace-nowrap cursor-pointer ${
                activeSection === 'admin-dashboard' && !isGamesMenuOpen
                  ? 'text-[#E8CFA0] font-bold'
                  : 'text-[#7A6C5B] font-medium'
              }`}
            >
              {activeSection === 'admin-dashboard' && !isGamesMenuOpen && (
                <motion.span
                  layoutId="mobile-bottom-dock-active"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 440, damping: 34 }
                  }
                  className="absolute inset-0 -z-10 rounded-xl bg-[#1C1917] ring-1 ring-[#C8A46B]/40"
                />
              )}
              <Crown
                className={`w-[18px] h-[18px] shrink-0 ${
                  activeSection === 'admin-dashboard' && !isGamesMenuOpen
                    ? 'text-[#E8CFA0]'
                    : 'text-[#8C7454]'
                }`}
              />
              <span className="text-[11px] leading-tight">แอดมิน</span>
            </motion.button>
          )}
        </nav>
      </div>

      {/* Mobile Live Rooms Sheet */}
      <AnimatePresence>
        {isGamesMenuOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1917]/40 backdrop-blur-xs p-3 pb-24">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: 24 }}
              transition={{ duration: 0.18, ease: SMOOTH_EASE }}
              className="w-full max-w-sm max-h-[75dvh] overflow-y-auto bg-[#FDFBF7] rounded-2xl p-4 shadow-2xl border border-[#E2D6C3] space-y-2"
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
