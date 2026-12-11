import React, { useMemo, useState } from 'react';
import { BOARD_GAMES } from '../../data/seedData';
import { PLAYABLE_GAME_SLUGS } from '../../config/gameSlugs';
import {
  CommercialConfigDoc,
  PricingTierCard,
} from '../../firebase/commercialService';
import {
  CorePackageTierId,
  getEffectivePackageTiers,
  normalizeCoreTierId,
} from '../../utils/packageEntitlement';
import { ScrollReveal } from './LandingMotionPrimitives';
import {
  ComparisonRowItem,
  PricingComparisonMatrix,
} from './PricingComparisonMatrix';
import { TierUnlockedGamesModal } from './TierUnlockedGamesModal';

interface LandingPricingSectionProps {
  config: CommercialConfigDoc;
  onStartFree: () => void;
  onSelectPaidTier: (tierId: Exclude<CorePackageTierId, 'plus'>) => void;
}

const TOTAL_GAMES = PLAYABLE_GAME_SLUGS.length;
const ALL_CATEGORIES = Array.from(
  new Set(BOARD_GAMES.map((g) => g.categoryId))
);

function countUnlockedGames(tier: PricingTierCard): number {
  if (tier.allowAllGames) return TOTAL_GAMES;
  const set = new Set(tier.allowedGames || []);
  return PLAYABLE_GAME_SLUGS.filter((slug) => set.has(slug)).length;
}

function tierCoversAllCategories(tier: PricingTierCard): boolean {
  if (tier.allowAllGames) return true;
  const set = new Set(tier.allowedGames || []);
  const covered = new Set(
    BOARD_GAMES.filter((g) => set.has(g.slug)).map((g) => g.categoryId)
  );
  return ALL_CATEGORIES.every((cat) => covered.has(cat));
}

export const LandingPricingSection: React.FC<LandingPricingSectionProps> = ({
  config,
  onStartFree,
  onSelectPaidTier,
}) => {
  const tiers = useMemo(() => getEffectivePackageTiers(config), [config]);
  const [inspectedTierId, setInspectedTierId] = useState<string | null>(null);

  const comparisonRows = useMemo<ComparisonRowItem[]>(() => {
    return [
      {
        key: 'seats',
        label: 'จำนวนผู้เล่นสูงสุดต่อห้อง',
        kind: 'seats',
        values: tiers.map((t) => t.maxSeats),
      },
      {
        key: 'games',
        label: 'จำนวนบอร์ดเกมที่ปลดล็อก',
        kind: 'games',
        values: tiers.map((t) => countUnlockedGames(t)),
      },
      {
        key: 'allGames',
        label: `ปลดล็อกครบทุกเกมในคลัง (${TOTAL_GAMES} เกม + เกมใหม่อนาคต)`,
        kind: 'bool',
        values: tiers.map(
          (t) => Boolean(t.allowAllGames) || countUnlockedGames(t) >= TOTAL_GAMES
        ),
      },
      {
        key: 'allGenres',
        label: 'เล่นได้ครบทุกแนว (บลัฟฟ์ · สืบสวน · ปาร์ตี้ · กลยุทธ์)',
        kind: 'bool',
        values: tiers.map((t) => tierCoversAllCategories(t)),
      },
      {
        key: 'hostFree',
        label: 'สิทธิ์โฮสต์เปิดห้องให้เพื่อนร่วมวงเล่นฟรี',
        kind: 'bool',
        values: tiers.map(() => true),
      },
      {
        key: 'ipadGm',
        label: 'โหมดจอ iPad กลางโต๊ะ + เสียงพากย์ GM ภาษาไทย',
        kind: 'bool',
        values: tiers.map(() => true),
      },
      {
        key: 'eloFriends',
        label: 'ระบบเพื่อน, คำเชิญเข้าห้องสด และจัดอันดับ ELO',
        kind: 'bool',
        values: tiers.map(() => true),
      },
      {
        key: 'enterpriseEvent',
        label: 'รองรับโต๊ะใหญ่ระดับร้านบอร์ดเกม / อีเวนต์องค์กร',
        kind: 'bool',
        values: tiers.map(
          (t) =>
            normalizeCoreTierId(t.id) === 'enterprise' || Number(t.maxSeats) >= 20
        ),
      },
    ];
  }, [tiers]);

  const handleSelectTier = (tier: PricingTierCard) => {
    const coreId = normalizeCoreTierId(tier.id);
    if (coreId === 'plus') {
      onStartFree();
    } else {
      onSelectPaidTier(coreId);
    }
  };

  return (
    <section
      id="pricing"
      className="py-14 sm:py-20 border-t border-stone-200/60 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Compact Section Lead-In */}
        <ScrollReveal
          yOffset={16}
          className="pointer-events-auto max-w-2xl mb-8 p-5 sm:p-6 rounded-3xl bg-[#FDFBF7]/94 backdrop-blur-md border border-stone-200/75 shadow-[0_0_56px_16px_rgba(255,252,245,0.9)]"
        >
          <p className="text-xs sm:text-sm font-semibold text-orange-600 mb-1.5">
            แพ็กเกจราคาและสิทธิ์โฮสต์ · คุ้มค่าทั้งโต๊ะ
          </p>
          <h2
            className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            4 แพ็กเกจชัดเจน เลือกตามขนาดวงเพื่อนของคุณ
          </h2>
          <p className="text-stone-600 text-xs sm:text-sm mt-2 leading-relaxed">
            เริ่มเล่นฟรีได้ทันทีใน Plus หรืออัปเกรดเฉพาะโฮสต์ 1 คนเพื่อปลดล็อกทั้งโต๊ะ — เทียบทุกสิทธิ์และกดส่องรายชื่อเกมของแต่ละแพ็กเกจได้ในตารางเดียวด้านล่าง
          </p>
        </ScrollReveal>

        {/* Single Unified SVG Comparison Matrix */}
        <div className="pointer-events-auto">
          <PricingComparisonMatrix
            tiers={tiers}
            comparisonRows={comparisonRows}
            onSelectTier={handleSelectTier}
            onInspectTierGames={(tierId) => setInspectedTierId(tierId)}
          />
        </div>
      </div>

      {/* Unlocked Board Games Inspector Modal */}
      <TierUnlockedGamesModal
        isOpen={Boolean(inspectedTierId)}
        tiers={tiers}
        activeTierId={inspectedTierId || tiers[0]?.id || 'plus'}
        onSelectTierTab={(tierId) => setInspectedTierId(tierId)}
        onClose={() => setInspectedTierId(null)}
        onChooseTierForCheckout={(tier) => {
          setInspectedTierId(null);
          handleSelectTier(tier);
        }}
      />
    </section>
  );
};
