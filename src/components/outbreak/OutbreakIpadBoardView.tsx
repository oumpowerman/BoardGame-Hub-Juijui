import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  BookOpen,
  CheckCircle2,
  Clock,
  Heart,
  LogOut,
  Radio,
  RotateCcw,
  ShieldAlert,
  Skull,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/table/types';
import {
  OUTBREAK_CHARACTERS,
  OUTBREAK_EVENTS,
  OUTBREAK_TILES,
  OutbreakGameState,
} from '../../data/outbreakData';
import { tableAudio } from '../../utils/tableAudio';
import { OutbreakRadarGrid } from './OutbreakRadarGrid';

interface OutbreakIpadBoardViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  gameState: OutbreakGameState;
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (v: boolean) => void;
  isSfxEnabled: boolean;
  setIsSfxEnabled: (v: boolean) => void;
  onReplayGm: () => void;
  onOpenRuleGuide: () => void;
  onExitIpadMode: () => void;
  onAdvanceHordeEvent?: () => void;
  onAdvanceDefenseReveal?: () => void;
  onResetToLobby?: () => void;
}

const PHASE_LABEL_MAP: Record<OutbreakGameState['subPhase'], string> = {
  lobby: 'เตรียมการ',
  action: 'ช่วงปฏิบัติการ (Action)',
  horde_event: 'การ์ดเหตุการณ์ฝูงซอมบี้',
  alpha_turn: 'เทิร์น Alpha Zombie',
  blind_defense: 'ป้องกันฝูงซอมบี้แบบปิด (Blind Defense)',
  defense_reveal: 'เปิดผลปะทะแนวป้องกัน',
  scapegoat_vote: 'โหวตแพะรับบาป (Scapegoat Vote)',
  infection_check: 'ตรวจเชื้อลับ (Secret Infection)',
  end_of_day: 'บริโภคเสบียงจบวัน',
  game_over: 'สรุปผลภารกิจ',
};

