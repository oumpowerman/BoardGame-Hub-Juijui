import React, { useMemo } from 'react';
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
} from '../../data/deadLastData';
import { getEliminationReasonLabelTh } from '../../utils/deadLastEngine';

interface DeadLastCircularHeistArenaProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  remainingSeconds: number | null;
}

interface SeatPosition {
  player: FirestorePlayer;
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

const ARENA_CENTER_Y_PCT = 55.5;
const ARENA_CENTER_SVG_Y = ARENA_CENTER_Y_PCT * 10;

export const DeadLastCircularHeistArena: React.FC<
  DeadLastCircularHeistArenaProps
> = ({ room, players, remainingSeconds }) => {
  const aliveSet = useMemo(
    () => new Set(room.dlAliveIds || []),
    [room.dlAliveIds]
  );
  const scores = room.dlScores || {};
  const targetScore = room.dlTargetScore || 25;
  const centerPotCount = room.dlCenterPot?.length ?? 0;
  const lastVote = room.dlLastVoteResult;
  const showdown = room.dlShowdownResult;
  const roundSummary = room.dlRoundSummary;

  const isRevealingVotes =
    room.status === 'dl_vote_reveal' || room.status === 'dl_ambush_revenge';

  const elimMap = useMemo(
    () =>
      new Map(
        (lastVote?.eliminated || []).map((e) => [e.playerId, e.reason])
      ),
    [lastVote?.eliminated]
  );

  // Arrange 4–12 players around an elliptical heist table with safe top HUD clearance
  const seats = useMemo<SeatPosition[]>(() => {
    const count = Math.max(players.length, 1);
    const rxPct = count >= 9 ? 40.5 : 37.5;
    const ryPct = count >= 9 ? 33.5 : 32;

    return players.map((player, index) => {
      // Start at top (-90 deg) and go clockwise
      const angleRad = ((index / count) * 360 - 90) * (Math.PI / 180);
      const xPct = 50 + rxPct * Math.cos(angleRad);
      const yPct = ARENA_CENTER_Y_PCT + ryPct * Math.sin(angleRad);
      return {
        player,
        xPct,
        yPct,
        svgX: xPct * 10,
        svgY: yPct * 10,
      };
    });
  }, [players]);

  const seatMap = useMemo(() => {
    const m = new Map<string, SeatPosition>();
    for (const s of seats) {
      m.set(s.player.id, s);
    }
    return m;
  }, [seats]);

  // Build SVG Laser Targeting Beams from each voter to their voted target during Vote Reveal / Ambush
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
    }> = [];

