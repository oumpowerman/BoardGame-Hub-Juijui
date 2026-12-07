import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Dices,
  Lock,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { BOARD_GAMES } from '../../data/seedData';
import { BoardGame } from '../../types/boardgame';
import { PLAYABLE_GAME_SLUGS, PlayableGameSlug } from '../../config/gameSlugs';
import { PricingTierCard } from '../../firebase/commercialService';
import {
  CorePackageTierId,
  normalizeCoreTierId,
} from '../../utils/packageEntitlement';
import { BaseModal } from '../ui/BaseModal';
import { TierCrestSvg } from './PricingSvgPrimitives';
import { computePerPersonCostLabel } from './PricingComparisonMatrix';

interface TierUnlockedGamesModalProps {
  isOpen: boolean;
  tiers: PricingTierCard[];
  activeTierId: string;
  onSelectTierTab: (tierId: string) => void;
  onClose: () => void;
  onChooseTierForCheckout: (tier: PricingTierCard) => void;
}

interface TierModalTheme {
  accentBar: string;
  headerBg: string;
  panelBorder: string;
  tabGradient: string;
  ctaBtn: string;
}

const TIER_MODAL_THEMES: Record<CorePackageTierId, TierModalTheme> = {
  plus: {
    accentBar: 'bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500',
    headerBg: 'bg-gradient-to-r from-emerald-50 via-teal-50/80 to-white',
    panelBorder: 'border-emerald-200',
    tabGradient: 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-sm',
    ctaBtn:
      'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm',
  },
  pro: {
    accentBar: 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-400',
    headerBg: 'bg-gradient-to-r from-amber-50 via-orange-50/80 to-white',
    panelBorder: 'border-amber-300/90',
    tabGradient: 'bg-gradient-to-r from-amber-600 to-orange-600 shadow-sm',
    ctaBtn:
      'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white shadow-sm',
  },
  ultra: {
    accentBar: 'bg-gradient-to-r from-rose-500 via-amber-500 to-violet-500',
    headerBg: 'bg-gradient-to-r from-rose-50 via-amber-50/85 to-violet-50/60',
    panelBorder: 'border-rose-200',
    tabGradient:
      'bg-gradient-to-r from-rose-600 via-amber-600 to-orange-500 shadow-sm',
    ctaBtn:
      'bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white shadow-sm',
  },
  enterprise: {
    accentBar: 'bg-gradient-to-r from-indigo-500 via-sky-500 to-amber-400',
    headerBg: 'bg-gradient-to-r from-indigo-50 via-sky-50/80 to-amber-50/40',
    panelBorder: 'border-indigo-200',
    tabGradient: 'bg-gradient-to-r from-indigo-600 to-sky-600 shadow-sm',
    ctaBtn:
      'bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white shadow-sm',
  },
};

interface CategoryCardStyle {
  surface: string;
  categoryText: string;
  fallbackBg: string;
}

const CATEGORY_CARD_STYLES: Record<BoardGame['categoryId'], CategoryCardStyle> = {
  'social-deduction': {
    surface: 'bg-gradient-to-r from-rose-50/75 to-white border-rose-200/85',
    categoryText: 'text-rose-700',
    fallbackBg: 'bg-rose-100 text-rose-700',
  },
  bluffing: {
    surface: 'bg-gradient-to-r from-violet-50/75 to-white border-violet-200/85',
    categoryText: 'text-violet-700',
    fallbackBg: 'bg-violet-100 text-violet-700',
  },
  strategy: {
    surface: 'bg-gradient-to-r from-sky-50/75 to-white border-sky-200/85',
    categoryText: 'text-sky-700',
    fallbackBg: 'bg-sky-100 text-sky-700',
  },
  party: {
    surface: 'bg-gradient-to-r from-amber-50/80 to-white border-amber-200/90',
    categoryText: 'text-amber-800',
    fallbackBg: 'bg-amber-100 text-amber-800',
  },
};

const TOTAL_GAMES = PLAYABLE_GAME_SLUGS.length;

function isGameUnlockedInTier(
  slug: string,
  tier: PricingTierCard | undefined
): boolean {
  if (!tier) return false;
  if (tier.allowAllGames) return true;
  return (tier.allowedGames || []).includes(slug);
}

