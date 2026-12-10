import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  LayoutGrid,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Sun,
  Vote,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { getCheeseThiefRoleDetails } from './phaseUtils';
import { InGameRolePrivacyBar } from '../../common/InGameRolePrivacyBar';
import { CheeseThiefFamilyInterrogationBox } from '../../cheesethief/CheeseThiefFamilyAndCutscenes';
import { WaitingPlayersNotice } from '../../common/WaitingPlayersNotice';

interface MorningVoteStepProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  myPlayer?: FirestorePlayer;
  thiefPlayer?: FirestorePlayer;
  followersList: FirestorePlayer[];
  myWakeHour: number;
  mySecondHour: number;
  coAwakeInMyPrimaryHour: FirestorePlayer[];
  debateSecondsLeft: number;
  selectedVoteTarget: string;
  isLoading: boolean;
  onSelectVoteTarget: (targetId: string) => void;
  onCastVote: () => void;
}

export const MorningVoteStep: React.FC<MorningVoteStepProps> = ({
  currentRoom,
  players,
  currentUid,
  myPlayer,
  thiefPlayer,
  followersList,
  myWakeHour,
  mySecondHour,
  coAwakeInMyPrimaryHour,
  debateSecondsLeft,
  selectedVoteTarget,
  isLoading,
  onSelectVoteTarget,
  onCastVote,
}) => {
  const [isCardOnlyMode, setIsCardOnlyMode] = useState<boolean>(false);
  const [isFollowerAlertHidden, setIsFollowerAlertHidden] =
    useState<boolean>(false);

  const isMyFollower = Boolean(
    myPlayer?.isFollower || currentRoom.followerIds?.includes(currentUid)
  );
  const isMyThief = myPlayer?.role === 'cheese_thief';
  const otherFollowers = followersList.filter((f) => f.id !== currentUid);

  const roleDetails = getCheeseThiefRoleDetails(myPlayer?.role, isMyFollower);

  const suspectCandidates = players.filter((p) => p.id !== currentUid);
  const candidateCount = Math.max(suspectCandidates.length, 1);

  const votedPlayersCount = players.filter((p) => p.voteTargetId).length;
  const unvotedPlayers = players.filter((p) => !p.voteTargetId);
  const isTimeRunningLow = debateSecondsLeft > 0 && debateSecondsLeft <= 10;
  const isTimeUp = debateSecondsLeft === 0;

  return (
    <motion.div
      key="phase-voting"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-4"
    >
      {/* Top Morning Header + Countdown Timer Badge + Card-Only Companion Toggle */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition-colors ${
          isTimeUp
            ? 'border-rose-400 bg-rose-100/95'
            : isTimeRunningLow
            ? 'border-rose-300 bg-rose-50/95'
            : 'border-amber-200 bg-amber-50/90'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-amber-950">
            <Sun className="h-3.5 w-3.5" />
            <span>STEP 5 · เช้าแล้ว! ชีสหายไปไหน?!</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-black tabular-nums ${
              isTimeUp
                ? 'animate-pulse bg-rose-600 text-white'
                : isTimeRunningLow
                ? 'animate-pulse bg-rose-500 text-white'
                : 'bg-white/90 text-rose-600 border border-rose-200'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>
              {isTimeUp
                ? 'หมดเวลาคุย! โหวตเลย!'
                : isTimeRunningLow
                ? `เหลือ ${debateSecondsLeft}s สุดท้าย!`
                : `${debateSecondsLeft}s`}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsCardOnlyMode((v) => !v)}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold ${
            isCardOnlyMode
              ? 'border-amber-500 bg-amber-400 text-amber-950'
              : 'border-amber-300 bg-white text-amber-900'
          }`}
        >
          {isCardOnlyMode ? (
            <>
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>แสดงข้อมูลเต็ม</span>
            </>
          ) : (
            <>
              <Smartphone className="h-3.5 w-3.5" />
              <span>โหมดเฉพาะไพ่คู่จอ iPad</span>
            </>
          )}
        </button>
      </div>

      {/* PROMINENT MORNING FOLLOWER REVEAL CARD (Ensures Recruited Follower Sees Their Status & Thief's Name Immediately) */}
      {isMyFollower && (
        <AnimatePresence mode="wait">
          {!isFollowerAlertHidden ? (
            <motion.div
              key="follower-morning-alert-expanded"
              initial={{ opacity: 0, scale: 0.96, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -6 }}
              className="rounded-3xl border-2 border-rose-400 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-4 shadow-lg space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-black text-white shadow-2xs">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>แจ้งเตือนบทบาทลับเมื่อคืน · อ่านแล้วกดซ่อนทันที!</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsFollowerAlertHidden(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-900 px-3 py-1.5 text-xs font-black text-white hover:bg-rose-800"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>รับทราบ & ซ่อนการ์ดลับ</span>
                </button>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-300 bg-rose-100 text-2xl shadow-2xs">
                  🕵️
                </div>
                <div className="space-y-1.5 text-left">
                  <h4 className="text-base font-black text-rose-950 sm:text-lg">
                    คุณถูกเลือกให้เป็น &ldquo;ลูกสมุน (Follower)&rdquo; ของจอมโจรชีสแล้ว!
                  </h4>
                  <div className="rounded-2xl border border-rose-200 bg-white/95 p-3 text-xs sm:text-sm space-y-1 text-slate-800">
                    <div>
                      🧀 <strong>จอมโจรชีสตัวจริงที่คุณต้องช่วยปกป้องคือ:</strong>{' '}
                      <span className="inline-block rounded-lg bg-amber-200/90 px-2 py-0.5 font-black text-amber-950 underline">
                        {thiefPlayer?.name || 'จอมโจรชีส'}
                      </span>
                    </div>
                    {otherFollowers.length > 0 && (
                      <div>
                        🤝 <strong>เพื่อนลูกสมุนที่อยู่ฝั่งเดียวกับคุณ:</strong>{' '}
                        <span className="font-black text-rose-800">
                          {otherFollowers.map((f) => f.name).join(', ')}
                        </span>
                      </div>
                    )}
                    <p className="pt-1 text-xs text-slate-600 leading-relaxed">
                      <strong>ภารกิจของคุณ:</strong> ห้ามบอกใครว่าคุณคือลูกสมุน
                      และช่วยพูดเบี่ยงเบนปั้นแพะให้คนในโต๊ะโหวตคนอื่นแทน!
                      หากจอมโจรชีสรอดจากการถูกโหวต คุณชนะร่วมกันและได้{' '}
                      <strong>+1 คะแนน</strong>
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="follower-morning-alert-collapsed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center justify-between gap-2 rounded-2xl border border-rose-300 bg-rose-50/90 px-3.5 py-2 text-xs"
            >
              <span className="font-extrabold text-rose-950">
                🙈 ซ่อนการ์ดแจ้งเตือนลูกสมุนแล้ว (ป้องกันคนข้างๆ แอบมองจอ)
              </span>
              <button
                type="button"
                onClick={() => setIsFollowerAlertHidden(false)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-300 bg-white px-2.5 py-1 font-black text-rose-900 hover:bg-rose-100 shrink-0"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>เปิดดูชื่อจอมโจรอีกครั้ง</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* TIME'S UP / 10S COUNTDOWN VOTE NOW ALERT BANNER */}
      <AnimatePresence>
        {(isTimeRunningLow || isTimeUp) && (
          <motion.div
            key={isTimeUp ? 'debate-time-up-banner' : 'debate-10s-warn-banner'}
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className={`rounded-3xl border-2 p-4 shadow-lg ${
              isTimeUp
                ? 'border-rose-500 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 text-white'
                : 'border-amber-400 bg-amber-100 text-amber-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl font-black shadow ${
                    isTimeUp
                      ? 'animate-bounce bg-white text-rose-600'
                      : 'bg-amber-400 text-amber-950'
                  }`}
                >
                  {isTimeUp ? (
                    <BellRing className="h-6 w-6" />
                  ) : (
                    <AlertTriangle className="h-6 w-6" />
                  )}
                </div>
                <div className="text-left">
                  <div className="text-sm font-black sm:text-base">
                    {isTimeUp
                      ? '⏰ หมดเวลาพูดคุยแล้ว! ถึงเวลาโหวตชี้ตัวจอมโจรชีสทันที!'
                      : `⚠️ เหลือเวลาพูดคุยอีก ${debateSecondsLeft} วินาทีสุดท้าย! เตรียมเลือกคนร้าย`}
                  </div>
                  <div
                    className={`text-xs font-bold ${
                      isTimeUp ? 'text-rose-100' : 'text-amber-900'
                    }`}
                  >
                    {myPlayer?.voteTargetId
                      ? `คุณส่งผลโหวตเรียบร้อยแล้ว · รอเพื่อนโหวตให้ครบ (${votedPlayersCount}/${players.length} คน)`
                      : 'กรุณาแตะเลือกไพ่ผู้ต้องสงสัยด้านล่าง แล้วกดปุ่ม "3–2–1 VOTE! ยืนยันชี้ตัวจอมโจรชีส" ทันที'}
                  </div>
                </div>
              </div>

              {isTimeUp && unvotedPlayers.length > 0 && (
                <div className="rounded-xl bg-black/20 px-3 py-1.5 text-xs font-extrabold text-white">
                  รอโหวตจาก: {unvotedPlayers.map((p) => p.name).join(', ')}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Family Activity 2: Morning Family Interrogation Mission Box (Hidden when Card-Only Mode is active) */}
      {!isCardOnlyMode && (
        <div className="rounded-3xl bg-slate-900 p-1 shadow-md">
          <CheeseThiefFamilyInterrogationBox />
        </div>
      )}

      {/* Player's Night Clue Notebook Protected by In-Game Role Privacy Shield */}
      <InGameRolePrivacyBar
        roleTitle={roleDetails.titleTh}
        roleEmoji={roleDetails.emoji}
        secretWordLabel="เวลาตื่นตามหน้าเต๋าของคุณ"
        secretWordValue={`ตี ${myWakeHour}:00 น.${
          mySecondHour > 0 ? ` (เต๋าลูกที่ 2: ตี ${mySecondHour}:00 น.)` : ''
        }`}
        extraHint="ซ่อนบทบาทและบันทึกเบาะแสเมื่อคืนไว้ไม่ให้เพื่อนข้างๆ แอบมองจอ"
        accentTheme={isMyFollower ? 'rose' : 'amber'}
      >
        <div className="space-y-1.5 rounded-xl border border-amber-200 bg-white/90 p-3 text-xs">
          <div className="flex items-center gap-1.5 font-extrabold text-amber-950">
            <Sparkles className="h-4 w-4 text-amber-600" />
            <span>บันทึกเบาะแสส่วนตัวของคุณเมื่อคืน:</span>
          </div>
          <ul className="list-inside list-disc space-y-1 text-slate-700">
            <li>
              ผู้ที่ลืมตาตื่นพร้อมคุณ:{' '}
              <strong>
                {coAwakeInMyPrimaryHour.length > 0
                  ? coAwakeInMyPrimaryHour.map((p) => p.name).join(', ')
                  : 'ไม่มี (คุณตื่นคนเดียว)'}
              </strong>
            </li>
            {myPlayer?.peekedTargetName && (
              <li className="font-bold text-emerald-800">
                🔍 ผลจากการแอบส่องถ้วยเต๋าของ {myPlayer.peekedTargetName}:
                เลขเต๋าใต้ถ้วยคือ{' '}
                <span className="underline">
                  ตี {myPlayer.peekedDiceValue}:00 น.
                </span>
                !
              </li>
            )}
            {isMyFollower && (
              <li className="font-bold text-rose-800">
                🕵️ คุณคือ <strong>ลูกสมุน (Follower)</strong>! จอมโจรชีสตัวจริงคือ{' '}
                <strong className="underline">
                  {thiefPlayer?.name || 'จอมโจรชีส'}
                </strong>
                {otherFollowers.length > 0
                  ? ` (เพื่อนลูกสมุนอีกคน: ${otherFollowers
                      .map((f) => f.name)
                      .join(', ')})`
                  : ''}{' '}
                · ช่วยปั้นแพะให้คนอื่นโหวตผิดคน!
              </li>
            )}
            {isMyThief && followersList.length > 0 && (
              <li className="font-bold text-amber-900">
                🧀 ลูกสมุนที่อยู่ฝั่งเดียวกับคุณในเช้านี้คือ:{' '}
                <strong className="underline">
                  {followersList.map((f) => f.name).join(', ')}
                </strong>
              </li>
            )}
          </ul>
        </div>
      </InGameRolePrivacyBar>

      {/* Interactive Framer Motion Fan-Deck Suspect Cards */}
      <div
        className={`space-y-4 rounded-3xl border-2 bg-gradient-to-b from-white via-rose-50/40 to-amber-50/40 p-4 shadow-md sm:p-5 transition-all ${
          isTimeUp && !myPlayer?.voteTargetId
            ? 'border-rose-500 ring-4 ring-rose-300/60'
            : 'border-rose-200'
        }`}
      >
        <div className="flex items-center justify-between text-xs font-black text-slate-800">
          <div className="flex items-center gap-1.5">
            <Vote className="h-4 w-4 text-rose-600" />
            <span>
              {isTimeUp
                ? '⏰ หมดเวลาคุยแล้ว! แตะเลือกคนที่คุณคิดว่าเป็นจอมโจรชีสเดี๋ยวนี้:'
                : 'พัดไพ่ผู้ต้องสงสัย · แตะเลือกคนที่คุณคิดว่าเป็นจอมโจรชีส:'}
            </span>
          </div>
          <span className="font-mono text-slate-500">
            โหวตแล้ว {votedPlayersCount}/{players.length}
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-center gap-2 pt-3 pb-2 sm:gap-3">
          {suspectCandidates.map((p, idx) => {
            const isSelected = selectedVoteTarget === p.id;
            const isLockedOnThis = myPlayer?.voteTargetId === p.id;
            const norm =
              candidateCount > 1 ? idx / (candidateCount - 1) - 0.5 : 0;
            const baseRotate = Number((norm * 11).toFixed(1));
            const baseY = Math.round(Math.abs(norm) * 9);

            return (
              <motion.button
                key={p.id}
                type="button"
                layout
                onClick={() => onSelectVoteTarget(p.id)}
                initial={{ opacity: 0, y: 24, scale: 0.85 }}
                animate={{
                  opacity: 1,
                  y: isSelected ? -14 : baseY,
                  rotate: isSelected ? 0 : baseRotate,
                  scale: isSelected ? 1.08 : 1,
                }}
                whileHover={{ y: -14, rotate: 0, scale: 1.07 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 300, damping: 19 }}
                className={`relative flex w-[108px] cursor-pointer flex-col items-center justify-between rounded-2xl border-2 p-2.5 text-center shadow-xl sm:w-[124px] sm:p-3 ${
                  isSelected
                    ? 'border-rose-500 bg-gradient-to-b from-rose-500 via-rose-600 to-rose-700 text-white ring-2 ring-rose-300'
                    : 'border-amber-300 bg-gradient-to-b from-amber-50 via-white to-amber-100/70 text-slate-900'
                }`}
              >
                <div className="flex w-full items-center justify-between text-[10px] font-black">
                  <span>🔎 #{idx + 1}</span>
                  {isLockedOnThis || isSelected ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <span>🧀</span>
                  )}
                </div>

                <div className="my-2 flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-amber-300 bg-amber-100 text-sm font-black text-amber-950 shadow">
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    p.name.slice(0, 2).toUpperCase()
                  )}
                </div>

                <div className="w-full">
                  <div className="truncate text-xs font-black">{p.name}</div>
                  <div
                    className={`mt-0.5 text-[10px] font-bold ${
                      isSelected ? 'text-rose-100' : 'text-slate-500'
                    }`}
                  >
                    {isSelected ? '🎯 ชี้เป้าคนนี้!' : 'ผู้ต้องสงสัย'}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={
            isLoading || !selectedVoteTarget || Boolean(myPlayer?.voteTargetId)
          }
          onClick={onCastVote}
          className={`flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-black text-white shadow-lg disabled:opacity-50 ${
            isTimeUp && !myPlayer?.voteTargetId
              ? 'animate-pulse bg-rose-600 hover:bg-rose-500 ring-2 ring-amber-300'
              : 'bg-rose-600 hover:bg-rose-500'
          }`}
        >
          <Vote className="h-4 w-4" />
          <span>
            {myPlayer?.voteTargetId
              ? '✓ ส่งผลโหวตแล้ว (รอเปิดหน้ากากผู้ต้องสงสัยพร้อมกัน!)'
              : '🥁 3–2–1 VOTE! ยืนยันชี้ตัวจอมโจรชีส'}
          </span>
        </button>

        <WaitingPlayersNotice
          waitingPlayers={unvotedPlayers}
          totalCount={players.length}
          completedLabel="โหวตชี้ตัวแล้ว"
          waitingLabel="เหลือยังไม่กดโหวต"
          allReadyLabel="ทุกคนโหวตชี้ตัวครบแล้ว!"
        />
      </div>
    </motion.div>
  );
};
