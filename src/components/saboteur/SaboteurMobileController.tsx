import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Coins,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Hammer,
  Layers,
  Lock,
  Maximize2,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Tablet,
} from 'lucide-react';
import {
  FirestorePlayer,
  FirestoreRoom,
  SabActionPayload,
  syncSaboteurDraftSelection,
} from '../../firebase/tableService';
import {
  SABOTEUR_ROLES,
  SabRoleId,
  SabToolType,
  getSabCardDef,
  getSabToolLabel,
} from '../../data/saboteurCards';
import {
  SabBoardMap,
  SabPlacedTile,
  getValidPlacementsForCard,
} from '../../utils/saboteurEngine';
import { SaboteurMineBoard } from './SaboteurMineBoard';
import { SaboteurHandGrid } from './SaboteurHandGrid';
import {
  SaboteurCinematicCutscenes,
  SaboteurDwarfMissionCardBox,
} from './SaboteurFamilyAndCutscenes';
import {
  Mobile3DCameraView,
  SaboteurMobile3DMineBoard,
} from './three3d/SaboteurMobile3DMineBoard';
import { isSaboteurPathCardLocked } from '../../utils/saboteurRoleConfig';
import { SaboteurMobileActionPanel } from './SaboteurMobileActionPanel';
import { SaboteurMobileModals } from './SaboteurMobileModals';
import {
  SaboteurActiveTurnEdgeGlow,
  SaboteurBlockedStatusBanner,
  SaboteurRoleSwappedAlertModal,
} from './SaboteurMobileTurnOverlays';

export interface PrivateRevealInfo {
  kind: 'map' | 'inspect' | 'swap_hats';
  title: string;
  detail: string;
  isGold?: boolean;
  roleId?: SabRoleId;
}

interface SaboteurMobileControllerProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  myPlayer: FirestorePlayer | undefined;
  isBusy: boolean;
  onPlayPath: (
    cardId: string,
    x: number,
    y: number,
    rotated: boolean
  ) => Promise<void>;
  onPlayAction: (
    cardId: string,
    payload: SabActionPayload
  ) => Promise<PrivateRevealInfo | undefined>;
  onDiscardCards: (
    cardIds: string[],
    repairTool?: SabToolType
  ) => Promise<void>;
}

export const SaboteurMobileController: React.FC<
  SaboteurMobileControllerProps
