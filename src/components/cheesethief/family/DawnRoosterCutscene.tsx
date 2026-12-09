import React from 'react';
import { motion } from 'motion/react';
import { Sun } from 'lucide-react';

export const DawnRoosterCutscene: React.FC = () => (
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
);
