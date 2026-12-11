import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  Compass,
  Crosshair,
  Crown,
  Map as MapIcon,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/table/types';
import {
  AYUTTHAYA_MERCHANT_COLORS,
  AYUTTHAYA_RESOURCES,
  AyutthayaGameState,
  AyutthayaResourceId,
} from '../../data/ayutthayaData';
import {
  getMonsoonStealCandidates,
  getTotalResourceCount,
  getValidBuildCanalEdges,
  getValidBuildVillageVertices,
  getValidSetupCanalEdges,
  getValidSetupVillageVertices,
  getValidUpgradeCitadelVertices,
  PlayRoyalDecreePayload,
} from '../../utils/ayutthayaEngine';
import {
  AyutthayaBoardInteractionMode,
  AyutthayaHexMapSvg,
} from './AyutthayaHexMapSvg';
import {
  AyutthayaDecreeModal,
  AyutthayaMonsoonDiscardModal,
  AyutthayaMonsoonStealModal,
  AyutthayaTradeModal,
} from './AyutthayaTradeAndDecreeModals';
import { AyutthayaFanDeckHand } from './AyutthayaFanDeckHand';
import { AyutthayaCinematicOverlays } from './AyutthayaCinematicOverlays';
import {
  Ayutthaya3DCameraView,
  Ayutthaya3DIslandBoard,
} from './three3d/Ayutthaya3DIslandBoard';
import { Ayutthaya3DInspectModal } from './three3d/Ayutthaya3DInspectModal';
import { Ayutthaya3DShowcaseId } from './three3d/ayutthaya3DModels';

interface AyutthayaActivePlayViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  gameState: AyutthayaGameState;
  currentUid: string;
  isHost: boolean;
  onPlaceSetupVillage: (vertexId: number) => void;
  onPlaceSetupCanal: (edgeId: number) => void;
  onRollDice: () => void;
  onSubmitMonsoonDiscard: (
    discardMap: Record<AyutthayaResourceId, number>
  ) => void;
  onMoveMonsoon: (hexId: number, victimPlayerId?: string) => void;
  onBuildCanal: (edgeId: number) => void;
  onBuildVillage: (vertexId: number) => void;
  onUpgradeCitadel: (vertexId: number) => void;
  onBuyDecree: () => void;
  onPlayDecree: (
    cardInstanceId: string,
    payload: PlayRoyalDecreePayload
  ) => void;
  onExecutePortTrade: (
    giveRes: AyutthayaResourceId,
    wantRes: AyutthayaResourceId
  ) => void;
  onProposePlayerTrade: (
    giveRes: AyutthayaResourceId,
    giveAmount: number,
    wantRes: AyutthayaResourceId,
    wantAmount: number
  ) => void;
  onRespondPlayerTrade: (decision: 'accept' | 'decline' | 'cancel') => void;
  onEndTurn: () => void;
  onResetToLobby: () => void;
  onOpenRuleGuide: () => void;
}

export const AyutthayaActivePlayView: React.FC<
  AyutthayaActivePlayViewProps
