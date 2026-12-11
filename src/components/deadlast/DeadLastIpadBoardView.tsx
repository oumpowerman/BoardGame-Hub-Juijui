import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  BellOff,
  BookOpen,
  Box,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  Loader2,
  LogOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings,
  Smartphone,
  Sparkles,
  Tablet,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import {
  getDeadLastColorMeta,
  getDeadLastTargetScore,
} from '../../data/deadLastData';
import { useIpadViewportContext } from '../common/IpadFullscreenViewport';
import { DeadLastCircularHeistArena } from './DeadLastCircularHeistArena';
import { DeadLastCinematicOverlays } from './DeadLastCinematicOverlays';
import { DeadLastIpad3DArena } from './three3d/DeadLastIpad3DArena';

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
  const containerRef = useRef<HTMLDivElement>(null);
  const { isImmersiveMode, setImmersiveMode } = useIpadViewportContext();
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const [isStandingsExpanded, setIsStandingsExpanded] =
    useState<boolean>(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState<boolean>(false);
  const [isPodiumMinimized, setIsPodiumMinimized] = useState<boolean>(false);
  const [is3DTableMode, setIs3DTableMode] = useState<boolean>(true);
  const [isCutsceneActive, setIsCutsceneActive] = useState<boolean>(false);

  const effectiveHudCollapsed = isHudCollapsed || isImmersiveMode;
  const is3DLoopPaused =
    isCutsceneActive || (room.status === 'dl_game_over' && !isPodiumMinimized);

  const handleEnterUnifiedFullscreen = async () => {
    setShowSettingsMenu(false);
    setIsHudCollapsed(true);
    setImmersiveMode(true);
    try {
      if (!document.fullscreenElement) {
        const el = containerRef.current || document.documentElement;
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        }
      }
    } catch {
      // Optional on iOS Safari; in-app 100% fullscreen still activates
    }
  };

  const handleExitUnifiedFullscreen = async () => {
    setIsHudCollapsed(false);
    setImmersiveMode(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if not in native browser fullscreen
    }
  };

  useEffect(() => {
    if (room.status === 'dl_game_over') {
      setIsPodiumMinimized(false);
    }
  }, [room.status]);

  const aliveSet = new Set(room.dlAliveIds || []);
  const scores = room.dlScores || {};
  const targetScore = room.dlTargetScore || getDeadLastTargetScore(players.length);
  const livingPlayers = players.filter((p) => aliveSet.has(p.id));

  const sortedStandings = [...players].sort(
    (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
  );

  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  const champion =
    (room.dlWinnerId
      ? players.find((p) => p.id === room.dlWinnerId)
      : undefined) ?? sortedStandings[0];
  const championCol = getDeadLastColorMeta(champion?.dlColorId);

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col overflow-hidden overscroll-none bg-[#07060a] text-zinc-100"
    >
      {/* 1. Single-Row Conflict-Free Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2.5">
        <AnimatePresence mode="wait">
          {!effectiveHudCollapsed ? (
            <motion.div
              key="dl_expanded_minimal_hud"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-[#0d0a14]/95 px-3.5 py-2 shadow-2xl"
            >
              {/* Left: Game Title, Room Code, Round, Alive Count & Default-Collapsed Circular Avatars */}
              <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2 overflow-hidden">
                <span className="shrink-0 text-xs font-black tracking-wider text-amber-400">
                  💰<span className="hidden sm:inline"> DEAD LAST</span>
                </span>
                <span className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-black text-amber-300 tabular-nums">
                  #{room.roomCode}
                </span>
                <span className="truncate text-xs font-bold text-zinc-200 tabular-nums">
                  รอบ {room.dlRoundNumber || 1} · รอด {livingPlayers.length}/
                  {players.length}
                  <span className="hidden sm:inline">
                    {' '}
                    คน · เป้า {targetScore}★
                  </span>
                </span>

                {/* Default-Collapsed Circular Standings Avatars */}
                <div className="hidden md:flex items-center gap-1.5 ml-1">
                  <button
                    type="button"
                    onClick={() => setIsStandingsExpanded((v) => !v)}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-amber-400/40 bg-zinc-900/90 px-2.5 text-[11px] font-black text-amber-200 hover:bg-zinc-800 whitespace-nowrap shrink-0"
                  >
                    <Users className="h-3 w-3 text-amber-300" />
                    <span>คะแนน ({players.length})</span>
                    {isStandingsExpanded ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>

                  {isStandingsExpanded &&
                    sortedStandings.map((p, idx) => {
                      const col = getDeadLastColorMeta(p.dlColorId);
                      const score = scores[p.id] ?? 0;
                      const isAlive = aliveSet.has(p.id);
                      return (
                        <div
                          key={`hud_gold_avatar_${p.id}`}
                          title={`${p.name} (${score}★)${isAlive ? '' : ' · OUT'}`}
                          className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-black ${
                            idx === 0 && score > 0 && isAlive
                              ? 'border-amber-300 bg-amber-400 text-zinc-950'
                              : isAlive
                              ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-500 grayscale opacity-60'
                          }`}
                        >
                          <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
                            {p.avatarUrl ? (
                              <img
                                src={p.avatarUrl}
                                alt={p.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              p.name.slice(0, 2).toUpperCase()
                            )}
                          </span>
                          {isAlive ? (
                            <span
                              className={`absolute -right-0.5 -bottom-0.5 flex h-3 w-3 items-center justify-center rounded-full border border-zinc-950 text-[7px] font-black ${col.bgClass} ${col.badgeTextClass}`}
                            >
                              {col.symbol}
                            </span>
                          ) : (
                            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded bg-rose-950/95 px-1 text-[7px] font-black tracking-tight text-rose-200 border border-rose-500/70">
                              OUT
                            </span>
                          )}
                          {score > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 rounded-full bg-amber-400 px-1 font-mono text-[8px] font-black text-zinc-950 tabular-nums">
                              {score}
                            </span>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Right: Quick Phase Action CTA + 3D/2D Mode Switch + Unified Settings Popover + Single Unified Fullscreen Button */}
              <div className="flex shrink-0 items-center gap-1.5">
                {room.status === 'dl_collusion' && onForceRevealVotes && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onForceRevealVotes}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 shadow hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0"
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
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 shadow hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0"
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
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-emerald-400 px-3 text-xs font-black text-zinc-950 shadow hover:bg-emerald-300 disabled:opacity-50 whitespace-nowrap shrink-0"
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
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/20 px-2.5 text-xs font-black text-amber-200 hover:bg-amber-500/30 whitespace-nowrap shrink-0"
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
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 shadow hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>เริ่มเกมใหม่</span>
                  </button>
                )}

                {/* 3D / 2D Heist Vault Table Toggle Button */}
                <button
                  type="button"
                  onClick={() => setIs3DTableMode((v) => !v)}
                  aria-label="สลับมุมมองโต๊ะ 3 มิติ และ 2 มิติ"
                  title="สลับมุมมองโต๊ะ 3 มิติ / 2 มิติ"
                  className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-black whitespace-nowrap shrink-0 ${
                    is3DTableMode
                      ? 'border-amber-300 bg-amber-500/25 text-amber-200 hover:bg-amber-500/35'
                      : 'border-zinc-700 bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Box className="h-3.5 w-3.5 text-amber-300" />
                  <span>{is3DTableMode ? '3D' : '2D'}</span>
                </button>

                {/* Unified Settings & Audio Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSettingsMenu((v) => !v)}
                    aria-label="ตั้งค่าโต๊ะและเสียง"
                    className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                      showSettingsMenu
                        ? 'border-amber-300 bg-amber-400 text-zinc-950 font-black'
                        : 'border-zinc-700 bg-zinc-900/90 text-zinc-200 hover:bg-zinc-800'
                    }`}
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">ตั้งค่า</span>
                  </button>

                  <AnimatePresence>
                    {showSettingsMenu && (
                      <>
                        <div
                          className="fixed inset-0 z-30"
                          onClick={() => setShowSettingsMenu(false)}
                        />
                        <motion.div
                          key="dl-settings-popover"
                          initial={{ opacity: 0, y: -8, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.96 }}
                          transition={{ duration: 0.16 }}
                          className="absolute top-10 right-0 z-40 w-[min(18rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-4.5rem)] overflow-y-auto space-y-3 rounded-2xl border border-amber-500/45 bg-[#0d0a14] p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
                        >
                          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                            <span className="text-xs font-black text-amber-300">
                              ⚙️ ตั้งค่าโต๊ะ 3D · เสียงพากย์ & กติกา
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowSettingsMenu(false)}
                              aria-label="ปิดเมนูตั้งค่า"
                              className="cursor-pointer rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* 0. 3D / 2D Heist Vault Mode Selector */}
                          <button
                            type="button"
                            onClick={() => setIs3DTableMode((v) => !v)}
                            className={`flex h-9 w-full cursor-pointer items-center justify-between rounded-xl border px-3 text-xs font-black ${
                              is3DTableMode
                                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                                : 'border-zinc-700 bg-zinc-900 text-zinc-200'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Box className="h-3.5 w-3.5 text-amber-300" />
                              <span>มุมมองโต๊ะกลาง iPad</span>
                            </span>
                            <span>
                              {is3DTableMode ? '🧊 โต๊ะ 3D (เปิด)' : '🗺️ โต๊ะ 2D'}
                            </span>
                          </button>

                          {/* 1. Audio & Speaker Output */}
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
                              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                            >
                              {isVoiceEnabled ? (
                                <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                              )}
                              <span>{isVoiceEnabled ? 'เสียง GM: เปิด' : 'เสียง GM: ปิด'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setIsSfxEnabled(!isSfxEnabled)}
                              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                            >
                              {isSfxEnabled ? (
                                <Bell className="h-3.5 w-3.5 text-amber-300" />
                              ) : (
                                <BellOff className="h-3.5 w-3.5 text-zinc-500" />
                              )}
                              <span>{isSfxEnabled ? 'SFX: เปิด' : 'SFX: ปิด'}</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={onReplayGm}
                              className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-bold text-amber-300 hover:bg-zinc-800"
                            >
                              <span>🔊 ทวนเสียงพากย์</span>
                            </button>

                            <button
                              type="button"
                              onClick={onToggleSpeakerMode}
                              className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                            >
                              {activeSpeakerMode === 'ipad' ? (
                                <>
                                  <Tablet className="h-3.5 w-3.5 text-amber-300" />
                                  <span>ลำโพง: iPad</span>
                                </>
                              ) : (
                                <>
                                  <Smartphone className="h-3.5 w-3.5 text-zinc-400" />
                                  <span>ลำโพง: โฮสต์</span>
                                </>
                              )}
                            </button>
                          </div>

                          {/* 2. Rule Guide & Exit iPad Mode */}
                          <div className="grid grid-cols-2 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setShowSettingsMenu(false);
                                onOpenRuleGuide();
                              }}
                              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                            >
                              <BookOpen className="h-3.5 w-3.5 text-amber-300" />
                              <span>กติกา</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setShowSettingsMenu(false);
                                onExitIpadMode();
                              }}
                              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/70 text-xs font-black text-rose-200 hover:bg-rose-900"
                            >
                              <LogOut className="h-3.5 w-3.5" />
                              <span>ออกจากจอ iPad</span>
                            </button>
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>

                {/* Single Unified Fullscreen Button at Top-Right */}
                <button
                  type="button"
                  onClick={() => void handleEnterUnifiedFullscreen()}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-2 sm:px-2.5 text-xs font-black text-amber-200 hover:bg-amber-500/30 whitespace-nowrap shrink-0"
                  title="ขยายเต็มจอและซ่อนแถบด้านบน"
                  aria-label="ขยายเต็มจอ"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">เต็มจอ</span>
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="dl_collapsed_zen_hud"
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              className="pointer-events-auto ml-auto flex w-fit items-center gap-2"
            >
              <button
                type="button"
                onClick={() => void handleExitUnifiedFullscreen()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/55 bg-[#0d0a14]/95 px-3 text-xs font-black text-amber-200 shadow-2xl tabular-nums whitespace-nowrap shrink-0"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>
                  ออกจากเต็มจอ · รอบ {room.dlRoundNumber || 1} · รอด{' '}
                  {livingPlayers.length}/{players.length}
                </span>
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

      {/* 2. 100% Fullscreen Heist Arena: Interactive 3D Vault Table (Default) or 2D Circular Arena */}
      {is3DTableMode ? (
        <DeadLastIpad3DArena
          room={room}
          players={players}
          remainingSeconds={remainingSeconds}
          isPaused={is3DLoopPaused}
          topRightOffset={!effectiveHudCollapsed}
          onWebGLError={() => setIs3DTableMode(false)}
        />
      ) : (
        <DeadLastCircularHeistArena
          room={room}
          players={players}
          remainingSeconds={remainingSeconds}
        />
      )}

      {/* 3. Subtle Bottom-Right Event Ticker Pill (Zero Collision with Bottom-Left IpadFullscreenViewport Dock) */}
      <div className="pointer-events-none absolute right-3 bottom-3 z-20 max-w-md sm:max-w-lg">
        <div className="truncate rounded-xl border border-amber-500/35 bg-[#0d0a14]/94 px-3.5 py-1.5 text-[11px] font-semibold text-amber-100/95 shadow-lg">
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
              <div className="flex-1 space-y-4 sm:space-y-5 overflow-y-auto p-4 sm:p-6">
                {/* Champion Spotlight Banner */}
                {champion && (
                  <div className="rounded-3xl border border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-amber-500/20 p-4 sm:p-5 text-center shadow-inner">
                    <motion.div
                      initial={{ scale: 0.7, rotateY: 90 }}
                      animate={{ scale: 1, rotateY: 0 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                      className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/30 text-2xl font-black shadow-lg ${championCol.bgClass} ${championCol.badgeTextClass}`}
                    >
                      {championCol.symbol}
                    </motion.div>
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
                      <motion.div
                        key={p.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: 0.1 + idx * 0.045,
                          duration: 0.24,
                        }}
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
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: pct / 100 }}
                            transition={{
                              delay: 0.22 + idx * 0.045,
                              duration: 0.55,
                              ease: 'easeOut',
                            }}
                            style={{ transformOrigin: 'left center' }}
                            className="h-full w-full rounded-full bg-amber-400"
                          />
                        </div>
                      </motion.div>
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
        onActiveCutsceneChange={setIsCutsceneActive}
      />
    </div>
  );
};
