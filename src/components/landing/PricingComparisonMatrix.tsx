import React, { useMemo, useState } from 'react';
import { ArrowRight, Eye } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { PLAYABLE_GAME_SLUGS } from '../../config/gameSlugs';
import { PricingTierCard } from '../../firebase/commercialService';
import {
  CorePackageTierId,
  normalizeCoreTierId,
} from '../../utils/packageEntitlement';
import {
  AnimatedPriceText,
  LANDING_EASE,
  ScrollReveal,
} from './LandingMotionPrimitives';
import {
  ComparisonFeatureKey,
  FeatureRowIconSvg,
  GameDeckMeterSvg,
  InclusionSealSvg,
  SeatTableGaugeSvg,
  TierCrestSvg,
} from './PricingSvgPrimitives';

export interface ComparisonRowItem {
  key: ComparisonFeatureKey;
  label: string;
  kind: 'seats' | 'games' | 'bool';
  values: Array<number | boolean>;
}

interface PricingComparisonMatrixProps {
  tiers: PricingTierCard[];
  comparisonRows: ComparisonRowItem[];
  onSelectTier: (tier: PricingTierCard) => void;
  onInspectTierGames: (tierId: string) => void;
}

const TOTAL_GAMES = PLAYABLE_GAME_SLUGS.length;

function getTierCtaLabel(coreId: CorePackageTierId, name: string): string {
  if (coreId === 'plus') return 'เริ่มเล่นฟรี';
  return `เลือก ${name}`;
}

function getTierAudienceShort(
  coreId: CorePackageTierId,
  tier: PricingTierCard
): string {
  switch (coreId) {
    case 'plus':
      return 'วงเพื่อนเริ่มต้น · เล่นฟรี';
    case 'pro':
      return 'เพิ่มเกมบลัฟและสืบสวน';
    case 'ultra':
      return 'คุ้มที่สุดสำหรับแก๊งใหญ่';
    case 'enterprise':
      return 'ร้านบอร์ดเกม & อีเวนต์';
  }
  return tier.badgeText || '';
}

export function computePerPersonCostLabel(tier: PricingTierCard): string {
  const coreId = normalizeCoreTierId(tier.id);
  if (coreId === 'plus') return 'ฟรี 0 ฿ / คน';
  const match = String(tier.priceLabel || '').match(/(\d[\d,]*)/);
  if (!match) return 'คุ้มค่าทั้งโต๊ะ';
  const totalBaht = Number(match[1].replace(/,/g, ''));
  const seats = Math.max(1, Number(tier.maxSeats) || 4);
  if (!Number.isFinite(totalBaht) || totalBaht <= 0) return 'ฟรี 0 ฿ / คน';
  const perPerson = Math.max(1, Math.round(totalBaht / seats));
  return `หารกัน ~${perPerson} ฿ / คน`;
}

