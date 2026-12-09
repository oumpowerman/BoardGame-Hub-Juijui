import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  BellOff,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import { getDeadLastColorMeta } from '../../data/deadLastData';
import {
  useBrowserFullscreen,
  useIpadViewportContext,
} from '../common/IpadFullscreenViewport';
import { DeadLastCircularHeistArena } from './DeadLastCircularHeistArena';
import { DeadLastCinematicOverlays } from './DeadLastCinematicOverlays';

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
  const { isImmersiveMode, setImmersiveMode } = useIpadViewportContext();
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const [showAllStandings, setShowAllStandings] = useState<boolean>(false);
  const [isPodiumMinimized, setIsPodiumMinimized] = useState<boolean>(false);

  const effectiveHudCollapsed = isHudCollapsed || isImmersiveMode;
  const {
    isBrowserFullscreen,
    isStandalone,
    isIOSOrIpadOS,
    toggleBrowserFullscreen,
  } = useBrowserFullscreen();

  useEffect(() => {
    if (room.status === 'dl_game_over') {
      setIsPodiumMinimized(false);
    }
  }, [room.status]);

  const aliveSet = new Set(room.dlAliveIds || []);
  const scores = room.dlScores || {};
  const targetScore = room.dlTargetScore || 25;
  const livingPlayers = players.filter((p) => aliveSet.has(p.id));

  const sortedStandings = [...players].sort(
    (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
  );
  const displayedStandings = showAllStandings
    ? sortedStandings
    : sortedStandings.slice(0, 6);
  const hiddenStandingsCount = Math.max(0, sortedStandings.length - 6);

  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  const champion = sortedStandings[0];
  const championCol = getDeadLastColorMeta(champion?.dlColorId);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden overscroll-none bg-[#07060a] text-zinc-100">
      {/* 1. Translucent Minimal Floating Top HUD (Collapsible for 100% Zero-Clutter Heist Table) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2.5">
        <AnimatePresence mode="wait">
          {!effectiveHudCollapsed ? (
            <motion.div
              key="dl_expanded_minimal_hud"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-auto mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-[#0d0a14]/88 px-3.5 py-2 shadow-2xl backdrop-blur-md"
            >
              {/* Left: Game Title, Room Code, Round & Alive Count */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black tracking-wider text-amber-400">
                  💰 DEAD LAST
                </span>
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                  #{room.roomCode}
                </span>
                <span className="text-xs font-bold text-zinc-200 tabular-nums">
                  รอบที่ {room.dlRoundNumber || 1} · รอด {livingPlayers.length}/
                  {players.length} คน · เป้า {targetScore}★
                </span>
              </div>

              {/* Center: Compact Gold Standings Pills (Expandable for 7–12 players) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {displayedStandings.map((p, idx) => {
                  const col = getDeadLastColorMeta(p.dlColorId);
                  const score = scores[p.id] ?? 0;
                  const isAlive = aliveSet.has(p.id);
                  return (
                    <div
                      key={`hud_gold_${p.id}`}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-0.5 text-xs ${
                        idx === 0 && score > 0
                          ? 'border-amber-400/70 bg-amber-500/20 font-black text-white'
                          : isAlive
                          ? 'border-zinc-700 bg-zinc-900/80 font-semibold text-zinc-200'
                          : 'border-zinc-800 bg-zinc-950/60 text-zinc-500 opacity-60'
                      }`}
                    >
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-black ${col.bgClass} ${col.badgeTextClass}`}
                      >
                        {col.symbol}
                      </span>
                      <span className="max-w-[70px] truncate">{p.name}</span>
                      <span className="font-mono font-black text-amber-300 tabular-nums">
                        {score}★
                      </span>
                    </div>
                  );
                })}

                {hiddenStandingsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllStandings((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-0.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-black text-amber-300 hover:bg-amber-500/25"
                    title="แสดง/ย่อตารางคะแนนครบทุกคน"
                  >
                    {showAllStandings ? (
                      <>
                        <span>ย่อ</span>
                        <ChevronUp className="h-3 w-3" />
                      </>
                    ) : (
                      <>
                        <span>+{hiddenStandingsCount} คน</span>
                        <ChevronDown className="h-3 w-3" />
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Right: Quick Phase Action CTA + Complete Audio/Speaker/Fullscreen/Hide HUD Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                {room.status === 'dl_collusion' && onForceRevealVotes && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onForceRevealVotes}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-zinc-950 shadow hover:bg-amber-300 disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    <span>เปิดไพ่โหวต</span>
                  </button>
                )}

                {room.status === 'dl_vote_reveal' && onProceedAfterReveal && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onProceedAfterReveal}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-zinc-950 shadow hover:bg-amber-300 disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5" />
                    )}
                    <span>ไปต่อ</span>
                  </button>
                )}

                {room.status === 'dl_round_end' && onAdvanceNextRound && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onAdvanceNextRound}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-black text-zinc-950 shadow hover:bg-emerald-300 disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>รอบถัดไป</span>
                  </button>
                )}

                {room.status === 'dl_game_over' && isPodiumMinimized && (
                  <button
                    type="button"
                    onClick={() => setIsPodiumMinimized(false)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-500/30"
                  >
                    <Trophy className="h-3.5 w-3.5 text-amber-300" />
                    <span>แท่นแชมป์</span>
                  </button>
                )}

                {room.status === 'dl_game_over' && onResetToLobby && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onResetToLobby}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-zinc-950 shadow hover:bg-amber-300 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>เริ่มเกมใหม่</span>
                  </button>
                )}

                {/* Audio Control 1: Replay GM Voice */}
                <button
                  type="button"
                  onClick={onReplayGm}
                  aria-label="ทวนเสียงพากย์ GM"
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900/90 p-1.5 text-amber-300 hover:bg-zinc-800"
                  title="ทวนเสียงพากย์ GM"
                >
                  🔊
                </button>

                {/* Audio Control 2: Toggle GM Voice TTS */}
                <button
                  type="button"
                  onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
                  aria-label="เปิดหรือปิดเสียงพากย์ GM"
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900/90 p-1.5 text-zinc-200 hover:bg-zinc-800"
                  title={
                    isVoiceEnabled
                      ? 'เสียงพากย์ GM: เปิดอยู่'
                      : 'เสียงพากย์ GM: ปิดอยู่'
                  }
                >
                  {isVoiceEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                  )}
                </button>

                {/* Audio Control 3: Toggle SFX */}
                <button
                  type="button"
                  onClick={() => setIsSfxEnabled(!isSfxEnabled)}
                  aria-label="เปิดหรือปิดเสียงเอฟเฟกต์"
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900/90 p-1.5 text-zinc-200 hover:bg-zinc-800"
                  title={
                    isSfxEnabled
                      ? 'เสียงเอฟเฟกต์ SFX: เปิดอยู่'
                      : 'เสียงเอฟเฟกต์ SFX: ปิดอยู่'
                  }
                >
                  {isSfxEnabled ? (
                    <Bell className="h-3.5 w-3.5 text-amber-300" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5 text-zinc-500" />
                  )}
                </button>

                {/* Audio Control 4: Switch Active Speaker Output (iPad vs Host) */}
                <button
                  type="button"
                  onClick={onToggleSpeakerMode}
                  aria-label="สลับลำโพงหลักระหว่าง iPad กับโฮสต์"
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-bold ${
                    activeSpeakerMode === 'ipad'
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                      : 'border-zinc-700 bg-zinc-900/90 text-zinc-300'
                  }`}
                  title={
                    activeSpeakerMode === 'ipad'
                      ? 'ลำโพงหลัก: ออกเสียงที่จอ iPad (แตะเพื่อสลับไปมือถือโฮสต์)'
                      : 'ลำโพงหลัก: ออกเสียงที่มือถือโฮสต์ (แตะเพื่อสลับมาที่จอ iPad)'
                  }
                >
                  {activeSpeakerMode === 'ipad' ? (
                    <>
                      <Tablet className="h-3.5 w-3.5 text-amber-300" />
                      <span className="hidden lg:inline">เสียง: iPad</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="h-3.5 w-3.5 text-zinc-400" />
                      <span className="hidden lg:inline">เสียง: โฮสต์</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenRuleGuide}
                  aria-label="กติกา Dead Last"
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900/90 p-1.5 text-zinc-200 hover:bg-zinc-800"
                  title="กติกา Dead Last"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                </button>
                {!isStandalone && !isIOSOrIpadOS && (
                  <button
                    type="button"
                    onClick={() => void toggleBrowserFullscreen()}
                    aria-label="ขยายเต็มจอ"
                    className="cursor-pointer rounded-xl border border-amber-400/50 bg-amber-500/20 p-1.5 text-amber-200 hover:bg-amber-500/30"
                    title="ขยายเต็มจอ 100%"
                  >
                    {isBrowserFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsHudCollapsed(true)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900/90 px-2 py-1 text-[11px] font-bold text-zinc-200 hover:bg-zinc-800"
                  title="ซ่อนแถบด้านบนเพื่อชมโต๊ะกลม 100%"
                >
                  <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                  <span className="hidden sm:inline">ซ่อน HUD</span>
                </button>
                <button
                  type="button"
                  onClick={onExitIpadMode}
                  aria-label="ออกจากโหมดจอ iPad"
                  className="cursor-pointer rounded-xl border border-rose-500/40 bg-rose-950/70 p-1.5 text-rose-200 hover:bg-rose-900/80"
                  title="ออกจากโหมดจอ iPad"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="dl_collapsed_zen_hud"
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              className="pointer-events-auto ml-auto flex w-fit items-center gap-2 rounded-2xl border border-amber-500/45 bg-[#0d0a14]/85 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-2xl backdrop-blur-md tabular-nums"
            >
              <span>
                รอบ {room.dlRoundNumber || 1} · รอด {livingPlayers.length}/
                {players.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsHudCollapsed(false);
                  setImmersiveMode(false);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-2 py-0.5 text-[11px] font-black text-zinc-950"
              >
                <Eye className="h-3 w-3" />
                <span>แสดง HUD</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Audio Unlock Pill if needed */}
        {needsAudioUnlock && (
          <div className="pointer-events-auto mx-auto mt-2 w-fit">
            <button
              type="button"
              onClick={onReplayGm}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-black text-zinc-950 shadow-xl"
            >
              <Volume2 className="h-4 w-4" />
              <span>แตะเพื่อเปิดเสียงพากย์ GM ภาษาไทยบน iPad</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. 100% Fullscreen Circular Heist Arena with SVG Laser Beams & 2-Sided 3D Flips */}
      <DeadLastCircularHeistArena
        room={room}
        players={players}
        remainingSeconds={remainingSeconds}
      />

      {/* 3. Subtle Bottom-Right Event Ticker Pill (Zero Collision with Bottom-Left IpadFullscreenViewport Dock) */}
      <div className="pointer-events-none absolute right-3 bottom-3 z-20 max-w-md sm:max-w-lg">
        <div className="truncate rounded-xl border border-amber-500/35 bg-[#0d0a14]/88 px-3.5 py-1.5 text-[11px] font-semibold text-amber-100/95 shadow-lg backdrop-blur-md">
          📢{' '}
          {room.dlLastEvent?.summaryTh ||
            'ส่งสายตาสมคบคิดและล็อกไพ่โหวตบนมือถือ!'}
        </div>
      </div>

      {/* 4. Full-Screen Grand Heist Champion Podium & Complete Scoreboard Overlay on dl_game_over */}
      <AnimatePresence>
        {room.status === 'dl_game_over' && !isPodiumMinimized && (
          <motion.div
            key="dl_ipad_grand_podium_overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, y: 12, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              className="flex max-h-[85dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-amber-400/80 bg-gradient-to-b from-[#1e172a] via-[#120e1a] to-[#09070d] shadow-[0_25px_100px_rgba(245,158,11,0.4)]"
            >
              {/* Podium Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-amber-500/25 px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-400 bg-amber-500/20 text-amber-300">
                    <Crown className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
                      DEAD LAST · GRAND HEIST CHAMPION
                    </div>
                    <h2 className="text-lg font-black text-white sm:text-xl">
                      สรุปผลแชมป์แผนปล้นหักหลัง (โต๊ะ #{room.roomCode})
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPodiumMinimized(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/90 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                >
                  <Eye className="h-3.5 w-3.5 text-amber-300" />
                  <span>ดูโต๊ะเกม</span>
                </button>
              </div>

              {/* Scrollable Podium & Full 12-Player Standings Body */}
              <div className="flex-1 space-y-5 overflow-y-auto p-6">
                {/* Champion Spotlight Banner */}
                {champion && (
                  <div className="rounded-3xl border border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-amber-500/20 p-5 text-center shadow-inner">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/30 text-2xl font-black shadow-lg ${championCol.bgClass} ${championCol.badgeTextClass}">
                      <span
                        className={`flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-black ${championCol.bgClass} ${championCol.badgeTextClass}`}
                      >
                        {championCol.symbol}
                      </span>
                    </div>
                    <div className="mt-2 text-xs font-black tracking-widest text-amber-300 uppercase">
                      🏆 แชมป์ผู้พิชิตทองคำสูงสุด 🏆
                    </div>
                    <div className="mt-1 text-2xl font-black text-white sm:text-3xl">
                      {room.dlWinnerName || champion.name}
                    </div>
                    <div className="mt-1 font-mono text-sm font-black text-amber-300 tabular-nums">
                      สะสมทองคำรวม {scores[champion.id] ?? 0} / {targetScore}{' '}
                      แต้ม
                    </div>
                  </div>
                )}

                {/* Complete Ranked Table (All 4–12 Players) */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {sortedStandings.map((p, idx) => {
                    const col = getDeadLastColorMeta(p.dlColorId);
                    const score = scores[p.id] ?? 0;
                    const pct = Math.min(
                      100,
                      Math.round((score / targetScore) * 100)
                    );
                    const isFirst = idx === 0;
                    return (
                      <div
                        key={p.id}
                        className={`flex flex-col justify-between rounded-2xl border p-3 ${
                          isFirst
                            ? 'border-amber-400 bg-amber-500/15'
                            : 'border-zinc-800 bg-zinc-900/90'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`w-6 font-mono text-xs font-black tabular-nums ${
                                isFirst ? 'text-amber-300' : 'text-zinc-500'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <span
                              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${col.bgClass} ${col.badgeTextClass}`}
                            >
                              {col.symbol}
                            </span>
                            <span className="truncate text-sm font-black text-white">
                              {p.name}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-sm font-black text-amber-300 tabular-nums">
                            {score}★
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-amber-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Podium Footer with Direct Play Again Button on iPad */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-amber-500/25 bg-[#0c0913] px-6 py-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onReplayGm}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-zinc-800"
                  >
                    <Volume2 className="h-4 w-4 text-amber-300" />
                    <span>ฟังเสียงประกาศแชมป์</span>
                  </button>
                </div>

                {onResetToLobby && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onResetToLobby}
                    className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-2xl bg-amber-400 px-6 py-2.5 text-sm font-black text-zinc-950 shadow-xl hover:bg-amber-300 disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RotateCcw className="h-4 w-4" />
                    )}
                    <span>
                      {isBusy
                        ? 'กำลังรีเซ็ตโต๊ะ...'
                        : 'เริ่มเกมใหม่ (กลับล็อบบี้)'}
                    </span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 5. Stage Cutscene Overlays (Round Start, AMBUSH, Showdown Clash, Sole Survivor / Wipeout) */}
      <DeadLastCinematicOverlays
        room={room}
        players={players}
        variant="ipad-stage"
      />
    </div>
  );
};
