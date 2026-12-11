import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Box,
  Gem,
  Layers,
  LogOut,
  Maximize2,
  Minimize2,
  Settings,
  Tablet,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  FirestorePlayer,
  FirestoreRoom,
  confirmSaboteurDraftFromIpad,
  rotateSaboteurDraftSelection,
  setSaboteurDraftPreviewCoord,
} from '../../firebase/tableService';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import { SABOTEUR_ROLES, getSabCardDef } from '../../data/saboteurCards';
import {
  SabPlacedTile,
  coordKey,
  countVisibleCrystals,
  getValidPlacementsForCard,
} from '../../utils/saboteurEngine';
import {
  computeSaboteurRolePoolBreakdown,
  resolveSabRoleConfig,
} from '../../utils/saboteurRoleConfig';
import { SaboteurMineBoard } from './SaboteurMineBoard';
import { TabletopAudioControlBar } from '../common/TabletopAudioControlBar';
import { SaboteurCinematicCutscenes } from './SaboteurFamilyAndCutscenes';
import { SaboteurIpad3DMineArena } from './three3d/SaboteurIpad3DMineArena';
import { Saboteur3DInspectModal } from './three3d/Saboteur3DInspectModal';
import { Saboteur3DShowcaseItem } from './three3d/saboteur3DModels';
import { useIpadViewportContext } from '../common/IpadFullscreenViewport';
import { SaboteurIpadDraftDock } from './SaboteurIpadDraftDock';
import {
  SaboteurIpadBottomStatusBar,
  SaboteurIpadTopLeftRoster,
} from './SaboteurIpadStatusOverlays';

interface SaboteurIpadBoardViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (v: boolean) => void;
  isSfxEnabled: boolean;
  setIsSfxEnabled: (v: boolean) => void;
  ttsSnapshot: TtsStatusSnapshot;
  activeSpeakerMode: 'ipad' | 'host';
  isDesignatedSpeaker: boolean;
  onReplayGm: () => void;
  onToggleSpeakerMode: () => void;
  onOpenRoleGuide: () => void;
  onExitIpadMode: () => void;
  onForceStartPlaying?: () => void;
  onAdvanceNextRound?: () => void;
  onResetToLobby?: () => void;
}

