import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Trophy,
  Skull,
  RotateCcw,
  ChevronDown,
  Sparkles,
  UserCheck,
  CheckCircle2,
  XCircle,
  HelpCircle,
} from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';

interface UndercoverGameOverStepProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  isLoading: boolean;
  onRematch: () => void;
}

interface RoleVisualMeta {
  shortTitle: string;
  fullTitle: string;
  emoji: string;
  badgeClass: string;
  borderClass: string;
  bgClass: string;
  textClass: string;
}

function getRoleMeta(role?: string): RoleVisualMeta {
  if (role === 'undercover_spy') {
    return {
      shortTitle: 'สายลับ',
      fullTitle: 'สายลับ (Undercover)',
      emoji: '🕶️',
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
      borderClass: 'border-rose-200',
      bgClass: 'bg-rose-50/70',
      textClass: 'text-rose-700',
    };
  }
  if (role === 'undercover_mrwhite') {
    return {
      shortTitle: 'Mr. White',
      fullTitle: 'มิสเตอร์ไวท์ (Mr. White)',
      emoji: '👑',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      borderClass: 'border-amber-200',
      bgClass: 'bg-amber-50/70',
      textClass: 'text-amber-800',
    };
  }
  return {
    shortTitle: 'พลเมือง',
    fullTitle: 'พลเมือง (Civilian)',
    emoji: '🧑‍🌾',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    borderClass: 'border-emerald-200',
    bgClass: 'bg-emerald-50/70',
    textClass: 'text-emerald-700',
  };
}

