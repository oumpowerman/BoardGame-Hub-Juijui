import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  Clock,
  Eye,
  EyeOff,
  Heart,
  Map as MapIcon,
  PackageSearch,
  PlaneTakeoff,
  SkipForward,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  OUTBREAK_CHARACTERS,
  OUTBREAK_TILES,
  OutbreakGameState,
  OutbreakRecipeId,
} from '../../data/outbreakData';
import {
  AlphaZombieActionPayload,
  getAdjacentTileIndices,
  getCraftableRecipesForPlayer,
  getPlayersOnTile,
  OutbreakUsePayload,
} from '../../utils/outbreakEngine';
import { OutbreakRadarGrid } from './OutbreakRadarGrid';
import { OutbreakPhaseOverlays } from './OutbreakPhaseOverlays';
import { OutbreakInventoryCraftTab } from './OutbreakInventoryCraftTab';
import {
  OutbreakActionModals,
  OutbreakTargetActionMode,
} from './OutbreakActionModals';

interface OutbreakMobileControllerProps {
  gameState: OutbreakGameState;
  currentUid: string;
  isHost: boolean;
  onMove: (tileIndex: number) => void;
  onLoot: () => void;
  onCraft: (recipeId: OutbreakRecipeId) => void;
  onProposeTrade: (
    toPlayerId: string,
    offerInstanceId: string,
    requestInstanceId: string
  ) => void;
  onRespondTrade: (decision: 'accept' | 'decline' | 'cancel') => void;
  onUseItemOrSkill: (payload: OutbreakUsePayload) => void;
  onTriggerEscape: (method: 'car' | 'sports_car' | 'helicopter') => void;
  onEndTurn: () => void;
  onAlphaAction: (action: AlphaZombieActionPayload) => void;
  onSubmitDefense: (weaponInstanceIds: string[], pass: boolean) => void;
  onSubmitScapegoatVote: (targetId: string) => void;
  onDrawInfection: () => void;
  onSubmitFood: (itemInstanceId: string | null) => void;
  onAdvanceHorde?: () => void;
  onAdvanceDefenseReveal?: () => void;
  onResetToLobby?: () => void;
}

type MobileTab = 'map' | 'bag' | 'secret';

