import React from 'react';
import { motion } from 'motion/react';
import { Hammer, X } from 'lucide-react';
import { SaboteurTileSvg } from '../SaboteurTileSvg';

export interface GoalFlipCutsceneProps {
  isGoldFound: boolean;
  summaryTh: string;
  countdownStep: number;
  goalCardFlipped: boolean;
  onDismiss: () => void;
}

export const GoalFlipCutscene: React.FC<GoalFlipCutsceneProps> = ({
  isGoldFound,
  summaryTh,
  countdownStep,
  goalCardFlipped,
  onDismiss,
}) => (
  <motion.div
    initial={{ scale: 0.86, opacity: 0 }}
    animate={{ scale: 1, opacity: 1 }}
    exit={{ scale: 0.9, opacity: 0 }}
    onClick={(e) => e.stopPropagation()}
    className="relative w-full max-w-md rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#241a14] via-[#17120f] to-[#0e0b09] p-6 text-center shadow-[0_0_60px_rgba(245,158,11,0.45)] space-y-4"
  >
    <button
      type="button"
      onClick={onDismiss}
      className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-stone-800/90 hover:bg-stone-700 text-stone-300 flex items-center justify-center cursor-pointer"
      aria-label="ปิดคัตซีน"
    >
      <X className="w-4 h-4" />
    </button>

    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-black">
      <Hammer className="w-3.5 h-3.5" />
      ขุดทะลุถึงการ์ดปลายทางแล้ว!
    </div>

    {!goalCardFlipped ? (
      <div className="space-y-3 py-2">
        <div className="text-sm font-bold text-stone-200">
          🥁 เคาะโต๊ะจังหวะอีเต้อพร้อมกันทั้งวง!
        </div>
        <motion.div
          key={countdownStep}
          initial={{ scale: 1.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-6xl font-black text-amber-400 font-mono tabular-nums drop-shadow-[0_0_24px_rgba(251,191,36,0.7)]"
        >
          {countdownStep}
        </motion.div>
        <div className="text-xs font-black text-amber-200">
          ทองคำแท้ หรือ ก้อนหินหลอก?!
        </div>
      </div>
    ) : (
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="space-y-2"
      >
        <div
          className={`text-2xl font-black ${
            isGoldFound ? 'text-amber-300' : 'text-stone-300'
          }`}
        >
          {isGoldFound
            ? '🎉 เจอขุมทองคำแท้!! (GOLD NUGGET!)'
            : '🪨 โถ่เอ๊ย! เป็นก้อนหินหลอก! (DECOY STONE)'}
        </div>
        <p className="text-xs font-bold text-stone-300">{summaryTh}</p>
      </motion.div>
    )}

    <div className="py-2 flex justify-center [perspective:900px]">
      <motion.div
        animate={{
          rotateY: goalCardFlipped ? 0 : 180,
          scale: goalCardFlipped ? [0.92, 1.12, 1] : [1, 1.04, 1],
        }}
        transition={{ duration: 0.55 }}
        className={`w-36 h-36 rounded-2xl p-1.5 border-2 ${
          goalCardFlipped && isGoldFound
            ? 'border-yellow-300 bg-amber-500/30 shadow-[0_0_40px_rgba(251,191,36,0.75)]'
            : 'border-amber-500/60 bg-stone-900'
        }`}
      >
        <SaboteurTileSvg
          cardId={isGoldFound ? 'goal_gold' : 'goal_stone_a'}
          isGoal
          revealed={goalCardFlipped}
        />
      </motion.div>
    </div>

    {goalCardFlipped && isGoldFound && (
      <div className="flex items-center justify-center gap-2 pt-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <motion.span
            key={i}
            initial={{ y: 16, opacity: 0, scale: 0.5 }}
            animate={{ y: -6, opacity: 1, scale: 1.15 }}
            transition={{ delay: i * 0.08, duration: 0.35 }}
            className="text-2xl"
          >
            🪙
          </motion.span>
        ))}
      </div>
    )}
  </motion.div>
);
