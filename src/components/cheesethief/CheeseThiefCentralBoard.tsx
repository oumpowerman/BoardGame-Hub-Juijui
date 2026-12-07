import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Eye,
  EyeOff,
  FastForward,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Smartphone,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { HOUR_THAI_NAMES } from '../inperson/phases/phaseUtils';
import { useBrowserFullscreen } from '../common/IpadFullscreenViewport';
import { CheeseThiefCircularArena } from './CheeseThiefCircularArena';
import { CheeseThiefCinematicCutscenes } from './CheeseThiefFamilyAndCutscenes';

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
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const { isBrowserFullscreen, toggleBrowserFullscreen } =
    useBrowserFullscreen();

  const currentHour = room.nightHour || 1;
  const hourName = HOUR_THAI_NAMES[currentHour] || `ตี ${currentHour}`;
  const isNightPaused = Boolean(room.cheeseNightPaused);
  const roundNumber = room.ctRoundNumber || 1;
  const scoresMap = room.ctScores || {};

  const sortedByScore = [...players].sort(
    (a, b) => (scoresMap[b.id] || 0) - (scoresMap[a.id] || 0)
  );

  return (
    <div className="fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[#0b0914] text-white">
      {/* 1. Translucent Minimal Floating Top HUD (Collapsible for 100% Zero-Clutter Cheese Table) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 p-2.5">
        <AnimatePresence mode="wait">
          {!isHudCollapsed ? (
            <motion.div
              key="ct_expanded_minimal_hud"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-auto mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/45 bg-[#120e1e]/84 px-3.5 py-2 shadow-2xl backdrop-blur-md"
            >
              {/* Left: Title, Room Code, Round & Night Clock Status */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black tracking-wider text-amber-400">
                  🧀 ชีสหนูอยู่ไหน
                </span>
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                  #{room.roomCode}
                </span>
                <span className="rounded-lg bg-white/10 px-2 py-0.5 text-xs font-bold text-amber-100">
                  รอบที่ {roundNumber}
                </span>

                {room.status === 'night_phases' && (
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-xl bg-amber-400 px-2.5 py-0.5 font-mono text-xs font-black text-amber-950">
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
                      <span>ข้ามชั่วโมง</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Center: Compact Player Score Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {sortedByScore.slice(0, 6).map((p, idx) => (
                  <div
                    key={`ct_hud_pill_${p.id}`}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-0.5 text-xs ${
                      idx === 0 && (scoresMap[p.id] || 0) > 0
                        ? 'border-amber-400 bg-amber-500/20 font-black text-white'
                        : 'border-white/15 bg-white/5 font-semibold text-slate-200'
                    }`}
                  >
                    <span className="max-w-[72px] truncate">{p.name}</span>
                    <span className="font-mono font-black text-amber-300">
                      ★{scoresMap[p.id] || 0}
                    </span>
                  </div>
                ))}
              </div>

              {/* Right: Audio, Score Summary, Fullscreen 100%, Hide HUD, Switch to Phone */}
              <div className="flex flex-wrap items-center gap-1.5">
                {onReplayGm && (
                  <button
                    type="button"
                    onClick={onReplayGm}
                    className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-2 py-1 text-xs font-bold text-amber-200 hover:bg-white/20"
                    title="ทวนเสียงพากย์ GM"
                  >
                    🔊
                  </button>
                )}
                <button
                  type="button"
                  onClick={onTestVoice}
                  className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-white/20"
                >
                  ทดสอบเสียง
                </button>
                <button
                  type="button"
                  onClick={onToggleVoice}
                  className="cursor-pointer rounded-xl border border-white/15 bg-white/10 p-1.5 text-slate-200 hover:bg-white/20"
                  title="เปิด/ปิดเสียงพากย์ GM"
                >
                  {isHostVoiceEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenScoreModal}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">ตารางคะแนน</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleBrowserFullscreen()}
                  className="cursor-pointer rounded-xl border border-amber-400/50 bg-amber-500/20 p-1.5 text-amber-200 hover:bg-amber-500/30"
                  title="ขยายเต็มจอ 100%"
                >
                  {isBrowserFullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsHudCollapsed(true)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/20"
                  title="ซ่อนแถบด้านบนเพื่อชมโต๊ะกลม 100%"
                >
                  <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                  <span className="hidden sm:inline">ซ่อน HUD</span>
                </button>

                <button
                  type="button"
                  onClick={onSwitchToPhoneView}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-indigo-400/40 bg-indigo-500/25 px-2.5 py-1 text-[11px] font-bold text-indigo-100 hover:bg-indigo-500/35"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">โหมดมือถือ</span>
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="ct_collapsed_zen_hud"
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              className="pointer-events-auto ml-auto flex w-fit items-center gap-2 rounded-2xl border border-amber-400/50 bg-[#120e1e]/85 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-2xl backdrop-blur-md"
            >
              <span>
                🧀 รอบ {roundNumber}
                {room.status === 'night_phases'
                  ? ` · ตี ${currentHour}:00 (${hourSecondsLeft}s)`
                  : ''}
              </span>
              <button
                type="button"
                onClick={() => setIsHudCollapsed(false)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-2 py-0.5 text-[11px] font-black text-amber-950"
              >
                <Eye className="h-3 w-3" />
                <span>แสดง HUD</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2. 100% Fullscreen Circular Midnight Cheese Table & 1-6 AM Clock Dial */}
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

      {/* 3. Cinematic Suspense Cutscenes (Midnight Chime, Dawn Rooster Alarm, 3-2-1 Suspect Flip) */}
      <CheeseThiefCinematicCutscenes room={room} players={players} />
    </div>
  );
};
