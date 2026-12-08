import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Crosshair,
  FolderOpen,
  Gavel,
  HeartPulse,
  RefreshCw,
  ShieldAlert,
  Skull,
  Sparkles,
  X,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { DYING_MESSAGE_ROLES } from '../../data/dyingMessageCards';
import { tableAudio } from '../../utils/tableAudio';

export interface DyingMessageActingPrompt {
  id: string;
  badge: string;
  title: string;
  instruction: string;
}

export const DYING_MESSAGE_ACTING_PROMPTS: DyingMessageActingPrompt[] = [
  {
    id: 'conan_point',
    badge: 'แอ็กติ้งยอดนักสืบ',
    title: 'สวมบทโคนันชี้หน้าแถลงไขคดี!',
    instruction:
      'ยืนหรือยืดตัวขึ้น ชี้นิ้วไปที่ผู้ต้องสงสัยที่สงสัยที่สุด แล้วพูดด้วยเสียงขรึมว่า "ความจริงมีเพียงหนึ่งเดียวเท่านั้น และคนร้ายก็คือเธอนั่นแหละ!"',
  },
  {
    id: 'ghost_stare',
    badge: 'ภารกิจวิญญาณพยาน',
    title: 'สายตาอาฆาตแบบห้ามปริปาก!',
    instruction:
      'ให้วิญญาณผู้ตายทำตากดดันจ้องไปกลางวง 5 วินาที (ห้ามพูดหรือชี้ใบ้เด็ดขาด!) ให้คนเป็นเดาเอาเองว่าวิญญาณกำลังคิดอะไร!',
  },
  {
    id: 'magnifying_glass',
    badge: 'ตรวจหลักฐานประชิดตัว',
    title: 'ทำท่าส่องแว่นขยายสำรวจเพื่อน!',
    instruction:
      'ทำมือเป็นแว่นขยายส่องดูสีเสื้อหรือทรงผมของคนข้างๆ แล้วพยักหน้าช้าๆ พร้อมพูดว่า "อืม... ตรงกับเบาะแสมรณะเป๊ะเลยนะ!"',
  },
  {
    id: 'alibi_defense',
    badge: 'คำให้การแก้ต่างสุดฮา',
    title: 'แก้ตัวแบบละครสืบสวนหลังข่าว!',
    instruction:
      'ถ้ามีคนสงสัยคุณ ให้เอามือทาบอกทำหน้าตกใจสุดขีดแล้วพูดว่า "ใส่ร้ายกันชัดๆ! ตอนเกิดเหตุฉันนั่งกินขนมอยู่ตรงนี้ต่างหาก!"',
  },
  {
    id: 'forensic_pose',
    badge: 'ท่าชันสูตรพลิกศพ',
    title: 'ขยับแว่นทิพย์แบบหมอชันสูตร!',
    instruction:
      'ทำท่าดันแว่นตาตรงสันจมูก (แม้ไม่ได้ใส่แว่น) แล้วชี้ไปที่จอ iPad พร้อมพูดว่า "จากรอยหยดเลือดบนการ์ดใบนี้... มี 2 ใบที่เป็นของปลอมแน่นอน!"',
  },
  {
    id: 'siren_check',
    badge: 'ซาวด์เอฟเฟกต์ตำรวจลงพื้นที่',
    title: 'ทำเสียงไซเรนกดดันคนร้าย!',
    instruction:
      'ให้ทุกคนในวงช่วยกันทำเสียงไซเรนรถตำรวจ "หวอๆ... แว้กกก!" สั้นๆ 1 รอบก่อนเริ่มลงคะแนนโหวตชี้ตัว!',
  },
];

export const DYING_MESSAGE_CUTE_PENALTIES: string[] = [
  '🕵️ ทำท่าโคนันดีดนิ้วพร้อมพูดคำคมนักสืบสุดเท่ 1 ประโยคกลางวง',
  '👻 ทำท่าวิญญาณลอยรอบโต๊ะ 1 รอบพร้อมทำเสียง "ฮือออ... จับคนร้ายให้ข้าด้วย~"',
  '🍹 บริการเสิร์ฟน้ำหรือขนมให้ "ยอดนักสืบแห่งคดีนี้" 1 แก้ว',
  '📸 โพสท่าผู้ต้องสงสัยถือป้ายถ่ายรูปทำประวัติอาชญากร (Mugshot) สุดฮา 5 วินาที',
  '👏 ปรบมือและกล่าวคำชมความเนียนของฆาตกร (หรือความแม่นของนักสืบ) 1 ประโยค',
  '🔎 ทำท่าส่องแว่นขยายหาเบาะแสรอบตัวเพื่อนข้างๆ 10 วินาทีโดยห้ามขำ',
];

