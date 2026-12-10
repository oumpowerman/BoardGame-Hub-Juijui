import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Lock, ShieldAlert, Sparkles } from 'lucide-react';
import { FirestorePlayer } from '../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  DeadLastShowdownChoice,
  getDeadLastColorMeta,
} from '../../data/deadLastData';

interface DeadLastVoteFanDeckProps {
  candidates: FirestorePlayer[];
  scores: Record<string, number>;
  effectiveSelection: string | null;
  myLockedVote: string | null;
  isBusy: boolean;
  onSelectDraft: (targetIdOrAmbush: string) => void;
}

export const DeadLastVoteFanDeck: React.FC<DeadLastVoteFanDeckProps> = ({
  candidates,
  scores,
  effectiveSelection,
  myLockedVote,
  isBusy,
  onSelectDraft,
}) => {
  const totalCount = Math.max(candidates.length, 1);

  return (
    <div className="space-y-4">
      {/* 1. Interactive Fanned Target Color Card Deck */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>พัดไพ่สีเป้าหมาย · แตะเลือกคนที่จะรวมหัวโหวตออก</span>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-center gap-2 pt-3 pb-2 sm:gap-2.5">
          {candidates.map((p, idx) => {
            const col = getDeadLastColorMeta(p.dlColorId);
            const isSelected = effectiveSelection === p.id;
            const isLockedOnThis = myLockedVote === p.id;
            const normalizedOffset =
              totalCount > 1 ? idx / (totalCount - 1) - 0.5 : 0;
            const baseRotate = Number((normalizedOffset * 12).toFixed(1));
            const baseY = Math.round(Math.abs(normalizedOffset) * 10);

            return (
              <motion.button
                key={p.id}
                type="button"
                layout
                disabled={isBusy}
                onClick={() => onSelectDraft(p.id)}
                initial={{ opacity: 0, y: 26, scale: 0.85 }}
                animate={{
                  opacity: 1,
                  y: isSelected ? -14 : baseY,
                  rotate: isSelected ? 0 : baseRotate,
                  scale: isSelected ? 1.08 : 1,
                }}
                whileHover={{
                  y: -14,
                  rotate: 0,
                  scale: 1.07,
                }}
                whileTap={{ scale: 0.96 }}
                transition={{
                  type: 'spring',
                  stiffness: 310,
                  damping: 20,
                }}
                style={{
                  borderColor: isSelected ? '#F59E0B' : col.hex,
                }}
                className={`relative flex cursor-pointer flex-col items-center justify-between rounded-2xl border-2 p-2.5 text-center shadow-2xl sm:p-3 ${
                  candidates.length >= 8
                    ? 'w-[92px] sm:w-[112px]'
                    : 'w-[106px] sm:w-[122px]'
                } ${
                  isSelected
                    ? 'bg-gradient-to-b from-amber-500/25 via-zinc-900 to-zinc-950 ring-2 ring-amber-400'
                    : 'bg-gradient-to-b from-zinc-900 via-zinc-900/95 to-zinc-950'
                }`}
              >
                {/* Top Corner Symbol & Lock Indicator */}
                <div className="flex w-full items-center justify-between text-[10px] font-black">
                  <span style={{ color: col.hex }}>{col.symbol}</span>
                  {isLockedOnThis ? (
                    <Lock className="h-3.5 w-3.5 text-emerald-400" />
                  ) : isSelected ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" />
                  ) : (
                    <span className="text-zinc-500">★{scores[p.id] ?? 0}</span>
                  )}
                </div>

                {/* Center Color Emblem */}
                <div
                  className={`my-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 text-2xl font-black shadow-lg ${col.bgClass} ${col.badgeTextClass}`}
                >
                  {col.symbol}
                </div>

                {/* Name & Color Label */}
                <div className="w-full">
                  <div className="truncate text-xs font-black text-white">
                    {p.name}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] font-bold text-zinc-400">
                    {col.nameTh}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* 2. Special Pulsing Crimson AMBUSH Card */}
      <motion.button
        type="button"
        disabled={isBusy}
        onClick={() => onSelectDraft('AMBUSH')}
        animate={{
          y: effectiveSelection === 'AMBUSH' ? -6 : 0,
          scale: effectiveSelection === 'AMBUSH' ? 1.02 : 1,
        }}
        whileHover={{ y: -4, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left shadow-xl ${
          effectiveSelection === 'AMBUSH'
            ? 'border-rose-400 bg-gradient-to-r from-rose-950 via-rose-900/70 to-rose-950 ring-2 ring-rose-400/60'
            : 'border-rose-800/70 bg-zinc-900/95 hover:border-rose-500'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-lg">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black text-rose-200">
              ⚡ ไพ่ซุ่มโจมตี (AMBUSH · สีตัวเอง)
            </div>
            <div className="text-[11px] text-rose-300/85">
              ลงเมื่อรู้ตัวว่าถูกรุมโหวต — รอดตายทันทีและสวนกลับเชือดคนโหวตคุณ 1 คน!
            </div>
          </div>
        </div>

        {myLockedVote === 'AMBUSH' ? (
          <Lock className="h-5 w-5 shrink-0 text-emerald-400" />
        ) : effectiveSelection === 'AMBUSH' ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-rose-300" />
        ) : null}
      </motion.button>
    </div>
  );
};

interface DeadLastShowdownFanDeckProps {
  effectiveShowdownSelection: DeadLastShowdownChoice | null;
  myLockedShowdown: DeadLastShowdownChoice | null;
  isBusy: boolean;
  onSelectShowdownDraft: (choice: DeadLastShowdownChoice) => void;
}

const SHOWDOWN_ROTATIONS = [-7, 0, 7];
const SHOWDOWN_Y_OFFSETS = [6, 0, 6];

export const DeadLastShowdownFanDeck: React.FC<
  DeadLastShowdownFanDeckProps
> = ({
  effectiveShowdownSelection,
  myLockedShowdown,
  isBusy,
  onSelectShowdownDraft,
}) => {
  const choices: DeadLastShowdownChoice[] = ['share', 'steal', 'grab'];

  return (
    <div className="flex flex-wrap items-end justify-center gap-2.5 pt-3 pb-2 sm:gap-4">
      {choices.map((choiceId, idx) => {
        const card = DEAD_LAST_SHOWDOWN_CARDS[choiceId];
        const isSelected = effectiveShowdownSelection === choiceId;
        const isLockedOnThis = myLockedShowdown === choiceId;

        return (
          <motion.button
            key={choiceId}
            type="button"
            disabled={isBusy}
            onClick={() => onSelectShowdownDraft(choiceId)}
            initial={{ opacity: 0, y: 24, scale: 0.85 }}
            animate={{
              opacity: 1,
              y: isSelected ? -14 : SHOWDOWN_Y_OFFSETS[idx],
              rotate: isSelected ? 0 : SHOWDOWN_ROTATIONS[idx],
              scale: isSelected ? 1.07 : 1,
            }}
            whileHover={{ y: -14, rotate: 0, scale: 1.07 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 300, damping: 19 }}
            className={`relative flex min-w-[105px] flex-1 cursor-pointer flex-col items-center justify-between rounded-2xl border-2 bg-gradient-to-b p-3.5 text-center shadow-2xl ${
              card.accentClass
            } ${
              isSelected
                ? 'border-amber-300 ring-2 ring-amber-400'
                : card.borderClass
            }`}
          >
            <div className="flex w-full items-center justify-between text-[10px] font-black">
              <span>{card.nameEn}</span>
              {isLockedOnThis ? (
                <Lock className="h-4 w-4 text-emerald-400" />
              ) : isSelected ? (
                <CheckCircle2 className="h-4 w-4 text-amber-300" />
              ) : null}
            </div>

            <div className="my-2.5 text-4xl drop-shadow">{card.emoji}</div>

            <div className="w-full space-y-1">
              <div className="text-xs font-black text-white sm:text-sm">
                {card.nameTh}
              </div>
              <div className="line-clamp-2 text-[10px] leading-snug text-zinc-200/90">
                {card.shortRuleTh}
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
};
