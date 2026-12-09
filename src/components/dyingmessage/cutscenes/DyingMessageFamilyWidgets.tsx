import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Award, HeartPulse, RefreshCw } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { tableAudio } from '../../../utils/tableAudio';
import {
  DYING_MESSAGE_ACTING_PROMPTS,
  DYING_MESSAGE_CUTE_PENALTIES,
  getDyingMessageDetectiveFamilyTitle,
} from './dyingMessageFamilyData';

/**
 * Activity 1: Siren Soundcheck & Heartbeat Table-Tapping Rhythm Bar
 */
export const DyingMessageSirenHeartbeatBar: React.FC<{
  isVotingPhase?: boolean;
  compact?: boolean;
}> = ({ isVotingPhase = false, compact = false }) => {
  const [beatStep, setBeatStep] = useState<number>(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBeatStep((prev) => (prev + 1) % 4);
    }, 520);
    return () => window.clearInterval(timer);
  }, []);

  const triggerSirenPulse = () => {
    tableAudio.playDramaticReveal(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border border-rose-500/50 bg-gradient-to-r from-rose-950/90 via-slate-900/95 to-indigo-950/90 text-rose-100 shadow-lg ${
        compact ? 'px-3 py-2' : 'px-4 py-2.5'
      } flex flex-wrap items-center justify-between gap-2`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <motion.button
          type="button"
          onClick={triggerSirenPulse}
          animate={{
            scale: beatStep % 2 === 0 ? [1, 1.18, 1] : 1,
          }}
          transition={{ duration: 0.3 }}
          className="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-[0_0_14px_rgba(244,63,94,0.65)]"
          title="แตะเพื่อส่งสัญญาณซาวด์เช็กจับกุม"
        >
          <HeartPulse className="w-4 h-4" />
        </motion.button>
        <div className="min-w-0">
          <div className="text-[11px] font-black text-amber-300 flex items-center gap-1.5">
            <span>
              {isVotingPhase
                ? '🚨 วินาทีชี้ตัวคนร้าย! เคาะโต๊ะจังหวะหัวใจเต้นพร้อมกัน!'
                : '💓 กิจกรรมครอบครัว: ซาวด์เช็กไซเรน & เคาะจังหวะหัวใจเต้น'}
            </span>
          </div>
          <p className="text-xs font-bold text-slate-200 truncate">
            เคาะโต๊ะพร้อมกัน &ldquo;ตึก.. ตัก.. ตึก.. ตัก.. ชี้ตัวคนร้าย!&rdquo;
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {['💓 ตึก..', '💓 ตัก..', '💓 ตึก..', '🚨 จับกุม!'].map((label, idx) => {
          const isCurrent = beatStep === idx;
          return (
            <motion.span
              key={label}
              animate={{
                scale: isCurrent ? 1.12 : 0.94,
                opacity: isCurrent ? 1 : 0.45,
              }}
              transition={{ duration: 0.16 }}
              className={`px-2 py-0.5 rounded-lg text-[11px] font-black tabular-nums ${
                isCurrent
                  ? idx === 3
                    ? 'bg-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.7)]'
                    : 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-400'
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
 * Activity 2: Hilarious Family Detective & Ghost Acting Mission Card Box
 */
export const DyingMessageDetectiveActingBox: React.FC<{
  compact?: boolean;
  lightTheme?: boolean;
}> = ({ compact = false, lightTheme = false }) => {
  const [cardIndex, setCardIndex] = useState<number>(0);

  const currentPrompt =
    DYING_MESSAGE_ACTING_PROMPTS[
      cardIndex % DYING_MESSAGE_ACTING_PROMPTS.length
    ];

  const handleNextPrompt = () => {
    tableAudio.playCardFlip();
    setCardIndex((prev) => (prev + 1) % DYING_MESSAGE_ACTING_PROMPTS.length);
  };

  return (
    <div
      className={`rounded-2xl border ${
        lightTheme
          ? 'bg-gradient-to-br from-amber-50 via-white to-sky-50 border-amber-300 text-slate-900'
          : 'bg-gradient-to-br from-slate-900 via-[#131a29] to-indigo-950/80 border-sky-500/40 text-slate-100'
      } ${compact ? 'p-3' : 'p-3.5'} space-y-2`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base">🕵️</span>
          <div className="min-w-0">
            <div
              className={`text-[11px] font-black truncate ${
                lightTheme ? 'text-sky-900' : 'text-amber-300'
              }`}
            >
              การ์ดภารกิจแอ็กติ้งสืบสวนสุดฮาประจำครอบครัว
            </div>
            <div
              className={`text-[10px] truncate ${
                lightTheme ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              {currentPrompt.badge} · สร้างสีสันรอบโต๊ะสืบสวน
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleNextPrompt}
          className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap ${
            lightTheme
              ? 'bg-sky-100 hover:bg-sky-200 border-sky-300 text-sky-900'
              : 'bg-sky-500/20 hover:bg-sky-400 hover:text-slate-950 border-sky-400/50 text-sky-200'
          }`}
        >
          <RefreshCw className="w-3 h-3" />
          สุ่มภารกิจใหม่
        </button>
      </div>

      <motion.div
        key={currentPrompt.id}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className={`p-2.5 rounded-xl border space-y-0.5 ${
          lightTheme
            ? 'bg-white border-amber-200'
            : 'bg-slate-950/80 border-slate-800'
        }`}
      >
        <div
          className={`text-xs font-black ${
            lightTheme ? 'text-rose-700' : 'text-amber-200'
          }`}
        >
          {currentPrompt.title}
        </div>
        <p
          className={`text-xs leading-relaxed ${
            lightTheme ? 'text-slate-700' : 'text-slate-300'
          }`}
        >
          {currentPrompt.instruction}
        </p>
      </motion.div>
    </div>
  );
};

/**
 * Activity 3: 3D Detective Medal Ceremony & Cute Family Penalty Spinner
 */
export const DyingMessageMedalAndPenaltyCard: React.FC<{
  room: FirestoreRoom;
  players: FirestorePlayer[];
  lightTheme?: boolean;
}> = ({ room, players, lightTheme = false }) => {
  const [penaltyIndex, setPenaltyIndex] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);

  const civWon = room.winnerTeam === 'dm_civilians';

  const handleSpinPenalty = () => {
    if (isSpinning) return;
    setIsSpinning(true);
    tableAudio.playDiceRoll();
    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks += 1;
      setPenaltyIndex(
        (prev) => (prev + 1) % DYING_MESSAGE_CUTE_PENALTIES.length
      );
      if (ticks >= 8) {
        window.clearInterval(interval);
        setIsSpinning(false);
      }
    }, 90);
  };

  return (
    <div
      className={`p-4 rounded-3xl border space-y-4 ${
        lightTheme
          ? 'bg-gradient-to-br from-amber-50 via-white to-rose-50 border-amber-300 text-slate-900'
          : 'bg-gradient-to-br from-slate-900 via-[#131b2e] to-indigo-950 border-amber-400/50 text-white'
      }`}
    >
      <div className="text-center space-y-2">
        <div
          className={`text-xs font-black uppercase tracking-wider ${
            lightTheme ? 'text-amber-800' : 'text-amber-300'
          }`}
        >
          🏅 พิธีมอบเหรียญตราเกียรติยศ & ฉายาประจำคดี 🏅
        </div>

        <div className="flex justify-center py-1">
          <motion.div
            animate={{
              rotateY: [0, 360],
              y: [0, -5, 0],
            }}
            transition={{
              duration: 3.2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="w-14 h-14 rounded-2xl bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 border-2 border-yellow-100 shadow-[0_0_24px_rgba(251,191,36,0.6)] flex items-center justify-center text-slate-950"
          >
            <Award className="w-8 h-8" />
          </motion.div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left pt-1">
          {players.map((p) => {
            const title = getDyingMessageDetectiveFamilyTitle(p, room);
            return (
              <div
                key={p.id}
                className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                  lightTheme
                    ? 'bg-white border-amber-200'
                    : 'bg-slate-950/75 border-slate-800'
                }`}
              >
                <span className="text-xs font-black truncate">{p.name}</span>
                <span
                  className={`text-[11px] font-bold shrink-0 ${
                    lightTheme ? 'text-amber-900' : 'text-amber-300'
                  }`}
                >
                  {title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className={`p-3.5 rounded-2xl border space-y-2.5 ${
          lightTheme
            ? 'bg-amber-50/80 border-amber-200'
            : 'bg-slate-950/85 border-amber-500/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <div
              className={`text-xs font-black ${
                lightTheme ? 'text-rose-800' : 'text-amber-300'
              }`}
            >
              🎡 วงล้อบทลงโทษน่ารักประจำครอบครัว
            </div>
            <div
              className={`text-[11px] ${
                lightTheme ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              {civWon
                ? `สำหรับฆาตกร (${room.dmKillerName}) และผู้สมรู้ร่วมคิดที่โดนจับได้!`
                : 'สำหรับทีมนักสืบที่ปล่อยให้ฆาตกรลอยนวลในคดีนี้!'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSpinPenalty}
            className="h-9 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap shadow"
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
          className={`p-3 rounded-xl border text-xs font-bold leading-relaxed ${
            lightTheme
              ? 'bg-white border-amber-300 text-slate-800'
              : 'bg-amber-500/15 border-amber-400/50 text-amber-100'
          }`}
        >
          {DYING_MESSAGE_CUTE_PENALTIES[penaltyIndex]}
        </motion.div>
      </div>
    </div>
  );
};
