import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Crosshair,
  FolderOpen,
  Gavel,
  RotateCcw,
  Skull,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  DyingMessageEvidenceRound,
  FirestorePlayer,
  FirestoreRoom,
} from '../../firebase/tableService';
import { getDyingMessageCardById } from '../../data/dyingMessageCards';
import { DyingMessageMedalAndPenaltyCard } from './DyingMessageFamilyAndCutscenes';
import { resolveCard3DPropDescriptor } from './three3d/dyingMessage3DModels';

export interface DyingMessageEvidenceDeckPanelProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  evidenceRounds: DyingMessageEvidenceRound[];
  displayedEvidenceRounds: DyingMessageEvidenceRound[];
  activeEvidenceTab: 'latest' | 'all' | number;
  onChangeEvidenceTab: (tab: 'latest' | 'all' | number) => void;
  cardTags: Record<string, 'likely_real' | 'likely_fake' | null>;
  focusedCardId: string | null;
  isDayDiscussion: boolean;
  isVoting: boolean;
  isRoundVerdict: boolean;
  isGameOver: boolean;
  isLoading: boolean;
  onFocusCard: (cardId: string | null) => void;
  onFocusOn3DTable?: (cardId: string) => void;
  onInspectCard: (cardId: string, roundNumber: number) => void;
  onTagCard: (
    cardId: string,
    tag: 'likely_real' | 'likely_fake' | null,
    e?: React.MouseEvent
  ) => void;
  onStartVoting: () => void;
  onContinueNextNight: () => void;
  onPlayAgain: () => void;
}

export const DyingMessageEvidenceDeckPanel: React.FC<
  DyingMessageEvidenceDeckPanelProps
