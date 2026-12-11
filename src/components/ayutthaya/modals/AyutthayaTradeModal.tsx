import React, { useEffect, useState } from 'react';
import { BaseModal } from '../../ui/BaseModal';
import {
  AYUTTHAYA_RESOURCE_IDS,
  AYUTTHAYA_RESOURCES,
  AyutthayaGameState,
  AyutthayaResourceId,
} from '../../../data/ayutthayaData';
import { getPlayerTradeRates } from '../../../utils/ayutthayaEngine';
import { AYUTTHAYA_DARK_MODAL_PROPS } from './ayutthayaModalTheme';

export interface AyutthayaTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: AyutthayaGameState;
  currentPlayerId: string;
  onExecutePortTrade: (
    giveRes: AyutthayaResourceId,
    wantRes: AyutthayaResourceId
  ) => void;
  onProposePlayerTrade: (
    giveRes: AyutthayaResourceId,
    giveAmount: number,
    wantRes: AyutthayaResourceId,
    wantAmount: number
  ) => void;
}

export const AyutthayaTradeModal: React.FC<AyutthayaTradeModalProps> = ({
  isOpen,
  onClose,
  gameState,
  currentPlayerId,
  onExecutePortTrade,
  onProposePlayerTrade,
}) => {
  const [tab, setTab] = useState<'port' | 'player'>('port');
  const [giveRes, setGiveRes] = useState<AyutthayaResourceId>('rice');
  const [wantRes, setWantRes] = useState<AyutthayaResourceId>('spices');
  const [giveAmount, setGiveAmount] = useState<number>(1);
  const [wantAmount, setWantAmount] = useState<number>(1);

  const merchant = gameState.merchants[currentPlayerId];
  const ownedGiveCount = merchant?.resources[giveRes] ?? 0;
  const maxGiveAmount = Math.max(1, ownedGiveCount);

  useEffect(() => {
    setGiveAmount((prev) => Math.max(1, Math.min(maxGiveAmount, prev)));
  }, [giveRes, maxGiveAmount, isOpen]);

  const rates = getPlayerTradeRates(gameState, currentPlayerId);
  const currentRatio = rates[giveRes];
  const canDoPortTrade =
    merchant &&
    giveRes !== wantRes &&
    merchant.resources[giveRes] >= currentRatio;

  const canDoPlayerOffer =
    merchant &&
    giveRes !== wantRes &&
    giveAmount >= 1 &&
    wantAmount >= 1 &&
    merchant.resources[giveRes] >= giveAmount;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="⚓ กรมท่า & ตลาดสำเภาการค้าอโยธยา"
      maxWidth="lg"
      {...AYUTTHAYA_DARK_MODAL_PROPS}
    >
      <div className="space-y-4 text-sm text-slate-100">
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-amber-500/35 bg-slate-900/95 p-1">
          <button
            type="button"
            onClick={() => setTab('port')}
            className={`cursor-pointer rounded-lg py-2 text-xs font-bold ${
              tab === 'port'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            ⚓ ค้าขายกับท่าเรือสำเภา ({currentRatio}:1)
          </button>
          <button
            type="button"
            onClick={() => setTab('player')}
            className={`cursor-pointer rounded-lg py-2 text-xs font-bold ${
              tab === 'player'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            🤝 ยื่นข้อเสนอแลกกับเจ้าสัวอื่น
          </button>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 p-3">
          <div className="mb-2 text-xs font-bold text-amber-300">
            1. เลือกสินค้าที่คุณต้องการส่งออก (ในมือคุณ):
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {AYUTTHAYA_RESOURCE_IDS.map((resId) => {
              const meta = AYUTTHAYA_RESOURCES[resId];
              const owned = merchant?.resources[resId] ?? 0;
              const rate = rates[resId];
              const isSelected = giveRes === resId;
              return (
                <button
                  key={`give_${resId}`}
                  type="button"
                  onClick={() => setGiveRes(resId)}
                  className={`flex cursor-pointer flex-col items-center rounded-xl border p-2 text-center ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/25 text-white shadow'
                      : 'border-slate-700 bg-slate-800/90 text-slate-200'
                  }`}
                >
                  <span className="text-lg">{meta.emoji}</span>
                  <span className="mt-0.5 text-[11px] font-bold">
                    {meta.nameTh}
                  </span>
                  <span className="text-[10px] text-amber-300">
                    มี {owned} ใบ
                  </span>
                  {tab === 'port' && (
                    <span className="mt-0.5 rounded bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-300">
                      อัตรา {rate}:1
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 p-3">
          <div className="mb-2 text-xs font-bold text-emerald-300">
            2. เลือกสินค้าที่คุณต้องการแลกรับเข้ามา:
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {AYUTTHAYA_RESOURCE_IDS.map((resId) => {
              const meta = AYUTTHAYA_RESOURCES[resId];
              const isSelected = wantRes === resId;
              return (
                <button
                  key={`want_${resId}`}
                  type="button"
                  onClick={() => setWantRes(resId)}
                  className={`flex cursor-pointer flex-col items-center rounded-xl border p-2 text-center ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-500/25 text-white shadow'
                      : 'border-slate-700 bg-slate-800/90 text-slate-200'
                  }`}
                >
                  <span className="text-lg">{meta.emoji}</span>
                  <span className="mt-0.5 text-[11px] font-bold">
                    {meta.nameTh}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {tab === 'port' ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/85 p-3 text-xs text-amber-100">
            ส่งออก{' '}
            <strong className="text-amber-300">
              {AYUTTHAYA_RESOURCES[giveRes].emoji}{' '}
              {AYUTTHAYA_RESOURCES[giveRes].nameTh} {currentRatio} ใบ
            </strong>{' '}
            เพื่อแลกรับ{' '}
            <strong className="text-emerald-300">
              {AYUTTHAYA_RESOURCES[wantRes].emoji}{' '}
              {AYUTTHAYA_RESOURCES[wantRes].nameTh} 1 ใบ
            </strong>{' '}
            จากพระคลัง/ท่าเรือสำเภาทันที
          </div>
        ) : (
          <div className="space-y-2.5">
            {gameState.pendingTradeOffer && (
              <div className="rounded-xl border border-amber-400/50 bg-amber-950/85 px-3 py-2 text-xs text-amber-200">
                ⚠️ ขณะนี้มีข้อเสนอการค้าค้างอยู่ การส่งข้อเสนอใหม่จะแทนที่ข้อเสนอเดิม
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-700 bg-slate-900/95 p-3 text-xs">
              <div>
                <label className="block font-bold text-amber-300">
                  จำนวนที่มอบให้:
                </label>
                <input
                  type="number"
                  min={1}
                  max={maxGiveAmount}
                  value={giveAmount}
                  onChange={(e) =>
                    setGiveAmount(
                      Math.min(
                        maxGiveAmount,
                        Math.max(1, Number(e.target.value) || 1)
                      )
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-emerald-300">
                  จำนวนที่ต้องการรับ:
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={wantAmount}
                  onChange={(e) =>
                    setWantAmount(
                      Math.min(5, Math.max(1, Number(e.target.value) || 1))
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            ปิดหน้าต่าง
          </button>
          {tab === 'port' ? (
            <button
              type="button"
              disabled={!canDoPortTrade}
              onClick={() => {
                onExecutePortTrade(giveRes, wantRes);
                onClose();
              }}
              className="cursor-pointer rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow disabled:cursor-default disabled:opacity-40"
            >
              ⚓ ยืนยันแลกผ่านท่าเรือ ({currentRatio}:1)
            </button>
          ) : (
            <button
              type="button"
              disabled={!canDoPlayerOffer}
              onClick={() => {
                onProposePlayerTrade(giveRes, giveAmount, wantRes, wantAmount);
                onClose();
              }}
              className="cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow disabled:cursor-default disabled:opacity-40"
            >
              🤝 ส่งคำร้องแลกเปลี่ยนให้เจ้าสัวอื่น
            </button>
          )}
        </div>
      </div>
    </BaseModal>
  );
};
