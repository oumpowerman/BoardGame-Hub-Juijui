import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { GAME_REGISTRY } from '../../config/gameRegistry';
import { PLAYABLE_GAME_SLUGS } from '../../config/gameSlugs';
import {
  CommercialConfigDoc,
  PricingTierCard,
  updateCommercialConfig,
} from '../../firebase/commercialService';
import {
  CorePackageTierId,
  getEffectivePackageTiers,
} from '../../utils/packageEntitlement';
import { AnimatedCounter } from './AnimatedCounter';
import { SuperAdminOverviewQuotaTab } from './SuperAdminOverviewQuotaTab';

interface SuperAdminPackagesTabProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  onSeatsMutated: () => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const MAX_TIER_SEATS = 100000;

const TIER_ACCENTS: Record<
  CorePackageTierId,
  { active: string; idle: string; badge: string }
> = {
  plus: {
    active: 'bg-amber-50 border-amber-400 text-amber-950 ring-1 ring-amber-300/70',
    idle: 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50/40',
    badge: 'text-amber-700',
  },
  pro: {
    active: 'bg-sky-50 border-sky-400 text-sky-950 ring-1 ring-sky-300/70',
    idle: 'bg-white border-slate-200 text-slate-700 hover:bg-sky-50/40',
    badge: 'text-sky-700',
  },
  ultra: {
    active: 'bg-violet-50 border-violet-400 text-violet-950 ring-1 ring-violet-300/70',
    idle: 'bg-white border-slate-200 text-slate-700 hover:bg-violet-50/40',
    badge: 'text-violet-700',
  },
  enterprise: {
    active:
      'bg-emerald-50 border-emerald-400 text-emerald-950 ring-1 ring-emerald-300/70',
    idle: 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50/40',
    badge: 'text-emerald-700',
  },
};

