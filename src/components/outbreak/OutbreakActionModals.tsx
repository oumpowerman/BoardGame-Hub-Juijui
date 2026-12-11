import React, { useEffect, useState } from 'react';
import {
  OUTBREAK_ITEMS,
  OUTBREAK_TILES,
  OutbreakBoardTile,
  OutbreakGameState,
  OutbreakPlayerState,
} from '../../data/outbreakData';
import {
  getAdjacentTileIndices,
  OutbreakUsePayload,
} from '../../utils/outbreakEngine';
import { BaseModal } from '../ui/BaseModal';

export type OutbreakTargetActionMode =
  | null
  | { kind: 'handcuffs'; itemInstanceId: string }
  | { kind: 'shotgun'; itemInstanceId: string }
  | { kind: 'whistle'; itemInstanceId: string }
  | { kind: 'student_peek' }
  | { kind: 'nurse_peek' }
  | { kind: 'lure'; sourceKind: 'livestreamer' | 'broadcast_lure' };

interface OutbreakActionModalsProps {
  gameState: OutbreakGameState;
  myPlayer: OutbreakPlayerState;
  sameTileAllies: OutbreakPlayerState[];
  unrevealedAdj: number[];
  bittenPlayers: OutbreakPlayerState[];
  zombieSourceTiles: OutbreakBoardTile[];
  isTradeOpen: boolean;
  onCloseTrade: () => void;
  tradePartnerId: string;
  setTradePartnerId: (id: string) => void;
  tradeMyItemId: string;
  setTradeMyItemId: (id: string) => void;
  tradePartnerItemId: string;
  setTradePartnerItemId: (id: string) => void;
  onProposeTrade: (
    toPlayerId: string,
    offerInstanceId: string,
    requestInstanceId: string
  ) => void;
  targetActionMode: OutbreakTargetActionMode;
  onCloseTargetAction: () => void;
  onUseItemOrSkill: (payload: OutbreakUsePayload) => void;
}

