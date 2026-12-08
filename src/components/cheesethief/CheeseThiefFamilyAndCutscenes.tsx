import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  Bell,
  Drama,
  Drum,
  RefreshCw,
  Sparkles,
  Sun,
  Trophy,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  HOUR_THAI_NAMES,
  getCheeseThiefRoleDetails,
} from '../inperson/phases/phaseUtils';

export interface FamilyInterrogationPrompt {
  id: string;
  emoji: string;
  titleTh: string;
  descTh: string;
}

export const FAMILY_INTERROGATION_PROMPTS: FamilyInterrogationPrompt[] = [
  {
    id: 'squeak_first',
    emoji: '🐭',
    titleTh: 'กฎเสียงหนูจี๊ดๆ ก่อนแก้ตัว!',
    descTh:
      'ใครถูกถามว่าตื่นกี่โมง ต้องทำเสียงหนูร้อง "จี๊ดๆ!" 2 ครั้งก่อนตอบ ถ้าลืมถือว่ามีพิรุธ!',
  },
  {
    id: 'no_smile_eye_contact',
    emoji: '👀',
    titleTh: 'ดวลจ้องตาห้ามยิ้ม 3 วินาที!',
    descTh:
      'เลือกผู้ต้องสงสัย 1 คนมาจ้องตากับคนถาม 3 วินาทีโดยห้ามยิ้ม ใครหลุดขำก่อนน่าสงสัยสุด!',
  },
  {
    id: 'youngest_detective',
    emoji: '🕵️',
    titleTh: 'สารวัตรหนูรุ่นจิ๋วเปิดคดี!',
    descTh:
      'ให้คนที่อายุน้อยที่สุดในวงเป็นสารวัตรใหญ่ ชี้ถามใครก็ได้ 2 คนว่าเมื่อคืนเห็นชีสยังอยู่ไหม!',
  },
  {
    id: 'cheese_pose',
    emoji: '🧀',
    titleTh: 'ท่าหนูอุ้มชีสต้องสงสัย!',
    descTh:
      'ให้ทุกคนทำท่าสองมือประกบหน้าอกเหมือนหนูถือชีสค้างไว้ระหว่างพูดแก้ตัว!',
  },
  {
    id: 'whisper_alibi',
    emoji: '🤫',
    titleTh: 'กระซิบคำให้การเสียงเบา!',
    descTh:
      'ตลอด 20 วินาทีนี้ ทุกคนต้องพูดคุยสืบสวนด้วยเสียงกระซิบเหมือนหนูแอบคุยกันในครัว!',
  },
  {
    id: 'oldest_judge',
    emoji: '👑',
    titleTh: 'ผู้พิพากษาอาวุโสชี้เป้า!',
    descTh:
      'ให้ผู้ใหญ่อาวุโสที่สุดในโต๊ะวิเคราะห์ 1 ประโยคว่าใครมีแววเป็นจอมโจรชีสมากที่สุด!',
  },
];

export interface FamilyCutePenalty {
  id: string;
  emoji: string;
  titleTh: string;
  descTh: string;
}

export const FAMILY_CUTE_PENALTIES: FamilyCutePenalty[] = [
  {
    id: 'cheese_photo_pose',
    emoji: '📸',
    titleTh: 'โพสท่าหนูแทะชีสให้ถ่ายรูป!',
    descTh:
      'ทีมที่แพ้ต้องทำแก้มป่องและทำท่าสองมือแทะชีสค้างไว้ 5 วินาทีให้ผู้ชนะถ่ายรูปเก็บไว้!',
  },
  {
    id: 'serve_drink',
    emoji: '🥤',
    titleTh: 'บริกรหนูเสิร์ฟน้ำผู้ชนะ!',
    descTh:
      'ทีมที่แพ้ช่วยรินน้ำหรือหยิบขนมเสิร์ฟให้ทีมผู้ชนะคนละ 1 อย่างด้วยรอยยิ้ม!',
  },
  {
    id: 'squeak_dance',
    emoji: '💃',
    titleTh: 'เต้นดุ๊กดิ๊กหนูอารมณ์ดี!',
    descTh:
      'ลุกขึ้นส่ายเอวดุ๊กดิ๊กเหมือนหนูได้กินชีสพร้อมร้อง "จี๊ดๆ ชีสอร่อยจัง!" 5 วินาที!',
  },
  {
    id: 'compliment_winner',
    emoji: '🌟',
    titleTh: 'กล่าวสดุดียอดนักสืบประจำบ้าน!',
    descTh:
      'พูดชมคนในครอบครัวที่ชนะรอบนี้คนละ 1 ประโยคแบบโอเว่อร์แอ็กติ้งสุดๆ!',
  },
  {
    id: 'whisker_mime',
    emoji: '🐾',
    titleTh: 'ทำท่าล้างหน้าหนู 3 จังหวะ!',
    descTh:
      'ใช้สองมือทำท่าปัดหนวดหนูข้างแก้มซ้าย-ขวา 3 ครั้งพร้อมทำตาโตน่ารักๆ!',
  },
];

