import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Crown,
  Dices,
  Hammer,
  Maximize2,
  Minimize2,
  RotateCcw,
  SkipForward,
  Trophy,
  Users,
} from 'lucide-react';
import { AyutthayaIpadSettingsMenu } from './AyutthayaIpadSettingsMenu';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/table/types';
import {
  getAyutthayaStateFromRoom,
  submitAyutthayaBuildCanal,
  submitAyutthayaBuildVillage,
  submitAyutthayaEndTurn,
  submitAyutthayaMonsoonMove,
  submitAyutthayaRollDice,
  submitAyutthayaSetupCanal,
  submitAyutthayaSetupVillage,
  submitAyutthayaUpgradeCitadel,
} from '../../firebase/table/ayutthayaService';
import { AYUTTHAYA_MERCHANT_COLORS } from '../../data/ayutthayaData';
import {
  canAffordAction,
  getMonsoonStealCandidates,
  getTotalResourceCount,
  getValidBuildCanalEdges,
  getValidBuildVillageVertices,
  getValidSetupCanalEdges,
  getValidSetupVillageVertices,
  getValidUpgradeCitadelVertices,
} from '../../utils/ayutthayaEngine';
import { useIpadViewportContext } from '../common/IpadFullscreenViewport';
import {
  AyutthayaBoardInteractionMode,
  AyutthayaHexMapSvg,
} from './AyutthayaHexMapSvg';
import { AyutthayaCinematicOverlays } from './AyutthayaCinematicOverlays';
import { AyutthayaMonsoonStealModal } from './AyutthayaTradeAndDecreeModals';
import {
  Ayutthaya3DCameraView,
  Ayutthaya3DIslandBoard,
} from './three3d/Ayutthaya3DIslandBoard';
import { Ayutthaya3DInspectModal } from './three3d/Ayutthaya3DInspectModal';
import { Ayutthaya3DShowcaseId } from './three3d/ayutthaya3DModels';

interface AyutthayaIpadBoardViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (v: boolean) => void;
  onReplayGm: () => void;
  onOpenRuleGuide: () => void;
  onExitIpadMode: () => void;
  onResetToLobby?: () => void;
}

