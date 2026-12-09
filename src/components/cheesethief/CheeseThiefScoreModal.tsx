import React, { useState } from 'react';
import {
  Trophy,
  Crown,
  Medal,
  RotateCcw,
  Play,
  LogOut,
  Award,
  ChevronDown,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';

export interface CheeseThiefScoreModalProps {
  isOpen: boolean;
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isLoading?: boolean;
  onClose: () => void;
  onPlayNextRound: () => void;
  onResetScores: () => void;
  onEndAndCloseTable: () => void;
}

export const CheeseThiefScoreModal: React.FC<CheeseThiefScoreModalProps> = ({
  isOpen,
  room,
  players,
  currentUid,
  isLoading = false,
  onClose,
  onPlayNextRound,
  onResetScores,
  onEndAndCloseTable,
}) => {
  const [showRules, setShowRules] = useState(false);
  const isHost = room.hostId === currentUid;
  const roundNumber = room.ctRoundNumber || 1;
  const scoresMap = room.ctScores || {};
  const roundScoresMap = room.ctRoundScores || {};
  const winsMap = room.ctWinsCount || {};
  const thiefMap = room.ctThiefCount || {};

  const rankedPlayers = [...players]
    .map((p) => ({
      player: p,
      totalScore: scoresMap[p.id] || 0,
      lastRoundDelta: roundScoresMap[p.id] || 0,
      winsCount: winsMap[p.id] || 0,
      thiefCount: thiefMap[p.id] || 0,
    }))
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.winsCount !== a.winsCount) return b.winsCount - a.winsCount;
      return a.player.name.localeCompare(b.player.name);
    });

  const topThree = rankedPlayers.slice(0, 3);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      icon={<Trophy className="w-5 h-5" />}
      subtitle={`โต๊ะ #${room.roomCode} · เล่นแล้ว ${roundNumber} รอบ`}
      title="คะแนนสะสมประจำโต๊ะหนูขโมยชีส"
    >
      {/* Compact Top 3 Podium Strip (3-across on mobile & desktop, zero vertical bloat) */}
      {topThree.length > 0 && (
        <div
          className={`grid gap-2 sm:gap-3 ${
            topThree.length === 1
              ? 'grid-cols-1'
              : topThree.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-3'
          }`}
        >
          {topThree.map((entry, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;
            return (
              <div
                key={entry.player.id}
                className={`p-2.5 sm:p-3.5 rounded-2xl border text-center flex flex-col items-center justify-between gap-1.5 min-w-0 ${
                  isFirst
                    ? 'bg-amber-100/80 border-amber-300 shadow-2xs'
                    : isSecond
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-orange-50/60 border-orange-200'
                }`}
              >
                <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-800">
                  {isFirst ? (
                    <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  ) : isSecond ? (
                    <Medal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  ) : (
                    <Award className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  )}
                  <span>#{idx + 1}</span>
                </div>

                {entry.player.avatarUrl ? (
                  <img
                    src={entry.player.avatarUrl}
                    alt={entry.player.name}
                    referrerPolicy="no-referrer"
                    className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover border-2 ${
                      isFirst ? 'border-amber-400' : 'border-slate-300'
                    }`}
                  />
                ) : (
                  <div
                    className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-extrabold text-xs sm:text-sm border-2 ${
                      isFirst
                        ? 'bg-amber-200 border-amber-400 text-amber-950'
                        : 'bg-slate-100 border-slate-300 text-slate-700'
                    }`}
                  >
                    {entry.player.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="w-full min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                    {entry.player.name}
                    {entry.player.id === currentUid ? ' (คุณ)' : ''}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    ชนะ {entry.winsCount} รอบ
                  </div>
                </div>

                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-lg sm:text-xl font-mono font-black tabular-nums text-amber-950">
                    {entry.totalScore}
                  </span>
                  <span className="text-[11px] font-bold text-amber-800">
                    แต้ม
                  </span>
                  {entry.lastRoundDelta > 0 && (
                    <span className="text-[10px] font-mono font-extrabold text-emerald-700">
                      +{entry.lastRoundDelta}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Player Standings List */}
      <div className="bg-white border border-amber-200/90 rounded-2xl overflow-hidden">
        <div className="px-3.5 py-2.5 bg-amber-50/80 border-b border-amber-200/70 flex items-center justify-between text-xs font-extrabold text-amber-950">
          <span>อันดับทุกคนในโต๊ะ ({rankedPlayers.length} คน)</span>
          <span className="font-mono text-[11px] text-amber-800">คะแนนสะสม</span>
        </div>

        <div className="divide-y divide-amber-100/80">
          {rankedPlayers.map((entry, idx) => (
            <div
              key={entry.player.id}
              className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs sm:text-sm ${
                entry.player.id === currentUid
                  ? 'bg-amber-50/60'
                  : 'bg-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center font-mono tabular-nums text-xs font-black shrink-0 ${
                    idx === 0
                      ? 'bg-amber-400 text-amber-950'
                      : idx === 1
                      ? 'bg-slate-200 text-slate-800'
                      : idx === 2
                      ? 'bg-orange-200 text-orange-950'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {idx + 1}
                </span>

                {entry.player.avatarUrl ? (
                  <img
                    src={entry.player.avatarUrl}
                    alt={entry.player.name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-amber-200 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center font-bold text-amber-900 text-[11px] shrink-0">
                    {entry.player.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900 truncate flex items-center gap-1">
                    <span className="truncate">
                      {entry.player.name}
                      {entry.player.id === currentUid ? ' (คุณ)' : ''}
                    </span>
                    {entry.player.isHost && (
                      <span className="text-[10px] font-bold text-amber-800 shrink-0">
                        · โฮสต์
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    ชนะ {entry.winsCount} รอบ · จอมโจร {entry.thiefCount} ครั้ง
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {entry.lastRoundDelta > 0 && (
                  <span className="font-mono tabular-nums text-[11px] font-extrabold text-emerald-700">
                    +{entry.lastRoundDelta}
                  </span>
                )}
                <div className="text-right min-w-[54px]">
                  <span className="text-base font-mono font-black tabular-nums text-slate-900">
                    {entry.totalScore}
                  </span>{' '}
                  <span className="text-[11px] font-bold text-slate-500">
                    แต้ม
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Collapsible Scoring Rules */}
      <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRules((prev) => !prev)}
          aria-expanded={showRules}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-amber-950 cursor-pointer hover:bg-amber-100/40 transition-colors"
        >
          <span>เกณฑ์การคำนวณคะแนนแต่ละรอบ</span>
          <ChevronDown
            className={`w-4 h-4 text-amber-700 transition-transform duration-150 ${
              showRules ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showRules && (
          <div className="px-3.5 pb-3 pt-1 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-700 border-t border-amber-200/60">
            <div>
              <span className="font-bold text-amber-900 block">
                🧀 จอมโจรหนีรอด
              </span>
              <span>จอมโจรชีส +2 · ลูกน้อง +1</span>
            </div>
            <div>
              <span className="font-bold text-emerald-900 block">
                🐭 หนูขี้เซาจับโจรได้
              </span>
              <span>หนูขี้เซา +1 · โบนัสชี้แม่น +1</span>
            </div>
            <div>
              <span className="font-bold text-rose-900 block">
                🃏 Fall Mouse โดนโหวต
              </span>
              <span>ชนะเดี่ยวรับทันที +3 แต้ม</span>
            </div>
          </div>
        )}
      </div>

      {/* Modal Footer Controls */}
      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {isHost && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onResetScores}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-h-[40px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>รีเซ็ตคะแนน</span>
            </button>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={onEndAndCloseTable}
            className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isHost ? 'จบเกมและยุบโต๊ะ' : 'ออกจากโต๊ะ'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors min-h-[42px]"
          >
            ดูโต๊ะต่อ
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              onClose();
              onPlayNextRound();
            }}
            className="flex-1 sm:flex-initial px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs sm:text-sm font-black shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-h-[42px]"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>เล่นรอบต่อไป</span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
