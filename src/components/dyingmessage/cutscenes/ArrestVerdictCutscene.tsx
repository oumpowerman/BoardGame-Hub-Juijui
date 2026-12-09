import React from 'react';
import { motion } from 'motion/react';
import { Crosshair, FolderOpen, X } from 'lucide-react';
import { FirestoreRoom } from '../../../firebase/tableService';

export interface ArrestVerdictCutsceneProps {
  room: FirestoreRoom;
  countdown: number;
  fileOpened: boolean;
  onDismiss: () => void;
}

export const ArrestVerdictCutscene: React.FC<ArrestVerdictCutsceneProps> = ({
  room,
  countdown,
  fileOpened,
  onDismiss,
}) => {
  const isCivVictory =
    room.status === 'dm_game_over' && room.winnerTeam === 'dm_civilians';
  const arrestedName =
    room.dmLastEliminatedName || room.dmKillerName || 'ผู้ต้องสงสัย';

  return (
    <motion.div
      initial={{ scale: 0.86, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.9, opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
      className="relative w-full max-w-md rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-slate-900 via-[#121826] to-slate-950 p-6 text-center shadow-[0_0_60px_rgba(251,191,36,0.45)] space-y-4"
    >
      <button
        type="button"
        onClick={onDismiss}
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
  );
};
