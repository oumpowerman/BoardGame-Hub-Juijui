import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Clock, Hand } from 'lucide-react';
import { getSabCardGuideInfo } from '../../data/saboteurCardGuide';
import { SaboteurActionCardVisual, SaboteurTileSvg } from './SaboteurTileSvg';
import { Saboteur3DCardPreview } from './three3d/Saboteur3DCardPreview';

interface SaboteurCardInspectOverlayProps {
  cardId: string | null;
  rotated?: boolean;
  isMyTurn: boolean;
  isBlockedFromPath: boolean;
  isJailed: boolean;
  is3DMode?: boolean;
}

export const SaboteurCardInspectOverlay: React.FC<
  SaboteurCardInspectOverlayProps
> = ({
  cardId,
  rotated = false,
  isMyTurn,
  isBlockedFromPath,
  isJailed,
  is3DMode = true,
}) => {
  const guide = cardId ? getSabCardGuideInfo(cardId) : null;

  const showPathBlockedHint =
    Boolean(guide) &&
    guide?.def.kind === 'path' &&
    isBlockedFromPath;

  const fallback2DVisual = guide ? (
    guide.def.kind === 'path' ? (
      <div className="w-full aspect-square p-1">
        <SaboteurTileSvg cardId={guide.cardId} rotated={rotated} />
      </div>
    ) : (
      <div className="w-full h-full p-1">
        <SaboteurActionCardVisual cardId={guide.cardId} />
      </div>
    )
  ) : null;

  return (
    <AnimatePresence>
      {guide && (
        <motion.div
          key="sab-card-inspect-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4 bg-stone-950/80 select-none"
          aria-live="polite"
        >
          <motion.div
            key={guide.cardId}
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`w-full max-w-md rounded-2xl bg-[#1c1613] border ${guide.accentBorder} shadow-2xl overflow-hidden`}
          >
            {/* Top Showcase: Enlarged 3D Card Model (or 2D fallback) + Title & Metadata */}
            <div className="p-4 sm:p-5 flex items-center gap-4 border-b border-stone-800/90 bg-[#231b17]">
              {is3DMode ? (
                <div className="w-28 h-28 sm:w-32 sm:h-32 shrink-0">
                  <Saboteur3DCardPreview
                    cardId={guide.cardId}
                    rotated={rotated}
                    interactiveSpin={false}
                    className="w-full h-full"
                    fallback={
                      <div className="w-full h-full rounded-xl bg-stone-900/90 border border-stone-700/80 flex items-center justify-center">
                        {fallback2DVisual}
                      </div>
                    }
                  />
                </div>
              ) : (
                <div className="w-24 sm:w-28 aspect-[3/4] shrink-0 rounded-xl bg-stone-900/90 border border-stone-700/80 p-1.5 flex items-center justify-center">
                  {fallback2DVisual}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-semibold text-stone-400 flex items-center gap-1.5 flex-wrap">
                  <span className={guide.accentTitle}>{guide.categoryLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{guide.def.nameEn}</span>
                </div>

                <h3 className="text-lg sm:text-xl font-black text-white leading-snug text-balance">
                  {guide.def.nameTh}
                </h3>

                <p className="text-xs text-stone-300 leading-relaxed pt-0.5">
                  {guide.targetSummary}
                </p>

                {guide.def.kind === 'path' && rotated && (
                  <p className="text-[11px] font-bold text-amber-300 pt-0.5">
                    กำลังแสดงมุมหมุน 180°
                  </p>
                )}
              </div>
            </div>

            {/* Structured 3-Part Saboteur 2 Rule Breakdown */}
            <div className="p-4 sm:p-5 space-y-3.5 text-left">
              <div className="space-y-1">
                <div className="text-xs font-bold text-amber-300">
                  วิธีใช้
                </div>
                <p className="text-[13px] sm:text-sm text-stone-100 leading-relaxed">
                  {guide.howToUseTh}
                </p>
              </div>

              <div className="border-t border-stone-800/80 pt-3 space-y-1">
                <div className="text-xs font-bold text-stone-300">
                  {guide.def.kind === 'path'
                    ? 'เงื่อนไขการวางบนแผนที่'
                    : 'เงื่อนไขเป้าหมาย'}
                </div>
                <p className="text-[13px] text-stone-300 leading-relaxed">
                  {guide.targetConditionTh}
                </p>
              </div>

              <div className="border-t border-stone-800/80 pt-3 space-y-1">
                <div className="text-xs font-bold text-orange-300">
                  ข้อควรระวังกติกา Saboteur 2
                </div>
                <p className="text-[13px] text-stone-300 leading-relaxed">
                  {guide.caveatTh}
                </p>
              </div>

              {/* Contextual Live Status Line (Off-turn or Blocked) */}
              {(showPathBlockedHint || !isMyTurn) && (
                <div className="border-t border-stone-800/80 pt-3 flex items-start gap-2 text-xs">
                  {showPathBlockedHint ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span className="text-rose-200 font-semibold leading-relaxed">
                        {isJailed
                          ? 'สถานะของคุณตอนนี้ติดกรงขังอยู่ จึงยังวางอุโมงค์ไม่ได้จนกว่าจะถูกปลดปล่อย'
                          : 'สถานะของคุณตอนนี้มีอุปกรณ์พังอยู่ จึงยังวางอุโมงค์ไม่ได้จนกว่าจะซ่อมครบ'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                      <span className="text-stone-400 leading-relaxed">
                        กำลังดูรายละเอียดระหว่างรอเทิร์น — เมื่อถึงเทิร์นของคุณ แตะการ์ดเพื่อเลือกใช้งานได้ทันที
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Quiet Release Footer Cue */}
            <div className="px-4 py-2.5 bg-stone-950/70 border-t border-stone-800/80 flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-400">
              <Hand className="w-3.5 h-3.5 text-amber-400" />
              <span>ปล่อยนิ้วเพื่อปิดหน้าต่างนี้</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
