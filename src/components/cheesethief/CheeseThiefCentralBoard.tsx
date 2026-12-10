import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  FastForward,
  Film,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Settings,
  Smartphone,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { HOUR_THAI_NAMES } from '../inperson/phases/phaseUtils';
import { useIpadViewportContext } from '../common/IpadFullscreenViewport';
import { CheeseThiefCircularArena } from './CheeseThiefCircularArena';
import { CheeseThiefCinematicCutscenes } from './CheeseThiefFamilyAndCutscenes';
import { useCheeseThief3DMode } from './three3d/useCheeseThief3DMode';
import {
  LazyCheeseThiefIpad3DArena,
  LazyIpadGrand3DCutscenes,
} from './three3d/CheeseThief3DLazy';
import type { IpadGrandCutsceneMode } from './three3d/IpadGrand3DCutscenes';

export interface CheeseThiefCentralBoardProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHostVoiceEnabled: boolean;
  isSfxEnabled: boolean;
  hourSecondsLeft: number;
  debateSecondsLeft: number;
  isLoading: boolean;
  onToggleVoice: () => void;
  onToggleSfx: () => void;
  onTestVoice: () => void;
  onReplayGm?: () => void;
  onSwitchToPhoneView: () => void;
  onOpenScoreModal: () => void;
  onOpenShareModal: () => void;
  onStartGame: () => void;
  onGrabCheese: () => void;
  onAdvanceNightHour: (targetHour: number) => void;
  onToggleNightPause: (isPaused: boolean) => void;
  onPlayAgain: () => void;
  onForceAdvancePhase?: () => void;
}

export const CheeseThiefCentralBoard: React.FC<
  CheeseThiefCentralBoardProps
