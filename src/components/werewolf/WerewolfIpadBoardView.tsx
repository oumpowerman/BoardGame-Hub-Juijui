import React from 'react';
import {
  ArrowRight,
  BookOpen,
  FastForward,
  LogOut,
  Moon,
  Plus,
  RotateCcw,
  Skull,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Vote,
} from 'lucide-react';
import {
  FirestorePlayer,
  FirestoreRoom,
  getWerewolfStateFromRoom,
} from '../../firebase/tableService';
import { WEREWOLF_ROLE_META } from '../../data/werewolfData';
import { getActiveNightStepRole } from '../../utils/werewolfEngine';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

interface WerewolfIpadBoardViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  remainingSeconds: number | null;
  isBusy: boolean;
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (v: boolean) => void;
  isSfxEnabled: boolean;
  setIsSfxEnabled: (v: boolean) => void;
  ttsSnapshot: TtsStatusSnapshot;
  activeSpeakerMode: 'ipad' | 'host';
  isDesignatedSpeaker: boolean;
  onReplayGm: () => void;
  onToggleSpeakerMode: () => void;
  onOpenRuleGuide: () => void;
  onExitIpadMode: () => void;
  onForceStartNight?: () => void;
  onForceSkipNightStep?: () => void;
  onExtendDiscussion?: () => void;
  onStartVoting?: () => void;
  onForceResolveVotes?: () => void;
  onResetToLobby?: () => void;
}