    for (const [voterId, targetIdOrAmbush] of Object.entries(lastVote.votes)) {
      if (!targetIdOrAmbush || targetIdOrAmbush === 'AMBUSH') continue;
      const fromSeat = seatMap.get(voterId);
      const toSeat = seatMap.get(targetIdOrAmbush);
      if (!fromSeat || !toSeat) continue;
      const voterColor = getDeadLastColorMeta(fromSeat.player.dlColorId);
      const isTargetHit =
        lastVote.targetIds?.includes(targetIdOrAmbush) ?? false;

      beams.push({
        id: `beam_${voterId}_${targetIdOrAmbush}`,
        fromX: fromSeat.svgX,
        fromY: fromSeat.svgY,
        toX: toSeat.svgX,
        toY: toSeat.svgY,
        colorHex: voterColor.hex,
        isTargetHit,
      });
    }
    return beams;
  }, [isRevealingVotes, lastVote, seatMap]);

  const livingPlayers = players.filter((p) => aliveSet.has(p.id));
  const lockedVoteCount = livingPlayers.filter((p) =>
    Boolean(p.dlVoteTargetId)
  ).length;

  return (
    <div className="relative h-full w-full flex-1 overflow-hidden bg-[radial-gradient(circle_at_50%_55.5%,#1e172a_0%,#0f0c15_58%,#07060a_100%)] select-none">
      {/* 1. Fullscreen SVG Heist Table Ring & Laser Crosshair Targeting Layer */}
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

        {/* Outer Table Rim & Inner Vault Ring */}
        <ellipse
          cx={500}
          cy={ARENA_CENTER_SVG_Y}
          rx={405}
          ry={340}
          fill="none"
          stroke="rgba(245, 158, 11, 0.16)"
          strokeWidth={2}
          strokeDasharray="8 8"
        />
        <ellipse
          cx={500}
          cy={ARENA_CENTER_SVG_Y}
          rx={235}
          ry={195}
          fill="rgba(20, 15, 29, 0.55)"
          stroke="rgba(245, 158, 11, 0.32)"
          strokeWidth={2}
        />

        {/* Animated Laser Targeting Beams during Vote Reveal */}
        <AnimatePresence>
          {laserBeams.map((beam) => (
            <g key={beam.id}>
              <motion.line
                x1={beam.fromX}
                y1={beam.fromY}
                initial={{ x2: beam.fromX, y2: beam.fromY, opacity: 0 }}
                animate={{ x2: beam.toX, y2: beam.toY, opacity: 0.9 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.42, ease: 'easeOut' }}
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
                  rx: 5.5,
                  ry: 7,
                  opacity: 1,
                }}
                transition={{ duration: 0.42, ease: 'easeOut' }}
                fill={beam.isTargetHit ? '#F43F5E' : beam.colorHex}
              />
            </g>
          ))}
        </AnimatePresence>
      </svg>

      {/* 2. Center Vault Core (Gold Bars Pot + Countdown Timer + Showdown Arena) */}
      <div className="pointer-events-none absolute top-[55.5%] left-1/2 z-10 w-full max-w-md -translate-x-1/2 -translate-y-1/2 px-4">
        <motion.div
          layout
          className="pointer-events-auto rounded-3xl border-2 border-amber-500/45 bg-gradient-to-b from-[#1a1524]/95 via-[#120f19]/95 to-[#0b0910]/95 p-4 text-center shadow-[0_20px_60px_rgba(0,0,0,0.85)] backdrop-blur-md"
        >
          {room.status === 'dl_showdown' ? (
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-0.5 text-[11px] font-black tracking-widest text-amber-300 uppercase">
                <Swords className="h-3.5 w-3.5" />
                <span>FINAL SHOWDOWN · ดวลวัดใจ 2 คนสุดท้าย</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {livingPlayers.map((p) => {
                  const col = getDeadLastColorMeta(p.dlColorId);
                  const locked = Boolean(p.dlShowdownChoice);
                  return (
                    <motion.div
                      key={p.id}
                      animate={{
                        scale: locked ? [1, 1.04, 1] : 1,
                      }}
                      className="rounded-2xl border-2 bg-zinc-900/90 p-3"
                      style={{ borderColor: locked ? '#F59E0B' : col.hex }}
                    >
                      <div
                        className={`mx-auto flex h-11 w-11 items-center justify-center rounded-xl text-xl font-black shadow ${col.bgClass} ${col.badgeTextClass}`}
                      >
                        {col.symbol}
                      </div>
                      <div className="mt-1.5 truncate text-sm font-black text-white">
                        {p.name}
                      </div>
                      <div
                        className={`mt-1 text-[11px] font-black ${
                          locked ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {locked ? '🔒 ล็อกไพ่วัดใจแล้ว' : 'กำลังเลือกไพ่...'}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ) : room.status === 'dl_round_end' && showdown ? (
            <div className="space-y-3">
              <div className="text-[11px] font-black tracking-widest text-amber-400 uppercase">
                ✨ ผลเปิดไพ่ FINAL SHOWDOWN ✨
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    p: players.find((x) => x.id === showdown.finalistAId),
                    choice: showdown.choiceA,
                  },
                  {
                    p: players.find((x) => x.id === showdown.finalistBId),
                    choice: showdown.choiceB,
                  },
                ].map(({ p, choice }) => {
                  if (!p) return null;
                  const card = DEAD_LAST_SHOWDOWN_CARDS[choice];
                  const bars = showdown.payouts[p.id] || [];
                  const total = bars.reduce((s, v) => s + v, 0);
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-amber-400/40 bg-zinc-900/90 p-2.5"
                    >
                      <div className="truncate text-xs font-black text-white">
                        {p.name}
                      </div>
                      <div className="my-1 text-2xl">{card.emoji}</div>
                      <div className="text-xs font-black text-amber-300">
                        {card.nameTh}
                      </div>
                      <div className="mt-1 text-xs font-black text-emerald-400 tabular-nums">
                        {bars.length > 0
                          ? `+${total} (${bars.join('+')})`
                          : 'ไม่ได้ทอง'}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs font-bold text-amber-100">
                {showdown.summaryTh}
              </p>
            </div>
          ) : room.status === 'dl_game_over' ? (
            <div className="space-y-2 py-2">
              <Crown className="mx-auto h-12 w-12 text-amber-400" />
              <div className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
                DEAD LAST GRAND CHAMPION
              </div>
              <div className="text-2xl font-black text-white">
                🏆 {room.dlWinnerName || 'แชมป์แผนปล้น'}
              </div>
              <div className="text-sm font-black text-amber-300 tabular-nums">
                พิชิตทองคำรวม{' '}
                {room.dlWinnerId ? scores[room.dlWinnerId] ?? 0 : targetScore}{' '}
                แต้ม!
              </div>
            </div>
          ) : (
            /* Standard Collusion / Vote Reveal / Ambush Center Gold Vault */
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-black text-amber-300 tabular-nums">
                  💰 กองทองกลางโต๊ะ {centerPotCount} แท่ง
                </span>
                <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
                  ล็อกโหวต {lockedVoteCount}/{livingPlayers.length} คน
                </span>
              </div>

              {/* 3D Animated Gold Bars Stack */}
              <div className="flex items-center justify-center gap-1.5 py-1">
                {Array.from({ length: Math.min(centerPotCount, 8) }).map(
                  (_, idx) => (
                    <motion.div
                      key={`pot_bar_${idx}`}
                      initial={{ y: -16, opacity: 0, rotate: -6 }}
                      animate={{ y: 0, opacity: 1, rotate: 0 }}
                      transition={{
                        delay: idx * 0.05,
                        type: 'spring',
                        stiffness: 280,
                      }}
                      className="flex h-12 w-8 items-center justify-center rounded-xl border-2 border-amber-200/90 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 text-xs font-black text-zinc-950 shadow-[0_6px_16px_rgba(245,158,11,0.35)]"
                    >
                      ?
                    </motion.div>
                  )
                )}
              </div>

              {/* Giant Pulsing Countdown or Phase Summary */}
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
                      className={`font-mono text-3xl font-black tracking-tight tabular-nums sm:text-4xl ${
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
                    <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300">
                      <Clock className="h-4 w-4" />
                      <span>ส่งสายตาสมคบคิด · ไม่จำกัดเวลา</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs font-extrabold text-amber-100 sm:text-sm">
                  {lastVote?.summaryTh ||
                    roundSummary?.summaryTh ||
                    room.dlLastEvent?.summaryTh}
                </p>
              )}
            </div>
          )}
        </motion.div>
      </div>

      {/* 3. Circular Player Seats with True 2-Sided 3D Card Flip & Target Lock Ring */}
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

        return (
          <motion.div
            key={p.id}
            layout
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{
              scale: isTarget && isRevealingVotes ? 1.06 : 1,
              opacity: !isAlive && !elimReason ? 0.52 : 1,
            }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            style={{
              left: `${seat.xPct}%`,
              top: `${seat.yPct}%`,
            }}
            className="absolute z-10 w-36 -translate-x-1/2 -translate-y-1/2 sm:w-44"
          >
            {/* True Circular Crosshair Pulse Ring on Highest-Voted Target */}
            {isRevealingVotes && isTarget && (
              <motion.div
                initial={{ scale: 0.9, opacity: 0.9 }}
                animate={{ scale: 1.28, opacity: 0 }}
                transition={{
                  duration: 1.35,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                className="pointer-events-none absolute -inset-2 rounded-3xl border-2 border-rose-500"
              />
            )}

            <div
              className={`relative rounded-2xl border-2 p-2.5 shadow-2xl backdrop-blur-md ${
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
              {/* Vote Tally Badge on Revealed Target */}
              {isRevealingVotes && tallyCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-2.5 -right-2 rounded-full border border-rose-200 bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white shadow-lg tabular-nums"
                >
                  🎯 {tallyCount} โหวต
                </motion.span>
              )}

              {/* Top Row: Color Emblem + Name + Gold Score */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-white/20 text-sm font-black shadow ${col.bgClass} ${col.badgeTextClass}`}
                  >
                    {col.symbol}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-white">
                      {p.name}
                    </div>
                    <div className="truncate text-[10px] font-bold text-zinc-400">
                      {col.nameTh}
                    </div>
                  </div>
                </div>

                <span className="shrink-0 rounded-lg bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] font-black text-amber-300 tabular-nums">
                  ★{score}/{targetScore}
                </span>
              </div>

              {/* Bottom Row: True 2-Sided 3D Flipping Vote Card / Status */}
              <div className="mt-2" style={{ perspective: '800px' }}>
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
                      className="relative h-7 w-full"
                    >
                      {/* Front Face (0deg): Locked Vote Card */}
                      <div
                        style={{
                          backfaceVisibility: 'hidden',
                          WebkitBackfaceVisibility: 'hidden',
                        }}
                        className="absolute inset-0 flex items-center justify-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/20 px-2 py-1 text-[11px] font-black text-amber-200"
                      >
                        <Lock className="h-3 w-3 shrink-0 text-emerald-400" />
                        <span className="truncate">ล็อกไพ่แล้ว</span>
                      </div>

                      {/* Back Face (180deg): Aiming Target (Never Mirrored) */}
                      <div
                        style={{
                          backfaceVisibility: 'hidden',
                          WebkitBackfaceVisibility: 'hidden',
                          transform: 'rotateY(180deg)',
                        }}
                        className="absolute inset-0 flex items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950/80 px-2 py-1 text-[11px] font-black text-zinc-300"
                      >
                        <Crosshair className="h-3 w-3 shrink-0 text-amber-400/80" />
                        <span className="truncate">กำลังเล็งเป้า...</span>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="flex h-7 items-center justify-center gap-1 rounded-xl bg-zinc-950/80 px-2 py-1 text-[11px] font-bold text-zinc-500">
                      <Skull className="h-3 w-3 shrink-0" />
                      <span className="truncate">ตกรอบนี้แล้ว</span>
                    </div>
                  )
                ) : isRevealingVotes ? (
                  <motion.div
                    key={`flip_${room.dlVoteTurnNumber}_${p.id}`}
                    initial={{ rotateY: 90, scale: 0.85, opacity: 0 }}
                    animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                    transition={{
                      type: 'spring',
                      stiffness: 260,
                      damping: 18,
                    }}
                    className="space-y-1"
                  >
                    {revealedVote === 'AMBUSH' ? (
                      <div className="flex items-center justify-center gap-1 rounded-xl border border-rose-400 bg-rose-600/30 px-2 py-1 text-[11px] font-black text-rose-200">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                        <span className="truncate">เปิดไพ่ AMBUSH!</span>
                      </div>
                    ) : voteTargetPlayer && voteTargetColor ? (
                      <div className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950/90 px-2 py-1 text-[11px] font-black text-white">
                        <span className="shrink-0 text-zinc-400">ยิง</span>
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[10px] font-black ${voteTargetColor.bgClass} ${voteTargetColor.badgeTextClass}`}
                        >
                          {voteTargetColor.symbol}
                        </span>
                        <span className="truncate">
                          {voteTargetPlayer.name}
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-zinc-950/70 px-2 py-1 text-center text-[10px] font-bold text-zinc-500">
                        {isAlive ? 'ไม่ได้โหวต' : 'ตกรอบก่อนหน้า'}
                      </div>
                    )}

                    {elimReason && (
                      <div className="truncate text-center text-[10px] font-black text-rose-300">
                        💥 {getEliminationReasonLabelTh(elimReason)}
                      </div>
                    )}
                    {isPendingAmbusher && (
                      <div className="truncate text-center text-[10px] font-black text-amber-300">
                        ⚡ รอดตาย! เลือกเชือด
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <div className="flex h-7 items-center justify-center gap-1 rounded-xl bg-zinc-950/70 px-2 py-1 text-[11px] font-bold text-amber-200">
                    {isAlive ? (
                      <>
                        <Sparkles className="h-3 w-3 shrink-0 text-amber-400" />
                        <span className="truncate">รอดชีวิต</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-zinc-500" />
                        <span className="truncate">รอเริ่มรอบใหม่</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};
