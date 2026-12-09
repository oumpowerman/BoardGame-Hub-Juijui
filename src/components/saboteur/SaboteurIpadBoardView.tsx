import React, { useMemo, useState } from 'react';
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
  ShoppingBag,
  Sparkles,
  Tablet,
  Volume2,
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
  const { isImmersiveMode, setImmersiveMode } = useIpadViewportContext();
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const effectiveHudCollapsed = isHudCollapsed || isImmersiveMode;
  const [showRhythmBar, setShowRhythmBar] = useState<boolean>(false);
  const [is3DMineMode, setIs3DMineMode] = useState<boolean>(true);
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

  // Split players into Top Perimeter Seats & Bottom Perimeter Seats around the 9x5 Mine Board
  const { topSeats, bottomSeats } = useMemo(() => {
    const half = Math.ceil(players.length / 2);
    return {
      topSeats: players.slice(0, half),
      bottomSeats: players.slice(half),
    };
  }, [players]);

  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  const renderToolIcon = (tool: 'pickaxe' | 'lantern' | 'cart') => {
    if (tool === 'pickaxe') return <Hammer className="w-3 h-3" />;
    if (tool === 'lantern') return <Flame className="w-3 h-3" />;
    return <Sparkles className="w-3 h-3" />;
  };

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
        animate={{
          scale: isTurn ? 1.04 : 1,
        }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className={`relative px-3 py-2 rounded-2xl border ${
          is3DMineMode ? '' : 'backdrop-blur-md'
        } flex items-center gap-2.5 min-w-[165px] max-w-[240px] ${
          isTurn
            ? 'bg-amber-500/25 border-2 border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.35)]'
            : 'bg-stone-900/85 border-stone-800/90'
        }`}
      >
        {/* Avatar */}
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

        {/* Name + Status / Broken Tools */}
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

          {/* Public Tool / Jail / Theft or Active Turn */}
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
    <div className="relative h-full w-full overflow-hidden overscroll-none flex flex-col bg-[#0e0b09] text-stone-100 select-none touch-none">
      {/* Collapsible Translucent Minimal Top HUD */}
      <AnimatePresence initial={false}>
        {!effectiveHudCollapsed ? (
          <motion.header
            key="expanded-hud"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className={`h-12 shrink-0 px-3 sm:px-4 border-b border-amber-900/40 ${
              is3DMineMode ? 'bg-[#17120f]/95' : 'bg-[#17120f]/90 backdrop-blur-md'
            } flex items-center justify-between gap-2 z-20`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/40 shrink-0">
                <Tablet className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-xs font-black text-amber-300 tracking-wide">
                  SABOTEUR 2 · #{room.roomCode}
                </span>
              </div>

              <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-stone-200 font-mono tabular-nums shrink-0">
                <span className="px-2 py-0.5 rounded-lg bg-stone-900 border border-stone-700">
                  รอบ {currentRound}/{totalRounds}
                </span>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-stone-900 border border-stone-700">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  กองจั่ว {deckCount}
                </span>
                {roleConfig.enableGeologist && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-950/80 border border-cyan-700/50 text-cyan-300">
                    <Gem className="w-3.5 h-3.5" />
                    คริสตัล {crystalsCount}
                  </span>
                )}
              </div>

              {/* Public Role Pool Summary (Compact inline text) */}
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

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIs3DMineMode((v) => !v)}
                className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  is3DMineMode
                    ? 'bg-amber-400 text-stone-950 border-amber-200 shadow-[0_0_14px_rgba(245,158,11,0.45)]'
                    : 'bg-stone-800 hover:bg-stone-700 text-amber-300 border-stone-700'
                }`}
                title="สลับโหมดเหมืองถ้ำ 3D / กระดาน 2D"
              >
                <Box className="w-3.5 h-3.5" />
                <span>{is3DMineMode ? 'เหมือง 3D: เปิด' : 'เหมือง 3D: ปิด'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setInspectModalState({
                    isOpen: true,
                    tile: null,
                    showcaseItem: 'pickaxe',
                  })
                }
                className="h-8 px-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-500/40 text-amber-200 text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="ส่องโมเดลอุปกรณ์คนแคระ 3D แบบ 360 องศา"
              >
                <ZoomIn className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden md:inline">ส่องอุปกรณ์ 3D</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRhythmBar((v) => !v)}
                className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  showRhythmBar || isNearGoalCards
                    ? 'bg-amber-500 text-stone-950 border-amber-300'
                    : 'bg-stone-800 hover:bg-stone-700 text-amber-300 border-stone-700'
                }`}
                title="เปิด/ปิดแถบจังหวะเคาะโต๊ะซาวด์เช็กขุดทอง"
              >
                🥁 ซาวด์เช็กขุดทอง
              </button>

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
                onClick={onOpenRoleGuide}
                className="h-8 w-8 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 flex items-center justify-center cursor-pointer"
                title="คู่มือบทบาทและการ์ด Saboteur 2"
                aria-label="คู่มือบทบาท"
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIsHudCollapsed(true)}
                className="h-8 px-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="ซ่อนแถบด้านบนเพื่อดูเหมืองเต็มจอ"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                ซ่อน HUD
              </button>

              <button
                type="button"
                onClick={onExitIpadMode}
                className="h-8 px-2.5 rounded-xl bg-stone-800 hover:bg-rose-900/70 border border-stone-700 text-stone-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="ออกจากโหมดจอกลาง iPad"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">ออก</span>
              </button>
            </div>
          </motion.header>
        ) : (
          <motion.div
            key="collapsed-hud-pill"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-2.5 left-3 z-30 flex items-center gap-2"
            style={{
              top: 'max(0.625rem, env(safe-area-inset-top, 0px))',
              left: 'max(0.75rem, env(safe-area-inset-left, 0px))',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setIsHudCollapsed(false);
                setImmersiveMode(false);
              }}
              className={`h-9 px-3 rounded-full bg-stone-900/95 hover:bg-stone-800 border border-amber-500/50 text-amber-300 text-xs font-black flex items-center gap-1.5 shadow-lg ${
                is3DMineMode ? '' : 'backdrop-blur-md'
              } cursor-pointer`}
            >
              <ChevronDown className="w-3.5 h-3.5" />
              แสดง HUD · รอบ {currentRound}/{totalRounds} · กองจั่ว {deckCount}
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

      {/* 100% Fullscreen Underground Gold Mine Arena surrounded by Dwarven Seats */}
      <main
        className={`flex-1 min-h-0 flex flex-col justify-between overflow-hidden ${
          isImmersiveMode ? 'px-1.5 py-1.5 gap-1.5' : 'px-3 sm:px-5 py-2 sm:py-3 gap-2'
        }`}
      >
        {/* TOP PERIMETER: Dwarven Miner Seats + Floating Last Event Pill */}
        <div className="flex flex-col gap-1.5 shrink-0">
          {!isImmersiveMode && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {topSeats.map(renderMinerSeatBadge)}
            </div>
          )}

          {/* Compact Status / Phase Action Strip */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {activePlayer && room.status === 'saboteur_playing' && (
              <div className="px-3 py-1 rounded-full bg-amber-500 text-stone-950 text-xs font-black shadow">
                ⛏️ เทิร์นของ: {activePlayer.name}
              </div>
            )}

            {room.sabLastEvent &&
              (is3DMineMode && room.sabLastEvent.highlightCoord ? (
                <motion.button
                  key={room.sabLastEvent.id}
                  type="button"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setFocusRequestNonce((n) => n + 1)}
                  className="px-3.5 py-1 rounded-full bg-stone-900/95 hover:bg-stone-800 border border-amber-500/55 text-xs font-bold text-amber-100 flex items-center gap-1.5 max-w-2xl cursor-pointer"
                  title="แตะเพื่อแพนกล้อง 3D โฟกัสช่องล่าสุดอีกครั้ง"
                >
                  <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{room.sabLastEvent.summaryTh}</span>
                </motion.button>
              ) : (
                <motion.div
                  key={room.sabLastEvent.id}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="px-3.5 py-1 rounded-full bg-stone-900/90 border border-amber-500/40 text-xs font-bold text-amber-100 truncate max-w-2xl"
                >
                  {room.sabLastEvent.summaryTh}
                </motion.div>
              ))}

            {room.status === 'saboteur_role_deal' && (
              <div className="px-4 py-1.5 rounded-full bg-amber-950/90 border border-amber-400/60 flex items-center gap-3">
                <span className="text-xs font-black text-amber-200">
                  แจกบทบาทลับรอบ {currentRound}/{totalRounds} (พร้อมแล้ว{' '}
                  {players.filter((p) => p.roleAcknowledged).length}/
                  {players.length} คน)
                </span>
                {onForceStartPlaying && (
                  <button
                    type="button"
                    onClick={onForceStartPlaying}
                    className="px-3 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs cursor-pointer"
                  >
                    เริ่มขุดทันที
                  </button>
                )}
              </div>
            )}

            {(room.status === 'saboteur_round_end' ||
              room.status === 'saboteur_game_over') &&
              room.sabRoundSummary && (
                <div className="px-4 py-1.5 rounded-full bg-amber-900/90 border border-amber-300 flex flex-wrap items-center gap-3">
                  <span className="text-xs font-black text-white">
                    🏆 {room.sabRoundSummary.winnerSummaryTh}
                  </span>
                  {room.status === 'saboteur_round_end' &&
                    (room.sabPendingTheftIds?.length || 0) === 0 &&
                    onAdvanceNextRound && (
                      <button
                        type="button"
                        onClick={onAdvanceNextRound}
                        className="px-3.5 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs cursor-pointer"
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
                      className="px-3.5 py-1 rounded-full bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-xs cursor-pointer"
                    >
                      เล่นรอบใหม่
                    </button>
                  )}
                </div>
              )}
          </div>

          {/* Family Activity 1: Pickaxe Table-Tapping Soundcheck Bar (auto-appears when near goal or toggled) */}
          {(isNearGoalCards || showRhythmBar) &&
            room.status === 'saboteur_playing' && (
              <div className="max-w-3xl mx-auto w-full">
                <SaboteurPickaxeRhythmSoundcheckBar
                  nearGoalReached={isNearGoalCards}
                  compact
                />
              </div>
            )}
        </div>

        {/* CENTER 100%: 9x5 Underground Gold Mine Tunnel Board (3D Cavern Diorama or 2D Classic Grid) */}
        <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden py-1">
          {is3DMineMode ? (
            <SaboteurIpad3DMineArena
              board={board}
              highlightCoord={room.sabLastEvent?.highlightCoord}
              focusRequestNonce={focusRequestNonce}
              lastEventKind={room.sabLastEvent?.type}
              isPaused={inspectModalState.isOpen}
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
          ) : (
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
          )}
        </div>

        {/* BOTTOM PERIMETER: Dwarven Miner Seats */}
        {!isImmersiveMode && bottomSeats.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            {bottomSeats.map(renderMinerSeatBadge)}
          </div>
        )}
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
