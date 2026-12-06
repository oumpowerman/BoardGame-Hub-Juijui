import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Anchor,
  Dices,
  Hammer,
  ScrollText,
  SkipForward,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  AYUTTHAYA_BUILDING_COSTS,
  AYUTTHAYA_DECREE_META,
  AYUTTHAYA_RESOURCE_IDS,
  AYUTTHAYA_RESOURCES,
  AyutthayaGameState,
  AyutthayaMerchantState,
  AyutthayaResourceId,
} from '../../data/ayutthayaData';
import {
  canAffordAction,
  getTotalResourceCount,
  getValidBuildCanalEdges,
  getValidBuildVillageVertices,
  getValidUpgradeCitadelVertices,
} from '../../utils/ayutthayaEngine';

interface AyutthayaFanDeckHandProps {
  gameState: AyutthayaGameState;
  myMerchant: AyutthayaMerchantState;
  currentUid: string;
  isMyTurn: boolean;
  selectedBuildMode: 'none' | 'canal' | 'village' | 'citadel';
  setSelectedBuildMode: React.Dispatch<
    React.SetStateAction<'none' | 'canal' | 'village' | 'citadel'>
  >;
  onRollDice: () => void;
  onOpenTradeModal: () => void;
  onOpenDecreeModal: () => void;
  onEndTurn: () => void;
}

const FAN_ROTATIONS = [-7, -3.5, 0, 3.5, 7];
const FAN_Y_OFFSETS = [5, 1.5, 0, 1.5, 5];

