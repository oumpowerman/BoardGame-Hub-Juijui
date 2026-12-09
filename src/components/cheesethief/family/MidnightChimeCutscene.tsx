import React from 'react';
import { motion } from 'motion/react';
import { Bell } from 'lucide-react';
import { HOUR_THAI_NAMES } from '../../inperson/phases/phaseUtils';

export interface MidnightChimeCutsceneProps {
  hour: number;
}

export const MidnightChimeCutscene: React.FC<MidnightChimeCutsceneProps> = ({
  hour,
}) => (
  <motion.div
    key={`chime_hour_${hour}`}
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2 }}
    className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-xs"
  >
    <motion.div
      initial={{ scale: 0.7, y: 20, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      exit={{ scale: 1.08, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 18 }}
      className="flex flex-col items-center gap-3 rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-indigo-950/95 via-slate-900/95 to-slate-950/95 px-8 py-6 text-center shadow-[0_0_70px_rgba(251,191,36,0.45)]"
    >
      <motion.div
        animate={{ rotate: [-18, 18, -14, 14, 0] }}
        transition={{ duration: 0.7 }}
        className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-400 text-amber-950 shadow-xl"
      >
        <Bell className="h-9 w-9" />
      </motion.div>
      <div className="text-xs font-black tracking-widest text-amber-300 uppercase">
        🌙 นาฬิกาตีบอกเวลาเที่ยงคืน · คืนขโมยชีส
      </div>
      <div className="font-mono text-3xl font-black text-white sm:text-4xl">
        ตี {hour}:00 น.
      </div>
      <div className="text-sm font-bold text-amber-200">
        “หนู{HOUR_THAI_NAMES[hour] || `ตี ${hour}`}{' '}
        ลืมตาขึ้นมามองจานชีสกลางโต๊ะ!”
      </div>
    </motion.div>
  </motion.div>
);
