import React from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Coins,
  Flame,
  Gem,
  Hammer,
  Layers,
  Lock,
  Radio,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Tablet,
  Volume2,
  VolumeX,
  LogOut,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';
import {
  SABOTEUR_ROLES,
  SabRoleId,
  getSabToolLabel,
} from '../../data/saboteurCards';
import { countVisibleCrystals } from '../../utils/saboteurEngine';
import {
  computeSaboteurRolePoolBreakdown,
  resolveSabRoleConfig,
} from '../../utils/saboteurRoleConfig';
import { SaboteurMineBoard } from './SaboteurMineBoard';

interface SaboteurIpadBoardViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (v: boolean) => void;
  ttsSnapshot: TtsStatusSnapshot;
  activeSpeakerMode: 'ipad' | 'host';
  isDesignatedSpeaker: boolean;
  onReplayGm: () => void;
  onToggleSpeakerMode: () => void;
  onOpenRoleGuide: () => void;
  onExitIpadMode: () => void;
  onForceStartPlaying?: () => void;
  onAdvanceNextRound?: () => void;
  onResetToLobby?: () => void;
}

export const SaboteurIpadBoardView: React.FC<SaboteurIpadBoardViewProps> = ({
  room,
  players,
  isVoiceEnabled,
  setIsVoiceEnabled,
  ttsSnapshot,
  activeSpeakerMode,
  isDesignatedSpeaker,
  onReplayGm,
  onToggleSpeakerMode,
  onOpenRoleGuide,
  onExitIpadMode,
  onForceStartPlaying,
  onAdvanceNextRound,
  onResetToLobby,
}) => {
  const board = room.sabBoard || {};
  const roleConfig = resolveSabRoleConfig(room);
  const poolBreakdown = computeSaboteurRolePoolBreakdown(
    Math.max(3, players.length),
    roleConfig
  );
  const crystalsCount = countVisibleCrystals(board);
  const deckCount = room.sabDeck?.length ?? 0;
  const currentRound = room.sabRoundNumber || 1;
  const totalRounds = room.sabTotalRounds || 3;
  const activePlayer = players.find((p) => p.id === room.sabCurrentPlayerId);
  const goldScores = room.sabGoldScores || {};
  const showRoleReveal =
    room.status === 'saboteur_round_end' ||
    room.status === 'saboteur_game_over';

  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  const renderToolIcon = (tool: 'pickaxe' | 'lantern' | 'cart') => {
    if (tool === 'pickaxe') return <Hammer className="w-3.5 h-3.5" />;
    if (tool === 'lantern') return <Flame className="w-3.5 h-3.5" />;
    return <Sparkles className="w-3.5 h-3.5" />;
  };

  return (
    <div className="h-dvh w-full overflow-hidden flex flex-col bg-[#120e0c] text-stone-100 select-none">
      {/* Slim Top HUD Bar (Single Row) */}
      <header className="h-14 shrink-0 px-4 border-b border-amber-900/40 bg-[#1a1411] flex items-center justify-between gap-3 overflow-x-clip">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/40 shrink-0">
            <Tablet className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-black text-amber-300 tracking-wide">
              SABOTEUR 2 · โต๊ะ {room.roomCode}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-xs font-bold text-stone-300 tabular-nums shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-stone-800/90 border border-stone-700">
              รอบ {currentRound}/{totalRounds}
            </span>
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-800/90 border border-stone-700">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              กองจั่ว {deckCount}
            </span>
            {roleConfig.enableGeologist && (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/70 border border-cyan-700/50 text-cyan-300">
                <Gem className="w-3.5 h-3.5" />
                คริสตัล {crystalsCount}
              </span>
            )}
          </div>

          {activePlayer && room.status === 'saboteur_playing' && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-500 text-stone-950 text-xs font-black truncate min-w-0">
              <span className="w-2 h-2 rounded-full bg-stone-950 animate-pulse shrink-0" />
              <span className="truncate">เทิร์น: {activePlayer.name}</span>
            </div>
          )}
        </div>

        {/* Audio & Utility Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleSpeakerMode}
            className="h-9 px-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-bold text-stone-200 flex items-center gap-1.5 cursor-pointer"
            title="สลับลำโพง GM ระหว่าง iPad กับเครื่องโฮสต์"
            aria-label="สลับลำโพง GM"
          >
            <Radio className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">
              ลำโพง: {activeSpeakerMode === 'ipad' ? 'iPad' : 'โฮสต์'}
            </span>
          </button>

          <button
            type="button"
            onClick={onReplayGm}
            className="h-9 w-9 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-300 flex items-center justify-center cursor-pointer"
            title="ฟังประกาศล่าสุดซ้ำ"
            aria-label="ฟังประกาศล่าสุดซ้ำ"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
            className={`h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer ${
              isVoiceEnabled
                ? 'bg-emerald-900/50 border-emerald-600/60 text-emerald-300'
                : 'bg-stone-800 border-stone-700 text-stone-400'
            }`}
            title={isVoiceEnabled ? 'ปิดเสียง GM' : 'เปิดเสียง GM'}
            aria-label={isVoiceEnabled ? 'ปิดเสียง GM' : 'เปิดเสียง GM'}
          >
            {isVoiceEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenRoleGuide}
            className="h-9 w-9 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 flex items-center justify-center cursor-pointer"
            title="คู่มือบทบาทและการ์ด Saboteur 2"
            aria-label="คู่มือบทบาท"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onExitIpadMode}
            className="h-9 px-2.5 rounded-xl bg-stone-800 hover:bg-rose-900/70 border border-stone-700 text-stone-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="ออกจากโหมดจอกลาง iPad"
            aria-label="ออกจากโหมดจอกลาง iPad"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">ออก</span>
          </button>
        </div>
      </header>

      {/* One-Tap Audio Unlock Banner if browser paused autoplay */}
      {needsAudioUnlock && (
        <button
          type="button"
          onClick={onReplayGm}
          className="w-full py-2 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          แตะแถบนี้ 1 ครั้งเพื่อปลดล็อกเสียงพากย์ GM ภาษาไทยและเอฟเฟกต์เหมืองบน iPad
        </button>
      )}

      {/* Main Split Tabletop Layout */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left/Center: Large Shared Mine Map */}
        <main className="flex-1 min-w-0 flex flex-col p-3 sm:p-4 gap-3 overflow-y-auto">
          {/* Last Event Ribbon (non-obstructive) */}
          {room.sabLastEvent && (
            <motion.div
              key={room.sabLastEvent.id}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-950/90 via-stone-900 to-stone-900 border border-amber-600/40 flex items-center justify-between gap-3 shrink-0"
            >
              <p className="text-sm font-bold text-amber-100 truncate">
                {room.sabLastEvent.summaryTh}
              </p>
              <span className="text-[11px] font-bold text-amber-400/90 shrink-0">
                {room.sabLastEvent.actorName}
              </span>
            </motion.div>
          )}

          {/* Phase Banner: Role Deal */}
          {room.status === 'saboteur_role_deal' && (
            <div className="p-4 rounded-2xl bg-amber-950/60 border border-amber-500/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="text-base font-black text-amber-300">
                  แจกบทบาทลับรอบที่ {currentRound}/{totalRounds} แล้ว!
                </h2>
                <p className="text-xs text-stone-300 mt-0.5">
                  ให้ทุกคนกดค้างดูบทบาทบนมือถือของตัวเองแล้วกด &ldquo;พร้อมขุด&rdquo; (พร้อมแล้ว{' '}
                  {players.filter((p) => p.roleAcknowledged).length}/{players.length} คน)
                </p>
              </div>
              {onForceStartPlaying && (
                <button
                  type="button"
                  onClick={onForceStartPlaying}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs cursor-pointer"
                >
                  เปิดเหมืองเริ่มเล่นทันที
                </button>
              )}
            </div>
          )}

          {/* Phase Banner: Round End / Game Over Summary */}
          {(room.status === 'saboteur_round_end' ||
            room.status === 'saboteur_game_over') &&
            room.sabRoundSummary && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-900/70 via-stone-900 to-amber-950/70 border border-amber-400/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="text-xs font-black text-amber-300 uppercase tracking-wider">
                    {room.status === 'saboteur_game_over'
                      ? 'จบการแข่งขันครบทุกรอบ!'
                      : `สรุปผลรอบที่ ${currentRound}/${totalRounds}`}
                  </div>
                  <h2 className="text-lg font-black text-white mt-0.5">
                    {room.sabRoundSummary.winnerSummaryTh}
                  </h2>
                  {room.sabRoundSummary.theftLogs.length > 0 && (
                    <p className="text-xs text-amber-200 mt-1">
                      {room.sabRoundSummary.theftLogs.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {room.status === 'saboteur_round_end' &&
                    (room.sabPendingTheftIds?.length || 0) === 0 &&
                    onAdvanceNextRound && (
                      <button
                        type="button"
                        onClick={onAdvanceNextRound}
                        className="px-5 py-2.5 min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-sm cursor-pointer"
                      >
                        {currentRound < totalRounds
                          ? `เริ่มรอบที่ ${currentRound + 1}/${totalRounds}`
                          : 'ประกาศแชมป์เหมืองทอง!'}
                      </button>
                    )}

                  {room.status === 'saboteur_game_over' && onResetToLobby && (
                    <button
                      type="button"
                      onClick={onResetToLobby}
                      className="px-5 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-sm cursor-pointer"
                    >
                      เล่นรอบใหม่ (กลับล็อบบี้)
                    </button>
                  )}
                </div>
              </div>
            )}

          {/* Shared Mine Board */}
          <div className="flex-1 flex items-center justify-center min-h-[340px]">
            <SaboteurMineBoard
              board={board}
              highlightCoord={room.sabLastEvent?.highlightCoord}
              sizeMode="ipad"
            />
          </div>
        </main>

        {/* Right Sidebar: Seated Miners Public Status Rail */}
        <aside className="w-72 lg:w-80 shrink-0 border-l border-amber-900/40 bg-[#181310] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-800 flex items-center justify-between shrink-0">
            <h3 className="text-xs font-black text-amber-300 uppercase tracking-wider">
              คนแคระในเหมือง ({players.length})
            </h3>
            <span className="text-[11px] font-bold text-stone-400">
              สถานะสาธารณะ
            </span>
          </div>

          {/* Public Active Roles Lineup (Never reveals who holds which role) */}
          <div className="px-4 py-2.5 border-b border-stone-800/90 bg-stone-950/50 shrink-0 space-y-1">
            <div className="text-[11px] font-bold text-stone-400 flex items-center justify-between gap-2 tabular-nums">
              <span>บทบาทที่เปิดเล่นในรอบนี้</span>
              <span>สำรอง {poolBreakdown.spareCount} ใบ</span>
            </div>
            <div className="text-[11px] font-semibold text-stone-200 leading-relaxed flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
              {poolBreakdown.activeRoles.map((roleId, idx) => {
                const meta = SABOTEUR_ROLES[roleId];
                const label =
                  meta.teamLabel === 'ทีมน้ำเงิน' || meta.teamLabel === 'ทีมเขียว'
                    ? meta.teamLabel
                    : meta.nameTh.split(' (')[0];
                return (
                  <React.Fragment key={roleId}>
                    {idx > 0 && (
                      <span className="text-stone-600" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span className="whitespace-nowrap">
                      {meta.emoji} {label} ×{poolBreakdown.counts[roleId]}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {players.map((p) => {
              const isTurn =
                room.status === 'saboteur_playing' &&
                room.sabCurrentPlayerId === p.id;
              const gold = goldScores[p.id] ?? p.sabGold ?? 0;
              const lastGain = p.sabLastRoundGold ?? 0;
              const broken = p.sabBrokenTools || [];
              const handCount = p.sabHand?.length ?? 0;
              const roleMeta =
                showRoleReveal && p.role
                  ? SABOTEUR_ROLES[p.role as SabRoleId]
                  : null;

              return (
                <div
                  key={p.id}
                  className={`p-3 rounded-2xl border transition-colors ${
                    isTurn
                      ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.18)]'
                      : 'bg-stone-900/80 border-stone-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-stone-800 border border-stone-700 flex items-center justify-center text-xs font-black text-amber-300 shrink-0 overflow-hidden">
                        {p.avatarUrl ? (
                          <img
                            src={p.avatarUrl}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          p.name.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate">
                            {p.name}
                          </span>
                          {isTurn && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-stone-950 text-[10px] font-black shrink-0">
                              กำลังเล่น
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400 tabular-nums">
                          ไพ่ในมือ {handCount} ใบ
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0 tabular-nums">
                      <span className="flex items-center gap-1 text-sm font-black text-amber-400">
                        <Coins className="w-3.5 h-3.5" />
                        {gold}
                      </span>
                      {showRoleReveal && lastGain > 0 && (
                        <span className="text-[10px] font-black text-emerald-400">
                          +{lastGain} รอบนี้
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Public Status Badges (Broken Tools, Jail, Theft) */}
                  {(broken.length > 0 || p.sabJailed || p.sabHasTheft) && (
                    <div className="mt-2 pt-2 border-t border-stone-800/80 flex flex-wrap gap-1.5">
                      {broken.map((tool) => (
                        <span
                          key={tool}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-950/90 border border-rose-600/60 text-rose-200 text-[10px] font-bold"
                        >
                          {renderToolIcon(tool)}
                          {getSabToolLabel(tool)}พัง
                        </span>
                      ))}
                      {p.sabJailed && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-900 border border-rose-500 text-white text-[10px] font-black">
                          <Lock className="w-3 h-3" />
                          ติดกรงขัง
                        </span>
                      )}
                      {p.sabHasTheft && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-900/80 border border-amber-500/70 text-amber-200 text-[10px] font-bold">
                          <ShoppingBag className="w-3 h-3" />
                          จ้องขโมยทอง
                        </span>
                      )}
                    </div>
                  )}

                  {/* Revealed Role ONLY on Round End / Game Over */}
                  {roleMeta && (
                    <div className="mt-2 pt-2 border-t border-stone-800/80 flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-black ${roleMeta.badgeColor}`}
                      >
                        <span>{roleMeta.emoji}</span>
                        {roleMeta.nameTh}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