> = ({
  room,
  players,
  isHostVoiceEnabled,
  hourSecondsLeft,
  debateSecondsLeft,
  isLoading,
  onToggleVoice,
  onTestVoice,
  onReplayGm,
  onSwitchToPhoneView,
  onOpenScoreModal,
  onOpenShareModal,
  onStartGame,
  onGrabCheese,
  onAdvanceNightHour,
  onToggleNightPause,
  onPlayAgain,
  onForceAdvancePhase,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isImmersiveMode, setImmersiveMode } = useIpadViewportContext();
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const effectiveHudCollapsed = isHudCollapsed || isImmersiveMode;
  const [showSettingsMenu, setShowSettingsMenu] = useState<boolean>(false);
  const [isRosterExpanded, setIsRosterExpanded] = useState<boolean>(false);
  const [activeCutscene, setActiveCutscene] =
    useState<IpadGrandCutsceneMode | null>(null);
  const prevStatusRef = useRef<string>(room.status);

  const {
    displayMode,
    is3DEnabled,
    webglAvailable,
    setDisplayMode,
    handleWebGLFallback,
  } = useCheeseThief3DMode();

  const currentHour = room.nightHour || 1;
  const hourName = HOUR_THAI_NAMES[currentHour] || `ตี ${currentHour}`;
  const isNightPaused = Boolean(room.cheeseNightPaused);
  const roundNumber = room.ctRoundNumber || 1;
  const scoresMap = room.ctScores || {};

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

  // Orchestrate iPad theatrical 3D cutscenes on key phase transitions
  useEffect(() => {
    const prev = prevStatusRef.current;
    const next = room.status;
    prevStatusRef.current = next;

    if (!is3DEnabled) {
      setActiveCutscene(null);
      return;
    }

    if (
      next === 'night_phases' &&
      (prev === 'dice_roll' || prev === 'role_deal')
    ) {
      setActiveCutscene('nightfall');
    } else if (
      next === 'voting' &&
      (prev === 'night_phases' || prev === 'follower_phase')
    ) {
      setActiveCutscene('grand_dawn_heist');
    } else if (next === 'game_over' && prev !== 'game_over') {
      setActiveCutscene('verdict_spotlight');
    } else if (next === 'lobby' || next === 'role_deal') {
      setActiveCutscene(null);
    }
  }, [room.status, is3DEnabled]);

  const sortedByScore = [...players].sort(
    (a, b) => (scoresMap[b.id] || 0) - (scoresMap[a.id] || 0)
  );

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col overflow-hidden overscroll-none bg-[#0b0914] text-white"
    >
      {/* 1. Single-Row Conflict-Free Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 p-2.5">
        <AnimatePresence mode="wait">
          {!effectiveHudCollapsed ? (
            <motion.div
              key="ct_expanded_minimal_hud"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-2 rounded-2xl border border-amber-400/45 px-3.5 py-2 shadow-2xl ${
                is3DEnabled
                  ? 'bg-[#120e1e]/94'
                  : 'bg-[#120e1e]/86 backdrop-blur-md'
              }`}
            >
              {/* Left: Title, Room Code, Round & Night Clock Status */}
              <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
                <span className="shrink-0 text-xs font-black tracking-wider text-amber-400">
                  🧀 ชีสหนูอยู่ไหน
                </span>
                <span className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-black text-amber-300 tabular-nums">
                  #{room.roomCode}
                </span>
                <span className="shrink-0 rounded-lg bg-white/10 px-2 py-0.5 text-xs font-bold text-amber-100 tabular-nums">
                  รอบที่ {roundNumber}
                </span>

                {room.status === 'night_phases' && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-xl bg-amber-400 px-2.5 py-0.5 font-mono text-xs font-black text-amber-950 tabular-nums">
                      🌙 ตี {currentHour}:00 ({hourName}) · ⏱️ {hourSecondsLeft}s
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleNightPause(!isNightPaused)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-bold hover:bg-white/20"
                    >
                      {isNightPaused ? (
                        <>
                          <Play className="h-3 w-3 fill-current" />
                          <span>เดินต่อ</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3 w-3" />
                          <span>หยุด</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdvanceNightHour(currentHour + 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/20 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400/30"
                    >
                      <FastForward className="h-3 w-3" />
                      <span className="hidden md:inline">ข้ามชั่วโมง</span>
                    </button>
                  </div>
                )}

                {/* Default-Collapsed Circular Avatar Strip */}
                <div className="hidden lg:flex items-center gap-1.5 ml-1">
                  <button
                    type="button"
                    onClick={() => setIsRosterExpanded((v) => !v)}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-amber-400/40 bg-white/10 px-2.5 text-[11px] font-black text-amber-200 hover:bg-white/15"
                  >
                    <Users className="h-3 w-3 text-amber-300" />
                    <span>ผู้เล่น ({players.length})</span>
                    {isRosterExpanded ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>

                  {isRosterExpanded &&
                    sortedByScore.map((p, idx) => (
                      <div
                        key={`ct_hud_avatar_${p.id}`}
                        title={`${p.name} (★${scoresMap[p.id] || 0})`}
                        className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-black ${
                          idx === 0 && (scoresMap[p.id] || 0) > 0
                            ? 'border-amber-300 bg-amber-400 text-amber-950'
                            : 'border-white/25 bg-slate-800 text-amber-100'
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
                        {(scoresMap[p.id] || 0) > 0 && (
                          <span className="absolute -top-1 -right-1 rounded-full bg-amber-400 px-1 font-mono text-[8px] font-black text-amber-950 tabular-nums">
                            {scoresMap[p.id]}
                          </span>
                        )}
                      </div>
                    ))}
                </div>
              </div>

              {/* Right: Scoreboard + Unified Settings Popover + Single Unified Fullscreen Button */}
              <div className="flex shrink-0 items-center gap-1.5">
                {is3DEnabled &&
                  (room.status === 'voting' || room.status === 'game_over') && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveCutscene(
                          room.status === 'game_over'
                            ? 'verdict_spotlight'
                            : 'grand_dawn_heist'
                        )
                      }
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/20 px-2.5 text-[11px] font-black text-amber-200 hover:bg-amber-500/30"
                      title="เล่นคัทซีน 3D ซ้ำบนจอ iPad"
                    >
                      <Film className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">คัทซีน 3D</span>
                    </button>
                  )}

                <button
                  type="button"
                  onClick={onOpenScoreModal}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-2.5 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">ตารางคะแนน</span>
                </button>

                {/* Unified Settings Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSettingsMenu((v) => !v)}
                    aria-label="ตั้งค่าโต๊ะและเสียง"
                    className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-bold ${
                      showSettingsMenu
                        ? 'border-amber-300 bg-amber-400 text-amber-950 font-black'
                        : 'border-white/20 bg-white/10 text-slate-200 hover:bg-white/20'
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
                          key="ct-settings-popover"
                          initial={{ opacity: 0, y: -8, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.96 }}
                          transition={{ duration: 0.16 }}
                          className="absolute top-10 right-0 z-40 w-72 space-y-3 rounded-2xl border border-amber-400/45 bg-[#120e1e] p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
                        >
                          <div className="flex items-center justify-between border-b border-white/10 pb-2">
                            <span className="text-xs font-black text-amber-300">
                              ⚙️ ตั้งค่าโต๊ะชีส & เสียงพากย์
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowSettingsMenu(false)}
                              aria-label="ปิดเมนูตั้งค่า"
                              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* 1. 3D vs 2D Switch */}
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={!webglAvailable}
                              onClick={() => setDisplayMode('3d')}
                              className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-black disabled:opacity-40 ${
                                displayMode === '3d' && webglAvailable
                                  ? 'border-amber-200 bg-amber-400 text-amber-950'
                                  : 'border-white/15 bg-white/5 text-amber-100 hover:bg-white/10'
                              }`}
                            >
                              <Box className="h-3.5 w-3.5" />
                              <span>โต๊ะ 3D</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDisplayMode('2d')}
                              className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-black ${
                                displayMode === '2d' || !webglAvailable
                                  ? 'border-amber-200 bg-amber-400 text-amber-950'
                                  : 'border-white/15 bg-white/5 text-amber-100 hover:bg-white/10'
                              }`}
                            >
                              <Layers className="h-3.5 w-3.5" />
                              <span>โต๊ะ 2D</span>
                            </button>
                          </div>

                          {/* 2. Audio Controls */}
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              onClick={onToggleVoice}
                              className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20"
                            >
                              {isHostVoiceEnabled ? (
                                <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                              )}
                              <span>{isHostVoiceEnabled ? 'GM เปิด' : 'GM ปิด'}</span>
                            </button>
                            {onReplayGm && (
                              <button
                                type="button"
                                onClick={onReplayGm}
                                className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/10 text-xs font-bold text-amber-200 hover:bg-white/20"
                              >
                                <span>🔊 ทวนเสียง</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={onTestVoice}
                              className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/10 text-xs font-bold text-amber-200 hover:bg-white/20"
                            >
                              <span>เช็กเสียง</span>
                            </button>
                          </div>

                          {/* 3. Switch to Phone View */}
                          <button
                            type="button"
                            onClick={() => {
                              setShowSettingsMenu(false);
                              onSwitchToPhoneView();
                            }}
                            className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/25 text-xs font-black text-indigo-100 hover:bg-indigo-500/35"
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            <span>สลับไปโหมดจอมือถือ</span>
                          </button>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>

                {/* Single Unified Fullscreen Button at Top-Right */}
                <button
                  type="button"
                  onClick={() => void handleEnterUnifiedFullscreen()}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-2.5 text-xs font-black text-amber-200 hover:bg-amber-500/30"
                  title="ขยายเต็มจอและซ่อนแถบด้านบน"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>เต็มจอ</span>
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="ct_collapsed_zen_hud"
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              className="pointer-events-auto ml-auto flex w-fit items-center gap-2"
            >
              <button
                type="button"
                onClick={() => void handleExitUnifiedFullscreen()}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/60 px-3 text-xs font-black text-amber-200 shadow-2xl tabular-nums ${
                  is3DEnabled
                    ? 'bg-[#120e1e]/94'
                    : 'bg-[#120e1e]/86 backdrop-blur-md'
                }`}
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>
                  ออกจากเต็มจอ · รอบ {roundNumber}
                  {room.status === 'night_phases'
                    ? ` · ตี ${currentHour}:00 (${hourSecondsLeft}s)`
                    : ''}
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2. Fullscreen Widescreen 3D Tabletop Centerpiece OR Classic 2D Circular Arena */}
      {is3DEnabled ? (
        <LazyCheeseThiefIpad3DArena
          room={room}
          players={players}
          hourSecondsLeft={hourSecondsLeft}
          debateSecondsLeft={debateSecondsLeft}
          isLoading={isLoading}
          onStartGame={onStartGame}
          onOpenShareModal={onOpenShareModal}
          onGrabCheese={onGrabCheese}
          onPlayAgain={onPlayAgain}
          onOpenScoreModal={onOpenScoreModal}
          onForceAdvancePhase={onForceAdvancePhase}
          onWebGLError={handleWebGLFallback}
          isPaused={is3DEnabled && Boolean(activeCutscene)}
        />
      ) : (
        <CheeseThiefCircularArena
          room={room}
          players={players}
          hourSecondsLeft={hourSecondsLeft}
          debateSecondsLeft={debateSecondsLeft}
          isLoading={isLoading}
          onStartGame={onStartGame}
          onOpenShareModal={onOpenShareModal}
          onGrabCheese={onGrabCheese}
          onPlayAgain={onPlayAgain}
          onOpenScoreModal={onOpenScoreModal}
          onForceAdvancePhase={onForceAdvancePhase}
        />
      )}

      {/* 3. Theatrical Fullscreen 3D Cinema Cutscenes for iPad (Nightfall, Grand Dawn Heist, Verdict Spotlight) */}
      <LazyIpadGrand3DCutscenes
        mode={is3DEnabled ? activeCutscene : null}
        room={room}
        players={players}
        onComplete={() => setActiveCutscene(null)}
        onSkip={() => setActiveCutscene(null)}
      />

      {/* 4. Classic 2D Cutscenes (Night Hour Chime kept active; Dawn & Verdict handled by 3D Cinema when 3D is ON) */}
      <CheeseThiefCinematicCutscenes
        room={room}
        players={players}
        suppressDawnCutscene={is3DEnabled}
        suppressVerdictCutscene={is3DEnabled}
      />
    </div>
  );
};
