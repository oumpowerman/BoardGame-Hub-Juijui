import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Coins,
  Flame,
  Hammer,
  Lock,
  Mountain,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Unlock,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { SabRoleId } from '../../data/saboteurCards';
import { SaboteurTileSvg } from './SaboteurTileSvg';
import { tableAudio } from '../../utils/tableAudio';

export interface DwarfFamilyMissionPrompt {
  id: string;
  badge: string;
  title: string;
  instruction: string;
}

export const SABOTEUR_DWARF_INTERROGATION_CARDS: DwarfFamilyMissionPrompt[] = [
  {
    id: 'dwarf_sound',
    badge: 'เสียงคนแคระขุดเหมือง',
    title: 'ซาวด์เอฟเฟกต์อีเต้อประจำตัว!',
    instruction:
      'ก่อนลงไพ่ในเทิร์นนี้ ต้องทำเสียงขุดหิน "แก๊ก! แก๊ก! ฮึบ!" 2 ครั้งให้คนทั้งโต๊ะได้ยิน!',
  },
  {
    id: 'saboteur_stare',
    badge: 'จับผิดซาโบทัวร์',
    title: 'สายตาจับพิรุธคนแคระ!',
    instruction:
      'ชี้ไปที่คนที่วางไพ่แปลกที่สุดในรอบนี้ แล้วพูดด้วยเสียงเข้มว่า "ข้ารู้ทันแผนระเบิดเหมืองของเจ้าหรอกนะ!"',
  },
  {
    id: 'tool_break_drama',
    badge: 'แอ็กติ้งอุปกรณ์พัง',
    title: 'คนแคระโวยวายสุดฮา!',
    instruction:
      'ถ้าจะปาไพ่พังอุปกรณ์เพื่อน (หรือโดนเพื่อนพังอุปกรณ์) ต้องแกล้งทำท่าถือจอบหักแล้วร้อง "โอ๊ย! อีเต้อคู่ใจของข้า!"',
  },
  {
    id: 'lantern_check',
    badge: 'ส่องตะเกียงตรวจใจ',
    title: 'ทำท่าส่องตะเกียงใส่หน้าเพื่อน!',
    instruction:
      'ทำมือเป็นวงกลมเหมือนถือตะเกียงส่องไปที่คนข้างซ้าย แล้วถามว่า "เจ้าอยู่ฝั่งขุดทองหรือฝั่งป่วนเหมืองกันแน่?!"',
  },
  {
    id: 'gold_whisper',
    badge: 'กระซิบลับขุมทอง',
    title: 'ใบ้พิกัดขุมทอง (จริงหรือหลอก?)',
    instruction:
      'ชี้นิ้วไปที่การ์ดปลายทางใบใดใบหนึ่งบนจอ iPad แล้วประกาศดังๆ ว่า "เชื่อใจข้า ใบนี้แหละทองคำแท้ 100%!"',
  },
  {
    id: 'repair_cheer',
    badge: 'ช่างซ่อมประจำตระกูล',
    title: 'ขอแรงช่างซ่อมในบ้าน!',
    instruction:
      'ถ้าคุณมีอุปกรณ์พังหรือติดกรง ให้ทำหน้าตาอ้อนคนในครอบครัว 1 คนแล้วพูดว่า "ซ่อมให้ข้าเถอะ เดี๋ยวแบ่งทองให้ก้อนนึง!"',
  },
  {
    id: 'cart_roll',
    badge: 'เข็นรถรางเหมือง',
    title: 'ท่าเข็นรถรางขนทอง!',
    instruction:
      'ทำท่าเข็นรถรางเหมืองทองคำพร้อมทำเสียง "ครืดดด... ปู๊นนน!" ก่อนวางไพ่อุโมงค์เชื่อมทาง!',
  },
  {
    id: 'boss_laugh',
    badge: 'หัวเราะแบบบอสใหญ่',
    title: 'เสียงหัวเราะเจ้าแห่งเหมือง!',
    instruction:
      'หัวเราะแบบคนแคระผู้มั่งคั่ง "ฮ่าๆๆ ทองในเหมืองนี้ต้องเป็นของข้า!" เพื่อปั่นประสาทคนทั้งวง!',
  },
];

export const SABOTEUR_FAMILY_CUTE_PENALTIES: string[] = [
  '⛏️ ทำท่าคนแคระแบกอีเต้อขุดทองเดินวนรอบโต๊ะ 1 รอบพร้อมทำเสียง "ฮึบ! ฮึบ!"',
  '🛒 บริการเสิร์ฟน้ำหรือขนมให้แชมป์คนแคระที่ขุดได้ทองเยอะที่สุดในรอบนี้ 1 แก้ว',
  '😂 ทำหน้าคนแคระตอนเปิดเจอ "ก้อนหินหลอก" ค้างไว้ 5 วินาทีให้ทุกคนถ่ายรูป',
  '🎶 ร้องเพลงหรือฮัมจังหวะคนแคระขุดเหมือง 1 ท่อนก่อนเริ่มรอบถัดไป',
  '👏 กล่าวคำสรรเสริญทีมผู้ชนะด้วยเสียงพากย์หนังฟอร์มยักษ์ 1 ประโยค',
  '💎 ทำท่าถือคริสตัลยักษ์แล้วโพสท่าสุดเท่กลางวง 1 ท่า',
];

