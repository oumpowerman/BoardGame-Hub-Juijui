import React from 'react';
import { motion } from 'motion/react';
import { Trash2 } from 'lucide-react';
import { getSabCardDef } from '../../data/saboteurCards';
import { SaboteurActionCardVisual, SaboteurTileSvg } from './SaboteurTileSvg';
import { useLongPressInspect } from './useLongPressInspect';
import { SaboteurCardInspectOverlay } from './SaboteurCardInspectOverlay';

interface SaboteurHandGridProps {
  hand: string[];
  isMyTurn: boolean;
  isBusy: boolean;
  isBlockedFromPath: boolean;
  isJailed: boolean;
  discardMode: boolean;
  selectedCardId: string | null;
  discardSelectedIds: string[];
  rotated: boolean;
  onCardTap: (cardId: string) => void;
  onToggleDiscardMode: () => void;
}

export const SaboteurHandGrid: React.FC<SaboteurHandGridProps> = ({
  hand,
  isMyTurn,
  isBusy,
  isBlockedFromPath,
  isJailed,
  discardMode,
  selectedCardId,
  discardSelectedIds,
  rotated,
  onCardTap,
  onToggleDiscardMode,
}) => {
  const {
    inspectedCardId,
    getCardHoldHandlers,
    consumeLongPressSuppression,
  } = useLongPressInspect();

  const inspectedIsSelectedPath =
    Boolean(inspectedCardId) &&
    !discardMode &&
    inspectedCardId === selectedCardId;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-black text-stone-200 tabular-nums">
            ไพ่บนมือของคุณ ({hand.length} ใบ)
          </div>
          <div className="text-[11px] text-stone-400 truncate">
            {isMyTurn
              ? 'แตะเลือกไพ่ · กดค้างดูรายละเอียดกติกา'
              : 'รอเทิร์น · กดค้างที่ไพ่เพื่ออ่านรายละเอียดได้'}
          </div>
        </div>

        {isMyTurn && (
          <button
            type="button"
            onClick={onToggleDiscardMode}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-black flex items-center gap-1.5 border cursor-pointer shrink-0 whitespace-nowrap ${
              discardMode
                ? 'bg-rose-600 text-white border-rose-400'
                : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {discardMode ? 'ยกเลิกทิ้งไพ่' : 'ทิ้งไพ่ / ซ่อม 2 ใบ'}
          </button>
        )}
      </div>

      {hand.length === 0 ? (
        <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800 text-center text-xs text-stone-400">
          ไพ่บนมือหมดแล้ว รอรอบจบ...
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {hand.map((cid) => {
            const def = getSabCardDef(cid);
            if (!def) return null;
            const isSelected = discardMode
              ? discardSelectedIds.includes(cid)
              : selectedCardId === cid;
            const isInspecting = inspectedCardId === cid;
            const canTapSelect = isMyTurn && !isBusy;
            const holdHandlers = getCardHoldHandlers(cid);

            return (
              <motion.button
                key={cid}
                type="button"
                aria-disabled={!canTapSelect}
                aria-label={`${def.nameTh} — กดค้างเพื่อดูรายละเอียด`}
                onPointerDown={holdHandlers.onPointerDown}
                onPointerMove={holdHandlers.onPointerMove}
                onContextMenu={holdHandlers.onContextMenu}
                onClick={() => {
                  if (consumeLongPressSuppression()) return;
                  if (!canTapSelect) return;
                  onCardTap(cid);
                }}
                whileTap={{ scale: 0.96 }}
                className={`relative aspect-[3/4] rounded-xl p-1 flex flex-col justify-between border-2 text-left select-none touch-manipulation [-webkit-touch-callout:none] ${
                  canTapSelect ? 'cursor-pointer' : 'cursor-help opacity-75'
                } ${
                  isInspecting
                    ? 'border-amber-300 bg-amber-500/25 shadow-[0_0_18px_rgba(251,191,36,0.45)]'
                    : isSelected
                    ? 'border-amber-400 bg-amber-500/20 shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                    : 'border-stone-700 bg-stone-900 hover:border-stone-500'
                }`}
              >
                {def.kind === 'path' ? (
                  <>
                    <div className="w-full aspect-square pointer-events-none">
                      <SaboteurTileSvg
                        cardId={cid}
                        rotated={isSelected && !discardMode ? rotated : false}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-stone-200 leading-tight truncate w-full text-center mt-0.5 pointer-events-none">
                      {def.nameTh}
                    </span>
                  </>
                ) : (
                  <div className="w-full h-full pointer-events-none">
                    <SaboteurActionCardVisual cardId={cid} compact />
                  </div>
                )}

                {isSelected && (
                  <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center font-black text-[10px] shadow pointer-events-none">
                    ✓
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      )}

      <SaboteurCardInspectOverlay
        cardId={inspectedCardId}
        rotated={inspectedIsSelectedPath ? rotated : false}
        isMyTurn={isMyTurn}
        isBlockedFromPath={isBlockedFromPath}
        isJailed={isJailed}
      />
    </div>
  );
};
