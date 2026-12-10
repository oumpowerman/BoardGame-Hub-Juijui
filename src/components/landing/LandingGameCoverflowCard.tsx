import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Crown,
  Dices,
  Lock,
  Users,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { CorePackageTierId } from '../../utils/packageEntitlement';
import { BoardGame } from '../../types/boardgame';

export type CoverflowViewportTier = 'mobile' | 'tablet' | 'desktop';

export interface EnrichedLandingGame {
  game: BoardGame;
  minTierId: CorePackageTierId;
  minTierName: string;
}

interface LandingGameCoverflowCardProps {
  item: EnrichedLandingGame;
  relOffset: number;
  totalInDeck: number;
  stageWidthPx: number;
  isTouchColorRevealed: boolean;
  onFocusCard: () => void;
  onTouchRevealToggle: () => void;
  onStartFree: () => void;
  onSelectPaidTier: (tierId: Exclude<CorePackageTierId, 'plus'>) => void;
}

interface TierStampStyle {
  label: string;
  wrapperClass: string;
  icon: 'free' | 'pro' | 'crown';
}

const TIER_STAMP_CONFIG: Record<CorePackageTierId, TierStampStyle> = {
  plus: {
    label: 'เล่นฟรี · PLUS',
    wrapperClass:
      'border-emerald-700/80 bg-emerald-50/95 text-emerald-900 shadow-xs',
    icon: 'free',
  },
  pro: {
    label: 'PRO',
    wrapperClass:
      'border-amber-700/85 bg-amber-50/95 text-amber-950 shadow-xs',
    icon: 'pro',
  },
  ultra: {
    label: 'ULTRA',
    wrapperClass:
      'border-orange-700/85 bg-orange-50/95 text-orange-950 shadow-xs',
    icon: 'crown',
  },
  enterprise: {
    label: 'ENTERPRISE',
    wrapperClass:
      'border-slate-800/85 bg-slate-900/95 text-amber-200 shadow-xs',
    icon: 'crown',
  },
};

export function resolveCardWidthPx(stageWidthPx: number): number {
  if (stageWidthPx < 540) return 276;
  if (stageWidthPx < 880) return 316;
  return 344;
}

function computeCoverflowTransform(
  relOffset: number,
  totalInDeck: number,
  stageWidthPx: number,
  cardWidthPx: number
): {
  x: number;
  scale: number;
  rotateY: number;
  opacity: number;
  zIndex: number;
  isVisible: boolean;
} {
  const abs = Math.abs(relOffset);
  const sign = Math.sign(relOffset);
  const safeStageWidth = Math.max(320, stageWidthPx);
  const halfStage = safeStageWidth / 2;

  // Guarantee outer card edge stays inside measured container width
  const maxSafeOffset = Math.max(
    115,
    Math.floor(halfStage - cardWidthPx * 0.4 - 14)
  );
  const showOuterWing = safeStageWidth >= 720 && totalInDeck >= 5;

  const step2X = showOuterWing ? Math.min(430, maxSafeOffset) : maxSafeOffset;
  const step1X = showOuterWing
    ? Math.min(254, Math.round(step2X * 0.58))
    : Math.min(182, maxSafeOffset);
  const parkX = (showOuterWing ? step2X : step1X) + 90;

  if (relOffset === 0) {
    return {
      x: 0,
      scale: safeStageWidth < 540 ? 1 : 1.04,
      rotateY: 0,
      opacity: 1,
      zIndex: 30,
      isVisible: true,
    };
  }

  if (abs === 1) {
    return {
      x: sign * step1X,
      scale: safeStageWidth < 540 ? 0.85 : 0.88,
      rotateY: -sign * (safeStageWidth < 540 ? 12 : 16),
      opacity: safeStageWidth < 540 ? 0.72 : 0.86,
      zIndex: 20,
      isVisible: true,
    };
  }

  if (abs === 2 && showOuterWing) {
    return {
      x: sign * step2X,
      scale: 0.76,
      rotateY: -sign * 22,
      opacity: 0.46,
      zIndex: 10,
      isVisible: true,
    };
  }

  // Staging wing (|relOffset| >= 3): parked cleanly on its own side
  return {
    x: sign * parkX,
    scale: 0.68,
    rotateY: -sign * 24,
    opacity: 0,
    zIndex: 1,
    isVisible: false,
  };
}

