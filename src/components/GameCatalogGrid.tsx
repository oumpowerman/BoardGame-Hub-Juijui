import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Crown, ArrowUpRight } from 'lucide-react';
import { BoardGame, GameCategoryId } from '../types/boardgame';
import { getPluginBySlug, PlayableGameSlug } from '../config/gameRegistry';
import { GameCatalogCard } from './GameCatalogCard';
import { GameQuickPreviewModal } from './GameQuickPreviewModal';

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
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [[selectedCategory, categoryDirection], setCategoryState] = useState<
    [GameCategoryId, number]
  >(['all', 1]);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [customCovers, setCustomCovers] = useState<Record<string, string>>({});
  const [previewGame, setPreviewGame] = useState<BoardGame | null>(null);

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
        onImageError={() =>
          setImgErrors((prev) => ({ ...prev, [game.id]: true }))
        }
        onEnterGame={onEnterGame}
        onLockedGameClick={onLockedGameClick}
        onOpenPreview={setPreviewGame}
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
    </div>
  );
};
