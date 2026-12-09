import React, { Suspense, lazy, useEffect } from 'react';
import { Box, Loader2 } from 'lucide-react';
import { prefetchOnIdle } from '../../../utils/prefetchOnIdle';
import type { DiceRoll3DStageProps } from './DiceRoll3DStage';
import type { NightWakeUp3DStageProps } from './NightWakeUp3DStage';
import type { CheeseTheft3DCutsceneProps } from './CheeseTheft3DCutscene';
import type { CheeseThiefIpad3DArenaProps } from './CheeseThiefIpad3DArena';
import type { IpadGrand3DCutscenesProps } from './IpadGrand3DCutscenes';

const loadDiceRollStage = () => import('./DiceRoll3DStage');
const loadNightWakeUpStage = () => import('./NightWakeUp3DStage');
const loadCheeseTheftCutscene = () => import('./CheeseTheft3DCutscene');
const loadIpadArena = () => import('./CheeseThiefIpad3DArena');
const loadIpadGrandCutscenes = () => import('./IpadGrand3DCutscenes');

const LazyDiceRoll3DStageInner = lazy(() =>
  loadDiceRollStage().then((m) => ({ default: m.DiceRoll3DStage }))
);

const LazyNightWakeUp3DStageInner = lazy(() =>
  loadNightWakeUpStage().then((m) => ({
    default: m.NightWakeUp3DStage,
  }))
);

const LazyCheeseTheft3DCutsceneInner = lazy(() =>
  loadCheeseTheftCutscene().then((m) => ({
    default: m.CheeseTheft3DCutscene,
  }))
);

const LazyCheeseThiefIpad3DArenaInner = lazy(() =>
  loadIpadArena().then((m) => ({
    default: m.CheeseThiefIpad3DArena,
  }))
);

const LazyIpadGrand3DCutscenesInner = lazy(() =>
  loadIpadGrandCutscenes().then((m) => ({
    default: m.IpadGrand3DCutscenes,
  }))
);

export function prefetchCheeseThief3DCutscenes(): void {
  prefetchOnIdle('cheesethief-3d-cutscenes', [
    loadCheeseTheftCutscene,
    loadIpadGrandCutscenes,
    () => import('./cutscenes/nightfallScene'),
    () => import('./cutscenes/grandDawnHeistScene'),
    () => import('./cutscenes/verdictSpotlightScene'),
  ]);
}

const StageLoadingFallback: React.FC<{ label: string; heightClass?: string }> = ({
  label,
  heightClass = 'h-[275px] sm:h-[315px]',
}) => (
  <div
    className={`w-full ${heightClass} rounded-3xl border-2 border-amber-400/50 bg-gradient-to-b from-[#2e1e14] via-[#24160e] to-[#1a100a] flex flex-col items-center justify-center gap-2.5 text-amber-100 shadow-lg`}
  >
    <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center">
      <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
    </div>
    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
      <Box className="w-3.5 h-3.5 text-amber-400" />
      <span>{label}</span>
    </div>
  </div>
);

export const LazyDiceRoll3DStage: React.FC<DiceRoll3DStageProps> = (props) => (
  <Suspense fallback={<StageLoadingFallback label="กำลังจัดโต๊ะไม้และถ้วยลูกเต๋า 3D..." />}>
    <LazyDiceRoll3DStageInner {...props} />
  </Suspense>
);

export const LazyNightWakeUp3DStage: React.FC<NightWakeUp3DStageProps> = (
  props
) => (
  <Suspense fallback={<StageLoadingFallback label="กำลังเปิดมุมมองโต๊ะกลางคืน 3D..." />}>
    <LazyNightWakeUp3DStageInner {...props} />
  </Suspense>
);

export const LazyCheeseTheft3DCutscene: React.FC<CheeseTheft3DCutsceneProps> = (
  props
) => {
  useEffect(() => {
    prefetchCheeseThief3DCutscenes();
  }, []);

  if (!props.isOpen) return null;
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-50 bg-[#120d1b] flex items-center justify-center">
          <StageLoadingFallback
            label="กำลังเปิดคัทซีน 3D หนูขโมยชีส..."
            heightClass="h-44 max-w-xs mx-4"
          />
        </div>
      }
    >
      <LazyCheeseTheft3DCutsceneInner {...props} />
    </Suspense>
  );
};

export const LazyCheeseThiefIpad3DArena: React.FC<CheeseThiefIpad3DArenaProps> = (
  props
) => (
  <Suspense
    fallback={
      <div className="flex-1 w-full h-full bg-[#1a121b] flex items-center justify-center p-6">
        <StageLoadingFallback
          label="กำลังจัดเวทีโต๊ะไม้ 3D สำหรับจอ iPad..."
          heightClass="h-56 max-w-sm"
        />
      </div>
    }
  >
    <LazyCheeseThiefIpad3DArenaInner {...props} />
  </Suspense>
);

export const LazyIpadGrand3DCutscenes: React.FC<IpadGrand3DCutscenesProps> = (
  props
) => {
  useEffect(() => {
    prefetchCheeseThief3DCutscenes();
  }, []);

  if (!props.mode) return null;
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-50 bg-[#0d0917] flex items-center justify-center">
          <StageLoadingFallback
            label="กำลังเปิดคัทซีน 3D บนจอ iPad..."
            heightClass="h-44 max-w-xs mx-4"
          />
        </div>
      }
    >
      <LazyIpadGrand3DCutscenesInner {...props} />
    </Suspense>
  );
};