export const OutbreakIpadBoardView: React.FC<OutbreakIpadBoardViewProps> = ({
  room,
  gameState,
  isVoiceEnabled,
  setIsVoiceEnabled,
  isSfxEnabled,
  setIsSfxEnabled,
  onReplayGm,
  onOpenRuleGuide,
  onExitIpadMode,
  onAdvanceHordeEvent,
  onAdvanceDefenseReveal,
  onResetToLobby,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  useEffect(() => {
    const updateTimer = () => {
      if (!gameState.phaseDeadlineIso || gameState.subPhase === 'game_over') {
        setSecondsLeft(0);
        return;
      }
      const diff = Math.max(
        0,
        Math.ceil((Date.parse(gameState.phaseDeadlineIso) - Date.now()) / 1000)
      );
      setSecondsLeft((prev) => {
        if (diff !== prev && diff > 0 && diff <= 5) {
          tableAudio.playOutbreakTick(diff <= 3);
        }
        return diff;
      });
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 500);
    return () => window.clearInterval(id);
  }, [gameState.phaseDeadlineIso, gameState.subPhase]);

  const isPanic = gameState.stage === 'panic';
  const orderedPlayers = gameState.turnOrderIds
    .map((id) => gameState.players[id])
    .filter(Boolean);
  const activeEventDef = gameState.activeEventId
    ? OUTBREAK_EVENTS[gameState.activeEventId]
    : null;
  const activeScapegoat =
    gameState.subPhase === 'scapegoat_vote'
      ? gameState.scapegoatQueue[gameState.activeScapegoatIndex]
      : null;

  const isAudioOn = isVoiceEnabled || isSfxEnabled;
  const toggleAllAudio = () => {
    const next = !isAudioOn;
    setIsVoiceEnabled(next);
    setIsSfxEnabled(next);
  };

  return (
    <div className="flex flex-col h-dvh w-full overflow-hidden bg-[#090D12] text-slate-100 select-none">
      {/* Top Tactical Command Header */}
      <header
        className={`h-16 shrink-0 px-4 border-b flex items-center justify-between gap-3 overflow-x-clip ${
          isPanic
            ? 'bg-[#190C11] border-rose-500/45'
            : 'bg-[#0E1621] border-emerald-500/30'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-xl shrink-0">
            ☣️
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-200 font-mono tabular-nums">
              <span className="font-black text-emerald-300">
                #{room.roomCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                วันที่ {gameState.day}/{gameState.maxDays}
              </span>
              <span aria-hidden="true">·</span>
              <span className={isPanic ? 'text-rose-300 font-black' : 'text-emerald-300 font-bold'}>
                {isPanic ? 'โหมดหักหลัง (PANIC)' : 'โหมดร่วมมือ (CO-OP)'}
              </span>
            </div>
            <h1 className="text-sm sm:text-base font-black text-white truncate">
              {PHASE_LABEL_MAP[gameState.subPhase]}
            </h1>
          </div>
        </div>

        {/* Center Metrics: Escape Seats, Helicopter & Countdown Timer */}
        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          <div className="hidden md:flex items-center gap-4 text-xs font-mono tabular-nums text-slate-200">
            <span>
              ที่นั่งหลบหนี:{' '}
              <strong className="text-emerald-300">
                {gameState.escapeSeatsRemaining}/{gameState.escapeSeats}
              </strong>
            </span>
            {gameState.helicopterArrivesDay !== null && (
              <span className="text-amber-300 font-bold">
                🚁 ฮ. วันที่ {gameState.helicopterArrivesDay}
              </span>
            )}
            {gameState.blackoutActive && (
              <span className="text-amber-400 font-bold">🌑 ไฟดับ</span>
            )}
          </div>

          {gameState.subPhase !== 'game_over' && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono tabular-nums font-black text-sm ${
                secondsLeft <= 5 && secondsLeft > 0
                  ? 'bg-rose-600 text-white border-rose-400'
                  : 'bg-slate-900 text-amber-300 border-slate-700'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{String(secondsLeft).padStart(2, '0')}s</span>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleAllAudio}
            aria-label={isAudioOn ? 'ปิดเสียง' : 'เปิดเสียง'}
            title={isAudioOn ? 'ปิดเสียงพากย์ & เอฟเฟกต์' : 'เปิดเสียง'}
            className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            {isAudioOn ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-400" />
            )}
          </button>
          <button
            type="button"
            onClick={onReplayGm}
            aria-label="ฟังเสียงพากย์ GM ซ้ำ"
            title="ฟังเสียงพากย์ GM ซ้ำ"
            className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-300 cursor-pointer"
          >
            <Radio className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenRuleGuide}
            aria-label="เปิดคู่มือกติกา"
            title="คู่มือกติกา & สูตรคราฟต์"
            className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          {onResetToLobby && (
            <button
              type="button"
              onClick={onResetToLobby}
              aria-label="กลับล็อบบี้"
              title="รีเซ็ตกลับล็อบบี้"
              className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onExitIpadMode}
            aria-label="ออกจากโหมดจอกลาง"
            title="สลับกลับโหมดมือถือ"
            className="h-10 px-3 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ออกจอกลาง</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left / Center: Dramatic Banner + Fog-of-War Radar Map */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col p-3 sm:p-4 gap-3 overflow-hidden">
          {/* Dynamic Tactical Status / Event Strip */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${gameState.subPhase}_${gameState.lastEventId}`}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className={`shrink-0 rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 ${
                gameState.subPhase === 'game_over'
                  ? 'bg-emerald-950/85 border-emerald-500/70'
                  : isPanic || gameState.subPhase === 'horde_event' || gameState.subPhase === 'scapegoat_vote'
                  ? 'bg-rose-950/75 border-rose-500/60'
                  : 'bg-[#152030] border-slate-600/80'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="text-2xl shrink-0">
                  {gameState.subPhase === 'game_over'
                    ? '🏆'
                    : activeEventDef && gameState.subPhase === 'horde_event'
                    ? activeEventDef.emoji
                    : gameState.subPhase === 'blind_defense' ||
                      gameState.subPhase === 'defense_reveal'
                    ? '⚔️'
                    : gameState.subPhase === 'scapegoat_vote'
                    ? '⚖️'
                    : gameState.subPhase === 'infection_check'
                    ? '🩸'
                    : isPanic
                    ? '🚨'
                    : '📡'}
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-white truncate">
                    {gameState.subPhase === 'game_over' && gameState.victory
                      ? gameState.victory.headlineTh
                      : activeEventDef && gameState.subPhase === 'horde_event'
                      ? `การ์ดเหตุการณ์: ${activeEventDef.nameTh}`
                      : gameState.lastEventSummaryTh}
                  </div>
                  <p className="text-xs text-slate-300 truncate mt-0.5">
                    {gameState.subPhase === 'game_over' && gameState.victory
                      ? gameState.victory.detailTh
                      : activeEventDef && gameState.subPhase === 'horde_event'
                      ? gameState.activeEventSummaryTh
                      : gameState.subPhase === 'action' && gameState.activePlayerId
                      ? `กำลังรอคำสั่งจาก ${gameState.players[gameState.activePlayerId]?.name || ''} (เหลือ ${gameState.players[gameState.activePlayerId]?.ap ?? 0} AP)`
                      : gameState.subPhase === 'blind_defense'
                      ? 'ผู้เล่นในพื้นที่ถูกบุกกำลังเลือกอาวุธแบบปิดบนมือถือ (จอกลางจะเปิดเฉพาะพลังโจมตีรวม!)'
                      : gameState.subPhase === 'scapegoat_vote' && activeScapegoat
                      ? `โหวตแล้ว ${Object.keys(activeScapegoat.votes).length}/${activeScapegoat.voterIds.length} คน — ถ้าเสมอหรือหมดเวลา โดนกัดทุกคน!`
                      : 'ติดตามสถานะเรดาร์และวางแผนร่วมโต๊ะได้ตลอดเวลา'}
                  </p>
                </div>
              </div>

              {gameState.subPhase === 'horde_event' &&
                gameState.activeEventId &&
                onAdvanceHordeEvent && (
                  <button
                    type="button"
                    onClick={onAdvanceHordeEvent}
                    className="shrink-0 px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black cursor-pointer whitespace-nowrap"
                  >
                    เข้าสู่ช่วงป้องกัน →
                  </button>
                )}
              {gameState.subPhase === 'defense_reveal' &&
                onAdvanceDefenseReveal && (
                  <button
                    type="button"
                    onClick={onAdvanceDefenseReveal}
                    className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap"
                  >
                    ดำเนินการต่อ →
                  </button>
                )}
            </motion.div>
          </AnimatePresence>

          {/* Blind Defense / Reveal Dramatic Strip (Total Power ONLY — No Individual Leak!) */}
          {(gameState.subPhase === 'blind_defense' ||
            gameState.subPhase === 'defense_reveal') &&
            gameState.defenseTiles.length > 0 && (
              <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {gameState.defenseTiles.map((dt) => {
                  const tileDef =
                    OUTBREAK_TILES[gameState.tiles[dt.tileIndex]?.typeId || 'crossroads_start'];
                  const lockedCount = Object.keys(dt.submissions).length;
                  return (
                    <div
                      key={dt.tileIndex}
                      className={`rounded-xl border p-3 ${
                        dt.resolved
                          ? dt.succeeded
                            ? 'bg-emerald-950/60 border-emerald-500/60'
                            : 'bg-rose-950/70 border-rose-500/70'
                          : 'bg-[#131C28] border-amber-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-black">
                        <span className="truncate">
                          {tileDef.emoji} {tileDef.nameTh}
                        </span>
                        <span className="font-mono tabular-nums text-rose-300 shrink-0">
                          ฝูงซอมบี้ {dt.totalThreat}
                        </span>
                      </div>

                      {!dt.resolved ? (
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          {dt.playerIds.map((pid) => {
                            const locked = Boolean(dt.submissions[pid]);
                            return (
                              <span
                                key={pid}
                                className={`inline-flex items-center gap-1 text-xs font-bold ${
                                  locked ? 'text-emerald-300' : 'text-slate-200'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {gameState.players[pid]?.name}
                                {locked ? ' ล็อกแล้ว' : ' กำลังเลือก...'}
                              </span>
                            );
                          })}
                          <span className="ml-auto text-[11px] font-mono tabular-nums text-amber-300">
                            {lockedCount}/{dt.playerIds.length}
                          </span>
                        </div>
                      ) : (
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1 text-amber-300 font-black">
                              <Swords className="w-3.5 h-3.5" />
                              พลังโจมตีรวม: {dt.totalAttack}
                            </span>
                            <span
                              className={
                                dt.succeeded
                                  ? 'text-emerald-300 font-black'
                                  : 'text-rose-300 font-black'
                              }
                            >
                              {dt.succeeded ? 'ต้านทานสำเร็จ' : 'แนวป้องกันแตก!'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 truncate">
                            {dt.summaryTh}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

          {/* Main Radar Map Viewport */}
          <div className="flex-1 min-h-0">
            <OutbreakRadarGrid gameState={gameState} mode="ipad" />
          </div>
        </section>

        {/* Right Tactical Column: Player Roster + Live Activity Feed */}
        <aside className="w-full lg:w-80 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-700/80 bg-[#0F1724] flex flex-col max-h-[34dvh] lg:max-h-none overflow-hidden">
          {/* Player Roster */}
          <div className="p-3 border-b border-slate-700/80 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-black text-white flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
                รายชื่อผู้รอดชีวิต ({orderedPlayers.length})
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-slate-300">
                ซ่อนผลติดเชื้อลับ
              </span>
            </div>

            <div className="space-y-1.5 max-h-[38dvh] overflow-y-auto pr-1">
              {orderedPlayers.map((p) => {
                const charDef = OUTBREAK_CHARACTERS[p.characterId];
                const tileDef =
                  OUTBREAK_TILES[gameState.tiles[p.tileIndex]?.typeId || 'crossroads_start'];
                const isTurn =
                  (gameState.subPhase === 'action' &&
                    gameState.activePlayerId === p.id) ||
                  (gameState.subPhase === 'alpha_turn' &&
                    gameState.activeAlphaId === p.id);
                const defenseLocked =
                  gameState.subPhase === 'blind_defense' &&
                  gameState.defenseTiles.some((d) => Boolean(d.submissions[p.id]));

                return (
                  <div
                    key={p.id}
                    className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                      p.isAlphaZombie
                        ? 'bg-[#162512] border-lime-500/50'
                        : p.escaped
                        ? 'bg-emerald-950/60 border-emerald-500/55'
                        : isTurn
                        ? 'bg-amber-500/20 border-amber-400/80'
                        : 'bg-[#162232] border-slate-700/80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">
                        {p.isAlphaZombie ? '☣️' : charDef.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                          <span className="truncate">{p.name}</span>
                          {p.bittenThisRound && !p.isAlphaZombie && (
                            <span className="text-[10px] text-rose-300 font-black shrink-0">
                              ถูกกัด
                            </span>
                          )}
                          {defenseLocked && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-300 truncate">
                          {p.isAlphaZombie
                            ? 'Alpha Zombie (บัญชาการฝูง)'
                            : p.escaped
                            ? 'หลบหนีออกจากเขตแล้ว!'
                            : `${charDef.nameTh} · ${tileDef.nameTh}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 font-mono tabular-nums text-xs shrink-0">
                      {p.isAlphaZombie ? (
                        <Skull className="w-4 h-4 text-lime-400" />
                      ) : p.escaped ? (
                        <span className="text-emerald-300 font-black">รอด</span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-rose-300 font-black">
                          <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                          {p.hp}/{p.maxHp}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Activity Feed */}
          <div className="flex-1 min-h-0 flex flex-col p-3 overflow-hidden">
            <h2 className="text-xs font-black text-white flex items-center gap-1.5 mb-2 shrink-0">
              <AlertOctagon className="w-3.5 h-3.5 text-amber-400" />
              บันทึกเหตุการณ์สด
            </h2>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {gameState.activityFeed.map((entry) => (
                <div
                  key={entry.id}
                  className={`p-2 rounded-lg border text-[11px] leading-relaxed ${
                    entry.tone === 'danger'
                      ? 'bg-rose-950/60 border-rose-500/45 text-rose-100'
                      : entry.tone === 'zombie'
                      ? 'bg-lime-950/45 border-lime-500/40 text-lime-100'
                      : entry.tone === 'success'
                      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-100'
                      : entry.tone === 'warn'
                      ? 'bg-amber-950/50 border-amber-500/40 text-amber-100'
                      : 'bg-[#162232] border-slate-700/80 text-slate-100'
                  }`}
                >
                  <span className="font-mono tabular-nums text-[10px] text-slate-300 mr-1.5">
                    D{entry.day}
                  </span>
                  <span>{entry.textTh}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