> = ({
  room,
  players,
  evidenceRounds,
  displayedEvidenceRounds,
  activeEvidenceTab,
  onChangeEvidenceTab,
  cardTags,
  focusedCardId,
  isDayDiscussion,
  isVoting,
  isRoundVerdict,
  isGameOver,
  isLoading,
  onFocusCard,
  onFocusOn3DTable,
  onInspectCard,
  onTagCard,
  onStartVoting,
  onContinueNextNight,
  onPlayAgain,
}) => {
  return (
    <div className="w-full space-y-2.5">
      {/* Case File Control Ribbon */}
      <div className="px-4 py-2 rounded-2xl bg-slate-900/95 border border-sky-500/40 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black shrink-0">
            <FolderOpen className="w-3.5 h-3.5" />
            แฟ้มหลักฐานมรณะ 3D
          </span>

          {evidenceRounds.length > 1 && (
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => onChangeEvidenceTab('latest')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer tabular-nums ${
                  activeEvidenceTab === 'latest'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                คืนล่าสุด (#{evidenceRounds[evidenceRounds.length - 1].roundNumber})
              </button>
              {evidenceRounds.map((r) => (
                <button
                  key={r.roundNumber}
                  type="button"
                  onClick={() => onChangeEvidenceTab(r.roundNumber)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer tabular-nums ${
                    activeEvidenceTab === r.roundNumber
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  คืนที่ {r.roundNumber}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onChangeEvidenceTab('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                  activeEvidenceTab === 'all'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                เทียบทุกคืน
              </button>
            </div>
          )}

          <span className="text-xs font-bold text-slate-300">
            {isDayDiscussion
              ? 'แตะการ์ดด้านล่างเพื่อโฟกัสกล้องหาการ์ด 3D บนโต๊ะและเปิดส่อง 360°'
              : isVoting
              ? 'แตะปุ่ม "ชี้จับกุมคนนี้" ที่ชื่อผู้ต้องสงสัยรอบจอได้เลย!'
              : isRoundVerdict
              ? `จับผิดคน! (${room.dmLastEliminatedName} เป็นผู้บริสุทธิ์)`
              : room.winnerTeam === 'dm_civilians'
              ? `🎉 ปิดคดีสำเร็จ! จับฆาตกรตัวจริง (${room.dmKillerName}) ได้แล้ว!`
              : `🗡️ คดีพลิก! ฆาตกรตัวจริงคือ ${room.dmKillerName} ลอยนวล!`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isDayDiscussion && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onStartVoting}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Gavel className="w-3.5 h-3.5" /> เริ่มโหวตชี้ตัวคนร้าย
            </button>
          )}
          {isRoundVerdict && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onContinueNextNight}
              className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow"
            >
              <span>เข้าสู่คืนถัดไป (เบาะแสใหม่)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {isGameOver && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onPlayAgain}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow"
            >
              <RotateCcw className="w-3.5 h-3.5" /> เปิดคดีใหม่
            </button>
          )}
        </div>
      </div>

      {/* Evidence Cards Quick-Inspect & Real/Fake Deduction Deck */}
      <div className="space-y-2.5">
        {displayedEvidenceRounds.map((evRound) => (
          <motion.div
            key={evRound.roundNumber}
            initial={{ rotateX: -25, opacity: 0, y: 14 }}
            animate={{ rotateX: 0, opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            className="p-3.5 rounded-3xl bg-slate-900/90 border-2 border-purple-500/40 space-y-2.5 shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-xl bg-purple-500/25 border border-purple-400/50 text-purple-200 text-xs font-black flex items-center gap-1.5 tabular-nums">
                  <Skull className="w-3.5 h-3.5 text-purple-300" />
                  เบาะแสมรณะคืนที่ {evRound.roundNumber} จากวิญญาณ: {evRound.victimName}
                </span>
                <span className="text-[11px] font-bold text-amber-300/90">
                  🩸 โทเคนนิ้วชี้วิญญาณประทับอยู่บน 1 ใน 3 ใบนี้!
                </span>
              </div>
              {evRound.eliminatedFakeCardId && (
                <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-xs font-black">
                  🧪 หมอชันสูตรตัดหลักฐานเท็จออกให้แล้ว 1 ใบ!
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {evRound.cardIds.map((cardId, idx) => {
                const card = getDyingMessageCardById(cardId);
                if (!card) return null;
                const propDescriptor = resolveCard3DPropDescriptor(card);
                const isEliminatedFake = evRound.eliminatedFakeCardId === cardId;
                const isRealTruthRevealed = isGameOver && evRound.realCardId === cardId;
                const currentTag = cardTags[cardId];
                const isFocused = focusedCardId === cardId;

                return (
                  <motion.div
                    key={cardId}
                    initial={{ rotateY: 180, opacity: 0, scale: 0.9 }}
                    animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.02, y: -3 }}
                    transition={{
                      type: 'spring',
                      stiffness: 280,
                      damping: 22,
                      delay: idx * 0.08,
                    }}
                    onMouseEnter={() => onFocusCard(cardId)}
                    onMouseLeave={() => onFocusCard(null)}
                    onClick={() => {
                      onFocusCard(cardId);
                      onInspectCard(cardId, evRound.roundNumber);
                    }}
                    className={`relative rounded-3xl p-3.5 border-2 flex flex-col justify-between cursor-pointer select-none text-slate-900 ${
                      isFocused
                        ? 'ring-4 ring-sky-400/80 shadow-[0_0_26px_rgba(56,189,248,0.45)]'
                        : ''
                    } ${
                      isEliminatedFake
                        ? 'bg-slate-200 border-rose-400 opacity-65'
                        : isRealTruthRevealed
                        ? 'bg-amber-50 border-amber-400 ring-4 ring-amber-400/70 shadow-[0_0_30px_rgba(251,191,36,0.55)]'
                        : currentTag === 'likely_real'
                        ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400 shadow-lg'
                        : currentTag === 'likely_fake'
                        ? 'bg-rose-50 border-rose-400 opacity-75'
                        : `${card.pastelBg} ${card.pastelBorder} shadow-lg`
                    }`}
                  >
                    {!isEliminatedFake && (
                      <motion.div
                        animate={{ y: [0, -3, 0], scale: [1, 1.06, 1] }}
                        transition={{
                          duration: 2.1,
                          repeat: Infinity,
                          delay: idx * 0.3,
                        }}
                        className="absolute -top-3 right-3 px-2.5 py-0.5 rounded-full bg-purple-900 text-purple-100 border border-purple-300 text-[10px] font-black shadow-[0_0_14px_rgba(168,85,247,0.75)] flex items-center gap-1 pointer-events-none"
                      >
                        <span>
                          {isRealTruthRevealed
                            ? '🩸👆 เบาะแสจริงวิญญาณ!'
                            : isFocused
                            ? '🎯 โฟกัสบนโต๊ะ 3D'
                            : '🩸 โทเคนต้องสงสัย'}
                        </span>
                      </motion.div>
                    )}

                    <div className="flex items-start justify-between gap-2 pt-0.5 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-3xl sm:text-4xl select-none shrink-0 ${
                            isEliminatedFake ? 'grayscale opacity-60' : ''
                          }`}
                        >
                          {card.emoji}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-900 text-sky-300 text-[10px] font-black truncate">
                          🧊 {propDescriptor.labelTh}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-slate-500 shrink-0 tabular-nums">
                        #{idx + 1} · {card.categoryLabel}
                      </span>
                    </div>

                    <div className="space-y-0.5 my-1.5 min-w-0">
                      <h4
                        className={`text-base sm:text-lg font-black truncate ${
                          isEliminatedFake || currentTag === 'likely_fake'
                            ? 'text-slate-500 line-through'
                            : card.pastelText
                        }`}
                      >
                        {card.titleTh}
                      </h4>
                      <p className="text-xs text-slate-700 font-semibold leading-snug line-clamp-2">
                        {card.subtitleTh}
                      </p>
                    </div>

                    {isEliminatedFake && (
                      <div className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[11px] font-black text-center">
                        ✗ หมอชันสูตรยืนยัน: ใบนี้ปลอม!
                      </div>
                    )}
                    {isRealTruthRevealed && (
                      <div className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black text-center flex items-center justify-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> เบาะแสจริงที่ผู้ตายชี้ไว้!
                      </div>
                    )}

                    {!isEliminatedFake && !isGameOver && (
                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-300/60">
                        <button
                          type="button"
                          onClick={(e) => {
                            onFocusCard(cardId);
                            onTagCard(cardId, 'likely_real', e);
                          }}
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer flex items-center gap-1 ${
                            currentTag === 'likely_real'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                          }`}
                        >
                          <Check className="w-3 h-3" /> จริง
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            onFocusCard(cardId);
                            onTagCard(cardId, 'likely_fake', e);
                          }}
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer flex items-center gap-1 ${
                            currentTag === 'likely_fake'
                              ? 'bg-rose-600 text-white'
                              : 'bg-rose-100 hover:bg-rose-200 text-rose-900'
                          }`}
                        >
                          <X className="w-3 h-3" /> ปลอม
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onFocusOn3DTable) {
                              onFocusOn3DTable(cardId);
                            } else {
                              onFocusCard(isFocused ? null : cardId);
                            }
                          }}
                          title="โฟกัสการ์ดนี้บนโต๊ะ 3D"
                          aria-label={`โฟกัส ${card.titleTh} บนโต๊ะ 3D`}
                          className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer flex items-center gap-1 ${
                            isFocused
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                          }`}
                        >
                          <Crosshair className="w-3 h-3" />
                        </button>
                        <span className="ml-auto px-2 py-1 rounded-lg bg-sky-100 text-sky-900 text-[11px] font-bold flex items-center gap-1">
                          <ZoomIn className="w-3 h-3" /> ส่อง 3D
                        </span>
                      </div>
                    )}

                    {isGameOver && (
                      <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-300/60">
                        {onFocusOn3DTable && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onFocusOn3DTable(cardId);
                            }}
                            title="ดูการ์ดนี้บนโต๊ะ 3D"
                            aria-label={`ดู ${card.titleTh} บนโต๊ะ 3D`}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 text-[11px] font-black cursor-pointer flex items-center gap-1"
                          >
                            <Crosshair className="w-3 h-3" />
                            <span>ดูบนโต๊ะ 3D</span>
                          </button>
                        )}
                        <span className="ml-auto px-2 py-1 rounded-lg bg-sky-100 text-sky-900 text-[11px] font-bold flex items-center gap-1">
                          <ZoomIn className="w-3 h-3" /> ส่อง 3D 360°
                        </span>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ))}
      </div>

      {isGameOver && (
        <DyingMessageMedalAndPenaltyCard room={room} players={players} />
      )}
    </div>
  );
};
