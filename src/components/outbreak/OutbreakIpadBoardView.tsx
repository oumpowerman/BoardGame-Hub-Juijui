import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  LogOut,
  Radio,
  RotateCcw,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/table/types';
import {
  OUTBREAK_EVENTS,
  OUTBREAK_TILES,
  OutbreakGameState,
} from '../../data/outbreakData';
import { tableAudio } from '../../utils/tableAudio';
import { OutbreakIpadBottomDock } from './OutbreakIpadBottomDock';
import { OutbreakIpadRosterDrawer } from './OutbreakIpadRosterDrawer';
import { OutbreakRadarGrid } from './OutbreakRadarGrid';
import {
  Outbreak3DCameraMode,
  OutbreakIpad3DCityBoard,
} from './three3d/OutbreakIpad3DCityBoard';
import { OutbreakTileInspectModal } from './three3d/OutbreakTileInspectModal';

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
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [cameraMode, setCameraMode] = useState<Outbreak3DCameraMode>('diorama');
  const [zoomCommand, setZoomCommand] = useState<{ nonce: number; delta: number }>({
    nonce: 0,
    delta: 0,
  });
  const [resetCameraNonce, setResetCameraNonce] = useState<number>(0);
  const [focusTileIndex, setFocusTileIndex] = useState<number | null>(null);
  const [focusNonce, setFocusNonce] = useState<number>(0);
  const [inspectedTileIndex, setInspectedTileIndex] = useState<number | null>(null);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [isRosterOpen, setIsRosterOpen] = useState<boolean>(false);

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

  // Keyboard shortcut `H` to collapse/expand bottom HUD dock (Cinema / Zen mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        setIsDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleWebGLError = useCallback(() => {
    setWebglFailed(true);
    setViewMode('2d');
  }, []);

  const handleFocusTile = useCallback((tileIndex: number) => {
    setFocusTileIndex(tileIndex);
    setFocusNonce((n) => n + 1);
  }, []);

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
      {/* Slim Top Tactical Command Header */}
      <header
        className={`h-15 shrink-0 px-3.5 sm:px-4 border-b flex items-center justify-between gap-3 overflow-x-clip z-20 ${
          isPanic
            ? 'bg-[#190C11] border-rose-500/45'
            : 'bg-[#0E1621] border-emerald-500/30'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-lg shrink-0">
            ☣️
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-200 font-mono tabular-nums">
              <span className="font-black text-emerald-300">#{room.roomCode}</span>
              <span aria-hidden="true">·</span>
              <span>
                วันที่ {gameState.day}/{gameState.maxDays}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isPanic
                    ? 'text-rose-300 font-black'
                    : 'text-emerald-300 font-bold'
                }
              >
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

        {/* Right Utility Controls */}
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
            className="h-10 px-3 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-700/60 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ออกจอกลาง</span>
          </button>
        </div>
      </header>

      {/* Full-Viewport 3D / 2D Stage Container */}
      <main className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
        {viewMode === '3d' && !webglFailed ? (
          <OutbreakIpad3DCityBoard
            gameState={gameState}
            cameraMode={cameraMode}
            zoomCommand={zoomCommand}
            resetCameraNonce={resetCameraNonce}
            focusTileIndex={focusTileIndex}
            focusNonce={focusNonce}
            isPaused={inspectedTileIndex !== null}
            onInspectTile={setInspectedTileIndex}
            onWebGLError={handleWebGLError}
          />
        ) : (
          <div className="w-full h-full p-3 sm:p-4 pt-24 pb-24 overflow-y-auto bg-[#0A1019]">
            <OutbreakRadarGrid
              gameState={gameState}
              mode="ipad"
              onSelectTile={setInspectedTileIndex}
            />
          </div>
        )}

        {/* Top Floating Compact Event & Defense Strip (Non-Blocking Center Viewport) */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-col items-center gap-2">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${gameState.subPhase}_${gameState.lastEventId}`}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto w-full max-w-3xl rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-lg ${
                gameState.subPhase === 'game_over'
                  ? 'bg-[#082B20]/94 border-emerald-500/75'
                  : isPanic ||
                    gameState.subPhase === 'horde_event' ||
                    gameState.subPhase === 'scapegoat_vote'
                  ? 'bg-[#2A0E16]/94 border-rose-500/65'
                  : 'bg-[#101A28]/92 border-slate-600/80'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="text-xl shrink-0">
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
                  <p className="text-[11px] sm:text-xs text-slate-300 truncate mt-0.5">
                    {gameState.subPhase === 'game_over' && gameState.victory
                      ? gameState.victory.detailTh
                      : activeEventDef && gameState.subPhase === 'horde_event'
                      ? gameState.activeEventSummaryTh
                      : gameState.subPhase === 'action' && gameState.activePlayerId
                      ? `กำลังรอคำสั่งจาก ${
                          gameState.players[gameState.activePlayerId]?.name || ''
                        } (เหลือ ${
                          gameState.players[gameState.activePlayerId]?.ap ?? 0
                        } AP) · แตะที่ตึก 3D เพื่อดูข้อมูลช่อง`
                      : gameState.subPhase === 'blind_defense'
                      ? 'ผู้เล่นในพื้นที่ถูกบุกกำลังเลือกอาวุธแบบปิดบนมือถือ (จอกลางจะเปิดเฉพาะพลังโจมตีรวม!)'
                      : gameState.subPhase === 'scapegoat_vote' && activeScapegoat
                      ? `โหวตแล้ว ${Object.keys(activeScapegoat.votes).length}/${
                          activeScapegoat.voterIds.length
                        } คน — ถ้าเสมอหรือหมดเวลา โดนกัดทุกคน!`
                      : 'ลากหมุน 360° · สองนิ้วซูม · แตะอาคารเพื่อดูรายละเอียดสถานที่'}
                  </p>
                </div>
              </div>

              {gameState.subPhase === 'horde_event' &&
                gameState.activeEventId &&
                onAdvanceHordeEvent && (
                  <button
                    type="button"
                    onClick={onAdvanceHordeEvent}
                    className="shrink-0 min-h-[38px] px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black cursor-pointer whitespace-nowrap"
                  >
                    เข้าสู่ช่วงป้องกัน →
                  </button>
                )}
              {gameState.subPhase === 'defense_reveal' &&
                onAdvanceDefenseReveal && (
                  <button
                    type="button"
                    onClick={onAdvanceDefenseReveal}
                    className="shrink-0 min-h-[38px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap"
                  >
                    ดำเนินการต่อ →
                  </button>
                )}
            </motion.div>
          </AnimatePresence>

          {/* Blind Defense / Reveal Dramatic Cards (Total Power ONLY — Zero Individual Leak!) */}
          {(gameState.subPhase === 'blind_defense' ||
            gameState.subPhase === 'defense_reveal') &&
            gameState.defenseTiles.length > 0 && (
              <div className="pointer-events-auto w-full max-w-3xl grid grid-cols-1 sm:grid-cols-2 gap-2">
                {gameState.defenseTiles.map((dt) => {
                  const tileDef =
                    OUTBREAK_TILES[
                      gameState.tiles[dt.tileIndex]?.typeId || 'crossroads_start'
                    ];
                  const lockedCount = Object.keys(dt.submissions).length;
                  return (
                    <div
                      key={dt.tileIndex}
                      className={`rounded-xl border px-3 py-2.5 ${
                        dt.resolved
                          ? dt.succeeded
                            ? 'bg-[#09281E]/95 border-emerald-500/70'
                            : 'bg-[#2C0E17]/95 border-rose-500/75'
                          : 'bg-[#101927]/94 border-amber-500/50'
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
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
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
                        <div className="mt-1.5 space-y-0.5">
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
        </div>

        {/* Collapsible Right Roster & Live Feed Drawer */}
        <OutbreakIpadRosterDrawer
          isOpen={isRosterOpen}
          onClose={() => setIsRosterOpen(false)}
          gameState={gameState}
          orderedPlayers={orderedPlayers}
          onFocusTile={viewMode === '3d' ? handleFocusTile : undefined}
        />

        {/* Collapsible Bottom Control Dock */}
        <OutbreakIpadBottomDock
          isCollapsed={isDockCollapsed}
          onToggleCollapse={() => setIsDockCollapsed((c) => !c)}
          viewMode={viewMode}
          webglFailed={webglFailed}
          onToggleViewMode={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
          cameraMode={cameraMode}
          onToggleCameraMode={() =>
            setCameraMode((c) => (c === 'diorama' ? 'overhead' : 'diorama'))
          }
          onZoomIn={() =>
            setZoomCommand((z) => ({ nonce: z.nonce + 1, delta: -1.8 }))
          }
          onZoomOut={() =>
            setZoomCommand((z) => ({ nonce: z.nonce + 1, delta: 1.8 }))
          }
          onResetCamera={() => setResetCameraNonce((n) => n + 1)}
          isRosterOpen={isRosterOpen}
          onToggleRoster={() => setIsRosterOpen((o) => !o)}
          playerCount={orderedPlayers.length}
        />
      </main>

      {/* Tap-to-Inspect 3D Tile Modal (Fog-of-War & Secret-Safe) */}
      <OutbreakTileInspectModal
        gameState={gameState}
        tileIndex={inspectedTileIndex}
        onClose={() => setInspectedTileIndex(null)}
      />
    </div>
  );
};
