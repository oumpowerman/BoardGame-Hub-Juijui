import React from 'react';
import { Check, Wrench, X } from 'lucide-react';
import { FirestorePlayer } from '../../firebase/tableService';
import {
  SabCardDef,
  SabToolType,
  getSabToolLabel,
} from '../../data/saboteurCards';
import { SAB_GOAL_COORDS, SabBoardMap } from '../../utils/saboteurEngine';
import { SaboteurTileSvg } from './SaboteurTileSvg';
import { Saboteur3DCardPreview } from './three3d/Saboteur3DCardPreview';

export interface SaboteurMobileActionPanelProps {
  isMyTurn: boolean;
  isBusy: boolean;
  discardMode: boolean;
  is3DMineMode: boolean;
  suppress3DPreview: boolean;
  selectedCardId: string | null;
  selectedDef: SabCardDef | null;
  isSelectedPath: boolean;
  isSelectedAction: boolean;
  rotated: boolean;
  isBlockedFromPath: boolean;
  validPathCount: number;
  board: SabBoardMap;
  players: FirestorePlayer[];
  myPlayer: FirestorePlayer | undefined;
  brokenTools: SabToolType[];
  discardSelectedIds: string[];
  repairToolChoice: SabToolType | null;
  onClearSelection: () => void;
  onSelfTheft: () => void;
  onMapGoalSlot: (slotIndex: number) => void;
  onPlayerTargetAction: (targetPlayerId: string, toolToFix?: SabToolType) => void;
  onSelectRepairToolChoice: (tool: SabToolType | null) => void;
  onConfirmDiscard: () => void;
}

export const SaboteurMobileActionPanel: React.FC<
  SaboteurMobileActionPanelProps
