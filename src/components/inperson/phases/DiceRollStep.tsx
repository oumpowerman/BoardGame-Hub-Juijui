import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Dices, FastForward, Sparkles } from 'lucide-react';
import { FirestorePlayer } from '../../../firebase/tableService';
import { LazyDiceRoll3DStage } from '../../cheesethief/three3d/CheeseThief3DLazy';

const CUP_ACCENT_PALETTE = [
  '#E07A5F',
  '#5E8C61',
  '#4F7CAC',
  '#D49A6A',
  '#9C6B98',
  '#3D8B8B',
  '#C85A53',
  '#7A8B5C',
];

function getCupAccentHex(playerId?: string): string {
  if (!playerId) return '#C85A53';
  let h = 0;
  for (let i = 0; i < playerId.length; i++) {
    h = (h * 31 + playerId.charCodeAt(i)) >>> 0;
  }
  return CUP_ACCENT_PALETTE[h % CUP_ACCENT_PALETTE.length];
}

interface DiceRollStepProps {
  players: FirestorePlayer[];
  myPlayer?: FirestorePlayer;
  isHost?: boolean;
  isFourPlayerDualDice: boolean;
  rollingDice: boolean;
  rolledDicePair: number[];
  is3DEnabled?: boolean;
  onWebGLFallback?: () => void;
  onRollDiceInCup: () => void;
  onConfirmDiceCupChoice: (primaryHour: number, secondaryHour?: number) => void;
  onForceAdvancePhase?: () => void;
}

