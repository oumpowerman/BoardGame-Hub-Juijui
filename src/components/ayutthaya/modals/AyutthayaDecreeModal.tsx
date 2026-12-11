import React, { useState } from 'react';
import { BaseModal } from '../../ui/BaseModal';
import {
  AYUTTHAYA_DECREE_META,
  AYUTTHAYA_RESOURCE_IDS,
  AYUTTHAYA_RESOURCES,
  AyutthayaDecreeCardInstance,
  AyutthayaGameState,
  AyutthayaResourceId,
} from '../../../data/ayutthayaData';
import {
  canAffordAction,
  getValidBuildCanalEdges,
  PlayRoyalDecreePayload,
} from '../../../utils/ayutthayaEngine';

import { AYUTTHAYA_DARK_MODAL_PROPS } from './ayutthayaModalTheme';

export interface AyutthayaDecreeModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: AyutthayaGameState;
  currentPlayerId: string;
  isMyActionTurn: boolean;
  onBuyDecree: () => void;
  onPlayDecree: (
    cardInstanceId: string,
    payload: PlayRoyalDecreePayload
  ) => void;
}

export const AyutthayaDecreeModal: React.FC<AyutthayaDecreeModalProps> = ({
  isOpen,
  onClose,
  gameState,
  currentPlayerId,
  isMyActionTurn,
  onBuyDecree,
  onPlayDecree,
}) => {
  const [res1, setRes1] = useState<AyutthayaResourceId>('rice');
  const [res2, setRes2] = useState<AyutthayaResourceId>('spices');
  const [monopolyRes, setMonopolyRes] =
    useState<AyutthayaResourceId>('spices');

  const merchant = gameState.merchants[currentPlayerId];
  const canBuy =
    isMyActionTurn &&
    merchant &&
    gameState.decreeDeck.length > 0 &&
    canAffordAction(merchant.resources, 'royal_decree');

  const decreeHand: AyutthayaDecreeCardInstance[] =
    merchant?.decreeHand ?? [];

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="📜 สารตราจากราชสำนักอโยธยา (Royal Decrees)"
      maxWidth="lg"
      {...AYUTTHAYA_DARK_MODAL_PROPS}
    >
      <div className="space-y-4 text-sm text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/45 bg-amber-950/85 p-3.5">
          <div>
            <div className="font-bold text-amber-200">
              📜 จั่วการ์ดสารตราใหม่ (คงเหลือในสำรับ{' '}
              {gameState.decreeDeck.length} ใบ)
            </div>
            <div className="mt-0.5 text-xs text-amber-100/90">
              ต้นทุน: 🌾 ข้าว 1 + 🧣 ผ้าไหม 1 + 🏺 ดีบุก/เครื่องเทศ 1
            </div>
          </div>
          <button
            type="button"
            disabled={!canBuy}
            onClick={onBuyDecree}
            className="cursor-pointer rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow disabled:cursor-default disabled:opacity-40"
          >
            + จั่วการ์ดสารตรา 1 ใบ
          </button>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 p-3 text-xs">
          <div className="mb-2 font-bold text-amber-100">
            ตัวเลือกทรัพยากรสำหรับการ์ด &ldquo;เจ้ากรมท่า&rdquo; หรือ
            &ldquo;ผูกขาดพระคลังสินค้า&rdquo;:
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <label className="text-[11px] text-amber-300">
                เจ้ากรมท่า (ใบที่ 1):
              </label>
              <select
                value={res1}
                onChange={(e) =>
                  setRes1(e.target.value as AyutthayaResourceId)
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white"
              >
                {AYUTTHAYA_RESOURCE_IDS.map((r) => (
                  <option key={`r1_${r}`} value={r}>
                    {AYUTTHAYA_RESOURCES[r].emoji}{' '}
                    {AYUTTHAYA_RESOURCES[r].nameTh}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-amber-300">
                เจ้ากรมท่า (ใบที่ 2):
              </label>
              <select
                value={res2}
                onChange={(e) =>
                  setRes2(e.target.value as AyutthayaResourceId)
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white"
              >
                {AYUTTHAYA_RESOURCE_IDS.map((r) => (
                  <option key={`r2_${r}`} value={r}>
                    {AYUTTHAYA_RESOURCES[r].emoji}{' '}
                    {AYUTTHAYA_RESOURCES[r].nameTh}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-rose-300">
                ผูกขาดพระคลังสินค้า:
              </label>
              <select
                value={monopolyRes}
                onChange={(e) =>
                  setMonopolyRes(e.target.value as AyutthayaResourceId)
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white"
              >
                {AYUTTHAYA_RESOURCE_IDS.map((r) => (
                  <option key={`mono_${r}`} value={r}>
                    {AYUTTHAYA_RESOURCES[r].emoji}{' '}
                    {AYUTTHAYA_RESOURCES[r].nameTh}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-amber-100">
            การ์ดสารตราในครอบครองของคุณ ({decreeHand.length} ใบ · ใช้ได้เทิร์นละ
            1 ใบ):
          </div>
          {decreeHand.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-6 text-center text-xs text-slate-300">
              ยังไม่มีการ์ดสารตราในมือ
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {decreeHand.map((card) => {
                const meta = AYUTTHAYA_DECREE_META[card.type];
                const boughtThisTurn =
                  card.boughtTurnNumber === gameState.turnNumber;
                const noCanalEdge =
                  card.type === 'shortcut_canal' &&
                  getValidBuildCanalEdges(gameState, currentPlayerId).length ===
                    0;
                const canPlay =
                  isMyActionTurn &&
                  !gameState.decreePlayedThisTurn &&
                  !card.played &&
                  card.type !== 'heritage_temple' &&
                  !boughtThisTurn &&
                  !noCanalEdge;

                return (
                  <div
                    key={card.id}
                    className={`flex flex-col justify-between rounded-xl border p-3 ${
                      card.played
                        ? 'border-slate-800 bg-slate-900/80 opacity-60'
                        : 'border-amber-500/45 bg-slate-900/95'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-amber-200">
                          {meta.emoji} {meta.nameTh}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          {card.type === 'heritage_temple'
                            ? '+1 บารมีอัตโนมัติ'
                            : card.played
                            ? 'ใช้แล้ว'
                            : boughtThisTurn
                            ? 'เพิ่งจั่วเทิร์นนี้'
                            : noCanalEdge
                            ? 'ไม่มีขอบว่าง'
                            : 'พร้อมใช้งาน'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-200">
                        {meta.descTh}
                      </p>
                    </div>

                    {card.type !== 'heritage_temple' && !card.played && (
                      <button
                        type="button"
                        disabled={!canPlay}
                        onClick={() => {
                          onPlayDecree(card.id, {
                            resource1: res1,
                            resource2: res2,
                            monopolyResource: monopolyRes,
                          });
                          onClose();
                        }}
                        className="mt-3 w-full cursor-pointer rounded-lg bg-amber-500 py-1.5 text-xs font-extrabold text-slate-950 shadow disabled:cursor-default disabled:opacity-40"
                      >
                        ประกาศใช้สารตรานี้
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
