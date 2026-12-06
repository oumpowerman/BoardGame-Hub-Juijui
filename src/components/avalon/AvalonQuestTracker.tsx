import React from 'react';
import { motion } from 'motion/react';
import { Eye, History, Shield, Sparkles } from 'lucide-react';
import {
  AvalonQuestResult,
  FirestoreRoom,
} from '../../firebase/tableService';
import { AVALON_QUEST_MATRIX } from '../../data/avalonRules';

export interface AvalonQuestTrackerProps {
  currentRoom: FirestoreRoom;
  totalPlayers: number;
  onOpenQuestReveal: (result: AvalonQuestResult, questIndex: number) => void;
  onOpenVoteHistory?: () => void;
  onOpenSecretPeek?: () => void;
}

export const AvalonQuestTracker: React.FC<AvalonQuestTrackerProps> = ({
  currentRoom,
  totalPlayers,
  onOpenQuestReveal,
  onOpenVoteHistory,
  onOpenSecretPeek,
}) => {
  const safePlayerCount = Math.min(10, Math.max(5, totalPlayers));
  const matrix = AVALON_QUEST_MATRIX[safePlayerCount] || AVALON_QUEST_MATRIX[5];
  const questIndex = currentRoom.avalonCurrentQuestIndex || 0;
  const rejectedCount = currentRoom.avalonRejectedTeamsCount || 0;
  const voteHistoryCount = currentRoom.avalonVoteHistory?.length || 0;

  return (
    <div className="p-4 bg-white/95 backdrop-blur-xs border border-emerald-200 rounded-3xl space-y-3 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-800">
        <div className="flex items-center gap-1.5">
          <Shield className="w-4 h-4 text-emerald-700" />
          <span className="font-extrabold">ความก้าวหน้าภารกิจ 5 รอบ</span>
        </div>

        {/* Rejected Teams Danger Meter */}
        <div className="flex items-center gap-2 text-xs font-mono font-bold">
          <span className="text-slate-500 font-sans">ปฏิเสธทีมสะสม</span>
          <div className="flex items-center gap-1" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((step) => {
              const isFilled = step <= rejectedCount;
              const isDanger = step >= 4;

              return (
                <span
                  key={step}
                  className={`w-2.5 h-2.5 rounded-full border transition-all ${
                    isFilled
                      ? isDanger
                        ? 'bg-rose-500 border-rose-600'
                        : 'bg-amber-400 border-amber-500'
                      : 'bg-slate-100 border-slate-300'
                  }`}
                />
              );
            })}
          </div>
          <span
            className={`text-xs font-black tabular-nums ${
              rejectedCount >= 4
                ? 'text-rose-700'
                : rejectedCount > 0
                ? 'text-amber-800'
                : 'text-slate-500'
            }`}
          >
            {rejectedCount}/5
          </span>
        </div>
      </div>

      {/* 5 Quest Progress Cards */}
      <div className="grid grid-cols-5 gap-2 text-center text-xs font-mono font-bold">
        {matrix.quests.map((q, idx) => {
          const result = currentRoom.avalonQuestResults?.find(
            (r) => r.questIndex === idx
          );
          const isCurrent =
            questIndex === idx && currentRoom.status !== 'avalon_scoring';

          return (
            <motion.button
              key={idx}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                if (result) {
                  onOpenQuestReveal(result, idx);
                }
              }}
              className={`p-2.5 rounded-2xl border transition-all text-left flex flex-col justify-between relative overflow-hidden select-none ${
                result
                  ? result.passed
                    ? 'bg-gradient-to-b from-emerald-100 to-emerald-50 border-emerald-400 text-emerald-950 shadow-xs cursor-pointer'
                    : 'bg-gradient-to-b from-rose-100 to-rose-50 border-rose-400 text-rose-950 shadow-xs cursor-pointer'
                  : isCurrent
                  ? 'bg-gradient-to-b from-amber-100 to-white border-amber-400 text-amber-950 ring-2 ring-amber-300/80 shadow-sm cursor-default'
                  : 'bg-slate-50/70 border-slate-200 text-slate-500 cursor-default'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold">
                <span>รอบ {idx + 1}</span>
                {result && <Sparkles className="w-2.5 h-2.5 opacity-60" />}
              </div>

              <div className="text-xs sm:text-sm font-black my-0.5 truncate tabular-nums">
                {result
                  ? result.passed
                    ? '✓ สำเร็จ'
                    : '✕ ล้มเหลว'
                  : `${q.teamSize} คน`}
              </div>

              <div className="flex items-center justify-between text-[10px] opacity-80">
                <span>
                  {q.requiredFails > 1 ? `${q.requiredFails} Fail` : '1 Fail'}
                </span>
                {result && (
                  <span className="text-[9px] underline font-sans text-slate-700">
                    ดูไพ่
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Persistent Tabletop Utility Actions: Secret Role Peek & Vote History */}
      {(onOpenSecretPeek || onOpenVoteHistory) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-emerald-100">
          {onOpenSecretPeek && (
            <button
              type="button"
              onClick={onOpenSecretPeek}
              className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Eye className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>แอบดูบทบาทและนิมิตของฉัน</span>
            </button>
          )}

          {onOpenVoteHistory && (
            <button
              type="button"
              onClick={onOpenVoteHistory}
              className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap tabular-nums"
            >
              <History className="w-4 h-4 text-amber-700 shrink-0" />
              <span>ประวัติการโหวต ({voteHistoryCount})</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
