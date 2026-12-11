import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  DoorClosed,
  Hand,
  Heart,
  RotateCcw,
  ShieldAlert,
  Skull,
  Swords,
  Utensils,
} from 'lucide-react';
import {
  OUTBREAK_ITEMS,
  OUTBREAK_TILES,
  OutbreakGameState,
  OutbreakPlayerState,
} from '../../data/outbreakData';
import {
  AlphaZombieActionPayload,
  getAdjacentTileIndices,
  getEffectiveWeaponAttack,
  getPlayersOnTile,
} from '../../utils/outbreakEngine';

interface OutbreakPhaseOverlaysProps {
  gameState: OutbreakGameState;
  myPlayer: OutbreakPlayerState;
  isHost: boolean;
  onRespondTrade: (decision: 'accept' | 'decline' | 'cancel') => void;
  onAlphaAction: (action: AlphaZombieActionPayload) => void;
  onSubmitDefense: (weaponInstanceIds: string[], pass: boolean) => void;
  onSubmitScapegoatVote: (targetId: string) => void;
  onDrawInfection: () => void;
  onSubmitFood: (itemInstanceId: string | null) => void;
  onAdvanceHorde?: () => void;
  onAdvanceDefenseReveal?: () => void;
  onResetToLobby?: () => void;
}