> = ({
  isMyTurn,
  isBusy,
  discardMode,
  is3DMineMode,
  suppress3DPreview,
  selectedCardId,
  selectedDef,
  isSelectedPath,
  isSelectedAction,
  rotated,
  isBlockedFromPath,
  validPathCount,
  board,
  players,
  myPlayer,
  brokenTools,
  discardSelectedIds,
  repairToolChoice,
  onClearSelection,
  onSelfTheft,
  onMapGoalSlot,
  onPlayerTargetAction,
  onSelectRepairToolChoice,
  onConfirmDiscard,
}) => {
  if (!isMyTurn) return null;

  return (
    <>
      {/* Selected Path Card Live 3D Turntable Preview Strip (instant 180° orientation check) */}
      {!discardMode &&
        isSelectedPath &&
        selectedCardId &&
        selectedDef &&
        is3DMineMode &&
        !suppress3DPreview && (
          <div className="p-3 rounded-2xl bg-stone-900/95 border border-amber-500/60 flex items-center gap-3">
            <div className="w-20 h-20 shrink-0">
              <Saboteur3DCardPreview
                cardId={selectedCardId}
                rotated={rotated}
                interactiveSpin={false}
                className="w-full h-full"
                fallback={
                  <div className="w-full h-full p-1 rounded-xl bg-stone-950 border border-stone-700">
                    <SaboteurTileSvg cardId={selectedCardId} rotated={rotated} />
                  </div>
                }
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] font-bold text-amber-400">
                พรีวิวโมเดลอุโมงค์ 3D {rotated ? '· หมุน 180°' : '· ทิศปกติ'}
              </div>
              <div className="text-sm font-black text-white truncate">
                {selectedDef.nameTh}
              </div>
              <div className="text-[11px] text-stone-300">
                {isBlockedFromPath
                  ? 'ติดสถานะห้ามวางอุโมงค์ — กดทิ้งไพ่หรือซ่อมอุปกรณ์ก่อน'
                  : validPathCount > 0
                  ? `แตะแท่นสีทองบนเหมือง 3D เพื่อวาง (${validPathCount} ตำแหน่ง)`
                  : 'ยังไม่มีช่องวางในทิศนี้ ลองกดหมุน 180° หรือเลือกใบอื่น'}
              </div>
            </div>
            <button
              type="button"
              onClick={onClearSelection}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="ยกเลิกการ์ดที่เลือก"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

      {/* Contextual Action Tray when Action Card is Selected */}
      {!discardMode && selectedDef?.kind === 'action' && (
        <div className="p-3.5 rounded-2xl bg-stone-900 border-2 border-amber-500/70 space-y-3">
          <div className="flex items-start justify-between gap-3">
            {is3DMineMode && selectedCardId && !suppress3DPreview && (
              <div className="w-20 h-20 shrink-0">
                <Saboteur3DCardPreview
                  cardId={selectedCardId}
                  interactiveSpin
                  className="w-full h-full"
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-black text-amber-300">
                ใช้การ์ด: {selectedDef.nameTh}
              </h4>
              <p className="text-xs text-stone-300 mt-0.5">
                {selectedDef.descriptionTh}
              </p>
            </div>
            <button
              type="button"
              onClick={onClearSelection}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="ยกเลิกการ์ดที่เลือก"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {selectedDef.actionType === 'theft' && (
            <button
              type="button"
              disabled={isBusy || Boolean(myPlayer?.sabHasTheft)}
              onClick={onSelfTheft}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-black text-xs cursor-pointer"
            >
              {myPlayer?.sabHasTheft
                ? 'คุณวางการ์ดลอบขโมยทองไว้แล้ว'
                : 'วางการ์ดลอบขโมยทองไว้หน้าตัวเอง'}
            </button>
          )}

          {selectedDef.actionType === 'map' && (
            <div className="grid grid-cols-3 gap-2">
              {SAB_GOAL_COORDS.map((g) => {
                const tile = board[`${g.x},${g.y}`];
                const alreadyRevealed = Boolean(tile?.revealed);
                return (
                  <button
                    key={g.slotIndex}
                    type="button"
                    disabled={isBusy || alreadyRevealed}
                    onClick={() => onMapGoalSlot(g.slotIndex)}
                    className="min-h-[44px] px-2 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500 hover:text-stone-950 disabled:opacity-40 border border-amber-500/50 text-amber-200 text-xs font-black cursor-pointer"
                  >
                    {alreadyRevealed ? `${g.label} (เปิดแล้ว)` : `ส่อง${g.label}`}
                  </button>
                );
              })}
            </div>
          )}

          {(selectedDef.targetKind === 'other_player' ||
            selectedDef.targetKind === 'any_player') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {players
                .filter((p) =>
                  selectedDef.targetKind === 'other_player'
                    ? p.id !== myPlayer?.id
                    : true
                )
                .map((p) => {
                  const pBroken = p.sabBrokenTools || [];
                  let eligible = true;
                  let reason = '';
                  let fixableTools: SabToolType[] = [];

                  if (
                    selectedDef.actionType === 'break_tool' &&
                    selectedDef.tools?.[0]
                  ) {
                    if (pBroken.includes(selectedDef.tools[0])) {
                      eligible = false;
                      reason = 'พังอยู่แล้ว';
                    }
                  } else if (selectedDef.actionType === 'fix_tool') {
                    fixableTools = (selectedDef.tools || []).filter((t) =>
                      pBroken.includes(t)
                    );
                    if (fixableTools.length === 0) {
                      eligible = false;
                      reason = 'ไม่มีอุปกรณ์ที่ตรง';
                    }
                  } else if (selectedDef.actionType === 'jail') {
                    if (p.sabJailed) {
                      eligible = false;
                      reason = 'ติดกรงแล้ว';
                    }
                  } else if (selectedDef.actionType === 'free_jail') {
                    if (!p.sabJailed) {
                      eligible = false;
                      reason = 'ไม่ได้ติดกรง';
                    }
                  } else if (selectedDef.actionType === 'hands_off') {
                    if (!p.sabHasTheft) {
                      eligible = false;
                      reason = 'ไม่มีการ์ดขโมย';
                    }
                  }

                  // If dual fix card and player has 2 matching broken tools, offer both choices
                  if (eligible && fixableTools.length > 1) {
                    return (
                      <div
                        key={p.id}
                        className="p-2 rounded-xl bg-stone-800 border border-emerald-500/40 space-y-1.5"
                      >
                        <div className="text-xs font-bold text-white truncate">
                          {p.name} {p.id === myPlayer?.id ? '(คุณ)' : ''}
                        </div>
                        <div className="flex gap-1.5">
                          {fixableTools.map((t) => (
                            <button
                              key={t}
                              type="button"
                              disabled={isBusy}
                              onClick={() => onPlayerTargetAction(p.id, t)}
                              className="flex-1 min-h-[38px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer"
                            >
                              ซ่อม{getSabToolLabel(t)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isBusy || !eligible}
                      onClick={() =>
                        onPlayerTargetAction(p.id, fixableTools[0])
                      }
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-amber-500 hover:text-stone-950 disabled:opacity-40 border border-stone-700 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="text-xs font-bold truncate">
                        {p.name} {p.id === myPlayer?.id ? '(คุณ)' : ''}
                      </span>
                      <span className="text-[10px] font-bold opacity-80 shrink-0">
                        {eligible ? 'เลือก' : reason}
                      </span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* Discard / 2-Card Tool Repair Bar */}
      {discardMode && (
        <div className="p-3.5 rounded-2xl bg-stone-900 border-2 border-stone-600 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-white">
                เลือกไพ่ที่จะทิ้งคว่ำหน้า ({discardSelectedIds.length}/3 ใบ)
              </h4>
              <p className="text-[11px] text-stone-400">
                ทิ้ง 1–3 ใบเพื่อจั่วใหม่ หรือทิ้ง 2 ใบเพื่อซ่อมอุปกรณ์ที่พัง 1 ชิ้น
              </p>
            </div>
            <button
              type="button"
              onClick={onClearSelection}
              className="p-2 rounded-xl bg-stone-800 text-stone-300 hover:text-white cursor-pointer"
              aria-label="ยกเลิกโหมดทิ้งไพ่"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Saboteur 2 Official 2-Card Repair Option */}
          {brokenTools.length > 0 && discardSelectedIds.length === 2 && (
            <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-600/50 space-y-2">
              <div className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                <Wrench className="w-4 h-4" />
                เลือกซ่อมอุปกรณ์ตัวเองด้วยไพ่ 2 ใบนี้ (ไม่บังคับ):
              </div>
              <div className="flex flex-wrap gap-2">
                {brokenTools.map((tool) => {
                  const active = repairToolChoice === tool;
                  return (
                    <button
                      key={tool}
                      type="button"
                      onClick={() =>
                        onSelectRepairToolChoice(active ? null : tool)
                      }
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-black border cursor-pointer ${
                        active
                          ? 'bg-emerald-500 text-stone-950 border-emerald-400'
                          : 'bg-stone-900 text-emerald-200 border-emerald-700'
                      }`}
                    >
                      ซ่อม{getSabToolLabel(tool)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={isBusy || discardSelectedIds.length === 0}
            onClick={onConfirmDiscard}
            className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {repairToolChoice && discardSelectedIds.length === 2
              ? `ยืนยันทิ้ง 2 ใบเพื่อซ่อม${getSabToolLabel(repairToolChoice)}`
              : `ยืนยันทิ้งไพ่ ${discardSelectedIds.length} ใบและผ่านเทิร์น`}
          </button>
        </div>
      )}
    </>
  );
};