export const SaboteurIpadBoardView: React.FC<SaboteurIpadBoardViewProps> = ({
  room,
  players,
  isVoiceEnabled,
  setIsVoiceEnabled,
  isSfxEnabled,
  setIsSfxEnabled,
  ttsSnapshot,
  activeSpeakerMode,
  isDesignatedSpeaker,
  onReplayGm,
  onToggleSpeakerMode,
  onOpenRoleGuide,
  onExitIpadMode,
  onForceStartPlaying,
  onAdvanceNextRound,
  onResetToLobby,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isImmersiveMode, setImmersiveMode } = useIpadViewportContext();
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const effectiveHudCollapsed = isHudCollapsed || isImmersiveMode;
  const [showRhythmBar, setShowRhythmBar] = useState<boolean>(false);
  const [is3DMineMode, setIs3DMineMode] = useState<boolean>(true);
  const [showSettingsMenu, setShowSettingsMenu] = useState<boolean>(false);
  const [isRosterExpanded, setIsRosterExpanded] = useState<boolean>(false);
  const [selectedMinerId, setSelectedMinerId] = useState<string | null>(null);
  const [focusRequestNonce, setFocusRequestNonce] = useState<number>(0);
  const [inspectModalState, setInspectModalState] = useState<{
    isOpen: boolean;
    tile?: SabPlacedTile | null;
    coordKey?: string;
    showcaseItem?: Saboteur3DShowcaseItem;
  }>({ isOpen: false });
  const [isDraftBusy, setIsDraftBusy] = useState<boolean>(false);
  const [draftError, setDraftError] = useState<string | null>(null);

  const board = room.sabBoard || {};
  const roleConfig = resolveSabRoleConfig(room);
  const poolBreakdown = computeSaboteurRolePoolBreakdown(
    Math.max(3, players.length),
    roleConfig
  );
  const crystalsCount = countVisibleCrystals(board);
  const deckCount = room.sabDeck?.length ?? 0;
  const currentRound = room.sabRoundNumber || 1;
  const totalRounds = room.sabTotalRounds || 3;
  const activePlayer = players.find((p) => p.id === room.sabCurrentPlayerId);
  const goldScores = room.sabGoldScores || {};
  const showRoleReveal =
    room.status === 'saboteur_round_end' ||
    room.status === 'saboteur_game_over';

  const activeDraft = useMemo(() => {
    const raw = room.sabDraftSelection;
    if (!raw || room.status !== 'saboteur_playing') return null;
    if (raw.playerId !== room.sabCurrentPlayerId) return null;
    if (raw.roundNumber !== currentRound) return null;
    if (raw.turnIndex !== (room.sabTurnIndex ?? 0)) return null;
    const actor = players.find((p) => p.id === raw.playerId);
    if (!actor || !(actor.sabHand || []).includes(raw.cardId)) return null;
    const def = getSabCardDef(raw.cardId);
    if (!def) return null;
    if (
      def.kind !== 'path' &&
      !(def.kind === 'action' && def.actionType === 'rockfall')
    ) {
      return null;
    }
    return { raw, def, actor };
  }, [
    room.sabDraftSelection,
    room.status,
    room.sabCurrentPlayerId,
    room.sabTurnIndex,
    currentRound,
    players,
  ]);

  const isDraftActorBlocked = Boolean(
    activeDraft?.actor.sabJailed ||
      (activeDraft?.actor.sabBrokenTools?.length || 0) > 0
  );

  const draftValidPlacementCoords = useMemo(() => {
    if (!activeDraft || activeDraft.def.kind !== 'path' || isDraftActorBlocked) {
      return [];
    }
    return getValidPlacementsForCard(
      board,
      activeDraft.raw.cardId,
      activeDraft.raw.rotated
    );
  }, [activeDraft, isDraftActorBlocked, board]);

  const isDraftRockfallMode = Boolean(
    activeDraft &&
      activeDraft.def.kind === 'action' &&
      activeDraft.def.actionType === 'rockfall'
  );

  const activePreviewCoord = useMemo(() => {
    const p = activeDraft?.raw.previewCoord;
    if (!activeDraft || !p) return null;
    if (activeDraft.def.kind === 'path') {
      const ok = draftValidPlacementCoords.some(
        (c) => c.x === p.x && c.y === p.y
      );
      return ok ? p : null;
    }
    if (isDraftRockfallMode) {
      const tile = board[coordKey(p.x, p.y)];
      return tile && !tile.isStart && !tile.isGoal ? p : null;
    }
    return null;
  }, [activeDraft, draftValidPlacementCoords, isDraftRockfallMode, board]);

  const handleIpadSelectEmptyCoord = async (x: number, y: number) => {
    if (!activeDraft || activeDraft.def.kind !== 'path' || isDraftBusy) return;
    setDraftError(null);
    setIsDraftBusy(true);
    try {
      await setSaboteurDraftPreviewCoord(room.id, activeDraft.raw.playerId, {
        x,
        y,
      });
    } catch (err) {
      setDraftError(
        err instanceof Error ? err.message : 'ไม่สามารถพรีวิวตำแหน่งนี้ได้'
      );
    } finally {
      setIsDraftBusy(false);
    }
  };

  const handleIpadSelectRockfallCoord = async (x: number, y: number) => {
    if (!activeDraft || !isDraftRockfallMode || isDraftBusy) return;
    setDraftError(null);
    setIsDraftBusy(true);
    try {
      await setSaboteurDraftPreviewCoord(room.id, activeDraft.raw.playerId, {
        x,
        y,
      });
    } catch (err) {
      setDraftError(
        err instanceof Error ? err.message : 'ไม่สามารถเลือกช่องถล่มนี้ได้'
      );
    } finally {
      setIsDraftBusy(false);
    }
  };

  const handleIpadToggleRotate = async () => {
    if (!activeDraft || activeDraft.def.kind !== 'path' || isDraftBusy) return;
    setDraftError(null);
    setIsDraftBusy(true);
    try {
      await rotateSaboteurDraftSelection(room.id, activeDraft.raw.playerId);
    } catch (err) {
      setDraftError(
        err instanceof Error ? err.message : 'ไม่สามารถหมุนการ์ดได้'
      );
    } finally {
      setIsDraftBusy(false);
    }
  };

  const handleIpadClearPreview = async () => {
    if (!activeDraft || isDraftBusy) return;
    setDraftError(null);
    setIsDraftBusy(true);
    try {
      await setSaboteurDraftPreviewCoord(
        room.id,
        activeDraft.raw.playerId,
        null
      );
    } catch (err) {
      setDraftError(
        err instanceof Error ? err.message : 'ไม่สามารถยกเลิกพรีวิวได้'
      );
    } finally {
      setIsDraftBusy(false);
    }
  };

  const handleIpadConfirmPlacement = async () => {
    if (!activeDraft || !activePreviewCoord || isDraftBusy) return;
    setDraftError(null);
    setIsDraftBusy(true);
    try {
      await confirmSaboteurDraftFromIpad(room.id, activeDraft.raw.playerId, {
        cardId: activeDraft.raw.cardId,
        rotated: activeDraft.raw.rotated,
        previewCoord: activePreviewCoord,
        roundNumber: activeDraft.raw.roundNumber,
        turnIndex: activeDraft.raw.turnIndex,
      });
    } catch (err) {
      setDraftError(
        err instanceof Error ? err.message : 'ไม่สามารถยืนยันวางการ์ดได้'
      );
    } finally {
      setIsDraftBusy(false);
    }
  };

  // Detect if tunnels have dug close to the 3 goal cards (column x >= 6)
  const isNearGoalCards = useMemo(() => {
    return Object.values(board).some(
      (t) => !t.isGoal && !t.isStart && t.x >= 6
    );
  }, [board]);

  const topGoldScore = useMemo(() => {
    let max = 0;
    for (const p of players) {
      const g = goldScores[p.id] ?? p.sabGold ?? 0;
      if (g > max) max = g;
    }
    return max;
  }, [players, goldScores]);

  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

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

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden overscroll-none flex flex-col bg-[#0e0b09] text-stone-100 select-none touch-none"
    >
      {/* 1. Single-Row Conflict-Free Top HUD */}
      <AnimatePresence initial={false}>
        {!effectiveHudCollapsed ? (
          <motion.header
            key="expanded-hud"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="relative z-30 h-12 shrink-0 px-3 sm:px-4 border-b border-amber-900/40 bg-[#17120f]/95 flex items-center justify-between gap-2"
          >
            {/* Left Zone: Brand, Round, Deck Count & Role Pool */}
            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/40 shrink-0">
                <Tablet className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-xs font-black text-amber-300 tracking-wide">
                  SABOTEUR 2 · #{room.roomCode}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-200 font-mono tabular-nums shrink-0">
                <span className="px-2 py-0.5 rounded-lg bg-stone-900 border border-stone-700">
                  รอบ {currentRound}/{totalRounds}
                </span>
                <span className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-lg bg-stone-900 border border-stone-700">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  กองจั่ว {deckCount}
                </span>
                {roleConfig.enableGeologist && (
                  <span className="hidden md:flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-950/80 border border-cyan-700/50 text-cyan-300">
                    <Gem className="w-3.5 h-3.5" />
                    คริสตัล {crystalsCount}
                  </span>
                )}
              </div>

              <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-semibold text-stone-400 truncate">
                {poolBreakdown.activeRoles.map((roleId, idx) => {
                  const meta = SABOTEUR_ROLES[roleId];
                  return (
                    <span key={roleId} className="whitespace-nowrap">
                      {idx > 0 ? '· ' : ''}
                      {meta.emoji}×{poolBreakdown.counts[roleId]}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Right Zone: Primary Controls + Settings Popover + Single Unified Fullscreen Button */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Show Gold Rhythm Soundcheck directly on top bar ONLY when tunnels are near the goal cards (x >= 6) */}
              {isNearGoalCards && room.status === 'saboteur_playing' && (
                <button
                  type="button"
                  onClick={() => setShowRhythmBar((v) => !v)}
                  className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    showRhythmBar
                      ? 'bg-amber-500 text-stone-950 border-amber-300'
                      : 'bg-amber-950/90 hover:bg-amber-900 text-amber-200 border-amber-500/50'
                  }`}
                >
                  <span>🥁 ซาวด์เช็กขุดทอง</span>
                </button>
              )}

              {/* Unified Settings & Audio Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowSettingsMenu((v) => !v)}
                  aria-label="ตั้งค่าเหมืองและเสียง"
                  className={`h-8 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    showSettingsMenu
                      ? 'bg-amber-400 text-stone-950 border-amber-200 font-black'
                      : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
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
                        key="sab-settings-popover"
                        initial={{ opacity: 0, y: -8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={{ duration: 0.16 }}
                        className="absolute top-10 right-0 z-40 w-80 space-y-3 rounded-2xl border border-amber-500/40 bg-[#17120f] p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
                      >
                        <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                          <span className="text-xs font-black text-amber-300">
                            ⚙️ ตั้งค่าเหมืองทอง & เสียงพากย์
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowSettingsMenu(false)}
                            aria-label="ปิดเมนูตั้งค่า"
                            className="cursor-pointer rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* 1. 3D Mine vs 2D Grid Switch */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold text-stone-400">
                            โหมดการแสดงผลเหมือง
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => setIs3DMineMode(true)}
                              className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-black ${
                                is3DMineMode
                                  ? 'border-amber-200 bg-amber-400 text-stone-950'
                                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
                              }`}
                            >
                              <Box className="h-3.5 w-3.5" />
                              <span>เหมือง 3D เต็มจอ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIs3DMineMode(false)}
                              className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-black ${
                                !is3DMineMode
                                  ? 'border-amber-200 bg-amber-400 text-stone-950'
                                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
                              }`}
                            >
                              <Layers className="h-3.5 w-3.5" />
                              <span>กระดาน 2D</span>
                            </button>
                          </div>
                        </div>

                        {/* 2. 3D Equipment Inspector & Rhythm Bar */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setShowSettingsMenu(false);
                              setInspectModalState({
                                isOpen: true,
                                tile: null,
                                showcaseItem: 'pickaxe',
                              });
                            }}
                            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-stone-900 text-xs font-bold text-amber-200 hover:bg-stone-800"
                          >
                            <ZoomIn className="h-3.5 w-3.5 text-amber-400" />
                            <span>ส่องอุปกรณ์ 3D</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowRhythmBar((v) => !v);
                              setShowSettingsMenu(false);
                            }}
                            className={`flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border text-xs font-bold ${
                              showRhythmBar
                                ? 'border-amber-300 bg-amber-500 text-stone-950 font-black'
                                : 'border-stone-700 bg-stone-900 text-amber-200 hover:bg-stone-800'
                            }`}
                          >
                            <span>🥁 ซาวด์เช็กขุดทอง</span>
                          </button>
                        </div>

                        {/* 3. Audio & Speaker Bar */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold text-stone-400">
                            เสียงพากย์ GM ภาษาไทย & เอฟเฟกต์
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-stone-800 bg-stone-900/90 p-2">
                            <TabletopAudioControlBar
                              tone="dark"
                              isVoiceEnabled={isVoiceEnabled}
                              onToggleVoice={() =>
                                setIsVoiceEnabled(!isVoiceEnabled)
                              }
                              isSfxEnabled={isSfxEnabled}
                              onToggleSfx={() => setIsSfxEnabled(!isSfxEnabled)}
                              onReplayGm={onReplayGm}
                              showSpeakerToggle
                              activeSpeakerMode={activeSpeakerMode}
                              onToggleSpeakerMode={onToggleSpeakerMode}
                            />
                          </div>
                        </div>

                        {/* 4. Role Guide & Exit iPad Mode */}
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setShowSettingsMenu(false);
                              onOpenRoleGuide();
                            }}
                            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 text-xs font-bold text-stone-200 hover:bg-stone-700"
                          >
                            <BookOpen className="h-3.5 w-3.5 text-amber-300" />
                            <span>คู่มือบทบาท</span>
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
                title="ขยายเต็มจอและซ่อนแถบด้านบน"
                aria-label="ขยายเต็มจอ"
                className="h-8 px-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-400/50 text-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>เต็มจอ</span>
              </button>
            </div>
          </motion.header>
        ) : (
          <motion.div
            key="collapsed-hud-pill"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-2.5 right-2.5 z-30 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => void handleExitUnifiedFullscreen()}
              className="h-9 px-3 rounded-xl bg-stone-950/92 hover:bg-stone-900 border border-amber-500/60 text-amber-300 text-xs font-black flex items-center gap-1.5 shadow-lg cursor-pointer tabular-nums"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>
                ออกจากเต็มจอ · รอบ {currentRound}/{totalRounds} · กองจั่ว{' '}
                {deckCount}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* One-Tap Audio Unlock Banner if browser paused autoplay */}
      {needsAudioUnlock && (
        <button
          type="button"
          onClick={onReplayGm}
          className="w-full py-1.5 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black flex items-center justify-center gap-2 shrink-0 cursor-pointer z-20"
        >
          <Volume2 className="w-4 h-4" />
          แตะแถบนี้ 1 ครั้งเพื่อปลดล็อกเสียงพากย์ GM ภาษาไทยและเอฟเฟกต์เหมืองบน iPad
        </button>
      )}

      {/* Shared Top-Left Roster & Bottom Overlays used identically across 3D and 2D Arena Modes */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        {is3DMineMode ? (
          <div className="absolute inset-0 h-full w-full">
            <SaboteurIpad3DMineArena
              board={board}
              validPlacementCoords={draftValidPlacementCoords}
              selectedPathCardId={
                activeDraft?.def.kind === 'path' ? activeDraft.raw.cardId : null
              }
              selectedPathRotated={Boolean(activeDraft?.raw.rotated)}
              selectableRockfallMode={isDraftRockfallMode}
              previewCoord={activePreviewCoord}
              highlightCoord={room.sabLastEvent?.highlightCoord}
              focusRequestNonce={focusRequestNonce}
              lastEventKind={room.sabLastEvent?.type}
              isPaused={inspectModalState.isOpen}
              topRightOffset={effectiveHudCollapsed}
              onSelectEmptyCoord={(x, y) => void handleIpadSelectEmptyCoord(x, y)}
              onSelectRockfallCoord={(x, y) =>
                void handleIpadSelectRockfallCoord(x, y)
              }
              onInspectTileOrProp={(payload) =>
                setInspectModalState({
                  isOpen: true,
                  tile: payload.tile || null,
                  coordKey: payload.coordKey,
                  showcaseItem: payload.showcaseItem || 'pickaxe',
                })
              }
              onWebGLError={() => setIs3DMineMode(false)}
            />
          </div>
        ) : (
          /* 2D Mine Grid Fallback Mode with full HUD space */
          <div className="absolute inset-0 h-full w-full flex items-center justify-center overflow-hidden px-3 sm:px-5 pt-14 pb-20">
            <div
              data-ipad-scrollable="true"
              className="w-full h-full flex items-center justify-center overflow-auto touch-pan-x touch-pan-y"
            >
              <SaboteurMineBoard
                board={board}
                validPlacementCoords={draftValidPlacementCoords}
                selectableRockfallMode={isDraftRockfallMode}
                previewCoord={activePreviewCoord}
                previewCardId={
                  activeDraft?.def.kind === 'path' ? activeDraft.raw.cardId : null
                }
                previewRotated={Boolean(activeDraft?.raw.rotated)}
                highlightCoord={room.sabLastEvent?.highlightCoord}
                onSelectEmptyCoord={(x, y) => void handleIpadSelectEmptyCoord(x, y)}
                onSelectRockfallCoord={(x, y) =>
                  void handleIpadSelectRockfallCoord(x, y)
                }
                sizeMode="ipad"
              />
            </div>
          </div>
        )}

        <SaboteurIpadTopLeftRoster
          room={room}
          players={players}
          goldScores={goldScores}
          topGoldScore={topGoldScore}
          showRoleReveal={showRoleReveal}
          isNearGoalCards={isNearGoalCards}
          showRhythmBar={showRhythmBar}
          isRosterExpanded={isRosterExpanded}
          selectedMinerId={selectedMinerId}
          onToggleRoster={() => {
            setIsRosterExpanded((v) => {
              const next = !v;
              if (!next) setSelectedMinerId(null);
              return next;
            });
          }}
          onSelectMiner={(playerId) => setSelectedMinerId(playerId)}
        />

        {/* Floating Overlay B (Bottom): Draft Confirm Dock + Turn / Last Event / Round CTAs */}
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex flex-col gap-2">
          <SaboteurIpadDraftDock
            activeDraft={activeDraft}
            activePreviewCoord={activePreviewCoord}
            validPlacementCount={draftValidPlacementCoords.length}
            isDraftActorBlocked={isDraftActorBlocked}
            isDraftRockfallMode={isDraftRockfallMode}
            isDraftBusy={isDraftBusy}
            draftError={draftError}
            onToggleRotate={() => void handleIpadToggleRotate()}
            onClearPreview={() => void handleIpadClearPreview()}
            onConfirmPlacement={() => void handleIpadConfirmPlacement()}
          />

          <SaboteurIpadBottomStatusBar
            room={room}
            players={players}
            activePlayer={activePlayer}
            currentRound={currentRound}
            totalRounds={totalRounds}
            is3DMineMode={is3DMineMode}
            onFocusHighlight={() => setFocusRequestNonce((n) => n + 1)}
            onForceStartPlaying={onForceStartPlaying}
            onAdvanceNextRound={onAdvanceNextRound}
            onResetToLobby={onResetToLobby}
          />
        </div>
      </main>

      <Saboteur3DInspectModal
        isOpen={inspectModalState.isOpen}
        inspectedTile={inspectModalState.tile}
        inspectedCoordKey={inspectModalState.coordKey}
        initialShowcaseItem={inspectModalState.showcaseItem}
        onClose={() =>
          setInspectModalState((prev) => ({ ...prev, isOpen: false }))
        }
      />

      {/* Suspenseful Framer Motion Cutscenes (3-2-1 Goal Flip, Rockfall Tremor, Tool Sabotage/Repair) */}
      <SaboteurCinematicCutscenes room={room} />
    </div>
  );
};
