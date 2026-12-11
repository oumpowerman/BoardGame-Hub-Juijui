import React from 'react';
import { BaseModal } from '../../ui/BaseModal';
import {
  AYUTTHAYA_MERCHANT_COLORS,
  AYUTTHAYA_RESOURCES,
  AyutthayaGameState,
  FLOODPLAIN_META,
} from '../../../data/ayutthayaData';
import { getTotalResourceCount } from '../../../utils/ayutthayaEngine';
import { AYUTTHAYA_DARK_MODAL_PROPS } from './ayutthayaModalTheme';

export interface AyutthayaMonsoonStealModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: AyutthayaGameState;
  actingPlayerId: string;
  targetHexId: number | null;
  candidateIds: string[];
  onSelectVictim: (victimPlayerId: string) => void;
}

export const AyutthayaMonsoonStealModal: React.FC<
  AyutthayaMonsoonStealModalProps
> = ({
  isOpen,
  onClose,
  gameState,
  actingPlayerId,
  targetHexId,
  candidateIds,
  onSelectVictim,
}) => {
  const targetHex =
    targetHexId !== null ? gameState.hexes[targetHexId] ?? null : null;
  const actingMerchant = gameState.merchants[actingPlayerId];
  const terrainMeta = targetHex
    ? targetHex.terrain === 'floodplain'
      ? FLOODPLAIN_META
      : AYUTTHAYA_RESOURCES[targetHex.terrain]
    : null;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="🌊 เลือกเจ้าสัวที่จะริบทรัพยากร"
      maxWidth="md"
      {...AYUTTHAYA_DARK_MODAL_PROPS}
    >
      <div className="space-y-4 text-sm text-slate-100">
        <div className="rounded-xl border border-sky-500/40 bg-slate-900/95 p-3 text-xs text-sky-100">
          <div>
            <strong className="text-amber-300">
              {actingMerchant?.playerName ?? 'เจ้าสัว'}
            </strong>{' '}
            กำลังเคลื่อนพายุน้ำหลากไปสกัด{' '}
            <strong className="text-white">
              {terrainMeta ? `${terrainMeta.emoji} ${terrainMeta.nameTh}` : 'พื้นที่เป้าหมาย'}
              {targetHex?.numberToken ? ` (เลข ${targetHex.numberToken})` : ''}
            </strong>
          </div>
          <p className="mt-1 text-slate-300">
            มีเจ้าสัวคู่แข่งหลายท่านตั้งหัวเมืองล้อมช่องนี้อยู่ กรุณาเลือก 1 ท่านเพื่อสุ่มริบทรัพยากร 1 ใบ:
          </p>
        </div>

        <div className="space-y-2">
          {candidateIds.map((pid) => {
            const merchant = gameState.merchants[pid];
            if (!merchant) return null;
            const color =
              AYUTTHAYA_MERCHANT_COLORS[
                merchant.colorIndex % AYUTTHAYA_MERCHANT_COLORS.length
              ] ?? AYUTTHAYA_MERCHANT_COLORS[0];
            const cardCount = getTotalResourceCount(merchant.resources);

            return (
              <button
                key={`steal_candidate_${pid}`}
                type="button"
                onClick={() => {
                  onSelectVictim(pid);
                  onClose();
                }}
                className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-slate-900/95 px-4 py-3 text-left transition hover:border-amber-400 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`h-3.5 w-3.5 shrink-0 rounded-full ${color.dotClass}`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-black text-white">
                      {merchant.playerName}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300 tabular-nums">
                      <span>🃏 ถือทรัพยากร {cardCount} ใบ</span>
                      <span aria-hidden="true">·</span>
                      <span>★ {merchant.publicPrestige} บารมี</span>
                    </div>
                  </div>
                </div>

                <span className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-black text-slate-950 shadow">
                  ริบ 1 ใบ
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            เลือกช่องอื่นใหม่
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