export const SuperAdminPackagesTab: React.FC<SuperAdminPackagesTabProps> = ({
  config,
  notify,
  onSeatsMutated,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const serverTiers = useMemo(() => getEffectivePackageTiers(config), [config]);
  const [draftTiers, setDraftTiers] = useState<PricingTierCard[]>(serverTiers);
  const [selectedTierId, setSelectedTierId] = useState<CorePackageTierId>('plus');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showGlobalQuota, setShowGlobalQuota] = useState<boolean>(false);

  // Sync draft when server config updates and user isn't mid-save
  const serverTiersSignature = useMemo(
    () =>
      JSON.stringify(
        serverTiers.map((t) => ({
          id: t.id,
          name: t.name,
          maxSeats: t.maxSeats,
          priceLabel: t.priceLabel,
          description: t.description || '',
          allowAllGames: Boolean(t.allowAllGames),
          allowedGames: [...(t.allowedGames || [])].sort(),
          highlight: Boolean(t.highlight),
        }))
      ),
    [serverTiers]
  );

  useEffect(() => {
    setDraftTiers(serverTiers);
  }, [serverTiersSignature]);

  const draftSignature = useMemo(
    () =>
      JSON.stringify(
        draftTiers.map((t) => ({
          id: t.id,
          name: t.name,
          maxSeats: t.maxSeats,
          priceLabel: t.priceLabel,
          description: t.description || '',
          allowAllGames: Boolean(t.allowAllGames),
          allowedGames: [...(t.allowedGames || [])].sort(),
          highlight: Boolean(t.highlight),
        }))
      ),
    [draftTiers]
  );

  const hasUnsavedChanges = draftSignature !== serverTiersSignature;

  const selectedTier = useMemo(
    () =>
      draftTiers.find((t) => t.id === selectedTierId) || draftTiers[0],
    [draftTiers, selectedTierId]
  );

  const updateSelectedTier = (
    updater: (tier: PricingTierCard) => PricingTierCard
  ) => {
    setDraftTiers((prev) =>
      prev.map((t) => (t.id === selectedTier.id ? updater(t) : t))
    );
  };

  const handleToggleGame = (slug: string) => {
    updateSelectedTier((tier) => {
      const currentSet = new Set(
        tier.allowAllGames ? [...PLAYABLE_GAME_SLUGS] : tier.allowedGames || []
      );
      if (currentSet.has(slug)) {
        currentSet.delete(slug);
      } else {
        currentSet.add(slug);
      }
      const nextGames = PLAYABLE_GAME_SLUGS.filter((g) => currentSet.has(g));
      const allUnlocked = nextGames.length === PLAYABLE_GAME_SLUGS.length;
      return {
        ...tier,
        allowedGames: nextGames,
        allowAllGames: allUnlocked,
      };
    });
  };

  const handleSetAllGames = (unlockAll: boolean) => {
    updateSelectedTier((tier) => ({
      ...tier,
      allowedGames: unlockAll ? [...PLAYABLE_GAME_SLUGS] : [],
      allowAllGames: unlockAll,
    }));
  };

  const handleSavePackages = async () => {
    for (const tier of draftTiers) {
      if (!tier.name.trim()) {
        notify('error', 'กรุณาระบุชื่อแพ็กเกจให้ครบทุกแผน');
        return;
      }
      if (
        !Number.isInteger(tier.maxSeats) ||
        tier.maxSeats < 1 ||
        tier.maxSeats > MAX_TIER_SEATS
      ) {
        notify(
          'error',
          `จำนวนที่นั่งของ ${tier.name} ต้องอยู่ระหว่าง 1 – ${MAX_TIER_SEATS.toLocaleString()} คน`
        );
        return;
      }
    }

    setIsSaving(true);
    try {
      await updateCommercialConfig({ packageTiers: draftTiers });
      notify('success', 'บันทึกแพ็กเกจและสิทธิ์ล็อกเกมทั้ง 4 ระดับเรียบร้อยแล้ว');
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าแพ็กเกจได้'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const unlockedCount = selectedTier.allowAllGames
    ? PLAYABLE_GAME_SLUGS.length
    : (selectedTier.allowedGames || []).length;

  const activeSeatCount =
    typeof config.activeSeatCount === 'number'
      ? config.activeSeatCount
      : config.activeSeatUids.length;

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
      transition={{ duration: 0.2, ease: SMOOTH_EASE }}
      className="space-y-5"
    >
      {/* Primary Focal Workspace: 4-Tier Package & 12-Game Lock Matrix */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Top Bar: 4-Tier Pastel Selector + Single Primary Save CTA */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="เลือกแพ็กเกจที่ต้องการตั้งค่า"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1"
          >
            {draftTiers.map((tier) => {
              const tierId = tier.id as CorePackageTierId;
              const isSelected = selectedTier.id === tier.id;
              const accent = TIER_ACCENTS[tierId] || TIER_ACCENTS.plus;
              const count = tier.allowAllGames
                ? PLAYABLE_GAME_SLUGS.length
                : (tier.allowedGames || []).length;

              return (
                <button
                  key={tier.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedTierId(tierId)}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected ? accent.active : accent.idle
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold truncate">{tier.name}</span>
                    <span
                      className={`text-[11px] font-mono tabular-nums font-bold shrink-0 ${accent.badge}`}
                    >
                      {tier.maxSeats.toLocaleString()} คน
                    </span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                    ปลดล็อก {count}/{PLAYABLE_GAME_SLUGS.length} เกม
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasUnsavedChanges && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setDraftTiers(serverTiers)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40"
                title="ยกเลิกการแก้ไขที่ยังไม่บันทึก"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>คืนค่า</span>
              </button>
            )}

            <motion.button
              type="button"
              disabled={isSaving || !hasUnsavedChanges}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              onClick={() => void handleSavePackages()}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>บันทึกแพ็กเกจ</span>
            </motion.button>
          </div>
        </div>

        {/* 2-Column Tier Editor + 12-Game Lock Matrix */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left: Selected Tier Metadata & Seat Capacity */}
          <div className="lg:col-span-4 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                ตั้งค่าแพ็กเกจ {selectedTier.name}
              </h2>
              <span className="text-[11px] font-mono text-slate-400">
                id: {selectedTier.id}
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">
                ชื่อแพ็กเกจ
              </label>
              <input
                type="text"
                value={selectedTier.name}
                onChange={(e) =>
                  updateSelectedTier((t) => ({ ...t, name: e.target.value }))
                }
                maxLength={60}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 block">
                  ผู้เล่นสูงสุด (คน)
                </label>
                <input
                  type="number"
                  min={1}
                  max={MAX_TIER_SEATS}
                  value={selectedTier.maxSeats}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    updateSelectedTier((t) => ({
                      ...t,
                      maxSeats: Number.isFinite(parsed)
                        ? Math.max(1, Math.min(MAX_TIER_SEATS, parsed))
                        : 1,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono tabular-nums text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 block">
                  ราคาแสดงหน้าร้าน
                </label>
                <input
                  type="text"
                  value={selectedTier.priceLabel}
                  onChange={(e) =>
                    updateSelectedTier((t) => ({
                      ...t,
                      priceLabel: e.target.value,
                    }))
                  }
                  placeholder="เช่น 199 ฿ / เดือน"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">
                คำอธิบายสั้น
              </label>
              <textarea
                rows={3}
                value={selectedTier.description || ''}
                onChange={(e) =>
                  updateSelectedTier((t) => ({
                    ...t,
                    description: e.target.value,
                  }))
                }
                maxLength={240}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700">
                เน้นเป็นแพ็กเกจแนะนำ
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(selectedTier.highlight)}
                onClick={() =>
                  updateSelectedTier((t) => ({
                    ...t,
                    highlight: !t.highlight,
                  }))
                }
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedTier.highlight
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {selectedTier.highlight ? 'แนะนำอยู่' : 'ปกติ'}
              </button>
            </div>
          </div>

          {/* Right: 12-Game Unlock Toggle Matrix */}
          <div className="lg:col-span-8 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  สิทธิ์เข้าถึงบอร์ดเกม ({selectedTier.name})
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  <AnimatedCounter
                    value={unlockedCount}
                    durationMs={320}
                    className="font-bold text-slate-900"
                  />{' '}
                  / {PLAYABLE_GAME_SLUGS.length} เกม
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSetAllGames(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>ปลดล็อกทั้งหมด</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllGames(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>ล็อกทั้งหมด</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {GAME_REGISTRY.map((plugin) => {
                const isUnlocked =
                  Boolean(selectedTier.allowAllGames) ||
                  (selectedTier.allowedGames || []).includes(plugin.slug);

                return (
                  <button
                    key={plugin.slug}
                    type="button"
                    role="switch"
                    aria-checked={isUnlocked}
                    onClick={() => handleToggleGame(plugin.slug)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isUnlocked
                        ? 'bg-emerald-50/50 border-emerald-300 hover:bg-emerald-50'
                        : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg shrink-0" aria-hidden="true">
                        {plugin.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {plugin.navTitle}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {plugin.playerRangeLabel} คน
                        </div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        isUnlocked ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {isUnlocked ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>เปิดเล่น</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>ล็อกไว้</span>
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Secondary Progressive Disclosure: Legacy Global Quota & Active Seat Holders */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          aria-expanded={showGlobalQuota}
          onClick={() => setShowGlobalQuota((prev) => !prev)}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
            <span className="text-xs font-bold text-slate-800 truncate">
              โควตาที่นั่งรวมทั้งระบบและผู้ครองที่นั่ง
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
              · {activeSeatCount.toLocaleString()} /{' '}
              {config.baseMaxSeats.toLocaleString()} ที่นั่ง
              {config.enforceGlobalQuota ? '' : ' · ปิดกั้นชั่วคราว'}
            </span>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 shrink-0 ${
              showGlobalQuota ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {showGlobalQuota && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: SMOOTH_EASE }}
              className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/40"
            >
              <SuperAdminOverviewQuotaTab
                config={config}
                notify={notify}
                onSeatsMutated={onSeatsMutated}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};
