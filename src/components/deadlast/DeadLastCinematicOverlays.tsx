import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Crosshair, ShieldAlert, Sparkles, Swords } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  getDeadLastColorMeta,
} from '../../data/deadLastData';

interface DeadLastCinematicOverlaysProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
}

export const DeadLastCinematicOverlays: React.FC<
  DeadLastCinematicOverlaysProps
> = ({ room, players }) => {
  const [showAmbushBanner, setShowAmbushBanner] = useState<boolean>(false);
  const [showShowdownClash, setShowShowdownClash] = useState<boolean>(false);

  const prevStatusRef = useRef<string>(room.status);
  const prevEventIdRef = useRef<string>(room.dlLastEvent?.id ?? '');
  const victoryConfettiRef = useRef<boolean>(false);

  // 1. Trigger Cinematic AMBUSH Counter-Strike Flash when entering dl_ambush_revenge
  useEffect(() => {
    const currentEventId = room.dlLastEvent?.id ?? '';
    const enteredAmbush =
      room.status === 'dl_ambush_revenge' &&
      prevStatusRef.current !== 'dl_ambush_revenge';
    const ambushRevengeFired =
      currentEventId !== prevEventIdRef.current &&
      room.dlLastEvent?.type === 'ambush_revenge';

    prevStatusRef.current = room.status;
    prevEventIdRef.current = currentEventId;

    if (enteredAmbush || ambushRevengeFired) {
      setShowAmbushBanner(true);
      const timer = window.setTimeout(() => {
        setShowAmbushBanner(false);
      }, 2350);
      return () => window.clearTimeout(timer);
    }
  }, [room.status, room.dlLastEvent]);

  // 2. Trigger Final Showdown 3D Clash & Gold Bar Reveal when entering dl_round_end with showdown result
  useEffect(() => {
    if (room.status === 'dl_round_end' && room.dlShowdownResult) {
      setShowShowdownClash(true);
      try {
        void confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#F59E0B', '#FDE047', '#FEF08A'],
        });
      } catch {
        // Ignore confetti errors in headless mode
      }
      const timer = window.setTimeout(() => {
        setShowShowdownClash(false);
      }, 3100);
      return () => window.clearTimeout(timer);
    } else {
      setShowShowdownClash(false);
    }
  }, [room.status, room.dlRoundNumber, room.dlShowdownResult]);

  // 3. Fire Grand Heist Champion Confetti on dl_game_over
  useEffect(() => {
    if (room.status === 'dl_game_over') {
      if (!victoryConfettiRef.current) {
        victoryConfettiRef.current = true;
        try {
          void confetti({
            particleCount: 110,
            spread: 90,
            origin: { y: 0.55 },
            colors: ['#F59E0B', '#FDE047', '#DC2626', '#FFFFFF'],
          });
        } catch {
          // Ignore in headless test environment
        }
      }
    } else {
      victoryConfettiRef.current = false;
    }
  }, [room.status]);

  const ambushNames = (room.dlPendingAmbushers || [])
    .map(
      (a) =>
        players.find((p) => p.id === a.ambusherId)?.name || 'จอมโจรซุ่มโจมตี'
    )
    .join(' & ');

  const showdown = room.dlShowdownResult;
  const finalistA = showdown
    ? players.find((p) => p.id === showdown.finalistAId)
    : undefined;
  const finalistB = showdown
    ? players.find((p) => p.id === showdown.finalistBId)
    : undefined;

  return (
    <>
      {/* OVERLAY 1: Cinematic AMBUSH Counter-Strike Flash */}
      <AnimatePresence>
        {showAmbushBanner && (
          <motion.div
            key="dl_ambush_flash_overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-rose-950/65 px-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.65, rotate: -4, opacity: 0 }}
              animate={{ scale: [0.65, 1.06, 1], rotate: 0, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 18 }}
              className="relative w-full max-w-lg overflow-hidden rounded-3xl border-2 border-rose-400 bg-gradient-to-b from-rose-950 via-[#1f0a12] to-[#11060a] p-6 text-center shadow-[0_0_80px_rgba(244,63,94,0.65)]"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-rose-400 bg-rose-500/20 text-rose-300"
              >
                <Crosshair className="h-9 w-9" />
              </motion.div>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/60 bg-rose-500/25 px-3.5 py-1 text-xs font-black tracking-widest text-rose-200 uppercase">
                <ShieldAlert className="h-4 w-4 text-rose-300" />
                <span>AMBUSH COUNTER-STRIKE · ซุ่มโจมตีสวนกลับ!</span>
              </div>

              <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
                ⚡ {ambushNames || 'เปิดการ์ด AMBUSH สำเร็จ!'}
              </h2>
              <p className="mt-1.5 text-xs font-bold text-rose-200/90 sm:text-sm">
                {room.dlLastEvent?.summaryTh ||
                  'รอดตายจากการถูกรุมโหวต และได้สิทธิ์ล็อกเป้าเชือดคนโหวต 1 คนทันที!'}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* OVERLAY 2: Final Showdown 3D Clashing Cards & Gold Bar Flip Payout */}
      <AnimatePresence>
        {showShowdownClash && showdown && finalistA && finalistB && (
          <motion.div
            key="dl_showdown_clash_overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.85, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: -16, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="w-full max-w-2xl rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#1e1828] via-[#13101a] to-[#0a080e] p-6 text-center shadow-[0_25px_90px_rgba(245,158,11,0.45)]"
            >
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3.5 py-1 text-xs font-black tracking-widest text-amber-300 uppercase">
                <Swords className="h-3.5 w-3.5" />
                <span>FINAL SHOWDOWN CLASH · เปิดไพ่วัดใจพร้อมกัน!</span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4 sm:gap-6">
                {[
                  {
                    player: finalistA,
                    choice: showdown.choiceA,
                    fromX: -90,
                    tilt: -6,
                  },
                  {
                    player: finalistB,
                    choice: showdown.choiceB,
                    fromX: 90,
                    tilt: 6,
                  },
                ].map(({ player, choice, fromX, tilt }) => {
                  const card = DEAD_LAST_SHOWDOWN_CARDS[choice];
                  const col = getDeadLastColorMeta(player.dlColorId);
                  const bars = showdown.payouts[player.id] || [];
                  const totalPts = bars.reduce((s, v) => s + v, 0);

                  return (
                    <motion.div
                      key={player.id}
                      initial={{
                        x: fromX,
                        rotateY: 180,
                        rotate: tilt * 2,
                        scale: 0.7,
                        opacity: 0,
                      }}
                      animate={{
                        x: 0,
                        rotateY: 0,
                        rotate: 0,
                        scale: 1,
                        opacity: 1,
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 240,
                        damping: 18,
                      }}
                      className={`flex flex-col items-center justify-between rounded-2xl border-2 bg-gradient-to-b p-4 shadow-2xl ${card.accentClass} ${card.borderClass}`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-black ${col.bgClass} ${col.badgeTextClass}`}
                        >
                          {col.symbol}
                        </span>
                        <span className="truncate text-sm font-black text-white">
                          {player.name}
                        </span>
                      </div>

                      <div className="my-2 text-5xl drop-shadow">
                        {card.emoji}
                      </div>
                      <div className="text-base font-black text-white">
                        {card.nameTh}
                      </div>

                      {/* Animated 3D Flipped Gold Bars */}
                      {bars.length > 0 ? (
                        <div className="mt-2.5 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            {bars.map((pts, bIdx) => (
                              <motion.span
                                key={`${player.id}_bar_${bIdx}`}
                                initial={{ scale: 0, rotateY: 180 }}
                                animate={{ scale: 1, rotateY: 0 }}
                                transition={{
                                  delay: 0.3 + bIdx * 0.1,
                                  type: 'spring',
                                  stiffness: 300,
                                }}
                                className="inline-flex h-8 w-7 items-center justify-center rounded-lg border border-amber-200 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-xs font-black text-zinc-950 shadow"
                              >
                                +{pts}
                              </motion.span>
                            ))}
                          </div>
                          <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-0.5 text-xs font-black text-zinc-950">
                            <Sparkles className="h-3 w-3" />
                            <span>รับทองรวม +{totalPts} แต้ม!</span>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-rose-300">
                          มือเปล่า (ไม่ได้รับทอง)
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              <p className="mt-4 text-sm font-black text-amber-200">
                {showdown.summaryTh}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
