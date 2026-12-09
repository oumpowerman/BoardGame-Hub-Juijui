import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Coins, Hammer, RefreshCw } from 'lucide-react';
import { tableAudio } from '../../../utils/tableAudio';
import {
  SABOTEUR_DWARF_INTERROGATION_CARDS,
  SABOTEUR_FAMILY_CUTE_PENALTIES,
} from './saboteurFamilyData';

/**
 * Activity 1: Pickaxe Table-Tapping Soundcheck Bar
 */
export const SaboteurPickaxeRhythmSoundcheckBar: React.FC<{
  nearGoalReached?: boolean;
  compact?: boolean;
}> = ({ nearGoalReached = false, compact = false }) => {
  const [beatStep, setBeatStep] = useState<number>(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBeatStep((prev) => (prev + 1) % 3);
    }, 550);
    return () => window.clearInterval(timer);
  }, []);

  const triggerPickaxeChime = () => {
    tableAudio.playMineDig();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border border-amber-500/50 bg-gradient-to-r from-amber-950/90 via-stone-900/95 to-amber-950/90 text-amber-100 shadow-lg ${
        compact ? 'px-3 py-2' : 'px-4 py-2.5'
      } flex flex-wrap items-center justify-between gap-2`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <motion.button
          type="button"
          onClick={triggerPickaxeChime}
          animate={{
            rotate: beatStep === 2 ? [-18, 22, 0] : [0, -10, 0],
            scale: beatStep === 2 ? [1, 1.18, 1] : 1,
          }}
          transition={{ duration: 0.35 }}
          className="w-8 h-8 rounded-xl bg-amber-400 text-stone-950 flex items-center justify-center shrink-0 cursor-pointer shadow"
          title="แตะเพื่อเคาะเสียงอีเต้อขุดทอง"
        >
          <Hammer className="w-4 h-4" />
        </motion.button>
        <div className="min-w-0">
          <div className="text-[11px] font-black text-amber-300 flex items-center gap-1.5">
            <span>
              {nearGoalReached
                ? '🔥 อุโมงค์ประชิดขุมทองแล้ว! ซาวด์เช็กเคาะโต๊ะพร้อมกัน!'
                : '🥁 กิจกรรมครอบครัว: เคาะโต๊ะจังหวะอีเต้อขุดทอง'}
            </span>
          </div>
          <p className="text-xs font-bold text-stone-200 truncate">
            ให้ทุกคนเคาะโต๊ะพร้อมกันเป็นจังหวะ &ldquo;แก๊ก.. แก๊ก.. ตูม!&rdquo;
            ลุ้นเปิดขุมทอง
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {['แก๊ก!', 'แก๊ก!', '⛏️ ตูม!'].map((label, idx) => {
          const isCurrent = beatStep === idx;
          return (
            <motion.span
              key={label}
              animate={{
                scale: isCurrent ? 1.12 : 0.95,
                opacity: isCurrent ? 1 : 0.45,
              }}
              transition={{ duration: 0.18 }}
              className={`px-2 py-0.5 rounded-lg text-[11px] font-black tabular-nums ${
                isCurrent
                  ? idx === 2
                    ? 'bg-amber-400 text-stone-950 shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                    : 'bg-amber-500/30 text-amber-200 border border-amber-400/60'
                  : 'bg-stone-800 text-stone-400'
              }`}
            >
              {label}
            </motion.span>
          );
        })}
      </div>
    </motion.div>
  );
};

/**
 * Activity 2: Hilarious Family Dwarven Interrogation & Roleplay Mission Card
 */
export const SaboteurDwarfMissionCardBox: React.FC<{
  compact?: boolean;
}> = ({ compact = false }) => {
  const [cardIndex, setCardIndex] = useState<number>(0);

  const currentPrompt =
    SABOTEUR_DWARF_INTERROGATION_CARDS[
      cardIndex % SABOTEUR_DWARF_INTERROGATION_CARDS.length
    ];

  const handleNextPrompt = () => {
    tableAudio.playCardFlip();
    setCardIndex(
      (prev) => (prev + 1) % SABOTEUR_DWARF_INTERROGATION_CARDS.length
    );
  };

  return (
    <div
      className={`rounded-2xl border border-amber-500/40 bg-gradient-to-br from-stone-900 via-[#1c1512] to-amber-950/60 ${
        compact ? 'p-3' : 'p-3.5'
      } space-y-2`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base">🎴</span>
          <div className="min-w-0">
            <div className="text-[11px] font-black text-amber-300 truncate">
              การ์ดภารกิจคนแคระสุดฮาประจำครอบครัว
            </div>
            <div className="text-[10px] text-stone-400 truncate">
              {currentPrompt.badge} · สร้างสีสันรอบวงก่อนลงไพ่
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleNextPrompt}
          className="h-8 px-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500 hover:text-stone-950 border border-amber-500/50 text-amber-200 text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3 h-3" />
          สุ่มใบใหม่
        </button>
      </div>

      <motion.div
        key={currentPrompt.id}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-2.5 rounded-xl bg-stone-950/80 border border-stone-800 space-y-0.5"
      >
        <div className="text-xs font-black text-amber-200">
          {currentPrompt.title}
        </div>
        <p className="text-xs text-stone-300 leading-relaxed">
          {currentPrompt.instruction}
        </p>
      </motion.div>
    </div>
  );
};

/**
 * Activity 3: 3D Gold Nugget Ceremony & Cute Family Penalty Spinner
 */
export const SaboteurGoldSplitAndPenaltyCard: React.FC<{
  winnerSummaryTh: string;
  totalGoldAwarded: number;
}> = ({ winnerSummaryTh, totalGoldAwarded }) => {
  const [penaltyIndex, setPenaltyIndex] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);

  const handleSpinPenalty = () => {
    if (isSpinning) return;
    setIsSpinning(true);
    tableAudio.playDiceRoll();
    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks += 1;
      setPenaltyIndex(
        (prev) => (prev + 1) % SABOTEUR_FAMILY_CUTE_PENALTIES.length
      );
      if (ticks >= 8) {
        window.clearInterval(interval);
        setIsSpinning(false);
      }
    }, 90);
  };

  const nuggetsCount = Math.min(8, Math.max(3, totalGoldAwarded || 4));

  return (
    <div className="p-4 rounded-3xl bg-gradient-to-br from-amber-950/80 via-stone-900 to-[#14100e] border border-amber-500/50 space-y-4">
      <div className="text-center space-y-2">
        <div className="text-xs font-black text-amber-300 uppercase tracking-wider">
          ✨ พิธีแบ่งก้อนทองคำ 3D ประจำเหมือง ✨
        </div>
        <div className="flex items-center justify-center gap-2 py-2 flex-wrap">
          {Array.from({ length: nuggetsCount }).map((_, idx) => (
            <motion.div
              key={idx}
              initial={{ scale: 0, rotateY: -180, y: 16 }}
              animate={{
                scale: [0.85, 1.12, 1],
                rotateY: [180, 0, 360],
                y: [0, -6, 0],
              }}
              transition={{
                duration: 1.6,
                delay: idx * 0.1,
                repeat: Infinity,
                repeatDelay: 2.2,
              }}
              className="w-11 h-11 rounded-2xl bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 border-2 border-yellow-100 shadow-[0_0_18px_rgba(251,191,36,0.5)] flex items-center justify-center text-stone-950 font-black text-sm"
            >
              <Coins className="w-5 h-5" />
            </motion.div>
          ))}
        </div>
        <p className="text-xs font-bold text-amber-100">{winnerSummaryTh}</p>
      </div>

      <div className="p-3.5 rounded-2xl bg-stone-950/90 border border-amber-700/40 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black text-amber-300">
              🎡 วงล้อบทลงโทษน่ารักประจำครอบครัว
            </div>
            <div className="text-[11px] text-stone-400">
              สำหรับฝ่ายที่พลาดขุมทองหรือคนแคระที่ติดกรงขังในรอบนี้!
            </div>
          </div>
          <button
            type="button"
            onClick={handleSpinPenalty}
            className="h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSpinning ? 'animate-spin' : ''}`}
            />
            หมุนบทลงโทษ
          </button>
        </div>

        <motion.div
          key={penaltyIndex}
          initial={{ opacity: 0.4, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/50 text-xs font-bold text-amber-100 leading-relaxed"
        >
          {SABOTEUR_FAMILY_CUTE_PENALTIES[penaltyIndex]}
        </motion.div>
      </div>
    </div>
  );
};