> = ({
  room,
  players,
  myPlayer,
  isBusy,
  onPlayPath,
  onPlayAction,
  onDiscardCards,
}) => {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [rotated, setRotated] = useState<boolean>(false);
  const [isPeekingRole, setIsPeekingRole] = useState<boolean>(false);
  const [discardMode, setDiscardMode] = useState<boolean>(false);
  const [discardSelectedIds, setDiscardSelectedIds] = useState<string[]>([]);
  const [repairToolChoice, setRepairToolChoice] = useState<SabToolType | null>(
    null
  );
  const [isFullMapOpen, setIsFullMapOpen] = useState<boolean>(false);
  const [cardOnlyMode, setCardOnlyMode] = useState<boolean>(
    Boolean(room.sabIpadConnected)
  );
  const [is3DMineMode, setIs3DMineMode] = useState<boolean>(true);
  const [cameraViewMode, setCameraViewMode] =
    useState<Mobile3DCameraView>('high');
  const [inspectedBoardTile, setInspectedBoardTile] = useState<{
    tile: SabPlacedTile;
    coordKey: string;
  } | null>(null);
  const [privateReveal, setPrivateReveal] = useState<PrivateRevealInfo | null>(
    null
  );
  const [isHandCardInspecting, setIsHandCardInspecting] =
    useState<boolean>(false);

  const isMyTurn =
    room.status === 'saboteur_playing' &&
    Boolean(myPlayer) &&
    room.sabCurrentPlayerId === myPlayer?.id;

  const activePlayer = players.find((p) => p.id === room.sabCurrentPlayerId);
  const hand = myPlayer?.sabHand || [];
  const brokenTools = myPlayer?.sabBrokenTools || [];
  const isJailed = Boolean(myPlayer?.sabJailed);
  const isBlockedFromPath = isJailed || brokenTools.length > 0;
  const board: SabBoardMap = room.sabBoard || {};
  const myGold =
    room.sabGoldScores?.[myPlayer?.id || ''] ?? myPlayer?.sabGold ?? 0;

  const selectedDef = selectedCardId ? getSabCardDef(selectedCardId) : null;
  const isSelectedPath = selectedDef?.kind === 'path';
  const isSelectedAction = selectedDef?.kind === 'action';

  const validPathCoords = useMemo(() => {
    if (
      !isMyTurn ||
      !selectedCardId ||
      !isSelectedPath ||
      isBlockedFromPath ||
      discardMode
    ) {
      return [];
    }
    return getValidPlacementsForCard(board, selectedCardId, rotated);
  }, [
    isMyTurn,
    selectedCardId,
    isSelectedPath,
    isBlockedFromPath,
    discardMode,
    board,
    rotated,
  ]);

  const isRockfallTargeting =
    isMyTurn &&
    !discardMode &&
    isSelectedAction &&
    selectedDef.actionType === 'rockfall';

  const isMapTargeting =
    isMyTurn &&
    !discardMode &&
    isSelectedAction &&
    selectedDef.actionType === 'map';

  const roleMeta = myPlayer?.role
    ? SABOTEUR_ROLES[myPlayer.role as SabRoleId]
    : null;

  const inspectedEntries = Object.entries(myPlayer?.sabInspectedRoles || {});

  const clearSelection = (options?: { skipServerSync?: boolean }) => {
    setSelectedCardId(null);
    setRotated(false);
    setDiscardMode(false);
    setDiscardSelectedIds([]);
    setRepairToolChoice(null);
    if (!options?.skipServerSync && myPlayer && isMyTurn) {
      void syncSaboteurDraftSelection(room.id, myPlayer.id, null).catch(
        () => undefined
      );
    }
  };

  // Clear local hand selection whenever turn or round changes
  useEffect(() => {
    setSelectedCardId(null);
    setRotated(false);
    setDiscardMode(false);
    setDiscardSelectedIds([]);
    setRepairToolChoice(null);
  }, [room.sabCurrentPlayerId, room.sabRoundNumber, room.sabTurnIndex]);

  // Safety guard: never keep a path card selected if player becomes blocked
  useEffect(() => {
    if (isBlockedFromPath && !discardMode && isSelectedPath) {
      setSelectedCardId(null);
      setRotated(false);
    }
  }, [isBlockedFromPath, discardMode, isSelectedPath]);

  // Reflect 180° rotation toggled from the iPad screen back onto the Mobile preview
  useEffect(() => {
    const draft = room.sabDraftSelection;
    if (!myPlayer || !isMyTurn || !draft) return;
    if (
      draft.playerId === myPlayer.id &&
      draft.roundNumber === (room.sabRoundNumber || 1) &&
      draft.turnIndex === (room.sabTurnIndex ?? 0) &&
      selectedCardId === draft.cardId
    ) {
      setRotated(Boolean(draft.rotated));
    }
  }, [
    room.sabDraftSelection,
    room.sabRoundNumber,
    room.sabTurnIndex,
    myPlayer,
    isMyTurn,
    selectedCardId,
  ]);

  const handleToggleRotate = () => {
    const nextRotated = !rotated;
    setRotated(nextRotated);
    if (
      myPlayer &&
      isMyTurn &&
      !discardMode &&
      selectedCardId &&
      isSelectedPath
    ) {
      const existingPreview =
        room.sabDraftSelection?.cardId === selectedCardId
          ? room.sabDraftSelection.previewCoord ?? null
          : null;
      void syncSaboteurDraftSelection(room.id, myPlayer.id, {
        cardId: selectedCardId,
        rotated: nextRotated,
        previewCoord: existingPreview,
      }).catch(() => undefined);
    }
  };

  const handleCardTap = (cardId: string) => {
    if (!isMyTurn || isBusy || !myPlayer) return;

    if (discardMode) {
      setDiscardSelectedIds((prev) => {
        if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
        if (prev.length >= 3) return prev;
        return [...prev, cardId];
      });
      return;
    }

    const def = getSabCardDef(cardId);
    if (isSaboteurPathCardLocked(def?.kind, isBlockedFromPath, discardMode)) {
      return;
    }

    if (selectedCardId === cardId) {
      setSelectedCardId(null);
      setRotated(false);
      void syncSaboteurDraftSelection(room.id, myPlayer.id, null).catch(
        () => undefined
      );
    } else {
      setSelectedCardId(cardId);
      setRotated(false);
      const isBoardTargetable =
        def?.kind === 'path' ||
        (def?.kind === 'action' && def.actionType === 'rockfall');
      void syncSaboteurDraftSelection(
        room.id,
        myPlayer.id,
        isBoardTargetable ? { cardId, rotated: false, previewCoord: null } : null
      ).catch(() => undefined);
    }
  };

  const handlePlaceTile = async (x: number, y: number) => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    await onPlayPath(selectedCardId, x, y, rotated);
    clearSelection({ skipServerSync: true });
    setIsFullMapOpen(false);
  };

  const handleRockfallCoord = async (x: number, y: number) => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    await onPlayAction(selectedCardId, { targetCoord: { x, y } });
    clearSelection({ skipServerSync: true });
    setIsFullMapOpen(false);
  };

  const handleMapGoalSlot = async (slotIndex: number) => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    const res = await onPlayAction(selectedCardId, { goalSlotIndex: slotIndex });
    clearSelection({ skipServerSync: true });
    setIsFullMapOpen(false);
    if (res) setPrivateReveal(res);
  };

  const handlePlayerTargetAction = async (
    targetPlayerId: string,
    toolToFix?: SabToolType
  ) => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    const res = await onPlayAction(selectedCardId, {
      targetPlayerId,
      ...(toolToFix ? { toolToFix } : {}),
    });
    clearSelection({ skipServerSync: true });
    if (res) setPrivateReveal(res);
  };

  const handleSelfTheft = async () => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    await onPlayAction(selectedCardId, {});
    clearSelection({ skipServerSync: true });
  };

  const handleConfirmDiscard = async () => {
    if (!isMyTurn || isBusy || discardSelectedIds.length === 0) return;
    await onDiscardCards(discardSelectedIds, repairToolChoice ?? undefined);
    clearSelection({ skipServerSync: true });
  };

  const renderToolIcon = (tool: SabToolType) => {
    if (tool === 'pickaxe') return <Hammer className="w-3.5 h-3.5" />;
    if (tool === 'lantern') return <Flame className="w-3.5 h-3.5" />;
    return <Sparkles className="w-3.5 h-3.5" />;
  };

  const isOverlay3DActive = Boolean(
    inspectedBoardTile ||
      isFullMapOpen ||
      privateReveal ||
      isHandCardInspecting
  );

  return (
    <div className="space-y-3 pb-6 min-w-0">
      {/* Golden Glowing Screen Frame when it's your active turn */}
      <SaboteurActiveTurnEdgeGlow isMyTurn={isMyTurn} />

      {/* Turn & Status Strip */}
      <div
        className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
          isMyTurn
            ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
            : 'bg-stone-900/90 border-stone-800'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isMyTurn ? 'bg-amber-400' : 'bg-stone-500'
              }`}
            />
            <span className="text-sm font-black text-white truncate">
              {isMyTurn
                ? 'ถึงเทิร์นของคุณแล้ว!'
                : `รอเทิร์น: ${activePlayer?.name || '...'}`}
            </span>
          </div>
          <div className="text-[11px] text-stone-400 mt-0.5 tabular-nums flex items-center gap-3">
            <span>
              รอบ {room.sabRoundNumber || 1}/{room.sabTotalRounds || 3}
            </span>
            <span className="inline-flex items-center gap-1">
              <Layers className="w-3 h-3 text-amber-400" />
              กองจั่ว {room.sabDeck?.length ?? 0}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIs3DMineMode((v) => !v)}
            className={`min-h-[38px] px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              is3DMineMode
                ? 'bg-amber-400 text-stone-950 border-amber-300 shadow'
                : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700'
            }`}
            title="สลับโหมดแสดงผลเหมืองและการ์ด 3D / 2D"
          >
            <Box className="w-3.5 h-3.5" />
            {is3DMineMode ? '3D' : '2D'}
          </button>
          <button
            type="button"
            onClick={() => setCardOnlyMode((v) => !v)}
            className={`min-h-[38px] px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer whitespace-nowrap ${
              cardOnlyMode
                ? 'bg-amber-500/25 text-amber-200 border-amber-400/70'
                : 'bg-stone-800 hover:bg-stone-700 text-amber-200 border-stone-700'
            }`}
            title="ซ่อนแผนที่ย่อบนมือถือเมื่อดูแผนที่เหมืองจากจอ iPad กลางโต๊ะ"
          >
            {cardOnlyMode ? '🃏 เฉพาะไพ่' : '🗺️ แผนที่'}
          </button>
          <span className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-black tabular-nums">
            <Coins className="w-3.5 h-3.5" />
            {myGold}
          </span>
        </div>
      </div>

      {/* Hold-to-Peek Secret Role + My Status Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onPointerDown={() => setIsPeekingRole(true)}
          onPointerUp={() => setIsPeekingRole(false)}
          onPointerLeave={() => setIsPeekingRole(false)}
          onPointerCancel={() => setIsPeekingRole(false)}
          className={`p-3 min-h-[56px] rounded-2xl border text-left select-none cursor-pointer flex items-center justify-between gap-2 ${
            isPeekingRole && roleMeta
              ? `bg-gradient-to-r ${roleMeta.bgGradient} ${roleMeta.borderColor}`
              : 'bg-stone-900 border-stone-800 hover:border-amber-600/50'
          }`}
        >
          {isPeekingRole && roleMeta ? (
            <div className="min-w-0">
              <div className="text-xs font-black text-white flex items-center gap-1.5">
                <span>{roleMeta.emoji}</span>
                <span className="truncate">{roleMeta.nameTh}</span>
              </div>
              <p className="text-[11px] text-stone-200 line-clamp-2 mt-0.5">
                {roleMeta.shortGoal}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 text-stone-300">
              <EyeOff className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs font-black text-amber-200">
                  กดค้างแอบดูบทบาทลับ
                </div>
                <div className="text-[10px] text-stone-400">
                  {inspectedEntries.length > 0
                    ? `ส่องบทเพื่อนไว้ ${inspectedEntries.length} คน`
                    : 'ซ่อนไว้อัตโนมัติเมื่อปล่อยนิ้ว'}
                </div>
              </div>
            </div>
          )}
          <Eye className="w-4 h-4 text-stone-400 shrink-0" />
        </button>

        {/* My Tools / Jail / Theft Status */}
        <div className="p-3 rounded-2xl bg-stone-900 border border-stone-800 flex flex-wrap items-center gap-1.5">
          {brokenTools.length === 0 && !isJailed && !myPlayer?.sabHasTheft ? (
            <span className="text-xs font-bold text-emerald-400">
              ✓ อุปกรณ์ครบพร้อมขุดอุโมงค์
            </span>
          ) : (
            <>
              {brokenTools.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-950 border border-rose-600/70 text-rose-200 text-[11px] font-bold"
                >
                  {renderToolIcon(t)}
                  {getSabToolLabel(t)}พัง
                </span>
              ))}
              {isJailed && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-700 text-white text-[11px] font-black">
                  <Lock className="w-3 h-3" /> ติดกรงขัง!
                </span>
              )}
              {myPlayer?.sabHasTheft && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-900/80 border border-amber-500 text-amber-200 text-[11px] font-bold">
                  <ShoppingBag className="w-3 h-3" /> มีการ์ดขโมยทอง
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Private Inspected Roles Note (when peeking role) */}
      {isPeekingRole && inspectedEntries.length > 0 && (
        <div className="p-3 rounded-2xl bg-indigo-950/70 border border-indigo-500/50 space-y-1">
          <div className="text-[11px] font-black text-indigo-300">
            บันทึกการส่องบทบาทลับ (เฉพาะเครื่องคุณ):
          </div>
          {inspectedEntries.map(([pid, roleId]) => {
            const target = players.find((p) => p.id === pid);
            const r = SABOTEUR_ROLES[roleId as SabRoleId];
            return (
              <div key={pid} className="text-xs text-white font-bold">
                • {target?.name || 'ผู้เล่น'}:{' '}
                {r ? `${r.emoji} ${r.nameTh}` : roleId}
              </div>
            );
          })}
        </div>
      )}

      {/* Last Event Banner */}
      {room.sabLastEvent && (
        <div className="px-3.5 py-2 rounded-xl bg-stone-900/90 border border-amber-900/40 text-xs font-semibold text-amber-100/90 truncate">
          {room.sabLastEvent.summaryTh}
        </div>
      )}

      {/* High-Contrast Blocked / Cursed / Jailed Status Lock Banner */}
      <SaboteurBlockedStatusBanner
        isBlockedFromPath={isBlockedFromPath}
        isJailed={isJailed}
        brokenTools={brokenTools}
        isMyTurn={isMyTurn}
        discardMode={discardMode}
        onEnterDiscardMode={() => {
          setSelectedCardId(null);
          setDiscardMode(true);
          setDiscardSelectedIds([]);
          setRepairToolChoice(null);
          if (myPlayer && isMyTurn) {
            void syncSaboteurDraftSelection(room.id, myPlayer.id, null).catch(
              () => undefined
            );
          }
        }}
      />

      {/* Synced iPad Placement Status Strip */}
      {isMyTurn &&
        !discardMode &&
        room.sabIpadConnected &&
        ((isSelectedPath && !isBlockedFromPath) ||
          isRockfallTargeting ||
          isMapTargeting) && (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/60 border border-amber-500/45 text-xs font-bold text-amber-100 flex items-center gap-2">
            <Tablet className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {isMapTargeting
                ? 'แผนที่ลับ (ส่วนตัว): แตะการ์ดเป้าหมายบนมือถือเพื่อแอบส่อง — ไม่แสดงผลบนจอ iPad'
                : room.sabDraftSelection?.playerId === myPlayer?.id &&
                  room.sabDraftSelection?.cardId === selectedCardId &&
                  room.sabDraftSelection?.previewCoord
                ? `กำลังพรีวิวที่ช่อง (${room.sabDraftSelection.previewCoord.x}, ${room.sabDraftSelection.previewCoord.y}) บน iPad — กดยืนยันบน iPad หรือแตะวางจากมือถือได้เลย`
                : 'ซิงก์การ์ดขึ้นจอ iPad แล้ว — แตะช่องเรืองแสงบน iPad เพื่อพรีวิวก่อนกดยืนยัน (หมุน 180° ได้ทั้งสองเครื่อง)'}
            </span>
          </div>
        )}

      {/* Interactive Mine Map Section */}
      {(!cardOnlyMode ||
        (isSelectedPath && !discardMode) ||
        isRockfallTargeting ||
        isMapTargeting) && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-amber-300 min-w-0">
              {isSelectedPath && !discardMode
                ? isBlockedFromPath
                  ? 'คุณวางอุโมงค์ไม่ได้ (ติดกรงหรืออุปกรณ์พัง)'
                  : `แตะช่องสีทองบนแผนที่เพื่อวาง (${validPathCoords.length} จุด)`
                : isRockfallTargeting
                ? 'แตะช่องอุโมงค์สีส้มเพื่อทิ้งหินถล่ม!'
                : isMapTargeting
                ? 'แตะการ์ดเป้าหมาย (?) เพื่อแอบส่อง!'
                : room.sabIpadConnected
                ? `แผนที่เหมือง ${is3DMineMode ? '3D ' : ''}(ซิงก์ตรงกับ iPad)`
                : `กระดานเหมือง ${is3DMineMode ? '3D ' : ''}9 × 5`}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isSelectedPath && !discardMode && (
                <button
                  type="button"
                  onClick={handleToggleRotate}
                  className="min-h-[40px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  หมุน 180°
                </button>
              )}
              {is3DMineMode && (
                <button
                  type="button"
                  onClick={() =>
                    setCameraViewMode((v) => (v === 'high' ? 'tilted' : 'high'))
                  }
                  className="min-h-[40px] px-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-500/45 text-amber-200 text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  title="สลับมุมกล้องสูงวางง่าย / มุมเอียง 3D ลึก"
                >
                  <Compass className="w-3.5 h-3.5 text-amber-400" />
                  {cameraViewMode === 'high' ? 'มุมสูง' : 'มุมเอียง 3D'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsFullMapOpen(true)}
                className="min-h-[40px] px-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="ขยายแผนที่เต็มจอ"
                aria-label="ขยายแผนที่เต็มจอ"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ขยาย</span>
              </button>
            </div>
          </div>

          {/* Render inline 3D board ONLY when fullscreen modal is closed & pause during any 3D overlay */}
          {is3DMineMode && !isFullMapOpen ? (
            <SaboteurMobile3DMineBoard
              board={board}
              validPlacementCoords={validPathCoords}
              selectedPathCardId={
                isSelectedPath && !discardMode ? selectedCardId : null
              }
              selectedPathRotated={rotated}
              selectableRockfallMode={isRockfallTargeting}
              selectableGoalMapMode={isMapTargeting}
              highlightCoord={room.sabLastEvent?.highlightCoord}
              privatePeekedGoals={myPlayer?.sabPeekedGoals}
              cameraViewMode={cameraViewMode}
              isPaused={isOverlay3DActive}
              sizeMode="mobile"
              onSelectEmptyCoord={handlePlaceTile}
              onSelectRockfallCoord={handleRockfallCoord}
              onSelectGoalSlot={handleMapGoalSlot}
              onInspectTile={(tile, coord) =>
                setInspectedBoardTile({ tile, coordKey: coord })
              }
              onWebGLError={() => setIs3DMineMode(false)}
            />
          ) : (
            <SaboteurMineBoard
              board={board}
              validPlacementCoords={validPathCoords}
              selectableRockfallMode={isRockfallTargeting}
              selectableGoalMapMode={isMapTargeting}
              highlightCoord={room.sabLastEvent?.highlightCoord}
              privatePeekedGoals={myPlayer?.sabPeekedGoals}
              onSelectEmptyCoord={handlePlaceTile}
              onSelectRockfallCoord={handleRockfallCoord}
              onSelectGoalSlot={handleMapGoalSlot}
              sizeMode="mobile"
            />
          )}
        </div>
      )}

      {/* Selected Path 3D Preview, Contextual Action Tray & Discard/Repair Bar */}
      <SaboteurMobileActionPanel
        isMyTurn={isMyTurn}
        isBusy={isBusy}
        discardMode={discardMode}
        is3DMineMode={is3DMineMode}
        suppress3DPreview={isOverlay3DActive}
        selectedCardId={selectedCardId}
        selectedDef={selectedDef}
        isSelectedPath={isSelectedPath}
        isSelectedAction={isSelectedAction}
        rotated={rotated}
        isBlockedFromPath={isBlockedFromPath}
        validPathCount={validPathCoords.length}
        board={board}
        players={players}
        myPlayer={myPlayer}
        brokenTools={brokenTools}
        discardSelectedIds={discardSelectedIds}
        repairToolChoice={repairToolChoice}
        onClearSelection={() => clearSelection()}
        onSelfTheft={handleSelfTheft}
        onMapGoalSlot={handleMapGoalSlot}
        onPlayerTargetAction={handlePlayerTargetAction}
        onSelectRepairToolChoice={setRepairToolChoice}
        onConfirmDiscard={handleConfirmDiscard}
      />

      {/* Player Fan-Deck Hand */}
      <SaboteurHandGrid
        hand={hand}
        isMyTurn={isMyTurn}
        isBusy={isBusy}
        isBlockedFromPath={isBlockedFromPath}
        isJailed={isJailed}
        discardMode={discardMode}
        selectedCardId={selectedCardId}
        discardSelectedIds={discardSelectedIds}
        rotated={rotated}
        is3DMode={is3DMineMode}
        onInspectingChange={setIsHandCardInspecting}
        onCardTap={handleCardTap}
        onToggleRotate={handleToggleRotate}
        onToggleDiscardMode={() => {
          if (discardMode) {
            clearSelection();
          } else {
            setSelectedCardId(null);
            setDiscardMode(true);
            setDiscardSelectedIds([]);
            setRepairToolChoice(null);
            if (myPlayer && isMyTurn) {
              void syncSaboteurDraftSelection(room.id, myPlayer.id, null).catch(
                () => undefined
              );
            }
          }
        }}
      />

      {/* Family Activity 2: Dwarven Roleplay Mission Card */}
      <SaboteurDwarfMissionCardBox compact />

      {/* Suspenseful Framer Motion Cutscenes */}
      <SaboteurCinematicCutscenes room={room} />

      {/* 3D Inspect Modal, Fullscreen Map Modal & Private Reveal Modal */}
      <SaboteurMobileModals
        board={board}
        highlightCoord={room.sabLastEvent?.highlightCoord}
        privatePeekedGoals={myPlayer?.sabPeekedGoals}
        is3DMineMode={is3DMineMode}
        onToggle3DMineMode={() => setIs3DMineMode((v) => !v)}
        onFallback2D={() => setIs3DMineMode(false)}
        cameraViewMode={cameraViewMode}
        onToggleCameraViewMode={() =>
          setCameraViewMode((v) => (v === 'high' ? 'tilted' : 'high'))
        }
        isSelectedPath={isSelectedPath}
        discardMode={discardMode}
        selectedCardId={selectedCardId}
        selectedDef={selectedDef}
        rotated={rotated}
        onToggleRotate={handleToggleRotate}
        validPathCoords={validPathCoords}
        isRockfallTargeting={isRockfallTargeting}
        isMapTargeting={isMapTargeting}
        isFullMapOpen={isFullMapOpen}
        onCloseFullMap={() => setIsFullMapOpen(false)}
        inspectedBoardTile={inspectedBoardTile}
        onInspectBoardTile={setInspectedBoardTile}
        privateReveal={privateReveal}
        onClosePrivateReveal={() => setPrivateReveal(null)}
        onPlaceTile={handlePlaceTile}
        onRockfallCoord={handleRockfallCoord}
        onMapGoalSlot={handleMapGoalSlot}
      />

      {/* Private Role-Swapped Alert Modal when another player swaps your role */}
      <SaboteurRoleSwappedAlertModal
        myPlayer={myPlayer}
        suppressModal={Boolean(privateReveal)}
      />
    </div>
  );
};
