import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Skull,
  Sparkles,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  getDeadLastColorMeta,
} from '../../data/deadLastData';
import { getEliminationReasonLabelTh } from '../../utils/deadLastEngine';
import { TabletopAudioControlBar } from '../common/TabletopAudioControlBar';

interface DeadLastIpadBoardViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  remainingSeconds: number | null;
  isBusy?: boolean;
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (v: boolean) => void;
  isSfxEnabled: boolean;
  setIsSfxEnabled: (v: boolean) => void;
  ttsSnapshot: TtsStatusSnapshot;
  activeSpeakerMode: 'ipad' | 'host';
  isDesignatedSpeaker: boolean;
  onReplayGm: () => void;
  onToggleSpeakerMode: () => void;
  onOpenRuleGuide: () => void;
  onExitIpadMode: () => void;
  onForceRevealVotes?: () => void;
  onProceedAfterReveal?: () => void;
  onAdvanceNextRound?: () => void;
  onResetToLobby?: () => void;
}

function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const DeadLastIpadBoardView: React.FC<DeadLastIpadBoardViewProps> = ({
  room,
  players,
  remainingSeconds,
  isBusy = false,
  isVoiceEnabled,
  setIsVoiceEnabled,
  isSfxEnabled,
  setIsSfxEnabled,
  ttsSnapshot,
  activeSpeakerMode,
  isDesignatedSpeaker,
  onReplayGm,
  onToggleSpeakerMode,
  onOpenRuleGuide,
  onExitIpadMode,
  onForceRevealVotes,
  onProceedAfterReveal,
  onAdvanceNextRound,
  onResetToLobby,
}) => {
  const aliveSet = new Set(room.dlAliveIds || []);
  const scores = room.dlScores || {};
  const targetScore = room.dlTargetScore || 25;
  const centerPotCount = room.dlCenterPot?.length ?? 0;
  const lastVote = room.dlLastVoteResult;
  const showdown = room.dlShowdownResult;
  const roundSummary = room.dlRoundSummary;
  const isTiebreakerRound = Boolean(room.dlIsTiebreakerShowdown);

  const livingPlayers = players.filter((p) => aliveSet.has(p.id));
  const lockedVoteCount = livingPlayers.filter((p) =>
    Boolean(p.dlVoteTargetId)
  ).length;
  const lockedShowdownCount = livingPlayers.filter((p) =>
    Boolean(p.dlShowdownChoice)
  ).length;

  const sortedStandings = [...players].sort(
    (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
  );

  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  const isRevealingVotes =
    room.status === 'dl_vote_reveal' || room.status === 'dl_ambush_revenge';

  const elimMap = new Map(
    (lastVote?.eliminated || []).map((e) => [e.playerId, e.reason])
  );

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#0a090d] text-zinc-100 flex flex-col">
      {/* Compact Pinned Header */}
      <header className="h-14 shrink-0 px-4 bg-[#141219] border-b border-amber-500/30 flex items-center justify-between gap-3 overflow-x-clip">
        <div className="flex items-center gap-3 min-w-0">
          <div className="text-sm sm:text-base font-black text-amber-400 tracking-wide shrink-0">
            DEAD LAST
          </div>
          <span className="text-zinc-600 shrink-0">·</span>
          <span className="text-xs font-mono font-black text-amber-200 tabular-nums shrink-0">
            #{room.roomCode}
          </span>
          <span className="text-zinc-600 shrink-0 hidden sm:inline">·</span>
          <span className="text-xs font-bold text-zinc-300 truncate hidden sm:inline tabular-nums">
            รอบที่ {room.dlRoundNumber || 1} · เหลือรอด {livingPlayers.length}/
            {players.length} คน · เป้า {targetScore} แต้ม
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <TabletopAudioControlBar
            tone="dark"
            isVoiceEnabled={isVoiceEnabled}
            onToggleVoice={() => setIsVoiceEnabled(!isVoiceEnabled)}
            isSfxEnabled={isSfxEnabled}
            onToggleSfx={() => setIsSfxEnabled(!isSfxEnabled)}
            onReplayGm={onReplayGm}
            showSpeakerToggle
            activeSpeakerMode={activeSpeakerMode}
            onToggleSpeakerMode={onToggleSpeakerMode}
          />

          <button
            type="button"
            onClick={onOpenRuleGuide}
            className="h-9 w-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center cursor-pointer"
            aria-label="ดูกติกาเกม"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onExitIpadMode}
            className="h-9 px-2.5 rounded-xl bg-zinc-800 hover:bg-rose-900 text-zinc-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">ออกจอ iPad</span>
          </button>
        </div>
      </header>

      {/* Audio Unlock Bar */}
      {needsAudioUnlock && (
        <button
          type="button"
          onClick={onReplayGm}
          className="shrink-0 w-full py-2 px-4 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          แตะแถบนี้ 1 ครั้งเพื่อปลดล็อกเสียงพากย์ GM ภาษาไทยบน iPad
        </button>
      )}

      {/* Main Split Tabletop Layout (Center Stage + Right Gold Scoreboard) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left/Center Main Stage */}
        <main className="flex-1 min-w-0 flex flex-col p-4 gap-3 overflow-y-auto">
          {/* Top Hero Strip: Gold Bar Pot + Giant Phase Banner / Countdown */}
          <div className="shrink-0 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-3">
            {/* Phase & Timer Block */}
            <div className="rounded-3xl bg-gradient-to-br from-[#1b1624] to-[#110f16] border border-amber-500/35 p-4 flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                  {room.status === 'dl_collusion' &&
                    (isTiebreakerRound
                      ? `TIE-BREAKER ROUND · เทิร์นโหวตที่ ${
                          room.dlVoteTurnNumber || 1
                        }`
                      : `ช่วงสมคบคิด · เทิร์นโหวตที่ ${
                          room.dlVoteTurnNumber || 1
                        }`)}
                  {room.status === 'dl_ambush_revenge' &&
                    'ซุ่มโจมตีสำเร็จ! เลือกสวนกลับ'}
                  {room.status === 'dl_vote_reveal' &&
                    'เปิดการ์ดโหวตพร้อมกัน!'}
                  {room.status === 'dl_showdown' &&
                    (isTiebreakerRound
                      ? 'TIE-BREAKER FINAL SHOWDOWN'
                      : 'FINAL SHOWDOWN · วัดใจ 2 คนสุดท้าย')}
                  {room.status === 'dl_round_end' &&
                    `สรุปการแบ่งทองคำ รอบที่ ${room.dlRoundNumber || 1}`}
                  {room.status === 'dl_game_over' && 'ประกาศแชมป์ DEAD LAST!'}
                </div>
                <p className="text-sm sm:text-base font-bold text-white leading-snug line-clamp-2">
                  {room.status === 'dl_collusion' &&
                    `ล็อกการ์ดสีแล้ว ${lockedVoteCount}/${livingPlayers.length} คน — คุยกัน ส่งสายตา หรือเสี่ยงซุ่มโจมตี!`}
                  {room.status === 'dl_ambush_revenge' &&
                    (lastVote?.summaryTh ||
                      'ผู้รอดชีวิตจาก AMBUSH กำลังเลือกกำจัดคนที่โหวตตัวเอง!')}
                  {room.status === 'dl_vote_reveal' &&
                    (lastVote?.summaryTh || 'สรุปผลการโหวตประจำเทิร์น')}
                  {room.status === 'dl_showdown' &&
                    `ล็อกการ์ดวัดใจแล้ว ${lockedShowdownCount}/2 คน — แบ่งทอง หักหลัง หรือชิ่งหนี?`}
                  {room.status === 'dl_round_end' &&
                    (roundSummary?.summaryTh || 'แบ่งทองคำเรียบร้อย')}
                  {room.status === 'dl_game_over' &&
                    `${room.dlWinnerName || 'แชมป์'} ชนะไปด้วยคะแนนทองคำสูงสุด!`}
                </p>
              </div>

              {/* Giant Countdown or Action Trigger */}
              {room.status === 'dl_collusion' && (
                <div className="shrink-0 text-right">
                  {remainingSeconds !== null ? (
                    <div
                      className={`text-4xl sm:text-5xl font-black font-mono tabular-nums tracking-tight ${
                        remainingSeconds <= 10
                          ? 'text-rose-400'
                          : remainingSeconds <= 30
                          ? 'text-amber-300'
                          : 'text-white'
                      }`}
                    >
                      {formatTimer(remainingSeconds)}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-sm font-black text-amber-300">
                      <Clock className="w-5 h-5" />
                      ไม่จำกัดเวลา
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Face-Down Gold Bar Vault Pot */}
            <div className="rounded-3xl bg-gradient-to-br from-amber-950/40 via-[#181312] to-[#110e10] border border-amber-500/40 p-4 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-black text-amber-400">
                  {centerPotCount > 4
                    ? 'กองทองคำทบสะสม (คว่ำหน้า)'
                    : 'กองทองคำกลางโต๊ะ (คว่ำหน้า)'}
                </div>
                <div className="text-2xl font-black text-white tabular-nums">
                  {centerPotCount} แท่งทองคำ
                </div>
                <div className="text-[11px] text-zinc-400">
                  มูลค่าลับแท่งละ 3–5 แต้ม · กองไพ่เหลือ{' '}
                  <span className="tabular-nums">
                    {room.dlGoldDeck?.length ?? 0}
                  </span>{' '}
                  ใบ
                </div>
              </div>

              <div className="flex items-center -space-x-2 shrink-0">
                {Array.from({ length: Math.min(centerPotCount, 8) }).map(
                  (_, i) => (
                    <div
                      key={i}
                      className="w-9 h-14 rounded-xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-2 border-amber-200/80 shadow-lg flex items-center justify-center text-zinc-950 font-black text-sm"
                    >
                      ?
                    </div>
                  )
                )}
                {centerPotCount === 0 && (
                  <div className="text-xs font-bold text-zinc-500">
                    แบ่งทองแล้ว
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Center Interactive / Reveal Stage */}
          {room.status === 'dl_showdown' ? (
            <div className="flex-1 rounded-3xl bg-[#131118] border border-amber-500/35 p-6 flex flex-col items-center justify-center gap-5">
              <div className="text-center space-y-1">
                <div className="text-xs font-black text-amber-400 tracking-widest uppercase">
                  FINAL SHOWDOWN
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white">
                  2 ผู้รอดชีวิตสุดท้าย ปะทะวัดใจ!
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-6 w-full max-w-2xl">
                {livingPlayers.map((p) => {
                  const col = getDeadLastColorMeta(p.dlColorId);
                  const locked = Boolean(p.dlShowdownChoice);
                  return (
                    <div
                      key={p.id}
                      className="p-5 rounded-3xl bg-zinc-900/90 border-2 text-center space-y-3"
                      style={{ borderColor: locked ? '#f59e0b' : col.hex }}
                    >
                      <div
                        className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-3xl font-black shadow-lg ${col.bgClass} ${col.badgeTextClass}`}
                      >
                        {col.symbol}
                      </div>
                      <div className="text-lg font-black text-white truncate">
                        {p.name}
                      </div>
                      <div
                        className={`text-xs font-black ${
                          locked ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {locked
                          ? '✓ ล็อกการ์ดวัดใจแล้ว (ปิดลับ)'
                          : 'กำลังตัดสินใจบนมือถือ...'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : room.status === 'dl_round_end' && showdown ? (
            <div className="flex-1 rounded-3xl bg-[#131118] border border-amber-500/45 p-6 flex flex-col items-center justify-center gap-5">
              <div className="text-center space-y-1">
                <div className="text-xs font-black text-amber-400 uppercase tracking-widest">
                  SHOWDOWN REVEAL
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {showdown.summaryTh}
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-6 w-full max-w-2xl">
                {[
                  {
                    p: players.find((x) => x.id === showdown.finalistAId),
                    choice: showdown.choiceA,
                  },
                  {
                    p: players.find((x) => x.id === showdown.finalistBId),
                    choice: showdown.choiceB,
                  },
                ].map(({ p, choice }) => {
                  if (!p) return null;
                  const card = DEAD_LAST_SHOWDOWN_CARDS[choice];
                  const col = getDeadLastColorMeta(p.dlColorId);
                  const bars = showdown.payouts[p.id] || [];
                  const total = bars.reduce((s, v) => s + v, 0);
                  return (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="p-5 rounded-3xl bg-zinc-900 border border-amber-500/40 text-center space-y-2"
                    >
                      <div className="flex items-center justify-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-lg inline-flex items-center justify-center text-xs font-black ${col.bgClass} ${col.badgeTextClass}`}
                        >
                          {col.symbol}
                        </span>
                        <span className="text-base font-black text-white truncate">
                          {p.name}
                        </span>
                      </div>
                      <div className="text-4xl">{card.emoji}</div>
                      <div className="text-base font-black text-amber-300">
                        {card.nameTh}
                      </div>
                      <div className="text-sm font-black text-emerald-400 tabular-nums">
                        {bars.length > 0
                          ? `+${total} แต้ม (${bars.join(' + ')})`
                          : 'ไม่ได้รับทอง'}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ) : room.status === 'dl_game_over' ? (
            <div className="flex-1 rounded-3xl bg-gradient-to-b from-amber-500/20 via-[#15121b] to-[#0d0c11] border border-amber-400/60 p-6 flex flex-col items-center justify-center text-center gap-4">
              <Crown className="w-16 h-16 text-amber-400" />
              <div className="text-xs font-black text-amber-300 tracking-widest uppercase">
                DEAD LAST GRAND WINNER
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white">
                {room.dlWinnerName || sortedStandings[0]?.name}
              </h2>
              <div className="text-lg font-black text-amber-300 tabular-nums">
                สะสมทองคำรวม{' '}
                {room.dlWinnerId
                  ? scores[room.dlWinnerId] ?? 0
                  : scores[sortedStandings[0]?.id ?? ''] ?? 0}{' '}
                แต้ม!
              </div>
            </div>
          ) : (
            /* 12-Color Player Tabletop Grid (Collusion / Vote Reveal / Ambush Revenge) */
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 content-start">
              {players.map((p) => {
                const col = getDeadLastColorMeta(p.dlColorId);
                const isAlive = aliveSet.has(p.id);
                const isLocked = Boolean(p.dlVoteTargetId);
                const revealedVote = lastVote?.votes?.[p.id];
                const voteTargetPlayer =
                  revealedVote && revealedVote !== 'AMBUSH'
                    ? players.find((x) => x.id === revealedVote)
                    : undefined;
                const voteTargetColor = voteTargetPlayer
                  ? getDeadLastColorMeta(voteTargetPlayer.dlColorId)
                  : undefined;
                const tallyCount = lastVote?.tally?.[p.id] ?? 0;
                const isTarget = lastVote?.targetIds?.includes(p.id) ?? false;
                const elimReason = elimMap.get(p.id);
                const isPendingAmbusher = (room.dlPendingAmbushers || []).some(
                  (a) => a.ambusherId === p.id
                );

                return (
                  <motion.div
                    key={p.id}
                    layout
                    className={`rounded-2xl p-3 border-2 flex flex-col justify-between gap-2 ${
                      isPendingAmbusher
                        ? 'bg-rose-950/60 border-rose-500'
                        : isRevealingVotes && isTarget
                        ? 'bg-rose-950/40 border-rose-500/80'
                        : !isAlive
                        ? 'bg-zinc-950/60 border-zinc-800/70 opacity-55'
                        : isLocked && room.status === 'dl_collusion'
                        ? 'bg-zinc-900/95 border-amber-400/80'
                        : 'bg-zinc-900/80 border-zinc-800'
                    }`}
                  >
                    {/* Player Color Badge + Name */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-base font-black shrink-0 border border-white/20 ${col.bgClass} ${col.badgeTextClass}`}
                        >
                          {col.symbol}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-black text-white truncate">
                            {p.name}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {col.nameTh}
                          </div>
                        </div>
                      </div>

                      {isRevealingVotes && tallyCount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-xs font-black tabular-nums shrink-0">
                          {tallyCount} โหวต
                        </span>
                      )}
                    </div>

                    {/* Status / Revealed Card Area */}
                    <div className="pt-1 border-t border-zinc-800/80 text-xs">
                      {room.status === 'dl_collusion' ? (
                        isAlive ? (
                          <div
                            className={`font-bold flex items-center gap-1.5 ${
                              isLocked ? 'text-emerald-400' : 'text-zinc-400'
                            }`}
                          >
                            {isLocked ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                ล็อกการ์ดแล้ว (ปิดลับ)
                              </>
                            ) : (
                              <>กำลังเล็งเป้าหมาย...</>
                            )}
                          </div>
                        ) : (
                          <div className="text-zinc-500 font-bold flex items-center gap-1">
                            <Skull className="w-3.5 h-3.5" /> ตกรอบนี้แล้ว
                          </div>
                        )
                      ) : isRevealingVotes ? (
                        <div className="space-y-1">
                          {revealedVote === 'AMBUSH' ? (
                            <div className="font-black text-rose-400 flex items-center gap-1">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              เปิดการ์ด AMBUSH!
                            </div>
                          ) : voteTargetPlayer && voteTargetColor ? (
                            <div className="flex items-center gap-1.5 font-bold text-zinc-200 truncate">
                              <span className="text-zinc-400">โหวต</span>
                              <span
                                className={`w-4 h-4 rounded inline-flex items-center justify-center text-[10px] font-black shrink-0 ${voteTargetColor.bgClass} ${voteTargetColor.badgeTextClass}`}
                              >
                                {voteTargetColor.symbol}
                              </span>
                              <span className="truncate">
                                {voteTargetPlayer.name}
                              </span>
                            </div>
                          ) : (
                            <div className="text-zinc-500">
                              {isAlive ? 'ไม่ได้ลงโหวต' : 'ตกรอบก่อนหน้า'}
                            </div>
                          )}

                          {elimReason && (
                            <div className="text-[11px] font-black text-rose-300">
                              ✕ {getEliminationReasonLabelTh(elimReason)}
                            </div>
                          )}
                          {isPendingAmbusher && (
                            <div className="text-[11px] font-black text-amber-300">
                              ⚡ รอดชีวิต! กำลังเลือกสวนกลับ
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-zinc-400 font-bold tabular-nums">
                          ทองสะสม: {scores[p.id] ?? 0} แต้ม
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Bottom Host / Board Control Bar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="text-xs text-zinc-400">
              {room.dlLastEvent?.summaryTh || 'โต๊ะ Dead Last พร้อมทำงาน'}
            </div>

            <div className="flex items-center gap-2">
              {room.status === 'dl_collusion' && onForceRevealVotes && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onForceRevealVotes}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {isBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                  {isBusy ? 'กำลังเปิดการ์ด...' : 'เปิดการ์ดโหวตทันที'}
                </button>
              )}

              {room.status === 'dl_vote_reveal' && onProceedAfterReveal && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onProceedAfterReveal}
                  className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      กำลังดำเนินการ...
                    </>
                  ) : (
                    <>
                      ดำเนินการต่อ
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}

              {room.status === 'dl_round_end' && onAdvanceNextRound && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onAdvanceNextRound}
                  className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {isBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {isBusy ? 'กำลังประมวลผล...' : 'รอบถัดไป / ตรวจผลแชมป์'}
                </button>
              )}

              {room.status === 'dl_game_over' && onResetToLobby && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onResetToLobby}
                  className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {isBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RotateCcw className="w-4 h-4" />
                  )}
                  {isBusy ? 'กำลังรีเซ็ต...' : 'กลับล็อบบี้เล่นใหม่'}
                </button>
              )}
            </div>
          </div>
        </main>

        {/* Right Gold Scoreboard Sidebar (Always Visible on Tablet/Desktop) */}
        <aside className="hidden md:flex w-64 lg:w-72 shrink-0 bg-[#121017] border-l border-zinc-800 flex-col overflow-hidden">
          <div className="p-3.5 border-b border-zinc-800 shrink-0 flex items-center justify-between">
            <span className="text-xs font-black text-amber-400 flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              อันดับทองคำ
            </span>
            <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
              เป้า {targetScore} แต้ม
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {sortedStandings.map((p, idx) => {
              const col = getDeadLastColorMeta(p.dlColorId);
              const score = scores[p.id] ?? 0;
              const isAlive = aliveSet.has(p.id);
              const pct = Math.min(100, Math.round((score / targetScore) * 100));
              return (
                <div
                  key={p.id}
                  className={`p-2.5 rounded-xl border space-y-1.5 ${
                    isAlive
                      ? 'bg-zinc-900/90 border-zinc-800'
                      : 'bg-zinc-950/60 border-zinc-900 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-mono font-black text-zinc-500 w-4 tabular-nums">
                        {idx + 1}
                      </span>
                      <span
                        className={`w-5 h-5 rounded-md text-[10px] font-black inline-flex items-center justify-center shrink-0 ${col.bgClass} ${col.badgeTextClass}`}
                      >
                        {col.symbol}
                      </span>
                      <span className="text-xs font-bold text-white truncate">
                        {p.name}
                      </span>
                    </div>
                    <span className="text-xs font-black text-amber-300 tabular-nums shrink-0">
                      {score}
                    </span>
                  </div>
                  <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
