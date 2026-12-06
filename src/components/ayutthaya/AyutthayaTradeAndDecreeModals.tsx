import React, { useState } from 'react';
import { BaseModal } from '../BaseModal';
import {
  AYUTTHAYA_BUILDING_COSTS,
  AYUTTHAYA_DECREE_META,
  AYUTTHAYA_RESOURCE_IDS,
  AYUTTHAYA_RESOURCES,
  AyutthayaDecreeCardInstance,
  AyutthayaGameState,
  AyutthayaResourceId,
} from '../../data/ayutthayaData';
import {
  canAffordAction,
  createEmptyResources,
  getPlayerTradeRates,
  PlayRoyalDecreePayload,
} from '../../utils/ayutthayaEngine';

// ============================================================================
// 1. Maritime Port & Player Trade Modal (ตลาดการค้า & ท่าเรือสำเภา)
// ============================================================================

interface AyutthayaTradeModalProps {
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
    >
      <div className="space-y-4 text-sm text-slate-100">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-amber-500/30 bg-slate-900/90 p-1">
          <button
            type="button"
            onClick={() => setTab('port')}
            className={`rounded-lg py-2 text-xs font-bold ${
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
            className={`rounded-lg py-2 text-xs font-bold ${
              tab === 'player'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            🤝 ยื่นข้อเสนอแลกกับเจ้าสัวอื่น
          </button>
        </div>

        {/* Give Resource Selection */}
        <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 p-3">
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
                  className={`flex flex-col items-center rounded-xl border p-2 text-center ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/25 text-white shadow'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300'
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
                    <span className="mt-0.5 rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-300">
                      อัตรา {rate}:1
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Want Resource Selection */}
        <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 p-3">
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
                  className={`flex flex-col items-center rounded-xl border p-2 text-center ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-500/25 text-white shadow'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300'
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
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-3 text-xs text-amber-100">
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
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-xs">
            <div>
              <label className="block font-bold text-amber-300">
                จำนวนที่มอบให้:
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, merchant?.resources[giveRes] ?? 1)}
                value={giveAmount}
                onChange={(e) =>
                  setGiveAmount(Math.max(1, Number(e.target.value) || 1))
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
                  setWantAmount(Math.max(1, Number(e.target.value) || 1))
                }
                className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700"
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
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow disabled:opacity-40"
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
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow disabled:opacity-40"
            >
              🤝 ส่งคำร้องแลกเปลี่ยนให้เจ้าสัวอื่น
            </button>
          )}
        </div>
      </div>
    </BaseModal>
  );
};

// ============================================================================
// 2. Royal Decree Hand & Purchase Modal (การ์ดสารตราจากราชสำนัก)
// ============================================================================

interface AyutthayaDecreeModalProps {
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
    >
      <div className="space-y-4 text-sm text-slate-100">
        {/* Buy Royal Decree Card Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5">
          <div>
            <div className="font-bold text-amber-200">
              📜 จั่วการ์ดสารตราใหม่ (คงเหลือในสำรับ {gameState.decreeDeck.length}{' '}
              ใบ)
            </div>
            <div className="mt-0.5 text-xs text-amber-100/80">
              ต้นทุน: 🌾 ข้าว 1 + 🧣 ผ้าไหม 1 + 🏺 ดีบุก/เครื่องเทศ 1
            </div>
          </div>
          <button
            type="button"
            disabled={!canBuy}
            onClick={onBuyDecree}
            className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow disabled:opacity-40"
          >
            + จั่วการ์ดสารตรา 1 ใบ
          </button>
        </div>

        {/* Resource Selection Controls for Krom Tha & Royal Monopoly */}
        <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 p-3 text-xs">
          <div className="mb-2 font-bold text-slate-300">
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

