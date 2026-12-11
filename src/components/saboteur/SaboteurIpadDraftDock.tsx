import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Mountain, RotateCw } from 'lucide-react';
import { FirestorePlayer, SabDraftSelection } from '../../firebase/tableService';
import { SabCardDef } from '../../data/saboteurCards';
import { SaboteurTileSvg } from './SaboteurTileSvg';

export interface SaboteurIpadDraftDockProps {
  activeDraft: {
    raw: SabDraftSelection;
    def: SabCardDef;
    actor: FirestorePlayer;
  } | null;
  activePreviewCoord: { x: number; y: number } | null;
  validPlacementCount: number;
  isDraftActorBlocked: boolean;
  isDraftRockfallMode: boolean;
  isDraftBusy: boolean;
  draftError: string | null;
  onToggleRotate: () => void;
  onClearPreview: () => void;
  onConfirmPlacement: () => void;
}

export const SaboteurIpadDraftDock: React.FC<SaboteurIpadDraftDockProps> = ({
  activeDraft,
  activePreviewCoord,
  validPlacementCount,
  isDraftActorBlocked,
  isDraftRockfallMode,
  isDraftBusy,
  draftError,
  onToggleRotate,
  onClearPreview,
  onConfirmPlacement,
}) => {
  return (
    <AnimatePresence>
      {activeDraft && (
        <motion.div
          key={`ipad-draft-${activeDraft.raw.cardId}-${activeDraft.raw.turnIndex}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          className="pointer-events-auto mx-auto w-full max-w-3xl rounded-2xl border-2 border-amber-400/75 bg-stone-950/95 px-3.5 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.85)] flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-3 min-w-0">
            {activeDraft.def.kind === 'path' ? (
              <div className="w-11 h-11 rounded-xl border border-amber-400/60 bg-stone-900 p-0.5 shrink-0 overflow-hidden">
                <SaboteurTileSvg
                  cardId={activeDraft.raw.cardId}
                  rotated={activeDraft.raw.rotated}
                />
              </div>
            ) : (
              <div className="w-11 h-11 rounded-xl border border-orange-400/70 bg-orange-950/80 flex items-center justify-center shrink-0">
                <Mountain className="w-5 h-5 text-orange-300" />
              </div>
            )}

            <div className="min-w-0">
              <div className="text-xs font-black text-amber-300 truncate">
                {activeDraft.actor.name} กำลังเลือก: {activeDraft.def.nameTh}
                {activePreviewCoord
                  ? ` · จุด (${activePreviewCoord.x}, ${activePreviewCoord.y})`
                  : ''}
              </div>
              <div className="text-[11px] font-semibold text-stone-300">
                {activeDraft.def.kind === 'path'
                  ? isDraftActorBlocked
                    ? 'ผู้เล่นติดกรงหรืออุปกรณ์พัง — ต้องซ่อมหรือทิ้งไพ่บนมือถือ'
                    : activePreviewCoord
                    ? 'ตรวจสอบทิศทางพรีวิวบนกระดาน แล้วกดยืนยันวางการ์ด'
                    : validPlacementCount === 0
                    ? 'ทิศทางนี้ยังวางไม่ได้ ลองกดหมุน 180° เพื่อเช็คช่องว่าง'
                    : `แตะช่องเรืองแสงบนกระดานเพื่อพรีวิวก่อนวาง (${validPlacementCount} จุด)`
                  : activePreviewCoord
                  ? 'ตรวจสอบอุโมงค์ที่จะถล่มบนกระดาน แล้วกดยืนยัน'
                  : 'แตะแผ่นอุโมงค์ที่มีเป้าสีส้มเพื่อพรีวิวการถล่ม'}
              </div>
              {draftError && (
                <div className="mt-1 text-[11px] font-bold text-rose-300">
                  {draftError}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeDraft.def.kind === 'path' && (
              <button
                type="button"
                disabled={isDraftBusy}
                onClick={onToggleRotate}
                className="min-h-[44px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
              >
                <RotateCw className="w-4 h-4" />
                <span>หมุน 180°</span>
              </button>
            )}

            {activePreviewCoord && (
              <>
                <button
                  type="button"
                  disabled={isDraftBusy}
                  onClick={onClearPreview}
                  className="min-h-[44px] px-3.5 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-50 border border-stone-600 text-stone-200 text-xs font-bold cursor-pointer"
                >
                  ยกเลิกจุดนี้
                </button>
                <button
                  type="button"
                  disabled={isDraftBusy}
                  onClick={onConfirmPlacement}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-lg"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {isDraftBusy
                      ? 'กำลังบันทึก...'
                      : isDraftRockfallMode
                      ? 'ยืนยันถล่มอุโมงค์'
                      : 'ยืนยันวางการ์ด'}
                  </span>
                </button>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