export const AyutthayaIpadBoardView: React.FC<AyutthayaIpadBoardViewProps> = ({
  room,
  players,
  isVoiceEnabled,
  setIsVoiceEnabled,
  onReplayGm,
  onOpenRuleGuide,
  onExitIpadMode,
  onResetToLobby,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ipadBuildMode, setIpadBuildMode] = useState<
    'none' | 'canal' | 'village' | 'citadel'
  >('none');
  const { isImmersiveMode, setImmersiveMode } = useIpadViewportContext();
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const effectiveHudCollapsed = isHudCollapsed || isImmersiveMode;
  const [is3DMode, setIs3DMode] = useState<boolean>(true);
  const [showSettingsMenu, setShowSettingsMenu] = useState<boolean>(false);
  const [isRosterExpanded, setIsRosterExpanded] = useState<boolean>(false);
  const [cameraViewMode, setCameraViewMode] =
    useState<Ayutthaya3DCameraView>('tilted');
  const [inspectLandmark, setInspectLandmark] =
    useState<Ayutthaya3DShowcaseId | null>(null);
  const [focusRequestNonce, setFocusRequestNonce] = useState<number>(0);
  const [pendingMonsoonHexId, setPendingMonsoonHexId] = useState<number | null>(
    null
  );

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

  const gameState = getAyutthayaStateFromRoom(room);
  const activePlayerId = gameState.activePlayerId;
  const activeMerchant = gameState.merchants[activePlayerId];

  useEffect(() => {
    if (gameState.subPhase !== 'monsoon_move') {
      setPendingMonsoonHexId(null);
    }
    if (gameState.subPhase !== 'action_phase') {
      setIpadBuildMode('none');
    }
  }, [gameState.subPhase, activePlayerId, gameState.turnNumber]);

  const pendingDiscardCount = useMemo(
    () =>
      gameState.turnOrderIds.filter(
        (pid) => (gameState.merchants[pid]?.pendingDiscardCount ?? 0) > 0
      ).length,
    [gameState.turnOrderIds, gameState.merchants]
  );

  const pendingMonsoonCandidates = useMemo(() => {
    if (pendingMonsoonHexId === null || !activePlayerId) return [];
    return getMonsoonStealCandidates(
      gameState,
      activePlayerId,
      pendingMonsoonHexId
    );
  }, [pendingMonsoonHexId, gameState, activePlayerId]);

  const validVertices = useMemo(() => {
    if (!activePlayerId) return [];
    if (gameState.subPhase === 'setup_village') {
      return getValidSetupVillageVertices(gameState);
    }
    if (gameState.subPhase === 'action_phase') {
      if (ipadBuildMode === 'village') {
        return getValidBuildVillageVertices(gameState, activePlayerId);
      }
      if (ipadBuildMode === 'citadel') {
        return getValidUpgradeCitadelVertices(gameState, activePlayerId);
      }
    }
    return [];
  }, [gameState, activePlayerId, ipadBuildMode]);

  const validEdges = useMemo(() => {
    if (!activePlayerId) return [];
    if (gameState.subPhase === 'setup_canal') {
      return getValidSetupCanalEdges(gameState);
    }
    if (
      gameState.subPhase === 'action_phase' &&
      (ipadBuildMode === 'canal' ||
        (ipadBuildMode === 'none' && gameState.freeCanalsRemaining > 0))
    ) {
      return getValidBuildCanalEdges(gameState, activePlayerId);
    }
    return [];
  }, [gameState, activePlayerId, ipadBuildMode]);

  const interactionMode: AyutthayaBoardInteractionMode = useMemo(() => {
    if (gameState.subPhase === 'setup_village') return 'place_village';
    if (gameState.subPhase === 'setup_canal') return 'place_canal';
    if (gameState.subPhase === 'monsoon_move') return 'move_monsoon';
    if (gameState.subPhase === 'action_phase') {
      if (ipadBuildMode === 'village') return 'place_village';
      if (ipadBuildMode === 'citadel') return 'upgrade_citadel';
      if (
        ipadBuildMode === 'canal' ||
        (gameState.freeCanalsRemaining > 0 && validEdges.length > 0)
      ) {
        return 'place_canal';
      }
    }
    return 'none';
  }, [
    gameState.subPhase,
    gameState.freeCanalsRemaining,
    ipadBuildMode,
    validEdges.length,
  ]);

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col overflow-hidden overscroll-none bg-[#071120] text-[#F5EFE0]"
    >
      {/* 1. Single-Row Conflict-Free Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2.5">
        <AnimatePresence mode="wait">
          {!effectiveHudCollapsed ? (
            <motion.div
              key="expanded_minimal_hud"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/40 px-3.5 py-2 shadow-2xl ${
                is3DMode ? 'bg-[#071120]/95' : 'bg-[#071120]/84 backdrop-blur-md'
              }`}
            >
              {/* Left: Room Code, Turn & Active Merchant, Last Dice & Collapsible Circular Avatars */}
              <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
                <span className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-black text-amber-300 tabular-nums">
                  #{room.roomCode}
                </span>

                <div className="shrink-0 text-xs font-black text-white sm:text-sm">
                  {gameState.subPhase === 'finished' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <Crown className="h-3.5 w-3.5" />
                      <span>ผู้ชนะ: {gameState.winnerName}</span>
                    </span>
                  ) : (
                    <span>
                      เทิร์น {gameState.turnNumber} ·{' '}
                      <span className="text-amber-300">
                        {activeMerchant?.playerName ?? 'เจ้าสัว'}
                      </span>
                    </span>
                  )}
                </div>

                {gameState.lastDice && (
                  <span className="shrink-0 rounded-lg border border-amber-400/60 bg-slate-950/90 px-2 py-0.5 font-mono text-xs font-black text-amber-300 tabular-nums">
                    🎲 {gameState.lastDice[0]}+{gameState.lastDice[1]}=
                    {gameState.lastDice[0] + gameState.lastDice[1]}
                  </span>
                )}

                {/* Default-Collapsed Circular Merchant Avatars */}
                <div className="hidden md:flex items-center gap-1.5 ml-1">
                  <button
                    type="button"
                    onClick={() => setIsRosterExpanded((v) => !v)}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-amber-400/40 bg-slate-900/90 px-2.5 text-[11px] font-black text-amber-200 hover:bg-slate-800"
                  >
                    <Users className="h-3 w-3 text-amber-300" />
                    <span>เจ้าสัว ({gameState.turnOrderIds.length})</span>
                    {isRosterExpanded ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>

                  {isRosterExpanded &&
                    gameState.turnOrderIds.map((pid) => {
                      const m = gameState.merchants[pid];
                      if (!m) return null;
                      const color =
                        AYUTTHAYA_MERCHANT_COLORS[
                          m.colorIndex % AYUTTHAYA_MERCHANT_COLORS.length
                        ];
                      const isTurn = gameState.activePlayerId === pid;
                      const prestige =
                        gameState.subPhase === 'finished'
                          ? m.totalPrestige
                          : m.publicPrestige;

                      return (
                        <div
                          key={`hud_avatar_${pid}`}
                          title={`${m.playerName} (★${prestige} · ไพ่ ${getTotalResourceCount(
                            m.resources
                          )} ใบ)`}
                          className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-black ${
                            isTurn
                              ? 'border-amber-300 bg-amber-400 text-slate-950 ring-2 ring-amber-400/60'
                              : 'border-slate-700 bg-slate-900 text-amber-100'
                          }`}
                        >
                          <span>
                            {m.playerName.slice(0, 2).toUpperCase()}
                          </span>
                          <span
                            className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border border-slate-950 ${color.dotClass}`}
                          />
                          <span className="absolute -top-1.5 -right-1.5 rounded-full bg-amber-400 px-1 font-mono text-[8px] font-black text-slate-950 tabular-nums">
                            {prestige}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Right: Turn Action CTAs + Unified Settings Popover + Single Unified Fullscreen Button */}
              <div className="flex shrink-0 items-center gap-1.5">
                {gameState.subPhase === 'roll_phase' && activeMerchant && (
                  <button
                    type="button"
                    onClick={() =>
                      void submitAyutthayaRollDice(
                        room.id,
                        players,
                        activePlayerId
                      )
                    }
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black text-slate-950 shadow"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    <span>ทอยเต๋า</span>
                  </button>
                )}

                {gameState.subPhase === 'monsoon_discard' && (
                  <span className="inline-flex h-8 items-center rounded-xl border border-sky-400/50 bg-sky-500/20 px-2.5 text-xs font-black text-sky-200 tabular-nums">
                    🌊 รอสละการ์ด {pendingDiscardCount} เจ้าสัว
                  </span>
                )}

                {gameState.subPhase === 'monsoon_move' && (
                  <span className="inline-flex h-8 items-center rounded-xl border border-amber-400/60 bg-amber-500/20 px-2.5 text-xs font-black text-amber-200">
                    🌊 แตะช่องย้ายพายุน้ำหลาก
                  </span>
                )}

                {gameState.subPhase === 'action_phase' && activeMerchant && (
                  <>
                    <button
                      type="button"
                      disabled={
                        !canAffordAction(
                          activeMerchant.resources,
                          'canal',
                          gameState.freeCanalsRemaining
                        ) ||
                        getValidBuildCanalEdges(gameState, activePlayerId)
                          .length === 0
                      }
                      onClick={() =>
                        setIpadBuildMode((m) =>
                          m === 'canal' ? 'none' : 'canal'
                        )
                      }
                      className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 text-xs font-extrabold disabled:opacity-30 ${
                        ipadBuildMode === 'canal'
                          ? 'border-amber-300 bg-amber-400 text-slate-950'
                          : 'border-amber-500/40 bg-slate-900 text-amber-100'
                      }`}
                    >
                      <Hammer className="h-3 w-3" />
                      <span>+คลอง</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        !canAffordAction(activeMerchant.resources, 'village') ||
                        getValidBuildVillageVertices(gameState, activePlayerId)
                          .length === 0
                      }
                      onClick={() =>
                        setIpadBuildMode((m) =>
                          m === 'village' ? 'none' : 'village'
                        )
                      }
                      className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 text-xs font-extrabold disabled:opacity-30 ${
                        ipadBuildMode === 'village'
                          ? 'border-amber-300 bg-amber-400 text-slate-950'
                          : 'border-amber-500/40 bg-slate-900 text-amber-100'
                      }`}
                    >
                      <span>+🏡</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        !canAffordAction(activeMerchant.resources, 'citadel') ||
                        getValidUpgradeCitadelVertices(
                          gameState,
                          activePlayerId
                        ).length === 0
                      }
                      onClick={() =>
                        setIpadBuildMode((m) =>
                          m === 'citadel' ? 'none' : 'citadel'
                        )
                      }
                      className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 text-xs font-extrabold disabled:opacity-30 ${
                        ipadBuildMode === 'citadel'
                          ? 'border-amber-300 bg-amber-400 text-slate-950'
                          : 'border-amber-500/40 bg-slate-900 text-amber-100'
                      }`}
                    >
                      <Trophy className="h-3 w-3" />
                      <span>+🏯</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIpadBuildMode('none');
                        void submitAyutthayaEndTurn(
                          room.id,
                          players,
                          activePlayerId
                        );
                      }}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-2.5 text-xs font-black text-slate-950"
                    >
                      <SkipForward className="h-3 w-3" />
                      <span>จบเทิร์น</span>
                    </button>
                  </>
                )}

                {gameState.subPhase === 'finished' && onResetToLobby && (
                  <button
                    type="button"
                    onClick={onResetToLobby}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-2.5 text-xs font-black text-slate-950"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>รอบใหม่</span>
                  </button>
                )}

                {/* Unified Settings Popover */}
                <AyutthayaIpadSettingsMenu
                  showSettingsMenu={showSettingsMenu}
                  setShowSettingsMenu={setShowSettingsMenu}
                  is3DMode={is3DMode}
                  setIs3DMode={setIs3DMode}
                  cameraViewMode={cameraViewMode}
                  setCameraViewMode={setCameraViewMode}
                  isVoiceEnabled={isVoiceEnabled}
                  setIsVoiceEnabled={setIsVoiceEnabled}
                  onInspectLandmark={setInspectLandmark}
                  onReplayGm={onReplayGm}
                  onOpenRuleGuide={onOpenRuleGuide}
                  onExitIpadMode={onExitIpadMode}
                />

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
              key="collapsed_zen_hud"
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              className="pointer-events-auto ml-auto flex w-fit items-center gap-2"
            >
              <button
                type="button"
                onClick={() => void handleExitUnifiedFullscreen()}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4AF37]/55 px-3 text-xs font-black text-amber-200 shadow-2xl tabular-nums ${
                  is3DMode
                    ? 'bg-[#071120]/95'
                    : 'bg-[#071120]/85 backdrop-blur-md'
                }`}
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>
                  ออกจากเต็มจอ · เทิร์น {gameState.turnNumber} ·{' '}
                  {activeMerchant?.playerName ?? 'เจ้าสัว'}
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2. 100% Fullscreen Interactive Chao Phraya Board Canvas (3D Default + 2D Fallback) */}
      <div className="flex h-full w-full flex-1 overflow-hidden">
        {(() => {
          const handleSelectVertex = (vId: number) => {
            if (!activePlayerId) return;
            if (gameState.subPhase === 'setup_village') {
              void submitAyutthayaSetupVillage(
                room.id,
                players,
                activePlayerId,
                vId
              );
            } else if (gameState.subPhase === 'action_phase') {
              if (ipadBuildMode === 'village') {
                void submitAyutthayaBuildVillage(
                  room.id,
                  players,
                  activePlayerId,
                  vId
                );
                setIpadBuildMode('none');
              } else if (ipadBuildMode === 'citadel') {
                void submitAyutthayaUpgradeCitadel(
                  room.id,
                  players,
                  activePlayerId,
                  vId
                );
                setIpadBuildMode('none');
              }
            }
          };

          const handleSelectEdge = (eId: number) => {
            if (!activePlayerId) return;
            if (gameState.subPhase === 'setup_canal') {
              void submitAyutthayaSetupCanal(
                room.id,
                players,
                activePlayerId,
                eId
              );
            } else if (gameState.subPhase === 'action_phase') {
              void submitAyutthayaBuildCanal(
                room.id,
                players,
                activePlayerId,
                eId
              );
              if (gameState.freeCanalsRemaining <= 1) {
                setIpadBuildMode('none');
              }
            }
          };

          const handleSelectHex = (hexId: number) => {
            if (!activePlayerId || gameState.subPhase !== 'monsoon_move') return;
            const candidates = getMonsoonStealCandidates(
              gameState,
              activePlayerId,
              hexId
            );
            if (candidates.length > 1) {
              setPendingMonsoonHexId(hexId);
              return;
            }
            void submitAyutthayaMonsoonMove(
              room.id,
              players,
              activePlayerId,
              hexId,
              candidates[0]
            );
          };

          return is3DMode ? (
            <Ayutthaya3DIslandBoard
              gameState={gameState}
              interactionMode={interactionMode}
              validVertexIds={validVertices}
              validEdgeIds={validEdges}
              fullscreenBoard
              cameraViewMode={cameraViewMode}
              canRollDice={
                gameState.subPhase === 'roll_phase' && Boolean(activeMerchant)
              }
              onRollDice={() => {
                if (activePlayerId) {
                  void submitAyutthayaRollDice(
                    room.id,
                    players,
                    activePlayerId
                  );
                }
              }}
              focusRequestNonce={focusRequestNonce}
              isPaused={Boolean(
                inspectLandmark || pendingMonsoonHexId !== null
              )}
              onSelectVertex={handleSelectVertex}
              onSelectEdge={handleSelectEdge}
              onSelectHex={handleSelectHex}
              onInspectLandmark={setInspectLandmark}
              onWebGLError={() => setIs3DMode(false)}
            />
          ) : (
            <AyutthayaHexMapSvg
              gameState={gameState}
              interactionMode={interactionMode}
              validVertexIds={validVertices}
              validEdgeIds={validEdges}
              fullscreenBoard
              onSelectVertex={handleSelectVertex}
              onSelectEdge={handleSelectEdge}
              onSelectHex={handleSelectHex}
            />
          );
        })()}
      </div>

      {/* 3. Subtle Bottom-Left Event Ticker Pill (Tap in 3D mode to focus latest action) */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-xl">
        {is3DMode ? (
          <button
            type="button"
            onClick={() => setFocusRequestNonce((n) => n + 1)}
            className="pointer-events-auto flex max-w-full cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#071120]/95 px-3 py-1.5 text-[11px] font-semibold text-amber-100 shadow-lg hover:bg-slate-900"
            title="แตะเพื่อแพนกล้อง 3D โฟกัสจุดเหตุการณ์ล่าสุด"
          >
            <Crosshair className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">{gameState.lastEventSummaryTh}</span>
          </button>
        ) : (
          <div className="truncate rounded-xl border border-[#D4AF37]/30 bg-[#071120]/80 px-3 py-1.5 text-[11px] font-semibold text-amber-100/90 shadow-lg backdrop-blur-md">
            📢 {gameState.lastEventSummaryTh}
          </div>
        )}
      </div>

      {/* 4. 360° 3D Landmark Inspector & Monsoon Steal Victim Selection */}
      <Ayutthaya3DInspectModal
        isOpen={Boolean(inspectLandmark)}
        initialItem={inspectLandmark ?? 'citadel'}
        onClose={() => setInspectLandmark(null)}
      />

      <AyutthayaMonsoonStealModal
        isOpen={
          pendingMonsoonHexId !== null && pendingMonsoonCandidates.length > 1
        }
        onClose={() => setPendingMonsoonHexId(null)}
        gameState={gameState}
        actingPlayerId={activePlayerId}
        targetHexId={pendingMonsoonHexId}
        candidateIds={pendingMonsoonCandidates}
        onSelectVictim={(victimPlayerId) => {
          if (activePlayerId && pendingMonsoonHexId !== null) {
            void submitAyutthayaMonsoonMove(
              room.id,
              players,
              activePlayerId,
              pendingMonsoonHexId,
              victimPlayerId
            );
          }
          setPendingMonsoonHexId(null);
        }}
      />

      {/* 5. Cinematic 3D Dice, Royal Decree, and Victory Ceremony Overlays */}
      <AyutthayaCinematicOverlays
        gameState={gameState}
        canResetToLobby={Boolean(onResetToLobby)}
        onResetToLobby={onResetToLobby}
        compactDiceBanner={is3DMode}
      />
    </div>
  );
};
