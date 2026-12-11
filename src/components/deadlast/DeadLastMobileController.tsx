import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  LayoutGrid,
  Loader2,
  ShieldAlert,
  Skull,
  Smartphone,
  Swords,
  Trophy,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  DeadLastShowdownChoice,
  getDeadLastColorMeta,
  getDeadLastTargetScore,
} from '../../data/deadLastData';
import {
  countDeadLastPhaseLocks,
  getEliminationReasonLabelTh,
} from '../../utils/deadLastEngine';
import {
  DeadLastShowdownFanDeck,
  DeadLastVoteFanDeck,
} from './DeadLastFanDeckHand';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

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
  // Card-Only Companion Mode: auto-activates when iPad central board is connected
  const [isCardOnlyMode, setIsCardOnlyMode] = useState<boolean>(
    Boolean(room.ipadConnected)
  );

  useEffect(() => {
    if (room.ipadConnected) {
      setIsCardOnlyMode(true);
    }
  }, [room.ipadConnected]);

  useEffect(() => {
    setSelectedVoteDraft(null);
    setSelectedShowdownDraft(null);
  }, [room.id, room.status, room.dlRoundNumber, room.dlVoteTurnNumber]);

  const aliveSet = new Set(room.dlAliveIds || []);
  const isAlive = myPlayer ? aliveSet.has(myPlayer.id) : false;
  const myColor = getDeadLastColorMeta(myPlayer?.dlColorId);
  const scores = room.dlScores || {};
  const myScore = myPlayer ? scores[myPlayer.id] ?? 0 : 0;
  const targetScore = room.dlTargetScore || getDeadLastTargetScore(players.length);
  const livingPlayers = players.filter((p) => aliveSet.has(p.id));
  const lockedVoteCount = countDeadLastPhaseLocks(room.status, livingPlayers);
  const pendingAmbusherNames = (room.dlPendingAmbushers || [])
    .map((a) => players.find((p) => p.id === a.ambusherId)?.name)
    .filter((name): name is string => Boolean(name));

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
    <div className="space-y-3.5 pb-8">
      {/* 1. Personal Color Identity Header + Card-Only Companion Toggle */}
      {myPlayer && (
        <div
          className="flex items-center justify-between gap-3 rounded-3xl border-2 p-3.5 shadow-xl"
          style={{
            backgroundColor: `${myColor.hex}1F`,
            borderColor: myColor.hex,
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 text-2xl font-black shadow-md ${myColor.bgClass} ${myColor.badgeTextClass}`}
            >
              {myColor.symbol}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-black tracking-wider text-zinc-300 uppercase">
                สีประจำตัวของคุณ · ★ {myScore}/{targetScore} แต้ม
              </div>
              <div className="truncate text-base font-black text-white">
                {myColor.nameTh} · {myPlayer.name}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <button
              type="button"
              onClick={() => setIsCardOnlyMode((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-black ${
                isCardOnlyMode
                  ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                  : 'border-zinc-700 bg-zinc-900/90 text-zinc-200'
              }`}
              title="สลับโหมดเฉพาะไพ่คู่จอ iPad"
            >
              {isCardOnlyMode ? (
                <>
                  <LayoutGrid className="h-3.5 w-3.5 text-amber-300" />
                  <span>โหมดเต็ม</span>
                </>
              ) : (
                <>
                  <Smartphone className="h-3.5 w-3.5 text-amber-300" />
                  <span>โหมดเฉพาะไพ่</span>
                </>
              )}
            </button>
            <span
              className={`text-[11px] font-bold ${
                isAlive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isAlive ? '● รอดชีวิต' : '✕ ตกรอบนี้'}
            </span>
          </div>
        </div>
      )}

      {/* 2. Compact Gold Pot & Countdown Bar (Hidden in Card-Only Mode when iPad is on the table, except timer) */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-xs">
        <div className="font-bold text-amber-300 tabular-nums">
          {isCardOnlyMode ? (
            <span>📱 โหมดเฉพาะไพ่คู่จอ iPad · ล็อกแล้ว {lockedVoteCount}/{livingPlayers.length}</span>
          ) : (
            <span>
              💰 กองกลาง {room.dlCenterPot?.length ?? 0} แท่งทอง · รอบที่{' '}
              {room.dlRoundNumber || 1}
            </span>
          )}
        </div>
        {room.status === 'dl_collusion' && remainingSeconds !== null ? (
          <div
            className={`flex items-center gap-1 font-mono text-sm font-black tabular-nums ${
              remainingSeconds <= 10 ? 'text-rose-400' : 'text-white'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{formatTimer(remainingSeconds)}</span>
          </div>
        ) : (
          <div className="font-bold text-zinc-400 tabular-nums">
            รอด {livingPlayers.length}/{players.length} คน
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {/* ========================================================= */}
        {/* PHASE 1: COLLUSION & FAN-DECK VOTE / AMBUSH               */}
        {/* ========================================================= */}
        {room.status === 'dl_collusion' && (
          <motion.div
            key={`dl_mobile_collusion_${room.dlRoundNumber}_${room.dlVoteTurnNumber}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
          {isTiebreakerRound && (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-200">
              <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
              <span>รอบไทเบรกเกอร์ตัดสินกลุ่มผู้นำที่แต้มเสมอกัน!</span>
            </div>
          )}

          {!isAlive ? (
            <div className="space-y-2 rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 text-center">
              <Skull className="mx-auto h-10 w-10 text-zinc-500" />
              <h3 className="text-base font-black text-white">
                คุณตกรอบนี้แล้ว · รอชมผลบนจอกลาง iPad
              </h3>
              <p className="text-xs text-zinc-400">
                {isTiebreakerRound
                  ? 'รอบนี้เป็นศึกไทเบรกเกอร์ตัดสินแชมป์เฉพาะกลุ่มผู้นำ (ไม่มีการแจกทองปลอบใจ)'
                  : 'หากไม่มีใครรอดหรือเกิด Double Steal คุณจะได้รับทองปลอบใจ 1 แท่งฟรี!'}
              </p>
            </div>
          ) : (
            <>
              <DeadLastVoteFanDeck
                candidates={livingPlayers.filter((p) => p.id !== myPlayer?.id)}
                scores={scores}
                effectiveSelection={effectiveSelection}
                myLockedVote={myLockedVote}
                isBusy={isBusy}
                onSelectDraft={(val) => setSelectedVoteDraft(val)}
              />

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
                className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-500 text-sm font-black text-zinc-950 shadow-xl hover:bg-amber-400 disabled:opacity-45 sm:text-base"
              >
                {isBusy ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
                <span>
                  {isBusy
                    ? 'กำลังล็อกไพ่...'
                    : myLockedVote && myLockedVote === effectiveSelection
                    ? '🔒 ล็อกไพ่เรียบร้อย (แตะใบอื่นเพื่อเปลี่ยนได้ก่อนเปิด)'
                    : effectiveSelection === 'AMBUSH'
                    ? '⚡ ยืนยันล็อกไพ่ AMBUSH!'
                    : effectiveSelection
                    ? `🎯 ยืนยันโหวต ${
                        players.find((x) => x.id === effectiveSelection)
                          ?.name || 'เป้าหมาย'
                      }`
                    : 'แตะเลือกไพ่ในพัดด้านบน'}
                </span>
              </button>
            </>
          )}

          <WaitingPlayersNotice
            theme="dark"
            compact
            waitingPlayers={livingPlayers.filter((p) => !p.dlVoteTargetId)}
            totalCount={livingPlayers.length}
            completedLabel="ล็อกไพ่โหวตแล้ว"
            waitingLabel="เหลือยังไม่ล็อกไพ่โหวต"
            allReadyLabel="ผู้รอดชีวิตทุกคนล็อกไพ่ครบแล้ว!"
          />

          {isHost && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onForceRevealVotes}
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-500/40 bg-zinc-900 text-xs font-black text-amber-300 hover:bg-zinc-800 disabled:opacity-50"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              <span>
                โฮสต์: เปิดไพ่โหวตทุกคนทันที ({lockedVoteCount}/
                {livingPlayers.length})
              </span>
            </button>
          )}
          </motion.div>
        )}

        {/* ========================================================= */}
        {/* PHASE 2: AMBUSH REVENGE SELECTION                         */}
        {/* ========================================================= */}
        {room.status === 'dl_ambush_revenge' && (
          <motion.div
            key={`dl_mobile_ambush_${room.dlRoundNumber}_${room.dlVoteTurnNumber}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="space-y-4 rounded-3xl border-2 border-rose-500 bg-rose-950/45 p-4 sm:p-5"
          >
          <div className="flex items-center gap-2 text-xs font-black text-rose-300">
            <ShieldAlert className="h-5 w-5" />
            <span>AMBUSH COUNTER-STRIKE · สิทธิ์สวนกลับ!</span>
          </div>

          {myAmbushPending && myAmbushLiveVoters.length > 0 ? (
            <>
              <h3 className="text-base font-black text-white">
                คุณรอดตาย! แตะเลือกคนที่โหวตคุณ 1 คนเพื่อกำจัดทันที:
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                      className="flex min-h-[56px] cursor-pointer items-center justify-between gap-2 rounded-2xl border border-rose-500/70 bg-zinc-900 p-3 hover:bg-rose-900/60 disabled:opacity-50"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-black ${col.bgClass} ${col.badgeTextClass}`}
                        >
                          {col.symbol}
                        </span>
                        <span className="truncate text-sm font-black text-white">
                          {voter.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-black text-rose-300">
                        ⚡ กำจัดคนนี้!
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="text-sm font-bold text-rose-100">
              {pendingAmbusherNames.length > 0
                ? `รอ ${pendingAmbusherNames.join(' และ ')} เลือกเหยื่อสวนกลับบนมือถือ...`
                : 'รอผู้ซุ่มโจมตีเลือกเหยื่อสวนกลับบนมือถือ...'}
            </div>
          )}
          </motion.div>
        )}

        {/* ========================================================= */}
        {/* PHASE 3: VOTE REVEAL SUMMARY                              */}
        {/* ========================================================= */}
        {room.status === 'dl_vote_reveal' && (
          <motion.div
            key={`dl_mobile_reveal_${room.dlRoundNumber}_${lastVote?.turnNumber ?? room.dlVoteTurnNumber ?? 1}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
          <div className="space-y-3 rounded-3xl border border-amber-500/45 bg-[#16131c] p-4">
            <div className="text-xs font-black text-amber-400">
              ผลเปิดไพ่โหวต เทิร์นที่ {lastVote?.turnNumber ?? room.dlVoteTurnNumber ?? 1}
            </div>
            <p className="text-sm font-black text-white">
              {lastVote?.summaryTh || room.dlLastEvent?.summaryTh || 'กำลังสรุปผลการเปิดไพ่โหวต...'}
            </p>

            {/* Show detailed vote list only when not in Card-Only Mode */}
            {!isCardOnlyMode && lastVote && (
              <div className="space-y-1.5 pt-1">
                {Object.entries(lastVote.votes).map(([voterId, voteVal]) => {
                  const voter = players.find((p) => p.id === voterId);
                  if (!voter) return null;
                  const vCol = getDeadLastColorMeta(voter.dlColorId);
                  const target =
                    voteVal !== 'AMBUSH'
                      ? players.find((p) => p.id === voteVal)
                      : undefined;
                  const elimEntry = lastVote.eliminated.find(
                    (e) => e.playerId === voterId
                  );
                  return (
                    <div
                      key={voterId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-black ${vCol.bgClass} ${vCol.badgeTextClass}`}
                        >
                          {vCol.symbol}
                        </span>
                        <span className="truncate font-bold text-white">
                          {voter.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {voteVal === 'AMBUSH' ? (
                          <span className="font-black text-rose-400">
                            ⚡ AMBUSH
                          </span>
                        ) : (
                          <span className="font-bold text-zinc-300">
                            → {target?.name || '-'}
                          </span>
                        )}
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
            )}
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={onProceedAfterReveal}
              className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-500 text-base font-black text-zinc-950 shadow-xl hover:bg-amber-400 disabled:opacity-50"
            >
              <span>ดำเนินการต่อ (รอด {livingPlayers.length} คน)</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          ) : (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3.5 text-center text-xs font-bold text-zinc-400">
              รอโฮสต์ ({room.hostName}) กดไปขั้นตอนถัดไป...
            </div>
          )}
          </motion.div>
        )}

        {/* ========================================================= */}
        {/* PHASE 4: FINAL SHOWDOWN 3D FAN-DECK                       */}
        {/* ========================================================= */}
        {room.status === 'dl_showdown' && (
          <motion.div
            key={`dl_mobile_showdown_${room.dlRoundNumber}`}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            className="space-y-4"
          >
          {!isAlive ? (
            <div className="space-y-2 rounded-3xl border border-amber-500/35 bg-zinc-900/90 p-6 text-center">
              <Swords className="mx-auto h-10 w-10 text-amber-400" />
              <h3 className="text-base font-black text-white">
                ศึกวัดใจ Final Showdown กำลังปะทะบนจอ iPad!
              </h3>
              <p className="text-xs text-zinc-400">
                {isTiebreakerRound
                  ? 'รอบนี้เป็นศึกไทเบรกเกอร์ตัดสินแชมป์เฉพาะ 2 ผู้นำ (ไม่มีทองปลอบใจ)'
                  : 'หากทั้งคู่เลือกหักหลังขโมยชนกัน (Double Steal) คุณจะได้ทองปลอบใจ 1 แท่งฟรีทันที!'}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-center text-xs font-bold text-amber-200">
                ⚔️ ศึกดวลวัดใจ 2 คนสุดท้าย! เลือกไพ่ในพัดด้านล่างแล้วกดล็อกคำตอบ:
              </div>

              <DeadLastShowdownFanDeck
                effectiveShowdownSelection={effectiveShowdownSelection}
                myLockedShowdown={myLockedShowdown}
                isBusy={isBusy}
                onSelectShowdownDraft={(choice) =>
                  setSelectedShowdownDraft(choice)
                }
              />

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
                className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-500 text-sm font-black text-zinc-950 shadow-xl hover:bg-amber-400 disabled:opacity-45 sm:text-base"
              >
                {isBusy ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
                <span>
                  {myLockedShowdown &&
                  myLockedShowdown === effectiveShowdownSelection
                    ? '🔒 ล็อกไพ่วัดใจแล้ว (แตะใบอื่นเพื่อเปลี่ยนได้ก่อนอีกฝ่ายล็อก)'
                    : effectiveShowdownSelection
                    ? `ยืนยันล็อกไพ่: ${
                        DEAD_LAST_SHOWDOWN_CARDS[effectiveShowdownSelection]
                          .nameTh
                      }`
                    : 'แตะเลือกไพ่วัดใจในพัดด้านบน'}
                </span>
              </button>
            </div>
          )}

          <WaitingPlayersNotice
            theme="dark"
            compact
            waitingPlayers={livingPlayers.filter((p) => !p.dlShowdownChoice)}
            totalCount={livingPlayers.length}
            completedLabel="ล็อกไพ่วัดใจแล้ว"
            waitingLabel="เหลือยังไม่ล็อกไพ่วัดใจ"
            allReadyLabel="ทั้งสองฝ่ายล็อกไพ่วัดใจครบแล้ว!"
          />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
