import React from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { FirestoreRoom } from '../../../firebase/tableService';

export interface CrimeSceneTapeCutsceneProps {
  room: FirestoreRoom;
  roundNum: number;
  onDismiss: () => void;
}

export const CrimeSceneTapeCutscene: React.FC<CrimeSceneTapeCutsceneProps> = ({
  room,
  roundNum,
  onDismiss,
}) => (
  <div className="relative w-full max-w-lg flex flex-col items-center justify-center">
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
        onClick={onDismiss}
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
);