export function getDyingMessageDetectiveFamilyTitle(
  player: FirestorePlayer,
  room: FirestoreRoom
): string {
  const civWon = room.winnerTeam === 'dm_civilians';
  const role = player.role;

  if (role === 'dm_killer') {
    return civWon
      ? '⛓️ ฆาตกรเงาผู้จำนนต่อหลักฐาน'
      : '🗡️ จอมโจรเงามืดลอยนวลไร้ร่องรอย';
  }
  if (role === 'dm_accomplice') {
    return civWon
      ? '🎭 ผู้สมรู้ร่วมคิดสายเนียนแต่ไม่รอด'
      : '🦊 จอมปั่นหัวสายสืบระดับพระกาฬ';
  }
  if (player.dmIsAlive === false) {
    return civWon
      ? '👻 วิญญาณใบ้คำระดับปรมาจารย์'
      : '🕯️ วิญญาณพยานผู้ทุ่มเทสุดหัวใจ';
  }
  if (role === 'dm_detective') {
    return '🕵️ สารวัตรสายสืบตาเหยี่ยว';
  }
  if (role === 'dm_doctor') {
    return '🧪 หมอชันสูตรมือทองผ่าความจริง';
  }
  return civWon
    ? '🏅 ยอดนักสืบประจำครอบครัว'
    : '🔍 นักสืบฝึกหัดผู้ไม่ยอมแพ้';
}

/**
 * Activity 1: Siren Soundcheck & Heartbeat Table-Tapping Rhythm Bar
 * (ซาวด์เช็กเสียงไซเรนและเคาะโต๊ะจังหวะหัวใจเต้นตึกตักพร้อมกันตอนประกาศจับกุม)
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
      setPenaltyIndex((prev) => (prev + 1) % DYING_MESSAGE_CUTE_PENALTIES.length);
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
      {/* 3D Detective Medal Ceremony */}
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

      {/* Cute Family Penalty Spinner */}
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

/**
 * Suspenseful Framer Motion Cutscenes Overlay for Dying Message:
 * 1) Murder Blackout & Yellow Crime Scene Tape (`dm_night_kill` / `dm_victim_clue`)
 * 2) Ghostly Pointer & Blood-Drop Token 3D Placement (`dm_day_discussion`)
 * 3) Detective Badge Arrest Lock-On & 3-2-1 Case File 3D Reveal (`dm_round_verdict` / `dm_game_over`)
 */
