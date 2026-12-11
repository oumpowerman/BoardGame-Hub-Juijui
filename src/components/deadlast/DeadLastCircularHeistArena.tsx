import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  Crosshair,
  Crown,
  Lock,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  getDeadLastColorMeta,
  getDeadLastTargetScore,
} from '../../data/deadLastData';
import { getEliminationReasonLabelTh } from '../../utils/deadLastEngine';
import { computeDeadLastArenaLayout } from './deadLastArenaLayout';

interface DeadLastCircularHeistArenaProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  remainingSeconds: number | null;
}

interface SeatPosition {
  player: FirestorePlayer;
  index: number;
  xPct: number;
  yPct: number;
  svgX: number;
  svgY: number;
}

function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const DeadLastCircularHeistArena: React.FC<
  DeadLastCircularHeistArenaProps
> = ({ room, players, remainingSeconds }) => {
  const arenaRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(
    () => ({
      w: typeof window !== 'undefined' ? window.innerWidth : 1024,
      h: typeof window !== 'undefined' ? window.innerHeight : 768,
    })
  );

  useEffect(() => {
    const el = arenaRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setViewportSize((prev) =>
          prev.w === w && prev.h === h ? prev : { w, h }
        );
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const aliveSet = useMemo(
    () => new Set(room.dlAliveIds || []),
    [room.dlAliveIds]
  );
  const scores = room.dlScores || {};
  const targetScore = room.dlTargetScore || getDeadLastTargetScore(players.length);
  const centerPotCount = room.dlCenterPot?.length ?? 0;
  const lastVote = room.dlLastVoteResult;
  const showdown = room.dlShowdownResult;
  const roundSummary = room.dlRoundSummary;

  const isRevealingVotes =
    room.status === 'dl_vote_reveal' || room.status === 'dl_ambush_revenge';
  const revealKey = `${room.dlRoundNumber || 1}_${room.dlVoteTurnNumber || 1}_${room.status}`;

  const elimMap = useMemo(
    () =>
      new Map(
        (lastVote?.eliminated || []).map((e) => [e.playerId, e.reason])
      ),
    [lastVote?.eliminated]
  );

  const arenaLayout = useMemo(
    () =>
      computeDeadLastArenaLayout(
        players.length,
        viewportSize.w,
        viewportSize.h
      ),
    [players.length, viewportSize.w, viewportSize.h]
  );

  const seats = useMemo<SeatPosition[]>(
    () =>
      players.map((player, index) => {
        const c = arenaLayout.coords[index] || {
          index,
          xPct: 50,
          yPct: arenaLayout.centerYPct,
          svgX: 500,
          svgY: arenaLayout.centerSvgY,
        };
        return {
          player,
          index,
          xPct: c.xPct,
          yPct: c.yPct,
          svgX: c.svgX,
          svgY: c.svgY,
        };
      }),
    [players, arenaLayout]
  );

  const seatMap = useMemo(() => {
    const m = new Map<string, SeatPosition>();
    for (const s of seats) {
      m.set(s.player.id, s);
    }
    return m;
  }, [seats]);

  // Build staggered SVG Laser Targeting Beams from each voter to their voted target
  const laserBeams = useMemo(() => {
    if (!isRevealingVotes || !lastVote?.votes) return [];
    const beams: Array<{
      id: string;
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
      colorHex: string;
      isTargetHit: boolean;
      delay: number;
    }> = [];

    // Order beams clockwise by voter seat index for crisp theatrical choreography
    const entries = Object.entries(lastVote.votes).sort(([idA], [idB]) => {
      const idxA = seatMap.get(idA)?.index ?? 99;
      const idxB = seatMap.get(idB)?.index ?? 99;
      return idxA - idxB;
    });

    let beamOrder = 0;
    for (const [voterId, targetIdOrAmbush] of entries) {
      if (!targetIdOrAmbush || targetIdOrAmbush === 'AMBUSH') continue;
      const fromSeat = seatMap.get(voterId);
      const toSeat = seatMap.get(targetIdOrAmbush);
      if (!fromSeat || !toSeat) continue;
      const voterColor = getDeadLastColorMeta(fromSeat.player.dlColorId);
      const isTargetHit =
        lastVote.targetIds?.includes(targetIdOrAmbush) ?? false;

      beams.push({
        id: `beam_${revealKey}_${voterId}_${targetIdOrAmbush}`,
        fromX: fromSeat.svgX,
        fromY: fromSeat.svgY,
        toX: toSeat.svgX,
        toY: toSeat.svgY,
        colorHex: voterColor.hex,
        isTargetHit,
        delay: 0.36 + Math.min(beamOrder * 0.065, 0.48),
      });
      beamOrder += 1;
    }
    return beams;
  }, [isRevealingVotes, lastVote, seatMap, revealKey]);

  // Beat 3 timing: target lock & elimination impact right after lasers converge
  const impactBeatDelay = useMemo(() => {
    if (!isRevealingVotes) return 0;
    if (laserBeams.length === 0) return 0.45;
    const lastBeamDelay = laserBeams[laserBeams.length - 1].delay;
    return Number((lastBeamDelay + 0.3).toFixed(2));
  }, [isRevealingVotes, laserBeams]);

  const livingPlayers = players.filter((p) => aliveSet.has(p.id));
  const lockedVoteCount = livingPlayers.filter((p) =>
    Boolean(p.dlVoteTargetId)
  ).length;

  const isCompact = arenaLayout.isCompactSeat;

  return (
    <div
      ref={arenaRef}
      className="relative h-full w-full flex-1 overflow-hidden bg-[radial-gradient(circle_at_50%_54%,#1e172a_0%,#0f0c15_58%,#07060a_100%)] select-none"
    >
      {/* 1. Fullscreen SVG Heist Table Ring & Sequential Laser Crosshair Layer */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <filter id="laserGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation="4"
              floodColor="#F43F5E"
              floodOpacity="0.9"
            />
          </filter>
        </defs>

        {/* Outer Table Rim & Inner Vault Ring aligned dynamically to viewport */}
        <ellipse
          cx={500}
          cy={arenaLayout.centerSvgY}
          rx={arenaLayout.rxPct * 10}
          ry={arenaLayout.ryPct * 10}
          fill="none"
          stroke="rgba(245, 158, 11, 0.18)"
          strokeWidth={2}
          strokeDasharray="8 8"
        />
        <ellipse
          cx={500}
          cy={arenaLayout.centerSvgY}
          rx={arenaLayout.rxPct * 5.8}
          ry={arenaLayout.ryPct * 5.8}
          fill="rgba(20, 15, 29, 0.55)"
          stroke="rgba(245, 158, 11, 0.32)"
          strokeWidth={2}
        />

        {/* Beat 2: Sequential Animated Laser Targeting Beams */}
        <AnimatePresence>
          {laserBeams.map((beam) => (
            <g key={beam.id}>
              <motion.line
                x1={beam.fromX}
                y1={beam.fromY}
                initial={{ x2: beam.fromX, y2: beam.fromY, opacity: 0 }}
                animate={{ x2: beam.toX, y2: beam.toY, opacity: 0.92 }}
                exit={{ opacity: 0 }}
                transition={{
                  delay: beam.delay,
                  duration: 0.34,
                  ease: 'easeOut',
                }}
                stroke={beam.isTargetHit ? '#F43F5E' : beam.colorHex}
                strokeWidth={beam.isTargetHit ? 4.5 : 2.8}
                strokeDasharray={beam.isTargetHit ? undefined : '7 5'}
                filter={beam.isTargetHit ? 'url(#laserGlow)' : undefined}
              />
              <motion.ellipse
                initial={{
                  cx: beam.fromX,
                  cy: beam.fromY,
                  rx: 0,
                  ry: 0,
                  opacity: 0,
                }}
                animate={{
                  cx: beam.toX,
                  cy: beam.toY,
                  rx: beam.isTargetHit ? 6.5 : 4.5,
                  ry: beam.isTargetHit ? 8 : 5.5,
                  opacity: 1,
                }}
                exit={{ opacity: 0 }}
                transition={{
                  delay: beam.delay,
                  duration: 0.34,
                  ease: 'easeOut',
                }}
                fill={beam.isTargetHit ? '#F43F5E' : beam.colorHex}
              />
              {beam.isTargetHit && (
                <motion.ellipse
                  cx={beam.toX}
                  cy={beam.toY}
                  initial={{ rx: 4, ry: 5, opacity: 0 }}
                  animate={{ rx: [4, 24], ry: [5, 28], opacity: [0.9, 0] }}
                  transition={{
                    delay: beam.delay + 0.28,
                    duration: 0.55,
                    ease: 'easeOut',
                  }}
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth={2.5}
                />
              )}
            </g>
          ))}
        </AnimatePresence>
      </svg>

      {/* 2. Center Vault Core (Gold Bars Pot + Countdown Timer + Showdown Arena) */}
      <div
        style={{
          top: `${arenaLayout.centerYPct}%`,
          maxWidth: `${arenaLayout.vaultMaxWidthPx}px`,
        }}
        className="pointer-events-none absolute left-1/2 z-10 w-full -translate-x-1/2 -translate-y-1/2 px-2"
      >
        <motion.div
          layout
          className={`pointer-events-auto rounded-3xl border-2 border-amber-500/45 bg-gradient-to-b from-[#1a1524]/95 via-[#120f19]/95 to-[#0b0910]/95 text-center shadow-[0_20px_60px_rgba(0,0,0,0.85)] backdrop-blur-md ${
            isCompact ? 'p-2.5 sm:p-3.5' : 'p-3.5 sm:p-4'
          }`}
        >
          {room.status === 'dl_showdown' ? (
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-black tracking-wider text-amber-300 uppercase">
                <Swords className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">FINAL SHOWDOWN · ดวล 2 คนสุดท้าย</span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                {livingPlayers.map((p) => {
                  const col = getDeadLastColorMeta(p.dlColorId);
                  const locked = Boolean(p.dlShowdownChoice);
                  return (
                    <motion.div
                      key={p.id}
                      animate={{
                        scale: locked ? [1, 1.05, 1] : 1,
                      }}
                      transition={{ duration: 0.32 }}
                      className="rounded-2xl border-2 bg-zinc-900/90 p-2 sm:p-3"
                      style={{ borderColor: locked ? '#F59E0B' : col.hex }}
                    >
                      <div
                        className={`mx-auto flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl text-lg sm:text-xl font-black shadow ${col.bgClass} ${col.badgeTextClass}`}
                      >
                        {col.symbol}
                      </div>
                      <div className="mt-1 truncate text-xs sm:text-sm font-black text-white">
                        {p.name}
                      </div>
                      <div
                        className={`mt-0.5 text-[10px] sm:text-[11px] font-black ${
                          locked ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {locked ? '🔒 ล็อกไพ่แล้ว' : 'กำลังเลือก...'}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ) : room.status === 'dl_round_end' && showdown ? (
            <div className="space-y-2.5">
              <div className="text-[10px] sm:text-[11px] font-black tracking-widest text-amber-400 uppercase">
                ✨ ผลเปิดไพ่ FINAL SHOWDOWN ✨
              </div>
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                {[
                  {
                    p: players.find((x) => x.id === showdown.finalistAId),
                    choice: showdown.choiceA,
                  },
                  {
                    p: players.find((x) => x.id === showdown.finalistBId),
                    choice: showdown.choiceB,
                  },
                ].map(({ p, choice }, idx) => {
                  if (!p) return null;
                  const card = DEAD_LAST_SHOWDOWN_CARDS[choice];
                  const bars = showdown.payouts[p.id] || [];
                  const total = bars.reduce((s, v) => s + v, 0);
                  return (
                    <motion.div
                      key={p.id}
                      initial={{ rotateY: 90, opacity: 0, scale: 0.9 }}
                      animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                      transition={{
                        delay: 0.1 + idx * 0.14,
                        type: 'spring',
                        stiffness: 260,
                        damping: 20,
                      }}
                      className="rounded-2xl border border-amber-400/40 bg-zinc-900/90 p-2 sm:p-2.5"
                    >
                      <div className="truncate text-xs font-black text-white">
                        {p.name}
                      </div>
                      <div className="my-1 text-xl sm:text-2xl">{card.emoji}</div>
                      <div className="text-[11px] sm:text-xs font-black text-amber-300">
                        {card.nameTh}
                      </div>
                      <div className="mt-1 text-[11px] sm:text-xs font-black text-emerald-400 tabular-nums">
                        {bars.length > 0
                          ? `+${total} (${bars.join('+')})`
                          : 'ไม่ได้ทอง'}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
              <p className="text-[11px] sm:text-xs font-bold text-amber-100 leading-snug">
                {showdown.summaryTh}
              </p>
            </div>
          ) : room.status === 'dl_game_over' ? (
            <div className="space-y-1.5 py-1.5">
              <Crown className="mx-auto h-10 w-10 sm:h-12 sm:w-12 text-amber-400" />
              <div className="text-[10px] sm:text-[11px] font-black tracking-widest text-amber-300 uppercase">
                DEAD LAST GRAND CHAMPION
              </div>
              <div className="truncate text-lg sm:text-2xl font-black text-white">
                🏆 {room.dlWinnerName || 'แชมป์แผนปล้น'}
              </div>
              <div className="text-xs sm:text-sm font-black text-amber-300 tabular-nums">
                พิชิตทองคำรวม{' '}
                {room.dlWinnerId ? scores[room.dlWinnerId] ?? 0 : targetScore}{' '}
                แต้ม!
              </div>
            </div>
          ) : (
            /* Standard Collusion / Vote Reveal / Ambush Center Gold Vault */
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] sm:text-[11px] font-black text-amber-300 tabular-nums">
                  💰 กองทอง {centerPotCount} แท่ง
                </span>
                <span className="text-[10px] sm:text-[11px] font-bold text-zinc-400 tabular-nums">
                  ล็อก {lockedVoteCount}/{livingPlayers.length} คน
                </span>
              </div>

              {/* Staggered Animated Gold Bars Stack */}
              <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 py-0.5">
                {Array.from({ length: Math.min(centerPotCount, 8) }).map(
                  (_, idx) => (
                    <motion.div
                      key={`pot_bar_${room.dlRoundNumber || 1}_${idx}`}
                      initial={{ y: -18, opacity: 0, rotateY: 90 }}
                      animate={{ y: 0, opacity: 1, rotateY: 0 }}
                      transition={{
                        delay: idx * 0.055,
                        type: 'spring',
                        stiffness: 280,
                        damping: 20,
                      }}
                      className={`flex items-center justify-center rounded-xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 text-[11px] font-black text-zinc-950 shadow-[0_6px_16px_rgba(245,158,11,0.35)] ${
                        isCompact ? 'h-9 w-6' : 'h-11 w-7 sm:h-12 sm:w-8'
                      }`}
                    >
                      ?
                    </motion.div>
                  )
                )}
              </div>

              {/* Giant Pulsing Countdown or Delayed Reveal Summary */}
              {room.status === 'dl_collusion' ? (
                <div>
                  {remainingSeconds !== null ? (
                    <motion.div
                      animate={
                        remainingSeconds <= 10
                          ? { scale: [1, 1.08, 1] }
                          : { scale: 1 }
                      }
                      transition={{
                        duration: 0.6,
                        repeat: remainingSeconds <= 10 ? Infinity : 0,
                      }}
                      className={`font-mono font-black tracking-tight tabular-nums ${
                        isCompact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
                      } ${
                        remainingSeconds <= 10
                          ? 'text-rose-400'
                          : remainingSeconds <= 30
                          ? 'text-amber-300'
                          : 'text-white'
                      }`}
                    >
                      {formatTimer(remainingSeconds)}
                    </motion.div>
                  ) : (
                    <div className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-black text-amber-300">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">ส่งสายตาสมคบคิด · ไม่จำกัดเวลา</span>
                    </div>
                  )}
                </div>
              ) : (
                <motion.p
                  key={`summary_${revealKey}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: isRevealingVotes ? Math.max(0.25, impactBeatDelay - 0.1) : 0.1,
                    duration: 0.25,
                  }}
                  className="text-[11px] sm:text-xs font-extrabold text-amber-100 leading-snug line-clamp-3"
                >
                  {lastVote?.summaryTh ||
                    roundSummary?.summaryTh ||
                    room.dlLastEvent?.summaryTh}
                </motion.p>
              )}
            </div>
          )}
        </motion.div>
      </div>

      {/* 3. Circular Player Seats (Static positioning wrapper + inner motion layer for zero CSS/Motion conflict) */}
      {seats.map((seat) => {
        const p = seat.player;
        const col = getDeadLastColorMeta(p.dlColorId);
        const isAlive = aliveSet.has(p.id);
        const isLocked = Boolean(p.dlVoteTargetId);
        const revealedVote = lastVote?.votes?.[p.id];
        const voteTargetPlayer =
          revealedVote && revealedVote !== 'AMBUSH'
            ? players.find((x) => x.id === revealedVote)
            : undefined;
        const voteTargetColor = voteTargetPlayer
          ? getDeadLastColorMeta(voteTargetPlayer.dlColorId)
          : undefined;
        const tallyCount = lastVote?.tally?.[p.id] ?? 0;
        const isTarget = lastVote?.targetIds?.includes(p.id) ?? false;
        const elimReason = elimMap.get(p.id);
        const isPendingAmbusher = (room.dlPendingAmbushers || []).some(
          (a) => a.ambusherId === p.id
        );
        const score = scores[p.id] ?? 0;
        const cardFlipDelay = Math.min(seat.index * 0.055, 0.36);

        return (
          <div
            key={p.id}
            style={{
              left: `${seat.xPct}%`,
              top: `${seat.yPct}%`,
              width: `${arenaLayout.seatWidthPx}px`,
            }}
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
          >
            <motion.div
              key={`${p.id}_${isRevealingVotes && isTarget ? revealKey : 'idle'}`}
              initial={{ scale: 0.84, opacity: 0 }}
              animate={{
                scale: isTarget && isRevealingVotes ? 1.06 : 1,
                opacity: !isAlive && !elimReason ? 0.52 : 1,
                x:
                  isTarget && isRevealingVotes
                    ? [0, -5, 5, -3, 3, 0]
                    : 0,
              }}
              transition={{
                scale: {
                  delay: isTarget && isRevealingVotes ? impactBeatDelay : 0,
                  type: 'spring',
                  stiffness: 280,
                  damping: 20,
                },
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
                className={`relative rounded-2xl border-2 shadow-2xl backdrop-blur-md ${
                  isCompact ? 'p-1.5 sm:p-2' : 'p-2 sm:p-2.5'
                } ${
                  isPendingAmbusher
                    ? 'border-rose-400 bg-rose-950/90 ring-2 ring-rose-400/60'
                    : isRevealingVotes && isTarget
                    ? 'border-rose-500 bg-rose-950/85'
                    : elimReason
                    ? 'border-rose-700/80 bg-zinc-950/90'
                    : isLocked && room.status === 'dl_collusion'
                    ? 'border-amber-400 bg-zinc-900/95 ring-1 ring-amber-400/40'
                    : 'border-zinc-700/80 bg-zinc-900/90'
                }`}
              >
                {/* Beat 3: Vote Tally Badge on Revealed Target */}
                {isRevealingVotes && tallyCount > 0 && (
                  <motion.span
                    key={`tally_${revealKey}_${p.id}`}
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

                {/* Top Row: Color Emblem + Name + Gold Score */}
                <div className="flex items-center justify-between gap-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`flex shrink-0 items-center justify-center rounded-lg border border-white/20 font-black shadow ${
                        isCompact ? 'h-6 w-6 text-xs' : 'h-7 w-7 text-sm'
                      } ${col.bgClass} ${col.badgeTextClass}`}
                    >
                      {col.symbol}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] sm:text-xs font-black text-white leading-tight">
                        {p.name}
                      </div>
                      {!isCompact && (
                        <div className="truncate text-[10px] font-bold text-zinc-400 leading-tight">
                          {col.nameTh}
                        </div>
                      )}
                    </div>
                  </div>

                  <span className="shrink-0 rounded-md bg-amber-500/20 px-1 sm:px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-black text-amber-300 tabular-nums">
                    ★{score}
                    {!isCompact && `/${targetScore}`}
                  </span>
                </div>

                {/* Bottom Row: True 2-Sided 3D Flipping Vote Card / Staggered Reveal */}
                <div className="mt-1.5" style={{ perspective: '800px' }}>
                  {room.status === 'dl_collusion' ? (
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
                      <div className="flex h-6 sm:h-7 items-center justify-center gap-1 rounded-xl bg-zinc-950/80 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-zinc-500">
                        <Skull className="h-3 w-3 shrink-0" />
                        <span className="truncate">ตกรอบแล้ว</span>
                      </div>
                    )
                  ) : isRevealingVotes ? (
                    /* Beat 1: Clockwise Staggered 3D Vote Card Flip */
                    <motion.div
                      key={`flip_${revealKey}_${p.id}`}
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
                          <span className="truncate">
                            {voteTargetPlayer.name}
                          </span>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-zinc-950/70 px-1.5 py-0.5 text-center text-[10px] font-bold text-zinc-500">
                          {isAlive ? 'ไม่ได้โหวต' : 'ตกรอบก่อน'}
                        </div>
                      )}

                      {elimReason && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: impactBeatDelay, duration: 0.22 }}
                          className="truncate text-center text-[9px] sm:text-[10px] font-black text-rose-300"
                        >
                          💥 {getEliminationReasonLabelTh(elimReason)}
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
                    <div className="flex h-6 sm:h-7 items-center justify-center gap-1 rounded-xl bg-zinc-950/70 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-amber-200">
                      {isAlive ? (
                        <>
                          <Sparkles className="h-3 w-3 shrink-0 text-amber-400" />
                          <span className="truncate">รอดชีวิต</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-zinc-500" />
                          <span className="truncate">รอรอบใหม่</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
};