        {/* Cards in Hand */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-300">
            การ์ดสารตราในครอบครองของคุณ ({decreeHand.length} ใบ · ใช้ได้เทิร์นละ 1
            ใบ):
          </div>
          {decreeHand.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
              ยังไม่มีการ์ดสารตราในมือ
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {decreeHand.map((card) => {
                const meta = AYUTTHAYA_DECREE_META[card.type];
                const boughtThisTurn =
                  card.boughtTurnNumber === gameState.turnNumber;
                const canPlay =
                  isMyActionTurn &&
                  !gameState.decreePlayedThisTurn &&
                  !card.played &&
                  card.type !== 'heritage_temple' &&
                  !boughtThisTurn;

                return (
                  <div
                    key={card.id}
                    className={`flex flex-col justify-between rounded-xl border p-3 ${
                      card.played
                        ? 'border-slate-800 bg-slate-900/40 opacity-60'
                        : 'border-amber-500/40 bg-slate-900/90'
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
                            : 'พร้อมใช้งาน'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-300">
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
                        className="mt-3 w-full rounded-lg bg-amber-500 py-1.5 text-xs font-extrabold text-slate-950 shadow disabled:opacity-40"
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
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-300"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </BaseModal>
  );
};

// ============================================================================
// 3. Monsoon Flood Discard Modal (สละทรัพยากรครึ่งหนึ่งเมื่อทอยได้ 7)
// ============================================================================

interface AyutthayaMonsoonDiscardModalProps {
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
      title="🌊 พายุน้ำหลากพัดถล่มลุ่มน้ำเจ้าพระยา! (ทอยได้ 7)"
      maxWidth="md"
    >
      <div className="space-y-4 text-sm text-slate-100">
        <div className="rounded-xl border border-sky-500/40 bg-sky-950/40 p-3 text-xs text-sky-100">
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
                className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2"
              >
                <div>
                  <span className="font-bold">
                    {meta.emoji} {meta.nameTh}
                  </span>
                  <span className="ml-2 text-xs text-slate-400">
                    (มีในมือ {owned} ใบ)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={picked <= 0}
                    onClick={() => adjustResource(resId, -1)}
                    className="h-7 w-7 rounded-lg bg-slate-800 font-bold text-white disabled:opacity-40"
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
                    className="h-7 w-7 rounded-lg bg-amber-500 font-bold text-slate-950 disabled:opacity-40"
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
          className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 shadow disabled:opacity-40"
        >
          🌊 ยืนยันสละทรัพยากร ({totalSelected}/{requiredCount} ใบ)
        </button>
      </div>
    </BaseModal>
  );
};

// ============================================================================
// 4. Ayutthaya Rule Guide Modal (คู่มือกติกาบุกเบิกอโยธยา)
// ============================================================================

interface AyutthayaRuleGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AyutthayaRuleGuideModal: React.FC<
  AyutthayaRuleGuideModalProps
> = ({ isOpen, onClose }) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="📖 คู่มือเจ้าสัว: บุกเบิกอโยธยา (Ayutthaya: Golden Trade)"
      maxWidth="lg"
    >
      <div className="space-y-4 text-xs leading-relaxed text-slate-200">
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3">
          <div className="font-bold text-amber-300">
            🏆 เป้าหมายชัยชนะ (เจ้าสัวเอกแห่งอโยธยา)
          </div>
          <p className="mt-1">
            ผู้เล่นคนแรกที่สะสม <strong>คะแนนบารมี (Prestige Points)</strong>{' '}
            ครบ <strong>10 คะแนน</strong> ในเทิร์นของตนเอง จะเป็นผู้ชนะทันที!
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900/70 p-3">
          <div className="font-bold text-amber-300">
            🏗️ ตารางสิ่งก่อสร้างและต้นทุนทรัพยากร
          </div>
          {Object.values(AYUTTHAYA_BUILDING_COSTS).map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2 last:border-none last:pb-0"
            >
              <div>
                <div className="font-bold text-white">
                  {item.emoji} {item.nameTh}
                </div>
                <div className="text-slate-400">{item.shortDescTh}</div>
              </div>
              <span className="shrink-0 rounded-md bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
                {item.prestigePoints}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
          <div className="font-bold text-sky-300">
            🌊 กติกาพิเศษเมื่อทอยได้ 7: &ldquo;พายุน้ำหลาก&rdquo;
          </div>
          <ul className="mt-1 list-inside list-disc space-y-1 text-slate-300">
            <li>
              ผู้เล่นที่ถือการ์ดทรัพยากรในมือ <strong>เกิน 7 ใบ</strong>{' '}
              ต้องสละการ์ดครึ่งหนึ่ง (ปัดเศษลง)
            </li>
            <li>
              ผู้เล่นเจ้าของเทิร์นย้ายหมาก <strong>พายุน้ำหลาก (🌊)</strong>{' '}
              ไปวางบนช่องใดก็ได้ (ช่องนั้นจะไม่ผลิตทรัพยากรจนกว่าพายุจะย้ายออก)
              และสุ่มริบทรัพยากร 1 ใบจากผู้เล่นที่มีหมู่บ้าน/เมืองท่าติดช่องนั้น
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
          <div className="font-bold text-emerald-300">
            🎖️ ตำแหน่งเกียรติยศพิเศษ (+2 คะแนนบารมี)
          </div>
          <ul className="mt-1 list-inside list-disc space-y-1 text-slate-300">
            <li>
              <strong>🛶 เจ้าแห่งเส้นทางน้ำ (+2 บารมี):</strong>{' '}
              ผู้เล่นคนแรกที่เชื่อมคลองต่อเนื่องกันอย่างน้อย 5 เส้น (เปลี่ยนมือเมื่อมีผู้ขุดยาวกว่า)
            </li>
            <li>
              <strong>⛵ แม่ทัพใหญ่กรุงศรีฯ (+2 บารมี):</strong>{' '}
              ผู้เล่นคนแรกที่เปิดใช้การ์ด &ldquo;กองเรือลาดตระเวน&rdquo; ครบ 3 ใบ
              (เปลี่ยนมือเมื่อมีผู้เปิดใช้มากกว่า)
            </li>
          </ul>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-amber-500 px-4 py-2 font-extrabold text-slate-950"
          >
            เข้าใจกติกาแล้ว
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