export const OutbreakMobileController: React.FC<OutbreakMobileControllerProps> = ({
  gameState,
  currentUid,
  isHost,
  onMove,
  onLoot,
  onCraft,
  onProposeTrade,
  onRespondTrade,
  onUseItemOrSkill,
  onTriggerEscape,
  onEndTurn,
  onAlphaAction,
  onSubmitDefense,
  onSubmitScapegoatVote,
  onDrawInfection,
  onSubmitFood,
  onAdvanceHorde,
  onAdvanceDefenseReveal,
  onResetToLobby,
}) => {
  const [activeTab, setActiveTab] = useState<MobileTab>('map');
  const [isHoldingSecret, setIsHoldingSecret] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  // Trade Modal local state
  const [isTradeOpen, setIsTradeOpen] = useState<boolean>(false);
  const [tradePartnerId, setTradePartnerId] = useState<string>('');
  const [tradeMyItemId, setTradeMyItemId] = useState<string>('');
  const [tradePartnerItemId, setTradePartnerItemId] = useState<string>('');

  // Target Picker for PvP items / Nurse / Student / Livestreamer / Broadcast
  const [targetActionMode, setTargetActionMode] =
    useState<OutbreakTargetActionMode>(null);

  useEffect(() => {
    const update = () => {
      if (!gameState.phaseDeadlineIso || gameState.subPhase === 'game_over') {
        setSecondsLeft(0);
        return;
      }
      setSecondsLeft(
        Math.max(
          0,
          Math.ceil((Date.parse(gameState.phaseDeadlineIso) - Date.now()) / 1000)
        )
      );
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [gameState.phaseDeadlineIso, gameState.subPhase]);

  const myPlayer = gameState.players[currentUid];
  const isPanic = gameState.stage === 'panic';
  const isMyActionTurn =
    Boolean(myPlayer) &&
    gameState.subPhase === 'action' &&
    gameState.activePlayerId === currentUid &&
    !myPlayer.isAlphaZombie &&
    !myPlayer.escaped;

  const currentTile = myPlayer ? gameState.tiles[myPlayer.tileIndex] : null;
  const currentTileDef = currentTile ? OUTBREAK_TILES[currentTile.typeId] : null;
  const charDef = myPlayer ? OUTBREAK_CHARACTERS[myPlayer.characterId] : null;

  const movableTileIndices = useMemo(() => {
    if (!myPlayer || !currentTile || !isMyActionTurn) return [];
    if (myPlayer.handcuffedUntilDay >= gameState.day) return [];
    const adj = getAdjacentTileIndices(
      myPlayer.tileIndex,
      gameState.gridRows,
      gameState.gridCols
    );
    const hasCrowbar = myPlayer.hand.some((h) => h.itemId === 'crowbar');
    if (currentTile.lockedUntilDay >= gameState.day && !hasCrowbar) return [];

    const tileDef = OUTBREAK_TILES[currentTile.typeId];
    const extraWarp = tileDef.allowsWarp
      ? gameState.tiles
          .filter((t) => t.revealed && t.index !== myPlayer.tileIndex)
          .map((t) => t.index)
      : [];

    const combined = Array.from(new Set([...adj, ...extraWarp]));
    return combined.filter((idx) => {
      const target = gameState.tiles[idx];
      if (!target) return false;
      if (target.lockedUntilDay >= gameState.day && !hasCrowbar) return false;
      const isFreeAthlete =
        myPlayer.characterId === 'athlete' &&
        myPlayer.freeAthleteMoveUsedOnDay < gameState.day &&
        !tileDef.exitCostsTwoAp &&
        !target.rubbleBlocked;
      const cost =
        isFreeAthlete
          ? 0
          : tileDef.exitCostsTwoAp || (target.rubbleBlocked && !hasCrowbar)
          ? 2
          : 1;
      return myPlayer.ap >= cost;
    });
  }, [myPlayer, currentTile, isMyActionTurn, gameState]);

  const sameTileAllies = useMemo(() => {
    if (!myPlayer) return [];
    return getPlayersOnTile(gameState, myPlayer.tileIndex).filter(
      (p) => p.id !== myPlayer.id
    );
  }, [gameState, myPlayer]);

  const craftableRecipes = useMemo(
    () => (myPlayer ? getCraftableRecipesForPlayer(myPlayer) : []),
    [myPlayer]
  );

  if (!myPlayer || !currentTile || !currentTileDef || !charDef) {
    return (
      <div className="p-6 text-center text-sm text-slate-200">
        กำลังซิงค์ข้อมูลผู้รอดชีวิตของคุณ...
      </div>
    );
  }

  // Escape readiness checks
  const canEscapeCar =
    isMyActionTurn &&
    isPanic &&
    gameState.escapeSeatsRemaining > 0 &&
    currentTileDef.id === 'rescue_parking' &&
    myPlayer.hand.some((h) => h.itemId === 'car_keys') &&
    myPlayer.hand.some((h) => h.itemId === 'fuel_can');

  const canEscapeSports =
    isMyActionTurn &&
    isPanic &&
    gameState.escapeSeatsRemaining > 0 &&
    currentTileDef.id === 'rescue_parking' &&
    myPlayer.hand.some((h) => h.itemId === 'tuned_sports_car');

  const canEscapeHeli =
    isMyActionTurn &&
    isPanic &&
    gameState.escapeSeatsRemaining > 0 &&
    currentTileDef.id === 'mall_rooftop' &&
    gameState.helicopterArrivesDay !== null &&
    gameState.day >= gameState.helicopterArrivesDay;

  const canLoot =
    isMyActionTurn && myPlayer.ap >= 1 && currentTile.lootRemaining > 0;
  const canTrade =
    isMyActionTurn &&
    myPlayer.ap >= 1 &&
    !gameState.blackoutActive &&
    sameTileAllies.some((a) => a.hand.length > 0) &&
    myPlayer.hand.length > 0;

  const zombieSourceTiles = gameState.tiles.filter((t) => t.zombies > 0);
  const unrevealedAdj = getAdjacentTileIndices(
    myPlayer.tileIndex,
    gameState.gridRows,
    gameState.gridCols
  ).filter((idx) => !gameState.tiles[idx]?.revealed);
  const bittenPlayers = Object.values(gameState.players).filter(
    (p) =>
      p.id !== myPlayer.id &&
      !p.isAlphaZombie &&
      (p.infectionStatus !== 'none' || p.bittenThisRound)
  );



  return (
    <div className="flex flex-col min-h-[calc(100dvh-56px)] max-w-2xl mx-auto pb-20 text-slate-100">
      {/* Compact Top Status Strip */}
      <div
        className={`sticky top-0 z-20 px-3 py-2 border-b flex items-center justify-between gap-2 backdrop-blur-md ${
          isPanic
            ? 'bg-[#1D0D13]/95 border-rose-500/45'
            : 'bg-[#0E1621]/95 border-emerald-500/30'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 text-xs font-mono tabular-nums">
          <span className="font-black text-white">
            D{gameState.day}/{gameState.maxDays}
          </span>
          <span className={isPanic ? 'text-rose-400 font-black' : 'text-emerald-400 font-bold'}>
            {isPanic ? 'PANIC' : 'CO-OP'}
          </span>
          <span className="text-slate-500">·</span>
          <span className="inline-flex items-center gap-0.5 text-rose-400 font-black">
            <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
            {myPlayer.hp}/{myPlayer.maxHp}
          </span>
          {!myPlayer.isAlphaZombie && (
            <span className="inline-flex items-center gap-0.5 text-amber-300 font-black">
              <Zap className="w-3.5 h-3.5" />
              {myPlayer.ap} AP
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {gameState.subPhase !== 'game_over' && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-mono tabular-nums text-xs font-black ${
                secondsLeft <= 5 && secondsLeft > 0
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 text-amber-300 border border-slate-700'
              }`}
            >
              <Clock className="w-3 h-3" />
              {secondsLeft}s
            </span>
          )}
        </div>
      </div>

      {/* Main Scrollable Body */}
      <div className="flex-1 px-3 py-3 space-y-3">
        {/* Phase Interactive Overlays (Defense / Scapegoat / Infection / Food / Alpha / Trade / Game Over) */}
        <OutbreakPhaseOverlays
          gameState={gameState}
          myPlayer={myPlayer}
          isHost={isHost}
          onRespondTrade={onRespondTrade}
          onAlphaAction={onAlphaAction}
          onSubmitDefense={onSubmitDefense}
          onSubmitScapegoatVote={onSubmitScapegoatVote}
          onDrawInfection={onDrawInfection}
          onSubmitFood={onSubmitFood}
          onAdvanceHorde={onAdvanceHorde}
          onAdvanceDefenseReveal={onAdvanceDefenseReveal}
          onResetToLobby={onResetToLobby}
        />

        {/* Turn Ownership Indicator */}
        {gameState.subPhase === 'action' && !myPlayer.isAlphaZombie && (
          <div
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
              isMyActionTurn
                ? 'bg-emerald-500/15 border-emerald-400/75 text-emerald-100'
                : 'bg-[#152030] border-slate-700 text-slate-200'
            }`}
          >
            <span className="truncate">
              {myPlayer.escaped
                ? '🚁 คุณหลบหนีออกจากเขตกักกันสำเร็จแล้ว!'
                : isMyActionTurn
                ? myPlayer.handcuffedUntilDay >= gameState.day
                  ? '⛓️ คุณถูกใส่กุญแจมือ! เดินไม่ได้จนจบวัน'
                  : `ตาของคุณแล้ว! แตะช่องแผนที่สีเขียวเพื่อเดิน หรือกดแอ็กชันด้านล่าง (เหลือ ${myPlayer.ap} AP)`
                : `รอตาของ ${gameState.players[gameState.activePlayerId || '']?.name || '...'}`}
            </span>
            {isMyActionTurn && (
              <button
                type="button"
                onClick={onEndTurn}
                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-black flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                จบเทิร์น
              </button>
            )}
          </div>
        )}

        {/* TAB 1: MAP & ACTIONS */}
        {activeTab === 'map' && (
          <div className="space-y-3">
            {/* Escape CTAs when available */}
            {(canEscapeCar || canEscapeSports || canEscapeHeli) && (
              <div className="p-3 rounded-2xl bg-emerald-950/70 border border-emerald-400 space-y-2">
                <div className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                  <PlaneTakeoff className="w-4 h-4" />
                  พร้อมหลบหนีออกจากเขตกักกัน! (เหลือ {gameState.escapeSeatsRemaining} ที่นั่ง)
                </div>
                {canEscapeCar && (
                  <button
                    type="button"
                    onClick={() => onTriggerEscape('car')}
                    className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    🚙 สตาร์ทรถกู้ภัยหลบหนีทันที (ใช้ กุญแจ+น้ำมัน)
                  </button>
                )}
                {canEscapeSports && (
                  <button
                    type="button"
                    onClick={() => onTriggerEscape('sports_car')}
                    className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    🏎️ ซิ่งรถสปอร์ตหนีทันที! (จำกัดสูงสุด 2 ที่นั่ง)
                  </button>
                )}
                {canEscapeHeli && (
                  <button
                    type="button"
                    onClick={() => onTriggerEscape('helicopter')}
                    className="w-full min-h-[46px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    🚁 ขึ้นเฮลิคอปเตอร์กู้ภัยบนดาดฟ้าทันที!
                  </button>
                )}
              </div>
            )}

            {/* Current Tile Tactical Card */}
            <div className="p-3 rounded-2xl bg-[#152030] border border-slate-700/85 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-white truncate">
                  {currentTileDef.emoji} {currentTileDef.nameTh}
                </span>
                <span className="text-xs font-mono tabular-nums text-amber-300 shrink-0 font-bold">
                  ของเหลือ {currentTile.lootRemaining} · 🧟 {currentTile.zombies + currentTile.tankHp}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">
                {currentTileDef.shortRuleTh}
              </p>

              {/* Action Buttons Grid */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  disabled={!canLoot}
                  onClick={onLoot}
                  className="min-h-[46px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-300 disabled:border disabled:border-slate-600/80 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  <PackageSearch className="w-4 h-4" />
                  ค้นหาของ (1 AP)
                </button>
                <button
                  type="button"
                  disabled={!canTrade}
                  onClick={() => {
                    const firstTradableAlly =
                      sameTileAllies.find((a) => a.hand.length > 0) ??
                      sameTileAllies[0];
                    setTradePartnerId(firstTradableAlly?.id || '');
                    setTradeMyItemId(myPlayer.hand[0]?.instanceId || '');
                    setTradePartnerItemId(
                      firstTradableAlly?.hand[0]?.instanceId || ''
                    );
                    setIsTradeOpen(true);
                  }}
                  className="min-h-[46px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 disabled:text-slate-300 border border-slate-600/80 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowLeftRight className="w-4 h-4 text-amber-300" />
                  แลกเปลี่ยน (1 AP)
                </button>
              </div>

              {isMyActionTurn &&
                currentTile.rubbleBlocked &&
                myPlayer.hand.some((h) => h.itemId === 'crowbar') && (
                  <button
                    type="button"
                    onClick={() => onUseItemOrSkill({ kind: 'clear_rubble' })}
                    className="w-full min-h-[44px] mt-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-black cursor-pointer"
                  >
                    🪛 ใช้ชะแลงงัดซากประตูเปิดทาง (0 AP)
                  </button>
                )}

              {isMyActionTurn &&
                currentTileDef.allowsBroadcastLure &&
                myPlayer.ap >= 1 &&
                zombieSourceTiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setTargetActionMode({
                        kind: 'lure',
                        sourceKind: 'broadcast_lure',
                      })
                    }
                    className="w-full min-h-[44px] mt-1.5 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs font-black cursor-pointer"
                  >
                    📡 เปิดหอกระจายข่าวล่อซอมบี้ 2 ตัว (1 AP)
                  </button>
                )}
            </div>

            {/* Interactive Tactical Radar Map */}
            <OutbreakRadarGrid
              gameState={gameState}
              mode="mobile"
              currentUid={currentUid}
              highlightedTileIndices={movableTileIndices}
              onSelectTile={(tileIdx) => {
                if (movableTileIndices.includes(tileIdx)) {
                  onMove(tileIdx);
                }
              }}
            />
          </div>
        )}

        {/* TAB 2: INVENTORY & SMART CRAFTING */}
        {activeTab === 'bag' && (
          <OutbreakInventoryCraftTab
            myPlayer={myPlayer}
            currentTileDef={currentTileDef}
            sameTileAllies={sameTileAllies}
            craftableRecipes={craftableRecipes}
            isMyActionTurn={isMyActionTurn}
            isPanic={isPanic}
            onCraft={onCraft}
            onUseItemOrSkill={onUseItemOrSkill}
            onSelectTargetAction={setTargetActionMode}
          />
        )}

        {/* TAB 3: CHARACTER & SECRET INFECTION PRIVACY SHIELD */}
        {activeTab === 'secret' && (
          <div className="space-y-4">
            {/* Character Card */}
            <div className="rounded-2xl bg-[#152030] border border-emerald-500/45 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-600/80 flex items-center justify-center text-2xl shrink-0">
                  {charDef.emoji}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-emerald-300 font-bold">
                    บทบาทประจำตัวของคุณ
                  </div>
                  <h3 className="text-base font-black text-white truncate">
                    {charDef.nameTh}
                  </h3>
                  <div className="text-xs text-slate-300">{charDef.titleTh}</div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#0C131D] border border-slate-700/80 space-y-1">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {charDef.skillNameTh}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {charDef.skillDescTh}
                </p>
              </div>

              {/* Active Character Skill Triggers */}
              {charDef.hasActiveSkill && isMyActionTurn && (
                <div>
                  {gameState.blackoutActive ? (
                    <div className="text-xs text-amber-300 font-semibold">
                      🌑 ไฟดับทั้งเมือง — ใช้สกิลกดใช้งานไม่ได้ชั่วคราว
                    </div>
                  ) : myPlayer.skillUsedOnDay >= gameState.day ? (
                    <div className="text-xs text-slate-200">
                      ใช้สกิลประจำวันนี้ไปแล้ว (รีเซ็ตวันถัดไป)
                    </div>
                  ) : myPlayer.characterId === 'local_student' ? (
                    <button
                      type="button"
                      disabled={unrevealedAdj.length === 0}
                      onClick={() => setTargetActionMode({ kind: 'student_peek' })}
                      className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      🎒 เปิดดูช่องหมอกรอบตัวฟรี (0 AP)
                    </button>
                  ) : myPlayer.characterId === 'night_guard' ? (
                    <button
                      type="button"
                      disabled={!isPanic || myPlayer.ap < 1 || Boolean(currentTileDef.noPvp)}
                      onClick={() =>
                        onUseItemOrSkill({ kind: 'character_skill' })
                      }
                      className="w-full min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-black text-xs cursor-pointer"
                    >
                      🛡️ ล็อกประตูช่องนี้จนจบวัน (1 AP · Panic เท่านั้น)
                    </button>
                  ) : myPlayer.characterId === 'nurse' ? (
                    <button
                      type="button"
                      disabled={bittenPlayers.length === 0}
                      onClick={() => setTargetActionMode({ kind: 'nurse_peek' })}
                      className="w-full min-h-[46px] rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      🩺 แอบตรวจสถานะติดเชื้อของผู้ถูกกัด (0 AP)
                    </button>
                  ) : myPlayer.characterId === 'livestreamer' ? (
                    <button
                      type="button"
                      disabled={myPlayer.ap < 1 || zombieSourceTiles.length === 0}
                      onClick={() =>
                        setTargetActionMode({
                          kind: 'lure',
                          sourceKind: 'livestreamer',
                        })
                      }
                      className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      📱 เปิดไลฟ์ล่อซอมบี้ 1 ตัว (1 AP)
                    </button>
                  ) : null}
                </div>
              )}

              {/* Nurse Private Peek History */}
              {Object.keys(myPlayer.nursePeekedMap).length > 0 && (
                <div className="p-3 rounded-xl bg-sky-950/40 border border-sky-500/40 space-y-1">
                  <div className="text-[11px] font-black text-sky-300">
                    🩺 บันทึกผลตรวจลับของพยาบาล:
                  </div>
                  {Object.entries(myPlayer.nursePeekedMap).map(([pid, st]) => (
                    <div key={pid} className="text-xs text-slate-200">
                      • {gameState.players[pid]?.name}:{' '}
                      <strong className="text-amber-300">
                        {st === 'infected'
                          ? 'ติดเชื้อระยะฟักตัว!'
                          : st === 'carrier'
                          ? 'พาหะไร้พ่าย (อันตราย!)'
                          : st === 'immune'
                          ? 'มีภูมิคุ้มกันถาวร'
                          : 'ปลอดภัย (แผลถลอก)'}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Hold-to-Reveal Secret Infection Privacy Shield */}
            <div className="rounded-2xl bg-[#1B111A] border border-rose-500/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black text-rose-200 flex items-center gap-1.5">
                  {isHoldingSecret ? (
                    <Eye className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-rose-300" />
                  )}
                  สถานะติดเชื้อลับ (ป้องกันคนข้าง ๆ แอบมอง)
                </h3>
              </div>

              <div
                className={`rounded-xl border p-4 text-center transition-none ${
                  isHoldingSecret
                    ? 'bg-[#0B1119] border-emerald-400/60'
                    : 'bg-[#0B1119] border-slate-700'
                }`}
              >
                <div
                  className={`space-y-1.5 ${
                    isHoldingSecret ? 'blur-none' : 'blur-md select-none opacity-35'
                  }`}
                >
                  <div className="text-2xl">
                    {myPlayer.infectionStatus === 'carrier'
                      ? '🧬'
                      : myPlayer.infectionStatus === 'infected'
                      ? '☣️'
                      : myPlayer.infectionStatus === 'immune'
                      ? '🛡️'
                      : '✅'}
                  </div>
                  <div className="text-sm font-black text-white">
                    {myPlayer.infectionStatus === 'carrier'
                      ? 'พาหะไร้พ่าย (Carrier — ผู้ทรยศลับ!)'
                      : myPlayer.infectionStatus === 'infected'
                      ? `ติดเชื้อระยะฟักตัว! (เหลือ ${myPlayer.infectionCountdown ?? 2} วัน)`
                      : myPlayer.infectionStatus === 'immune'
                      ? 'ได้รับเซรุ่มภูมิคุ้มกันถาวร'
                      : myPlayer.infectionStatus === 'safe'
                      ? 'แค่แผลถลอก (ปลอดภัย)'
                      : 'ยังไม่เคยถูกกัด (ปกติ)'}
                  </div>
                  <p className="text-xs text-slate-200">
                    {myPlayer.infectionStatus === 'carrier'
                      ? `แอบแพร่เชื้อสำเร็จแล้ว ${myPlayer.carrierInfectedIds.length}/2 คน (ผ่านการแลกเปลี่ยนหรืออยู่ช่องเดียวกันตอนจบวัน)`
                      : myPlayer.infectionStatus === 'infected'
                      ? 'รีบหายาต้านไวรัสหรือเซรุ่มภูมิคุ้มกันก่อนนับถอยหลังหมด มิฉะนั้นจะกลายร่างเป็น Alpha Zombie!'
                      : 'ไม่มีเชื้อไวรัสในกระแสเลือด'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onPointerDown={() => setIsHoldingSecret(true)}
                onPointerUp={() => setIsHoldingSecret(false)}
                onPointerLeave={() => setIsHoldingSecret(false)}
                onPointerCancel={() => setIsHoldingSecret(false)}
                className="w-full min-h-[52px] rounded-xl bg-rose-600 active:bg-rose-500 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer select-none touch-none"
              >
                <Eye className="w-4 h-4" />
                แตะค้างเพื่อดูสถานะติดเชื้อ
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom 3-Tab Thumb Navigation (<= 15% Sticky Cap) */}
      <nav
        aria-label="แถบควบคุมผู้เล่น"
        className="fixed bottom-0 left-0 right-0 z-30 bg-[#0D141F]/95 backdrop-blur-md border-t border-slate-700/85 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-3 h-16">
          {(
            [
              { id: 'map' as const, label: 'แผนที่/แอ็กชัน', icon: MapIcon },
              {
                id: 'bag' as const,
                label:
                  craftableRecipes.length > 0
                    ? `กระเป๋า (${craftableRecipes.length} คราฟต์)`
                    : 'กระเป๋า & คราฟต์',
                icon: Backpack,
              },
              { id: 'secret' as const, label: 'ตัวละคร & ความลับ', icon: UserCheck },
            ] as const
          ).map((tabItem) => {
            const Icon = tabItem.icon;
            const active = activeTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setActiveTab(tabItem.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  active ? 'text-emerald-300' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-bold truncate max-w-[110px]">
                  {tabItem.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OutbreakActionModals
        gameState={gameState}
        myPlayer={myPlayer}
        sameTileAllies={sameTileAllies}
        unrevealedAdj={unrevealedAdj}
        bittenPlayers={bittenPlayers}
        zombieSourceTiles={zombieSourceTiles}
        isTradeOpen={isTradeOpen}
        onCloseTrade={() => setIsTradeOpen(false)}
        tradePartnerId={tradePartnerId}
        setTradePartnerId={setTradePartnerId}
        tradeMyItemId={tradeMyItemId}
        setTradeMyItemId={setTradeMyItemId}
        tradePartnerItemId={tradePartnerItemId}
        setTradePartnerItemId={setTradePartnerItemId}
        onProposeTrade={onProposeTrade}
        targetActionMode={targetActionMode}
        onCloseTargetAction={() => setTargetActionMode(null)}
        onUseItemOrSkill={onUseItemOrSkill}
      />
    </div>
  );
};
