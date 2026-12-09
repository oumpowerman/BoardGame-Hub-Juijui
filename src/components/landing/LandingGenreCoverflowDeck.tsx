import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { CorePackageTierId } from '../../utils/packageEntitlement';
import {
  CoverflowViewportTier,
  EnrichedLandingGame,
  LandingGameCoverflowCard,
} from './LandingGameCoverflowCard';

interface LandingGenreCoverflowDeckProps {
  games: EnrichedLandingGame[];
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  activeGenreTitle: string;
  activeGenreStartIndex: number;
  activeGenreCount: number;
  viewportTier: CoverflowViewportTier;
  onStartFree: () => void;
  onSelectPaidTier: (tierId: Exclude<CorePackageTierId, 'plus'>) => void;
}

function getCircularOffset(
  idx: number,
  activeIndex: number,
  total: number
): number {
  if (total <= 1) return 0;
  if (total === 2) {
    if (idx === activeIndex) return 0;
    return activeIndex === 0 ? 1 : -1;
  }
  let diff = (idx - activeIndex + total) % total;
  if (diff > total / 2) {
    diff -= total;
  }
  return diff;
}

export const LandingGenreCoverflowDeck: React.FC<
  LandingGenreCoverflowDeckProps
> = ({
  games,
  activeIndex,
  onChangeIndex,
  activeGenreTitle,
  activeGenreStartIndex,
  activeGenreCount,
  onStartFree,
  onSelectPaidTier,
}) => {
  const [touchRevealedSlug, setTouchRevealedSlug] = useState<string | null>(
    null
  );
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageWidthPx, setStageWidthPx] = useState<number>(() =>
    typeof window !== 'undefined'
      ? Math.min(1216, Math.max(320, window.innerWidth - 32))
      : 1140
  );
  const prefersReducedMotion = useReducedMotion();
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setTouchRevealedSlug(null);
  }, [activeIndex]);

  // Continuously track real container width via ResizeObserver so 3D spread never overflows or miscalculates
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof window === 'undefined') return;

    const updateWidth = () => {
      const measured = el.clientWidth;
      if (measured > 0) {
        setStageWidthPx((prev) =>
          Math.abs(prev - measured) >= 2 ? measured : prev
        );
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth, { passive: true });
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const total = games.length;
  if (total === 0) return null;

  const safeActiveIndex = Math.max(0, Math.min(total - 1, activeIndex));

  const stepTo = (nextIdx: number) => {
    const normalized = ((nextIdx % total) + total) % total;
    setTouchRevealedSlug(null);
    onChangeIndex(normalized);
  };

  const handleStep = (delta: -1 | 1) => {
    stepTo(safeActiveIndex + delta);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleStep(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleStep(1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      handleStep(dx < 0 ? 1 : -1);
    }
  };

  const activeGame = games[safeActiveIndex]?.game;
  const activeTitleShort = activeGame
    ? activeGame.titleTh.split(' (')[0].split(' —')[0]
    : '';

  const safeGenreCount = Math.max(1, activeGenreCount);
  const localIndex = Math.max(
    0,
    Math.min(safeGenreCount - 1, safeActiveIndex - activeGenreStartIndex)
  );

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* Continuous Circular 3D Coverflow Stage with Measured Container Width */}
      <div
        ref={stageRef}
        role="region"
        aria-label={`คลังการ์ดบอร์ดเกม 3 มิติ หมวด${activeGenreTitle}`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{ perspective: '1200px' }}
        className="relative h-[475px] sm:h-[505px] lg:h-[515px] w-full min-w-0 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700/40 rounded-2xl"
      >
        {games.map((item, idx) => {
          const relOffset = getCircularOffset(idx, safeActiveIndex, total);
          // Windowed 3D Ring: keep ±2 visible + ±3/±4 staging wings so rapid spins never unmount exiting cards mid-fade
          if (total > 9 && Math.abs(relOffset) > 4) return null;

          return (
            <LandingGameCoverflowCard
              key={item.game.id}
              item={item}
              relOffset={relOffset}
              totalInDeck={total}
              stageWidthPx={stageWidthPx}
              isTouchColorRevealed={touchRevealedSlug === item.game.slug}
              onFocusCard={() => stepTo(idx)}
              onTouchRevealToggle={() =>
                setTouchRevealedSlug((prev) =>
                  prev === item.game.slug ? null : item.game.slug
                )
              }
              onStartFree={onStartFree}
              onSelectPaidTier={onSelectPaidTier}
            />
          );
        })}
      </div>

      {/* Prev / Genre-Scoped Pagination Dots / Next Controls */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="เลื่อนดูการ์ดเกมก่อนหน้า"
            className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg border border-stone-200 bg-white hover:border-stone-400 hover:bg-stone-50 text-stone-700 transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            role="tablist"
            aria-label={`ลำดับเกมในหมวด${activeGenreTitle}`}
            className="flex items-center gap-1"
          >
            {Array.from({ length: safeGenreCount }).map((_, k) => {
              const targetIdx = activeGenreStartIndex + k;
              const dotGame = games[targetIdx]?.game;
              if (!dotGame) return null;
              const selected = k === localIndex;
              const shortTitle = dotGame.titleTh
                .split(' (')[0]
                .split(' —')[0];
              return (
                <button
                  key={dotGame.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`${activeGenreTitle} เกมที่ ${k + 1}: ${shortTitle}`}
                  title={shortTitle}
                  onClick={() => stepTo(targetIdx)}
                  className="inline-flex items-center justify-center min-w-[28px] min-h-[36px] px-1 cursor-pointer group"
                >
                  <span
                    className={`h-2 rounded-full transition-[width,background-color] ${
                      prefersReducedMotion ? 'duration-0' : 'duration-200'
                    } ${
                      selected
                        ? 'w-6 bg-amber-800'
                        : 'w-2 bg-stone-300 group-hover:bg-stone-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="เลื่อนดูการ์ดเกมถัดไป"
            className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg border border-stone-200 bg-white hover:border-stone-400 hover:bg-stone-50 text-stone-700 transition-colors cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Quiet Overall Tabular Readout */}
        <p className="text-xs text-stone-500 font-medium tabular-nums text-center px-3 py-1 rounded-full bg-[#FDFBF7]/90">
          <span className="font-mono font-semibold text-amber-800">
            {String(safeActiveIndex + 1).padStart(2, '0')} /{' '}
            {String(total).padStart(2, '0')}
          </span>
          <span aria-hidden="true" className="mx-2 text-stone-300">
            ·
          </span>
          <span className="text-slate-800 font-semibold">
            {activeTitleShort}
          </span>
          <span className="hidden sm:inline text-stone-400">
            {' '}
            ({activeGenreTitle})
          </span>
        </p>
      </div>
    </div>
  );
};
