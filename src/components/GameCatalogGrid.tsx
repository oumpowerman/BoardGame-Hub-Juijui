import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Crown, ArrowUpRight, KeyRound, Sparkles, X, LogIn, Tablet } from 'lucide-react';
import { BoardGame, GameCategoryId } from '../types/boardgame';
import { getPluginBySlug, PlayableGameSlug } from '../config/gameRegistry';
import { RoomInviteDoc } from '../firebase/userService';
import { GameCatalogCard } from './GameCatalogCard';
import { GameQuickPreviewModal } from './GameQuickPreviewModal';
import { GameVideoTutorialModal } from './GameVideoTutorialModal';

const CATEGORY_TABS: ReadonlyArray<{ id: GameCategoryId; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'bluffing', label: 'บลัฟฟ์' },
  { id: 'social-deduction', label: 'สืบสวน' },
  { id: 'party', label: 'ปาร์ตี้' },
  { id: 'strategy', label: 'กลยุทธ์' },
];

const SMOOTH_OUT_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const QUICK_EXIT_EASE: [number, number, number, number] = [0.4, 0, 1, 1];
const TAB_PILL_SPRING = { type: 'spring' as const, stiffness: 460, damping: 35 };

const createCategoryPanelVariants = (reduced: boolean) => ({
  enter: (direction: number) =>
    reduced
      ? { opacity: 0 }
      : {
          opacity: 0,
          x: direction * 18,
        },
  center: {
    opacity: 1,
    x: 0,
    transition: {
      duration: reduced ? 0.12 : 0.22,
      ease: SMOOTH_OUT_EASE,
    },
  },
  exit: (direction: number) =>
    reduced
      ? { opacity: 0, transition: { duration: 0.1 } }
      : {
          opacity: 0,
          x: direction * -24,
          scale: 0.988,
          transition: {
            duration: 0.14,
            ease: QUICK_EXIT_EASE,
          },
        },
});

interface GameCatalogGridProps {
  games: BoardGame[];
  liveRoomCountsByGame: Record<string, number>;
  onEnterGame: (slug: PlayableGameSlug) => void;
  onOpenGameSubForum: (gameSlug: BoardGame['slug']) => void;
  onResetFilter: () => void;
  lockedGamesMap?: Partial<
    Record<PlayableGameSlug, { requiredTierName: string }>
  >;
  onLockedGameClick?: (
    slug: PlayableGameSlug,
    requiredTierName: string
  ) => void;
  onOpenUpgradeModal?: () => void;
  roomInvites?: RoomInviteDoc[];
  onJoinRoomByCode?: (code: string) => Promise<void> | void;
  onJoinRoomAsIpadBoard?: (code: string) => Promise<void> | void;
  onAcceptRoomInvite?: (invite: RoomInviteDoc) => Promise<void> | void;
  onDismissRoomInvite?: (inviteId: string) => Promise<void> | void;
  tutorialVideosMap?: Record<string, string>;
}

