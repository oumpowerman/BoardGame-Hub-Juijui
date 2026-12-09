import React from 'react';
import { motion } from 'motion/react';
import { Hammer, Lock, ShoppingBag, Unlock, Wrench } from 'lucide-react';
import { FirestoreRoom } from '../../../firebase/tableService';

export interface ActionProjectileCutsceneProps {
  lastEvent: NonNullable<FirestoreRoom['sabLastEvent']>;
}

export const ActionProjectileCutscene: React.FC<
  ActionProjectileCutsceneProps
> = ({ lastEvent }) => {
  const isHostile =
    lastEvent.type === 'break_tool' ||
    lastEvent.type === 'jail' ||
    lastEvent.type === 'theft_steal';

  return (
    <motion.div
      initial={{ scale: 0.88, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.9, opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
      className={`relative w-full max-w-md rounded-3xl border-2 p-6 text-center space-y-4 shadow-2xl ${
        isHostile
          ? 'border-rose-500 bg-gradient-to-b from-rose-950 via-stone-950 to-[#0e0b09] shadow-[0_0_50px_rgba(244,63,94,0.45)]'
          : 'border-emerald-400 bg-gradient-to-b from-emerald-950 via-stone-950 to-[#0e0b09] shadow-[0_0_50px_rgba(16,185,129,0.45)]'
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-3 py-3 rounded-2xl bg-stone-900/90 border border-stone-800">
        <div className="text-left min-w-0">
          <div className="text-[10px] font-bold text-stone-400">ผู้ลงมือ</div>
          <div className="text-sm font-black text-white truncate">
            {lastEvent.actorName}
          </div>
        </div>

        <motion.div
          initial={{ x: -38, scale: 0.7, rotate: -35 }}
          animate={{ x: 38, scale: [0.9, 1.28, 1], rotate: [0, 20, 0] }}
          transition={{ duration: 0.55 }}
          className={`w-12 h-12 rounded-2xl flex items-center justify-center border-2 shrink-0 ${
            isHostile
              ? 'bg-rose-500 text-white border-rose-200'
              : 'bg-emerald-400 text-stone-950 border-emerald-100'
          }`}
        >
          {lastEvent.type === 'break_tool' && <Hammer className="w-6 h-6" />}
          {(lastEvent.type === 'fix_tool' ||
            lastEvent.type === 'discard_repair') && (
            <Wrench className="w-6 h-6" />
          )}
          {lastEvent.type === 'jail' && <Lock className="w-6 h-6" />}
          {lastEvent.type === 'free_jail' && <Unlock className="w-6 h-6" />}
          {lastEvent.type === 'theft_steal' && (
            <ShoppingBag className="w-6 h-6" />
          )}
        </motion.div>

        <div className="text-right min-w-0">
          <div className="text-[10px] font-bold text-stone-400">เป้าหมาย</div>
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
  );
};