function formatClock(secs: number | null): string {
  if (secs === null) return '00:00';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const WerewolfIpadBoardView: React.FC<WerewolfIpadBoardViewProps> = ({
  room,
  players,
  remainingSeconds,
  isBusy,
  isVoiceEnabled,
  setIsVoiceEnabled,
  isSfxEnabled,
  setIsSfxEnabled,
  activeSpeakerMode,
  onReplayGm,
  onToggleSpeakerMode,
  onOpenRuleGuide,
  onExitIpadMode,
  onForceStartNight,
  onForceSkipNightStep,
  onExtendDiscussion,
  onStartVoting,
  onForceResolveVotes,
  onResetToLobby,
}) => {
  const ww = getWerewolfStateFromRoom(room, players.length);
  const seats = Object.values(ww.seatRoles);
  const activeNightRole = getActiveNightStepRole(ww);
  const activeNightMeta = activeNightRole
    ? WEREWOLF_ROLE_META[activeNightRole]
    : null;

  return (
    <div className="min-h-dvh w-full bg-gradient-to-b from-[#090b1a] via-[#0e1229] to-[#080a16] text-slate-100 flex flex-col">
      {/* Slim Top Centerpiece Bar */}
      <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-indigo-500/25 bg-[#0c0f22]/90 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xl shrink-0" aria-hidden="true">
            🐺
          </span>
          <span className="font-black text-sm sm:text-base text-white truncate">
            คืนหมาป่า · จอกลางโต๊ะ
          </span>
          <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/20 border border-indigo-400/40 font-mono text-xs font-black tabular-nums text-indigo-200 shrink-0">
            #{room.roomCode}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleSpeakerMode}
            className="h-9 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-indigo-200 whitespace-nowrap cursor-pointer"
          >
            ลำโพง: {activeSpeakerMode === 'ipad' ? 'iPad' : 'โฮสต์'}
          </button>
          <button
            type="button"
            aria-label={isVoiceEnabled ? 'ปิดเสียงพากย์' : 'เปิดเสียงพากย์'}
            onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            {isVoiceEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>
          <button
            type="button"
            aria-label="เปิดปิดเอฟเฟกต์เสียง"
            onClick={() => setIsSfxEnabled(!isSfxEnabled)}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${
              isSfxEnabled
                ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
                : 'bg-slate-800 border-slate-700 text-slate-500'
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onReplayGm}
            className="h-9 px-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black whitespace-nowrap cursor-pointer"
          >
            พูดซ้ำ
          </button>
          <button
            type="button"
            aria-label="เปิดกติกา"
            onClick={onOpenRuleGuide}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="ออกจากโหมดจอกลาง iPad"
            onClick={onExitIpadMode}
            className="h-9 px-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ออก</span>
          </button>
        </div>
      </header>

      {/* Main Centerpiece Arena */}
      <main className="flex-1 p-5 sm:p-8 max-w-5xl w-full mx-auto flex flex-col justify-between gap-6">
        {/* LOBBY */}
        {room.status === 'lobby' && (
          <div className="my-auto text-center space-y-6">
            <div className="space-y-2">
              <p className="text-sm font-bold text-indigo-300">
                สแกน QR หรือกรอกรหัสห้องบนมือถือเพื่อเข้าสู่หมู่บ้าน
              </p>
              <div className="text-6xl sm:text-7xl font-black font-mono tabular-nums tracking-widest text-white">
                #{room.roomCode}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-2 rounded-2xl bg-slate-900/90 border border-indigo-500/30 text-sm font-black text-white"
                >
                  {p.id.startsWith('bot_') ? '🤖 ' : '🌕 '}
                  {p.name}
                </div>
              ))}
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 max-w-2xl mx-auto space-y-2">
              <div className="text-xs font-bold text-slate-400">
                สำรับการ์ดที่ตั้งไว้ ({ww.selectedDeck.length} ใบ)
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {ww.selectedDeck.map((rId, idx) => (
                  <span
                    key={`${rId}_${idx}`}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${WEREWOLF_ROLE_META[rId].badgeClass}`}
                  >
                    {WEREWOLF_ROLE_META[rId].emoji}{' '}
                    {WEREWOLF_ROLE_META[rId].nameTh}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* DEAL ROLES */}
        {room.status === 'ww_deal_roles' && (
          <div className="my-auto text-center space-y-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-xs font-black text-indigo-200">
                รอบที่ {ww.roundNumber} · แจกการ์ดบทบาท
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-white">
                ทุกคนแอบดูการ์ดบทบาทบนมือถือตัวเอง
              </h2>
              <p className="text-sm text-slate-300 font-mono tabular-nums">
                พร้อมหลับตาแล้ว {seats.filter((s) => s.hasPeekedDeal).length}/
                {seats.length} คน
              </p>
            </div>

            <div className="max-w-3xl mx-auto">
              <WaitingPlayersNotice
                theme="dark"
                waitingPlayers={seats
                  .filter((s) => !s.hasPeekedDeal)
                  .map((s) => ({ id: s.playerId, name: s.playerName }))}
                totalCount={seats.length}
                completedLabel="พร้อมหลับตาแล้ว"
                waitingLabel="เหลือยังไม่กดพร้อมหลับตา"
                allReadyLabel="ทุกคนพร้อมหลับตาครบแล้ว!"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 max-w-3xl mx-auto">
              {seats.map((s) => (
                <div
                  key={s.playerId}
                  className={`p-3 rounded-2xl border text-center ${
                    s.hasPeekedDeal
                      ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                      : 'bg-slate-900/80 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="text-sm font-black truncate">{s.playerName}</div>
                  <div className="text-xs mt-1">
                    {s.hasPeekedDeal ? 'พร้อมแล้ว ✓' : 'กำลังดูการ์ด...'}
                  </div>
                </div>
              ))}
            </div>

            {onForceStartNight && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onForceStartNight}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                <span>เริ่มค่ำคืนหมาป่าทันที</span>
              </button>
            )}
          </div>
        )}

        {/* NIGHT PHASE */}
        {room.status === 'ww_night' && (
          <div className="my-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-sm font-black text-indigo-200">
              <Moon className="w-4 h-4" />
              <span>
                ค่ำคืนหมาป่า · ขั้นตอน{' '}
                {Math.min(ww.nightStepIndex + 1, ww.nightQueue.length)}/
                {ww.nightQueue.length}
              </span>
            </div>

            <div className="space-y-3">
              <div className="text-7xl" aria-hidden="true">
                {activeNightMeta?.emoji || '🌙'}
              </div>
              <h2 className="text-3xl sm:text-5xl font-black text-white">
                {activeNightMeta
                  ? `${activeNightMeta.nameTh} ลืมตาขึ้น`
                  : 'กำลังเข้าสู่รุ่งเช้า...'}
              </h2>
              {activeNightMeta && (
                <p className="text-base sm:text-lg text-indigo-200 max-w-2xl mx-auto">
                  {activeNightMeta.gmWakeScriptTh}
                </p>
              )}
            </div>

            {/* 3 Face-Down Center Cards */}
            <div className="grid grid-cols-3 gap-4 max-w-md mx-auto pt-2">
              {ww.centerCards.map((c) => (
                <div
                  key={c.slotIndex}
                  className="p-4 rounded-2xl bg-indigo-950/60 border-2 border-indigo-500/40 text-center space-y-1"
                >
                  <div className="text-3xl">🃏</div>
                  <div className="text-xs font-bold text-indigo-200">
                    {c.labelTh}
                  </div>
                </div>
              ))}
            </div>

            {onForceSkipNightStep && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onForceSkipNightStep}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>ข้ามไปคิวถัดไป</span>
              </button>
            )}
          </div>
        )}

        {/* DAWN DISCUSSION */}
        {room.status === 'ww_discussion' && (
          <div className="my-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-sm font-black text-amber-200">
              <Sun className="w-4 h-4" />
              <span>อรุณสวัสดิ์! ถกเถียงจับผิดมนุษย์หมาป่า</span>
            </div>

            <div
              className={`text-7xl sm:text-8xl font-black font-mono tabular-nums ${
                remainingSeconds !== null && remainingSeconds <= 30
                  ? 'text-rose-400'
                  : 'text-white'
              }`}
            >
              {formatClock(remainingSeconds)}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 max-w-3xl mx-auto">
              {ww.selectedDeck.map((rId, idx) => (
                <span
                  key={`${rId}_${idx}`}
                  className={`px-3 py-1 rounded-xl border text-xs sm:text-sm font-bold ${WEREWOLF_ROLE_META[rId].badgeClass}`}
                >
                  {WEREWOLF_ROLE_META[rId].emoji}{' '}
                  {WEREWOLF_ROLE_META[rId].nameTh}
                </span>
              ))}
            </div>

            <div className="flex items-center justify-center gap-3">
              {onExtendDiscussion && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onExtendDiscussion}
                  className="min-h-[46px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่ม 1 นาที</span>
                </button>
              )}
              {onStartVoting && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onStartVoting}
                  className="min-h-[46px] px-6 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer"
                >
                  <Vote className="w-4 h-4" />
                  <span>เปิดหีบโหวตทันที</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* SIMULTANEOUS VOTING */}
        {room.status === 'ww_voting' && (
          <div className="my-auto text-center space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl sm:text-4xl font-black text-rose-300">
                โหวตชี้ตัวมนุษย์หมาป่าพร้อมกัน!
              </h2>
              <p className="text-base font-mono tabular-nums text-slate-300">
                ลงคะแนนแล้ว {Object.keys(ww.votes).length}/{seats.length} คน
              </p>
            </div>
            <div className="max-w-4xl mx-auto">
              <WaitingPlayersNotice
                theme="dark"
                waitingPlayers={seats
                  .filter((s) => !ww.votes[s.playerId])
                  .map((s) => ({ id: s.playerId, name: s.playerName }))}
                totalCount={seats.length}
                completedLabel="ลงคะแนนแล้ว"
                waitingLabel="เหลือยังไม่กดโหวต"
                allReadyLabel="ทุกคนลงคะแนนครบแล้ว!"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 max-w-4xl mx-auto">
              {seats.map((s) => {
                const locked = Boolean(ww.votes[s.playerId]);
                return (
                  <div
                    key={s.playerId}
                    className={`p-3.5 rounded-2xl border text-center ${
                      locked
                        ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-sm font-black truncate">
                      {s.playerName}
                    </div>
                    <div className="text-xs mt-1">
                      {locked ? 'ล็อกโหวตแล้ว ✓' : 'กำลังเลือก...'}
                    </div>
                  </div>
                );
              })}
            </div>
            {onForceResolveVotes && Object.keys(ww.votes).length > 0 && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onForceResolveVotes}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-black cursor-pointer"
              >
                เปิดผลโหวตเลย
              </button>
            )}
          </div>
        )}

        {/* FINISHED */}
        {room.status === 'ww_finished' && ww.resolution && (
          <div className="space-y-5">
            <div className="p-5 rounded-3xl bg-slate-900/95 border border-indigo-400/50 text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Trophy className="w-4 h-4" />
                <span>สรุปผลค่ำคืนที่ {ww.roundNumber}</span>
              </div>
              <h2 className="text-3xl font-black text-white">
                {ww.resolution.headlineTh}
              </h2>
              <p className="text-sm text-slate-200 max-w-2xl mx-auto">
                {ww.resolution.summaryTh}
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {seats.map((s) => {
                const initMeta = WEREWOLF_ROLE_META[s.initialRole];
                const finalMeta = WEREWOLF_ROLE_META[s.currentRole];
                const isElim = ww.resolution!.eliminatedIds.includes(s.playerId);
                return (
                  <div
                    key={s.playerId}
                    className={`p-3 rounded-2xl border space-y-1.5 ${
                      isElim
                        ? 'bg-rose-950/40 border-rose-500/60'
                        : 'bg-slate-900/90 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-sm text-white truncate flex items-center gap-1.5">
                        {isElim && (
                          <Skull className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                        {s.playerName}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
                        {ww.resolution!.voteTally[s.playerId] ?? 0} โหวต
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs flex-wrap">
                      <span className="text-slate-300">
                        {initMeta.emoji} {initMeta.nameTh}
                      </span>
                      {s.initialRole !== s.currentRole && (
                        <>
                          <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                          <span className="font-black text-amber-200">
                            {finalMeta.emoji} {finalMeta.nameTh}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-xl mx-auto">
              {ww.centerCards.map((c) => {
                const finalMeta = WEREWOLF_ROLE_META[c.currentRole];
                return (
                  <div
                    key={c.slotIndex}
                    className="p-3 rounded-2xl bg-slate-900/90 border border-indigo-500/30 text-center"
                  >
                    <div className="text-[11px] text-slate-400">{c.labelTh}</div>
                    <div className="text-2xl mt-0.5">{finalMeta.emoji}</div>
                    <div className="text-xs font-black text-white">
                      {finalMeta.nameTh}
                    </div>
                  </div>
                );
              })}
            </div>

            {onResetToLobby && (
              <div className="text-center">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onResetToLobby}
                  className="min-h-[46px] px-6 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>เล่นรอบใหม่ (กลับล็อบบี้)</span>
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
