import React from 'react';
import { motion } from 'motion/react';
import { FirestoreRoom } from '../../../firebase/tableService';

export interface GhostClueCutsceneProps {
  room: FirestoreRoom;
  roundNum: number;
}

export const GhostClueCutscene: React.FC<GhostClueCutsceneProps> = ({
  room,
  roundNum,
}) => (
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
          <span className="text-2xl">{idx === 1 ? '🩸' : '🃏'}</span>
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
);
