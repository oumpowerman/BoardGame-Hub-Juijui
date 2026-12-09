import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { LayoutGrid, RotateCw, Sparkles, Trash2 } from 'lucide-react';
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
  onToggleRotate?: () => void;
  onToggleDiscardMode: () => void;
  is3DMode?: boolean;
  onInspectingChange?: (isInspecting: boolean) => void;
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
  onToggleRotate,
  onToggleDiscardMode,
  is3DMode = true,
  onInspectingChange,
}) => {
  const [viewLayout, setViewLayout] = useState<'fan' | 'grid'>('fan');

  const {
    inspectedCardId,
    getCardHoldHandlers,
    consumeLongPressSuppression,
  } = useLongPressInspect();

  useEffect(() => {
    onInspectingChange?.(Boolean(inspectedCardId));
  }, [inspectedCardId, onInspectingChange]);

  const inspectedIsSelectedPath =
    Boolean(inspectedCardId) &&
    !discardMode &&
    inspectedCardId === selectedCardId;

  const selectedDef = selectedCardId ? getSabCardDef(selectedCardId) : null;
  const isSelectedPath = selectedDef?.kind === 'path' && !discardMode;

  const midIndex = (hand.length - 1) / 2;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-black text-amber-200 font-mono tabular-nums flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>พัดไพ่คนแคระบนมือ ({hand.length} ใบ)</span>
          </div>
          <div className="text-[11px] text-stone-400 truncate">
            {isMyTurn
              ? 'แตะไพ่เพื่อให้เด้งลอยขึ้น · กดค้างเพื่อส่องกติกาการ์ด'
              : 'รอเทิร์น · กดค้างที่ไพ่เพื่ออ่านกติกาการ์ดได้'}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSelectedPath && onToggleRotate && (
            <motion.button
              type="button"
              onClick={onToggleRotate}
              whileTap={{ scale: 0.92 }}
              className="min-h-[38px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
            >
              <motion.span
                animate={{ rotate: rotated ? 180 : 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </motion.span>
              หมุน 180°
            </motion.button>
          )}

          <button
            type="button"
            onClick={() =>
              setViewLayout((prev) => (prev === 'fan' ? 'grid' : 'fan'))
            }
            className="min-h-[38px] px-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="สลับมุมมองพัดไพ่ Fan-Deck / ตาราง"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-amber-400" />
            {viewLayout === 'fan' ? 'พัดไพ่' : 'ตาราง'}
          </button>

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
      </div>

      {hand.length === 0 ? (
        <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800 text-center text-xs text-stone-400">
          ไพ่บนมือหมดแล้ว รอรอบจบ...
        </div>
      ) : viewLayout === 'fan' ? (
        /* ARC-FANNED HAND DECK (พัดไพ่ขุดอุโมงค์และแอ็กชันแบบ Fan-Deck) */
        <div className="relative pt-6 pb-4 px-2 rounded-3xl bg-gradient-to-b from-stone-900/90 via-[#17120f] to-[#110d0b] border border-amber-800/40 overflow-x-auto">
          <div className="flex items-end justify-center min-w-fit mx-auto px-4 py-1">
            {hand.map((cid, idx) => {
              const def = getSabCardDef(cid);
              if (!def) return null;
              const isSelected = discardMode
                ? discardSelectedIds.includes(cid)
                : selectedCardId === cid;
              const isInspecting = inspectedCardId === cid;
              const canTapSelect = isMyTurn && !isBusy;
              const holdHandlers = getCardHoldHandlers(cid);

              const offsetFromMid = idx - midIndex;
              const fanAngle = offsetFromMid * 5.2;
              const fanArcY = Math.abs(offsetFromMid) * 5;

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
                  initial={{ opacity: 0, y: 28, scale: 0.85 }}
                  animate={{
                    opacity: 1,
                    rotate: isSelected ? 0 : fanAngle,
                    y: isSelected ? -22 : fanArcY,
                    scale: isSelected ? 1.12 : 1,
                  }}
                  whileHover={
                    canTapSelect
                      ? { y: isSelected ? -24 : fanArcY - 10, scale: 1.07 }
                      : undefined
                  }
                  whileTap={{ scale: 0.95 }}
                  transition={{
                    type: 'spring',
                    stiffness: 340,
                    damping: 23,
                  }}
                  style={{
                    zIndex: isSelected ? 30 : idx + 1,
                    marginLeft: idx === 0 ? 0 : '-12px',
                  }}
                  className={`relative w-24 sm:w-28 aspect-[3/4] rounded-2xl p-1.5 flex flex-col justify-between border-2 text-left select-none touch-manipulation [-webkit-touch-callout:none] shadow-xl ${
                    canTapSelect ? 'cursor-pointer' : 'cursor-help opacity-80'
                  } ${
                    isInspecting
                      ? 'border-amber-300 bg-amber-500/30 shadow-[0_0_24px_rgba(251,191,36,0.6)]'
                      : isSelected
                      ? 'border-amber-400 bg-gradient-to-b from-amber-500/30 to-stone-900 shadow-[0_0_24px_rgba(245,158,11,0.5)]'
                      : 'border-stone-700 bg-stone-900 hover:border-amber-500/60'
                  }`}
                >
                  {def.kind === 'path' ? (
                    <>
                      <motion.div
                        animate={{
                          rotate: isSelected && !discardMode && rotated ? 180 : 0,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 300,
                          damping: 22,
                        }}
                        className="w-full aspect-square pointer-events-none"
                      >
                        <SaboteurTileSvg cardId={cid} rotated={false} />
                      </motion.div>
                      <span className="text-[10px] font-black text-stone-100 leading-tight truncate w-full text-center mt-0.5 pointer-events-none">
                        {def.nameTh}
                      </span>
                    </>
                  ) : (
                    <div className="w-full h-full pointer-events-none">
                      <SaboteurActionCardVisual cardId={cid} compact />
                    </div>
                  )}

                  {isSelected && (
                    <span className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center font-black text-xs shadow-md pointer-events-none">
                      ✓
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      ) : (
        /* GRID HAND MODE */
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
                    <motion.div
                      animate={{
                        rotate: isSelected && !discardMode && rotated ? 180 : 0,
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 300,
                        damping: 22,
                      }}
                      className="w-full aspect-square pointer-events-none"
                    >
                      <SaboteurTileSvg cardId={cid} rotated={false} />
                    </motion.div>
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
        is3DMode={is3DMode}
      />
    </div>
  );
};
