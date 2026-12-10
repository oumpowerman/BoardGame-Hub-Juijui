import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Box,
  ChevronDown,
  ChevronUp,
  Coins,
  Crosshair,
  Flame,
  Gem,
  Hammer,
  Layers,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Settings,
  ShoppingBag,
  Sparkles,
  Tablet,
  Users,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import {
  SABOTEUR_ROLES,
  SabRoleId,
  getSabToolLabel,
} from '../../data/saboteurCards';
import {
  SabPlacedTile,
  countVisibleCrystals,
} from '../../utils/saboteurEngine';
import {
  computeSaboteurRolePoolBreakdown,
  resolveSabRoleConfig,
} from '../../utils/saboteurRoleConfig';
import { SaboteurMineBoard } from './SaboteurMineBoard';
import { TabletopAudioControlBar } from '../common/TabletopAudioControlBar';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';
import {
  SaboteurCinematicCutscenes,
  SaboteurPickaxeRhythmSoundcheckBar,
  getSaboteurDwarfFamilyTitle,
} from './SaboteurFamilyAndCutscenes';
import { SaboteurIpad3DMineArena } from './three3d/SaboteurIpad3DMineArena';
import { Saboteur3DInspectModal } from './three3d/Saboteur3DInspectModal';
import { Saboteur3DShowcaseItem } from './three3d/saboteur3DModels';
import { useIpadViewportContext } from '../common/IpadFullscreenViewport';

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

  const selectedMiner = useMemo(
    () => players.find((p) => p.id === selectedMinerId) || null,
    [players, selectedMinerId]
  );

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

  const renderToolIcon = (tool: 'pickaxe' | 'lantern' | 'cart') => {
    if (tool === 'pickaxe') return <Hammer className="w-3 h-3" />;
    if (tool === 'lantern') return <Flame className="w-3 h-3" />;
    return <Sparkles className="w-3 h-3" />;
  };

  // Compact 36x36px Circular Avatar Head for 3D Mine Mode
  const renderCircularMinerAvatar = (p: FirestorePlayer) => {
    const isTurn =
      room.status === 'saboteur_playing' && room.sabCurrentPlayerId === p.id;
    const gold = goldScores[p.id] ?? p.sabGold ?? 0;
    const broken = p.sabBrokenTools || [];
    const isSelected = selectedMinerId === p.id;

    return (
      <button
        key={p.id}
        type="button"
        onClick={() =>
          setSelectedMinerId((prev) => (prev === p.id ? null : p.id))
        }
        title={`${p.name} (ทอง ${gold})`}
        aria-label={`${p.name} (ทอง ${gold})`}
        className={`pointer-events-auto relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 text-[11px] font-black shadow-lg ${
          isSelected
            ? 'border-amber-200 bg-amber-300 text-stone-950 ring-2 ring-amber-400'
            : isTurn
            ? 'border-amber-300 bg-amber-400 text-stone-950 ring-2 ring-amber-400/80'
            : broken.length > 0 || p.sabJailed
            ? 'border-rose-400 bg-rose-950 text-rose-100'
            : 'border-stone-600 bg-stone-800 text-amber-200 hover:border-amber-300'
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

        {/* Active Turn / Broken Tool Dot */}
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border border-stone-950 ${
            isTurn
              ? 'bg-amber-400'
              : broken.length > 0 || p.sabJailed
              ? 'bg-rose-500'
              : 'bg-emerald-400'
          }`}
        />

        {/* Gold Count Badge */}
        {gold > 0 && (
          <span className="absolute -top-1.5 -right-1.5 rounded-full border border-stone-950 bg-amber-400 px-1 font-mono text-[9px] font-black text-stone-950 shadow tabular-nums">
            {gold}
          </span>
        )}
      </button>
    );
  };

  // Full Card Badge used in 2D Board Mode or when a circular avatar is tapped
  const renderMinerSeatBadge = (p: FirestorePlayer) => {
    const isTurn =
      room.status === 'saboteur_playing' && room.sabCurrentPlayerId === p.id;
    const gold = goldScores[p.id] ?? p.sabGold ?? 0;
    const lastGain =
      room.sabRoundSummary?.roundGoldAwards?.[p.id] ?? p.sabLastRoundGold ?? 0;
    const broken = p.sabBrokenTools || [];
    const handCount = p.sabHand?.length ?? 0;
    const roleMeta =
      showRoleReveal && p.role ? SABOTEUR_ROLES[p.role as SabRoleId] : null;
    const familyTitle = showRoleReveal
      ? getSaboteurDwarfFamilyTitle(
          p,
          lastGain,
          topGoldScore > 0 && gold === topGoldScore
        )
      : null;

    return (
      <motion.div
        key={p.id}
        layout
        className={`pointer-events-auto relative px-3 py-1.5 rounded-2xl border flex items-center gap-2.5 min-w-[165px] max-w-[240px] shadow-xl ${
          isTurn
            ? 'bg-amber-500/25 border-2 border-amber-400'
            : 'bg-stone-900/95 border-stone-700/90'
        }`}
      >
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 overflow-hidden border ${
            isTurn
              ? 'bg-amber-400 text-stone-950 border-yellow-200'
              : 'bg-stone-800 text-amber-300 border-stone-700'
          }`}
        >
          {p.avatarUrl ? (
            <img
              src={p.avatarUrl}
              alt={p.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            p.name.slice(0, 2).toUpperCase()
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-black text-white truncate">
              {p.name}
            </span>
            <span className="inline-flex items-center gap-0.5 text-xs font-black text-amber-400 font-mono tabular-nums shrink-0">
              <Coins className="w-3 h-3" />
              {gold}
            </span>
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            {isTurn && (
              <span className="px-1.5 py-0.2 rounded bg-amber-400 text-stone-950 text-[9px] font-black">
                กำลังขุด
              </span>
            )}
            {!showRoleReveal &&
              broken.length === 0 &&
              !p.sabJailed &&
              !p.sabHasTheft && (
                <span className="text-[10px] font-semibold text-stone-400 font-mono tabular-nums">
                  ไพ่ {handCount} ใบ
                </span>
              )}
            {broken.map((tool) => (
              <span
                key={tool}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-rose-950 border border-rose-500/70 text-rose-200 text-[9px] font-bold"
              >
                {renderToolIcon(tool)}
                {getSabToolLabel(tool)}พัง
              </span>
            ))}
            {p.sabJailed && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-rose-700 text-white text-[9px] font-black">
                <Lock className="w-2.5 h-2.5" />
                ติดกรง
              </span>
            )}
            {p.sabHasTheft && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-amber-900/90 border border-amber-500/60 text-amber-200 text-[9px] font-bold">
                <ShoppingBag className="w-2.5 h-2.5" />
                จ้องฉกทอง
              </span>
            )}
            {roleMeta && (
              <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-black ${roleMeta.badgeColor}`}
              >
                {roleMeta.emoji} {roleMeta.nameTh.split(' (')[0]}
              </span>
            )}
          </div>

          {familyTitle && (
            <div className="text-[9px] font-bold text-amber-300/95 truncate mt-0.5">
              {familyTitle}
            </div>
          )}
        </div>
      </motion.div>
    );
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

      {/* 2. Main Arena: 100% Fullscreen 3D Mine Mode OR 2D Grid Mode */}
      {is3DMineMode ? (
        <main className="relative flex-1 min-h-0 w-full overflow-hidden">
          <div className="absolute inset-0 h-full w-full">
            <SaboteurIpad3DMineArena
              board={board}
              highlightCoord={room.sabLastEvent?.highlightCoord}
              focusRequestNonce={focusRequestNonce}
              lastEventKind={room.sabLastEvent?.type}
              isPaused={inspectModalState.isOpen}
              topRightOffset={effectiveHudCollapsed}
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

          {/* Floating Overlay A (Top-Left): Default-Collapsed Circular Dwarf Avatar Strip */}
          <div className="pointer-events-none absolute top-2.5 right-36 left-3 z-10 flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsRosterExpanded((v) => {
                    const next = !v;
                    if (!next) setSelectedMinerId(null);
                    return next;
                  });
                }}
                className="pointer-events-auto flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/45 bg-stone-950/92 px-3 text-xs font-black text-amber-200 shadow-lg hover:bg-stone-900"
              >
                <Users className="h-3.5 w-3.5 text-amber-400" />
                <span>คนแคระ ({players.length})</span>
                {isRosterExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {isRosterExpanded &&
                players.map((p) => renderCircularMinerAvatar(p))}
            </div>

            {/* Compact Popover when tapping a circular dwarf avatar */}
            <AnimatePresence>
              {isRosterExpanded && selectedMiner && (
                <motion.div
                  key={`miner-detail-${selectedMiner.id}`}
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                  className="pointer-events-auto relative"
                >
                  {renderMinerSeatBadge(selectedMiner)}
                </motion.div>
              )}
            </AnimatePresence>

            {(isNearGoalCards || showRhythmBar) &&
              room.status === 'saboteur_playing' && (
                <div className="pointer-events-auto max-w-xl w-full">
                  <SaboteurPickaxeRhythmSoundcheckBar
                    nearGoalReached={isNearGoalCards}
                    compact
                  />
                </div>
              )}
          </div>

          {/* Floating Overlay B (Bottom-Right): Turn Pill, Last Event Focus & Round CTAs */}
          <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 flex flex-wrap items-center justify-end gap-2">
            {activePlayer && room.status === 'saboteur_playing' && (
              <div className="pointer-events-auto px-3.5 py-1.5 rounded-2xl bg-amber-400 text-stone-950 text-xs font-black shadow-xl">
                ⛏️ เทิร์นของ: {activePlayer.name}
              </div>
            )}

            {room.sabLastEvent &&
              (room.sabLastEvent.highlightCoord ? (
                <motion.button
                  key={room.sabLastEvent.id}
                  type="button"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setFocusRequestNonce((n) => n + 1)}
                  className="pointer-events-auto px-3.5 py-1.5 rounded-2xl bg-stone-950/92 hover:bg-stone-900 border border-amber-500/55 text-xs font-bold text-amber-100 flex items-center gap-1.5 max-w-xl shadow-xl cursor-pointer"
                  title="แตะเพื่อแพนกล้อง 3D โฟกัสช่องล่าสุดอีกครั้ง"
                >
                  <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{room.sabLastEvent.summaryTh}</span>
                </motion.button>
              ) : (
                <motion.div
                  key={room.sabLastEvent.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pointer-events-auto px-3.5 py-1.5 rounded-2xl bg-stone-950/92 border border-amber-500/40 text-xs font-bold text-amber-100 truncate max-w-xl shadow-xl"
                >
                  {room.sabLastEvent.summaryTh}
                </motion.div>
              ))}

            {room.status === 'saboteur_role_deal' && (
              <div className="pointer-events-auto px-4 py-2.5 rounded-2xl bg-stone-950/92 border border-amber-400/60 space-y-2 shadow-2xl max-w-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-black text-amber-200 tabular-nums">
                    แจกบทบาทลับรอบ {currentRound}/{totalRounds} (พร้อมแล้ว{' '}
                    {players.filter((p) => p.roleAcknowledged).length}/
                    {players.length} คน)
                  </span>
                  {onForceStartPlaying && (
                    <button
                      type="button"
                      onClick={onForceStartPlaying}
                      className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs cursor-pointer"
                    >
                      เริ่มขุดทันที
                    </button>
                  )}
                </div>
                <WaitingPlayersNotice
                  theme="dark"
                  compact
                  waitingPlayers={players.filter((p) => !p.roleAcknowledged)}
                  totalCount={players.length}
                  completedLabel="ยืนยันบทบาทแล้ว"
                  waitingLabel="เหลือยังไม่กดรับทราบบทบาท"
                />
              </div>
            )}

            {(room.status === 'saboteur_round_end' ||
              room.status === 'saboteur_game_over') &&
              room.sabRoundSummary && (
                <div className="pointer-events-auto px-4 py-2 rounded-2xl bg-stone-950/92 border border-amber-300 flex flex-wrap items-center gap-3 shadow-2xl">
                  <span className="text-xs font-black text-white">
                    🏆 {room.sabRoundSummary.winnerSummaryTh}
                  </span>
                  {room.status === 'saboteur_round_end' &&
                    (room.sabPendingTheftIds?.length || 0) === 0 &&
                    onAdvanceNextRound && (
                      <button
                        type="button"
                        onClick={onAdvanceNextRound}
                        className="px-3.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs cursor-pointer"
                      >
                        {currentRound < totalRounds
                          ? `ไปรอบที่ ${currentRound + 1}`
                          : 'ประกาศแชมป์เหมือง!'}
                      </button>
                    )}
                  {room.status === 'saboteur_game_over' && onResetToLobby && (
                    <button
                      type="button"
                      onClick={onResetToLobby}
                      className="px-3.5 py-1 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-xs cursor-pointer"
                    >
                      เล่นรอบใหม่
                    </button>
                  )}
                </div>
              )}
          </div>
        </main>
      ) : (
        /* 2D Mine Grid Fallback Mode */
        <main className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden px-3 sm:px-5 py-2 sm:py-3 gap-2">
          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            {players.map(renderMinerSeatBadge)}
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden py-1">
            <div
              data-ipad-scrollable="true"
              className="w-full h-full flex items-center justify-center overflow-auto touch-pan-x touch-pan-y"
            >
              <SaboteurMineBoard
                board={board}
                highlightCoord={room.sabLastEvent?.highlightCoord}
                sizeMode="ipad"
              />
            </div>
          </div>
        </main>
      )}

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
