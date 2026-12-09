import React from 'react';
import { motion } from 'motion/react';
import { Mountain } from 'lucide-react';

export interface RockfallTremorCutsceneProps {
  actorName: string;
  summaryTh: string;
}

export const RockfallTremorCutscene: React.FC<RockfallTremorCutsceneProps> = ({
  actorName,
  summaryTh,
}) => (
  <motion.div
    initial={{ scale: 0.85, opacity: 0 }}
    animate={{
      scale: 1,
      opacity: 1,
      x: [0, -14, 14, -10, 10, -5, 5, 0],
      y: [0, 8, -8, 6, -6, 0],
    }}
    transition={{ duration: 0.65 }}
    onClick={(e) => e.stopPropagation()}
    className="relative w-full max-w-md rounded-3xl border-2 border-orange-500 bg-gradient-to-b from-orange-950 via-stone-950 to-[#0e0b09] p-6 text-center shadow-[0_0_55px_rgba(249,115,22,0.5)] space-y-4"
  >
    <div className="flex justify-center gap-3">
      {[0, 1, 2].map((b) => (
        <motion.div
          key={b}
          initial={{ y: -60, opacity: 0, rotate: -25 }}
          animate={{ y: 0, opacity: 1, rotate: b % 2 === 0 ? 12 : -12 }}
          transition={{ delay: b * 0.1, duration: 0.32 }}
          className="w-14 h-14 rounded-2xl bg-orange-500/25 border-2 border-orange-400 flex items-center justify-center text-orange-300 shadow-lg"
        >
          <Mountain className="w-8 h-8" />
        </motion.div>
      ))}
    </div>

    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/20 border border-orange-400/50 text-orange-300 text-xs font-black">
      💥 ROCKFALL · หินถล่มทลายอุโมงค์!
    </div>

    <h3 className="text-2xl font-black text-white">
      {actorName} ทิ้งระเบิดหินถล่ม!
    </h3>

    <p className="text-xs font-bold text-orange-200">{summaryTh}</p>
  </motion.div>
);