export const DyingMessageCinematicCutscenes: React.FC<{
  room: FirestoreRoom;
}> = ({ room }) => {
  const [activeCutsceneKey, setActiveCutsceneKey] = useState<string | null>(
    null
  );
  const [cutsceneKind, setCutsceneKind] = useState<
    'crime_scene' | 'ghost_clue' | 'arrest_verdict' | null
  >(null);
  const [countdown, setCountdown] = useState<number>(3);
  const [fileOpened, setFileOpened] = useState<boolean>(false);
  const lastShownKeyRef = useRef<string | null>(null);

  const roundNum = room.dmRoundNumber || 1;

  useEffect(() => {
    const status = room.status;

    if (status === 'dm_night_kill' || status === 'dm_victim_clue') {
      const key = `${room.id}_${status}_r${roundNum}_${room.dmVictimId || 'none'}`;
      if (lastShownKeyRef.current === key) return;
      lastShownKeyRef.current = key;
      setActiveCutsceneKey(key);
      setCutsceneKind('crime_scene');
      const timer = window.setTimeout(() => {
        setActiveCutsceneKey((curr) => (curr === key ? null : curr));
      }, 2700);
      return () => window.clearTimeout(timer);
    }

    if (status === 'dm_day_discussion') {
      const key = `${room.id}_day_r${roundNum}`;
      if (lastShownKeyRef.current === key) return;
      lastShownKeyRef.current = key;
      setActiveCutsceneKey(key);
      setCutsceneKind('ghost_clue');
      const timer = window.setTimeout(() => {
        setActiveCutsceneKey((curr) => (curr === key ? null : curr));
      }, 2600);
      return () => window.clearTimeout(timer);
    }

    if (status === 'dm_round_verdict' || status === 'dm_game_over') {
      const key = `${room.id}_${status}_r${roundNum}_${room.dmLastEliminatedId || room.winnerTeam}`;
      if (lastShownKeyRef.current === key) return;
      lastShownKeyRef.current = key;
      setActiveCutsceneKey(key);
      setCutsceneKind('arrest_verdict');
      setCountdown(3);
      setFileOpened(false);

      const t1 = window.setTimeout(() => setCountdown(2), 620);
      const t2 = window.setTimeout(() => setCountdown(1), 1240);
      const t3 = window.setTimeout(() => {
        setCountdown(0);
        setFileOpened(true);
      }, 1860);
      const tEnd = window.setTimeout(() => {
        setActiveCutsceneKey((curr) => (curr === key ? null : curr));
      }, 4200);

      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
        window.clearTimeout(tEnd);
      };
    }
  }, [
    room.id,
    room.status,
    roundNum,
    room.dmVictimId,
    room.dmLastEliminatedId,
    room.winnerTeam,
  ]);

  if (!activeCutsceneKey || !cutsceneKind) return null;

  const isCivVictory =
    room.status === 'dm_game_over' && room.winnerTeam === 'dm_civilians';
  const arrestedName =
    room.dmLastEliminatedName || room.dmKillerName || 'ผู้ต้องสงสัย';

  return (
    <AnimatePresence>
      <motion.div
        key={activeCutsceneKey}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setActiveCutsceneKey(null)}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 select-none overflow-hidden"
      >
        {/* CUTSCENE 1: MURDER BLACKOUT & YELLOW CRIME SCENE TAPE */}
        {cutsceneKind === 'crime_scene' && (
          <div className="relative w-full max-w-lg flex flex-col items-center justify-center">
            {/* Diagonal Yellow-Black Crime Scene Caution Tapes */}
            <motion.div
              initial={{ x: '-100%', rotate: -8 }}
              animate={{ x: '0%', rotate: -8 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="w-[130%] py-2 bg-amber-400 text-slate-950 font-mono font-black text-xs sm:text-sm tracking-widest text-center border-y-4 border-slate-950 shadow-2xl mb-4"
            >
              ⚠️ CRIME SCENE DO NOT CROSS · พื้นที่เกิดเหตุห้ามเข้า · CRIME SCENE ⚠️
            </motion.div>

            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full rounded-3xl border-2 border-rose-500 bg-gradient-to-b from-slate-950 via-[#180d14] to-slate-950 p-6 text-center shadow-[0_0_60px_rgba(244,63,94,0.45)] space-y-3"
            >
              <button
                type="button"
                onClick={() => setActiveCutsceneKey(null)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
                aria-label="ปิดคัตซีน"
              >
                <X className="w-4 h-4" />
              </button>

              <motion.div
                animate={{
                  opacity: [0.3, 1, 0.4, 1],
                  scale: [0.95, 1.06, 1],
                }}
                transition={{ duration: 0.8 }}
                className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center text-3xl shadow-lg"
              >
                🗡️
              </motion.div>

              <div className="text-xs font-black text-amber-400 uppercase tracking-widest">
                {room.status === 'dm_night_kill'
                  ? `คืนเกิดเหตุที่ ${roundNum} · ไฟดับทั้งห้อง!`
                  : `พบผู้เสียชีวิตในคืนที่ ${roundNum}!`}
              </div>

              <h3 className="text-2xl font-black text-white">
                {room.status === 'dm_night_kill'
                  ? 'เงาคนร้ายกำลังลอบลงมือ...'
                  : `ผู้ตายคือ "${room.dmVictimName || 'พยานปริศนา'}"!`}
              </h3>

              <p className="text-xs font-bold text-rose-200 leading-relaxed">
                {room.status === 'dm_night_kill'
                  ? 'ฆาตกรกำลังเลือกเหยื่อผู้เคราะห์ร้ายในความมืด...'
                  : 'ก่อนหมดสติ วิญญาณผู้ตายกำลังชี้โทเคนหยดเลือดลงบนการ์ดเบาะแสมรณะ 1 ใบ!'}
              </p>
            </motion.div>

            <motion.div
              initial={{ x: '100%', rotate: 6 }}
              animate={{ x: '0%', rotate: 6 }}
              transition={{ duration: 0.45, ease: 'easeOut', delay: 0.1 }}
              className="w-[130%] py-2 bg-amber-400 text-slate-950 font-mono font-black text-xs sm:text-sm tracking-widest text-center border-y-4 border-slate-950 shadow-2xl mt-4"
            >
              ⚠️ DO NOT CROSS · กั้นพื้นที่ชันสูตรหลักฐานมรณะ · CRIME SCENE ⚠️
            </motion.div>
          </div>
        )}

        {/* CUTSCENE 2: GHOSTLY POINTER & BLOOD-DROP TOKEN PLACEMENT */}
        {cutsceneKind === 'ghost_clue' && (
          <motion.div
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl border-2 border-purple-400 bg-gradient-to-b from-purple-950 via-slate-950 to-[#0d111a] p-6 text-center shadow-[0_0_60px_rgba(168,85,247,0.5)] space-y-4"
          >
            <div className="flex items-center justify-center gap-3">
              {[0, 1, 2].map((idx) => (
                <motion.div
                  key={idx}
                  initial={{ rotateY: 180, y: 24, opacity: 0 }}
                  animate={{ rotateY: 0, y: 0, opacity: 1 }}
                  transition={{ delay: idx * 0.12, duration: 0.45 }}
                  className="relative w-20 h-28 rounded-2xl bg-gradient-to-b from-purple-900/80 to-slate-900 border-2 border-purple-400 flex flex-col items-center justify-center gap-1 shadow-xl"
                >
                  <span className="text-2xl">
                    {idx === 1 ? '🩸' : '🃏'}
                  </span>
                  <span className="text-[10px] font-black text-purple-200">
                    หลักฐาน #{idx + 1}
                  </span>
                  {idx === 1 && (
                    <motion.span
                      initial={{ y: -28, scale: 1.5, opacity: 0 }}
                      animate={{ y: 0, scale: 1, opacity: 1 }}
                      transition={{ delay: 0.45, duration: 0.35 }}
                      className="absolute -top-3 -right-2 text-xl drop-shadow-[0_0_10px_rgba(244,63,94,0.9)]"
                    >
                      👆
                    </motion.span>
                  )}
                </motion.div>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/50 text-purple-200 text-xs font-black">
              👻 วิญญาณ {room.dmVictimName} ทิ้งเบาะแสมรณะสำเร็จ!
            </div>

            <h3 className="text-2xl font-black text-white">
              เปิดแฟ้มหลักฐานคืนที่ {roundNum}!
            </h3>

            <p className="text-xs font-bold text-purple-200 leading-relaxed">
              มีเพียง 1 ใบที่มีรอยนิ้วชี้วิญญาณของจริง ส่วนอีก 2 ใบคือหลักฐานเท็จของฆาตกร!
            </p>
          </motion.div>
        )}

        {/* CUTSCENE 3: DETECTIVE BADGE ARREST LOCK-ON & 3-2-1 CASE FILE 3D REVEAL */}
        {cutsceneKind === 'arrest_verdict' && (
          <motion.div
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-slate-900 via-[#121826] to-slate-950 p-6 text-center shadow-[0_0_60px_rgba(251,191,36,0.45)] space-y-4"
          >
            <button
              type="button"
              onClick={() => setActiveCutsceneKey(null)}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="ปิดคัตซีน"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-black">
              <Crosshair className="w-3.5 h-3.5" />
              นักสืบยื่นหมายจับกุมตัว: {arrestedName}
            </div>

            {!fileOpened ? (
              <div className="space-y-3 py-2">
                <div className="text-xs font-bold text-slate-300">
                  💓 เคาะโต๊ะจังหวะหัวใจเต้นลุ้นเปิดแฟ้มความจริงพร้อมกัน!
                </div>
                <motion.div
                  key={countdown}
                  initial={{ scale: 1.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="text-6xl font-black text-amber-400 font-mono tabular-nums drop-shadow-[0_0_24px_rgba(251,191,36,0.75)]"
                >
                  {countdown}
                </motion.div>
                <div className="text-xs font-black text-rose-300">
                  ใช่ฆาตกรตัวจริง หรือ จับผิดผู้บริสุทธิ์?!
                </div>
              </div>
            ) : (
              <motion.div
                initial={{ rotateY: 90, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                transition={{ duration: 0.45 }}
                className={`p-5 rounded-2xl border-2 space-y-2 ${
                  isCivVictory
                    ? 'bg-emerald-950/80 border-emerald-400 text-emerald-100'
                    : 'bg-rose-950/80 border-rose-400 text-rose-100'
                }`}
              >
                <div className="w-12 h-12 mx-auto rounded-2xl bg-white/10 flex items-center justify-center">
                  <FolderOpen className="w-7 h-7 text-amber-300" />
                </div>
                <div className="text-xs font-mono font-black uppercase tracking-wider text-amber-300">
                  TOP SECRET CASE FILE · แฟ้มความจริง
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white">
                  {room.status === 'dm_round_verdict'
                    ? `❌ จับผิดคน! ${arrestedName} เป็นผู้บริสุทธิ์!`
                    : isCivVictory
                    ? `🎉 ปิดคดีสมบูรณ์! จับฆาตกร ${room.dmKillerName} สำเร็จ!`
                    : `🗡️ คดีพลิก! ฆาตกรตัวจริงคือ ${room.dmKillerName}!`}
                </h3>
                <p className="text-xs font-bold opacity-90">
                  {room.status === 'dm_round_verdict'
                    ? 'คนร้ายตัวจริงยังลอยนวลอยู่ในวง... เตรียมเข้าสู่คืนถัดไป!'
                    : isCivVictory
                    ? 'เบาะแสมรณะของวิญญาณผู้ตายนำทางนักสืบจับคนร้ายได้สำเร็จ!'
                    : 'ฆาตกรตบตาทีมสืบสวนด้วยหลักฐานเท็จจนรอดพ้นการจับกุม!'}
                </p>
              </motion.div>
            )}
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
};