export function getSaboteurDwarfFamilyTitle(
  player: FirestorePlayer,
  roundGoldGained: number,
  isTopChampion: boolean
): string {
  const role = player.role as SabRoleId | undefined;
  if (isTopChampion) {
    return '👑 มหาเศรษฐีเจ้าแห่งขุมทอง';
  }
  if (player.sabJailed) {
    return '🔒 คนแคระติดกรงผู้น่าเอ็นดู';
  }
  if (player.sabHasTheft) {
    return '🥷 จอมโจรปล้นถุงทอง';
  }
  if (role === 'sab_saboteur') {
    return roundGoldGained > 0
      ? '🧨 จอมวางระเบิดเนียนกริบ'
      : '💣 ซาโบทัวร์สายป่วนประจำบ้าน';
  }
  if (role === 'sab_boss') {
    return '🎩 บอสใหญ่คุมสัมปทานเหมือง';
  }
  if (role === 'sab_profiteer') {
    return '🪙 พ่อค้าเสือนอนกินรับจบทุกฝั่ง';
  }
  if (role === 'sab_geologist') {
    return '💎 นักธรณีวิทยาสายสะสมคริสตัล';
  }
  return roundGoldGained > 0
    ? '⛏️ ยอดคนแคระขุดทองมือโปร'
    : '🕯️ คนแคระถือตะเกียงผู้ทุ่มเท';
}

/**
 * Activity 1: Pickaxe Table-Tapping Soundcheck Bar (เคาะจังหวะอีเต้อซาวด์เช็กขุดทอง)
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
            ให้ทุกคนเคาะโต๊ะพร้อมกันเป็นจังหวะ &ldquo;แก๊ก.. แก๊ก.. ตูม!&rdquo; ลุ้นเปิดขุมทอง
          </p>
        </div>
      </div>

      {/* Live 3-Beat Pickaxe Rhythm Indicator */}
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
 * Activity 3: 3D Gold Nugget Ceremony & Cute Family Penalty Spinner (ท้ายรอบ / จบเกม)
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
      {/* 3D Floating Gold Nuggets Ceremony */}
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

      {/* Cute Family Penalty Spinner for the losing side / jailed miners */}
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

/**
 * Suspenseful Framer Motion Cutscenes Overlay
 * Automatically triggers on:
 * 1) Goal Card Reached (`goal_gold` / `goal_stone`): 3-2-1 Pickaxe Soundcheck Countdown + 3D Card Flip!
 * 2) Rockfall (`rockfall`): Seismic Mine Tremor & Boulders Crashing!
 * 3) Tool Break / Repair / Jail (`break_tool`, `fix_tool`, `discard_repair`, `jail`, `free_jail`, `theft_steal`): Flying Projectile Cutscene!
 */
