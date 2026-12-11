import React from 'react';
import { motion } from 'motion/react';
import {
  Crosshair,
  Lock,
  ShieldAlert,
  Skull,
  Sparkles,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { getDeadLastColorMeta } from '../../data/deadLastData';
import {
  DeadLastEliminationReason,
  getEliminationReasonLabelTh,
} from '../../utils/deadLastEngine';

export interface DeadLast2DSeatCardProps {
  roomStatus: FirestoreRoom['status'];
  player: FirestorePlayer;
  seatIndex: number;
  xPct: number;
  yPct: number;
  seatWidthPx: number;
  isCompact: boolean;
  isAlive: boolean;
  isLocked: boolean;
  isRevealingVotes: boolean;
  revealKey: string;
  impactBeatDelay: number;
  revealedVote?: string;
  voteTargetPlayer?: FirestorePlayer;
  tallyCount: number;
  isTarget: boolean;
  elimReason?: DeadLastEliminationReason;
  isPendingAmbusher: boolean;
  score: number;
  targetScore: number;
}

export const DeadLast2DSeatCard: React.FC<DeadLast2DSeatCardProps> = ({
  roomStatus,
  player,
  seatIndex,
  xPct,
  yPct,
  seatWidthPx,
  isCompact,
  isAlive,
  isLocked,
  isRevealingVotes,
  revealKey,
  impactBeatDelay,
  revealedVote,
  voteTargetPlayer,
  tallyCount,
  isTarget,
  elimReason,
  isPendingAmbusher,
  score,
  targetScore,
}) => {
  const col = getDeadLastColorMeta(player.dlColorId);
  const voteTargetColor = voteTargetPlayer
    ? getDeadLastColorMeta(voteTargetPlayer.dlColorId)
    : undefined;
  const cardFlipDelay = Math.min(seatIndex * 0.055, 0.36);

  const isEliminated = !isAlive;
  const isPoweredDown = isEliminated && !elimReason;
  const isShowdownLocked =
    roomStatus === 'dl_showdown' && Boolean(player.dlShowdownChoice);
  const effectiveLocked =
    roomStatus === 'dl_showdown' ? isShowdownLocked : isLocked;

  const customBorderColor = isPendingAmbusher
    ? '#fb7185'
    : isRevealingVotes && isTarget
    ? '#f43f5e'
    : elimReason
    ? '#be123c'
    : isPoweredDown
    ? '#3f3f46'
    : effectiveLocked && (roomStatus === 'dl_collusion' || roomStatus === 'dl_showdown')
    ? '#fbbf24'
    : col.hex;

  return (
    <div
      style={{
        left: `${xPct}%`,
        top: `${yPct}%`,
        width: `${seatWidthPx}px`,
      }}
      className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
    >
      <motion.div
        key={`${player.id}_${isRevealingVotes && isTarget ? revealKey : 'idle'}`}
        initial={{ scale: 0.84, opacity: 0 }}
        animate={{
          scale:
            isTarget && isRevealingVotes
              ? 1.06
              : isPoweredDown
              ? 0.91
              : 1,
          y: isPoweredDown ? 4 : 0,
          opacity: isPoweredDown ? 0.66 : 1,
          x: isTarget && isRevealingVotes ? [0, -5, 5, -3, 3, 0] : 0,
        }}
        transition={{
          scale: {
            delay: isTarget && isRevealingVotes ? impactBeatDelay : 0,
            type: 'spring',
            stiffness: 280,
            damping: 20,
          },
          y: { duration: 0.25 },
          opacity: { duration: 0.22 },
          x: {
            delay: impactBeatDelay,
            duration: 0.38,
            ease: 'easeOut',
          },
        }}
        className="relative w-full"
      >
        {/* Beat 3: Circular Crosshair Pulse Ring on Highest-Voted Target */}
        {isRevealingVotes && isTarget && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: [0.92, 1.26], opacity: [0.9, 0] }}
            transition={{
              delay: impactBeatDelay,
              duration: 1.3,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            className="pointer-events-none absolute -inset-2 rounded-3xl border-2 border-rose-500"
          />
        )}

        <div
          style={{ borderColor: customBorderColor }}
          className={`relative rounded-2xl border-2 shadow-2xl backdrop-blur-md ${
            isCompact ? 'p-1.5 sm:p-2' : 'p-2 sm:p-2.5'
          } ${
            isPendingAmbusher
              ? 'bg-rose-950/92 ring-2 ring-rose-400/60'
              : isRevealingVotes && isTarget
              ? 'bg-rose-950/88'
              : isEliminated
              ? 'bg-[#0e0e13]/95'
              : effectiveLocked &&
                (roomStatus === 'dl_collusion' || roomStatus === 'dl_showdown')
              ? 'bg-[#120f1c]/96 ring-1 ring-amber-400/45'
              : 'bg-[#110e1a]/95'
          }`}
        >
          {/* Prominent OUT Stamp for Eliminated Seats */}
          {isEliminated && !(isRevealingVotes && tallyCount > 0) && (
            <span className="absolute -top-2.5 -right-2 rounded-md border border-rose-500/80 bg-[#3a101b] px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black tracking-wider text-rose-200 shadow-lg uppercase">
              OUT
            </span>
          )}

          {/* Beat 3: Vote Tally Badge on Revealed Target */}
          {isRevealingVotes && tallyCount > 0 && (
            <motion.span
              key={`tally_${revealKey}_${player.id}`}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                delay: impactBeatDelay,
                type: 'spring',
                stiffness: 340,
                damping: 18,
              }}
              className="absolute -top-2.5 -right-2 rounded-full border border-rose-200 bg-rose-600 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-black text-white shadow-lg tabular-nums whitespace-nowrap"
            >
              🎯 {tallyCount} โหวต
            </motion.span>
          )}

          {/* Top Row: Faction Color Emblem + High-Contrast Large Name + Gold Score */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className={`flex shrink-0 items-center justify-center rounded-lg border font-black shadow ${
                  isCompact ? 'h-6 w-6 text-xs' : 'h-7 w-7 sm:h-8 sm:w-8 text-sm'
                } ${
                  isPoweredDown
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-500 grayscale'
                    : `border-white/25 ${col.bgClass} ${col.badgeTextClass}`
                }`}
              >
                {col.symbol}
              </span>
              <div className="min-w-0">
                <div
                  className={`truncate font-black leading-tight ${
                    isCompact
                      ? 'text-xs sm:text-[13px]'
                      : 'text-[13px] sm:text-sm'
                  } ${
                    isPoweredDown
                      ? 'text-zinc-400 line-through decoration-zinc-600'
                      : 'text-white'
                  }`}
                >
                  {player.name}
                </div>
                {!isCompact && (
                  <div
                    className={`truncate text-[10px] font-bold leading-tight ${
                      isPoweredDown ? 'text-zinc-500' : 'text-zinc-300'
                    }`}
                  >
                    {col.nameTh}
                  </div>
                )}
              </div>
            </div>

            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-black tabular-nums ${
                isPoweredDown
                  ? 'bg-zinc-800/80 text-zinc-400'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              ★{score}
              {!isCompact && `/${targetScore}`}
            </span>
          </div>

          {/* Bottom Row: 2-Sided Flipping Vote Card / Staggered Reveal / OUT Banner */}
          <div className="mt-1.5" style={{ perspective: '800px' }}>
            {roomStatus === 'dl_collusion' ? (
              isAlive ? (
                <motion.div
                  animate={{ rotateY: isLocked ? 0 : 180 }}
                  transition={{
                    type: 'spring',
                    stiffness: 260,
                    damping: 20,
                  }}
                  style={{ transformStyle: 'preserve-3d' }}
                  className="relative h-6 sm:h-7 w-full"
                >
                  {/* Front Face (0deg): Locked Vote Card */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                    className="absolute inset-0 flex items-center justify-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-amber-200"
                  >
                    <Lock className="h-3 w-3 shrink-0 text-emerald-400" />
                    <span className="truncate">ล็อกไพ่แล้ว</span>
                  </div>

                  {/* Back Face (180deg): Aiming Target */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                    className="absolute inset-0 flex items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950/80 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-zinc-300"
                  >
                    <Crosshair className="h-3 w-3 shrink-0 text-amber-400/80" />
                    <span className="truncate">เล็งเป้า...</span>
                  </div>
                </motion.div>
              ) : (
                <div className="flex h-6 sm:h-7 items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950/90 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-zinc-400">
                  <Skull className="h-3 w-3 shrink-0 text-zinc-500" />
                  <span className="truncate">OUT · ตกรอบแล้ว</span>
                </div>
              )
            ) : isRevealingVotes ? (
              /* Beat 1: Clockwise Staggered 3D Vote Card Flip */
              <motion.div
                key={`flip_${revealKey}_${player.id}`}
                initial={{ rotateY: 90, scale: 0.88, opacity: 0 }}
                animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                transition={{
                  delay: cardFlipDelay,
                  type: 'spring',
                  stiffness: 270,
                  damping: 19,
                }}
                className="space-y-1"
              >
                {revealedVote === 'AMBUSH' ? (
                  <div className="flex items-center justify-center gap-1 rounded-xl border border-rose-400 bg-rose-600/30 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-rose-200">
                    <ShieldAlert className="h-3 w-3 shrink-0 text-rose-300" />
                    <span className="truncate">AMBUSH!</span>
                  </div>
                ) : voteTargetPlayer && voteTargetColor ? (
                  <div className="flex items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950/90 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-white">
                    <span className="shrink-0 text-zinc-400">ยิง</span>
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[9px] font-black ${voteTargetColor.bgClass} ${voteTargetColor.badgeTextClass}`}
                    >
                      {voteTargetColor.symbol}
                    </span>
                    <span className="truncate">{voteTargetPlayer.name}</span>
                  </div>
                ) : (
                  <div className="rounded-xl bg-zinc-950/75 px-1.5 py-0.5 text-center text-[10px] font-black text-zinc-500">
                    {isAlive ? 'ไม่ได้โหวต' : 'OUT · ตกรอบก่อน'}
                  </div>
                )}

                {elimReason && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: impactBeatDelay, duration: 0.22 }}
                    className="truncate text-center text-[9px] sm:text-[10px] font-black text-rose-300"
                  >
                    OUT · {getEliminationReasonLabelTh(elimReason)}
                  </motion.div>
                )}
                {isPendingAmbusher && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: impactBeatDelay, duration: 0.22 }}
                    className="truncate text-center text-[9px] sm:text-[10px] font-black text-amber-300"
                  >
                    ⚡ รอด! เลือกเชือด
                  </motion.div>
                )}
              </motion.div>
            ) : (
              <div
                className={`flex h-6 sm:h-7 items-center justify-center gap-1 rounded-xl px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black ${
                  isAlive
                    ? 'bg-zinc-950/75 text-amber-200'
                    : 'border border-zinc-800 bg-zinc-950/90 text-zinc-400'
                }`}
              >
                {isAlive ? (
                  <>
                    <Sparkles className="h-3 w-3 shrink-0 text-amber-400" />
                    <span className="truncate">
                      {isShowdownLocked ? '🔒 ล็อกไพ่วัดใจ' : 'รอดชีวิต'}
                    </span>
                  </>
                ) : (
                  <>
                    <Skull className="h-3 w-3 shrink-0 text-zinc-500" />
                    <span className="truncate">OUT · ตกรอบแล้ว</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
