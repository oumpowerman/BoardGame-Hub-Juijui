import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Box,
  Compass,
  Crosshair,
  Crown,
  Dices,
  Eye,
  EyeOff,
  Hammer,
  LogOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  SkipForward,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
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
  getTotalResourceCount,
  getValidBuildCanalEdges,
  getValidBuildVillageVertices,
  getValidSetupCanalEdges,
  getValidSetupVillageVertices,
  getValidUpgradeCitadelVertices,
} from '../../utils/ayutthayaEngine';
import {
  useBrowserFullscreen,
  useIpadViewportContext,
} from '../common/IpadFullscreenViewport';
import {
  AyutthayaBoardInteractionMode,
  AyutthayaHexMapSvg,
} from './AyutthayaHexMapSvg';
import { AyutthayaCinematicOverlays } from './AyutthayaCinematicOverlays';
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
  const [ipadBuildMode, setIpadBuildMode] = useState<
    'none' | 'canal' | 'village' | 'citadel'
  >('none');
  const { isImmersiveMode, setImmersiveMode } = useIpadViewportContext();
  const [isHudCollapsed, setIsHudCollapsed] = useState<boolean>(false);
  const effectiveHudCollapsed = isHudCollapsed || isImmersiveMode;
  const [is3DMode, setIs3DMode] = useState<boolean>(true);
  const [cameraViewMode, setCameraViewMode] =
    useState<Ayutthaya3DCameraView>('tilted');
  const [inspectLandmark, setInspectLandmark] =
    useState<Ayutthaya3DShowcaseId | null>(null);
  const [focusRequestNonce, setFocusRequestNonce] = useState<number>(0);

  const {
    isBrowserFullscreen,
    isStandalone,
    isIOSOrIpadOS,
    toggleBrowserFullscreen,
  } = useBrowserFullscreen();

  const gameState = getAyutthayaStateFromRoom(room);
  const activePlayerId = gameState.activePlayerId;
  const activeMerchant = gameState.merchants[activePlayerId];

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
      (ipadBuildMode === 'canal' || gameState.freeCanalsRemaining > 0)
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
      if (gameState.freeCanalsRemaining > 0 || ipadBuildMode === 'canal') {
        return 'place_canal';
      }
      if (ipadBuildMode === 'village') return 'place_village';
      if (ipadBuildMode === 'citadel') return 'upgrade_citadel';
    }
    return 'none';
  }, [gameState.subPhase, gameState.freeCanalsRemaining, ipadBuildMode]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden overscroll-none bg-[#071120] text-[#F5EFE0]">
      {/* 1. Translucent Minimal Floating Top HUD (Collapsible for 100% Zero-Clutter Board) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2.5">
        <AnimatePresence mode="wait">
          {!effectiveHudCollapsed ? (
            <motion.div
              key="expanded_minimal_hud"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/40 px-3.5 py-2 shadow-2xl ${
                is3DMode ? 'bg-[#071120]/95' : 'bg-[#071120]/82 backdrop-blur-md'
              }`}
            >
              {/* Left: Room Code, Turn & Active Merchant, Last Dice */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                  #{room.roomCode}
                </span>

                <div className="text-xs font-black text-white sm:text-sm">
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
                  <span className="rounded-lg border border-amber-400/60 bg-slate-950/90 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                    🎲 {gameState.lastDice[0]}+{gameState.lastDice[1]}=
                    {gameState.lastDice[0] + gameState.lastDice[1]}
                  </span>
                )}
              </div>

              {/* Center: Compact 4-Merchant Prestige Pills (Essential Data Only) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {gameState.turnOrderIds.map((pid) => {
                  const m = gameState.merchants[pid];
                  if (!m) return null;
                  const color =
                    AYUTTHAYA_MERCHANT_COLORS[
                      m.colorIndex % AYUTTHAYA_MERCHANT_COLORS.length
                    ];
                  const isTurn = gameState.activePlayerId === pid;
                  const hasLongest = gameState.longestCanalOwnerId === pid;
                  const hasLargest = gameState.largestPatrolOwnerId === pid;

                  return (
                    <div
                      key={`hud_pill_${pid}`}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs ${
                        isTurn
                          ? 'border-amber-400 bg-amber-500/20 font-black text-white ring-1 ring-amber-400/50'
                          : 'border-slate-700/80 bg-slate-900/75 font-semibold text-slate-200'
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${color.dotClass}`}
                      />
                      <span className="max-w-[82px] truncate">
                        {m.playerName}
                      </span>
                      <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-black text-amber-300">
                        ★
                        {gameState.subPhase === 'finished'
                          ? m.totalPrestige
                          : m.publicPrestige}
                      </span>
                      <span className="text-[10px] text-slate-300">
                        🃏{getTotalResourceCount(m.resources)}
                      </span>
                      {hasLongest && <span title="สายน้ำยาวสุด (+2)">🛶</span>}
                      {hasLargest && <span title="แม่ทัพเรือ (+2)">⛵</span>}
                    </div>
                  );
                })}
              </div>

              {/* Right: Quick Active Actions + Minimal System Icons */}
              <div className="flex flex-wrap items-center gap-1.5">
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
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow"
                  >
                    <Dices className="h-3.5 w-3.5" />
                    <span>ทอยเต๋า</span>
                  </button>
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
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold disabled:opacity-30 ${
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
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold disabled:opacity-30 ${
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
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold disabled:opacity-30 ${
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
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1 text-xs font-black text-slate-950"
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
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>รอบใหม่</span>
                  </button>
                )}

                {/* 3D / 2D Toggle, Camera Preset, 360° Inspector */}
                <button
                  type="button"
                  onClick={() => setIs3DMode((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-black transition ${
                    is3DMode
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                      : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
                  }`}
                  title="สลับมุมมองเกาะเมืองอยุธยา 3D / 2D"
                >
                  <Box className="h-3.5 w-3.5 text-amber-300" />
                  <span>{is3DMode ? '3D' : '2D'}</span>
                </button>
                {is3DMode && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setCameraViewMode((v) =>
                          v === 'tilted' ? 'high' : 'tilted'
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-500/40 bg-slate-900/95 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-slate-800"
                      title="สลับมุมกล้อง มุมสูง / มุมเอียง 3D"
                    >
                      <Compass className="h-3.5 w-3.5 text-amber-300" />
                      <span className="hidden md:inline">
                        {cameraViewMode === 'tilted' ? 'มุมเอียง 3D' : 'มุมสูง'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectLandmark('citadel')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-500/40 bg-slate-900/95 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-slate-800"
                      title="ส่องโมเดล 3D รอบเกาะเมืองอยุธยา 360 องศา"
                    >
                      <span>ส่อง 3D</span>
                    </button>
                  </>
                )}

                {/* Audio, Guide, Fullscreen, Hide HUD, Exit */}
                <button
                  type="button"
                  onClick={onReplayGm}
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900/90 p-1.5 text-amber-300 hover:bg-slate-800"
                  title="ทวนเสียงพากย์ GM"
                >
                  🔊
                </button>
                <button
                  type="button"
                  onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900/90 p-1.5 text-slate-200 hover:bg-slate-800"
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
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900/90 p-1.5 text-slate-200 hover:bg-slate-800"
                  title="กติกา"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                </button>
                {!isStandalone && !isIOSOrIpadOS && (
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
                )}
                <button
                  type="button"
                  onClick={() => setIsHudCollapsed(true)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/90 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-800"
                  title="ซ่อนแถบด้านบนเพื่อชมกระดาน 100%"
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
              key="collapsed_zen_hud"
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              className={`pointer-events-auto ml-auto flex w-fit items-center gap-2 rounded-2xl border border-[#D4AF37]/45 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-2xl ${
                is3DMode ? 'bg-[#071120]/95' : 'bg-[#071120]/85 backdrop-blur-md'
              }`}
            >
              <span>
                เทิร์น {gameState.turnNumber} ·{' '}
                {activeMerchant?.playerName ?? 'เจ้าสัว'}
              </span>
              {gameState.lastDice && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-amber-300">
                  🎲 {gameState.lastDice[0] + gameState.lastDice[1]}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsHudCollapsed(false);
                  setImmersiveMode(false);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-2 py-0.5 text-[11px] font-black text-slate-950"
              >
                <Eye className="h-3 w-3" />
                <span>แสดง HUD</span>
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
            if (activePlayerId && gameState.subPhase === 'monsoon_move') {
              void submitAyutthayaMonsoonMove(
                room.id,
                players,
                activePlayerId,
                hexId
              );
            }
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
              isPaused={Boolean(inspectLandmark)}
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

      {/* 4. 360° 3D Landmark Inspector Modal */}
      <Ayutthaya3DInspectModal
        isOpen={Boolean(inspectLandmark)}
        initialItem={inspectLandmark ?? 'citadel'}
        onClose={() => setInspectLandmark(null)}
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
