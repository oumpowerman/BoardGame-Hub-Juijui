import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Box,
  Clock,
  FolderOpen,
  Gavel,
  Maximize2,
  Minimize2,
  QrCode,
  RotateCcw,
  Settings,
  Smartphone,
  Tablet,
  Volume2,
  X,
} from 'lucide-react';
import { FirestoreRoom } from '../../../firebase/tableService';
import { TabletopAudioControlBar } from '../../common/TabletopAudioControlBar';

export interface DyingMessageCentralHeaderProps {
  room: FirestoreRoom;
  playersCount: number;
  roundNumber: number;
  formattedDebateTime: string;
  currentGmScript: string;
  isHudCollapsed: boolean;
  is3DTableMode: boolean;
  isDayDiscussion: boolean;
  isVoting: boolean;
  isRoundVerdict: boolean;
  isGameOver: boolean;
  isLoading: boolean;
  hasUnacknowledgedPlayers: boolean;
  has2DDossierAvailable: boolean;
  showSirenBar: boolean;
  show2DDossierOverlay: boolean;
  showSettingsMenu: boolean;
  needsAudioUnlock: boolean;
  isVoiceEnabled: boolean;
  isSfxEnabled: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  onSetIs3DTableMode: (v: boolean) => void;
  onToggleSirenBar: () => void;
  onToggle2DDossier: () => void;
  onSetShowSettingsMenu: React.Dispatch<React.SetStateAction<boolean>>;
  onEnterUnifiedFullscreen: () => void;
  onExitUnifiedFullscreen: () => void;
  onToggleVoice: () => void;
  onToggleSfx: () => void;
  onReplayScript: () => void;
  onUnlockAndReplay: () => void;
  onToggleSpeakerMode: () => void;
  onOpenShareModal: () => void;
  onSwitchToPhoneView: () => void;
  onStartGameFromBoard?: () => void;
  onForceAcknowledgeRoles?: () => void;
  onStartVoting: () => void;
  onContinueNextNight: () => void;
  onPlayAgain: () => void;
}

export const DyingMessageCentralHeader: React.FC<
  DyingMessageCentralHeaderProps