export const LandingGameCoverflowCard: React.FC<
  LandingGameCoverflowCardProps
> = ({
  item,
  relOffset,
  totalInDeck,
  stageWidthPx,
  isTouchColorRevealed,
  onFocusCard,
  onTouchRevealToggle,
  onStartFree,
  onSelectPaidTier,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const prevOffsetRef = useRef<number>(relOffset);

  const { game, minTierId, minTierName } = item;
  const isCentered = relOffset === 0;
  const isFree = minTierId === 'plus';
  const stamp = TIER_STAMP_CONFIG[minTierId];

  const cardWidthPx = resolveCardWidthPx(stageWidthPx);
  const { x, scale, rotateY, opacity, zIndex, isVisible } =
    computeCoverflowTransform(
      relOffset,
      totalInDeck,
      stageWidthPx,
      cardWidthPx
    );

  // Detect if card wrapped across rear boundary so it never springs across the stage
  const deltaOffset = Math.abs(relOffset - prevOffsetRef.current);
  const wrappedAcrossBack =
    deltaOffset > 3 ||
    (Math.sign(relOffset) !== Math.sign(prevOffsetRef.current) &&
      Math.abs(relOffset) >= 2 &&
      Math.abs(prevOffsetRef.current) >= 2);

  useEffect(() => {
    prevOffsetRef.current = relOffset;
  }, [relOffset]);

  const handleCardSurfaceClick = () => {
    if (!isCentered) {
      onFocusCard();
      return;
    }
    if (!isFree) {
      onTouchRevealToggle();
    }
  };

  const handleActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isCentered) {
      onFocusCard();
      return;
    }
    if (isFree) {
      onStartFree();
    } else {
      onSelectPaidTier(minTierId);
    }
  };

  return (
    <motion.article
      initial={{
        x,
        scale,
        rotateY: prefersReducedMotion ? 0 : rotateY,
        opacity: 0,
      }}
      animate={{
        x,
        scale: prefersReducedMotion ? (isCentered ? 1 : 0.9) : scale,
        rotateY: prefersReducedMotion ? 0 : rotateY,
        opacity: isVisible ? opacity : 0,
      }}
      transition={
        prefersReducedMotion || wrappedAcrossBack
          ? { duration: 0 }
          : {
              type: 'spring',
              stiffness: 310,
              damping: 30,
              mass: 0.85,
            }
      }
      style={{
        width: `${cardWidthPx}px`,
        marginLeft: `${-Math.round(cardWidthPx / 2)}px`,
        zIndex,
        pointerEvents: isVisible ? 'auto' : 'none',
      }}
      aria-hidden={!isVisible}
      onClick={handleCardSurfaceClick}
      className="absolute left-1/2 top-5 will-change-transform select-none"
    >
      <div
        className={`group flex flex-col rounded-2xl overflow-hidden border transition-colors duration-200 ${
          isCentered
            ? isFree
              ? 'bg-white border-amber-700/50 shadow-xl'
              : 'bg-[#F3EFE6] hover:bg-white border-stone-300/95 hover:border-amber-700/45 shadow-xl'
            : isFree
            ? 'bg-white border-stone-200/90 shadow-md cursor-pointer hover:border-amber-700/40'
            : 'bg-[#EFECE4] hover:bg-[#F7F4EC] border-stone-200/85 shadow-sm cursor-pointer'
        }`}
      >
        {/* Artwork + Diagonal Box-Seal Stamp */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-200 shrink-0">
          {!imgFailed && game.coverImage ? (
            <img
              src={game.coverImage}
              alt={`${game.titleTh} (${game.titleEn})`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover transition-opacity duration-200 ${
                isFree || isTouchColorRevealed
                  ? 'grayscale-0 opacity-100'
                  : 'grayscale opacity-75 group-hover:grayscale-0 group-hover:opacity-100'
              }`}
            />
          ) : (
            <div
              className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-50 to-stone-200/80 text-stone-600 px-4 text-center ${
                isFree || isTouchColorRevealed
                  ? 'opacity-100'
                  : 'opacity-75 grayscale group-hover:grayscale-0 group-hover:opacity-100'
              }`}
            >
              <Dices className="w-8 h-8 text-amber-800/70 mb-2" />
              <span className="text-xs font-semibold tracking-wide uppercase text-stone-700">
                {game.titleEn}
              </span>
            </div>
          )}

          {/* Subtle gradient scrim for crisp badge legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-slate-950/35 to-transparent"
          />

          {/* Authentic Board-Game Tier Stamp */}
          <div
            className={`absolute top-3 right-3 px-2.5 py-1 rounded-md border-2 -rotate-3 font-mono text-[11px] font-extrabold tracking-[0.08em] uppercase inline-flex items-center gap-1 select-none ${stamp.wrapperClass}`}
          >
            {stamp.icon === 'free' && (
              <CheckCircle2 className="w-3 h-3 shrink-0" />
            )}
            {stamp.icon === 'pro' && <Lock className="w-3 h-3 shrink-0" />}
            {stamp.icon === 'crown' && <Crown className="w-3 h-3 shrink-0" />}
            <span>{stamp.label}</span>
          </div>
        </div>

        {/* Card Copy Body with Locked Line Heights */}
        <div className="flex-1 flex flex-col p-4 sm:p-5">
          <div
            className={`flex items-center gap-2 text-xs font-medium mb-2 whitespace-nowrap overflow-hidden ${
              isFree || isTouchColorRevealed
                ? 'text-stone-500'
                : 'text-stone-400 group-hover:text-stone-500'
            }`}
          >
            <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
              <Users className="w-3.5 h-3.5 text-stone-400" />
              {game.minPlayers}–{game.maxPlayers} คน
            </span>
            <span aria-hidden="true" className="text-stone-300 shrink-0">
              ·
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
              <Clock className="w-3.5 h-3.5 text-stone-400" />
              {game.durationMinutes} นาที
            </span>
            <span aria-hidden="true" className="text-stone-300 shrink-0">
              ·
            </span>
            <span className="truncate min-w-0">{game.difficulty}</span>
          </div>

          <h4
            className={`text-base font-extrabold leading-snug line-clamp-1 ${
              isFree || isTouchColorRevealed
                ? 'text-slate-900'
                : 'text-slate-700 group-hover:text-slate-900'
            }`}
          >
            {game.titleTh}
          </h4>
          <p
            className={`text-xs font-medium mt-0.5 truncate ${
              isFree || isTouchColorRevealed
                ? 'text-stone-500'
                : 'text-stone-400 group-hover:text-stone-500'
            }`}
          >
            {game.titleEn} · {game.categoryLabel}
          </p>

          <p
            className={`text-xs sm:text-sm leading-relaxed mt-2.5 line-clamp-2 h-[2.75rem] ${
              isFree || isTouchColorRevealed
                ? 'text-stone-600'
                : 'text-stone-500 group-hover:text-stone-600'
            }`}
          >
            {game.shortSummary}
          </p>

          <div className="mt-4 pt-3 border-t border-stone-200/80 flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-semibold truncate ${
                isFree
                  ? 'text-emerald-800'
                  : 'text-stone-500 group-hover:text-amber-900'
              }`}
            >
              {isFree ? 'เปิดห้องเล่นฟรีได้เลย' : `แพ็กเกจ ${minTierName}`}
            </span>

            <button
              type="button"
              tabIndex={isCentered ? 0 : -1}
              onClick={handleActionClick}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isFree
                  ? 'bg-amber-800 hover:bg-amber-900 text-white'
                  : isCentered
                  ? 'bg-slate-800/85 group-hover:bg-amber-800 text-white'
                  : 'text-stone-600 bg-stone-200/70'
              }`}
            >
              <span>{isFree ? 'เล่นฟรีทันที' : `ปลดล็อก ${minTierName}`}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
};