export const UndercoverGameOverStep: React.FC<UndercoverGameOverStepProps> = ({
  currentRoom,
  players,
  currentUid,
  isHost,
  isLoading,
  onRematch,
}) => {
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);

  const eliminatedIds = currentRoom.undercoverEliminatedIds || [];
  const winnerTeam = currentRoom.winnerTeam;

  const isPlayerWinner = (p: FirestorePlayer): boolean => {
    if (winnerTeam === 'civilians') return p.role === 'undercover_civilian';
    if (winnerTeam === 'undercover') return p.role === 'undercover_spy';
    if (winnerTeam === 'mr_white') return p.role === 'undercover_mrwhite';
    return false;
  };

  const myPlayer = players.find((p) => p.id === currentUid);
  const myWon = myPlayer ? isPlayerWinner(myPlayer) : false;
  const myMeta = getRoleMeta(myPlayer?.role);

  // Split players into 2 distinct groups: Winners and Defeated
  const winners = players.filter(isPlayerWinner);
  const defeated = players.filter((p) => !isPlayerWinner(p));

  // Check if Mr. White participated in this match
  const hasMrWhite = players.some((p) => p.role === 'undercover_mrwhite');

  // Victory Title and Subtitle Configuration
  const victoryConfig =
    winnerTeam === 'civilians'
      ? {
          bannerBg: 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white',
          badgeText: '🏆 พลเมืองชนะเกม!',
          title: 'ฝ่ายพลเมือง (Civilians) ชนะ!',
          subtitle: 'จับสายลับและ Mr. White สำเร็จ พลเมืองรักษาความลับได้ปลอดภัย',
          themeBorder: 'border-emerald-200',
        }
      : winnerTeam === 'undercover'
      ? {
          bannerBg: 'bg-gradient-to-r from-rose-600 via-pink-600 to-rose-700 text-white',
          badgeText: '🕶️ สายลับชนะเกม!',
          title: 'ฝ่ายสายลับ (Undercover) ชนะ!',
          subtitle: 'สายลับตีเนียนสำเร็จจนจำนวนเท่ากับพลเมืองที่เหลืออยู่',
          themeBorder: 'border-rose-200',
        }
      : {
          bannerBg: 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white',
          badgeText: '👑 Mr. White ชนะเดี่ยว!',
          title: 'มิสเตอร์ไวท์ (Mr. White) ชนะเดี่ยว!',
          subtitle: 'Mr. White ทายคำลับของพลเมืองได้ถูกต้อง หรือแฝงตัวรอดจนจบเกม',
          themeBorder: 'border-amber-200',
        };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 max-w-2xl mx-auto w-full pb-4"
    >
      {/* 1. VICTORY HERO BANNER */}
      <div className={`rounded-3xl p-5 sm:p-6 shadow-sm relative overflow-hidden ${victoryConfig.bannerBg}`}>
        <div className="flex items-start justify-between gap-3 relative z-10">
          <div className="space-y-1 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-black tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{victoryConfig.badgeText}</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-snug mt-1">
              {victoryConfig.title}
            </h2>
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
              {victoryConfig.subtitle}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-3xl shrink-0 shadow-inner">
            {winnerTeam === 'civilians' ? '🧑‍🌾' : winnerTeam === 'undercover' ? '🕶️' : '👑'}
          </div>
        </div>

        {/* Personal Result Status Strip */}
        {myPlayer && (
          <div
            className={`mt-4 p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm font-bold ${
              myWon
                ? 'bg-white text-emerald-950 border-white/60 shadow-xs'
                : 'bg-black/25 text-white border-white/20 backdrop-blur-xs'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {myWon ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-300 shrink-0" />
              )}
              <span className="truncate">
                {myWon ? '🎉 ยินดีด้วย! คุณอยู่ในฝ่ายชนะ' : '😅 คุณแพ้ในตานี้'}
                <span className="font-normal opacity-90"> · บทบาท {myMeta.emoji} {myMeta.shortTitle}</span>
              </span>
            </div>
            <div className="shrink-0 text-[11px] font-mono px-2 py-0.5 rounded-lg bg-black/10 text-right">
              {myPlayer.role === 'undercover_mrwhite' ? 'ไม่มีคำลับ' : `คำ: ${myPlayer.undercoverWord || '-'}`}
            </div>
          </div>
        )}
      </div>

      {/* 2. SECRET WORDS DUEL SPOTLIGHT */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-base">🔍</span>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-800">
              เฉลยคู่คำลับประจำเกม
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            หมวดหมู่: {currentRoom.undercoverCategoryLabel || 'ชีวิตประจำวัน'}
          </span>
        </div>

        {/* Side-by-Side Dual Word Comparison */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {/* Civilian Word Card */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-1 text-left">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
              <span>🧑‍🌾</span>
              <span>คำของพลเมือง</span>
            </div>
            <div className="text-base sm:text-lg font-black text-emerald-950 truncate tracking-tight">
              {currentRoom.undercoverCivilianWord || '-'}
            </div>
            <div className="text-[10px] text-emerald-700 font-medium">
              คำลับของฝ่ายคนส่วนใหญ่
            </div>
          </div>

          {/* Spy Word Card */}
          <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200 space-y-1 text-left">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-800">
              <span>🕶️</span>
              <span>คำของสายลับ</span>
            </div>
            <div className="text-base sm:text-lg font-black text-rose-950 truncate tracking-tight">
              {currentRoom.undercoverSpyWord || '-'}
            </div>
            <div className="text-[10px] text-rose-700 font-medium">
              คำหลอกที่คล้ายกัน
            </div>
          </div>
        </div>

        {/* Mr. White Explanatory Strip if present */}
        {hasMrWhite && (
          <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-center gap-2 text-xs text-amber-900">
            <span className="text-base shrink-0">👑</span>
            <div className="min-w-0 flex-1 text-[11px] leading-tight">
              <span className="font-bold">Mr. White: </span>
              <span className="text-amber-800">ไม่มีคำลับตั้งแต่เริ่มเกม ต้องแกล้งเนียนพูดตามเพื่อนและทายคำของพลเมือง</span>
            </div>
          </div>
        )}
      </div>

      {/* 3. WINNERS ROSTER GROUP */}
      <div className="bg-white border border-amber-200/90 rounded-3xl overflow-hidden shadow-xs">
        <div className="px-4 py-3 bg-gradient-to-r from-amber-50 to-orange-50/40 border-b border-amber-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-amber-950">
              ทีมผู้ชนะ (WINNERS)
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 text-[11px] font-mono font-bold">
            {winners.length} คน
          </span>
        </div>

        <div className="divide-y divide-amber-100/70">
          {winners.map((p) => {
            const meta = getRoleMeta(p.role);
            const isEliminated = eliminatedIds.includes(p.id);
            const isMe = p.id === currentUid;
            const targetPlayer = players.find((t) => t.id === p.voteTargetId);
            const isExpanded = expandedPlayerId === p.id;

            return (
              <div key={p.id} className="bg-amber-50/20 hover:bg-amber-50/50">
                <button
                  type="button"
                  onClick={() => setExpandedPlayerId(isExpanded ? null : p.id)}
                  aria-expanded={isExpanded}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer"
                >
                  {/* Left: Avatar + Role Badge + Name */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-sm font-bold text-amber-900 overflow-hidden">
                        {p.avatarUrl ? (
                          <img
                            src={p.avatarUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{meta.emoji}</span>
                        )}
                      </div>
                      <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-white rounded-full flex items-center justify-center text-[10px] shadow-xs">
                        👑
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                          {p.name}
                        </span>
                        {isMe && (
                          <span className="px-1.5 py-0.2 rounded-md bg-sky-100 text-sky-800 text-[10px] font-black shrink-0">
                            คุณ
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                        <span className={`px-2 py-0.2 rounded-md border font-bold text-[10px] ${meta.badgeClass}`}>
                          {meta.emoji} {meta.shortTitle}
                        </span>
                        <span className="text-emerald-700 font-bold text-[10px]">
                          {isEliminated ? '• รอดแบบพลิกโหวต' : '• รอดชีวิตจนจบ'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Secret Word Held + Chevron */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-500 font-medium">คำที่ถือ</div>
                      <div className="px-2 py-0.5 rounded-lg bg-white border border-amber-300 font-mono text-xs font-black text-amber-950 shadow-2xs">
                        {p.role === 'undercover_mrwhite' ? 'ไม่มีคำลับ' : p.undercoverWord || '-'}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 ${
                        isExpanded ? 'rotate-180 text-amber-700' : ''
                      }`}
                    />
                  </div>
                </button>

                {/* Expandable Details */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden bg-amber-50/60 border-t border-amber-100 px-4 py-2.5 text-xs text-slate-700 space-y-1"
                    >
                      <div className="flex justify-between">
                        <span className="text-slate-500">บทบาทเต็ม:</span>
                        <span className="font-bold text-slate-900">{meta.fullTitle}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">สถานะ:</span>
                        <span className="font-bold text-emerald-700">ชนะเกม ({isEliminated ? 'ถูกโหวตแต่ฝ่ายชนะ' : 'รอดชีวิต'})</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">การโหวตรอบสุดท้าย:</span>
                        <span className="font-medium text-slate-800">{targetPlayer ? `โหวต ${targetPlayer.name}` : 'ไม่ได้โหวตใคร'}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. DEFEATED ROSTER GROUP */}
      {defeated.length > 0 && (
        <div className="bg-white border border-slate-200/90 rounded-3xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Skull className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="text-xs sm:text-sm font-black text-slate-700">
                ทีมผู้แพ้ (DEFEATED)
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 text-[11px] font-mono font-bold">
              {defeated.length} คน
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {defeated.map((p) => {
              const meta = getRoleMeta(p.role);
              const isEliminated = eliminatedIds.includes(p.id);
              const isMe = p.id === currentUid;
              const targetPlayer = players.find((t) => t.id === p.voteTargetId);
              const isExpanded = expandedPlayerId === p.id;

              return (
                <div key={p.id} className="bg-white hover:bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setExpandedPlayerId(isExpanded ? null : p.id)}
                    aria-expanded={isExpanded}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer"
                  >
                    {/* Left: Avatar + Role Badge + Name */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="relative shrink-0">
                        <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-700 overflow-hidden">
                          {p.avatarUrl ? (
                            <img
                              src={p.avatarUrl}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover grayscale opacity-80"
                            />
                          ) : (
                            <span>{meta.emoji}</span>
                          )}
                        </div>
                        {isEliminated && (
                          <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-rose-500 text-white rounded-full flex items-center justify-center text-[10px] shadow-xs">
                            ✕
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-extrabold text-xs sm:text-sm text-slate-700 truncate">
                            {p.name}
                          </span>
                          {isMe && (
                            <span className="px-1.5 py-0.2 rounded-md bg-slate-200 text-slate-800 text-[10px] font-black shrink-0">
                              คุณ
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                          <span className={`px-2 py-0.2 rounded-md border font-bold text-[10px] ${meta.badgeClass}`}>
                            {meta.emoji} {meta.shortTitle}
                          </span>
                          <span className="text-slate-500 font-medium text-[10px]">
                            {isEliminated ? '• ถูกโหวตออก' : '• แพ้ตามฝ่าย'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Secret Word Held + Chevron */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 font-medium">คำที่ถือ</div>
                        <div className="px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs font-bold text-slate-700 shadow-2xs">
                          {p.role === 'undercover_mrwhite' ? 'ไม่มีคำลับ' : p.undercoverWord || '-'}
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 ${
                          isExpanded ? 'rotate-180 text-slate-700' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {/* Expandable Details */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden bg-slate-50 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-700 space-y-1"
                      >
                        <div className="flex justify-between">
                          <span className="text-slate-500">บทบาทเต็ม:</span>
                          <span className="font-bold text-slate-900">{meta.fullTitle}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">สถานะ:</span>
                          <span className="font-bold text-rose-700">{isEliminated ? 'ถูกโหวตออกจากโต๊ะ' : 'แพ้ตามผลคะแนนฝ่าย'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">การโหวตรอบสุดท้าย:</span>
                          <span className="font-medium text-slate-800">{targetPlayer ? `โหวต ${targetPlayer.name}` : 'ไม่ได้โหวตใคร'}</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. REMATCH / RETURN ACTION AREA */}
      <div className="pt-2">
        {isHost ? (
          <button
            type="button"
            onClick={onRematch}
            disabled={isLoading}
            className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-md cursor-pointer min-h-[48px] disabled:opacity-50"
          >
            <RotateCcw className={`w-4 h-4 shrink-0 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'กำลังสับคำและบทบาทใหม่...' : 'เล่นใหม่อีกตา (สับคำ & บทบาทใหม่)'}</span>
          </button>
        ) : (
          <div className="p-3.5 rounded-2xl bg-violet-50/80 border border-violet-200 text-center text-xs font-bold text-violet-900 flex items-center justify-center gap-2 min-h-[48px]">
            <span className="w-2 h-2 rounded-full bg-violet-500 animate-ping" />
            <span>กำลังรอให้โฮสต์ห้อง ({currentRoom.hostName || 'โฮสต์'}) กดเริ่มเล่นตาใหม่...</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};