export const OutbreakActionModals: React.FC<OutbreakActionModalsProps> = ({
  gameState,
  myPlayer,
  sameTileAllies,
  unrevealedAdj,
  bittenPlayers,
  zombieSourceTiles,
  isTradeOpen,
  onCloseTrade,
  tradePartnerId,
  setTradePartnerId,
  tradeMyItemId,
  setTradeMyItemId,
  tradePartnerItemId,
  setTradePartnerItemId,
  onProposeTrade,
  targetActionMode,
  onCloseTargetAction,
  onUseItemOrSkill,
}) => {
  const [selectedLureSourceIdx, setSelectedLureSourceIdx] = useState<number | null>(
    null
  );

  useEffect(() => {
    if (targetActionMode?.kind === 'lure') {
      setSelectedLureSourceIdx(zombieSourceTiles[0]?.index ?? null);
    } else {
      setSelectedLureSourceIdx(null);
    }
  }, [targetActionMode, zombieSourceTiles]);

  const activeLureSourceTile =
    zombieSourceTiles.find((t) => t.index === selectedLureSourceIdx) ??
    zombieSourceTiles[0] ??
    null;

  const selectedTradePartner = tradePartnerId
    ? gameState.players[tradePartnerId]
    : sameTileAllies[0];

  const whistleCandidateTiles = gameState.tiles.filter((t) => {
    if (!t.revealed) return false;
    const adj = getAdjacentTileIndices(
      t.index,
      gameState.gridRows,
      gameState.gridCols
    );
    return adj.some((idx) => (gameState.tiles[idx]?.zombies ?? 0) > 0);
  });

  return (
    <>
      {/* Trade Proposal Modal */}
      <BaseModal
        isOpen={isTradeOpen}
        onClose={onCloseTrade}
        title="เสนอแลกเปลี่ยนไอเทม (1 AP)"
        subtitle="แลกได้เฉพาะผู้เล่นที่อยู่ในช่องเดียวกัน"
        maxWidth="md"
        tone="dark"
        panelBorderClass="border-amber-500/45"
        footer={
          <div className="flex gap-2 w-full">
            <button
              type="button"
              onClick={onCloseTrade}
              className="flex-1 min-h-[44px] rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={!selectedTradePartner || !tradeMyItemId || !tradePartnerItemId}
              onClick={() => {
                if (!selectedTradePartner) return;
                onProposeTrade(
                  selectedTradePartner.id,
                  tradeMyItemId,
                  tradePartnerItemId
                );
                onCloseTrade();
              }}
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-black cursor-pointer"
            >
              ส่งคำขอแลกเปลี่ยน
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <div className="font-bold text-slate-300 mb-1.5">1. เลือกเพื่อนในช่องนี้:</div>
            <div className="grid grid-cols-2 gap-1.5">
              {sameTileAllies.map((ally) => (
                <button
                  key={ally.id}
                  type="button"
                  onClick={() => {
                    setTradePartnerId(ally.id);
                    setTradePartnerItemId(ally.hand[0]?.instanceId || '');
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border font-bold cursor-pointer ${
                    selectedTradePartner?.id === ally.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-white'
                      : 'bg-[#152030] border-slate-700 text-slate-200'
                  }`}
                >
                  {ally.name} ({ally.hand.length} ชิ้น)
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-bold text-slate-200 mb-1.5">2. ของที่คุณจะให้:</div>
            <div className="grid grid-cols-2 gap-1.5">
              {myPlayer.hand.map((h) => (
                <button
                  key={h.instanceId}
                  type="button"
                  onClick={() => setTradeMyItemId(h.instanceId)}
                  className={`min-h-[42px] px-2.5 rounded-xl border text-left truncate cursor-pointer ${
                    tradeMyItemId === h.instanceId
                      ? 'bg-amber-500/20 border-amber-400 text-white font-bold'
                      : 'bg-[#152030] border-slate-700 text-slate-200'
                  }`}
                >
                  {OUTBREAK_ITEMS[h.itemId].emoji} {OUTBREAK_ITEMS[h.itemId].nameTh}
                </button>
              ))}
            </div>
          </div>

          {selectedTradePartner && (
            <div>
              <div className="font-bold text-slate-200 mb-1.5">
                3. ของที่อยากได้จาก {selectedTradePartner.name}:
              </div>
              {selectedTradePartner.hand.length === 0 ? (
                <div className="text-slate-300">เพื่อนคนนี้ไม่มีของในกระเป๋า</div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {selectedTradePartner.hand.map((h) => (
                    <button
                      key={h.instanceId}
                      type="button"
                      onClick={() => setTradePartnerItemId(h.instanceId)}
                      className={`min-h-[42px] px-2.5 rounded-xl border text-left truncate cursor-pointer ${
                        tradePartnerItemId === h.instanceId
                          ? 'bg-emerald-500/20 border-emerald-400 text-white font-bold'
                          : 'bg-[#152030] border-slate-700 text-slate-200'
                      }`}
                    >
                      {OUTBREAK_ITEMS[h.itemId].emoji}{' '}
                      {OUTBREAK_ITEMS[h.itemId].nameTh}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </BaseModal>

      {/* Target Picker Modal for PvP items / Active Skills / Lure */}
      <BaseModal
        isOpen={Boolean(targetActionMode)}
        onClose={onCloseTargetAction}
        title="เลือกเป้าหมาย"
        maxWidth="sm"
        tone="dark"
        panelBorderClass="border-emerald-500/45"
      >
        <div className="space-y-2 text-xs">
          {(targetActionMode?.kind === 'handcuffs' ||
            targetActionMode?.kind === 'shotgun') &&
            sameTileAllies
              .filter((ally) =>
                targetActionMode.kind === 'shotgun' ? ally.hand.length > 0 : true
              )
              .map((ally) => (
                <button
                  key={ally.id}
                  type="button"
                  onClick={() => {
                    onUseItemOrSkill({
                      kind: 'item',
                      itemInstanceId: targetActionMode.itemInstanceId,
                      targetPlayerId: ally.id,
                    });
                    onCloseTargetAction();
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-rose-900/60 hover:bg-rose-600 border border-rose-500/60 text-white font-black flex items-center justify-between cursor-pointer"
                >
                  <span>
                    {ally.name}{' '}
                    {targetActionMode.kind === 'shotgun'
                      ? `(${ally.hand.length} ชิ้น)`
                      : ''}
                  </span>
                  <span>เลือกเป้าหมาย</span>
                </button>
              ))}

          {targetActionMode?.kind === 'student_peek' &&
            unrevealedAdj.map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onUseItemOrSkill({
                    kind: 'character_skill',
                    targetTileIndex: idx,
                  });
                  onCloseTargetAction();
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-emerald-950/60 border border-emerald-400/50 text-emerald-200 font-bold cursor-pointer"
              >
                เปิดหมอกช่องแถว {gameState.tiles[idx].row + 1} คอลัมน์{' '}
                {gameState.tiles[idx].col + 1}
              </button>
            ))}

          {targetActionMode?.kind === 'nurse_peek' &&
            bittenPlayers.map((bp) => (
              <button
                key={bp.id}
                type="button"
                onClick={() => {
                  onUseItemOrSkill({
                    kind: 'character_skill',
                    targetPlayerId: bp.id,
                  });
                  onCloseTargetAction();
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-sky-950/60 border border-sky-400/50 text-sky-200 font-bold cursor-pointer"
              >
                🩺 แอบตรวจชีพจรของ {bp.name}
              </button>
            ))}

          {targetActionMode?.kind === 'whistle' &&
            (whistleCandidateTiles.length === 0 ? (
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-center">
                ยังไม่มีซอมบี้ในช่องรอบข้างให้ดึงเข้าช่องที่เปิดหมอกแล้ว
              </div>
            ) : (
              whistleCandidateTiles.map((t) => (
                <button
                  key={t.index}
                  type="button"
                  onClick={() => {
                    onUseItemOrSkill({
                      kind: 'item',
                      itemInstanceId: targetActionMode.itemInstanceId,
                      targetTileIndex: t.index,
                    });
                    onCloseTargetAction();
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-amber-950/60 border border-amber-400/40 text-amber-200 font-bold cursor-pointer"
                >
                  ยิงพลุที่ {OUTBREAK_TILES[t.typeId].emoji}{' '}
                  {OUTBREAK_TILES[t.typeId].nameTh}
                </button>
              ))
            ))}

          {targetActionMode?.kind === 'lure' && activeLureSourceTile && (
            <div className="space-y-2.5">
              {zombieSourceTiles.length > 1 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-slate-300">
                    1. เลือกช่องต้นทางที่มีซอมบี้:
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {zombieSourceTiles.map((src) => (
                      <button
                        key={src.index}
                        type="button"
                        onClick={() => setSelectedLureSourceIdx(src.index)}
                        className={`min-h-[40px] px-2.5 rounded-xl border text-left text-[11px] font-bold truncate cursor-pointer ${
                          activeLureSourceTile.index === src.index
                            ? 'bg-emerald-500/20 border-emerald-400 text-white'
                            : 'bg-[#152030] border-slate-700 text-slate-200'
                        }`}
                      >
                        {OUTBREAK_TILES[src.typeId].emoji}{' '}
                        {OUTBREAK_TILES[src.typeId].nameTh} (🧟{src.zombies})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-300">
                  {zombieSourceTiles.length > 1
                    ? '2. เลือกช่องปลายทางที่จะล่อซอมบี้ไป:'
                    : 'เลือกช่องปลายทางที่จะล่อซอมบี้ไป:'}
                </div>
                {gameState.tiles
                  .filter(
                    (t) => t.revealed && t.index !== activeLureSourceTile.index
                  )
                  .map((t) => (
                    <button
                      key={t.index}
                      type="button"
                      onClick={() => {
                        onUseItemOrSkill({
                          kind:
                            targetActionMode.sourceKind === 'broadcast_lure'
                              ? 'broadcast_lure'
                              : 'character_skill',
                          sourceTileIndex: activeLureSourceTile.index,
                          targetTileIndex: t.index,
                        });
                        onCloseTargetAction();
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-amber-950/60 border border-amber-400/40 text-amber-200 font-bold cursor-pointer"
                    >
                      ล่อซอมบี้จาก{' '}
                      {OUTBREAK_TILES[activeLureSourceTile.typeId].nameTh} →{' '}
                      {OUTBREAK_TILES[t.typeId].nameTh}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </BaseModal>
    </>
  );
};