export const DiceRollStep: React.FC<DiceRollStepProps> = ({
  players,
  myPlayer,
  isHost = false,
  isFourPlayerDualDice,
  rollingDice,
  rolledDicePair,
  is3DEnabled = false,
  onWebGLFallback,
  onRollDiceInCup,
  onConfirmDiceCupChoice,
  onForceAdvancePhase,
}) => {
  const unrolledPlayers = players.filter((p) => (p.diceHour || 0) <= 0);
  const cupAccentHex = getCupAccentHex(myPlayer?.id);

  const [selectedDieIndex, setSelectedDieIndex] = useState<number>(0);
  const [selectionPulse, setSelectionPulse] = useState<number>(0);

  // Reset highlighted die back to index 0 whenever a fresh roll arrives
  useEffect(() => {
    setSelectedDieIndex(0);
    setSelectionPulse((n) => n + 1);
  }, [rolledDicePair]);

  const handleSelectDie = (idx: number) => {
    if (idx < 0 || idx >= rolledDicePair.length) return;
    setSelectedDieIndex(idx);
    setSelectionPulse((n) => n + 1);
  };

  const handleConfirmSelectedDie = () => {
    if (rolledDicePair.length === 0) return;
    if (isFourPlayerDualDice && rolledDicePair.length === 2) {
      const safeIdx = selectedDieIndex === 1 ? 1 : 0;
      const primary = rolledDicePair[safeIdx];
      const secondary = rolledDicePair[safeIdx === 0 ? 1 : 0];
      onConfirmDiceCupChoice(primary, secondary);
    } else {
      onConfirmDiceCupChoice(rolledDicePair[0], 0);
    }
  };

  const activePrimaryHour =
    rolledDicePair[selectedDieIndex] ?? rolledDicePair[0] ?? 1;

  return (
    <motion.div
      key="phase-dice-roll"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-4 text-center"
    >
      <div className="space-y-1">
        <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
          STEP 3: เขย่าถ้วยลูกเต๋า ({is3DEnabled ? 'โหมด 3D' : 'โหมด 2D'} ·{' '}
          {isFourPlayerDualDice ? '4 คน เต๋า 2 ลูก' : 'เต๋า 1 ลูก'})
        </span>
        <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
          เขย่าถ้วยเต๋า แอบดูเวลาตื่น (ตี 1–6) แล้วเลื่อนถ้วยเข้าสู่วงล้อมจานชีส!
        </h3>
        <p className="mx-auto max-w-md text-xs text-slate-500">
          {isFourPlayerDualDice
            ? myPlayer?.role === 'cheese_thief'
              ? 'โหมด 4 คน (เต๋า 2 ลูก): คุณคือจอมโจรชีส! แตะเลือกลูกเต๋าที่อยากใช้ลงมือขโมยชีส แล้วกดยืนยันครอบถ้วย'
              : 'โหมด 4 คน (เต๋า 2 ลูก): คุณคือหนูขี้เซา! แตะเลือกลูกเต๋า 1 ลูก (บนปุ่มหรือบนเต๋า 3D) แล้วกดยืนยันครอบถ้วย'
            : 'แต่ละคนเขย่าถ้วยเต๋าแล้วแอบดูเลขที่ได้ (= ชั่วโมงที่จะตื่น 1–6 น.) จากนั้นกดยืนยันครอบถ้วยเข้าใกล้ก้อนชีส'}
        </p>
      </div>

      {is3DEnabled ? (
        <div className="space-y-3.5">
          <LazyDiceRoll3DStage
            isFourPlayerDualDice={isFourPlayerDualDice}
            rollingDice={rollingDice}
            rolledDicePair={rolledDicePair}
            confirmedHour={myPlayer?.diceHour || 0}
            confirmedSecondaryHour={myPlayer?.secondaryDiceHour || 0}
            playerAccentColor={cupAccentHex}
            selectedDieIndex={selectedDieIndex}
            selectionPulse={selectionPulse}
            onSelectDie={handleSelectDie}
            onTriggerRoll={onRollDiceInCup}
            onWebGLError={onWebGLFallback}
          />

          {/* Compact Thumb-Zone Action Panel for 3D Dice Roll */}
          <div className="rounded-2xl border border-amber-200 bg-white/95 p-4 shadow-sm space-y-3">
            {(myPlayer?.diceHour || 0) > 0 ? (
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 rounded-xl bg-amber-100 px-3.5 py-1.5 text-sm font-black text-amber-950 tabular-nums">
                  <span>เวลาตื่นของคุณ: ตี {myPlayer?.diceHour}:00 น.</span>
                  {(myPlayer?.secondaryDiceHour || 0) > 0 && (
                    <span className="text-xs font-bold text-amber-800">
                      (และ ตี {myPlayer?.secondaryDiceHour}:00 น.)
                    </span>
                  )}
                </div>
                <span className="block text-xs font-semibold text-emerald-700">
                  ครอบถ้วยและเลื่อนเข้าหาจานชีสแล้ว · รอเพื่อนร่วมโต๊ะครบทุกคน...
                </span>
              </div>
            ) : rolledDicePair.length > 0 ? (
              <div className="space-y-3">
                {isFourPlayerDualDice && rolledDicePair.length === 2 ? (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-700">
                      {myPlayer?.role === 'cheese_thief'
                        ? 'แตะเลือกเต๋า (ปุ่มด้านล่างหรือบนลูกเต๋า 3D) เพื่อเล็งชั่วโมงขโมยชีส:'
                        : 'แตะเลือกเต๋า 1 ลูก (ปุ่มด้านล่างหรือบนลูกเต๋า 3D) เพื่อเล็งเวลาตื่น:'}
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {rolledDicePair.map((val, idx) => {
                        const isSelected = selectedDieIndex === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSelectDie(idx)}
                            aria-pressed={isSelected}
                            className={`relative min-h-[56px] cursor-pointer rounded-2xl border-2 px-3 py-2.5 text-left transition-colors ${
                              isSelected
                                ? 'border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-400/50 shadow-sm'
                                : 'border-amber-200 bg-amber-50/60 text-slate-700 hover:bg-amber-50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-amber-800">
                                เต๋าลูกที่ {idx + 1}
                              </span>
                              {isSelected && (
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                                  <Check className="h-3 w-3" />
                                  เลือกอยู่
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-lg font-black tabular-nums">
                              ตี {val}:00 น.
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={handleConfirmSelectedDie}
                      className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-amber-950 shadow-md hover:bg-amber-300 active:scale-[0.98] tabular-nums"
                    >
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>
                        {myPlayer?.role === 'cheese_thief'
                          ? `ยืนยัน & ครอบถ้วย (ขโมยตอน ตี ${activePrimaryHour}:00 น.)`
                          : `ยืนยัน & ครอบถ้วยเต๋า (ตื่น ตี ${activePrimaryHour}:00 น.)`}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => handleSelectDie(0)}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-2 text-amber-950 shadow-2xs hover:bg-amber-100"
                      >
                        <span className="text-[11px] font-bold text-amber-800">
                          แตะเน้นเต๋า 3D
                        </span>
                        <span className="font-mono text-xl font-black tabular-nums">
                          ตี {rolledDicePair[0]}:00 น.
                        </span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmSelectedDie}
                      className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-amber-950 shadow-md hover:bg-amber-300 active:scale-[0.98] tabular-nums"
                    >
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>
                        ยืนยัน & ครอบถ้วยเต๋า (ตื่น ตี {rolledDicePair[0]}:00 น.)
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={rollingDice}
                onClick={onRollDiceInCup}
                className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-amber-500 bg-gradient-to-r from-amber-400 via-amber-400 to-yellow-400 px-6 py-3 text-sm font-black text-amber-950 shadow-md hover:brightness-105 active:scale-[0.98] disabled:opacity-70"
              >
                <Dices className="h-5 w-5" />
                <span>
                  {rollingDice
                    ? 'กำลังเขย่าถ้วยลูกเต๋า 3D...'
                    : isFourPlayerDualDice
                    ? 'แตะเขย่าถ้วยเต๋า 2 ลูก (หรือปัดจอ/เขย่ามือถือ)'
                    : 'แตะเขย่าถ้วยลูกเต๋า (หรือปัดจอ/เขย่ามือถือ)'}
                </span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex min-h-[240px] flex-col items-center justify-center space-y-4 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 via-white to-amber-50/40 p-6 shadow-md">
          {(myPlayer?.diceHour || 0) > 0 ? (
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-center gap-3">
                <motion.div
                  initial={{ y: 20 }}
                  animate={{ y: 0 }}
                  className="flex h-22 w-22 flex-col items-center justify-center rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 shadow-xl"
                >
                  <span className="text-[10px] font-black">🥤 ในถ้วยของคุณ</span>
                  <span className="font-mono text-3xl font-black">
                    ตี {myPlayer?.diceHour}
                  </span>
                </motion.div>
                {(myPlayer?.secondaryDiceHour || 0) > 0 && (
                  <div className="flex h-22 w-22 flex-col items-center justify-center rounded-2xl border border-amber-300 bg-amber-100 text-amber-900 shadow">
                    <span className="text-[10px] font-bold">เต๋าลูกที่ 2</span>
                    <span className="font-mono text-3xl font-black">
                      ตี {myPlayer?.secondaryDiceHour}
                    </span>
                  </div>
                )}
              </div>
              <div className="text-base font-extrabold text-slate-900">
                {isFourPlayerDualDice && myPlayer?.role === 'cheese_thief'
                  ? `คุณตื่นได้ทั้ง ตี ${myPlayer?.diceHour}:00 น. และ ตี ${myPlayer?.secondaryDiceHour}:00 น. (ขโมยชีสตอน ตี ${myPlayer?.diceHour}:00 น.)`
                  : `🥤 เลื่อนถ้วยเต๋าเข้าใกล้จานชีสบนจอ iPad แล้ว · คุณจะตื่นเวลา ตี ${myPlayer?.diceHour}:00 น.`}
              </div>
              <span className="block text-xs font-semibold text-emerald-700">
                รอผู้เล่นครบทุกคนเพื่อเริ่มขานเวลากลางคืน...
              </span>
            </motion.div>
          ) : rolledDicePair.length > 0 ? (
            /* Rolled in cup: 2D Cup Lifts Up to Reveal Rolled Dice */
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="mx-auto max-w-md space-y-4"
            >
              <motion.div
                initial={{ y: 0, rotate: 0 }}
                animate={{ y: -12, rotate: -8 }}
                transition={{ type: 'spring', stiffness: 220, damping: 16 }}
                className="mx-auto flex h-12 w-16 items-center justify-center rounded-t-3xl border-2 border-amber-600 bg-gradient-to-b from-amber-600 to-amber-800 text-2xl shadow-lg"
              >
                🥤
              </motion.div>

              <div className="text-xs font-black text-amber-900">
                ✨ แง้มถ้วยแอบดูลูกเต๋าเวลาตื่นของคุณ:
              </div>

              <div className="flex items-center justify-center gap-4">
                {rolledDicePair.map((val, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ scale: 0.2, rotate: -180, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{
                      delay: idx * 0.08,
                      type: 'spring',
                      stiffness: 280,
                      damping: 16,
                    }}
                    className="flex h-22 w-22 flex-col items-center justify-center rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-100 via-white to-amber-200 shadow-lg"
                  >
                    <span className="text-[10px] font-bold text-amber-800">
                      ลูกที่ {idx + 1}
                    </span>
                    <span className="font-mono text-3xl font-black text-amber-950">
                      {val}
                    </span>
                    <span className="text-[10px] font-extrabold text-amber-700">
                      ตี {val}:00 น.
                    </span>
                  </motion.div>
                ))}
              </div>

              {isFourPlayerDualDice && rolledDicePair.length === 2 ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">
                    {myPlayer?.role === 'cheese_thief'
                      ? 'จอมโจรชีส (โหมด 4 คน): เลือกชั่วโมงที่คุณต้องการคว้าชีส:'
                      : 'หนูขี้เซา (โหมด 4 คน): เลือกเลขเต๋า 1 ลูกที่จะใช้เป็นชั่วโมงตื่นนอนของคุณ:'}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onConfirmDiceCupChoice(
                          rolledDicePair[0],
                          rolledDicePair[1]
                        )
                      }
                      className="cursor-pointer rounded-2xl bg-amber-400 px-4 py-3 text-xs font-extrabold text-amber-950 shadow hover:bg-amber-300 sm:text-sm"
                    >
                      {myPlayer?.role === 'cheese_thief'
                        ? `ขโมยตอน ตี ${rolledDicePair[0]}:00 น.`
                        : `เลือกตื่น ตี ${rolledDicePair[0]}:00 น.`}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirmDiceCupChoice(
                          rolledDicePair[1],
                          rolledDicePair[0]
                        )
                      }
                      className="cursor-pointer rounded-2xl bg-amber-400 px-4 py-3 text-xs font-extrabold text-amber-950 shadow hover:bg-amber-300 sm:text-sm"
                    >
                      {myPlayer?.role === 'cheese_thief'
                        ? `ขโมยตอน ตี ${rolledDicePair[1]}:00 น.`
                        : `เลือกตื่น ตี ${rolledDicePair[1]}:00 น.`}
                    </button>
                  </div>
                </div>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onConfirmDiceCupChoice(rolledDicePair[0], 0)}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-sm font-black text-amber-950 shadow-lg hover:bg-amber-300"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    ครอบถ้วยเต๋า & เลื่อนเข้าใกล้จานชีส (ตื่น ตี{' '}
                    {rolledDicePair[0]}:00 น.) →
                  </span>
                </motion.button>
              )}
            </motion.div>
          ) : (
            /* Interactive 2D Shaking Dice Cup Button */
            <motion.button
              type="button"
              disabled={rollingDice}
              onClick={onRollDiceInCup}
              animate={
                rollingDice
                  ? {
                      rotate: [-16, 16, -18, 18, -12, 12, 0],
                      y: [0, -18, 8, -16, 6, -8, 0],
                      scale: [1, 1.12, 0.96, 1.1, 1],
                    }
                  : { rotate: 0, y: 0, scale: 1 }
              }
              whileHover={{ scale: 1.05, y: -4 }}
              whileTap={{ scale: 0.95 }}
              transition={{ duration: 0.55 }}
              className="flex cursor-pointer flex-col items-center justify-center space-y-2.5 rounded-3xl border-2 border-amber-500 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 px-9 py-6 text-amber-950 shadow-[0_14px_35px_rgba(245,158,11,0.35)]"
            >
              <div className="flex items-center gap-2 text-4xl">
                <span>🥤</span>
                <Dices className="h-10 w-10" />
              </div>
              <span className="text-sm font-black sm:text-base">
                {rollingDice
                  ? '🎲 กำลังเขย่าถ้วยลูกเต๋า...'
                  : isFourPlayerDualDice
                  ? '👆 แตะเขย่าถ้วยลูกเต๋า 2 ลูก!'
                  : '👆 แตะเขย่าถ้วยลูกเต๋าเวลาตื่น (ตี 1–6)!'}
              </span>
            </motion.button>
          )}
        </div>
      )}

      <div className="space-y-2">
        <div className="font-mono text-xs text-slate-500">
          เลื่อนถ้วยเต๋าพร้อมแล้ว{' '}
          {players.filter((p) => (p.diceHour || 0) > 0).length}/{players.length}{' '}
          คน
          {unrolledPlayers.length > 0 && (
            <span className="mt-0.5 block text-[11px] text-amber-700">
              รอทอยเต๋า: {unrolledPlayers.map((p) => p.name).join(', ')}
            </span>
          )}
        </div>

        {isHost && unrolledPlayers.length > 0 && onForceAdvancePhase && (
          <div>
            <button
              type="button"
              onClick={onForceAdvancePhase}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-100 px-4 py-2 text-xs font-extrabold text-amber-950 hover:bg-amber-200"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span>โฮสต์บังคับสุ่มเต๋าคนที่ค้าง → เริ่มคืนขโมยชีสทันที</span>
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};
