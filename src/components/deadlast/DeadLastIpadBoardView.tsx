import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import { getDeadLastColorMeta } from '../../data/deadLastData';
import { useBrowserFullscreen } from '../common/IpadFullscreenViewport';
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
  ttsSnapshot,
  isDesignatedSpeaker,
  onReplayGm,
  onOpenRuleGuide,
  onExitIpadMode,
  onForceRevealVotes,
  onProceedAfterReveal,
  onAdvanceNextRound,
  onResetToLobby,
}) => {
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const { isBrowserFullscreen, toggleBrowserFullscreen } =
    useBrowserFullscreen();

  const aliveSet = new Set(room.dlAliveIds || []);
  const scores = room.dlScores || {};
  const targetScore = room.dlTargetScore || 25;
  const livingPlayers = players.filter((p) => aliveSet.has(p.id));

  const sortedStandings = [...players].sort(
    (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
  );

  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#07060a] text-zinc-100">
      {/* 1. Translucent Minimal Floating Top HUD (Collapsible for 100% Zero-Clutter Heist Table) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2.5">
        <AnimatePresence mode="wait">
          {!isHudCollapsed ? (
            <motion.div
              key="dl_expanded_minimal_hud"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-auto mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-[#0d0a14]/82 px-3.5 py-2 shadow-2xl backdrop-blur-md"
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

              {/* Center: Compact Gold Standings Pills (Top 6 visible at a glance, zero sidebar clutter) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {sortedStandings.slice(0, 6).map((p, idx) => {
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
              </div>

              {/* Right: Quick Phase Action CTA + Minimal Audio/Fullscreen/Hide HUD Controls */}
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

                <button
                  type="button"
                  onClick={onReplayGm}
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900/90 p-1.5 text-amber-300 hover:bg-zinc-800"
                  title="ทวนเสียงพากย์ GM"
                >
                  🔊
                </button>
                <button
                  type="button"
                  onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900/90 p-1.5 text-zinc-200 hover:bg-zinc-800"
                  title="เปิด/ปิดเสียงพากย์"
                >
                  {isVoiceEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onOpenRuleGuide}
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900/90 p-1.5 text-zinc-200 hover:bg-zinc-800"
                  title="กติกา Dead Last"
                >
                  <BookOpen className="h-3.5 w-3.5" />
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
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900/90 px-2 py-1 text-[11px] font-bold text-zinc-200 hover:bg-zinc-800"
                  title="ซ่อนแถบด้านบนเพื่อชมโต๊ะกลม 100%"
                >
                  <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                  <span className="hidden sm:inline">ซ่อน HUD</span>
                </button>
                <button
                  type="button"
                  onClick={onExitIpadMode}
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
              className="pointer-events-auto ml-auto flex w-fit items-center gap-2 rounded-2xl border border-amber-500/45 bg-[#0d0a14]/85 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-2xl backdrop-blur-md"
            >
              <span>
                รอบ {room.dlRoundNumber || 1} · รอด {livingPlayers.length}/
                {players.length}
              </span>
              <button
                type="button"
                onClick={() => setIsHudCollapsed(false)}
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

      {/* 2. 100% Fullscreen Circular Heist Arena with SVG Laser Beams & 3D Flips */}
      <DeadLastCircularHeistArena
        room={room}
        players={players}
        remainingSeconds={remainingSeconds}
      />

      {/* 3. Subtle Bottom-Left Event Ticker Pill */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-xl">
        <div className="truncate rounded-xl border border-amber-500/30 bg-[#0d0a14]/82 px-3 py-1.5 text-[11px] font-semibold text-amber-100/90 shadow-lg backdrop-blur-md">
          📢 {room.dlLastEvent?.summaryTh || 'ส่งสายตาสมคบคิดและล็อกไพ่บนมือถือ!'}
        </div>
      </div>

      {/* 4. Cinematic AMBUSH Flash, Showdown 3D Clash & Gold Bar Flip Overlays */}
      <DeadLastCinematicOverlays room={room} players={players} />
    </div>
  );
};