export const OutbreakPhaseOverlays: React.FC<OutbreakPhaseOverlaysProps> = ({
  gameState,
  myPlayer,
  isHost,
  onRespondTrade,
  onAlphaAction,
  onSubmitDefense,
  onSubmitScapegoatVote,
  onDrawInfection,
  onSubmitFood,
  onAdvanceHorde,
  onAdvanceDefenseReveal,
  onResetToLobby,
}) => {
  const [selectedDefenseWeapons, setSelectedDefenseWeapons] = useState<string[]>(
    []
  );
  const [alphaMoveFrom, setAlphaMoveFrom] = useState<number | null>(null);

  useEffect(() => {
    setSelectedDefenseWeapons([]);
    setAlphaMoveFrom(null);
  }, [gameState.subPhase, gameState.day, gameState.activeAlphaId]);

  // 1. Victory / Game Over Panel
  if (gameState.subPhase === 'game_over' && gameState.victory) {
    const v = gameState.victory;
    return (
      <div className="rounded-2xl border border-emerald-500/60 bg-[#101D1E] p-4 space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl">
            {v.winType === 'zombie'
              ? '☣️'
              : v.winType === 'carrier'
              ? '🧬'
              : v.winType === 'escape'
              ? '🚁'
              : '🏆'}
          </span>
          <div>
            <div className="text-xs font-mono text-emerald-300 uppercase">
              MISSION COMPLETE
            </div>
            <h3 className="text-base font-black text-white">{v.headlineTh}</h3>
          </div>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">{v.detailTh}</p>

        <div className="space-y-1.5 pt-2 border-t border-slate-800">
          {gameState.turnOrderIds.map((pid) => {
            const p = gameState.players[pid];
            if (!p) return null;
            const isWin = v.winnerIds.includes(pid);
            return (
              <div
                key={pid}
                className={`px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${
                  isWin
                    ? 'bg-emerald-500/20 border-emerald-400/65 text-white'
                    : 'bg-[#152030] border-slate-700 text-slate-200'
                }`}
              >
                <span className="font-bold truncate">
                  {p.name}{' '}
                  {p.infectionStatus === 'carrier' ? '(พาหะไร้พ่าย)' : ''}
                </span>
                <span className="font-mono text-[11px] shrink-0">
                  {p.escaped
                    ? 'หลบหนีสำเร็จ'
                    : p.isAlphaZombie
                    ? 'Alpha Zombie'
                    : p.infectionStatus === 'infected'
                    ? 'ติดเชื้อ'
                    : `รอด (${p.hp} HP)`}
                </span>
              </div>
            );
          })}
        </div>

        {isHost && onResetToLobby && (
          <button
            type="button"
            onClick={onResetToLobby}
            className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            กลับล็อบบี้เพื่อเริ่มเกมใหม่
          </button>
        )}
      </div>
    );
  }

  // 2. Pending Trade Banner (during Action Phase)
  if (
    gameState.pendingTrade &&
    (gameState.pendingTrade.toPlayerId === myPlayer.id ||
      gameState.pendingTrade.fromPlayerId === myPlayer.id)
  ) {
    const offer = gameState.pendingTrade;
    const isReceiver = offer.toPlayerId === myPlayer.id;
    const partner =
      gameState.players[isReceiver ? offer.fromPlayerId : offer.toPlayerId];
    const offerDef = OUTBREAK_ITEMS[offer.offerItemId];
    const reqDef = OUTBREAK_ITEMS[offer.requestItemId];

    return (
      <div className="rounded-2xl border border-amber-400/70 bg-amber-950/40 p-3.5 space-y-2.5">
        <div className="text-xs font-black text-amber-300">
          {isReceiver
            ? `คำขอแลกเปลี่ยนจาก ${partner?.name}`
            : `กำลังรอ ${partner?.name} ตอบรับการแลกเปลี่ยน...`}
        </div>
        <div className="text-xs text-slate-200">
          {isReceiver ? 'คุณจะได้' : 'คุณเสนอ'}{' '}
          <strong>
            {offerDef.emoji} {offerDef.nameTh}
          </strong>{' '}
          แลกกับ{' '}
          <strong>
            {reqDef.emoji} {reqDef.nameTh}
          </strong>
        </div>
        <div className="flex gap-2">
          {isReceiver ? (
            <>
              <button
                type="button"
                onClick={() => onRespondTrade('accept')}
                className="flex-1 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                ตกลงแลกเปลี่ยน
              </button>
              <button
                type="button"
                onClick={() => onRespondTrade('decline')}
                className="flex-1 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
              >
                ปฏิเสธ
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onRespondTrade('cancel')}
              className="w-full min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
            >
              ยกเลิกคำขอ
            </button>
          )}
        </div>
      </div>
    );
  }

  // 3. Alpha Zombie Dark Command Mode
  if (myPlayer.isAlphaZombie) {
    const isMyAlphaTurn =
      gameState.subPhase === 'alpha_turn' &&
      gameState.activeAlphaId === myPlayer.id;
    const occupiedTiles = gameState.tiles.filter(
      (t) => getPlayersOnTile(gameState, t.index).length > 0
    );
    const zombieTiles = gameState.tiles.filter((t) => t.zombies > 0);
    const revealedTiles = gameState.tiles.filter((t) => t.revealed);

    return (
      <div className="rounded-2xl border border-lime-500/50 bg-[#10190E] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skull className="w-5 h-5 text-lime-400" />
            <div>
              <div className="text-xs font-black text-lime-300">
                โหมดบัญชาการ Alpha Zombie
              </div>
              <div className="text-[11px] text-lime-200/70">
                กวาดล้างผู้รอดชีวิตทุกคนเพื่อคว้าชัยชนะ!
              </div>
            </div>
          </div>
          {isMyAlphaTurn && (
            <span className="px-2.5 py-1 rounded-lg bg-lime-500/20 border border-lime-400/50 text-lime-200 font-mono tabular-nums text-xs font-black">
              {myPlayer.zombieAp} Z-AP
            </span>
          )}
        </div>

        {!isMyAlphaTurn ? (
          <p className="text-xs text-slate-200">
            รอเข้าสู่ช่วงฝูงซอมบี้ (Phase 2) เพื่อใช้ 2 Zombie AP ไล่ล่าผู้รอดชีวิต
          </p>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-lime-300">
                1. เรียกซอมบี้เพิ่ม +1 ในช่องที่มีคน (1 Z-AP)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {occupiedTiles.map((t) => (
                  <button
                    key={t.index}
                    type="button"
                    onClick={() =>
                      onAlphaAction({
                        kind: 'spawn_zombie',
                        targetTileIndex: t.index,
                      })
                    }
                    className="min-h-[44px] px-2.5 py-2 rounded-xl bg-lime-950/70 hover:bg-lime-900 border border-lime-500/40 text-left text-xs text-lime-100 font-bold cursor-pointer truncate"
                  >
                    {OUTBREAK_TILES[t.typeId].emoji}{' '}
                    {OUTBREAK_TILES[t.typeId].nameTh} (🧟{t.zombies})
                  </button>
                ))}
              </div>
            </div>

            {zombieTiles.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-amber-300">
                  2. ย้ายซอมบี้ 1 ตัวไปช่องข้างเคียง (1 Z-AP)
                </div>
                {alphaMoveFrom === null ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    {zombieTiles.map((t) => (
                      <button
                        key={t.index}
                        type="button"
                        onClick={() => setAlphaMoveFrom(t.index)}
                        className="min-h-[44px] px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 font-bold cursor-pointer truncate"
                      >
                        จาก: {OUTBREAK_TILES[t.typeId].nameTh} (🧟{t.zombies})
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-200">
                      <span>เลือกช่องปลายทาง:</span>
                      <button
                        type="button"
                        onClick={() => setAlphaMoveFrom(null)}
                        className="text-rose-400 underline cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {getAdjacentTileIndices(
                        alphaMoveFrom,
                        gameState.gridRows,
                        gameState.gridCols
                      ).map((adjIdx) => (
                        <button
                          key={adjIdx}
                          type="button"
                          onClick={() => {
                            onAlphaAction({
                              kind: 'move_zombie',
                              fromTileIndex: alphaMoveFrom,
                              toTileIndex: adjIdx,
                            });
                            setAlphaMoveFrom(null);
                          }}
                          className="min-h-[44px] px-2.5 py-2 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-200 font-bold cursor-pointer truncate"
                        >
                          ไป: {OUTBREAK_TILES[gameState.tiles[adjIdx].typeId].nameTh}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-rose-300">
                3. ขวางประตูช่องที่เปิดแล้ว (1 Z-AP)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {revealedTiles.slice(0, 6).map((t) => (
                  <button
                    key={t.index}
                    type="button"
                    onClick={() =>
                      onAlphaAction({
                        kind: 'block_door',
                        targetTileIndex: t.index,
                      })
                    }
                    className="min-h-[44px] px-2.5 py-2 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 font-bold flex items-center gap-1 cursor-pointer truncate"
                  >
                    <DoorClosed className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {OUTBREAK_TILES[t.typeId].nameTh}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onAlphaAction({ kind: 'end_alpha_turn' })}
              className="w-full min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black cursor-pointer"
            >
              จบเทิร์น Alpha Zombie
            </button>
          </div>
        )}
      </div>
    );
  }

  // 4. Horde Event / Defense Reveal host quick-advance banners
  if (gameState.subPhase === 'horde_event') {
    return (
      <div className="rounded-2xl border border-rose-500/60 bg-rose-950/45 p-4 space-y-2.5">
        <div className="text-xs font-black text-rose-300">
          🧟 การ์ดเหตุการณ์ฝูงซอมบี้
        </div>
        <p className="text-xs text-slate-100 leading-relaxed">
          {gameState.lastEventSummaryTh}
        </p>
        {isHost && gameState.activeEventId && onAdvanceHorde && (
          <button
            type="button"
            onClick={onAdvanceHorde}
            className="w-full min-h-[44px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs cursor-pointer"
          >
            ดำเนินการต่อสู่ช่วงป้องกัน →
          </button>
        )}
      </div>
    );
  }

  if (gameState.subPhase === 'defense_reveal') {
    return (
      <div className="rounded-2xl border border-amber-500/60 bg-amber-950/40 p-4 space-y-2.5">
        <div className="text-xs font-black text-amber-300">
          ⚔️ เฉลยพลังป้องกันรวมบนจอกลาง
        </div>
        <div className="space-y-1.5">
          {gameState.defenseTiles.map((dt) => (
            <div
              key={dt.tileIndex}
              className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-200"
            >
              {dt.summaryTh}
            </div>
          ))}
        </div>
        {isHost && onAdvanceDefenseReveal && (
          <button
            type="button"
            onClick={onAdvanceDefenseReveal}
            className="w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer"
          >
            ไปขั้นตอนถัดไป →
          </button>
        )}
      </div>
    );
  }

  // 5. Blind Defense Simultaneous Secret Weapon Selector
  if (gameState.subPhase === 'blind_defense') {
    const myTileDefense = gameState.defenseTiles.find((d) =>
      d.playerIds.includes(myPlayer.id)
    );
    if (!myTileDefense) {
      return (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/30 p-3.5 text-xs text-emerald-200">
          ช่องของคุณไม่มีซอมบี้บุก — กำลังรอผู้เล่นที่ถูกโจมตีเลือกอาวุธป้องกัน...
        </div>
      );
    }

    const alreadySubmitted = Boolean(myTileDefense.submissions[myPlayer.id]);
    const usableWeapons = myPlayer.hand.filter(
      (h) => !h.usedThisRound && getEffectiveWeaponAttack(myPlayer, h.itemId) > 0
    );
    const selectedPower = selectedDefenseWeapons.reduce((sum, instId) => {
      const item = usableWeapons.find((w) => w.instanceId === instId);
      return item ? sum + getEffectiveWeaponAttack(myPlayer, item.itemId) : sum;
    }, 0);

    const toggleWeapon = (instId: string) => {
      setSelectedDefenseWeapons((prev) =>
        prev.includes(instId)
          ? prev.filter((id) => id !== instId)
          : [...prev, instId]
      );
    };

    return (
      <div className="rounded-2xl border border-rose-500/70 bg-[#1B1016] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-black text-rose-300 flex items-center gap-1.5">
            <Swords className="w-4 h-4" />
            ป้องกันฝูงซอมบี้แบบปิด (Blind Defense)
          </div>
          <span className="font-mono tabular-nums text-xs font-black text-rose-200">
            ซอมบี้ {myTileDefense.totalThreat}
          </span>
        </div>

        {alreadySubmitted ? (
          <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-xs text-emerald-200 flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ล็อกคำตอบลับของคุณแล้ว! รอเพื่อนในพื้นที่กดยืนยัน...
          </div>
        ) : (
          <>
            <p className="text-[11px] text-slate-300">
              เลือกอาวุธที่ยังไม่ถูกใช้ในรอบนี้เพื่อช่วยกันต้านฝูง (จอกลางจะไม่บอกว่าใครลงอาวุธอะไร!)
            </p>
            {usableWeapons.length === 0 ? (
              <div className="p-2.5 rounded-xl bg-[#152030] border border-slate-700 text-xs text-slate-200">
                ไม่มีอาวุธพร้อมใช้งานในมือรอบนี้
              </div>
            ) : (
              <div className="space-y-1.5">
                {usableWeapons.map((w) => {
                  const def = OUTBREAK_ITEMS[w.itemId];
                  const atk = getEffectiveWeaponAttack(myPlayer, w.itemId);
                  const checked = selectedDefenseWeapons.includes(w.instanceId);
                  return (
                    <button
                      key={w.instanceId}
                      type="button"
                      onClick={() => toggleWeapon(w.instanceId)}
                      className={`w-full min-h-[48px] px-3 py-2 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
                        checked
                          ? 'bg-emerald-500/20 border-emerald-400 text-white'
                          : 'bg-[#152030] border-slate-700 text-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black truncate">
                          {def.emoji} {def.nameTh}
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {def.loud && myPlayer.characterId !== 'veteran'
                            ? 'เสียงดัง (+1 ซอมบี้รอบหน้า)'
                            : 'เงียบสนิท'}
                          {def.singleUse ? ' · ใช้ครั้งเดียว' : ''}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-black text-amber-300 shrink-0">
                        +{atk} ATK
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={selectedDefenseWeapons.length === 0}
                onClick={() => {
                  onSubmitDefense(selectedDefenseWeapons, false);
                  setSelectedDefenseWeapons([]);
                }}
                className="min-h-[46px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-xs cursor-pointer"
              >
                ลงอาวุธช่วย (+{selectedPower})
              </button>
              <button
                type="button"
                onClick={() => {
                  onSubmitDefense([], true);
                  setSelectedDefenseWeapons([]);
                }}
                className="min-h-[46px] px-3 rounded-xl bg-slate-800 hover:bg-rose-900 border border-slate-700 text-rose-200 font-black text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Hand className="w-3.5 h-3.5" />
                ซ่อนอาวุธ / ไม่ช่วย
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  // 6. Scapegoat Vote Panel (Panic Phase)
  if (gameState.subPhase === 'scapegoat_vote') {
    const activeVote = gameState.scapegoatQueue[gameState.activeScapegoatIndex];
    if (!activeVote || !activeVote.voterIds.includes(myPlayer.id)) {
      return (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-3.5 text-xs text-rose-200">
          กำลังรอผลโหวตแพะรับบาปในพื้นที่ที่แนวป้องกันแตก...
        </div>
      );
    }
    const myVote = activeVote.votes[myPlayer.id];
    return (
      <div className="rounded-2xl border border-rose-500 bg-[#220E14] p-4 space-y-3">
        <div className="text-xs font-black text-rose-300 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4" />
          โหวตแพะรับบาป (Scapegoat Vote)
        </div>
        <p className="text-[11px] text-rose-100/90">
          เลือก 1 คนในช่องนี้ให้รับเคราะห์โดนกัด 1 HP (หากคะแนนโหวตเสมอหรือหมดเวลา ทุกคนในช่องโดนกัดหมด!)
        </p>
        {myVote ? (
          <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/40 text-xs text-emerald-300 font-bold">
            ส่งโหวตลับของคุณเรียบร้อยแล้ว ({gameState.players[myVote]?.name})
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {activeVote.voterIds.map((vid) => {
              const candidate = gameState.players[vid];
              if (!candidate) return null;
              return (
                <button
                  key={vid}
                  type="button"
                  onClick={() => onSubmitScapegoatVote(vid)}
                  className="min-h-[46px] px-3.5 py-2 rounded-xl bg-rose-900/50 hover:bg-rose-600 border border-rose-500/60 text-white font-black text-xs flex items-center justify-between cursor-pointer"
                >
                  <span>
                    {candidate.name} {vid === myPlayer.id ? '(ตัวเอง)' : ''}
                  </span>
                  <span className="font-mono text-[11px] text-rose-200">
                    โหวตคนนี้ →
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 7. Secret Infection Check Panel
  if (gameState.subPhase === 'infection_check') {
    if (!myPlayer.needsInfectionDraw) {
      return (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/25 p-3.5 text-xs text-amber-200">
          กำลังรอผู้ที่ถูกซอมบี้กัดจั่วการ์ดตรวจเชื้อลับบนมือถือของตน...
        </div>
      );
    }
    return (
      <div className="rounded-2xl border border-rose-500 bg-[#220E14] p-4 space-y-3">
        <div className="text-sm font-black text-rose-300">
          🩸 คุณถูกซอมบี้กัดในรอบนี้!
        </div>
        <p className="text-xs text-slate-200">
          แตะปุ่มด้านล่างเพื่อจั่วการ์ดติดเชื้อลับ 1 ใบ (ผลจะถูกซ่อนภายใต้เกราะเบลอในแท็บ &ldquo;ตัวละคร &amp; ความลับ&rdquo;)
        </p>
        <button
          type="button"
          onClick={onDrawInfection}
          className="w-full min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm cursor-pointer"
        >
          จั่วการ์ดตรวจเชื้อลับ 1 ใบ
        </button>
      </div>
    );
  }

  // 8. Daily Food Drain Panel (End of Day)
  if (gameState.subPhase === 'end_of_day') {
    const needsFood = gameState.foodPendingIds.includes(myPlayer.id);
    if (!needsFood) {
      return (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/30 p-3.5 text-xs text-emerald-200">
          {myPlayer.escaped
            ? '🚁 คุณหลบหนีออกจากเขตแล้ว กำลังรอผู้รอดชีวิตคนอื่นจบวัน...'
            : 'คุณบริโภคเสบียงประจำวันเรียบร้อยแล้ว กำลังรอผู้รอดชีวิตคนอื่น...'}
        </div>
      );
    }
    const foodItems = myPlayer.hand.filter((h) => OUTBREAK_ITEMS[h.itemId].isFood);
    return (
      <div className="rounded-2xl border border-amber-500/70 bg-[#1B170E] p-4 space-y-3">
        <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
          <Utensils className="w-4 h-4" />
          บริโภคเสบียงประจำวันที่ {gameState.day}
        </div>
        {foodItems.length > 0 ? (
          <div className="space-y-1.5">
            {foodItems.map((f) => (
              <button
                key={f.instanceId}
                type="button"
                onClick={() => onSubmitFood(f.instanceId)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-100 font-black text-xs flex items-center justify-between cursor-pointer"
              >
                <span>
                  {OUTBREAK_ITEMS[f.itemId].emoji}{' '}
                  {OUTBREAK_ITEMS[f.itemId].nameTh}
                </span>
                <span>ใช้กินจบวัน</span>
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onSubmitFood(null)}
            className="w-full min-h-[46px] rounded-xl bg-rose-900/70 hover:bg-rose-800 border border-rose-500/60 text-rose-100 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Heart className="w-4 h-4" />
            ไม่มีอาหาร/น้ำดื่ม — ยอมรับเสีย 1 HP
          </button>
        )}
      </div>
    );
  }

  return null;
};
