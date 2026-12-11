import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Crown, Eye, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import {
  AYUTTHAYA_DECREE_META,
  AYUTTHAYA_MERCHANT_COLORS,
  AYUTTHAYA_RESOURCES,
  AyutthayaDecreeType,
  AyutthayaGameState,
} from '../../data/ayutthayaData';

interface AyutthayaCinematicOverlaysProps {
  gameState: AyutthayaGameState;
  canResetToLobby?: boolean;
  onResetToLobby?: () => void;
  compactDiceBanner?: boolean;
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const Single3DDieFace: React.FC<{ value: number; delay?: number }> = ({
  value,
  delay = 0,
}) => {
  const pips = PIP_LAYOUTS[value] ?? PIP_LAYOUTS[1];
  const isRedPip = value === 1 || value === 4;

  return (
    <motion.div
      initial={{
        scale: 0.2,
        rotate: -210,
        y: -90,
        opacity: 0,
      }}
      animate={{
        scale: [0.2, 1.18, 0.94, 1],
        rotate: [-210, 25, -8, 0],
        y: [-90, 12, -5, 0],
        opacity: 1,
      }}
      exit={{
        scale: 0.6,
        opacity: 0,
        y: 20,
      }}
      transition={{
        duration: 0.65,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="relative grid h-20 w-20 grid-cols-3 grid-rows-3 rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-br from-[#FFFDF7] via-[#F5EFE0] to-[#E2D2B5] p-3 shadow-[0_14px_35px_rgba(212,175,55,0.45)] sm:h-24 sm:w-24"
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const hasPip = pips.includes(idx);
        return (
          <div key={idx} className="flex items-center justify-center">
            {hasPip && (
              <span
                className={`block rounded-full shadow-inner ${
                  value === 1
                    ? 'h-4 w-4 bg-[#A63A2B] ring-2 ring-[#D4AF37]/60'
                    : isRedPip
                    ? 'h-3 w-3 bg-[#A63A2B]'
                    : 'h-3 w-3 bg-[#1B365D]'
                }`}
              />
            )}
          </div>
        );
      })}
    </motion.div>
  );
};

interface DecreeAnnouncement {
  id: string;
  decreeType: AyutthayaDecreeType;
  summaryText: string;
}

function detectDecreeTypeFromLog(
  logEntry: string
): AyutthayaDecreeType | null {
  if (!logEntry.includes('สารตรา')) return null;
  if (logEntry.includes('กองเรือลาดตระเวน')) return 'patrol_fleet';
  if (logEntry.includes('ขุดคลองลัด')) return 'shortcut_canal';
  if (logEntry.includes('เจ้ากรมท่า')) return 'krom_tha_minister';
  if (logEntry.includes('ผูกขาดพระคลังสินค้า')) return 'royal_monopoly';
  return null;
}

export const AyutthayaCinematicOverlays: React.FC<
  AyutthayaCinematicOverlaysProps