export const PricingComparisonMatrix: React.FC<PricingComparisonMatrixProps> = ({
  tiers,
  comparisonRows,
  onSelectTier,
  onInspectTierGames,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const recommendedTierId = useMemo(() => {
    const rec = tiers.find(
      (t) => normalizeCoreTierId(t.id) === 'ultra' || Boolean(t.highlight)
    );
    return rec ? rec.id : tiers[0]?.id || 'ultra';
  }, [tiers]);

  const [hoveredTierId, setHoveredTierId] = useState<string | null>(null);
  const [hoveredRowKey, setHoveredRowKey] =
    useState<ComparisonFeatureKey | null>(null);

  const [mobileLeftId, setMobileLeftId] = useState<string>(
    () => tiers[0]?.id || 'plus'
  );
  const [mobileRightId, setMobileRightId] = useState<string>(
    () => recommendedTierId
  );

  const activeDesktopTierId = hoveredTierId ?? recommendedTierId;

  const mobileLeftTier = useMemo(
    () => tiers.find((t) => t.id === mobileLeftId) || tiers[0],
    [tiers, mobileLeftId]
  );
  const mobileRightTier = useMemo(
    () => tiers.find((t) => t.id === mobileRightId) || tiers[2] || tiers[1],
    [tiers, mobileRightId]
  );

  const handlePickMobileLeft = (tierId: string) => {
    if (tierId === mobileRightId) {
      setMobileRightId(mobileLeftId);
    }
    setMobileLeftId(tierId);
  };

  const handlePickMobileRight = (tierId: string) => {
    if (tierId === mobileLeftId) {
      setMobileLeftId(mobileRightId);
    }
    setMobileRightId(tierId);
  };

  const renderCellGraphic = (
    row: ComparisonRowItem,
    colIdx: number,
    tier: PricingTierCard,
    isHighlighted: boolean
  ) => {
    const val = row.values[colIdx];
    const coreId = normalizeCoreTierId(tier.id);
    const isRecommended = coreId === 'ultra' || Boolean(tier.highlight);

    if (row.kind === 'seats') {
      return (
        <SeatTableGaugeSvg
          seats={Number(val)}
          tierId={coreId}
          isHighlighted={isHighlighted}
          delayIndex={colIdx}
        />
      );
    }

    if (row.kind === 'games') {
      return (
        <div className="flex flex-col items-center gap-1.5">
          <GameDeckMeterSvg
            unlocked={Number(val)}
            total={TOTAL_GAMES}
            tierId={coreId}
            isHighlighted={isHighlighted}
            delayIndex={colIdx}
          />
          <button
            type="button"
            onClick={() => onInspectTierGames(tier.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              coreId === 'plus'
                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
                : coreId === 'pro'
                ? 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-800'
                : coreId === 'ultra'
                ? 'bg-orange-50 hover:bg-orange-100 border-orange-200 text-orange-800'
                : 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-800'
            }`}
          >
            <Eye className="w-3 h-3 shrink-0" />
            <span>ดูรายชื่อเกม</span>
          </button>
        </div>
      );
    }

    return (
      <InclusionSealSvg
        included={Boolean(val)}
        isRecommended={isRecommended}
        isHighlighted={isHighlighted}
        delayIndex={colIdx}
      />
    );
  };

  return (
    <ScrollReveal
      yOffset={18}
      delay={0.05}
      amount={0.08}
      className="bg-white border border-stone-200/90 rounded-3xl overflow-hidden shadow-[0_24px_60px_-20px_rgba(30,41,59,0.12)]"
    >
      {/* Top 4-Accent Hairline Bar */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-emerald-500 via-indigo-500 via-55% to-orange-500"
      />

      {/* Unified Matrix Title Bar */}
      <div className="px-5 sm:px-7 py-5 border-b border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-orange-50/45 via-white to-indigo-50/40">
        <div>
          <span className="text-xs font-semibold text-indigo-700 block">
            ตารางเทียบครบจบในที่เดียว
          </span>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
            ตารางเปรียบเทียบสิทธิ์และราคาทั้ง {tiers.length} แพ็กเกจ
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
            ดูจำนวนที่นั่งรอบโต๊ะ รายชื่อบอร์ดเกมที่ปลดล็อก และราคาหารต่อคนครบจบในตารางเดียว
          </p>
        </div>
        <span className="text-xs font-semibold text-orange-700 whitespace-nowrap shrink-0">
          กด “ดูรายชื่อเกม” เพื่อเช็กเกมในแต่ละแพ็กเกจได้ทันที
        </span>
      </div>

      {/* Desktop & Tablet Full 4-Column Equal-Width SVG Interactive Grid */}
      <div
        className="hidden lg:block relative"
        onMouseLeave={() => {
          setHoveredTierId(null);
          setHoveredRowKey(null);
        }}
      >
        {/* Gliding Full-Height Column Spotlight Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid grid-cols-[minmax(260px,1.45fr)_repeat(4,minmax(0,1fr))]"
        >
          <div />
          {tiers.map((tier) => {
            const isActive = activeDesktopTierId === tier.id;
            return (
              <div key={`spotlight-${tier.id}`} className="relative h-full">
                {isActive && (
                  <motion.div
                    layoutId="pricing-column-spotlight"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 360, damping: 32 }
                    }
                    className="absolute inset-0 bg-orange-50/55 border-x border-orange-200/80"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Tier Column Header Row */}
        <div className="relative z-10 grid grid-cols-[minmax(260px,1.45fr)_repeat(4,minmax(0,1fr))] items-stretch border-b border-stone-200 bg-stone-50/40">
          <div className="py-5 px-6 flex flex-col justify-end">
            <span className="text-xs font-semibold text-stone-600">
              สิทธิ์และอุปกรณ์ในโต๊ะ
            </span>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              โฮสต์ปลดล็อกคนเดียว เพื่อนร่วมโต๊ะเล่นฟรีทุกคน
            </p>
          </div>

          {tiers.map((tier, idx) => {
            const coreId = normalizeCoreTierId(tier.id);
            const isRecommended = coreId === 'ultra' || Boolean(tier.highlight);
            const isActive = activeDesktopTierId === tier.id;
            const splitLabel = computePerPersonCostLabel(tier);
            const audienceLabel = getTierAudienceShort(coreId, tier);

            const splitTextColor =
              coreId === 'plus'
                ? 'text-emerald-700'
                : coreId === 'pro'
                ? 'text-indigo-700'
                : coreId === 'ultra'
                ? 'text-orange-600'
                : 'text-rose-700';

            return (
              <div
                key={`head-${tier.id}`}
                onMouseEnter={() => setHoveredTierId(tier.id)}
                className="py-5 px-3 text-center flex flex-col items-center justify-between cursor-default min-w-0"
              >
                <TierCrestSvg
                  tierId={coreId}
                  isActive={isActive}
                  isRecommended={isRecommended}
                />
                <div className="mt-2.5 flex items-center justify-center gap-1.5">
                  <span className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
                    {tier.name}
                  </span>
                </div>
                <div className="text-sm font-mono tabular-nums text-slate-900 font-extrabold mt-0.5 whitespace-nowrap">
                  <AnimatedPriceText
                    label={tier.priceLabel}
                    durationMs={780}
                    delayMs={idx * 60}
                  />
                </div>
                <div
                  className={`mt-1 text-[11px] font-mono tabular-nums font-bold whitespace-nowrap ${splitTextColor}`}
                >
                  {splitLabel}
                </div>
                <div
                  title={tier.description || audienceLabel}
                  className="mt-1 text-[11px] font-medium text-stone-500 truncate max-w-full"
                >
                  {audienceLabel}
                </div>
              </div>
            );
          })}
        </div>

        {/* Feature Rows */}
        <div className="relative z-10 divide-y divide-stone-200/75">
          {comparisonRows.map((row) => {
            const isRowHovered = hoveredRowKey === row.key;
            return (
              <div
                key={row.key}
                onMouseEnter={() => setHoveredRowKey(row.key)}
                className={`grid grid-cols-[minmax(260px,1.45fr)_repeat(4,minmax(0,1fr))] items-center ${
                  isRowHovered ? 'bg-stone-50/60' : ''
                }`}
              >
                <div className="py-4 px-6 flex items-center gap-3.5 min-w-0">
                  <FeatureRowIconSvg
                    iconKey={row.key}
                    isHovered={isRowHovered}
                  />
                  <span
                    className={`text-sm font-semibold leading-snug ${
                      isRowHovered ? 'text-slate-950' : 'text-stone-700'
                    }`}
                  >
                    {row.label}
                  </span>
                </div>

                {tiers.map((tier, colIdx) => {
                  const isActive = activeDesktopTierId === tier.id;
                  return (
                    <div
                      key={`${row.key}-${tier.id}`}
                      onMouseEnter={() => setHoveredTierId(tier.id)}
                      className="py-4 px-3 flex items-center justify-center min-w-0"
                    >
                      {renderCellGraphic(row, colIdx, tier, isActive)}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Footer Direct Selection CTA Row (Preserved at Bottom) */}
        <div className="relative z-10 grid grid-cols-[minmax(260px,1.45fr)_repeat(4,minmax(0,1fr))] border-t border-stone-200 bg-stone-50/45 items-center">
          <div className="py-4 px-6 text-xs text-stone-500 leading-relaxed">
            เริ่มเล่นฟรีได้ทันที หรือเลือกแพ็กเกจเพื่อรับรหัสคูปองเปิดสิทธิ์โฮสต์
          </div>

          {tiers.map((tier) => {
            const coreId = normalizeCoreTierId(tier.id);
            const isFree = coreId === 'plus';
            const isRecommended = coreId === 'ultra' || Boolean(tier.highlight);

            return (
              <div
                key={`cta-${tier.id}`}
                onMouseEnter={() => setHoveredTierId(tier.id)}
                className="py-4 px-3 flex items-center justify-center"
              >
                <motion.button
                  type="button"
                  onClick={() => onSelectTier(tier)}
                  whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isRecommended
                      ? 'bg-gradient-to-r from-orange-600 to-rose-600 text-white hover:from-orange-500 hover:to-rose-500 shadow-xs'
                      : isFree
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-300 hover:bg-emerald-100'
                      : coreId === 'pro'
                      ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                      : 'bg-slate-900 text-white hover:bg-rose-600'
                  }`}
                >
                  <span>{getTierCtaLabel(coreId, tier.name)}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </motion.button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile & Compact Tablet Two-Tier Side-by-Side SVG Comparator (< lg) */}
      <div className="lg:hidden p-4 sm:p-5 space-y-5">
        <div className="grid grid-cols-2 gap-3">
          {/* Slot A Selector */}
          <div className="space-y-1.5 min-w-0">
            <span className="block text-xs font-semibold text-stone-600">
              เทียบแพ็กเกจซ้าย
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 rounded-xl">
              {tiers.map((tier) => {
                const selected = mobileLeftTier?.id === tier.id;
                return (
                  <button
                    key={`m-left-${tier.id}`}
                    type="button"
                    onClick={() => handlePickMobileLeft(tier.id)}
                    className={`min-h-[44px] px-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-stone-600'
                    }`}
                  >
                    {tier.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slot B Selector */}
          <div className="space-y-1.5 min-w-0">
            <span className="block text-xs font-semibold text-orange-700">
              เทียบแพ็กเกจขวา
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-orange-50/90 border border-orange-200/80 rounded-xl">
              {tiers.map((tier) => {
                const selected = mobileRightTier?.id === tier.id;
                return (
                  <button
                    key={`m-right-${tier.id}`}
                    type="button"
                    onClick={() => handlePickMobileRight(tier.id)}
                    className={`min-h-[44px] px-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-gradient-to-r from-orange-600 to-rose-600 text-white shadow-xs'
                        : 'text-orange-900/75'
                    }`}
                  >
                    {tier.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {mobileLeftTier && mobileRightTier && (
          <motion.div
            key={`${mobileLeftTier.id}-${mobileRightTier.id}`}
            initial={prefersReducedMotion ? false : { opacity: 0.4, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: LANDING_EASE }}
            className="border border-stone-200 rounded-xl overflow-hidden divide-y divide-stone-200/75"
          >
            {/* Mobile Side-by-Side Header Crests */}
            <div className="grid grid-cols-2 items-stretch bg-stone-50/70 divide-x divide-stone-200/80">
              {[mobileLeftTier, mobileRightTier].map((tier, idx) => {
                const coreId = normalizeCoreTierId(tier.id);
                const isRecommended =
                  coreId === 'ultra' || Boolean(tier.highlight);
                const splitTextColor =
                  coreId === 'plus'
                    ? 'text-emerald-700'
                    : coreId === 'pro'
                    ? 'text-indigo-700'
                    : coreId === 'ultra'
                    ? 'text-orange-600'
                    : 'text-rose-700';

                return (
                  <div
                    key={`m-head-${tier.id}-${idx}`}
                    className={`p-4 text-center flex flex-col items-center justify-between min-w-0 ${
                      idx === 1 ? 'bg-orange-50/55' : ''
                    }`}
                  >
                    <TierCrestSvg
                      tierId={coreId}
                      isActive={idx === 1}
                      isRecommended={isRecommended}
                    />
                    <div className="font-display text-sm font-extrabold text-slate-900 mt-2 truncate max-w-full">
                      {tier.name}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-900 font-extrabold mt-0.5 whitespace-nowrap">
                      {tier.priceLabel}
                    </div>
                    <div
                      className={`text-[11px] font-mono tabular-nums font-bold mt-0.5 whitespace-nowrap ${splitTextColor}`}
                    >
                      {computePerPersonCostLabel(tier)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mobile Stacked Feature Cards with 2-Column SVG Comparison */}
            {comparisonRows.map((row) => {
              const leftIdx = tiers.findIndex((t) => t.id === mobileLeftTier.id);
              const rightIdx = tiers.findIndex(
                (t) => t.id === mobileRightTier.id
              );

              return (
                <div key={`m-row-${row.key}`} className="bg-white">
                  <div className="px-3.5 py-2.5 bg-stone-50/60 border-b border-stone-100 flex items-center gap-2.5">
                    <FeatureRowIconSvg iconKey={row.key} isHovered={false} />
                    <span className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
                      {row.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-stone-200/70">
                    <div className="py-3.5 px-2 flex items-center justify-center min-w-0">
                      {leftIdx >= 0 &&
                        renderCellGraphic(row, leftIdx, mobileLeftTier, false)}
                    </div>
                    <div className="py-3.5 px-2 flex items-center justify-center bg-orange-50/40 min-w-0">
                      {rightIdx >= 0 &&
                        renderCellGraphic(row, rightIdx, mobileRightTier, true)}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Mobile Action Pair */}
            <div className="grid grid-cols-2 gap-2.5 p-3 bg-stone-50/70">
              {[mobileLeftTier, mobileRightTier].map((tier, idx) => {
                const coreId = normalizeCoreTierId(tier.id);
                const isFree = coreId === 'plus';
                const isRecommended =
                  coreId === 'ultra' || Boolean(tier.highlight);
                return (
                  <button
                    key={`m-cta-${tier.id}-${idx}`}
                    type="button"
                    onClick={() => onSelectTier(tier)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      isRecommended
                        ? 'bg-gradient-to-r from-orange-600 to-rose-600 text-white hover:from-orange-500 hover:to-rose-500 shadow-xs'
                        : isFree
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-300 hover:bg-emerald-100'
                        : coreId === 'pro'
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'bg-slate-900 text-white hover:bg-rose-600'
                    }`}
                  >
                    <span>{getTierCtaLabel(coreId, tier.name)}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>
    </ScrollReveal>
  );
};