> = ({
  room,
  gameState,
  currentUid,
  isHost,
  onPlaceSetupVillage,
  onPlaceSetupCanal,
  onRollDice,
  onSubmitMonsoonDiscard,
  onMoveMonsoon,
  onBuildCanal,
  onBuildVillage,
  onUpgradeCitadel,
  onBuyDecree,
  onPlayDecree,
  onExecutePortTrade,
  onProposePlayerTrade,
  onRespondPlayerTrade,
  onEndTurn,
  onResetToLobby,
  onOpenRuleGuide,
}) => {
  const [selectedBuildMode, setSelectedBuildMode] = useState<
    'none' | 'canal' | 'village' | 'citadel'
  >('none');
  const [isTradeOpen, setIsTradeOpen] = useState<boolean>(false);
  const [isDecreeOpen, setIsDecreeOpen] = useState<boolean>(false);
  const [isHandOnlyMode, setIsHandOnlyMode] = useState<boolean>(
    Boolean(room.ipadConnected)
  );
  const [is3DMode, setIs3DMode] = useState<boolean>(true);
  const [cameraViewMode, setCameraViewMode] =
    useState<Ayutthaya3DCameraView>('high');
  const [inspectLandmark, setInspectLandmark] =
    useState<Ayutthaya3DShowcaseId | null>(null);
  const [focusRequestNonce, setFocusRequestNonce] = useState<number>(0);
  const [pendingMonsoonHexId, setPendingMonsoonHexId] = useState<number | null>(
    null
  );

  useEffect(() => {
    if (room.ipadConnected) {
      setIsHandOnlyMode(true);
    }
  }, [room.ipadConnected]);

  const isMyTurn = gameState.activePlayerId === currentUid;
  const myMerchant = gameState.merchants[currentUid];
  const activeMerchant = gameState.merchants[gameState.activePlayerId];

  useEffect(() => {
    if (!isMyTurn || gameState.subPhase !== 'monsoon_move') {
      setPendingMonsoonHexId(null);
    }
    if (!isMyTurn || gameState.subPhase !== 'action_phase') {
      setSelectedBuildMode('none');
      setIsTradeOpen(false);
      setIsDecreeOpen(false);
    }
  }, [isMyTurn, gameState.subPhase, gameState.turnNumber]);

  const pendingMonsoonCandidates = useMemo(() => {
    if (pendingMonsoonHexId === null) return [];
    return getMonsoonStealCandidates(gameState, currentUid, pendingMonsoonHexId);
  }, [pendingMonsoonHexId, gameState, currentUid]);

  const validVertices = useMemo(() => {
    if (!isMyTurn) return [];
    if (gameState.subPhase === 'setup_village') {
      return getValidSetupVillageVertices(gameState);
    }
    if (gameState.subPhase === 'action_phase') {
      if (selectedBuildMode === 'village') {
        return getValidBuildVillageVertices(gameState, currentUid);
      }
      if (selectedBuildMode === 'citadel') {
        return getValidUpgradeCitadelVertices(gameState, currentUid);
      }
    }
    return [];
  }, [isMyTurn, gameState, selectedBuildMode, currentUid]);

  const validEdges = useMemo(() => {
    if (!isMyTurn) return [];
    if (gameState.subPhase === 'setup_canal') {
      return getValidSetupCanalEdges(gameState);
    }
    if (
      gameState.subPhase === 'action_phase' &&
      (selectedBuildMode === 'canal' ||
        (selectedBuildMode === 'none' && gameState.freeCanalsRemaining > 0))
    ) {
      return getValidBuildCanalEdges(gameState, currentUid);
    }
    return [];
  }, [isMyTurn, gameState, selectedBuildMode, currentUid]);

  const interactionMode: AyutthayaBoardInteractionMode = useMemo(() => {
    if (!isMyTurn) return 'none';
    if (gameState.subPhase === 'setup_village') return 'place_village';
    if (gameState.subPhase === 'setup_canal') return 'place_canal';
    if (gameState.subPhase === 'monsoon_move') return 'move_monsoon';
    if (gameState.subPhase === 'action_phase') {
      if (selectedBuildMode === 'village') return 'place_village';
      if (selectedBuildMode === 'citadel') return 'upgrade_citadel';
      if (
        selectedBuildMode === 'canal' ||
        (gameState.freeCanalsRemaining > 0 && validEdges.length > 0)
      ) {
        return 'place_canal';
      }
    }
    return 'none';
  }, [
    isMyTurn,
    gameState.subPhase,
    gameState.freeCanalsRemaining,
    selectedBuildMode,
    validEdges.length,
  ]);

  const handleSelectVertex = (vertexId: number) => {
    if (!isMyTurn) return;
    if (gameState.subPhase === 'setup_village') {
      onPlaceSetupVillage(vertexId);
      return;
    }
    if (gameState.subPhase === 'action_phase') {
      if (selectedBuildMode === 'village') {
        onBuildVillage(vertexId);
        setSelectedBuildMode('none');
      } else if (selectedBuildMode === 'citadel') {
        onUpgradeCitadel(vertexId);
        setSelectedBuildMode('none');
      }
    }
  };

  const handleSelectEdge = (edgeId: number) => {
    if (!isMyTurn) return;
    if (gameState.subPhase === 'setup_canal') {
      onPlaceSetupCanal(edgeId);
      return;
    }
    if (gameState.subPhase === 'action_phase') {
      onBuildCanal(edgeId);
      if (gameState.freeCanalsRemaining <= 1) {
        setSelectedBuildMode('none');
      }
    }
  };

  const handleSelectMonsoonHex = (hexId: number) => {
    if (!isMyTurn || gameState.subPhase !== 'monsoon_move') return;
    const candidates = getMonsoonStealCandidates(gameState, currentUid, hexId);
    if (candidates.length > 1) {
      setPendingMonsoonHexId(hexId);
      return;
    }
    onMoveMonsoon(hexId, candidates[0]);
  };

  const myNeedsMonsoonDiscard =
    gameState.subPhase === 'monsoon_discard' &&
    (myMerchant?.pendingDiscardCount ?? 0) > 0;

  return (
    <div className="space-y-3 pb-6">
      {/* 1. Victory Banner when someone reaches 10 Prestige Points */}
      {gameState.subPhase === 'finished' && (
        <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-950/90 via-amber-900/80 to-amber-950/90 p-4 text-center shadow-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-1 text-xs font-extrabold text-amber-200">
            <Crown className="h-4 w-4" />
            <span>เจ้าสัวเอกแห่งอโยธยา (AYUTTHAYA GRAND MERCHANT LORD)</span>
          </div>
          <h2 className="mt-2 text-xl font-black text-white sm:text-2xl">
            🏆 ขอสดุดี &ldquo;{gameState.winnerName}&rdquo; ผู้พิชิตการค้าแห่งลุ่มน้ำเจ้าพระยา!
          </h2>
          <p className="mt-1 text-xs text-amber-100/90">
            {gameState.lastEventSummaryTh}
          </p>
          {isHost && (
            <button
              type="button"
              onClick={onResetToLobby}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 shadow hover:bg-amber-300"
            >
              <RotateCcw className="h-4 w-4" />
              <span>กลับสู่ท่าเรือล็อบบี้เพื่อเปิดศึกใหม่</span>
            </button>
          )}
        </div>
      )}

      {/* 2. Top Merchant Lord Scorecards (4 Players HUD) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {gameState.turnOrderIds.map((pid) => {
          const m = gameState.merchants[pid];
          if (!m) return null;
          const color =
            AYUTTHAYA_MERCHANT_COLORS[
              m.colorIndex % AYUTTHAYA_MERCHANT_COLORS.length
            ];
          const isTurn = gameState.activePlayerId === pid;
          const isMe = pid === currentUid;
          const totalCards = getTotalResourceCount(m.resources);
          const unplayedDecrees = m.decreeHand.filter(
            (c) => !c.played && c.type !== 'heritage_temple'
          ).length;
          const hasLongestCanal = gameState.longestCanalOwnerId === pid;
          const hasLargestPatrol = gameState.largestPatrolOwnerId === pid;

          return (
            <div
              key={pid}
              className={`rounded-2xl border p-2.5 ${
                isTurn
                  ? 'border-amber-400 bg-slate-900/95 ring-2 ring-amber-400/40'
                  : 'border-slate-800 bg-slate-900/75'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full ${color.dotClass}`}
                  />
                  <span className="truncate text-xs font-black text-white">
                    {m.playerName}
                    {isMe ? ' (คุณ)' : ''}
                  </span>
                </div>
                <span className="shrink-0 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-xs font-black text-amber-300">
                  ★{' '}
                  {isMe || gameState.subPhase === 'finished'
                    ? m.totalPrestige
                    : m.publicPrestige}
                  /{gameState.targetPrestige}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                <span>🃏 สินค้า {totalCards}</span>
                <span>· 📜 สารตรา {unplayedDecrees}</span>
                <span>· 🛶 คลอง {m.longestCanalLength}</span>
                <span>· ⛵ ลาดตระเวน {m.playedPatrolCount}</span>
              </div>

              {(hasLongestCanal || hasLargestPatrol) && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {hasLongestCanal && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      🛶 เจ้าแห่งเส้นทางน้ำ (+2)
                    </span>
                  )}
                  {hasLargestPatrol && (
                    <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                      ⛵ แม่ทัพใหญ่กรุงศรีฯ (+2)
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 3. Turn & Phase Status Banner + Dice Result */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border border-[#D4AF37]/40 bg-[#132542]/95 px-3.5 py-2.5 text-xs text-[#F5EFE0] shadow">
        <div className="min-w-0 w-full sm:w-auto sm:flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-amber-500 px-2 py-0.5 text-[11px] font-black text-slate-950">
              {gameState.subPhase === 'setup_village' && 'ช่วงก่อตั้งเรือนแพ'}
              {gameState.subPhase === 'setup_canal' && 'ช่วงขุดคลองเริ่มต้น'}
              {gameState.subPhase === 'roll_phase' &&
                `เทิร์นที่ ${gameState.turnNumber} · รอทอยลูกเต๋า`}
              {gameState.subPhase === 'monsoon_discard' &&
                'พายุน้ำหลาก! สละทรัพยากรครึ่งหนึ่ง'}
              {gameState.subPhase === 'monsoon_move' &&
                'เลือกช่องย้ายพายุน้ำหลาก (🌊)'}
              {gameState.subPhase === 'action_phase' &&
                `เทิร์นที่ ${gameState.turnNumber} · ช่วงค้าขายและก่อสร้าง`}
              {gameState.subPhase === 'finished' && 'จบศึกการค้าอโยธยา'}
            </span>
            <span className="font-bold text-amber-200">
              ตาของ: {activeMerchant?.playerName ?? 'เจ้าสัว'}
              {isMyTurn ? ' (ตาของคุณ!)' : ''}
            </span>
            {gameState.freeCanalsRemaining > 0 && isMyTurn && (
              <span className="rounded-lg bg-emerald-500 px-2 py-0.5 text-[11px] font-black text-slate-950">
                ⛏️ มีสิทธิ์วางคลองลัดฟรีอีก {gameState.freeCanalsRemaining} เส้น!
              </span>
            )}
          </div>
          {is3DMode && (!isHandOnlyMode || interactionMode !== 'none') ? (
            <button
              type="button"
              onClick={() => setFocusRequestNonce((n) => n + 1)}
              className="mt-1 inline-flex max-w-full cursor-pointer items-center gap-1 text-left text-[11px] font-semibold text-amber-200 hover:text-amber-100"
              title="แตะเพื่อแพนกล้อง 3D โฟกัสจุดเหตุการณ์ล่าสุด"
            >
              <Crosshair className="h-3 w-3 shrink-0 text-amber-400" />
              <span className="truncate">{gameState.lastEventSummaryTh}</span>
            </button>
          ) : (
            <p className="mt-1 truncate text-[11px] text-amber-100/85">
              📢 {gameState.lastEventSummaryTh}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0">
          {gameState.lastDice && (
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-slate-950/90 px-2.5 py-1.5 font-mono text-xs font-black text-amber-300">
              <span>🎲 {gameState.lastDice[0]}</span>
              <span>+</span>
              <span>{gameState.lastDice[1]}</span>
              <span>=</span>
              <span className="text-sm text-white">
                {gameState.lastDice[0] + gameState.lastDice[1]}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setIsHandOnlyMode((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
              isHandOnlyMode
                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:bg-slate-800'
            }`}
            title="สลับโหมดถือไพ่คู่จอ iPad (ซ่อนแผนที่บนมือถือ)"
          >
            {isHandOnlyMode ? (
              <>
                <MapIcon className="h-3.5 w-3.5 text-amber-300" />
                <span>เปิดแผนที่</span>
              </>
            ) : (
              <>
                <Smartphone className="h-3.5 w-3.5 text-amber-300" />
                <span>โหมดเฉพาะไพ่</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenRuleGuide}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-500/40 bg-slate-900/90 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-slate-800"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">คู่มือ</span>
          </button>
        </div>
      </div>

      {/* 4. Incoming Player Trade Offer Banner */}
      {gameState.pendingTradeOffer && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/60 bg-emerald-950/80 p-3 text-xs text-emerald-100 shadow-lg">
          <div>
            <strong>
              🤝 ข้อเสนอการค้าจาก {gameState.pendingTradeOffer.fromPlayerName}:
            </strong>{' '}
            มอบ{' '}
            <span className="font-bold text-amber-300">
              {AYUTTHAYA_RESOURCES[gameState.pendingTradeOffer.giveResource].emoji}{' '}
              {AYUTTHAYA_RESOURCES[gameState.pendingTradeOffer.giveResource].nameTh}{' '}
              {gameState.pendingTradeOffer.giveAmount} ใบ
            </span>{' '}
            แลกกับ{' '}
            <span className="font-bold text-emerald-300">
              {AYUTTHAYA_RESOURCES[gameState.pendingTradeOffer.wantResource].emoji}{' '}
              {AYUTTHAYA_RESOURCES[gameState.pendingTradeOffer.wantResource].nameTh}{' '}
              {gameState.pendingTradeOffer.wantAmount} ใบ
            </span>
          </div>

          <div className="flex items-center gap-2">
            {gameState.pendingTradeOffer.fromPlayerId === currentUid ? (
              <button
                type="button"
                onClick={() => onRespondPlayerTrade('cancel')}
                className="rounded-xl bg-rose-600 px-3 py-1.5 font-bold text-white"
              >
                ยกเลิกข้อเสนอ
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={
                    (myMerchant?.resources[
                      gameState.pendingTradeOffer.wantResource
                    ] ?? 0) < gameState.pendingTradeOffer.wantAmount
                  }
                  onClick={() => onRespondPlayerTrade('accept')}
                  className="rounded-xl bg-emerald-500 px-3 py-1.5 font-extrabold text-slate-950 disabled:opacity-40"
                >
                  ตอบรับการค้า
                </button>
                <button
                  type="button"
                  onClick={() => onRespondPlayerTrade('decline')}
                  className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-1.5 font-bold text-slate-200"
                >
                  ปฏิเสธ
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 5. Interactive Chao Phraya Map (3D Default + 2D Toggle) OR Hand-Only Companion Banner */}
      {!isHandOnlyMode || interactionMode !== 'none' ? (
        <div className="space-y-2">
          {/* Compact 3D / 2D, Camera Angle & 360° Inspector Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/35 bg-[#0B172A]/95 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIs3DMode((v) => !v)}
                className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition ${
                  is3DMode
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
                title="สลับแผนที่เกาะเมืองอยุธยา 3D / 2D"
              >
                <Box className="h-4 w-4 text-amber-300" />
                <span>{is3DMode ? 'กระดาน 3D' : 'กระดาน 2D'}</span>
              </button>

              {is3DMode && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setCameraViewMode((v) =>
                        v === 'high' ? 'tilted' : 'high'
                      )
                    }
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/40 bg-slate-900 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-slate-800"
                    title="สลับมุมกล้อง มุมสูงวางง่าย / มุมเอียง 3D"
                  >
                    <Compass className="h-4 w-4 text-amber-300" />
                    <span>
                      {cameraViewMode === 'high' ? 'มุมสูง' : 'มุมเอียง 3D'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInspectLandmark('village')}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-amber-500/40 bg-slate-900 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-slate-800"
                    title="ส่องโมเดล 3D รอบเกาะ 360 องศา"
                  >
                    <span>ส่อง 3D</span>
                  </button>
                </>
              )}
            </div>

            {selectedBuildMode !== 'none' && (
              <button
                type="button"
                onClick={() => setSelectedBuildMode('none')}
                className="min-h-[40px] cursor-pointer rounded-xl border border-rose-500/50 bg-rose-950/70 px-3 py-1.5 text-xs font-bold text-rose-200"
              >
                ยกเลิกการวาง
              </button>
            )}
          </div>

          {isHandOnlyMode && interactionMode !== 'none' && (
            <div className="flex items-center justify-between rounded-xl border border-amber-400/50 bg-amber-950/60 px-3 py-1.5 text-xs text-amber-200">
              <span>
                👆 เลือกจุดวางบนแผนที่ด้านล่าง หรือแตะบนจอกลาง iPad ได้เลย
              </span>
            </div>
          )}

          {is3DMode ? (
            <Ayutthaya3DIslandBoard
              gameState={gameState}
              interactionMode={interactionMode}
              validVertexIds={validVertices}
              validEdgeIds={validEdges}
              cameraViewMode={cameraViewMode}
              canRollDice={isMyTurn && gameState.subPhase === 'roll_phase'}
              onRollDice={onRollDice}
              focusRequestNonce={focusRequestNonce}
              isPaused={Boolean(
                inspectLandmark ||
                  isTradeOpen ||
                  isDecreeOpen ||
                  myNeedsMonsoonDiscard ||
                  pendingMonsoonHexId !== null
              )}
              onSelectVertex={handleSelectVertex}
              onSelectEdge={handleSelectEdge}
              onSelectHex={handleSelectMonsoonHex}
              onInspectLandmark={setInspectLandmark}
              onWebGLError={() => setIs3DMode(false)}
            />
          ) : (
            <AyutthayaHexMapSvg
              gameState={gameState}
              interactionMode={interactionMode}
              validVertexIds={validVertices}
              validEdgeIds={validEdges}
              onSelectVertex={handleSelectVertex}
              onSelectEdge={handleSelectEdge}
              onSelectHex={handleSelectMonsoonHex}
            />
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-[#0B172A]/90 px-3.5 py-2.5 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>โหมดมือถือคู่จอกลาง iPad:</strong>{' '}
              ซ่อนแผนที่เพื่อแสดงพัดไพ่ทรัพยากร การ์ดสารตรา และสถานะของคุณ
              (เมื่อกดก่อสร้าง แผนที่จะเปิดให้จิ้มจุดวางอัตโนมัติ)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsHandOnlyMode(false)}
            className="shrink-0 cursor-pointer rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-1 font-bold text-amber-200 hover:bg-amber-500/30"
          >
            🗺️ ดูแผนที่บนมือถือ
          </button>
        </div>
      )}

      {/* 6. Framer Motion Fan-Deck Resource Hand & Action Command Bar */}
      {myMerchant && (
        <AyutthayaFanDeckHand
          gameState={gameState}
          myMerchant={myMerchant}
          currentUid={currentUid}
          isMyTurn={isMyTurn}
          selectedBuildMode={selectedBuildMode}
          setSelectedBuildMode={setSelectedBuildMode}
          onRollDice={onRollDice}
          onOpenTradeModal={() => setIsTradeOpen(true)}
          onOpenDecreeModal={() => setIsDecreeOpen(true)}
          onEndTurn={onEndTurn}
        />
      )}

      {/* 7. Chronicle Log (บันทึกพงศาวดารการค้าอโยธยา) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3 text-xs">
        <div className="mb-1.5 font-bold text-amber-300">
          📜 บันทึกจดหมายเหตุการค้าอโยธยา:
        </div>
        <div className="max-h-28 space-y-1 overflow-y-auto text-[11px] text-slate-300">
          {[...gameState.actionLog].reverse().map((entry, idx) => (
            <div
              key={`log_${idx}`}
              className="border-b border-slate-900 pb-1 last:border-none"
            >
              {entry}
            </div>
          ))}
        </div>
      </div>

      {/* Modals & Cinematic Framer Motion Overlays */}
      <AyutthayaTradeModal
        isOpen={isTradeOpen}
        onClose={() => setIsTradeOpen(false)}
        gameState={gameState}
        currentPlayerId={currentUid}
        onExecutePortTrade={onExecutePortTrade}
        onProposePlayerTrade={onProposePlayerTrade}
      />

      <AyutthayaDecreeModal
        isOpen={isDecreeOpen}
        onClose={() => setIsDecreeOpen(false)}
        gameState={gameState}
        currentPlayerId={currentUid}
        isMyActionTurn={isMyTurn && gameState.subPhase === 'action_phase'}
        onBuyDecree={onBuyDecree}
        onPlayDecree={onPlayDecree}
      />

      <AyutthayaMonsoonDiscardModal
        isOpen={myNeedsMonsoonDiscard}
        gameState={gameState}
        currentPlayerId={currentUid}
        onSubmitDiscard={onSubmitMonsoonDiscard}
      />

      <AyutthayaMonsoonStealModal
        isOpen={pendingMonsoonHexId !== null && pendingMonsoonCandidates.length > 1}
        onClose={() => setPendingMonsoonHexId(null)}
        gameState={gameState}
        actingPlayerId={currentUid}
        targetHexId={pendingMonsoonHexId}
        candidateIds={pendingMonsoonCandidates}
        onSelectVictim={(victimPlayerId) => {
          if (pendingMonsoonHexId !== null) {
            onMoveMonsoon(pendingMonsoonHexId, victimPlayerId);
          }
          setPendingMonsoonHexId(null);
        }}
      />

      <Ayutthaya3DInspectModal
        isOpen={Boolean(inspectLandmark)}
        initialItem={inspectLandmark ?? 'village'}
        onClose={() => setInspectLandmark(null)}
      />

      <AyutthayaCinematicOverlays
        gameState={gameState}
        canResetToLobby={isHost}
        onResetToLobby={onResetToLobby}
        compactDiceBanner={
          is3DMode && (!isHandOnlyMode || interactionMode !== 'none')
        }
      />
    </div>
  );
};