export const SaboteurCinematicCutscenes: React.FC<{
  room: FirestoreRoom;
}> = ({ room }) => {
  const lastEvent = room.sabLastEvent;
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [countdownStep, setCountdownStep] = useState<number>(3);
  const [goalCardFlipped, setGoalCardFlipped] = useState<boolean>(false);
  const lastShownEventIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!lastEvent?.id) return;
    if (lastShownEventIdRef.current === lastEvent.id) return;

    const cinematicTypes: NonNullable<FirestoreRoom['sabLastEvent']>['type'][] =
      [
        'goal_gold',
        'goal_stone',
        'rockfall',
        'break_tool',
        'fix_tool',
        'discard_repair',
        'jail',
        'free_jail',
        'theft_steal',
      ];

    if (!cinematicTypes.includes(lastEvent.type)) {
      return;
    }

    lastShownEventIdRef.current = lastEvent.id;
    setActiveEventId(lastEvent.id);

    const isGoalEvent =
      lastEvent.type === 'goal_gold' || lastEvent.type === 'goal_stone';

    if (isGoalEvent) {
      setCountdownStep(3);
      setGoalCardFlipped(false);

      const t1 = window.setTimeout(() => setCountdownStep(2), 650);
      const t2 = window.setTimeout(() => setCountdownStep(1), 1300);
      const t3 = window.setTimeout(() => {
        setCountdownStep(0);
        setGoalCardFlipped(true);
      }, 1950);
      const tEnd = window.setTimeout(() => {
        setActiveEventId((curr) => (curr === lastEvent.id ? null : curr));
      }, 4300);

      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
        window.clearTimeout(tEnd);
      };
    }

    const duration = lastEvent.type === 'rockfall' ? 2500 : 2300;
    const timer = window.setTimeout(() => {
      setActiveEventId((curr) => (curr === lastEvent.id ? null : curr));
    }, duration);

    return () => window.clearTimeout(timer);
  }, [lastEvent?.id, lastEvent?.type]);

  const showOverlay = Boolean(
    lastEvent && activeEventId && lastEvent.id === activeEventId
  );

  if (!showOverlay || !lastEvent) return null;

  const isGoalReveal =
    lastEvent.type === 'goal_gold' || lastEvent.type === 'goal_stone';
  const isGoldFound = lastEvent.type === 'goal_gold';
  const isRockfall = lastEvent.type === 'rockfall';

  return (
    <AnimatePresence>
      <motion.div
        key={lastEvent.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 select-none"
        onClick={() => setActiveEventId(null)}
      >
        {/* CUTSCENE 1: 3-2-1 GOAL CARD 3D FLIP + PICKAXE RHYTHM SOUNDCHECK */}
        {isGoalReveal && (
          <motion.div
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#241a14] via-[#17120f] to-[#0e0b09] p-6 text-center shadow-[0_0_60px_rgba(245,158,11,0.45)] space-y-4"
          >
            <button
              type="button"
              onClick={() => setActiveEventId(null)}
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
                <p className="text-xs font-bold text-stone-300">
                  {lastEvent.summaryTh}
                </p>
              </motion.div>
            )}

            {/* 3D Rotating Goal Tile Card */}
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
        )}

        {/* CUTSCENE 2: ROCKFALL MINE TREMOR (ระเบิดหินถล่มสั่นสะเทือนทั้งเหมือง) */}
        {isRockfall && (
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
              {lastEvent.actorName} ทิ้งระเบิดหินถล่ม!
            </h3>

            <p className="text-xs font-bold text-orange-200">
              {lastEvent.summaryTh}
            </p>
          </motion.div>
        )}

        {/* CUTSCENE 3: TOOL SABOTAGE / REPAIR / JAIL PROJECTILE CUTSCENE */}
        {!isGoalReveal && !isRockfall && (
          <motion.div
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-md rounded-3xl border-2 p-6 text-center space-y-4 shadow-2xl ${
              lastEvent.type === 'break_tool' ||
              lastEvent.type === 'jail' ||
              lastEvent.type === 'theft_steal'
                ? 'border-rose-500 bg-gradient-to-b from-rose-950 via-stone-950 to-[#0e0b09] shadow-[0_0_50px_rgba(244,63,94,0.45)]'
                : 'border-emerald-400 bg-gradient-to-b from-emerald-950 via-stone-950 to-[#0e0b09] shadow-[0_0_50px_rgba(16,185,129,0.45)]'
            }`}
          >
            {/* Flying Projectile trajectory from Actor -> Target */}
            <div className="flex items-center justify-between gap-3 px-3 py-3 rounded-2xl bg-stone-900/90 border border-stone-800">
              <div className="text-left min-w-0">
                <div className="text-[10px] font-bold text-stone-400">
                  ผู้ลงมือ
                </div>
                <div className="text-sm font-black text-white truncate">
                  {lastEvent.actorName}
                </div>
              </div>

              <motion.div
                initial={{ x: -38, scale: 0.7, rotate: -35 }}
                animate={{ x: 38, scale: [0.9, 1.28, 1], rotate: [0, 20, 0] }}
                transition={{ duration: 0.55 }}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center border-2 shrink-0 ${
                  lastEvent.type === 'break_tool' ||
                  lastEvent.type === 'jail' ||
                  lastEvent.type === 'theft_steal'
                    ? 'bg-rose-500 text-white border-rose-200'
                    : 'bg-emerald-400 text-stone-950 border-emerald-100'
                }`}
              >
                {lastEvent.type === 'break_tool' && (
                  <Hammer className="w-6 h-6" />
                )}
                {(lastEvent.type === 'fix_tool' ||
                  lastEvent.type === 'discard_repair') && (
                  <Wrench className="w-6 h-6" />
                )}
                {lastEvent.type === 'jail' && <Lock className="w-6 h-6" />}
                {lastEvent.type === 'free_jail' && (
                  <Unlock className="w-6 h-6" />
                )}
                {lastEvent.type === 'theft_steal' && (
                  <ShoppingBag className="w-6 h-6" />
                )}
              </motion.div>

              <div className="text-right min-w-0">
                <div className="text-[10px] font-bold text-stone-400">
                  เป้าหมาย
                </div>
                <div className="text-sm font-black text-amber-300 truncate">
                  {lastEvent.targetName || lastEvent.actorName}
                </div>
              </div>
            </div>

            <h3 className="text-xl font-black text-white">
              {lastEvent.type === 'break_tool'
                ? '💥 ทุบอุปกรณ์พังคามือ!'
                : lastEvent.type === 'jail'
                ? '🔒 จับขังกรงเหมือง!'
                : lastEvent.type === 'free_jail'
                ? '🗝️ สะเดาะกุญแจแหกกรงขัง!'
                : lastEvent.type === 'theft_steal'
                ? '🥷 ลอบฉกทองคำสำเร็จ!'
                : '🔧 ซ่อมอุปกรณ์พร้อมลุยต่อ!'}
            </h3>

            <p className="text-xs font-bold text-stone-200 leading-relaxed">
              {lastEvent.summaryTh}
            </p>
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
};