export const AyutthayaFanDeckHand: React.FC<AyutthayaFanDeckHandProps> = ({
  gameState,
  myMerchant,
  currentUid,
  isMyTurn,
  selectedBuildMode,
  setSelectedBuildMode,
  onRollDice,
  onOpenTradeModal,
  onOpenDecreeModal,
  onEndTurn,
}) => {
  const [resourceDeltas, setResourceDeltas] = useState<
    Partial<Record<AyutthayaResourceId, number>>
  >({});
  const [activeInspectedRes, setActiveInspectedRes] =
    useState<AyutthayaResourceId | null>(null);

  const prevResourcesRef = useRef<Record<AyutthayaResourceId, number>>({
    ...myMerchant.resources,
  });

  // Detect positive resource gains and trigger floating +N badges above the fanned cards
  useEffect(() => {
    const prev = prevResourcesRef.current;
    const next = myMerchant.resources;
    const gained: Partial<Record<AyutthayaResourceId, number>> = {};
    let hasGain = false;

    for (const resId of AYUTTHAYA_RESOURCE_IDS) {
      const diff = next[resId] - (prev[resId] ?? 0);
      if (diff > 0) {
        gained[resId] = diff;
        hasGain = true;
      }
    }

    prevResourcesRef.current = { ...next };

    if (hasGain) {
      setResourceDeltas(gained);
      const timer = window.setTimeout(() => {
        setResourceDeltas({});
      }, 1700);
      return () => window.clearTimeout(timer);
    }
  }, [myMerchant.resources]);

  const totalResourceCards = getTotalResourceCount(myMerchant.resources);

  return (
    <div className="space-y-3.5 rounded-3xl border border-[#D4AF37]/45 bg-gradient-to-b from-[#0E1E38]/95 via-[#0B172A]/95 to-[#071120]/95 p-3.5 shadow-2xl">
      {/* Header: Hand Summary & Prestige */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 text-xs font-black text-amber-200">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>
            พัดไพ่สินค้าในมือของคุณ ({totalResourceCards} ใบ)
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold">
          <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-amber-300">
            บารมีของคุณ: ★ {myMerchant.totalPrestige}/{gameState.targetPrestige}
          </span>
        </div>
      </div>

      {/* 1. Interactive Fanned Resource Card Deck (5 Core Ayutthaya Resources) */}
      <div className="relative flex items-end justify-center gap-1.5 pt-3 pb-2 sm:gap-3">
        {AYUTTHAYA_RESOURCE_IDS.map((resId, idx) => {
          const meta = AYUTTHAYA_RESOURCES[resId];
          const count = myMerchant.resources[resId];
          const delta = resourceDeltas[resId] ?? 0;
          const isInspected = activeInspectedRes === resId;
          const baseRotate = FAN_ROTATIONS[idx] ?? 0;
          const baseY = FAN_Y_OFFSETS[idx] ?? 0;

          return (
            <motion.button
              key={`fan_res_${resId}`}
              type="button"
              layout
              onClick={() =>
                setActiveInspectedRes((prev) => (prev === resId ? null : resId))
              }
              initial={{ opacity: 0, y: 28, rotate: 0, scale: 0.85 }}
              animate={{
                opacity: 1,
                y: isInspected ? -12 : delta > 0 ? -8 : baseY,
                rotate: isInspected ? 0 : baseRotate,
                scale: isInspected ? 1.07 : delta > 0 ? 1.05 : 1,
              }}
              whileHover={{
                y: -12,
                rotate: 0,
                scale: 1.07,
              }}
              whileTap={{ scale: 0.96 }}
              transition={{
                type: 'spring',
                stiffness: 310,
                damping: 21,
              }}
              className={`relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-between rounded-2xl border-2 px-2 py-2.5 text-center shadow-xl sm:px-3 sm:py-3.5 ${
                meta.cardBgClass
              } ${
                delta > 0 || isInspected
                  ? 'ring-2 ring-amber-300'
                  : count === 0
                  ? 'opacity-65'
                  : ''
              }`}
            >
              {/* Floating +1 / +2 Gain Badge */}
              <AnimatePresence>
                {delta > 0 && (
                  <motion.span
                    key={`delta_${resId}_${count}`}
                    initial={{ opacity: 0, y: 8, scale: 0.6 }}
                    animate={{ opacity: 1, y: -18, scale: 1.1 }}
                    exit={{ opacity: 0, y: -28, scale: 0.8 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                    className="pointer-events-none absolute -top-2.5 right-1 z-20 rounded-full border border-amber-200 bg-amber-400 px-2 py-0.5 text-[11px] font-black text-slate-950 shadow-lg"
                  >
                    +{delta}
                  </motion.span>
                )}
              </AnimatePresence>

              {/* Corner Pip Count */}
              <div className="flex w-full items-center justify-between text-[10px] font-black opacity-80">
                <span>{meta.emoji}</span>
                <span className="tabular-nums">x{count}</span>
              </div>

              {/* Center Resource Emblem */}
              <div className="my-1 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/25 text-2xl shadow-inner sm:h-12 sm:w-12 sm:text-3xl">
                {meta.emoji}
              </div>

              {/* Thai Name & Bold Count Badge */}
              <div className="w-full">
                <div className="truncate text-[11px] font-extrabold text-[#F5EFE0] sm:text-xs">
                  {meta.nameTh}
                </div>
                <div className="mt-0.5 inline-block rounded-lg bg-black/40 px-2.5 py-0.5 text-sm font-black text-white tabular-nums sm:text-base">
                  {count}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* 2. Private Royal Decree Fan Strip (การ์ดสารตราลับในมือ) */}
      {myMerchant.decreeHand.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-purple-400/35 bg-gradient-to-r from-purple-950/40 via-[#151230]/60 to-purple-950/40 p-2.5">
          <div className="flex items-center justify-between px-1 text-xs font-bold text-purple-200">
            <span>
              📜 พัดการ์ดสารตราลับในมือ ({myMerchant.decreeHand.length} ใบ)
            </span>
            <button
              type="button"
              onClick={onOpenDecreeModal}
              className="cursor-pointer text-[11px] font-extrabold text-amber-300 underline hover:text-amber-200"
            >
              เปิดดู/ประกาศใช้สารตรา
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {myMerchant.decreeHand.map((card, idx) => {
              const meta = AYUTTHAYA_DECREE_META[card.type];
              return (
                <motion.button
                  key={card.id}
                  type="button"
                  onClick={onOpenDecreeModal}
                  initial={{ opacity: 0, y: 14, scale: 0.9 }}
                  animate={{
                    opacity: card.played ? 0.55 : 1,
                    y: 0,
                    scale: 1,
                    rotate: (idx % 3 - 1) * 1.5,
                  }}
                  whileHover={{ y: -5, scale: 1.04, rotate: 0 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold shadow-md ${
                    card.played
                      ? 'border-slate-700 bg-slate-900/60 text-slate-400'
                      : meta.badgeClass
                  }`}
                >
                  <span className="text-base">{meta.emoji}</span>
                  <span>{meta.nameTh}</span>
                  <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px]">
                    {card.type === 'heritage_temple'
                      ? '+1★ ทันที'
                      : card.played
                      ? 'ใช้แล้ว'
                      : 'พร้อมใช้'}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Primary Turn Action Dock */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
        <button
          type="button"
          disabled={!isMyTurn || gameState.subPhase !== 'roll_phase'}
          onClick={onRollDice}
          className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-black text-slate-950 shadow-lg hover:bg-amber-400 disabled:cursor-default disabled:opacity-35"
        >
          <Dices className="h-4 w-4 shrink-0" />
          <span>ทอยลูกเต๋า</span>
        </button>

        <button
          type="button"
          disabled={
            !isMyTurn ||
            gameState.subPhase !== 'action_phase' ||
            !canAffordAction(
              myMerchant.resources,
              'canal',
              gameState.freeCanalsRemaining
            ) ||
            getValidBuildCanalEdges(gameState, currentUid).length === 0
          }
          onClick={() =>
            setSelectedBuildMode((m) => (m === 'canal' ? 'none' : 'canal'))
          }
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-extrabold disabled:cursor-default disabled:opacity-35 ${
            selectedBuildMode === 'canal'
              ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-lg'
              : 'border-amber-500/40 bg-slate-900 text-amber-100 hover:bg-slate-800'
          }`}
        >
          <Hammer className="h-4 w-4 shrink-0" />
          <span>ขุดคลอง (🪵1+🧱1)</span>
        </button>

        <button
          type="button"
          disabled={
            !isMyTurn ||
            gameState.subPhase !== 'action_phase' ||
            !canAffordAction(myMerchant.resources, 'village') ||
            getValidBuildVillageVertices(gameState, currentUid).length === 0
          }
          onClick={() =>
            setSelectedBuildMode((m) => (m === 'village' ? 'none' : 'village'))
          }
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-extrabold disabled:cursor-default disabled:opacity-35 ${
            selectedBuildMode === 'village'
              ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-lg'
              : 'border-amber-500/40 bg-slate-900 text-amber-100 hover:bg-slate-800'
          }`}
        >
          <span>🏡 เรือนแพ (+1★)</span>
        </button>

        <button
          type="button"
          disabled={
            !isMyTurn ||
            gameState.subPhase !== 'action_phase' ||
            !canAffordAction(myMerchant.resources, 'citadel') ||
            getValidUpgradeCitadelVertices(gameState, currentUid).length === 0
          }
          onClick={() =>
            setSelectedBuildMode((m) => (m === 'citadel' ? 'none' : 'citadel'))
          }
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-extrabold disabled:cursor-default disabled:opacity-35 ${
            selectedBuildMode === 'citadel'
              ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-lg'
              : 'border-amber-500/40 bg-slate-900 text-amber-100 hover:bg-slate-800'
          }`}
        >
          <Trophy className="h-4 w-4 shrink-0" />
          <span>🏯 เมืองท่า (+2★)</span>
        </button>

        <button
          type="button"
          disabled={!isMyTurn || gameState.subPhase !== 'action_phase'}
          onClick={onOpenTradeModal}
          className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-950/70 px-3 py-2.5 text-xs font-extrabold text-sky-200 hover:bg-sky-900/70 disabled:cursor-default disabled:opacity-35"
        >
          <Anchor className="h-4 w-4 shrink-0" />
          <span>ค้าขาย / ท่าเรือ</span>
        </button>

        <button
          type="button"
          onClick={onOpenDecreeModal}
          className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-950/70 px-3 py-2.5 text-xs font-extrabold text-purple-200 hover:bg-purple-900/70"
        >
          <ScrollText className="h-4 w-4 shrink-0" />
          <span>สารตรา ({myMerchant.decreeHand.length})</span>
        </button>
      </div>

      {/* End Turn Footer */}
      {isMyTurn && gameState.subPhase === 'action_phase' && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
          <span className="text-[11px] text-slate-300">
            {AYUTTHAYA_BUILDING_COSTS.village.shortDescTh} ·{' '}
            {AYUTTHAYA_BUILDING_COSTS.citadel.shortDescTh}
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedBuildMode('none');
              onEndTurn();
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-lg hover:bg-emerald-400"
          >
            <SkipForward className="h-4 w-4" />
            <span>จบเทิร์นส่งไม้ต่อ</span>
          </button>
        </div>
      )}
    </div>
  );
};
