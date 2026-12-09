import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Drama, Drum, RefreshCw, Sparkles } from 'lucide-react';
import {
  FAMILY_CUTE_PENALTIES,
  FAMILY_INTERROGATION_PROMPTS,
} from './cheeseThiefFamilyData';

export const CheeseThiefNightDecoyRhythmBar: React.FC<{
  currentHour: number;
}> = ({ currentHour }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/40 bg-indigo-950/80 px-3.5 py-2 text-xs text-amber-100 shadow-lg"
    >
      <div className="flex items-center gap-2">
        <motion.div
          animate={{ scale: [1, 1.25, 1], rotate: [-8, 8, -8] }}
          transition={{ duration: 0.75, repeat: Infinity }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-amber-950 shadow"
        >
          <Drum className="h-4 w-4" />
        </motion.div>
        <span>
          <strong>กิจกรรมครอบครัว (ตี {currentHour}:00):</strong>{' '}
          ทุกคนเคาะโต๊ะเบาๆ เป็นจังหวะ <em>&ldquo;ตึก..ตัก..ตึก..ตัก&rdquo;</em>{' '}
          พร้อมกันเพื่อกลบเสียงจอมโจรย่องหยิบชีส!
        </span>
      </div>
    </motion.div>
  );
};

export const CheeseThiefFamilyInterrogationBox: React.FC<{
  compact?: boolean;
}> = ({ compact = false }) => {
  const [promptIdx, setPromptIdx] = useState<number>(0);
  const currentPrompt =
    FAMILY_INTERROGATION_PROMPTS[
      promptIdx % FAMILY_INTERROGATION_PROMPTS.length
    ];

  return (
    <motion.div
      layout
      className={`rounded-2xl border-2 border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-amber-500/20 ${
        compact ? 'p-2.5' : 'p-3.5'
      } text-left shadow-lg`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
          <Drama className="h-4 w-4 text-amber-400" />
          <span>🎴 การ์ดภารกิจสืบสวนสุดฮาประจำครอบครัว</span>
        </div>
        <button
          type="button"
          onClick={() =>
            setPromptIdx((i) => (i + 1) % FAMILY_INTERROGATION_PROMPTS.length)
          }
          className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[11px] font-black text-amber-950 shadow hover:bg-amber-300"
        >
          <RefreshCw className="h-3 w-3" />
          <span>สุ่มโจทย์ใหม่</span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentPrompt.id}
          initial={{ rotateX: -75, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          exit={{ rotateX: 75, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 20 }}
          className="mt-2 flex items-start gap-2.5"
        >
          <span className="text-2xl sm:text-3xl">{currentPrompt.emoji}</span>
          <div>
            <div className="text-xs font-black text-white sm:text-sm">
              {currentPrompt.titleTh}
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-amber-100/90 sm:text-xs">
              {currentPrompt.descTh}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
};

export const CheeseThiefFamilyPenaltyCard: React.FC<{
  lightTheme?: boolean;
}> = ({ lightTheme = false }) => {
  const [penaltyIdx, setPenaltyIdx] = useState<number>(0);
  const currentPenalty =
    FAMILY_CUTE_PENALTIES[penaltyIdx % FAMILY_CUTE_PENALTIES.length];

  return (
    <div
      className={`rounded-2xl border-2 p-3.5 text-left shadow-lg ${
        lightTheme
          ? 'border-amber-300 bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 text-slate-900'
          : 'border-amber-400/55 bg-gradient-to-r from-amber-500/20 via-purple-500/20 to-rose-500/20 text-white'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`flex items-center gap-1.5 text-xs font-black ${
            lightTheme ? 'text-amber-900' : 'text-amber-300'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>🎡 กิจกรรมบทลงโทษน่ารักสำหรับทีมที่แพ้รอบนี้</span>
        </div>
        <button
          type="button"
          onClick={() =>
            setPenaltyIdx((i) => (i + 1) % FAMILY_CUTE_PENALTIES.length)
          }
          className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[11px] font-black text-amber-950 shadow hover:bg-amber-300"
        >
          <RefreshCw className="h-3 w-3" />
          <span>หมุนสุ่มบทลงโทษใหม่</span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentPenalty.id}
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.85, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 18 }}
          className="mt-2 flex items-center gap-3"
        >
          <span className="text-3xl">{currentPenalty.emoji}</span>
          <div>
            <div className="text-xs font-black sm:text-sm">
              {currentPenalty.titleTh}
            </div>
            <p
              className={`mt-0.5 text-[11px] sm:text-xs ${
                lightTheme ? 'text-slate-700' : 'text-amber-100/90'
              }`}
            >
              {currentPenalty.descTh}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
