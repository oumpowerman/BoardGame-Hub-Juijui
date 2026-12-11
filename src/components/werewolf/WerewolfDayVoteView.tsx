import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  History,
  Plus,
  RotateCcw,
  Skull,
  Sun,
  Trophy,
  Vote,
} from 'lucide-react';
import {
  FirestorePlayer,
  FirestoreRoom,
  getWerewolfStateFromRoom,
} from '../../firebase/tableService';
import { WEREWOLF_ROLE_META, WerewolfRoleId } from '../../data/werewolfData';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

interface WerewolfDayVoteViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  isBusy: boolean;
  remainingSeconds: number | null;
  onExtendDiscussion: () => void;
  onStartVoting: () => void;
  onSubmitVote: (targetUid: string) => void;
  onForceResolveVotes: () => void;
  onPlayAgain: () => void;
}

function formatClock(secs: number | null): string {
  if (secs === null) return '00:00';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const WerewolfDayVoteView: React.FC<WerewolfDayVoteViewProps> = ({
  room,
  players,
  currentUid,
  isHost,
  isBusy,
  remainingSeconds,
  onExtendDiscussion,
  onStartVoting,
  onSubmitVote,
  onForceResolveVotes,
  onPlayAgain,
}) => {
  const ww = getWerewolfStateFromRoom(room, players.length);
  const mySeat = ww.seatRoles[currentUid];
  const seats = Object.values(ww.seatRoles);

  const [showMyMemory, setShowMyMemory] = useState(false);
  const [selectedVoteTarget, setSelectedVoteTarget] = useState<string>('');
  const [privateClaims, setPrivateClaims] = useState<
    Record<string, WerewolfRoleId | ''>
  >({});

  useEffect(() => {
    setSelectedVoteTarget('');
  }, [ww.roundNumber, room.status]);

  const uniqueDeckRoles = Array.from(new Set(ww.selectedDeck));

  // =========================================================================
  // PHASE 3: DAWN DISCUSSION
  // =========================================================================
  if (room.status === 'ww_discussion') {
    const isUrgent = remainingSeconds !== null && remainingSeconds <= 30;
    const myInitialMeta = mySeat ? WEREWOLF_ROLE_META[mySeat.initialRole] : null;

    return (
      <div className="max-w-xl mx-auto space-y-4">
        {/* Dawn Countdown Card */}
        <div
          className={`p-5 rounded-3xl border text-center space-y-3 ${
            isUrgent
              ? 'bg-rose-950/60 border-rose-500/70'
              : 'bg-gradient-to-br from-amber-950/40 via-slate-900 to-indigo-950/60 border-amber-400/40'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300">
            <Sun className="w-4 h-4" />
            <span>อรุณสวัสดิ์! ถกเถียงจับผิดมนุษย์หมาป่า</span>
          </div>
          <div
            className={`text-4xl sm:text-5xl font-black font-mono tabular-nums tracking-tight ${
              isUrgent ? 'text-rose-300' : 'text-white'
            }`}
          >
            {formatClock(remainingSeconds)}
          </div>

          {isHost && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={onExtendDiscussion}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่ม 1 นาที</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onStartVoting}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Vote className="w-4 h-4" />
                <span>เปิดโหวตทันที</span>
              </button>
            </div>
          )}
        </div>

        {/* Private Memory Toggle (Masked by Default) */}
        {mySeat && myInitialMeta && (
          <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-indigo-500/35 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowMyMemory((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-xs font-black text-indigo-200 flex items-center gap-1.5">
                {showMyMemory ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
                <span>บันทึกความจำส่วนตัวของฉัน (แตะเพื่อแอบดู)</span>
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                {showMyMemory ? 'ซ่อน' : 'เปิดดู'}
              </span>
            </button>
            {showMyMemory && (
              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-xs">
                <div className="font-black text-white">
                  บทบาทเริ่มต้น: {myInitialMeta.emoji} {myInitialMeta.nameTh} (
                  {myInitialMeta.teamLabelTh})
                </div>
                {mySeat.nightResultTh ? (
                  <p className="text-indigo-200 leading-relaxed">
                    ผลกลางคืน: {mySeat.nightResultTh}
                  </p>
                ) : (
                  <p className="text-slate-400">
                    คุณหลับตลอดคืน ไม่มีภารกิจตอนกลางคืน
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Active Deck Reference Strip */}
        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
          <div className="text-[11px] font-black text-slate-300">
            บทบาททั้งหมดในรอบนี้ ({ww.selectedDeck.length} ใบ · มีกองกลาง 3 ใบ)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ww.selectedDeck.map((roleId, idx) => {
              const meta = WEREWOLF_ROLE_META[roleId];
              return (
                <span
                  key={`${roleId}_${idx}`}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                >
                  {meta.emoji} {meta.nameTh}
                </span>
              );
            })}
          </div>
        </div>

        {/* Private Claim Notepad per Seat */}
        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-slate-200">
              โน้ตส่วนตัว: ใครอ้างว่าเป็นบทบาทไหน?
            </span>
            <span className="text-[10px] text-slate-400">เห็นแค่เครื่องคุณ</span>
          </div>
          <div className="space-y-1.5">
            {seats.map((s) => {
              const claimed = privateClaims[s.playerId] || '';
              return (
                <div
                  key={s.playerId}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950/70 border border-slate-800"
                >
                  <span className="text-xs font-bold text-white truncate min-w-0">
                    {s.playerName}
                    {s.playerId === currentUid && (
                      <span className="text-indigo-300 ml-1">(คุณ)</span>
                    )}
                  </span>
                  <select
                    aria-label={`โน้ตบทบาทของ ${s.playerName}`}
                    value={claimed}
                    onChange={(e) =>
                      setPrivateClaims((prev) => ({
                        ...prev,
                        [s.playerId]: e.target.value as WerewolfRoleId | '',
                      }))
                    }
                    className="h-8 px-2 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-slate-200 shrink-0"
                  >
                    <option value="">ยังไม่ระบุ</option>
                    {uniqueDeckRoles.map((rId) => (
                      <option key={rId} value={rId}>
                        {WEREWOLF_ROLE_META[rId].emoji}{' '}
                        {WEREWOLF_ROLE_META[rId].nameTh}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PHASE 4: SIMULTANEOUS VOTING
  // =========================================================================
  if (room.status === 'ww_voting') {
    const myLockedVote = ww.votes[currentUid];
    const votedCount = Object.keys(ww.votes).length;
    const votableSeats = seats.filter((s) => s.playerId !== currentUid);

    return (
      <div className="max-w-lg mx-auto space-y-4">
        <div className="p-5 rounded-3xl bg-slate-900/95 border border-rose-500/50 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-black text-rose-300">
                โหวตพร้อมกันครั้งเดียวตัดสินชะตา!
              </p>
              <h2 className="text-lg font-black text-white">
                เลือกผู้ต้องสงสัยว่าเป็นมนุษย์หมาป่า
              </h2>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs font-black font-mono tabular-nums text-rose-200 shrink-0">
              {votedCount}/{seats.length}
            </span>
          </div>

          {mySeat ? (
            myLockedVote ? (
              <div className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 text-center space-y-1.5">
                <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                <div className="text-sm font-black text-white">
                  คุณโหวตชี้ตัว {ww.seatRoles[myLockedVote]?.playerName} แล้ว
                </div>
                <p className="text-xs text-slate-400">
                  รอเพื่อนทุกคนยืนยันโหวตเพื่อเปิดผลพร้อมกัน...
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {votableSeats.map((s) => {
                    const picked = selectedVoteTarget === s.playerId;
                    return (
                      <button
                        key={s.playerId}
                        type="button"
                        onClick={() => setSelectedVoteTarget(s.playerId)}
                        className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                          picked
                            ? 'bg-rose-600/30 border-rose-400 text-white'
                            : 'bg-slate-950/70 border-slate-800 text-slate-200 hover:border-slate-600'
                        }`}
                      >
                        <span className="text-sm font-black truncate">
                          {s.playerName}
                        </span>
                        <span className="text-xs font-bold shrink-0">
                          {picked ? '🎯 เลือกแล้ว' : 'เลือก'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={isBusy || !selectedVoteTarget}
                  onClick={() => onSubmitVote(selectedVoteTarget)}
                  className="w-full min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-black cursor-pointer disabled:opacity-40"
                >
                  ยืนยันโหวตชี้ตัว
                </button>
              </div>
            )
          ) : (
            <p className="text-xs text-slate-400 text-center py-4">
              ผู้เล่นกำลังโหวตชี้ตัว... ({votedCount}/{seats.length})
            </p>
          )}

          {/* Live Vote Lock Status */}
          <div className="pt-3 border-t border-slate-800 space-y-2.5">
            <WaitingPlayersNotice
              theme="dark"
              compact
              waitingPlayers={seats
                .filter((s) => !ww.votes[s.playerId])
                .map((s) => ({ id: s.playerId, name: s.playerName }))}
              totalCount={seats.length}
              completedLabel="ลงคะแนนแล้ว"
              waitingLabel="เหลือยังไม่กดโหวต"
              allReadyLabel="ทุกคนลงคะแนนครบแล้ว!"
            />
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-400 font-bold">สถานะการลงคะแนน</span>
              {isHost && votedCount > 0 && votedCount < seats.length && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onForceResolveVotes}
                  className="text-amber-300 hover:text-amber-200 font-bold cursor-pointer"
                >
                  เปิดผลโหวตเลย
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {seats.map((s) => {
                const hasVoted = Boolean(ww.votes[s.playerId]);
                return (
                  <div
                    key={s.playerId}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-1 ${
                      hasVoted
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="truncate">{s.playerName}</span>
                    <span>{hasVoted ? '✓' : '…'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PHASE 5: RESOLUTION & FULL NIGHT TIMELINE
  // =========================================================================
  const res = ww.resolution;
  if (!res) return null;

  const didIWin = res.winnerPlayerIds.includes(currentUid);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto space-y-4"
    >
      {/* Victory Headline Banner */}
      <div
        className={`p-5 rounded-3xl border-2 text-center space-y-2.5 ${
          res.winningTeams.includes('tanner')
            ? 'bg-gradient-to-br from-orange-950/80 via-slate-900 to-amber-950/70 border-orange-400/70'
            : res.winningTeams.includes('village')
            ? 'bg-gradient-to-br from-emerald-950/80 via-slate-900 to-indigo-950/70 border-emerald-400/70'
            : 'bg-gradient-to-br from-rose-950/85 via-slate-900 to-slate-950 border-rose-500/70'
        }`}
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 text-xs font-black text-white">
          <Trophy className="w-4 h-4 text-amber-300" />
          <span>จบค่ำคืนที่ {ww.roundNumber}</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-white">
          {res.headlineTh}
        </h2>
        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-lg mx-auto">
          {res.summaryTh}
        </p>
        {mySeat && (
          <div className="pt-1">
            <span
              className={`inline-block px-3 py-1 rounded-xl text-xs font-black ${
                didIWin
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {didIWin ? '🎉 คุณอยู่ฝั่งผู้ชนะ (+25 ELO)' : 'คุณแพ้รอบนี้ (-15 ELO)'}
            </span>
          </div>
        )}
      </div>

      {/* Players Initial -> Final Role Reveal & Vote Tally */}
      <div className="p-4 rounded-2xl bg-slate-900/95 border border-slate-800 space-y-2.5">
        <h3 className="text-xs font-black text-indigo-300">
          เฉลยบทบาทผู้เล่นทุกคน (เริ่มต้น → ตอนเช้า)
        </h3>
        <div className="space-y-2">
          {seats.map((s) => {
            const initMeta = WEREWOLF_ROLE_META[s.initialRole];
            const finalMeta = WEREWOLF_ROLE_META[s.currentRole];
            const swapped = s.initialRole !== s.currentRole;
            const isEliminated = res.eliminatedIds.includes(s.playerId);
            const isWinner = res.winnerPlayerIds.includes(s.playerId);
            const votesReceived = res.voteTally[s.playerId] ?? 0;
            const votedForName = ww.votes[s.playerId]
              ? ww.seatRoles[ww.votes[s.playerId]]?.playerName
              : null;

            return (
              <div
                key={s.playerId}
                className={`p-3 rounded-xl border space-y-1.5 ${
                  isEliminated
                    ? 'bg-rose-950/40 border-rose-500/60'
                    : isWinner
                    ? 'bg-emerald-950/30 border-emerald-500/40'
                    : 'bg-slate-950/70 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {isEliminated && (
                      <Skull className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span className="text-sm font-black text-white truncate">
                      {s.playerName}
                    </span>
                    {isWinner && (
                      <span className="text-[10px] font-black text-emerald-300 shrink-0">
                        ชนะ
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono font-bold tabular-nums text-slate-300 shrink-0">
                    โดนโหวต {votesReceived} เสียง
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-lg border font-bold ${initMeta.badgeClass}`}
                  >
                    {initMeta.emoji} {initMeta.nameTh}
                  </span>
                  {swapped && (
                    <>
                      <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span
                        className={`px-2 py-0.5 rounded-lg border font-black ${finalMeta.badgeClass}`}
                      >
                        {finalMeta.emoji} {finalMeta.nameTh}
                      </span>
                    </>
                  )}
                  {votedForName && (
                    <span className="text-[11px] text-slate-400 ml-auto">
                      โหวตให้ {votedForName}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3 Center Cards Reveal */}
      <div className="p-4 rounded-2xl bg-slate-900/95 border border-slate-800 space-y-2.5">
        <h3 className="text-xs font-black text-indigo-300">
          เฉลยการ์ดกองกลาง 3 ใบ
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {ww.centerCards.map((c) => {
            const initMeta = WEREWOLF_ROLE_META[c.initialRole];
            const finalMeta = WEREWOLF_ROLE_META[c.currentRole];
            const changed = c.initialRole !== c.currentRole;
            return (
              <div
                key={c.slotIndex}
                className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-center space-y-1"
              >
                <div className="text-[10px] font-bold text-slate-400">
                  {c.labelTh}
                </div>
                <div className="text-2xl">{finalMeta.emoji}</div>
                <div className="text-xs font-black text-white truncate">
                  {finalMeta.nameTh}
                </div>
                {changed && (
                  <div className="text-[10px] text-amber-300 truncate">
                    เดิม: {initMeta.nameTh}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Chronological Night Log */}
      <div className="p-4 rounded-2xl bg-slate-900/95 border border-slate-800 space-y-2.5">
        <h3 className="text-xs font-black text-indigo-300 flex items-center gap-1.5">
          <History className="w-4 h-4" />
          <span>สรุปเหตุการณ์เมื่อคืนนี้ ({ww.nightLog.length} เหตุการณ์)</span>
        </h3>
        {ww.nightLog.length === 0 ? (
          <p className="text-xs text-slate-400">
            คืนนี้ไม่มีความเคลื่อนไหวพิเศษจากผู้เล่นในวง
          </p>
        ) : (
          <ol className="space-y-1.5 text-xs text-slate-200">
            {ww.nightLog.map((entry, idx) => (
              <li
                key={entry.id}
                className="flex items-start gap-2 p-2 rounded-xl bg-slate-950/60 border border-slate-800/80"
              >
                <span className="font-mono font-bold text-indigo-400 tabular-nums shrink-0">
                  {idx + 1}.
                </span>
                <span className="leading-relaxed">{entry.summaryTh}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Play Again CTA */}
      {isHost ? (
        <button
          type="button"
          disabled={isBusy}
          onClick={onPlayAgain}
          className="w-full min-h-[50px] rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className="w-4 h-4" />
          <span>เล่นรอบใหม่ (กลับล็อบบี้จัดเด็ค)</span>
        </button>
      ) : (
        <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400 inline-flex items-center justify-center gap-2 w-full">
          <Clock className="w-4 h-4" />
          <span>รอโฮสต์ ({room.hostName}) กดเริ่มรอบใหม่...</span>
        </div>
      )}
    </motion.div>
  );
};
