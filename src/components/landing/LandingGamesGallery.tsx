import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { BOARD_GAMES } from '../../data/seedData';
import { PlayableGameSlug } from '../../config/gameSlugs';
import { CommercialConfigDoc } from '../../firebase/commercialService';
import {
  CorePackageTierId,
  getMinimumUnlockTierForGame,
  normalizeCoreTierId,
} from '../../utils/packageEntitlement';
import { GameCategoryId } from '../../types/boardgame';
import { CountUpNumber, ScrollReveal } from './LandingMotionPrimitives';
import {
  CoverflowViewportTier,
  EnrichedLandingGame,
} from './LandingGameCoverflowCard';
import { LandingGenreCoverflowDeck } from './LandingGenreCoverflowDeck';

interface LandingGamesGalleryProps {
  config: CommercialConfigDoc;
  onStartFree: () => void;
  onSelectPaidTier: (tierId: Exclude<CorePackageTierId, 'plus'>) => void;
}

type GenreId = Exclude<GameCategoryId, 'all'>;

interface GenreSectionDef {
  id: GenreId;
  title: string;
  activeBgClass: string;
  activeTextClass: string;
  countActiveClass: string;
}

interface GenreRangeMeta extends GenreSectionDef {
  startIndex: number;
  count: number;
}

const GENRE_SECTION_DEFS: GenreSectionDef[] = [
  {
    id: 'bluffing',
    title: 'บลัฟฟ์',
    activeBgClass: 'bg-rose-50 border-rose-200',
    activeTextClass: 'text-rose-900',
    countActiveClass: 'text-rose-600',
  },
  {
    id: 'social-deduction',
    title: 'สืบสวน',
    activeBgClass: 'bg-indigo-50 border-indigo-200',
    activeTextClass: 'text-indigo-900',
    countActiveClass: 'text-indigo-600',
  },
  {
    id: 'party',
    title: 'ปาร์ตี้',
    activeBgClass: 'bg-orange-50 border-orange-200',
    activeTextClass: 'text-orange-900',
    countActiveClass: 'text-orange-600',
  },
  {
    id: 'strategy',
    title: 'กลยุทธ์',
    activeBgClass: 'bg-emerald-50 border-emerald-200',
    activeTextClass: 'text-emerald-900',
    countActiveClass: 'text-emerald-600',
  },
];

function detectViewportTier(): CoverflowViewportTier {
  if (typeof window === 'undefined' || !window.matchMedia) return 'desktop';
  if (window.matchMedia('(max-width: 639px)').matches) return 'mobile';
  if (window.matchMedia('(max-width: 1023px)').matches) return 'tablet';
  return 'desktop';
}

function computeCircularSpinDelta(
  fromIndex: number,
  toIndex: number,
  total: number
): number {
  if (total <= 1 || fromIndex === toIndex) return 0;
  let diff = (((toIndex - fromIndex) % total) + total) % total;
  if (diff > total / 2) {
    diff -= total;
  } else if (diff === total / 2 && toIndex < fromIndex) {
    // Exact half-ring tie-breaker follows left-to-right tab order
    diff = -diff;
  }
  return diff;
}

