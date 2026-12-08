import React, { useMemo, useState } from 'react';
import {
  Box,
  Check,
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
  Wrench,
  X,
} from 'lucide-react';
import {
  FirestorePlayer,
  FirestoreRoom,
  SabActionPayload,
} from '../../firebase/tableService';
import {
  SABOTEUR_ROLES,
  SabRoleId,
  SabToolType,
  getSabCardDef,
  getSabToolLabel,
} from '../../data/saboteurCards';
import {
  SAB_GOAL_COORDS,
  SabBoardMap,
  SabPlacedTile,
  getValidPlacementsForCard,
} from '../../utils/saboteurEngine';
import { BaseModal } from '../BaseModal';
import { SaboteurMineBoard } from './SaboteurMineBoard';
import { SaboteurTileSvg } from './SaboteurTileSvg';
import { SaboteurHandGrid } from './SaboteurHandGrid';
import {
  SaboteurCinematicCutscenes,
  SaboteurDwarfMissionCardBox,
} from './SaboteurFamilyAndCutscenes';
import {
  Mobile3DCameraView,
  SaboteurMobile3DMineBoard,
} from './three3d/SaboteurMobile3DMineBoard';
import { Saboteur3DCardPreview } from './three3d/Saboteur3DCardPreview';
import { Saboteur3DInspectModal } from './three3d/Saboteur3DInspectModal';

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
  const myGold = room.sabGoldScores?.[myPlayer?.id || ''] ?? myPlayer?.sabGold ?? 0;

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

  const clearSelection = () => {
    setSelectedCardId(null);
    setRotated(false);
    setDiscardMode(false);
    setDiscardSelectedIds([]);
    setRepairToolChoice(null);
  };

  const handleCardTap = (cardId: string) => {
    if (!isMyTurn || isBusy) return;

    if (discardMode) {
      setDiscardSelectedIds((prev) => {
        if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
        if (prev.length >= 3) return prev;
        return [...prev, cardId];
      });
      return;
    }

    if (selectedCardId === cardId) {
      setSelectedCardId(null);
      setRotated(false);
    } else {
      setSelectedCardId(cardId);
      setRotated(false);
    }
  };

  const handlePlaceTile = async (x: number, y: number) => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    await onPlayPath(selectedCardId, x, y, rotated);
    clearSelection();
    setIsFullMapOpen(false);
  };

  const handleRockfallCoord = async (x: number, y: number) => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    await onPlayAction(selectedCardId, { targetCoord: { x, y } });
    clearSelection();
    setIsFullMapOpen(false);
  };

  const handleMapGoalSlot = async (slotIndex: number) => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    const res = await onPlayAction(selectedCardId, { goalSlotIndex: slotIndex });
    clearSelection();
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
    clearSelection();
    if (res) setPrivateReveal(res);
  };

  const handleSelfTheft = async () => {
    if (!selectedCardId || !isMyTurn || isBusy) return;
    await onPlayAction(selectedCardId, {});
    clearSelection();
  };

  const handleConfirmDiscard = async () => {
    if (!isMyTurn || isBusy || discardSelectedIds.length === 0) return;
    await onDiscardCards(discardSelectedIds, repairToolChoice ?? undefined);
    clearSelection();
  };

  const renderToolIcon = (tool: SabToolType) => {
    if (tool === 'pickaxe') return <Hammer className="w-3.5 h-3.5" />;
    if (tool === 'lantern') return <Flame className="w-3.5 h-3.5" />;
    return <Sparkles className="w-3.5 h-3.5" />;
  };

  return (
    <div className="space-y-3 pb-6 min-w-0">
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
                isMyTurn ? 'bg-amber-400 animate-pulse' : 'bg-stone-500'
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
                • {target?.name || 'ผู้เล่น'}: {r ? `${r.emoji} ${r.nameTh}` : roleId}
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

      {/* Interactive Mine Map Section (Auto-expands when placing a path/rockfall/map card, or when not in Card-Only Mode) */}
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
                  onClick={() => setRotated((r) => !r)}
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

          {/* Render inline 3D board ONLY when fullscreen modal is closed to stay within 1 active mine WebGL context */}
          {is3DMineMode && !isFullMapOpen ? (
            <SaboteurMobile3DMineBoard
              board={board}
              validPlacementCoords={validPathCoords}
              selectedPathCardId={isSelectedPath && !discardMode ? selectedCardId : null}
              selectedPathRotated={rotated}
              selectableRockfallMode={isRockfallTargeting}
              selectableGoalMapMode={isMapTargeting}
              highlightCoord={room.sabLastEvent?.highlightCoord}
              privatePeekedGoals={myPlayer?.sabPeekedGoals}
              cameraViewMode={cameraViewMode}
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

      {/* Selected Path Card Live 3D Turntable Preview Strip (instant 180° orientation check!) */}
      {isMyTurn &&
        !discardMode &&
        isSelectedPath &&
        selectedCardId &&
        selectedDef &&
        is3DMineMode &&
        !isFullMapOpen &&
        !privateReveal &&
        !inspectedBoardTile && (
          <div className="p-3 rounded-2xl bg-stone-900/95 border border-amber-500/60 flex items-center gap-3">
            <div className="w-20 h-20 shrink-0">
              <Saboteur3DCardPreview
                cardId={selectedCardId}
                rotated={rotated}
                interactiveSpin={false}
                className="w-full h-full"
                fallback={
                  <div className="w-full h-full p-1 rounded-xl bg-stone-950 border border-stone-700">
                    <SaboteurTileSvg cardId={selectedCardId} rotated={rotated} />
                  </div>
                }
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] font-bold text-amber-400">
                พรีวิวโมเดลอุโมงค์ 3D {rotated ? '· หมุน 180°' : '· ทิศปกติ'}
              </div>
              <div className="text-sm font-black text-white truncate">
                {selectedDef.nameTh}
              </div>
              <div className="text-[11px] text-stone-300">
                {isBlockedFromPath
                  ? 'ติดสถานะห้ามวางอุโมงค์ — กดทิ้งไพ่หรือซ่อมอุปกรณ์ก่อน'
                  : validPathCoords.length > 0
                  ? `แตะแท่นสีทองบนเหมือง 3D เพื่อวาง (${validPathCoords.length} ตำแหน่ง)`
                  : 'ยังไม่มีช่องวางในทิศนี้ ลองกดหมุน 180° หรือเลือกใบอื่น'}
              </div>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="ยกเลิกการ์ดที่เลือก"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

      {/* Contextual Action Tray when Action Card is Selected */}
      {isMyTurn && !discardMode && isSelectedAction && selectedDef && (
        <div className="p-3.5 rounded-2xl bg-stone-900 border-2 border-amber-500/70 space-y-3">
          <div className="flex items-start justify-between gap-3">
            {is3DMineMode &&
              selectedCardId &&
              !isFullMapOpen &&
              !privateReveal &&
              !inspectedBoardTile && (
                <div className="w-20 h-20 shrink-0">
                  <Saboteur3DCardPreview
                    cardId={selectedCardId}
                    interactiveSpin
                    className="w-full h-full"
                  />
                </div>
              )}
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-black text-amber-300">
                ใช้การ์ด: {selectedDef.nameTh}
              </h4>
              <p className="text-xs text-stone-300 mt-0.5">
                {selectedDef.descriptionTh}
              </p>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="ยกเลิกการ์ดที่เลือก"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {selectedDef.actionType === 'theft' && (
            <button
              type="button"
              disabled={isBusy || Boolean(myPlayer?.sabHasTheft)}
              onClick={handleSelfTheft}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-black text-xs cursor-pointer"
            >
              {myPlayer?.sabHasTheft
                ? 'คุณวางการ์ดลอบขโมยทองไว้แล้ว'
                : 'วางการ์ดลอบขโมยทองไว้หน้าตัวเอง'}
            </button>
          )}

          {selectedDef.actionType === 'map' && (
            <div className="grid grid-cols-3 gap-2">
              {SAB_GOAL_COORDS.map((g) => {
                const tile = board[`${g.x},${g.y}`];
                const alreadyRevealed = Boolean(tile?.revealed);
                return (
                  <button
                    key={g.slotIndex}
                    type="button"
                    disabled={isBusy || alreadyRevealed}
                    onClick={() => handleMapGoalSlot(g.slotIndex)}
                    className="min-h-[44px] px-2 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500 hover:text-stone-950 disabled:opacity-40 border border-amber-500/50 text-amber-200 text-xs font-black cursor-pointer"
                  >
                    {alreadyRevealed ? `${g.label} (เปิดแล้ว)` : `ส่อง${g.label}`}
                  </button>
                );
              })}
            </div>
          )}

          {(selectedDef.targetKind === 'other_player' ||
            selectedDef.targetKind === 'any_player') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {players
                .filter((p) =>
                  selectedDef.targetKind === 'other_player'
                    ? p.id !== myPlayer?.id
                    : true
                )
                .map((p) => {
                  const pBroken = p.sabBrokenTools || [];
                  let eligible = true;
                  let reason = '';
                  let fixableTools: SabToolType[] = [];

                  if (
                    selectedDef.actionType === 'break_tool' &&
                    selectedDef.tools?.[0]
                  ) {
                    if (pBroken.includes(selectedDef.tools[0])) {
                      eligible = false;
                      reason = 'พังอยู่แล้ว';
                    }
                  } else if (selectedDef.actionType === 'fix_tool') {
                    fixableTools = (selectedDef.tools || []).filter((t) =>
                      pBroken.includes(t)
                    );
                    if (fixableTools.length === 0) {
                      eligible = false;
                      reason = 'ไม่มีอุปกรณ์ที่ตรง';
                    }
                  } else if (selectedDef.actionType === 'jail') {
                    if (p.sabJailed) {
                      eligible = false;
                      reason = 'ติดกรงแล้ว';
                    }
                  } else if (selectedDef.actionType === 'free_jail') {
                    if (!p.sabJailed) {
                      eligible = false;
                      reason = 'ไม่ได้ติดกรง';
                    }
                  } else if (selectedDef.actionType === 'hands_off') {
                    if (!p.sabHasTheft) {
                      eligible = false;
                      reason = 'ไม่มีการ์ดขโมย';
                    }
                  }

                  // If dual fix card and player has 2 matching broken tools, offer both choices
                  if (eligible && fixableTools.length > 1) {
                    return (
                      <div
                        key={p.id}
                        className="p-2 rounded-xl bg-stone-800 border border-emerald-500/40 space-y-1.5"
                      >
                        <div className="text-xs font-bold text-white truncate">
                          {p.name} {p.id === myPlayer?.id ? '(คุณ)' : ''}
                        </div>
                        <div className="flex gap-1.5">
                          {fixableTools.map((t) => (
                            <button
                              key={t}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handlePlayerTargetAction(p.id, t)}
                              className="flex-1 min-h-[38px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer"
                            >
                              ซ่อม{getSabToolLabel(t)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isBusy || !eligible}
                      onClick={() =>
                        handlePlayerTargetAction(p.id, fixableTools[0])
                      }
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-amber-500 hover:text-stone-950 disabled:opacity-40 border border-stone-700 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="text-xs font-bold truncate">
                        {p.name} {p.id === myPlayer?.id ? '(คุณ)' : ''}
                      </span>
                      <span className="text-[10px] font-bold opacity-80 shrink-0">
                        {eligible ? 'เลือก' : reason}
                      </span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* Discard / 2-Card Tool Repair Bar */}
      {isMyTurn && discardMode && (
        <div className="p-3.5 rounded-2xl bg-stone-900 border-2 border-stone-600 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-white">
                เลือกไพ่ที่จะทิ้งคว่ำหน้า ({discardSelectedIds.length}/3 ใบ)
              </h4>
              <p className="text-[11px] text-stone-400">
                ทิ้ง 1–3 ใบเพื่อจั่วใหม่ หรือทิ้ง 2 ใบเพื่อซ่อมอุปกรณ์ที่พัง 1 ชิ้น
              </p>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="p-2 rounded-xl bg-stone-800 text-stone-300 hover:text-white cursor-pointer"
              aria-label="ยกเลิกโหมดทิ้งไพ่"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Saboteur 2 Official 2-Card Repair Option */}
          {brokenTools.length > 0 && discardSelectedIds.length === 2 && (
            <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-600/50 space-y-2">
              <div className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                <Wrench className="w-4 h-4" />
                เลือกซ่อมอุปกรณ์ตัวเองด้วยไพ่ 2 ใบนี้ (ไม่บังคับ):
              </div>
              <div className="flex flex-wrap gap-2">
                {brokenTools.map((tool) => {
                  const active = repairToolChoice === tool;
                  return (
                    <button
                      key={tool}
                      type="button"
                      onClick={() =>
                        setRepairToolChoice(active ? null : tool)
                      }
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-black border cursor-pointer ${
                        active
                          ? 'bg-emerald-500 text-stone-950 border-emerald-400'
                          : 'bg-stone-900 text-emerald-200 border-emerald-700'
                      }`}
                    >
                      ซ่อม{getSabToolLabel(tool)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={isBusy || discardSelectedIds.length === 0}
            onClick={handleConfirmDiscard}
            className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {repairToolChoice && discardSelectedIds.length === 2
              ? `ยืนยันทิ้ง 2 ใบเพื่อซ่อม${getSabToolLabel(repairToolChoice)}`
              : `ยืนยันทิ้งไพ่ ${discardSelectedIds.length} ใบและผ่านเทิร์น`}
          </button>
        </div>
      )}

      {/* Player Fan-Deck Hand (Tap to select on turn · Hold any card to inspect rules & 3D model) */}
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
        onCardTap={handleCardTap}
        onToggleRotate={() => setRotated((r) => !r)}
        onToggleDiscardMode={() => {
          if (discardMode) {
            clearSelection();
          } else {
            setSelectedCardId(null);
            setDiscardMode(true);
            setDiscardSelectedIds([]);
            setRepairToolChoice(null);
          }
        }}
      />

      {/* Family Activity 2: Hilarious Dwarven Interrogation & Roleplay Mission Card */}
      <SaboteurDwarfMissionCardBox compact />

      {/* Suspenseful Framer Motion Cutscenes */}
      <SaboteurCinematicCutscenes room={room} />

      {/* 360° 3D Board Tile & Dwarven Prop Inspector (when tapping any placed tile on mobile 3D board) */}
      <Saboteur3DInspectModal
        isOpen={Boolean(inspectedBoardTile)}
        inspectedTile={inspectedBoardTile?.tile}
        inspectedCoordKey={inspectedBoardTile?.coordKey}
        onClose={() => setInspectedBoardTile(null)}
      />

      {/* Fullscreen Zoomed Mine Board Modal (for precise tap placement on small phones) */}
      <BaseModal
        isOpen={isFullMapOpen}
        onClose={() => setIsFullMapOpen(false)}
        title={`แผนที่เหมืองแบบเต็มจอ ${is3DMineMode ? '(3D)' : '(2D)'}`}
        subtitle="SABOTEUR 2 MINE MAP"
        maxWidth="full"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIs3DMineMode((v) => !v)}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border ${
                  is3DMineMode
                    ? 'bg-amber-500 text-stone-950 border-amber-400'
                    : 'bg-slate-800 text-white border-slate-700'
                }`}
              >
                <Box className="w-4 h-4" />
                {is3DMineMode ? 'โหมดเหมือง 3D' : 'โหมดเหมือง 2D'}
              </button>
              {is3DMineMode && (
                <button
                  type="button"
                  onClick={() =>
                    setCameraViewMode((v) => (v === 'high' ? 'tilted' : 'high'))
                  }
                  className="min-h-[42px] px-3 rounded-xl bg-slate-900 text-amber-300 border border-amber-500/50 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  {cameraViewMode === 'high' ? 'มุมสูงวางง่าย' : 'มุมเอียง 3D'}
                </button>
              )}
            </div>

            {isSelectedPath && !discardMode && (
              <button
                type="button"
                onClick={() => setRotated((r) => !r)}
                className="min-h-[42px] px-3.5 rounded-xl bg-amber-500 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
              >
                <RotateCw className="w-4 h-4" />
                หมุน 180° ({selectedDef?.nameTh})
              </button>
            )}
          </div>

          {is3DMineMode ? (
            <SaboteurMobile3DMineBoard
              board={board}
              validPlacementCoords={validPathCoords}
              selectedPathCardId={isSelectedPath && !discardMode ? selectedCardId : null}
              selectedPathRotated={rotated}
              selectableRockfallMode={isRockfallTargeting}
              selectableGoalMapMode={isMapTargeting}
              highlightCoord={room.sabLastEvent?.highlightCoord}
              privatePeekedGoals={myPlayer?.sabPeekedGoals}
              cameraViewMode={cameraViewMode}
              sizeMode="modal"
              onSelectEmptyCoord={handlePlaceTile}
              onSelectRockfallCoord={handleRockfallCoord}
              onSelectGoalSlot={handleMapGoalSlot}
              onInspectTile={(tile, coord) => {
                setIsFullMapOpen(false);
                setInspectedBoardTile({ tile, coordKey: coord });
              }}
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
              sizeMode="modal"
            />
          )}
        </div>
      </BaseModal>

      {/* Private Reveal Modal (Map / Inspection / Swap Hats — NEVER shown on iPad) */}
      <BaseModal
        isOpen={Boolean(privateReveal)}
        onClose={() => setPrivateReveal(null)}
        title={privateReveal?.title || 'ข้อมูลลับเฉพาะคุณ'}
        subtitle="PRIVATE REVEAL · เฉพาะเครื่องของคุณ"
        maxWidth="sm"
      >
        {privateReveal && (
          <div className="text-center space-y-4 py-2">
            {privateReveal.kind === 'map' && (
              <div className="space-y-2">
                {is3DMineMode ? (
                  <Saboteur3DCardPreview
                    privateGoalReveal={{
                      isGold: Boolean(privateReveal.isGold),
                    }}
                    interactiveSpin
                    className="w-full h-48 mx-auto"
                    fallback={
                      <div className="w-28 h-28 mx-auto">
                        <SaboteurTileSvg
                          cardId={
                            privateReveal.isGold ? 'goal_gold' : 'goal_stone_a'
                          }
                          revealed
                        />
                      </div>
                    }
                  />
                ) : (
                  <div className="w-28 h-28 mx-auto">
                    <SaboteurTileSvg
                      cardId={privateReveal.isGold ? 'goal_gold' : 'goal_stone_a'}
                      revealed
                    />
                  </div>
                )}
                {is3DMineMode && (
                  <p className="text-[11px] font-bold text-amber-700">
                    {privateReveal.isGold
                      ? '🪙 พบหีบขุมทองคำ 3D! ลากนิ้วหมุนชมได้ 360° (ข้อมูลลับเฉพาะเครื่องคุณ)'
                      : '🪨 การ์ดนี้เป็นหินเปล่า 3D ลากนิ้วหมุนชมได้ 360°'}
                  </p>
                )}
              </div>
            )}

            {privateReveal.roleId && SABOTEUR_ROLES[privateReveal.roleId] && (
              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2">
                <div className="text-4xl">
                  {SABOTEUR_ROLES[privateReveal.roleId].emoji}
                </div>
                <div className="text-lg font-black">
                  {SABOTEUR_ROLES[privateReveal.roleId].nameTh}
                </div>
                <p className="text-xs text-slate-300">
                  {SABOTEUR_ROLES[privateReveal.roleId].shortGoal}
                </p>
              </div>
            )}

            <p className="text-sm font-bold text-slate-700">
              {privateReveal.detail}
            </p>

            <button
              type="button"
              onClick={() => setPrivateReveal(null)}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer"
            >
              รับทราบ (ซ่อนข้อมูลลับ)
            </button>
          </div>
        )}
      </BaseModal>
    </div>
  );
};
