import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  FastForward,
  Hand,
  Play,
  QrCode,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { getCheeseThiefRoleDetails } from '../inperson/phases/phaseUtils';
import {
  CheeseThiefFamilyInterrogationBox,
  CheeseThiefFamilyPenaltyCard,
  CheeseThiefNightDecoyRhythmBar,
  getPlayerFamilyFunTitle,
} from './CheeseThiefFamilyAndCutscenes';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

interface CheeseThiefCircularArenaProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  hourSecondsLeft: number;
  debateSecondsLeft: number;
  isLoading: boolean;
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onGrabCheese: () => void;
  onPlayAgain: () => void;
  onOpenScoreModal: () => void;
  onForceAdvancePhase?: () => void;
}

interface CircularSeatNode {
  player: FirestorePlayer;
  seatXPct: number;
  seatYPct: number;
  cupXPct: number;
  cupYPct: number;
  svgSeatX: number;
  svgSeatY: number;
}

export const CheeseThiefCircularArena: React.FC<
  CheeseThiefCircularArenaProps
> = ({
  room,
  players,
  debateSecondsLeft,
  isLoading,
  onStartGame,
  onOpenShareModal,
  onGrabCheese,
  onPlayAgain,
  onOpenScoreModal,
  onForceAdvancePhase,
}) => {
  const currentHour = room.nightHour || 1;
  const stolenHour = room.stolenHour || 0;
  const roundNumber = room.ctRoundNumber || 1;
  const scoresMap = room.ctScores || {};
  const roundScoresMap = room.ctRoundScores || {};

  const cheesePlateState: 'safe' | 'stealing_now' | 'stolen_gone' =
    useMemo(() => {
      if (stolenHour <= 0 || currentHour < stolenHour) return 'safe';
      if (currentHour === stolenHour) return 'stealing_now';
      return 'stolen_gone';
    }, [currentHour, stolenHour]);

  // Arrange 4-8 players in a ring around the central cheese plate & 1-6 AM clock dial
  const seats = useMemo<CircularSeatNode[]>(() => {
    const count = Math.max(players.length, 1);
    const seatRx = 40;
    const seatRy = 37;
    const cupRx = 23.5;
    const cupRy = 21.5;

    return players.map((player, idx) => {
      const angleRad = ((idx / count) * 360 - 90) * (Math.PI / 180);
      const seatXPct = 50 + seatRx * Math.cos(angleRad);
      const seatYPct = 53 + seatRy * Math.sin(angleRad);
      const cupXPct = 50 + cupRx * Math.cos(angleRad);
      const cupYPct = 53 + cupRy * Math.sin(angleRad);
      return {
        player,
        seatXPct,
        seatYPct,
        cupXPct,
        cupYPct,
        svgSeatX: seatXPct * 10,
        svgSeatY: seatYPct * 10,
      };
    });
  }, [players]);

  const seatMap = useMemo(() => {
    const map = new Map<string, CircularSeatNode>();
    for (const s of seats) {
      map.set(s.player.id, s);
    }
    return map;
  }, [seats]);

  // Build SVG Detective Spotlight Beams during Morning Voting & Game Over Verdict
  const spotlightBeams = useMemo(() => {
    if (room.status !== 'voting' && room.status !== 'game_over') return [];
    const list: Array<{
      id: string;
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
      isAccusedHit: boolean;
    }> = [];

    for (const voter of players) {
      if (!voter.voteTargetId) continue;
      const fromSeat = seatMap.get(voter.id);
      const toSeat = seatMap.get(voter.voteTargetId);
      if (!fromSeat || !toSeat) continue;
      list.push({
        id: `spot_${voter.id}_${voter.voteTargetId}`,
        fromX: fromSeat.svgSeatX,
        fromY: fromSeat.svgSeatY,
        toX: toSeat.svgSeatX,
        toY: toSeat.svgSeatY,
        isAccusedHit: room.accusedPlayerId === voter.voteTargetId,
      });
    }
    return list;
  }, [room.status, room.accusedPlayerId, players, seatMap]);

  const voteCounts = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const p of players) {
      if (p.voteTargetId) {
        tally[p.voteTargetId] = (tally[p.voteTargetId] || 0) + 1;
      }
    }
    return tally;
  }, [players]);

  const playerJoinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?game=cheese-thief&room=${room.roomCode}`
      : '';
  const qrImageUrl = playerJoinUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
        playerJoinUrl
      )}`
    : '';

  return (
    <div className="relative h-full w-full flex-1 overflow-hidden bg-[radial-gradient(circle_at_50%_53%,#3a2416_0%,#1c1326_58%,#0b0914_100%)] select-none">
      {/* 1. Fullscreen SVG Midnight Clock Dial, Wooden Table Ring & Detective Spotlights */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <filter
            id="spotlightGlow"
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
          >
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation="4"
              floodColor="#FDE047"
              floodOpacity="0.9"
            />
          </filter>
        </defs>

        {/* Outer Table Ring & Inner Clock Ring */}
        <ellipse
          cx={500}
          cy={530}
          rx={420}
          ry={385}
          fill="none"
          stroke="rgba(251, 191, 36, 0.2)"
          strokeWidth={2}
          strokeDasharray="10 8"
        />
        <ellipse
          cx={500}
          cy={530}
          rx={255}
          ry={230}
          fill="rgba(15, 12, 24, 0.45)"
          stroke="rgba(251, 191, 36, 0.45)"
          strokeWidth={2.5}
        />

        {/* 1:00 to 6:00 AM Clock Dial Markers around the Center Cheese Plate */}
        {[1, 2, 3, 4, 5, 6].map((h) => {
          const deg = (h - 1) * 60 - 60;
          const rad = (deg * Math.PI) / 180;
          const cx = 500 + 255 * Math.cos(rad);
          const cy = 530 + 230 * Math.sin(rad);
          const isCurrentHour =
            room.status === 'night_phases' && currentHour === h;

          return (
            <g key={`clock_marker_${h}`}>
              {isCurrentHour && (
                <motion.circle
                  cx={cx}
                  cy={cy}
                  initial={{ r: 18, opacity: 0.9 }}
                  animate={{ r: 34, opacity: 0 }}
                  transition={{
                    duration: 1.3,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth={3}
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isCurrentHour ? 20 : 15}
                fill={isCurrentHour ? '#FACC15' : '#1E1B2E'}
                stroke={isCurrentHour ? '#FEF08A' : '#F59E0B'}
                strokeWidth={2}
              />
              <text
                x={cx}
                y={cy + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={isCurrentHour ? 11.5 : 10}
                fontWeight="900"
                fill={isCurrentHour ? '#1E1B2E' : '#FDE68A'}
              >
                ตี {h}
              </text>
            </g>
          );
        })}

        {/* Animated SVG Detective Spotlight Beams during Morning Voting & Verdict */}
        <AnimatePresence>
          {spotlightBeams.map((beam) => (
            <g key={beam.id}>
              <motion.line
                x1={beam.fromX}
                y1={beam.fromY}
                initial={{ x2: beam.fromX, y2: beam.fromY, opacity: 0 }}
                animate={{ x2: beam.toX, y2: beam.toY, opacity: 0.88 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
                stroke={beam.isAccusedHit ? '#F43F5E' : '#FACC15'}
                strokeWidth={beam.isAccusedHit ? 4.5 : 3}
                strokeDasharray={beam.isAccusedHit ? undefined : '8 5'}
                filter="url(#spotlightGlow)"
              />
            </g>
          ))}
        </AnimatePresence>
      </svg>

      {/* 2. Sliding 3D Dice Cups (เลื่อนถ้วยลูกเต๋ามาวางล้อมจานชีสกลางโต๊ะ) */}
      {seats.map((s) => {
        const hasRolled = (s.player.diceHour || 0) > 0;
        const showCup =
          room.status === 'dice_roll' ||
          room.status === 'night_phases' ||
          room.status === 'follower_phase' ||
          room.status === 'voting' ||
          room.status === 'game_over';

        if (!showCup) return null;

        return (
          <motion.div
            key={`cup_${s.player.id}`}
            initial={{
              left: `${s.seatXPct}%`,
              top: `${s.seatYPct}%`,
              scale: 0.5,
              opacity: 0,
            }}
            animate={{
              left: hasRolled ? `${s.cupXPct}%` : `${s.seatXPct}%`,
              top: hasRolled ? `${s.cupYPct}%` : `${s.seatYPct}%`,
              scale: hasRolled ? 1 : 0.75,
              opacity: hasRolled ? 1 : 0.35,
            }}
            transition={{ type: 'spring', stiffness: 180, damping: 18 }}
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
          >
            <div className="flex flex-col items-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-300/80 bg-gradient-to-b from-amber-500 to-amber-800 text-lg shadow-xl">
                {room.status === 'game_over' ? (
                  <span className="font-mono text-xs font-black text-white">
                    🎲{s.player.diceHour || '?'}
                  </span>
                ) : (
                  <span>🥤</span>
                )}
              </div>
            </div>
          </motion.div>
        );
      })}

      {/* 3. Center Cheese Plate Pedestal & Interactive Family Activities Core */}
      <div className="pointer-events-none absolute top-[53%] left-1/2 z-20 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 px-4">
        <div className="pointer-events-auto">
          <AnimatePresence mode="wait">
            {/* PHASE 1: LOBBY ON CIRCULAR TABLE */}
            {room.status === 'lobby' && (
              <motion.div
                key="ct_center_lobby"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="rounded-3xl border-2 border-amber-400/60 bg-slate-950/90 p-5 text-center shadow-2xl backdrop-blur-md"
              >
                <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
                  {qrImageUrl && (
                    <div className="shrink-0 rounded-2xl bg-white p-2 shadow">
                      <img
                        src={qrImageUrl}
                        alt="QR เข้าโต๊ะชีสหนูอยู่ไหน"
                        referrerPolicy="no-referrer"
                        className="h-24 w-24 object-contain"
                      />
                    </div>
                  )}
                  <div className="space-y-1.5 text-center sm:text-left">
                    <div className="text-xs font-black text-amber-300">
                      🧀 โต๊ะกลมจานชีส iPad · #{room.roomCode} ({players.length}
                      /8 คน)
                    </div>
                    <h3 className="text-lg font-black text-white sm:text-xl">
                      สแกน QR ด้วยมือถือเพื่อรับบทบาทและถ้วยลูกเต๋า
                    </h3>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:justify-start">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={onStartGame}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>เริ่มเกมรอบที่ {roundNumber}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenShareModal}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/15"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>ขยาย QR</span>
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* PHASE 2: ROLE DEAL & DICE ROLL */}
            {(room.status === 'role_deal' || room.status === 'dice_roll') && (
              <motion.div
                key="ct_center_prep"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="flex flex-col items-center gap-3 rounded-3xl border-2 border-amber-400/55 bg-slate-950/90 p-5 text-center shadow-2xl backdrop-blur-md"
              >
                <div className="flex h-28 w-28 items-center justify-center rounded-full border-6 border-amber-400 bg-gradient-to-b from-amber-100 to-amber-300 shadow-2xl">
                  <motion.span
                    animate={{ y: [0, -8, 0], rotate: [-4, 4, -4] }}
                    transition={{ duration: 1.6, repeat: Infinity }}
                    className="text-6xl"
                  >
                    🧀
                  </motion.span>
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-black text-amber-300">
                    {room.status === 'role_deal'
                      ? 'STEP 2 · เปิดดูการ์ดบทบาทลับในมือถือ'
                      : 'STEP 3 · เขย่าถ้วยลูกเต๋าในมือถือแล้วเลื่อนมาวางรอบจานชีส!'}
                  </div>
                  <h3 className="text-lg font-black text-white">
                    {room.status === 'role_deal'
                      ? `ยืนยันบทบาทแล้ว ${
                          players.filter((p) => p.roleAcknowledged).length
                        }/${players.length} คน`
                      : `เลื่อนถ้วยเต๋ามารอบชีสแล้ว ${
                          players.filter((p) => (p.diceHour || 0) > 0).length
                        }/${players.length} คน`}
                  </h3>
                </div>

                <WaitingPlayersNotice
                  theme="dark"
                  compact
                  className="w-full"
                  waitingPlayers={
                    room.status === 'role_deal'
                      ? players.filter((p) => !p.roleAcknowledged)
                      : players.filter((p) => !((p.diceHour || 0) > 0))
                  }
                  totalCount={players.length}
                  completedLabel={
                    room.status === 'role_deal'
                      ? 'ยืนยันบทบาทแล้ว'
                      : 'ทอยเต๋าแล้ว'
                  }
                  waitingLabel={
                    room.status === 'role_deal'
                      ? 'เหลือยังไม่กดยืนยันบทบาท'
                      : 'เหลือยังไม่ทอยลูกเต๋า'
                  }
                />

                {onForceAdvancePhase && (
                  <button
                    type="button"
                    onClick={onForceAdvancePhase}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/20 px-3.5 py-2 text-xs font-black text-amber-200 hover:bg-amber-400/30"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    <span>บังคับข้ามคนที่ค้าง → ไปขั้นตอนถัดไปทันที</span>
                  </button>
                )}
              </motion.div>
            )}

            {/* PHASE 3: NIGHT PHASES (1:00 - 6:00 AM) + FAMILY DECOY RHYTHM */}
            {room.status === 'night_phases' && (
              <motion.div
                key={`ct_center_night_${cheesePlateState}_${Boolean(
                  room.cheeseStolen
                )}`}
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="space-y-3 rounded-3xl border-2 border-amber-400/60 bg-slate-950/90 p-5 text-center shadow-2xl backdrop-blur-md"
              >
                {cheesePlateState === 'safe' && (
                  <div className="space-y-2">
                    <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full border-6 border-emerald-400 bg-gradient-to-b from-amber-100 to-amber-300 shadow-xl">
                      <motion.span
                        animate={{
                          y: [0, -8, 0],
                          scale: [1, 1.07, 1],
                        }}
                        transition={{ duration: 1.4, repeat: Infinity }}
                        className="text-6xl"
                      >
                        🧀
                      </motion.span>
                    </div>
                    <div className="text-xs font-black text-emerald-300">
                      🌙 ตี {currentHour}:00 น. · ชีสยังวางอยู่ปลอดภัยบนจาน!
                    </div>
                  </div>
                )}

                {cheesePlateState === 'stealing_now' && (
                  <div className="space-y-2.5">
                    <motion.button
                      type="button"
                      onClick={onGrabCheese}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.94 }}
                      className="mx-auto flex h-36 w-36 cursor-pointer flex-col items-center justify-center rounded-full border-6 border-amber-400 bg-gradient-to-b from-amber-200 via-yellow-100 to-amber-300 shadow-[0_0_50px_rgba(251,191,36,0.7)]"
                    >
                      <motion.div
                        animate={{
                          x: [-12, 14, -12],
                          rotate: [-6, 8, -6],
                        }}
                        transition={{ duration: 1, repeat: Infinity }}
                        className="flex items-center gap-1"
                      >
                        <span className="text-5xl">🐭</span>
                        <span className="text-4xl">🧀</span>
                      </motion.div>
                      <span className="mt-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-black text-white">
                        {room.cheeseStolen
                          ? '🐾 อุ้มชีสหนีแล้ว!'
                          : '👆 แตะขโมยชีส!'}
                      </span>
                    </motion.button>

                    <div className="text-sm font-black text-amber-300">
                      {room.cheeseStolen
                        ? '🐭💨 จอมโจรคว้าชีสหนีไปต่อหน้าต่อตา!'
                        : '🐭🕶️ ชั่วโมงจอมโจร! แตะก้อนชีสบนจอกลางหรือในมือถือได้เลย'}
                    </div>
                    {!room.cheeseStolen && (
                      <button
                        type="button"
                        onClick={onGrabCheese}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-black text-amber-950 shadow"
                      >
                        <Hand className="h-3.5 w-3.5" />
                        <span>คว้าก้อนชีสจากจานกลาง</span>
                      </button>
                    )}
                  </div>
                )}

                {cheesePlateState === 'stolen_gone' && (
                  <div className="space-y-2">
                    <div className="mx-auto flex h-32 w-32 flex-col items-center justify-center rounded-full border-6 border-rose-400 bg-gradient-to-b from-slate-200 to-slate-300 shadow-xl">
                      <span className="text-5xl">🍽️</span>
                      <motion.span
                        animate={{ opacity: [0.35, 1, 0.35] }}
                        transition={{ duration: 1.4, repeat: Infinity }}
                        className="text-xl"
                      >
                        🐾🐾
                      </motion.span>
                    </div>
                    <div className="text-sm font-black text-rose-300">
                      🍽️ ตี {currentHour}:00 น. · จานว่างเปล่า! ชีสหายไปแล้ว!
                    </div>
                  </div>
                )}

                {/* Family Activity 1: Night Table-Tapping Decoy Rhythm */}
                <CheeseThiefNightDecoyRhythmBar currentHour={currentHour} />
              </motion.div>
            )}

            {/* PHASE 4: FOLLOWER & MORNING DEBATE + FAMILY INTERROGATION DECK */}
            {(room.status === 'follower_phase' || room.status === 'voting') && (
              <motion.div
                key={`ct_center_${room.status}`}
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="space-y-3 rounded-3xl border-2 border-amber-400/60 bg-slate-950/92 p-4 text-center shadow-2xl backdrop-blur-md"
              >
                {room.status === 'follower_phase' ? (
                  <div className="space-y-2 py-2">
                    <div className="text-xs font-black text-rose-300">
                      🕵️ ช่วงลูกสมุนจอมโจร (Follower Phase)
                    </div>
                    <h3 className="text-lg font-black text-white">
                      {(room.followerIds?.length || 0) > 0
                        ? 'จอมโจรชีสเลือกลูกสมุนเรียบร้อยแล้ว · กำลังหลับตาและเข้าสู่ตอนเช้า...'
                        : 'จอมโจรชีสกำลังลืมตาแตะเลือกลูกสมุนในมือถือ...'}
                    </h3>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-black text-amber-300">
                        ☀️ เช้าแล้ว! ชีสหายไปไหน?!
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 font-mono text-xs font-black ${
                          debateSecondsLeft === 0
                            ? 'animate-pulse bg-rose-600 text-white'
                            : debateSecondsLeft <= 10
                            ? 'animate-pulse bg-rose-500 text-white'
                            : 'bg-amber-400 text-amber-950'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {debateSecondsLeft === 0
                            ? '⏰ หมดเวลาพูดคุย! โหวตเลย!'
                            : debateSecondsLeft <= 10
                            ? `⚠️ เหลือเวลาคุย ${debateSecondsLeft}s สุดท้าย!`
                            : `เวลาถกเถียง ${debateSecondsLeft}s`}
                        </span>
                      </span>
                    </div>

                    {debateSecondsLeft === 0 && (
                      <div className="rounded-2xl border-2 border-rose-400 bg-rose-600/95 px-3.5 py-2.5 text-center text-white shadow-lg">
                        <div className="text-sm font-black">
                          ⏰ หมดเวลาพูดคุยแล้ว! กรุณากดโหวตชี้ตัวจอมโจรชีสในมือถือทันที
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-rose-100">
                          โหวตแล้ว {players.filter((p) => p.voteTargetId).length}/
                          {players.length} คน
                        </div>
                      </div>
                    )}

                    <WaitingPlayersNotice
                      theme="dark"
                      compact
                      waitingPlayers={players.filter((p) => !p.voteTargetId)}
                      totalCount={players.length}
                      completedLabel="โหวตชี้ตัวแล้ว"
                      waitingLabel="เหลือยังไม่กดโหวต"
                      allReadyLabel="ทุกคนโหวตครบแล้ว!"
                    />

                    {/* Family Activity 2: Morning Family Interrogation Mission Deck */}
                    <CheeseThiefFamilyInterrogationBox compact />
                  </>
                )}
              </motion.div>
            )}

            {/* PHASE 5: GAME OVER VERDICT + FAMILY TITLES & CUTE PENALTY SPINNER */}
            {room.status === 'game_over' && (
              <motion.div
                key="ct_center_game_over"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="space-y-3 rounded-3xl border-2 border-amber-400 bg-slate-950/95 p-4 text-center shadow-2xl backdrop-blur-md"
              >
                <div>
                  <span className="rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-black text-amber-950">
                    สรุปรอบที่ {roundNumber} · ขโมยชีสตอนตี {room.stolenHour}:00
                    น.
                  </span>
                  <h3 className="mt-1.5 text-lg font-black text-white sm:text-xl">
                    {room.winnerTeam === 'fall_mouse'
                      ? '🃏 Fall Mouse หลอกสำเร็จ ชนะเดี่ยว (+3 แต้ม)!'
                      : room.winnerTeam === 'mice'
                      ? '🏆 จับจอมโจรชีสสำเร็จ! ฝ่ายหนูขี้เซาชนะ!'
                      : '🧀 จอมโจรชีสลอยนวล! ฝ่ายจอมโจรและลูกน้องชนะ!'}
                  </h3>
                </div>

                {/* Family Activity 3: Cute Family Penalty Card */}
                <CheeseThiefFamilyPenaltyCard />

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onPlayAgain}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>เล่นรอบต่อไปทันที</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenScoreModal}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow hover:bg-emerald-400"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>ดูตารางคะแนนรวม</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* 4. Circular Player Seats around the Table */}
      {seats.map((s, idx) => {
        const p = s.player;
        const pts = scoresMap[p.id] || 0;
        const roundPts = roundScoresMap[p.id] || 0;
        const hasRolled = (p.diceHour || 0) > 0;
        const hasVoted = Boolean(p.voteTargetId);
        const isAccused =
          room.status === 'game_over' && room.accusedPlayerId === p.id;
        const votesOnMe = voteCounts[p.id] || 0;
        const isFollower =
          Boolean(p.isFollower) || Boolean(room.followerIds?.includes(p.id));
        const roleInfo = getCheeseThiefRoleDetails(p.role, isFollower);
        const funTitle = getPlayerFamilyFunTitle(p, room);

        return (
          <motion.div
            key={p.id}
            layout
            initial={{ scale: 0.75, opacity: 0 }}
            animate={{
              scale: isAccused ? 1.07 : 1,
              opacity: 1,
            }}
            style={{
              left: `${s.seatXPct}%`,
              top: `${s.seatYPct}%`,
            }}
            className="absolute z-10 w-36 -translate-x-1/2 -translate-y-1/2 sm:w-44"
          >
            <div
              className={`relative rounded-2xl border-2 p-2.5 shadow-2xl backdrop-blur-md ${
                isAccused
                  ? 'border-rose-400 bg-rose-950/90 ring-2 ring-rose-400/60'
                  : 'border-amber-400/35 bg-slate-900/90'
              }`}
            >
              {(room.status === 'voting' || room.status === 'game_over') &&
                votesOnMe > 0 && (
                  <span className="absolute -top-2.5 -right-2 rounded-full border border-rose-200 bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white shadow">
                    🔎 {votesOnMe} โหวต
                  </span>
                )}

              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-7 w-7 shrink-0 rounded-full border border-amber-300 object-cover"
                    />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-amber-300/60 bg-amber-400/20 text-[11px] font-black text-amber-200">
                      {idx + 1}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-white">
                      {p.name}
                    </div>
                    <div className="truncate text-[10px] font-bold text-amber-300">
                      ★ {pts} แต้ม{' '}
                      {room.status === 'game_over' && roundPts > 0
                        ? `(+${roundPts})`
                        : ''}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-1.5 border-t border-white/10 pt-1 text-[10px]">
                {room.status === 'game_over' ? (
                  <div className="space-y-0.5">
                    <div className="truncate font-black text-amber-200">
                      {roleInfo.emoji} {roleInfo.titleTh} (ตี{' '}
                      {p.diceHour || '?'})
                    </div>
                    <div className="truncate text-[9.5px] font-semibold text-emerald-300">
                      {funTitle}
                    </div>
                  </div>
                ) : room.status === 'voting' ? (
                  <div
                    className={`font-black ${
                      hasVoted ? 'text-emerald-400' : 'text-amber-200'
                    }`}
                  >
                    {hasVoted ? '✓ ชี้โหวตแล้ว' : 'กำลังสืบสวน...'}
                  </div>
                ) : room.status === 'dice_roll' ? (
                  <div
                    className={`font-black ${
                      hasRolled ? 'text-emerald-400' : 'text-slate-300'
                    }`}
                  >
                    {hasRolled ? '🥤 เลื่อนถ้วยเต๋าแล้ว' : 'กำลังเขย่าถ้วย...'}
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 font-bold text-amber-200/80">
                    <Sparkles className="h-3 w-3 text-amber-400" />
                    <span>ประจำที่นั่ง #{idx + 1}</span>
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
