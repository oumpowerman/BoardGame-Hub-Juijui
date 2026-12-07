import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  LayoutGrid,
  Smartphone,
  Sparkles,
  Sun,
  Vote,
} from 'lucide-react';
import { FirestorePlayer } from '../../../firebase/tableService';
import { getCheeseThiefRoleDetails } from './phaseUtils';
import { InGameRolePrivacyBar } from '../../common/InGameRolePrivacyBar';
import { CheeseThiefFamilyInterrogationBox } from '../../cheesethief/CheeseThiefFamilyAndCutscenes';

interface MorningVoteStepProps {
  players: FirestorePlayer[];
  currentUid: string;
  myPlayer?: FirestorePlayer;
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
  players,
  currentUid,
  myPlayer,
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

  const roleDetails = getCheeseThiefRoleDetails(
    myPlayer?.role,
    myPlayer?.isFollower
  );

  const suspectCandidates = players.filter((p) => p.id !== currentUid);
  const candidateCount = Math.max(suspectCandidates.length, 1);

  return (
    <motion.div
      key="phase-voting"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-4"
    >
      {/* Top Morning Header + Card-Only Companion Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-amber-950">
            <Sun className="h-3.5 w-3.5" />
            <span>STEP 5 · เช้าแล้ว! ชีสหายไปไหน?!</span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-black text-rose-600">
            <Clock className="h-3.5 w-3.5" />
            <span>{debateSecondsLeft}s</span>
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
        accentTheme="amber"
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
            {myPlayer?.isFollower && (
              <li className="font-bold text-rose-800">
                🕵️ คุณคือลูกน้อง (Follower)! ช่วยปั้นแพะให้คนอื่นโหวตผิดคน
              </li>
            )}
          </ul>
        </div>
      </InGameRolePrivacyBar>

      {/* Interactive Framer Motion Fan-Deck Suspect Cards */}
      <div className="space-y-4 rounded-3xl border-2 border-rose-200 bg-gradient-to-b from-white via-rose-50/40 to-amber-50/40 p-4 shadow-md sm:p-5">
        <div className="flex items-center justify-between text-xs font-black text-slate-800">
          <div className="flex items-center gap-1.5">
            <Vote className="h-4 w-4 text-rose-600" />
            <span>พัดไพ่ผู้ต้องสงสัย · แตะเลือกคนที่คุณคิดว่าเป็นจอมโจรชีส:</span>
          </div>
          <span className="font-mono text-slate-500">
            โหวตแล้ว {players.filter((p) => p.voteTargetId).length}/
            {players.length}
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
          className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3.5 text-sm font-black text-white shadow-lg hover:bg-rose-500 disabled:opacity-50"
        >
          <Vote className="h-4 w-4" />
          <span>
            {myPlayer?.voteTargetId
              ? '✓ ส่งผลโหวตแล้ว (รอเปิดหน้ากากผู้ต้องสงสัยพร้อมกัน!)'
              : '🥁 3–2–1 VOTE! ยืนยันชี้ตัวจอมโจรชีส'}
          </span>
        </button>
      </div>
    </motion.div>
  );
};