export const TierUnlockedGamesModal: React.FC<TierUnlockedGamesModalProps> = ({
  isOpen,
  tiers,
  activeTierId,
  onSelectTierTab,
  onClose,
  onChooseTierForCheckout,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeTier = useMemo(
    () => tiers.find((t) => t.id === activeTierId) || tiers[0],
    [tiers, activeTierId]
  );

  const coreId: CorePackageTierId = activeTier
    ? normalizeCoreTierId(activeTier.id)
    : 'plus';
  const theme = TIER_MODAL_THEMES[coreId];
  const isFree = coreId === 'plus';

  const { unlockedGames, lockedGames } = useMemo(() => {
    const unlocked: BoardGame[] = [];
    const locked: BoardGame[] = [];

    for (const game of BOARD_GAMES) {
      if (isGameUnlockedInTier(game.slug, activeTier)) {
        unlocked.push(game);
      } else {
        locked.push(game);
      }
    }
    return { unlockedGames: unlocked, lockedGames: locked };
  }, [activeTier]);

  const unlockedCount = unlockedGames.length;
  const splitCostLabel = activeTier ? computePerPersonCostLabel(activeTier) : '';

  const getMinUnlockTier = (slug: PlayableGameSlug): PricingTierCard | undefined => {
    for (const t of tiers) {
      if (isGameUnlockedInTier(slug, t)) return t;
    }
    return tiers[1];
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="sm:max-w-3xl"
      accentBarClass={theme.accentBar}
      headerClassName={theme.headerBg}
      panelBorderClass={theme.panelBorder}
      headerLeading={
        <TierCrestSvg
          tierId={coreId}
          isActive={true}
          isRecommended={coreId === 'ultra'}
        />
      }
      title={
        activeTier
          ? `${activeTier.name} · ${unlockedCount}/${TOTAL_GAMES} เกม`
          : 'คลังบอร์ดเกม'
      }
      subtitle={
        activeTier
          ? `${activeTier.priceLabel} · ${activeTier.maxSeats} ที่นั่ง · ${splitCostLabel}`
          : undefined
      }
      footer={
        activeTier ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-stone-600 hover:text-slate-900 hover:bg-stone-100 cursor-pointer whitespace-nowrap"
            >
              ปิด
            </button>
            <button
              type="button"
              onClick={() => onChooseTierForCheckout(activeTier)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${theme.ctaBtn}`}
            >
              <span>
                {isFree ? 'เริ่มเล่นฟรี' : `เลือก ${activeTier.name}`}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {/* 4-Tier Colorful Quick Switcher */}
        <div
          role="tablist"
          aria-label="สลับแพ็กเกจ"
          className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white/90 border border-stone-200/90 shadow-xs"
        >
          {tiers.map((tier) => {
            const tierCoreId = normalizeCoreTierId(tier.id);
            const tierTheme = TIER_MODAL_THEMES[tierCoreId];
            const selected = tier.id === activeTier?.id;
            const count = tier.allowAllGames
              ? TOTAL_GAMES
              : PLAYABLE_GAME_SLUGS.filter((s) =>
                  (tier.allowedGames || []).includes(s)
                ).length;

            return (
              <button
                key={`modal-tab-${tier.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectTierTab(tier.id)}
                className={`relative py-2 px-1.5 sm:px-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer min-h-[40px] ${
                  selected
                    ? 'text-white'
                    : 'text-stone-600 hover:text-slate-900'
                }`}
              >
                {selected &&
                  (prefersReducedMotion ? (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-0 rounded-xl ${tierTheme.tabGradient}`}
                    />
                  ) : (
                    <motion.span
                      layoutId="tier-games-modal-tab"
                      transition={{
                        type: 'spring',
                        stiffness: 400,
                        damping: 32,
                      }}
                      aria-hidden="true"
                      className={`absolute inset-0 rounded-xl ${tierTheme.tabGradient}`}
                    />
                  ))}
                <span className="relative z-10 inline-flex items-center justify-center gap-1">
                  <span>{tier.name}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      selected ? 'text-white/90' : 'text-stone-400'
                    }`}
                  >
                    {count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Unlocked Games Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              เล่นได้ทันที ({unlockedGames.length})
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {unlockedGames.map((game) => {
              const showFallback = failedImages[game.id] || !game.coverImage;
              const catStyle = CATEGORY_CARD_STYLES[game.categoryId];

              return (
                <div
                  key={`unlocked-${game.id}`}
                  className={`flex items-center gap-3 p-2.5 rounded-xl border shadow-2xs ${catStyle.surface}`}
                >
                  <div className="w-14 h-12 rounded-lg overflow-hidden bg-stone-100 shrink-0 border border-white/80 shadow-2xs">
                    {!showFallback ? (
                      <img
                        src={game.coverImage}
                        alt={game.titleTh}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [game.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className={`w-full h-full flex items-center justify-center ${catStyle.fallbackBg}`}
                      >
                        <Dices className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                      {game.titleTh}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-stone-600 truncate tabular-nums">
                      <span className={`font-semibold ${catStyle.categoryText}`}>
                        {game.categoryLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {game.minPlayers}–{game.maxPlayers} คน
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{game.durationMinutes} น.</span>
                    </div>
                  </div>

                  <CheckCircle2
                    aria-hidden="true"
                    className="w-4 h-4 text-emerald-600 shrink-0 mr-0.5"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Locked Games Preview */}
        {lockedGames.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-stone-200/80">
            <div className="text-xs font-bold text-stone-500 inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>อัปเกรดเพิ่ม ({lockedGames.length})</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {lockedGames.map((game) => {
                const showFallback = failedImages[game.id] || !game.coverImage;
                const reqTier = getMinUnlockTier(game.slug as PlayableGameSlug);
                const reqTierName = reqTier?.name || 'Pro';

                return (
                  <button
                    key={`locked-${game.id}`}
                    type="button"
                    onClick={() => reqTier && onSelectTierTab(reqTier.id)}
                    className="flex items-center gap-3 p-2 rounded-xl bg-stone-100/80 hover:bg-amber-50/70 border border-stone-200/80 hover:border-amber-300/80 text-left cursor-pointer"
                  >
                    <div className="w-12 h-10 rounded-lg overflow-hidden bg-stone-200 shrink-0 grayscale opacity-75">
                      {!showFallback ? (
                        <img
                          src={game.coverImage}
                          alt={game.titleTh}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [game.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-stone-200">
                          <Dices className="w-4 h-4 text-stone-500" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-stone-700 truncate">
                        {game.titleTh}
                      </div>
                      <div className="text-[11px] font-medium text-amber-800 truncate mt-0.5">
                        {game.categoryLabel} · ใช้ {reqTierName}
                      </div>
                    </div>

                    <Lock
                      aria-hidden="true"
                      className="w-3.5 h-3.5 text-stone-400 shrink-0 mr-1"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </BaseModal>
  );
};