> = ({
  gameState,
  canResetToLobby = false,
  onResetToLobby,
  compactDiceBanner = false,
}) => {
  const [showDiceOverlay, setShowDiceOverlay] = useState<boolean>(false);
  const [activeDecreeBanner, setActiveDecreeBanner] =
    useState<DecreeAnnouncement | null>(null);
  const [dismissVictoryModal, setDismissVictoryModal] =
    useState<boolean>(false);

  const prevRollSignatureRef = useRef<string>('');
  const prevLogLengthRef = useRef<number>(gameState.actionLog.length);
  const victoryConfettiFiredRef = useRef<boolean>(false);
  const prevRoundRef = useRef<number>(gameState.roundNumber);

  // Reset overlay state cleanly when starting a rematch round
  useEffect(() => {
    if (prevRoundRef.current === gameState.roundNumber) return;
    prevRoundRef.current = gameState.roundNumber;
    prevRollSignatureRef.current = '';
    prevLogLengthRef.current = 0;
    victoryConfettiFiredRef.current = false;
    setShowDiceOverlay(false);
    setActiveDecreeBanner(null);
    setDismissVictoryModal(false);
  }, [gameState.roundNumber]);

  // 1. Trigger 3D Dice Tumble whenever a new dice roll occurs
  useEffect(() => {
    if (!gameState.lastDice) {
      prevRollSignatureRef.current = '';
      setShowDiceOverlay(false);
      return;
    }
    const signature = `${gameState.roundNumber}_${gameState.turnNumber}_${gameState.lastDice[0]}_${gameState.lastDice[1]}`;
    if (
      prevRollSignatureRef.current &&
      prevRollSignatureRef.current !== signature
    ) {
      setShowDiceOverlay(true);
      const timer = window.setTimeout(() => {
        setShowDiceOverlay(false);
      }, 1750);
      prevRollSignatureRef.current = signature;
      return () => window.clearTimeout(timer);
    }
    prevRollSignatureRef.current = signature;
  }, [gameState.roundNumber, gameState.turnNumber, gameState.lastDice]);

  // 2. Trigger Royal Decree Cinematic Scroll Banner when a decree is played
  useEffect(() => {
    const currentLen = gameState.actionLog.length;
    if (currentLen > prevLogLengthRef.current) {
      const latestEntry = gameState.actionLog[currentLen - 1] ?? '';
      const decreeType = detectDecreeTypeFromLog(latestEntry);
      if (decreeType) {
        setActiveDecreeBanner({
          id: `${currentLen}_${decreeType}`,
          decreeType,
          summaryText: latestEntry,
        });
        const timer = window.setTimeout(() => {
          setActiveDecreeBanner(null);
        }, 2500);
        prevLogLengthRef.current = currentLen;
        return () => window.clearTimeout(timer);
      }
    }
    prevLogLengthRef.current = currentLen;
  }, [gameState.actionLog]);

  // 3. Fire Golden Confetti & show Victory Modal when game finishes
  useEffect(() => {
    if (gameState.subPhase === 'finished') {
      setDismissVictoryModal(false);
      if (!victoryConfettiFiredRef.current) {
        victoryConfettiFiredRef.current = true;
        try {
          void confetti({
            particleCount: 95,
            spread: 80,
            origin: { y: 0.55 },
            colors: ['#D4AF37', '#FDE047', '#A63A2B', '#F5EFE0'],
          });
        } catch {
          // Ignore confetti errors in headless test environments
        }
      }
    } else {
      victoryConfettiFiredRef.current = false;
    }
  }, [gameState.subPhase]);

  const diceSum = gameState.lastDice
    ? gameState.lastDice[0] + gameState.lastDice[1]
    : null;

  const matchingResourcesOnRoll = useMemo(() => {
    if (!diceSum || diceSum === 7) return [];
    const matched = gameState.hexes
      .filter((h) => h.numberToken === diceSum && !h.hasMonsoon)
      .map((h) =>
        h.terrain !== 'floodplain' ? AYUTTHAYA_RESOURCES[h.terrain] : null
      )
      .filter((r): r is NonNullable<typeof r> => r !== null);
    return matched;
  }, [diceSum, gameState.hexes]);

  const rankedMerchants = useMemo(() => {
    return gameState.turnOrderIds
      .map((pid) => gameState.merchants[pid])
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .sort((a, b) => b.totalPrestige - a.totalPrestige);
  }, [gameState.turnOrderIds, gameState.merchants]);

  return (
    <>
      {/* OVERLAY 1: 3D Dice Roll Tumble & Harvest Announcement */}
      <AnimatePresence>
        {showDiceOverlay && gameState.lastDice && diceSum !== null && (
          compactDiceBanner ? (
            <motion.div
              key="dice_compact_harvest_banner"
              initial={{ y: -24, opacity: 0, scale: 0.94 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -18, opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-3 sm:top-20"
            >
              <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border-2 border-[#D4AF37] bg-[#0B172A]/95 px-4 py-2.5 text-center shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
                <span className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 font-mono text-sm font-black text-amber-200">
                  🎲 {gameState.lastDice[0]} + {gameState.lastDice[1]} ={' '}
                  <span className="text-base text-white">{diceSum}</span>
                </span>
                <span className="text-sm font-black">
                  {diceSum === 7 ? (
                    <span className="text-sky-300">
                      🌊 พายุน้ำหลากพัดเข้าอโยธยา!
                    </span>
                  ) : (
                    <span className="text-amber-300">
                      ✨ เก็บเกี่ยวผลผลิต!
                    </span>
                  )}
                </span>
                {diceSum !== 7 && matchingResourcesOnRoll.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {matchingResourcesOnRoll.map((res, idx) => (
                      <span
                        key={`${res.id}_${idx}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-100"
                      >
                        <span>{res.emoji}</span>
                        <span>{res.nameTh}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="dice_tumble_overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ scale: 0.8, y: 24, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.85, y: -16, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                className="flex flex-col items-center gap-4 rounded-3xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#0E1E38]/95 via-[#13294B]/95 to-[#091526]/95 px-8 py-6 text-center shadow-[0_25px_70px_rgba(0,0,0,0.75)]"
              >
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3.5 py-1 text-xs font-extrabold tracking-wide text-amber-200">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>เสี่ยงทายลูกเต๋าลุ่มน้ำเจ้าพระยา · เทิร์นที่ {gameState.turnNumber}</span>
                </div>

                <div className="flex items-center gap-5">
                  <Single3DDieFace value={gameState.lastDice[0]} delay={0} />
                  <span className="text-2xl font-black text-amber-300">+</span>
                  <Single3DDieFace value={gameState.lastDice[1]} delay={0.08} />
                </div>

                <motion.div
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.25, type: 'spring', stiffness: 260 }}
                  className="space-y-1.5"
                >
                  <div className="text-2xl font-black text-white sm:text-3xl">
                    {diceSum === 7 ? (
                      <span className="text-sky-300">
                        🌊 แต้มรวม 7 · พายุน้ำหลากพัดเข้าอโยธยา!
                      </span>
                    ) : (
                      <span className="text-amber-300">
                        ✨ แต้มรวม {diceSum} · เก็บเกี่ยวผลผลิต!
                      </span>
                    )}
                  </div>

                  {diceSum !== 7 && matchingResourcesOnRoll.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {matchingResourcesOnRoll.map((res, idx) => (
                        <span
                          key={`${res.id}_${idx}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-100"
                        >
                          <span>{res.emoji}</span>
                          <span>{res.nameTh}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            </motion.div>
          )
        )}
      </AnimatePresence>

      {/* OVERLAY 2: Cinematic Royal Decree Unfurling Scroll */}
      <AnimatePresence>
        {activeDecreeBanner && (
          <motion.div
            key={activeDecreeBanner.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scaleX: 0.15, scaleY: 0.7, opacity: 0 }}
              animate={{ scaleX: 1, scaleY: 1, opacity: 1 }}
              exit={{ scaleX: 0.3, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 240, damping: 20 }}
              className="relative max-w-lg overflow-hidden rounded-3xl border-2 border-[#D4AF37] bg-gradient-to-r from-[#1B1035] via-[#132542] to-[#1B1035] p-6 text-center shadow-[0_0_60px_rgba(212,175,55,0.5)]"
            >
              <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/60 bg-amber-500/20 text-3xl shadow-inner">
                {AYUTTHAYA_DECREE_META[activeDecreeBanner.decreeType].emoji}
              </div>
              <div className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
                📜 ประกาศใช้สารตราพระราชทานแห่งกรุงศรีอยุธยา
              </div>
              <h3 className="mt-1 text-2xl font-black text-white">
                {AYUTTHAYA_DECREE_META[activeDecreeBanner.decreeType].nameTh}
              </h3>
              <p className="mt-2 text-xs font-semibold text-amber-100/95">
                {activeDecreeBanner.summaryText}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* OVERLAY 3: Grand Merchant Lord Victory Ceremony Modal */}
      <AnimatePresence>
        {gameState.subPhase === 'finished' && !dismissVictoryModal && (
          <motion.div
            key="ayutthaya_victory_modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.82, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.88, y: 20, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22 }}
              className="w-full max-w-xl overflow-hidden rounded-3xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#132542] via-[#0B172A] to-[#071120] p-6 text-[#F5EFE0] shadow-[0_25px_80px_rgba(212,175,55,0.4)]"
            >
              <div className="text-center">
                <motion.div
                  initial={{ rotate: -15, scale: 0.5 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 260,
                    damping: 14,
                    delay: 0.1,
                  }}
                  className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-xl"
                >
                  <Crown className="h-9 w-9" />
                </motion.div>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-500/20 px-3.5 py-1 text-xs font-black text-amber-200">
                  <Trophy className="h-3.5 w-3.5 text-amber-300" />
                  <span>สถาปนาเจ้าสัวเอกแห่งอโยธยา · AYUTTHAYA GRAND MERCHANT</span>
                </span>

                <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
                  🏆 {gameState.winnerName ?? 'เจ้าสัวผู้พิชิต'}
                </h2>
                <p className="mt-1 text-xs text-amber-100/90">
                  {gameState.lastEventSummaryTh}
                </p>
              </div>

              {/* Prestige Score Breakdown Table */}
              <div className="mt-5 space-y-2">
                <div className="text-xs font-extrabold text-amber-300">
                  📊 สรุปคะแนนบารมีแห่งลุ่มน้ำเจ้าพระยา:
                </div>
                {rankedMerchants.map((m, idx) => {
                  const color =
                    AYUTTHAYA_MERCHANT_COLORS[
                      m.colorIndex % AYUTTHAYA_MERCHANT_COLORS.length
                    ];
                  const isWinner = m.playerId === gameState.winnerId;
                  const hasLongest =
                    gameState.longestCanalOwnerId === m.playerId;
                  const hasLargest =
                    gameState.largestPatrolOwnerId === m.playerId;

                  return (
                    <div
                      key={m.playerId}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                        isWinner
                          ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/50'
                          : 'border-slate-800 bg-slate-900/75'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-black text-amber-300">
                          #{idx + 1}
                        </span>
                        <span
                          className={`h-3 w-3 rounded-full ${color.dotClass}`}
                        />
                        <span className="font-black text-white">
                          {m.playerName}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                        <span>🏡 เรือนแพ {m.villageCount}</span>
                        <span>· 🏯 เมืองท่า {m.citadelCount}</span>
                        {m.totalPrestige - m.publicPrestige > 0 && (
                          <span className="text-purple-300">
                            · 🛕 บูรณะวัด +{m.totalPrestige - m.publicPrestige}
                          </span>
                        )}
                        {hasLongest && (
                          <span className="text-emerald-300">
                            · 🛶 สายน้ำยาวสุด (+2)
                          </span>
                        )}
                        {hasLargest && (
                          <span className="text-sky-300">
                            · ⛵ แม่ทัพเรือ (+2)
                          </span>
                        )}
                        <span className="rounded-lg bg-amber-400 px-2 py-0.5 text-xs font-black text-slate-950">
                          ★ {m.totalPrestige}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDismissVictoryModal(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <Eye className="h-4 w-4 text-amber-300" />
                  <span>ชมกระดานแผนที่</span>
                </button>
                {canResetToLobby && onResetToLobby && (
                  <button
                    type="button"
                    onClick={onResetToLobby}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 shadow-lg hover:bg-amber-300"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>เปิดศึกการค้ารอบใหม่</span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