export function getPlayerFamilyFunTitle(
  player: FirestorePlayer,
  room: FirestoreRoom
): string {
  const isAccused = room.accusedPlayerId === player.id;
  const isFollower =
    Boolean(player.isFollower) || Boolean(room.followerIds?.includes(player.id));

  if (player.role === 'cheese_thief') {
    return isAccused
      ? '🐭 จอมโจรชีสติดกับดัก'
      : '🕶️ ปรมาจารย์หนูย่องเบาไร้เงา';
  }
  if (player.role === 'fall_mouse') {
    return isAccused
      ? '🃏 เจ้าหนูจอมปั่นหลอกทั้งบ้านสำเร็จ!'
      : '🎭 หนูเนียนซ่อนตัว';
  }
  if (isFollower) {
    return '🤝 คู่หูสายลับสมุนจอมโจร';
  }
  if (player.peekedTargetName) {
    return '🔍 ยอดนักสืบหนูจมูกเรดาร์';
  }
  return '😴 หนูขี้เซาหลับปุ๋ยประจำบ้าน';
}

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

interface CheeseThiefCinematicCutscenesProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  suppressDawnCutscene?: boolean;
  suppressVerdictCutscene?: boolean;
}

export const CheeseThiefCinematicCutscenes: React.FC<
  CheeseThiefCinematicCutscenesProps
