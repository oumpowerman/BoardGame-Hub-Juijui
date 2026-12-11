import React, { useEffect, useState } from 'react';
import { BaseModal } from '../../ui/BaseModal';
import {
  AYUTTHAYA_RESOURCE_IDS,
  AYUTTHAYA_RESOURCES,
  AyutthayaGameState,
  AyutthayaResourceId,
} from '../../../data/ayutthayaData';
import { createEmptyResources } from '../../../utils/ayutthayaEngine';
import { AYUTTHAYA_DARK_MODAL_PROPS } from './ayutthayaModalTheme';

export interface AyutthayaMonsoonDiscardModalProps {
  isOpen: boolean;
  gameState: AyutthayaGameState;
  currentPlayerId: string;
  onSubmitDiscard: (discardMap: Record<AyutthayaResourceId, number>) => void;
}

export const AyutthayaMonsoonDiscardModal: React.FC<
  AyutthayaMonsoonDiscardModalProps
> = ({ isOpen, gameState, currentPlayerId, onSubmitDiscard }) => {
  const [selected, setSelected] = useState<
    Record<AyutthayaResourceId, number>
  >(createEmptyResources());

  const merchant = gameState.merchants[currentPlayerId];
  const requiredCount = merchant?.pendingDiscardCount ?? 0;

  useEffect(() => {
    setSelected(createEmptyResources());
  }, [
    isOpen,
    requiredCount,
    gameState.roundNumber,
    gameState.turnNumber,
    currentPlayerId,
  ]);

  const totalSelected =
    selected.rice +
    selected.teak +
    selected.silk +
    selected.brick +
    selected.spices;

  const adjustResource = (resId: AyutthayaResourceId, delta: number) => {
    if (!merchant) return;
    setSelected((prev) => {
      const nextVal = Math.max(
        0,
        Math.min(merchant.resources[resId], prev[resId] + delta)
      );
      return { ...prev, [resId]: nextVal };
    });
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={() => {}}
      showCloseButton={false}
      closeOnBackdropClick={false}
      closeOnEscape={false}
      title="🌊 พายุน้ำหลากพัดถล่มลุ่มน้ำเจ้าพระยา! (ทอยได้ 7)"
      maxWidth="md"
      {...AYUTTHAYA_DARK_MODAL_PROPS}
    >
      <div className="space-y-4 text-sm text-slate-100">
        <div className="rounded-xl border border-sky-500/45 bg-sky-950/90 p-3 text-xs text-sky-100">
          คุณถือทรัพยากรในมือเกิน 7 ใบ ต้องสละทรัพยากรลงแม่น้ำครึ่งหนึ่ง จำนวน{' '}
          <strong className="text-amber-300">{requiredCount} ใบ</strong> (เลือกแล้ว{' '}
          {totalSelected}/{requiredCount} ใบ)
        </div>

        <div className="space-y-2">
          {AYUTTHAYA_RESOURCE_IDS.map((resId) => {
            const meta = AYUTTHAYA_RESOURCES[resId];
            const owned = merchant?.resources[resId] ?? 0;
            const picked = selected[resId];
            return (
              <div
                key={`discard_${resId}`}
                className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/95 px-3 py-2"
              >
                <div>
                  <span className="font-bold text-white">
                    {meta.emoji} {meta.nameTh}
                  </span>
                  <span className="ml-2 text-xs text-slate-300">
                    (มีในมือ {owned} ใบ)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={picked <= 0}
                    onClick={() => adjustResource(resId, -1)}
                    className="h-7 w-7 cursor-pointer rounded-lg bg-slate-800 font-bold text-white disabled:cursor-default disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-extrabold text-amber-300">
                    {picked}
                  </span>
                  <button
                    type="button"
                    disabled={
                      picked >= owned || totalSelected >= requiredCount
                    }
                    onClick={() => adjustResource(resId, 1)}
                    className="h-7 w-7 cursor-pointer rounded-lg bg-amber-500 font-bold text-slate-950 disabled:cursor-default disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={totalSelected !== requiredCount}
          onClick={() => {
            onSubmitDiscard(selected);
            setSelected(createEmptyResources());
          }}
          className="w-full cursor-pointer rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 shadow disabled:cursor-default disabled:opacity-40"
        >
          🌊 ยืนยันสละทรัพยากร ({totalSelected}/{requiredCount} ใบ)
        </button>
      </div>
    </BaseModal>
  );
};
