import React from 'react';
import { motion } from 'motion/react';
import { Trophy } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { getCheeseThiefRoleDetails } from '../../inperson/phases/phaseUtils';

export interface VerdictDrumrollCutsceneProps {
  countdown: number;
  room: FirestoreRoom;
  accusedPlayer: FirestorePlayer | undefined;
}

export const VerdictDrumrollCutscene: React.FC<VerdictDrumrollCutsceneProps> = ({
  countdown,
  room,
  accusedPlayer,
}) => {
  const accusedRole = getCheeseThiefRoleDetails(
    accusedPlayer?.role,
    accusedPlayer?.isFollower
  );

  return (
    <motion.div
      key="verdict_drumroll_cutscene"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm"
    >
      {countdown > 0 ? (
        <motion.div
          key={`count_${countdown}`}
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
            {countdown}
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
  );
};