> = ({
  room,
  players,
  suppressDawnCutscene = false,
  suppressVerdictCutscene = false,
}) => {
  const [activeHourCutscene, setActiveHourCutscene] = useState<number | null>(
    null
  );
  const [showDawnCutscene, setShowDawnCutscene] = useState<boolean>(false);
  const [verdictCountdown, setVerdictCountdown] = useState<number | null>(null);

  const prevStatusRef = useRef<string>(room.status);
  const prevHourRef = useRef<number>(room.nightHour || 0);

  // 1. Cutscene when Night Hour advances (1:00 to 6:00 AM)
  useEffect(() => {
    const currHour = room.nightHour || 1;
    if (
      room.status === 'night_phases' &&
      currHour !== prevHourRef.current &&
      currHour >= 1 &&
      currHour <= 6
    ) {
      prevHourRef.current = currHour;
      setActiveHourCutscene(currHour);
      const timer = window.setTimeout(() => {
        setActiveHourCutscene(null);
      }, 1450);
      return () => window.clearTimeout(timer);
    }
    if (room.status !== 'night_phases') {
      prevHourRef.current = 0;
      setActiveHourCutscene(null);
    }
  }, [room.status, room.nightHour]);

  // 2. Cutscene when Dawn breaks (entering voting) & 3-2-1 Drumroll when entering game_over
  useEffect(() => {
    const prev = prevStatusRef.current;
    const next = room.status;
    prevStatusRef.current = next;

    if (next === 'voting' && prev !== 'voting' && !suppressDawnCutscene) {
      setShowDawnCutscene(true);
      const timer = window.setTimeout(() => {
        setShowDawnCutscene(false);
      }, 2000);
      return () => window.clearTimeout(timer);
    }

    if (next === 'game_over' && prev !== 'game_over' && !suppressVerdictCutscene) {
      setVerdictCountdown(3);
      const t1 = window.setTimeout(() => setVerdictCountdown(2), 650);
      const t2 = window.setTimeout(() => setVerdictCountdown(1), 1300);
      const t3 = window.setTimeout(() => {
        setVerdictCountdown(0);
        try {
          void confetti({
            particleCount: 90,
            spread: 80,
            origin: { y: 0.55 },
            colors: ['#F59E0B', '#FDE047', '#10B981', '#F43F5E'],
          });
        } catch {
          // Ignore in headless tests
        }
      }, 1950);
      const t4 = window.setTimeout(() => setVerdictCountdown(null), 3600);

      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
        window.clearTimeout(t4);
      };
    }
  }, [room.status]);

  const accusedPlayer = players.find((p) => p.id === room.accusedPlayerId);
  const accusedRole = getCheeseThiefRoleDetails(
    accusedPlayer?.role,
    accusedPlayer?.isFollower
  );

  return (
    <>
      {/* CUTSCENE 1: Midnight Clock Chime & Shadowy Mouse Sweep */}
      <AnimatePresence>
        {activeHourCutscene !== null && (
          <motion.div
            key={`chime_hour_${activeHourCutscene}`}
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
                ตี {activeHourCutscene}:00 น.
              </div>
              <div className="text-sm font-bold text-amber-200">
                “หนู{HOUR_THAI_NAMES[activeHourCutscene] || `ตี ${activeHourCutscene}`}{' '}
                ลืมตาขึ้นมามองจานชีสกลางโต๊ะ!”
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CUTSCENE 2: Dawn Rooster Alarm ("เช้าแล้ว! ชีสหายไปไหน?!") */}
      <AnimatePresence>
        {showDawnCutscene && (
          <motion.div
            key="dawn_alarm_cutscene"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-amber-950/65 px-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.65, rotate: -5, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="max-w-lg rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-500 via-orange-600 to-rose-700 p-6 text-center text-white shadow-[0_0_90px_rgba(251,191,36,0.75)]"
            >
              <motion.div
                animate={{ scale: [1, 1.2, 1], rotate: [-10, 10, -10] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-amber-200 text-amber-950 shadow-xl"
              >
                <Sun className="h-10 w-10" />
              </motion.div>
              <div className="text-xs font-black tracking-widest text-amber-100 uppercase">
                🐓 เอ้ก-อี้-เอ้ก-เอ้ก! รุ่งเช้าวันใหม่มาถึงแล้ว
              </div>
              <h2 className="mt-1 text-2xl font-black sm:text-3xl">
                🍽️ ชีสกลางโต๊ะหายไปแล้ว!!
              </h2>
              <p className="mt-1.5 text-xs font-bold text-amber-100 sm:text-sm">
                ทุกคนลืมตาขึ้น! ได้เวลาสืบสวนและชี้ตัวจอมโจรชีสประจำบ้านแล้ว!
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CUTSCENE 3: 3-2-1 Drumroll Suspect Card Flip Reveal */}
      <AnimatePresence>
        {verdictCountdown !== null && (
          <motion.div
            key="verdict_drumroll_cutscene"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm"
          >
            {verdictCountdown > 0 ? (
              <motion.div
                key={`count_${verdictCountdown}`}
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ scale: 1.15, opacity: 1 }}
                exit={{ scale: 1.6, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                className="flex flex-col items-center gap-3 text-center"
              >
                <span className="rounded-full border border-amber-400/60 bg-amber-500/20 px-4 py-1 text-xs font-black text-amber-300">
                  🥁 ลุ้นระทึก! กำลังเปิดหน้ากากผู้ต้องสงสัยที่ถูกโหวตสูงสุด...
                </span>
                <div className="font-mono text-7xl font-black text-amber-400 drop-shadow-[0_0_35px_rgba(251,191,36,0.8)] sm:text-8xl">
                  {verdictCountdown}
                </div>
                {accusedPlayer && (
                  <div className="text-xl font-black text-white">
                    🎯 ผู้ถูกชี้ตัว: &ldquo;{accusedPlayer.name}&rdquo;
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="suspect_flipped_card"
                initial={{ rotateY: 180, scale: 0.7, opacity: 0 }}
                animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 250, damping: 18 }}
                className="w-full max-w-md rounded-3xl border-3 border-amber-400 bg-gradient-to-b from-slate-900 via-[#1b1730] to-slate-950 p-6 text-center text-white shadow-[0_0_90px_rgba(251,191,36,0.6)]"
              >
                <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400 text-3xl text-amber-950 shadow-lg">
                  {accusedRole.emoji}
                </div>
                <div className="text-xs font-black tracking-widest text-amber-300 uppercase">
                  เปิดการ์ดบทบาทของ {accusedPlayer?.name || 'ผู้ต้องสงสัย'}
                </div>
                <h2 className="mt-1 text-2xl font-black text-white sm:text-3xl">
                  {accusedRole.titleTh}
                </h2>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-1.5 text-xs font-black text-amber-950">
                  <Trophy className="h-4 w-4" />
                  <span>
                    {room.winnerTeam === 'fall_mouse'
                      ? '🃏 Fall Mouse หลอกสำเร็จ ชนะเดี่ยว!'
                      : room.winnerTeam === 'mice'
                      ? '🏆 จับจอมโจรชีสได้คาหนังคาเขา! ฝ่ายหนูขี้เซาชนะ!'
                      : '🧀 จับผิดตัว! จอมโจรชีสลอยนวลชนะ!'}
                  </span>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
