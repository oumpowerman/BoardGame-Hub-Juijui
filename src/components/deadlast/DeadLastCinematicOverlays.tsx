import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  Coins,
  Crosshair,
  Crown,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  DEAD_LAST_GOLD_BARS_PER_ROUND,
  DEAD_LAST_SHOWDOWN_CARDS,
  getDeadLastColorMeta,
} from '../../data/deadLastData';

export interface DeadLastCinematicOverlaysProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  variant?: 'ipad-stage' | 'mobile-compact';
  onActiveCutsceneChange?: (isActive: boolean) => void;
}

type ActiveCutsceneType =
  | 'round_start'
  | 'ambush_trigger'
  | 'ambush_eliminated'
  | 'showdown_clash'
  | 'round_climax'
  | null;

export const DeadLastCinematicOverlays: React.FC<
  DeadLastCinematicOverlaysProps
> = ({ room, players, variant = 'ipad-stage', onActiveCutsceneChange }) => {
  const [activeCutscene, setActiveCutscene] =
    useState<ActiveCutsceneType>(null);
  const [cachedAmbusherNames, setCachedAmbusherNames] = useState<string>('');
  const [cachedEventSummary, setCachedEventSummary] = useState<string>('');

  const prevStatusRef = useRef<string>('');
  const prevRoundRef = useRef<number>(0);
  const prevEventIdRef = useRef<string>('');
  const victoryConfettiRef = useRef<boolean>(false);

  const dismissCutscene = () => setActiveCutscene(null);

  useEffect(() => {
    onActiveCutsceneChange?.(Boolean(activeCutscene));
  }, [activeCutscene, onActiveCutsceneChange]);

  // Unified Cutscene State Machine across all Dead Last phases
  useEffect(() => {
    const currentStatus = room.status;
    const currentRound = room.dlRoundNumber || 1;
    const currentEventId = room.dlLastEvent?.id ?? '';

    const isInitialMount = prevStatusRef.current === '';
    const statusChanged = currentStatus !== prevStatusRef.current;
    const roundChanged = currentRound !== prevRoundRef.current;
    const eventChanged =
      !isInitialMount &&
      currentEventId !== '' &&
      currentEventId !== prevEventIdRef.current;

    prevStatusRef.current = currentStatus;
    prevRoundRef.current = currentRound;
    prevEventIdRef.current = currentEventId;

    // 1. Entering Ambush Revenge Phase -> Trigger AMBUSH Counter-Strike Flash (once)
    if (statusChanged && currentStatus === 'dl_ambush_revenge') {
      const names = (room.dlPendingAmbushers || [])
        .map(
          (a) =>
            players.find((p) => p.id === a.ambusherId)?.name ||
            'จอมโจรซุ่มโจมตี'
        )
        .join(' & ');
      setCachedAmbusherNames(names || 'จอมโจรซุ่มโจมตี');
      setCachedEventSummary(
        room.dlLastEvent?.summaryTh ||
          'รอดตายจากการถูกรุมโหวต และได้สิทธิ์ล็อกเป้าเชือดคนโหวต 1 คนทันที!'
      );
      setActiveCutscene('ambush_trigger');
      const timer = window.setTimeout(() => {
        setActiveCutscene((prev) =>
          prev === 'ambush_trigger' ? null : prev
        );
      }, 2400);
      return () => window.clearTimeout(timer);
    }

    // 2. Ambusher executed their revenge target -> Trigger Target Eliminated Confirmation
    if (eventChanged && room.dlLastEvent?.type === 'ambush_revenge') {
      setCachedEventSummary(
        room.dlLastEvent.summaryTh || 'ซุ่มยิงสวนกลับสำเร็จ!'
      );
      setActiveCutscene('ambush_eliminated');
      const timer = window.setTimeout(() => {
        setActiveCutscene((prev) =>
          prev === 'ambush_eliminated' ? null : prev
        );
      }, 2100);
      return () => window.clearTimeout(timer);
    }

    // 3. Entering Round End -> Trigger Showdown 3D Clash OR Sole Survivor / No Survivors Climax
    if (statusChanged && currentStatus === 'dl_round_end') {
      if (room.dlShowdownResult) {
        setActiveCutscene('showdown_clash');
        try {
          void confetti({
            particleCount: variant === 'ipad-stage' ? 60 : 30,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#F59E0B', '#FDE047', '#FEF08A'],
          });
        } catch {
          // Ignore confetti errors in headless mode
        }
        const timer = window.setTimeout(
          () => {
            setActiveCutscene((prev) =>
              prev === 'showdown_clash' ? null : prev
            );
          },
          variant === 'ipad-stage' ? 3200 : 2500
        );
        return () => window.clearTimeout(timer);
      }

      if (room.dlRoundSummary) {
        setActiveCutscene('round_climax');
        if (room.dlRoundSummary.outcomeType === 'sole_survivor') {
          try {
            void confetti({
              particleCount: variant === 'ipad-stage' ? 50 : 25,
              spread: 65,
              origin: { y: 0.6 },
              colors: ['#F59E0B', '#10B981', '#FDE047'],
            });
          } catch {
            // Ignore
          }
        }
        const timer = window.setTimeout(
          () => {
            setActiveCutscene((prev) =>
              prev === 'round_climax' ? null : prev
            );
          },
          variant === 'ipad-stage' ? 2800 : 2200
        );
        return () => window.clearTimeout(timer);
      }
    }

    // 4. Entering a New Collusion Round -> Trigger Round Start Vault Drop
    if (
      currentStatus === 'dl_collusion' &&
      (room.dlVoteTurnNumber || 1) === 1 &&
      (statusChanged || roundChanged)
    ) {
      setActiveCutscene('round_start');
      const timer = window.setTimeout(
        () => {
          setActiveCutscene((prev) => (prev === 'round_start' ? null : prev));
        },
        variant === 'ipad-stage' ? 2100 : 1500
      );
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [
    room.status,
    room.dlRoundNumber,
    room.dlVoteTurnNumber,
    room.dlLastEvent,
    room.dlPendingAmbushers,
    room.dlShowdownResult,
    room.dlRoundSummary,
    players,
    variant,
  ]);

  // Fire Grand Heist Champion Confetti on dl_game_over
  useEffect(() => {
    if (room.status === 'dl_game_over') {
      if (!victoryConfettiRef.current) {
        victoryConfettiRef.current = true;
        try {
          void confetti({
            particleCount: variant === 'ipad-stage' ? 120 : 65,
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
  }, [room.status, variant]);

  const showdown = room.dlShowdownResult;
  const finalistA = showdown
    ? players.find((p) => p.id === showdown.finalistAId)
    : undefined;
  const finalistB = showdown
    ? players.find((p) => p.id === showdown.finalistBId)
    : undefined;

  const roundSummary = room.dlRoundSummary;
  const soleSurvivorId =
    roundSummary?.outcomeType === 'sole_survivor'
      ? Object.keys(roundSummary.payouts || {}).find(
          (pid) => (roundSummary.payouts[pid]?.length ?? 0) > 0
        )
      : undefined;
  const soleSurvivorPlayer = soleSurvivorId
    ? players.find((p) => p.id === soleSurvivorId)
    : undefined;
  const soleSurvivorBars =
    (soleSurvivorId && roundSummary?.payouts?.[soleSurvivorId]) || [];
  const soleSurvivorTotal = soleSurvivorBars.reduce((s, v) => s + v, 0);

  // ============================================================================
  // MOBILE COMPACT BANNER VARIANT (Non-blocking, snappy top/center notification)
  // ============================================================================
  if (variant === 'mobile-compact') {
    return (
      <AnimatePresence>
        {activeCutscene && (
          <motion.div
            key={`mobile_cutscene_${activeCutscene}`}
            initial={{ opacity: 0, y: -24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="pointer-events-none fixed inset-x-3 top-14 z-50 mx-auto max-w-md"
          >
            {activeCutscene === 'round_start' && (
              <div className="flex items-center gap-3 rounded-2xl border-2 border-amber-400 bg-[#14101d]/95 p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.75)] backdrop-blur-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                  <Coins className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black tracking-wider text-amber-300 uppercase">
                    {room.dlIsTiebreakerShowdown
                      ? '⚡ TIEBREAKER ROUND · รอบตัดสินแชมป์'
                      : `เริ่มรอบที่ ${room.dlRoundNumber || 1}`}
                  </div>
                  <div className="truncate text-xs font-bold text-white tabular-nums">
                    กองทองกลางโต๊ะ {room.dlCenterPot?.length ?? DEAD_LAST_GOLD_BARS_PER_ROUND} แท่ง ·
                    ส่งสายตาแล้วล็อกไพ่!
                  </div>
                </div>
              </div>
            )}

            {activeCutscene === 'ambush_trigger' && (
              <div className="flex items-center gap-3 rounded-2xl border-2 border-rose-400 bg-rose-950/95 p-3.5 shadow-[0_12px_40px_rgba(244,63,94,0.45)] backdrop-blur-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/25 text-rose-200">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black tracking-wider text-rose-200 uppercase">
                    ⚡ AMBUSH COUNTER-STRIKE!
                  </div>
                  <div className="truncate text-xs font-black text-white">
                    {cachedAmbusherNames} ซุ่มโจมตีสำเร็จ!
                  </div>
                </div>
              </div>
            )}

            {activeCutscene === 'ambush_eliminated' && (
              <div className="flex items-center gap-3 rounded-2xl border-2 border-rose-400 bg-[#1c0b12]/95 p-3.5 shadow-[0_12px_40px_rgba(244,63,94,0.45)] backdrop-blur-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/25 text-rose-300">
                  <Zap className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black tracking-wider text-rose-300 uppercase">
                    🎯 เชือดสวนกลับสำเร็จ!
                  </div>
                  <div className="line-clamp-2 text-xs font-bold text-white">
                    {cachedEventSummary}
                  </div>
                </div>
              </div>
            )}

            {activeCutscene === 'showdown_clash' &&
              showdown &&
              finalistA &&
              finalistB && (
                <div className="space-y-2 rounded-2xl border-2 border-amber-400 bg-[#161220]/95 p-3.5 shadow-[0_16px_50px_rgba(0,0,0,0.85)] backdrop-blur-md">
                  <div className="flex items-center justify-between text-[11px] font-black text-amber-300">
                    <span className="inline-flex items-center gap-1">
                      <Swords className="h-3.5 w-3.5" />
                      <span>ผลดวลไพ่ FINAL SHOWDOWN</span>
                    </span>
                    <span>รอบที่ {room.dlRoundNumber || 1}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { p: finalistA, choice: showdown.choiceA },
                      { p: finalistB, choice: showdown.choiceB },
                    ].map(({ p, choice }) => {
                      const card = DEAD_LAST_SHOWDOWN_CARDS[choice];
                      const bars = showdown.payouts[p.id] || [];
                      const gain = bars.reduce((s, v) => s + v, 0);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-1.5 rounded-xl border border-amber-400/35 bg-zinc-900/90 px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-black text-white">
                              {p.name}
                            </div>
                            <div className="truncate text-[10px] font-bold text-amber-200">
                              {card.emoji} {card.nameTh}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-black text-emerald-400 tabular-nums">
                            {gain > 0 ? `+${gain}★` : '0★'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            {activeCutscene === 'round_climax' && roundSummary && (
              <div className="flex items-center gap-3 rounded-2xl border-2 border-amber-400 bg-[#14101d]/95 p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                  {roundSummary.outcomeType === 'sole_survivor' ? (
                    <Crown className="h-5 w-5" />
                  ) : (
                    <Skull className="h-5 w-5 text-rose-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black tracking-wider text-amber-300 uppercase">
                    {roundSummary.outcomeType === 'sole_survivor'
                      ? '🏆 ผู้รอดชีวิตคนเดียวกวาดทอง!'
                      : '💥 ไม่มีผู้รอดชีวิต · ทองทบรอบหน้า!'}
                  </div>
                  <div className="line-clamp-2 text-xs font-bold text-white">
                    {roundSummary.summaryTh}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  // ============================================================================
  // IPAD STAGE VARIANT (Grand Full-Stage Skippable Tabletop Cutscenes)
  // ============================================================================
  return (
    <AnimatePresence>
      {/* 1. ROUND START VAULT DROP CUTSCENE */}
      {activeCutscene === 'round_start' && (
        <motion.div
          key="dl_ipad_round_start_overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={dismissCutscene}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.8, y: -22, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#1e172a] via-[#120e1a] to-[#09070d] p-4 sm:p-6 text-center shadow-[0_0_80px_rgba(245,158,11,0.45)]"
          >
            <button
              type="button"
              onClick={dismissCutscene}
              aria-label="ปิดคัตซีน"
              className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-800/90 text-zinc-300 hover:bg-zinc-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="inline-flex max-w-[calc(100%-2.5rem)] items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-1 text-[11px] sm:text-xs font-black tracking-wider text-amber-300 uppercase">
              <Coins className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {room.dlIsTiebreakerShowdown
                  ? 'TIEBREAKER HEIST · ศึกตัดสินกลุ่มผู้นำ'
                  : `HEIST ROUND ${room.dlRoundNumber || 1} · เปิดเซฟรอบใหม่`}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-center gap-1.5">
              {Array.from({
                length: Math.min(
                  room.dlCenterPot?.length ?? DEAD_LAST_GOLD_BARS_PER_ROUND,
                  8
                ),
              }).map((_, idx) => (
                <motion.span
                  key={`cutscene_bar_${idx}`}
                  initial={{ y: -22, rotateY: 90, opacity: 0 }}
                  animate={{ y: 0, rotateY: 0, opacity: 1 }}
                  transition={{
                    delay: 0.08 + idx * 0.06,
                    type: 'spring',
                    stiffness: 300,
                    damping: 18,
                  }}
                  className="inline-flex h-10 w-7 items-center justify-center rounded-lg border border-amber-200 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 text-xs font-black text-zinc-950 shadow"
                >
                  ?
                </motion.span>
              ))}
            </div>

            <h2 className="mt-2.5 text-xl font-black text-white sm:text-3xl tabular-nums">
              💰 ทองคำกองกลาง {room.dlCenterPot?.length ?? DEAD_LAST_GOLD_BARS_PER_ROUND} แท่ง
            </h2>
            <p className="mt-1 text-xs font-bold text-amber-200/90 sm:text-sm">
              ส่งสายตา ขยิบตา และรวมหัวโหวตเป้าหมายบนมือถือ!
            </p>
          </motion.div>
        </motion.div>
      )}

      {/* 2. AMBUSH COUNTER-STRIKE FLASH CUTSCENE */}
      {activeCutscene === 'ambush_trigger' && (
        <motion.div
          key="dl_ambush_flash_overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={dismissCutscene}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-rose-950/70 p-3 sm:p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.68, rotate: -4, opacity: 0 }}
            animate={{ scale: [0.68, 1.05, 1], rotate: 0, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 18 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-rose-400 bg-gradient-to-b from-rose-950 via-[#1f0a12] to-[#11060a] p-4 sm:p-6 text-center shadow-[0_0_80px_rgba(244,63,94,0.65)]"
          >
            <button
              type="button"
              onClick={dismissCutscene}
              aria-label="ปิดคัตซีน"
              className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-rose-900/80 text-rose-100 hover:bg-rose-800"
            >
              <X className="h-4 w-4" />
            </button>

            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
              className="mx-auto mb-2.5 flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-dashed border-rose-400 bg-rose-500/20 text-rose-300"
            >
              <Crosshair className="h-7 w-7 sm:h-9 sm:w-9" />
            </motion.div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/60 bg-rose-500/25 px-3 py-1 text-[11px] sm:text-xs font-black tracking-wider text-rose-200 uppercase">
              <ShieldAlert className="h-4 w-4 text-rose-300" />
              <span>AMBUSH COUNTER-STRIKE · ซุ่มโจมตีสวนกลับ!</span>
            </div>

            <h2 className="mt-2 text-xl font-black text-white sm:text-3xl">
              ⚡ {cachedAmbusherNames || 'เปิดการ์ด AMBUSH สำเร็จ!'}
            </h2>
            <p className="mt-1.5 text-xs font-bold text-rose-200/90 sm:text-sm">
              {cachedEventSummary}
            </p>
          </motion.div>
        </motion.div>
      )}

      {/* 3. AMBUSH TARGET ELIMINATED CONFIRMATION */}
      {activeCutscene === 'ambush_eliminated' && (
        <motion.div
          key="dl_ambush_eliminated_overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={dismissCutscene}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.78, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.88, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-rose-400 bg-gradient-to-b from-[#260b15] via-[#17070d] to-[#0b0407] p-4 sm:p-6 text-center shadow-[0_0_70px_rgba(244,63,94,0.55)]"
          >
            <button
              type="button"
              onClick={dismissCutscene}
              aria-label="ปิดคัตซีน"
              className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-800/90 text-zinc-300 hover:bg-zinc-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-2 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-rose-400/60 bg-rose-500/20 text-rose-300">
              <Zap className="h-7 w-7 sm:h-8 sm:w-8" />
            </div>
            <div className="text-[11px] sm:text-xs font-black tracking-widest text-rose-300 uppercase">
              TARGET ELIMINATED · ล็อกเป้าเชือดสำเร็จ!
            </div>
            <h3 className="mt-2 text-lg font-black text-white sm:text-2xl">
              {cachedEventSummary}
            </h3>
          </motion.div>
        </motion.div>
      )}

      {/* 4. FINAL SHOWDOWN 3D CLASH & STAGGERED GOLD BAR FLIP */}
      {activeCutscene === 'showdown_clash' &&
        showdown &&
        finalistA &&
        finalistB && (
          <motion.div
            key="dl_showdown_clash_overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={dismissCutscene}
            className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.86, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: -14, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#1e1828] via-[#13101a] to-[#0a080e] p-4 sm:p-6 text-center shadow-[0_25px_90px_rgba(245,158,11,0.45)]"
            >
              <button
                type="button"
                onClick={dismissCutscene}
                aria-label="ปิดคัตซีน"
                className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-800/90 text-zinc-300 hover:bg-zinc-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="inline-flex max-w-[calc(100%-2.5rem)] items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-1 text-[11px] sm:text-xs font-black tracking-wider text-amber-300 uppercase">
                <Swords className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  FINAL SHOWDOWN CLASH · เปิดไพ่วัดใจพร้อมกัน!
                </span>
              </div>

              <div className="mt-3 sm:mt-4 grid grid-cols-2 gap-3 sm:gap-5">
                {[
                  {
                    player: finalistA,
                    choice: showdown.choiceA,
                    fromX: -80,
                    tilt: -6,
                  },
                  {
                    player: finalistB,
                    choice: showdown.choiceB,
                    fromX: 80,
                    tilt: 6,
                  },
                ].map(({ player, choice, fromX, tilt }, cardIdx) => {
                  const card = DEAD_LAST_SHOWDOWN_CARDS[choice];
                  const col = getDeadLastColorMeta(player.dlColorId);
                  const bars = showdown.payouts[player.id] || [];
                  const totalPts = bars.reduce((s, v) => s + v, 0);

                  return (
                    <motion.div
                      key={player.id}
                      initial={{
                        x: fromX,
                        rotateY: 90,
                        rotate: tilt * 2,
                        scale: 0.78,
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
                        delay: 0.08 + cardIdx * 0.12,
                        type: 'spring',
                        stiffness: 240,
                        damping: 18,
                      }}
                      className={`flex flex-col items-center justify-between rounded-2xl border-2 bg-gradient-to-b p-3 sm:p-4 shadow-2xl ${card.accentClass} ${card.borderClass}`}
                    >
                      <div className="flex max-w-full items-center gap-1.5 sm:gap-2">
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-black ${col.bgClass} ${col.badgeTextClass}`}
                        >
                          {col.symbol}
                        </span>
                        <span className="truncate text-xs sm:text-sm font-black text-white">
                          {player.name}
                        </span>
                      </div>

                      <div className="my-1.5 sm:my-2 text-3xl sm:text-5xl drop-shadow">
                        {card.emoji}
                      </div>
                      <div className="text-sm sm:text-base font-black text-white">
                        {card.nameTh}
                      </div>

                      {bars.length > 0 ? (
                        <div className="mt-2 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
                            {bars.map((pts, bIdx) => (
                              <motion.span
                                key={`${player.id}_bar_${bIdx}`}
                                initial={{ scale: 0, rotateY: 90 }}
                                animate={{ scale: 1, rotateY: 0 }}
                                transition={{
                                  delay: 0.42 + bIdx * 0.11,
                                  type: 'spring',
                                  stiffness: 300,
                                }}
                                className="inline-flex h-7 w-6 sm:h-8 sm:w-7 items-center justify-center rounded-lg border border-amber-200 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-[11px] sm:text-xs font-black text-zinc-950 shadow tabular-nums"
                              >
                                +{pts}
                              </motion.span>
                            ))}
                          </div>
                          <motion.div
                            initial={{ opacity: 0, scale: 0.85 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.65, duration: 0.2 }}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 sm:px-3 py-0.5 text-[11px] sm:text-xs font-black text-zinc-950 tabular-nums"
                          >
                            <Sparkles className="h-3 w-3 shrink-0" />
                            <span>รับทองรวม +{totalPts} แต้ม!</span>
                          </motion.div>
                        </div>
                      ) : (
                        <div className="mt-2.5 rounded-full bg-black/40 px-2.5 py-0.5 text-[11px] sm:text-xs font-bold text-rose-300">
                          มือเปล่า (ไม่ได้รับทอง)
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              <p className="mt-3 text-xs sm:text-sm font-black text-amber-200">
                {showdown.summaryTh}
              </p>
            </motion.div>
          </motion.div>
        )}

      {/* 5. SOLE SURVIVOR / NO SURVIVORS ROUND CLIMAX */}
      {activeCutscene === 'round_climax' && roundSummary && (
        <motion.div
          key="dl_round_climax_overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={dismissCutscene}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.82, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto rounded-3xl border-2 p-4 sm:p-6 text-center shadow-2xl ${
              roundSummary.outcomeType === 'sole_survivor'
                ? 'border-amber-400 bg-gradient-to-b from-[#1f192a] via-[#130f1a] to-[#09070d]'
                : 'border-rose-500/80 bg-gradient-to-b from-[#240d15] via-[#14080d] to-[#090406]'
            }`}
          >
            <button
              type="button"
              onClick={dismissCutscene}
              aria-label="ปิดคัตซีน"
              className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-800/90 text-zinc-300 hover:bg-zinc-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {roundSummary.outcomeType === 'sole_survivor' ? (
              <>
                <div className="inline-flex max-w-[calc(100%-2.5rem)] items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-1 text-[11px] sm:text-xs font-black tracking-wider text-amber-300 uppercase">
                  <Crown className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    SOLE SURVIVOR · เหลือรอดคนเดียวกวาดเซฟ!
                  </span>
                </div>
                {soleSurvivorPlayer && (
                  <div className="mt-2.5 flex items-center justify-center gap-2">
                    <span
                      className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-sm sm:text-base font-black shadow ${
                        getDeadLastColorMeta(soleSurvivorPlayer.dlColorId)
                          .bgClass
                      } ${
                        getDeadLastColorMeta(soleSurvivorPlayer.dlColorId)
                          .badgeTextClass
                      }`}
                    >
                      {
                        getDeadLastColorMeta(soleSurvivorPlayer.dlColorId)
                          .symbol
                      }
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-white">
                      {soleSurvivorPlayer.name}
                    </span>
                  </div>
                )}
                {soleSurvivorBars.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                    {soleSurvivorBars.map((pts, idx) => (
                      <motion.span
                        key={`sole_bar_${idx}`}
                        initial={{ scale: 0, rotateY: 90 }}
                        animate={{ scale: 1, rotateY: 0 }}
                        transition={{
                          delay: 0.24 + idx * 0.09,
                          type: 'spring',
                          stiffness: 280,
                        }}
                        className="inline-flex h-9 w-7 sm:h-10 sm:w-8 items-center justify-center rounded-xl border border-amber-200 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-xs font-black text-zinc-950 shadow tabular-nums"
                      >
                        +{pts}
                      </motion.span>
                    ))}
                    <span className="ml-1 rounded-full bg-emerald-500 px-3 py-1 text-xs font-black text-zinc-950 tabular-nums">
                      รวม +{soleSurvivorTotal} แต้ม!
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="mx-auto mb-2 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-rose-400/50 bg-rose-500/20 text-rose-300">
                  <Skull className="h-7 w-7 sm:h-8 sm:w-8" />
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-500/20 px-3 py-1 text-[11px] sm:text-xs font-black tracking-wider text-rose-200 uppercase">
                  <span>TOTAL WIPEOUT · ไม่มีผู้รอดชีวิตในรอบนี้!</span>
                </div>
              </>
            )}

            <p className="mt-2.5 text-xs sm:text-sm font-black text-amber-100">
              {roundSummary.summaryTh}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
