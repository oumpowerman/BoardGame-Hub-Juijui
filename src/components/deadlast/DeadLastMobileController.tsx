import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Lock,
  ShieldAlert,
  Skull,
  Swords,
  Trophy,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  DeadLastShowdownChoice,
  getDeadLastColorMeta,
} from '../../data/deadLastData';
import { getEliminationReasonLabelTh } from '../../utils/deadLastEngine';

interface DeadLastMobileControllerProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  myPlayer: FirestorePlayer | undefined;
  isHost: boolean;
  isBusy: boolean;
  remainingSeconds: number | null;
  onSubmitVote: (targetIdOrAmbush: string) => void;
  onForceRevealVotes: () => void;
  onExecuteAmbushRevenge: (victimId: string) => void;
  onProceedAfterReveal: () => void;
  onSubmitShowdownChoice: (choice: DeadLastShowdownChoice) => void;
}

function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const DeadLastMobileController: React.FC<
  DeadLastMobileControllerProps
> = ({
  room,
  players,
  myPlayer,
  isHost,
  isBusy,
  remainingSeconds,
  onSubmitVote,
  onForceRevealVotes,
  onExecuteAmbushRevenge,
  onProceedAfterReveal,
  onSubmitShowdownChoice,
}) => {
  const [selectedVoteDraft, setSelectedVoteDraft] = useState<string | null>(
    null
  );
  const [selectedShowdownDraft, setSelectedShowdownDraft] =
    useState<DeadLastShowdownChoice | null>(null);

  // Clear local drafts whenever phase, round, or vote turn changes to prevent stale votes for eliminated players
  useEffect(() => {
    setSelectedVoteDraft(null);
    setSelectedShowdownDraft(null);
  }, [room.id, room.status, room.dlRoundNumber, room.dlVoteTurnNumber]);

  const aliveSet = new Set(room.dlAliveIds || []);
  const isAlive = myPlayer ? aliveSet.has(myPlayer.id) : false;
  const myColor = getDeadLastColorMeta(myPlayer?.dlColorId);
  const scores = room.dlScores || {};
  const myScore = myPlayer ? scores[myPlayer.id] ?? 0 : 0;
  const targetScore = room.dlTargetScore || 25;
  const livingPlayers = players.filter((p) => aliveSet.has(p.id));
  const lockedVoteCount = livingPlayers.filter((p) =>
    Boolean(p.dlVoteTargetId)
  ).length;

  const myAmbushPending = (room.dlPendingAmbushers || []).find(
    (a) => a.ambusherId === myPlayer?.id
  );
  const myAmbushLiveVoters = (myAmbushPending?.voterIds || []).filter((vid) =>
    aliveSet.has(vid)
  );
  const lastVote = room.dlLastVoteResult;
  const isTiebreakerRound = Boolean(room.dlIsTiebreakerShowdown);

  const myLockedVote = myPlayer?.dlVoteTargetId || null;
  const safeVoteDraft =
    selectedVoteDraft === 'AMBUSH' ||
    (selectedVoteDraft &&
      selectedVoteDraft !== myPlayer?.id &&
      aliveSet.has(selectedVoteDraft))
      ? selectedVoteDraft
      : null;
  const effectiveSelection = safeVoteDraft ?? myLockedVote;

  const myLockedShowdown = myPlayer?.dlShowdownChoice || null;
  const effectiveShowdownSelection = selectedShowdownDraft ?? myLockedShowdown;

  return (
    <div className="space-y-4 pb-8">
      {/* Personal Color Identity Card (Big, Bold, Color-Blind Safe) */}
      {myPlayer && (
        <div
          className="rounded-3xl p-4 border-2 shadow-xl flex items-center justify-between gap-3"
          style={{
            backgroundColor: `${myColor.hex}1A`,
            borderColor: myColor.hex,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl font-black shrink-0 shadow-md border border-white/25 ${myColor.bgClass} ${myColor.badgeTextClass}`}
            >
              {myColor.symbol}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                สีประจำตัวของคุณ
              </div>
              <div className="text-base font-black text-white truncate">
                {myColor.nameTh} · {myPlayer.name}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0 tabular-nums">
            <div className="text-xs font-black text-amber-300">
              {myScore}/{targetScore} แต้ม
            </div>
            <div
              className={`text-[11px] font-bold ${
                isAlive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isAlive
                ? isTiebreakerRound
                  ? 'ผู้เข้าชิงไทเบรกเกอร์'
                  : 'ยังมีชีวิตรอด'
                : isTiebreakerRound
                ? 'ผู้ชมรอบไทเบรกเกอร์'
                : 'ตกรอบนี้แล้ว'}
            </div>
          </div>
        </div>
      )}

      {/* Gold Pot & Phase Status Bar */}
      <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 px-4 py-3 flex items-center justify-between gap-2 text-xs">
        <div className="font-bold text-amber-300 tabular-nums">
          💰 กองกลาง: {room.dlCenterPot?.length ?? 0} แท่งทอง · รอบที่{' '}
          {room.dlRoundNumber || 1}
        </div>
        {room.status === 'dl_collusion' && remainingSeconds !== null ? (
          <div
            className={`font-mono font-black text-sm tabular-nums flex items-center gap-1 ${
              remainingSeconds <= 10 ? 'text-rose-400' : 'text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {formatTimer(remainingSeconds)}
          </div>
        ) : (
          <div className="font-bold text-zinc-400 tabular-nums">
            รอด {livingPlayers.length}/{players.length} คน
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* PHASE 1: COLLUSION & SECRET VOTE / AMBUSH SELECTION       */}
      {/* ========================================================= */}
      {room.status === 'dl_collusion' && (
        <div className="space-y-4">
          {isTiebreakerRound && (
            <div className="rounded-2xl bg-amber-500/15 border border-amber-400/50 px-3.5 py-2.5 text-xs font-bold text-amber-200 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                รอบไทเบรกเกอร์! เฉพาะกลุ่มผู้เล่นแต้มนำที่เสมอกันเท่านั้นที่ลงดวลตัดสินแชมป์
              </span>
            </div>
          )}

          {!isAlive ? (
            <div className="rounded-3xl bg-zinc-900/80 border border-zinc-800 p-6 text-center space-y-2">
              <Skull className="w-10 h-10 text-zinc-500 mx-auto" />
              <h3 className="text-base font-black text-white">
                {isTiebreakerRound
                  ? 'รอบไทเบรกเกอร์ตัดสินกลุ่มผู้นำ'
                  : 'คุณถูกกำจัดออกจากรอบนี้แล้ว'}
              </h3>
              <p className="text-xs text-zinc-400">
                {isTiebreakerRound
                  ? 'รอชมการดวลระหว่างกลุ่มผู้เล่นที่แต้มนำเสมอกัน (รอบตัดสินไม่มีการแจกทองปลอบใจให้ผู้ชม)'
                  : 'รอเชียร์เพื่อนในรอบนี้ได้เลย! หากไม่มีใครรอดหรือเกิด Double Steal คุณจะได้รับทองปลอบใจ 1 แท่งฟรี'}
              </p>
              <div className="text-xs font-bold text-amber-300 pt-1 tabular-nums">
                ล็อกการ์ดแล้ว {lockedVoteCount}/{livingPlayers.length} คน
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-white">
                    เลือกการ์ดสีเป้าหมายที่จะโหวตออก
                  </h3>
                  <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
                    ล็อกแล้ว {lockedVoteCount}/{livingPlayers.length}
                  </span>
                </div>

                {/* Target Color Cards Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {livingPlayers
                    .filter((p) => p.id !== myPlayer?.id)
                    .map((p) => {
                      const col = getDeadLastColorMeta(p.dlColorId);
                      const isSelected = effectiveSelection === p.id;
                      const isLockedOnThis = myLockedVote === p.id;
                      return (
                        <motion.button
                          key={p.id}
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          disabled={isBusy}
                          onClick={() => setSelectedVoteDraft(p.id)}
                          className={`min-h-[72px] p-3 rounded-2xl border-2 text-left flex flex-col justify-between gap-1.5 cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500/20 border-amber-400 shadow-lg'
                              : 'bg-zinc-900 border-zinc-800 hover:border-zinc-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center text-base font-black shrink-0 border border-white/20 ${col.bgClass} ${col.badgeTextClass}`}
                            >
                              {col.symbol}
                            </span>
                            {isLockedOnThis && (
                              <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-white truncate">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate tabular-nums">
                              {col.nameTh} · {scores[p.id] ?? 0} แต้ม
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                </div>
              </div>

              {/* AMBUSH Card (Own Color) */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                disabled={isBusy}
                onClick={() => setSelectedVoteDraft('AMBUSH')}
                className={`w-full min-h-[68px] p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-3 cursor-pointer ${
                  effectiveSelection === 'AMBUSH'
                    ? 'bg-rose-950/70 border-rose-500 shadow-lg'
                    : 'bg-zinc-900 border-rose-900/60 hover:border-rose-600/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-rose-200">
                      ลงการ์ดซุ่มโจมตี (AMBUSH)
                    </div>
                    <div className="text-[11px] text-rose-300/80">
                      หากคุณถูกโหวตสูงสุด จะรอดตายและสวนกลับกำจัดคนโหวตคุณ 1 คน!
                    </div>
                  </div>
                </div>
                {myLockedVote === 'AMBUSH' && (
                  <Lock className="w-5 h-5 text-emerald-400 shrink-0" />
                )}
              </motion.button>

              {/* Confirm Lock Button */}
              <button
                type="button"
                disabled={
                  !effectiveSelection ||
                  isBusy ||
                  (myLockedVote !== null && myLockedVote === effectiveSelection)
                }
                onClick={() => {
                  if (!effectiveSelection) return;
                  onSubmitVote(effectiveSelection);
                  setSelectedVoteDraft(null);
                }}
                className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-zinc-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer shadow-xl"
              >
                {isBusy ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
                {isBusy
                  ? 'กำลังล็อกการ์ด...'
                  : myLockedVote && myLockedVote === effectiveSelection
                  ? 'ล็อกการ์ดเรียบร้อย (แตะใบอื่นเพื่อเปลี่ยนได้ก่อนเปิด)'
                  : effectiveSelection === 'AMBUSH'
                  ? 'ยืนยันล็อกการ์ด AMBUSH!'
                  : effectiveSelection
                  ? `ยืนยันโหวต ${
                      players.find((x) => x.id === effectiveSelection)?.name ||
                      'เป้าหมาย'
                    }`
                  : 'แตะเลือกเป้าหมายหรือ AMBUSH ด้านบน'}
              </button>
            </>
          )}

          {/* Host Manual Reveal Trigger */}
          {isHost && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onForceRevealVotes}
              className="w-full min-h-[46px] rounded-2xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
              โฮสต์: ปิดโหวตและเปิดการ์ดทุกคนทันที ({lockedVoteCount}/
              {livingPlayers.length})
            </button>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* PHASE 2: AMBUSH REVENGE SELECTION                         */}
      {/* ========================================================= */}
      {room.status === 'dl_ambush_revenge' && (
        <div className="rounded-3xl bg-rose-950/40 border-2 border-rose-500 p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-rose-300 text-xs font-black">
            <ShieldAlert className="w-5 h-5" />
            AMBUSH SUCCESS · สิทธิ์สวนกลับ!
          </div>

          {myAmbushPending && myAmbushLiveVoters.length > 0 ? (
            <>
              <h3 className="text-base font-black text-white">
                คุณซุ่มโจมตีสำเร็จและรอดตาย! เลือกคนที่โหวตคุณ 1 คนเพื่อกำจัดทันที:
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {myAmbushLiveVoters.map((vid) => {
                  const voter = players.find((p) => p.id === vid);
                  if (!voter) return null;
                  const col = getDeadLastColorMeta(voter.dlColorId);
                  return (
                    <button
                      key={vid}
                      type="button"
                      disabled={isBusy}
                      onClick={() => onExecuteAmbushRevenge(vid)}
                      className="min-h-[56px] p-3 rounded-2xl bg-zinc-900 hover:bg-rose-900/60 disabled:opacity-50 border border-rose-500/70 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-black shrink-0 ${col.bgClass} ${col.badgeTextClass}`}
                        >
                          {col.symbol}
                        </span>
                        <span className="text-sm font-black text-white truncate">
                          {voter.name}
                        </span>
                      </div>
                      <span className="text-xs font-black text-rose-300 shrink-0">
                        {isBusy ? 'กำลังกำจัด...' : 'กำจัดคนนี้!'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="text-sm font-bold text-rose-100">
              รอ{' '}
              {(room.dlPendingAmbushers || [])
                .map(
                  (a) =>
                    players.find((p) => p.id === a.ambusherId)?.name ||
                    'ผู้ซุ่มโจมตี'
                )
                .join(' และ ')}{' '}
              เลือกเหยื่อสวนกลับ...
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* PHASE 3: VOTE REVEAL SUMMARY                              */}
      {/* ========================================================= */}
      {room.status === 'dl_vote_reveal' && lastVote && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#16131c] border border-amber-500/45 p-4 sm:p-5 space-y-3">
            <div className="text-xs font-black text-amber-400">
              ผลการเปิดการ์ดโหวต เทิร์นที่ {lastVote.turnNumber}
            </div>
            <p className="text-sm font-black text-white leading-snug">
              {lastVote.summaryTh}
            </p>

            <div className="space-y-2 pt-1">
              {Object.entries(lastVote.votes).map(([voterId, voteVal]) => {
                const voter = players.find((p) => p.id === voterId);
                if (!voter) return null;
                const vCol = getDeadLastColorMeta(voter.dlColorId);
                const target =
                  voteVal !== 'AMBUSH'
                    ? players.find((p) => p.id === voteVal)
                    : undefined;
                const tCol = target
                  ? getDeadLastColorMeta(target.dlColorId)
                  : undefined;
                const elimEntry = lastVote.eliminated.find(
                  (e) => e.playerId === voterId
                );

                return (
                  <div
                    key={voterId}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                      elimEntry
                        ? 'bg-rose-950/35 border-rose-800/70'
                        : 'bg-zinc-900 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg inline-flex items-center justify-center text-xs font-black shrink-0 ${vCol.bgClass} ${vCol.badgeTextClass}`}
                      >
                        {vCol.symbol}
                      </span>
                      <span className="font-bold text-white truncate">
                        {voter.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {voteVal === 'AMBUSH' ? (
                        <span className="font-black text-rose-400">AMBUSH</span>
                      ) : target && tCol ? (
                        <span className="font-bold text-zinc-300 flex items-center gap-1">
                          →
                          <span
                            className={`w-4 h-4 rounded inline-flex items-center justify-center text-[10px] font-black ${tCol.bgClass} ${tCol.badgeTextClass}`}
                          >
                            {tCol.symbol}
                          </span>
                          <span className="max-w-[78px] truncate">
                            {target.name}
                          </span>
                        </span>
                      ) : null}

                      {elimEntry && (
                        <span className="text-[10px] font-black text-rose-300">
                          ({getEliminationReasonLabelTh(elimEntry.reason)})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={onProceedAfterReveal}
              className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-black text-base flex items-center justify-center gap-2 cursor-pointer shadow-xl"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  กำลังไปขั้นตอนถัดไป...
                </>
              ) : (
                <>
                  ดำเนินการต่อ (เหลือรอด {livingPlayers.length} คน)
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          ) : (
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 text-center text-xs font-bold text-zinc-400">
              รอโฮสต์ ({room.hostName}) กดไปขั้นตอนถัดไป...
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* PHASE 4: FINAL SHOWDOWN (2-STEP SHARE / STEAL / GRAB)     */}
      {/* ========================================================= */}
      {room.status === 'dl_showdown' && (
        <div className="space-y-4">
          {!isAlive ? (
            <div className="rounded-3xl bg-zinc-900/90 border border-amber-500/35 p-6 text-center space-y-2">
              <Swords className="w-10 h-10 text-amber-400 mx-auto" />
              <h3 className="text-base font-black text-white">
                {isTiebreakerRound
                  ? 'ศึกตัดสินไทเบรกเกอร์ Final Showdown!'
                  : 'ศึกวัดใจ Final Showdown กำลังดำเนินอยู่!'}
              </h3>
              <p className="text-xs text-zinc-400">
                {isTiebreakerRound
                  ? 'รอชม 2 ผู้ชิงแชมป์ตัดสินด้วยการ์ดวัดใจ (รอบไทเบรกเกอร์ไม่มีทองปลอบใจสำหรับผู้ชม)'
                  : 'ลุ้นให้ทั้งสองคนเลือกหักหลังขโมยพร้อมกัน — ถ้าเกิด Double Steal คุณจะได้ทองปลอบใจ 1 แท่งฟรีทันที!'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/40 p-3.5 text-xs font-bold text-amber-200">
                {isTiebreakerRound
                  ? '🏆 รอบตัดสินไทเบรกเกอร์! แตะเลือกการ์ดด้านล่างแล้วกดปุ่มยืนยันเพื่อล็อกคำตอบ:'
                  : '⚔️ คุณคือ 1 ใน 2 ผู้รอดชีวิตสุดท้าย! แตะเลือกการ์ดด้านล่างแล้วกดปุ่มยืนยันเพื่อล็อก:'}
              </div>

              <div className="space-y-2.5">
                {(['share', 'steal', 'grab'] as DeadLastShowdownChoice[]).map(
                  (choiceId) => {
                    const card = DEAD_LAST_SHOWDOWN_CARDS[choiceId];
                    const isSelected = effectiveShowdownSelection === choiceId;
                    const isLockedOnThis = myLockedShowdown === choiceId;
                    return (
                      <motion.button
                        key={choiceId}
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        disabled={isBusy}
                        onClick={() => setSelectedShowdownDraft(choiceId)}
                        className={`w-full min-h-[76px] p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500/20 border-amber-400 shadow-lg'
                            : 'bg-zinc-900 border-zinc-800 hover:border-amber-500/50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-3xl shrink-0">{card.emoji}</span>
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">
                              {card.nameTh}{' '}
                              <span className="text-xs font-bold text-zinc-400">
                                ({card.nameEn})
                              </span>
                            </div>
                            <div className="text-xs text-zinc-400 mt-0.5">
                              {card.shortRuleTh}
                            </div>
                          </div>
                        </div>
                        {isLockedOnThis ? (
                          <Lock className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : isSelected ? (
                          <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
                        ) : null}
                      </motion.button>
                    );
                  }
                )}
              </div>

              {/* Explicit 2-Step Confirm CTA Button in Thumb Zone */}
              <button
                type="button"
                disabled={
                  !effectiveShowdownSelection ||
                  isBusy ||
                  (myLockedShowdown !== null &&
                    myLockedShowdown === effectiveShowdownSelection)
                }
                onClick={() => {
                  if (!effectiveShowdownSelection) return;
                  onSubmitShowdownChoice(effectiveShowdownSelection);
                  setSelectedShowdownDraft(null);
                }}
                className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-zinc-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer shadow-xl"
              >
                {isBusy ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
                {isBusy
                  ? 'กำลังล็อกการ์ดวัดใจ...'
                  : myLockedShowdown &&
                    myLockedShowdown === effectiveShowdownSelection
                  ? 'ล็อกการ์ดวัดใจแล้ว (แตะใบอื่นเพื่อเปลี่ยนได้ก่อนอีกฝ่ายล็อก)'
                  : effectiveShowdownSelection
                  ? `ยืนยันล็อกการ์ด: ${
                      DEAD_LAST_SHOWDOWN_CARDS[effectiveShowdownSelection]
                        .nameTh
                    }`
                  : 'แตะเลือกการ์ดวัดใจด้านบนก่อนยืนยัน'}
              </button>

              {myLockedShowdown && (
                <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-600/50 text-center text-xs font-bold text-emerald-200">
                  ✓ ล็อกการ์ดวัดใจเรียบร้อย รออีกฝ่ายตัดสินใจเพื่อเปิดพร้อมกัน!
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