export const GameCatalogGrid: React.FC<GameCatalogGridProps> = ({
  games,
  liveRoomCountsByGame,
  onEnterGame,
  onOpenGameSubForum,
  onResetFilter,
  lockedGamesMap,
  onLockedGameClick,
  onOpenUpgradeModal,
  roomInvites = [],
  onJoinRoomByCode,
  onJoinRoomAsIpadBoard,
  onAcceptRoomInvite,
  onDismissRoomInvite,
  tutorialVideosMap,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [[selectedCategory, categoryDirection], setCategoryState] = useState<
    [GameCategoryId, number]
  >(['all', 1]);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [customCovers, setCustomCovers] = useState<Record<string, string>>({});
  const [previewGame, setPreviewGame] = useState<BoardGame | null>(null);
  const [videoTutorialGame, setVideoTutorialGame] = useState<BoardGame | null>(null);
  const [quickRoomCodeInput, setQuickRoomCodeInput] = useState<string>('');
  const [isJoiningByCode, setIsJoiningByCode] = useState<boolean>(false);

  const handleQuickJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickRoomCodeInput.trim().toUpperCase();
    if (cleaned.length !== 4 || !onJoinRoomByCode) return;
    setIsJoiningByCode(true);
    try {
      await onJoinRoomByCode(cleaned);
    } finally {
      setIsJoiningByCode(false);
    }
  };

  const handleQuickJoinAsIpadBoard = async () => {
    const cleaned = quickRoomCodeInput.trim().toUpperCase();
    if (cleaned.length !== 4 || !onJoinRoomAsIpadBoard) return;
    setIsJoiningByCode(true);
    try {
      await onJoinRoomAsIpadBoard(cleaned);
    } catch {
      // Notification already displayed by App
    } finally {
      setIsJoiningByCode(false);
    }
  };

  const panelVariants = useMemo(
    () => createCategoryPanelVariants(prefersReducedMotion),
    [prefersReducedMotion]
  );

  const handleSelectCategory = (nextCategory: GameCategoryId) => {
    if (nextCategory === selectedCategory) return;
    const prevIdx = CATEGORY_TABS.findIndex((t) => t.id === selectedCategory);
    const nextIdx = CATEGORY_TABS.findIndex((t) => t.id === nextCategory);
    const dir = nextIdx >= prevIdx ? 1 : -1;
    setCategoryState([nextCategory, dir]);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const loaded: Record<string, string> = {};
    for (const g of games) {
      const saved = localStorage.getItem(`tabletop_gdrive_cover_${g.slug}`);
      if (saved) {
        loaded[g.slug] = saved;
      }
    }
    setCustomCovers(loaded);
  }, [games]);

  const handleSaveCustomCover = (slug: string, rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (typeof window !== 'undefined') {
      if (trimmed) {
        localStorage.setItem(`tabletop_gdrive_cover_${slug}`, trimmed);
        setCustomCovers((prev) => ({ ...prev, [slug]: trimmed }));
      } else {
        localStorage.removeItem(`tabletop_gdrive_cover_${slug}`);
        setCustomCovers((prev) => {
          const copy = { ...prev };
          delete copy[slug];
          return copy;
        });
      }
    }
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<GameCategoryId, number> = {
      all: games.length,
      bluffing: 0,
      'social-deduction': 0,
      party: 0,
      strategy: 0,
    };
    for (const g of games) {
      counts[g.categoryId] = (counts[g.categoryId] || 0) + 1;
    }
    return counts;
  }, [games]);

  const filteredGames = useMemo(() => {
    if (selectedCategory === 'all') return games;
    return games.filter((g) => g.categoryId === selectedCategory);
  }, [games, selectedCategory]);

  const { unlockedGames, lockedGames } = useMemo(() => {
    const unlocked: BoardGame[] = [];
    const locked: BoardGame[] = [];
    for (const g of filteredGames) {
      const plugin = getPluginBySlug(g.slug);
      const isLocked = Boolean(plugin && lockedGamesMap?.[plugin.slug]);
      if (isLocked) {
        locked.push(g);
      } else {
        unlocked.push(g);
      }
    }
    return { unlockedGames: unlocked, lockedGames: locked };
  }, [filteredGames, lockedGamesMap]);

  const totalLiveRooms = useMemo(
    () =>
      Object.values(liveRoomCountsByGame).reduce(
        (sum, n) => sum + (n || 0),
        0
      ),
    [liveRoomCountsByGame]
  );

  const renderCard = (game: BoardGame, dealIndex: number) => {
    const plugin = getPluginBySlug(game.slug);
    const liveRoomsCount = plugin ? liveRoomCountsByGame[plugin.slug] || 0 : 0;
    const tutorialVideoUrl =
      tutorialVideosMap?.[game.slug] || game.tutorialVideoUrl || null;

    return (
      <GameCatalogCard
        key={`${selectedCategory}-${game.id}`}
        game={game}
        plugin={plugin}
        liveRoomsCount={liveRoomsCount}
        hasImageError={Boolean(imgErrors[game.id])}
        customCoverUrl={customCovers[game.slug]}
        lockedInfo={plugin ? lockedGamesMap?.[plugin.slug] || null : null}
        dealIndex={dealIndex}
        dealDirection={categoryDirection}
        tutorialVideoUrl={tutorialVideoUrl}
        onImageError={() =>
          setImgErrors((prev) => ({ ...prev, [game.id]: true }))
        }
        onEnterGame={onEnterGame}
        onLockedGameClick={onLockedGameClick}
        onOpenPreview={setPreviewGame}
        onOpenVideoTutorial={setVideoTutorialGame}
      />
    );
  };

  const previewPlugin = previewGame
    ? getPluginBySlug(previewGame.slug)
    : undefined;
  const previewLiveCount = previewPlugin
    ? liveRoomCountsByGame[previewPlugin.slug] || 0
    : 0;

  return (
    <div className="space-y-5 sm:space-y-7">
      {/* Live Room Invites Banner (Real-time In-App Friend Invites) */}
      {roomInvites.length > 0 && (
        <div className="space-y-2">
          {roomInvites.map((invite) => (
            <div
              key={invite.id}
              className="p-3 sm:p-3.5 rounded-2xl bg-emerald-950 text-white border border-emerald-400/70 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-emerald-300" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-emerald-950 text-[11px] font-black font-mono tabular-nums">
                      #{invite.roomCode}
                    </span>
                    <span className="text-xs font-extrabold text-emerald-300 truncate">
                      {invite.fromName} ชวนคุณเข้าโต๊ะเกม!
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-white truncate mt-0.5">
                    {invite.roomName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void onAcceptRoomInvite?.(invite)}
                  className="flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>เข้าร่วมโต๊ะ #{invite.roomCode}</span>
                </button>
                {onDismissRoomInvite && (
                  <button
                    type="button"
                    onClick={() => void onDismissRoomInvite(invite.id)}
                    aria-label="ปิดคำเชิญเข้าห้อง"
                    title="ปิดคำเชิญเข้าห้อง"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-100 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Universal 4-Digit Room Code Quick Join Bar (Host-Entitlement Join for Any Game) */}
      {onJoinRoomByCode && (() => {
        const cleanedLength = quickRoomCodeInput.trim().length;
        const isCodeReady = cleanedLength === 4;
        const isActionDisabled = !isCodeReady || isJoiningByCode;

        return (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-[#E4D9C8] shadow-[0_8px_24px_-16px_rgba(28,25,23,0.14)] flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FBF6EC] to-[#F1E4CD] border border-[#D4B074]/60 text-[#8A6533] flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-[#1C1917] truncate">
                  มีรหัสห้อง 4 หลักจากเพื่อน? เข้าแจมได้ทุกเกมทันที
                </div>
                <div className="text-[11px] text-[#786A58] truncate">
                  ใช้สิทธิ์ตามโฮสต์ผู้สร้างห้อง (Pro / Ultra / Enterprise) เข้าโต๊ะได้โดยไม่ต้องปลดล็อกเอง
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleQuickJoinSubmit(e)}
              className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0"
            >
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={quickRoomCodeInput}
                onChange={(e) =>
                  setQuickRoomCodeInput(e.target.value.replace(/[^0-9]/g, ''))
                }
                placeholder="รหัส 4 หลัก"
                aria-label="กรอกรหัสห้อง 4 หลัก"
                className={`w-full sm:w-32 min-h-[44px] px-3.5 py-2 rounded-xl border text-center font-mono font-black text-sm tracking-[0.2em] text-[#1C1917] placeholder:text-[#A29380] placeholder:font-sans placeholder:tracking-normal placeholder:font-semibold focus:outline-none transition-[border-color,background-color,box-shadow] duration-150 ${
                  isCodeReady
                    ? 'bg-[#FBF8F1] border-[#B08952] ring-2 ring-[#D4B074]/25'
                    : 'bg-[#FAF7F2] border-[#D8CBB8] focus:border-[#B08952] focus:bg-[#FBF8F1]'
                }`}
              />

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <motion.button
                  type="submit"
                  disabled={isActionDisabled}
                  whileHover={
                    isActionDisabled || prefersReducedMotion
                      ? undefined
                      : { y: -1 }
                  }
                  whileTap={
                    isActionDisabled || prefersReducedMotion
                      ? undefined
                      : { scale: 0.97 }
                  }
                  transition={{ duration: 0.16, ease: SMOOTH_OUT_EASE }}
                  className={`relative overflow-hidden flex-[1.35] sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-xl border text-xs sm:text-[13px] font-extrabold tracking-wide inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08952] focus-visible:ring-offset-2 transition-[background-color,border-color,box-shadow,opacity] duration-150 ${
                    isCodeReady && !isJoiningByCode
                      ? 'bg-gradient-to-b from-[#29231F] to-[#171412] hover:from-[#342C26] hover:to-[#1C1917] border-[#D4B074]/85 hover:border-[#E5C68C] text-[#FAF7F2] shadow-[0_10px_22px_-12px_rgba(28,25,23,0.75),0_0_0_1px_rgba(212,176,116,0.22)] cursor-pointer'
                      : 'bg-[#292524]/75 border-[#D8CBB8] text-[#FAF7F2]/80 opacity-55 cursor-not-allowed'
                  }`}
                >
                  {isCodeReady && !isJoiningByCode && !prefersReducedMotion && (
                    <motion.span
                      key="ready-gold-sweep"
                      aria-hidden="true"
                      initial={{ x: '-120%', opacity: 0 }}
                      animate={{ x: '160%', opacity: [0, 0.55, 0] }}
                      transition={{ duration: 0.65, ease: SMOOTH_OUT_EASE }}
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-20 bg-gradient-to-r from-transparent via-[#F3D79B]/40 to-transparent"
                    />
                  )}
                  <LogIn
                    className={`w-3.5 h-3.5 shrink-0 transition-colors duration-150 ${
                      isCodeReady && !isJoiningByCode
                        ? 'text-[#E6C386]'
                        : 'text-[#FAF7F2]/75'
                    }`}
                  />
                  <span className="relative z-10">
                    {isJoiningByCode ? 'กำลังค้นหา...' : 'เข้าโต๊ะ'}
                  </span>
                </motion.button>

                {onJoinRoomAsIpadBoard && (
                  <motion.button
                    type="button"
                    disabled={isActionDisabled}
                    onClick={() => void handleQuickJoinAsIpadBoard()}
                    whileHover={
                      isActionDisabled || prefersReducedMotion
                        ? undefined
                        : { y: -1 }
                    }
                    whileTap={
                      isActionDisabled || prefersReducedMotion
                        ? undefined
                        : { scale: 0.97 }
                    }
                    transition={{ duration: 0.16, ease: SMOOTH_OUT_EASE }}
                    title="เข้าโหมดจอกลาง iPad โดยไม่นับเป็นที่นั่งผู้เล่น (เข้าได้แม้โต๊ะเต็มแล้ว)"
                    className={`flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08952] focus-visible:ring-offset-2 transition-[background-color,border-color,box-shadow,opacity] duration-150 ${
                      isCodeReady && !isJoiningByCode
                        ? 'bg-gradient-to-b from-[#FFFDF9] to-[#F7EFE0] hover:from-[#FAF2E3] hover:to-[#EFE1C6] border-[#C8A46B] hover:border-[#B08952] text-[#1C1917] shadow-[0_6px_16px_-10px_rgba(176,137,82,0.45)] cursor-pointer'
                        : 'bg-[#FAF7F2] border-[#E4D9C8] text-[#786A58] opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <Tablet
                      className={`w-3.5 h-3.5 shrink-0 transition-colors duration-150 ${
                        isCodeReady && !isJoiningByCode
                          ? 'text-[#9A7440]'
                          : 'text-[#A29380]'
                      }`}
                    />
                    <span>จอกลาง iPad</span>
                  </motion.button>
                )}
              </div>
            </form>
          </div>
        );
      })()}

      {/* Clean Editorial Category Underline Bar (Zero Outer Tray / Zero Boxes) */}
      <div className="flex items-end justify-between gap-4 border-b border-[#E8DFD1]">
        <div
          role="tablist"
          aria-label="กรองหมวดหมู่บอร์ดเกม"
          className="flex items-center gap-4 sm:gap-7 overflow-x-auto scrollbar-none max-w-full"
        >
          {CATEGORY_TABS.map((tab) => {
            const isActive = selectedCategory === tab.id;
            const count = categoryCounts[tab.id];
            return (
              <motion.button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                onClick={() => handleSelectCategory(tab.id)}
                className={`relative inline-flex items-baseline gap-1.5 px-0.5 py-2.5 text-[13px] sm:text-sm cursor-pointer whitespace-nowrap shrink-0 min-h-[44px] ${
                  isActive
                    ? 'font-bold text-[#1C1917]'
                    : 'font-medium text-[#7A6C5B] hover:text-[#1C1917]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    isActive ? 'text-[#9A7440] font-bold' : 'text-[#A29380]'
                  }`}
                >
                  {count}
                </span>

                {isActive && (
                  <motion.span
                    layoutId="catalog-category-underline"
                    transition={
                      prefersReducedMotion ? { duration: 0 } : TAB_PILL_SPRING
                    }
                    className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#B08952]"
                  />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Quiet Editorial Summary on Desktop */}
        <div className="hidden sm:flex items-center gap-2 pb-2.5 text-xs text-[#786A58] shrink-0">
          <span className="font-mono tabular-nums">
            {filteredGames.length} เกมในคลัง
          </span>
          {totalLiveRooms > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-emerald-700 font-mono tabular-nums">
                เปิดโต๊ะอยู่ {totalLiveRooms} ห้อง
              </span>
            </>
          )}
        </div>
      </div>

      {/* Directional Category Stage with Staggered Tabletop Card Deal */}
      <AnimatePresence mode="wait" custom={categoryDirection}>
        <motion.div
          key={selectedCategory}
          custom={categoryDirection}
          variants={panelVariants}
          initial="enter"
          animate="center"
          exit="exit"
          className="min-w-0"
        >
          {filteredGames.length === 0 ? (
            <div className="py-14 px-6 text-center bg-white border border-[#E8DFD1] rounded-2xl space-y-3">
              <p className="text-sm sm:text-base font-bold text-[#1C1917]">
                ไม่พบบอร์ดเกมในหมวดหมู่นี้
              </p>
              <button
                type="button"
                onClick={() => {
                  handleSelectCategory('all');
                  onResetFilter();
                }}
                className="px-4 py-2 text-xs font-bold text-[#FAF7F2] bg-[#1C1917] hover:bg-[#352E29] rounded-xl transition-colors cursor-pointer"
              >
                แสดงทุกหมวดหมู่
              </button>
            </div>
          ) : (
            <div className="space-y-8 sm:space-y-10">
              {/* Zone 1: Ready to Play Immediately */}
              {unlockedGames.length > 0 && (
                <section
                  aria-labelledby="catalog-unlocked-heading"
                  className="space-y-3.5 sm:space-y-4"
                >
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: SMOOTH_OUT_EASE }}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <div className="flex items-baseline gap-2 min-w-0">
                      <h2
                        id="catalog-unlocked-heading"
                        className="text-sm sm:text-base font-extrabold text-[#1C1917] tracking-tight"
                      >
                        พร้อมเปิดโต๊ะทันที
                      </h2>
                      <span
                        aria-hidden="true"
                        className="text-[#C8B9A3] text-xs"
                      >
                        ·
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#8C7454]">
                        {unlockedGames.length} เกม
                      </span>
                    </div>

                    {totalLiveRooms > 0 && (
                      <span className="sm:hidden text-[11px] font-semibold font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                        เปิดอยู่ {totalLiveRooms} ห้อง
                      </span>
                    )}
                  </motion.div>

                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 items-stretch">
                    {unlockedGames.map((game, idx) => renderCard(game, idx))}
                  </div>
                </section>
              )}

              {/* Zone 2: Pro & Ultra Exclusive Collection */}
              {lockedGames.length > 0 && (
                <section
                  aria-labelledby="catalog-exclusive-heading"
                  className={`space-y-3.5 sm:space-y-4 ${
                    unlockedGames.length > 0
                      ? 'pt-6 sm:pt-8 border-t border-[#E6DDD0]'
                      : ''
                  }`}
                >
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.22,
                      delay: prefersReducedMotion
                        ? 0
                        : Math.min(unlockedGames.length * 0.03, 0.14),
                      ease: SMOOTH_OUT_EASE,
                    }}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Crown className="w-4 h-4 text-[#B08952] shrink-0" />
                      <h2
                        id="catalog-exclusive-heading"
                        className="text-sm sm:text-base font-extrabold text-[#1C1917] tracking-tight truncate"
                      >
                        คอลเลกชันพิเศษ Pro &amp; Ultra
                      </h2>
                      <span
                        aria-hidden="true"
                        className="hidden sm:inline text-[#C8B9A3] text-xs"
                      >
                        ·
                      </span>
                      <span className="hidden sm:inline text-xs font-mono tabular-nums text-[#8C7454]">
                        {lockedGames.length} เกม
                      </span>
                    </div>

                    {onOpenUpgradeModal && (
                      <button
                        type="button"
                        onClick={onOpenUpgradeModal}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#9A7440] hover:text-[#1C1917] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>ดูสิทธิ์แพ็กเกจ</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </motion.div>

                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 items-stretch">
                    {lockedGames.map((game, idx) =>
                      renderCard(game, unlockedGames.length + idx)
                    )}
                  </div>
                </section>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Quick-Preview Sheet (Rules, Roles, Community & Dev Cover Config) */}
      <GameQuickPreviewModal
        game={previewGame}
        plugin={previewPlugin}
        liveRoomsCount={previewLiveCount}
        customCoverUrl={previewGame ? customCovers[previewGame.slug] : undefined}
        lockedInfo={
          previewPlugin ? lockedGamesMap?.[previewPlugin.slug] || null : null
        }
        onClose={() => setPreviewGame(null)}
        onEnterGame={onEnterGame}
        onLockedGameClick={onLockedGameClick}
        onOpenGameSubForum={onOpenGameSubForum}
        onSaveCustomCover={handleSaveCustomCover}
      />

      {/* Video Tutorial Modal (Triggered by 650ms long press or quick video button) */}
      <GameVideoTutorialModal
        isOpen={Boolean(videoTutorialGame)}
        game={videoTutorialGame}
        videoUrl={
          videoTutorialGame
            ? tutorialVideosMap?.[videoTutorialGame.slug] ||
              videoTutorialGame.tutorialVideoUrl
            : null
        }
        onClose={() => setVideoTutorialGame(null)}
        onEnterGame={(g) => {
          const plugin = getPluginBySlug(g.slug);
          if (!plugin) {
            setPreviewGame(g);
            return;
          }
          if (lockedGamesMap?.[plugin.slug] && onLockedGameClick) {
            onLockedGameClick(
              plugin.slug,
              lockedGamesMap[plugin.slug]!.requiredTierName
            );
            return;
          }
          onEnterGame(plugin.slug);
        }}
      />
    </div>
  );
};