> = ({
  room,
  playersCount,
  roundNumber,
  formattedDebateTime,
  currentGmScript,
  isHudCollapsed,
  is3DTableMode,
  isDayDiscussion,
  isVoting,
  isRoundVerdict,
  isGameOver,
  isLoading,
  hasUnacknowledgedPlayers,
  has2DDossierAvailable,
  showSirenBar,
  show2DDossierOverlay,
  showSettingsMenu,
  needsAudioUnlock,
  isVoiceEnabled,
  isSfxEnabled,
  activeSpeakerMode,
  onSetIs3DTableMode,
  onToggleSirenBar,
  onToggle2DDossier,
  onSetShowSettingsMenu,
  onEnterUnifiedFullscreen,
  onExitUnifiedFullscreen,
  onToggleVoice,
  onToggleSfx,
  onReplayScript,
  onUnlockAndReplay,
  onToggleSpeakerMode,
  onOpenShareModal,
  onSwitchToPhoneView,
  onStartGameFromBoard,
  onForceAcknowledgeRoles,
  onStartVoting,
  onContinueNextNight,
  onPlayAgain,
}) => {
  return (
    <>
      {/* 1. Single-Row Conflict-Free Top HUD */}
      <AnimatePresence initial={false}>
        {!isHudCollapsed ? (
          <motion.header
            key="dm-hud-expanded"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="relative z-30 flex h-12 w-full shrink-0 items-center justify-between gap-2 border-b border-sky-500/30 bg-[#111726]/95 px-3 sm:px-4"
          >
            {/* Left Zone: Brand, Room Code, Night Number & Countdown (Protected with min-w-0 overflow-hidden) */}
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2 overflow-hidden">
              <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-2 sm:px-2.5 py-1">
                <Tablet className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                <span className="text-xs font-black tracking-wide text-sky-200 whitespace-nowrap">
                  <span className="hidden sm:inline">DYING MESSAGE · </span>#
                  {room.roomCode}
                </span>
              </div>

              <span className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-400/20 px-2 sm:px-2.5 py-0.5 font-mono text-xs font-black text-amber-300 tabular-nums whitespace-nowrap">
                คืนที่ {roundNumber}
              </span>

              {(isDayDiscussion || isVoting) && (
                <span className="flex shrink-0 items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-500/25 px-2 sm:px-2.5 py-0.5 font-mono text-xs font-black text-rose-200 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-rose-400" />
                  {formattedDebateTime}
                </span>
              )}

              <p className="hidden truncate text-xs font-semibold text-slate-300 xl:block">
                {currentGmScript}
              </p>
            </div>

            {/* Right Zone: Essential Primary Controls + Settings Popover + Single Unified Fullscreen Button */}
            <div className="flex shrink-0 items-center gap-1.5">
              {/* Primary Phase Action CTA */}
              {room.status === 'lobby' && onStartGameFromBoard && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onStartGameFromBoard}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-3 text-xs font-black whitespace-nowrap text-white shadow hover:bg-rose-400 disabled:opacity-50"
                >
                  <span>▶ เริ่มเกม ({playersCount} คน)</span>
                </button>
              )}

              {room.status === 'dm_role_deal' &&
                onForceAcknowledgeRoles &&
                hasUnacknowledgedPlayers && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onForceAcknowledgeRoles}
                    className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black whitespace-nowrap text-slate-950 shadow hover:bg-amber-300 disabled:opacity-50"
                  >
                    <span>⚡ ข้ามคนที่ค้าง</span>
                  </button>
                )}

              {isDayDiscussion && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onStartVoting}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-3 text-xs font-black whitespace-nowrap text-white shadow hover:bg-rose-400 disabled:opacity-50"
                >
                  <Gavel className="h-3.5 w-3.5" />
                  <span>เริ่มโหวตชี้ตัว</span>
                </button>
              )}

              {isRoundVerdict && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onContinueNextNight}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-indigo-500 px-3 text-xs font-black whitespace-nowrap text-white shadow hover:bg-indigo-400 disabled:opacity-50"
                >
                  <span>คืนถัดไป</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}

              {isGameOver && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onPlayAgain}
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-3 text-xs font-black whitespace-nowrap text-slate-950 shadow hover:bg-emerald-400 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>เปิดคดีใหม่</span>
                </button>
              )}

              {/* Arrest Soundcheck Button — Shown ONLY during Voting Phase (dm_voting) */}
              {isVoting && (
                <button
                  type="button"
                  onClick={onToggleSirenBar}
                  aria-label="ซาวด์เช็กจับกุม"
                  title="ซาวด์เช็กจับกุม"
                  className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 sm:px-2.5 text-[11px] font-black whitespace-nowrap ${
                    showSirenBar
                      ? 'border-rose-300 bg-rose-500 text-white'
                      : 'border-rose-400/50 bg-rose-950/80 text-rose-200 hover:bg-rose-900'
                  }`}
                >
                  <span>🚨</span>
                  <span className="hidden md:inline">ซาวด์เช็กจับกุม</span>
                </button>
              )}

              {/* 2D Case File Dossier Drawer Button (when evidence exists in 3D mode) */}
              {is3DTableMode && has2DDossierAvailable && (
                <button
                  type="button"
                  onClick={onToggle2DDossier}
                  aria-label={
                    show2DDossierOverlay
                      ? 'ซ่อนแฟ้มหลักฐาน 2D'
                      : 'เปิดแฟ้มหลักฐาน 2D'
                  }
                  title={
                    show2DDossierOverlay
                      ? 'ซ่อนแฟ้มหลักฐาน 2D'
                      : 'เปิดแฟ้มหลักฐาน 2D'
                  }
                  className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 sm:px-2.5 text-xs font-black whitespace-nowrap ${
                    show2DDossierOverlay
                      ? 'border-amber-300 bg-amber-400 text-slate-950'
                      : 'border-sky-400/50 bg-slate-800 text-sky-200 hover:bg-slate-700'
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {show2DDossierOverlay ? 'ซ่อนแฟ้ม 2D' : 'แฟ้มหลักฐาน 2D'}
                  </span>
                </button>
              )}

              {/* Unified Settings & Audio Popover Trigger */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => onSetShowSettingsMenu((v) => !v)}
                  aria-label="ตั้งค่าโต๊ะและเสียง"
                  title="ตั้งค่าโต๊ะและเสียง"
                  className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 sm:px-2.5 text-xs font-bold whitespace-nowrap ${
                    showSettingsMenu
                      ? 'border-sky-300 bg-sky-500 text-slate-950 font-black'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">ตั้งค่า</span>
                </button>

                <AnimatePresence>
                  {showSettingsMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => onSetShowSettingsMenu(false)}
                      />
                      <motion.div
                        key="dm-settings-popover"
                        initial={{ opacity: 0, y: -8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={{ duration: 0.16 }}
                        className="absolute top-10 right-0 z-40 w-[min(20rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-4.5rem)] overflow-y-auto space-y-3 rounded-2xl border border-sky-500/40 bg-[#111726] p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
                      >
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                          <span className="text-xs font-black text-sky-200">
                            ⚙️ ตั้งค่าโต๊ะสืบสวน & เสียงพากย์
                          </span>
                          <button
                            type="button"
                            onClick={() => onSetShowSettingsMenu(false)}
                            aria-label="ปิดเมนูตั้งค่า"
                            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* 1. 3D vs 2D Table Mode Switch */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold text-slate-400">
                            โหมดการแสดงผลกระดาน
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSetIs3DTableMode(true)}
                              className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-black ${
                                is3DTableMode
                                  ? 'border-sky-300 bg-sky-500 text-slate-950'
                                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <Box className="h-3.5 w-3.5" />
                              <span>โต๊ะ 3D เต็มจอ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSetIs3DTableMode(false)}
                              className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-black ${
                                !is3DTableMode
                                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              <span>แฟ้มการ์ด 2D</span>
                            </button>
                          </div>
                        </div>

                        {/* 2. Audio & Speaker Controls */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold text-slate-400">
                            เสียงพากย์ GM ภาษาไทย & เอฟเฟกต์
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 p-2">
                            <TabletopAudioControlBar
                              tone="dark"
                              isVoiceEnabled={isVoiceEnabled}
                              onToggleVoice={onToggleVoice}
                              isSfxEnabled={isSfxEnabled}
                              onToggleSfx={onToggleSfx}
                              onReplayGm={onReplayScript}
                              showSpeakerToggle
                              activeSpeakerMode={activeSpeakerMode}
                              onToggleSpeakerMode={onToggleSpeakerMode}
                            />
                          </div>
                        </div>

                        {/* 3. QR Share & Switch to Phone View (No duplicate fullscreen button) */}
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              onSetShowSettingsMenu(false);
                              onOpenShareModal();
                            }}
                            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-sky-200 hover:bg-slate-700"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>QR ห้อง</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onSetShowSettingsMenu(false);
                              onSwitchToPhoneView();
                            }}
                            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-xs font-black text-slate-950 hover:bg-amber-300"
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            <span>จอมือถือ</span>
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
                onClick={onEnterUnifiedFullscreen}
                title="ขยายเต็มจอและซ่อนแถบด้านบน"
                aria-label="ขยายเต็มจอ"
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-slate-800 px-2 sm:px-2.5 text-xs font-black whitespace-nowrap text-amber-300 hover:bg-slate-700"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">เต็มจอ</span>
              </button>
            </div>
          </motion.header>
        ) : (
          <motion.div
            key="dm-hud-collapsed"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-2.5 right-2.5 z-30 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={onExitUnifiedFullscreen}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/60 bg-slate-950/92 px-3 text-xs font-black text-amber-300 shadow-lg hover:bg-slate-900 tabular-nums"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>
                ออกจากเต็มจอ · คืนที่ {roundNumber}
                {isDayDiscussion || isVoting ? ` · ${formattedDebateTime}` : ''}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {needsAudioUnlock && (
        <button
          type="button"
          onClick={onUnlockAndReplay}
          className="z-20 flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300"
        >
          <Volume2 className="h-4 w-4" />
          <span>
            แตะแถบนี้ 1 ครั้งเพื่อเปิดเสียงพากย์ GM ประจำโต๊ะเบาะแสมรณะบน iPad
          </span>
        </button>
      )}
    </>
  );
};