export const LandingGamesGallery: React.FC<LandingGamesGalleryProps> = ({
  config,
  onStartFree,
  onSelectPaidTier,
}) => {
  const [viewportTier, setViewportTier] = useState<CoverflowViewportTier>(
    detectViewportTier
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [spinTargetIndex, setSpinTargetIndex] = useState<number | null>(null);
  const activeIndexRef = useRef(0);
  const spinTimerRef = useRef<number | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const cancelSpin = useCallback(() => {
    if (spinTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(spinTimerRef.current);
    }
    spinTimerRef.current = null;
  }, []);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    return () => cancelSpin();
  }, [cancelSpin]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mqMobile = window.matchMedia('(max-width: 639px)');
    const mqTablet = window.matchMedia('(max-width: 1023px)');
    const sync = () => setViewportTier(detectViewportTier());
    sync();
    mqMobile.addEventListener('change', sync);
    mqTablet.addEventListener('change', sync);
    return () => {
      mqMobile.removeEventListener('change', sync);
      mqTablet.removeEventListener('change', sync);
    };
  }, []);

  const enrichedGames: EnrichedLandingGame[] = useMemo(() => {
    return BOARD_GAMES.map((game) => {
      const minTier = getMinimumUnlockTierForGame(
        game.slug as PlayableGameSlug,
        config
      );
      const minTierId = minTier ? normalizeCoreTierId(minTier.id) : 'plus';
      return {
        game,
        minTierId,
        minTierName: minTier ? minTier.name : 'Plus',
      };
    });
  }, [config]);

  const { orderedGames, genreRanges } = useMemo(() => {
    const flat: EnrichedLandingGame[] = [];
    const ranges: GenreRangeMeta[] = [];

    for (const def of GENRE_SECTION_DEFS) {
      const bucket = enrichedGames.filter(
        (item) => item.game.categoryId === def.id
      );
      if (bucket.length === 0) continue;
      ranges.push({
        ...def,
        startIndex: flat.length,
        count: bucket.length,
      });
      flat.push(...bucket);
    }

    return { orderedGames: flat, genreRanges: ranges };
  }, [enrichedGames]);

  useEffect(() => {
    if (orderedGames.length > 0 && activeIndex >= orderedGames.length) {
      cancelSpin();
      setSpinTargetIndex(null);
      setActiveIndex(0);
    }
  }, [activeIndex, cancelSpin, orderedGames.length]);

  const animateToIndex = useCallback(
    (rawTargetIndex: number) => {
      const total = orderedGames.length;
      if (total === 0) return;

      const targetIndex = ((rawTargetIndex % total) + total) % total;
      cancelSpin();

      const currentIndex = Math.max(
        0,
        Math.min(total - 1, activeIndexRef.current)
      );
      const delta = computeCircularSpinDelta(currentIndex, targetIndex, total);

      if (delta === 0) {
        setSpinTargetIndex(null);
        return;
      }

      if (prefersReducedMotion || Math.abs(delta) === 1 || typeof window === 'undefined') {
        setSpinTargetIndex(null);
        activeIndexRef.current = targetIndex;
        setActiveIndex(targetIndex);
        return;
      }

      const direction = delta > 0 ? 1 : -1;
      const totalSteps = Math.abs(delta);
      const stepMs = totalSteps >= 5 ? 72 : totalSteps >= 4 ? 76 : 84;

      setSpinTargetIndex(targetIndex);

      let completed = 0;
      const runTick = () => {
        completed += 1;
        const nextIdx =
          (((activeIndexRef.current + direction) % total) + total) % total;
        activeIndexRef.current = nextIdx;
        setActiveIndex(nextIdx);

        if (completed >= totalSteps || nextIdx === targetIndex) {
          spinTimerRef.current = null;
          setSpinTargetIndex(null);
          return;
        }

        spinTimerRef.current = window.setTimeout(runTick, stepMs);
      };

      // Fire step 1 immediately for zero-latency tactile response
      runTick();
    },
    [cancelSpin, orderedGames.length, prefersReducedMotion]
  );

  const safeIndex =
    orderedGames.length > 0
      ? Math.max(0, Math.min(orderedGames.length - 1, activeIndex))
      : 0;
  const tabDisplayIndex =
    spinTargetIndex !== null && orderedGames.length > 0
      ? Math.max(0, Math.min(orderedGames.length - 1, spinTargetIndex))
      : safeIndex;
  const activeGenreId = orderedGames[tabDisplayIndex]?.game.categoryId as
    | GenreId
    | undefined;
  const activeGenreMeta =
    genreRanges.find((r) => r.id === activeGenreId) ?? genreRanges[0];

  const handleSelectGenreTab = (genreId: GenreId) => {
    const targetRange = genreRanges.find((r) => r.id === genreId);
    if (!targetRange) return;
    animateToIndex(targetRange.startIndex);
  };

  return (
    <section
      id="games"
      className="py-16 sm:py-24 border-t border-stone-200/80 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Header + Centered Auto-Syncing 4-Genre Tab Strip */}
        <ScrollReveal
          yOffset={18}
          className="pointer-events-auto max-w-3xl mx-auto flex flex-col items-center text-center gap-6 mb-10 sm:mb-12 px-6 py-7 sm:px-10 rounded-3xl bg-[#FDFBF7]/94 backdrop-blur-md border border-stone-200/75 shadow-[0_0_64px_18px_rgba(255,252,245,0.9)]"
        >
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold text-rose-600 mb-2">
              คลังเกมภาษาไทย · พร้อมเล่นสดครบ {BOARD_GAMES.length} เกม
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              คลัง{' '}
              <CountUpNumber
                to={BOARD_GAMES.length}
                durationMs={750}
                className="font-mono text-orange-600"
              />{' '}
              บอร์ดเกมภาษาไทย พร้อมเล่นสดทั้งวง
            </h2>
            <p className="text-stone-600 text-sm sm:text-base mt-3 leading-relaxed">
              เลื่อนดูการ์ด 3 มิติต่อเนื่องครบทุกแนวเกม หรือกดแท็บหมวดด้านล่างเพื่อข้ามไปหมวดที่ชอบได้ทันที
            </p>
          </div>

          {/* Centered Single-Row Equal-Feel 4-Genre Tab Bar (Auto-Synced with Active Coverflow Card) */}
          <div className="w-full flex justify-center">
            <div
              role="tablist"
              aria-label="เลือกแนวบอร์ดเกม"
              className="inline-flex items-center gap-1.5 overflow-x-auto max-w-full p-1.5 rounded-2xl bg-white/95 border border-stone-200/90 shadow-2xs"
            >
              {genreRanges.map((sec) => {
                const selected = activeGenreMeta?.id === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => handleSelectGenreTab(sec.id)}
                    className={`relative px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                      selected
                        ? sec.activeTextClass
                        : 'text-stone-600 hover:text-slate-900'
                    }`}
                  >
                    {selected &&
                      (prefersReducedMotion ? (
                        <span
                          aria-hidden="true"
                          className={`absolute inset-0 rounded-xl border shadow-2xs ${sec.activeBgClass}`}
                        />
                      ) : (
                        <motion.span
                          layoutId="landing-games-genre-tab-active"
                          transition={{
                            type: 'spring',
                            stiffness: 420,
                            damping: 34,
                          }}
                          aria-hidden="true"
                          className={`absolute inset-0 rounded-xl border shadow-2xs ${sec.activeBgClass}`}
                        />
                      ))}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <span>{sec.title}</span>
                      <span
                        className={`font-mono tabular-nums text-xs ${
                          selected ? sec.countActiveClass : 'text-stone-400'
                        }`}
                      >
                        {sec.count}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {/* Unified Circular 3D Coverflow Stage */}
        <div className="pointer-events-auto">
          {orderedGames.length === 0 ? (
            <div className="py-12 px-6 bg-white border border-stone-200 rounded-2xl text-center space-y-2">
              <Dices className="w-8 h-8 text-stone-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                ไม่พบบอร์ดเกมในคลัง
              </p>
            </div>
          ) : (
            <LandingGenreCoverflowDeck
              games={orderedGames}
              activeIndex={safeIndex}
              onChangeIndex={animateToIndex}
              activeGenreTitle={activeGenreMeta?.title || ''}
              activeGenreStartIndex={activeGenreMeta?.startIndex ?? 0}
              activeGenreCount={activeGenreMeta?.count ?? orderedGames.length}
              viewportTier={viewportTier}
              onStartFree={onStartFree}
              onSelectPaidTier={onSelectPaidTier}
            />
          )}
        </div>
      </div>
    </section>
  );
};
