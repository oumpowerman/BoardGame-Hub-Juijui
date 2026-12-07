import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

export type CafeCurtainDirection = 'forward' | 'backward';
type CurtainPhase = 'idle' | 'entering' | 'holding' | 'exiting';

export interface CafeCurtainState {
  phase: CurtainPhase;
  direction: CafeCurtainDirection;
  runId: number;
}

const CURTAIN_EASE = [0.76, 0, 0.24, 1] as const;
const LOGO_EASE = [0.22, 1, 0.36, 1] as const;

const MIDPOINT_SWAP_MS = 415;
const EXIT_START_MS = 540;
const COMPLETE_MS = 940;

export function useCafeRouteTransition() {
  const prefersReducedMotion = useReducedMotion();
  const [state, setState] = useState<CafeCurtainState>({
    phase: 'idle',
    direction: 'forward',
    runId: 0,
  });

  const timersRef = useRef<number[]>([]);
  const pendingSwapRef = useRef<(() => void) | null>(null);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  const triggerTransition = useCallback(
    (onMidpointSwap: () => void, direction: CafeCurtainDirection = 'forward') => {
      if (prefersReducedMotion) {
        onMidpointSwap();
        window.scrollTo(0, 0);
        return;
      }

      // If another transition was mid-flight, flush its pending swap safely first
      if (pendingSwapRef.current) {
        const previousSwap = pendingSwapRef.current;
        pendingSwapRef.current = null;
        previousSwap();
      }
      clearAllTimers();

      pendingSwapRef.current = onMidpointSwap;
      setState((prev) => ({
        phase: 'entering',
        direction,
        runId: prev.runId + 1,
      }));

      const swapTimer = window.setTimeout(() => {
        const fn = pendingSwapRef.current;
        pendingSwapRef.current = null;
        if (fn) fn();
        window.scrollTo(0, 0);
        setState((prev) => ({ ...prev, phase: 'holding' }));
      }, MIDPOINT_SWAP_MS);

      const exitTimer = window.setTimeout(() => {
        setState((prev) => ({ ...prev, phase: 'exiting' }));
      }, EXIT_START_MS);

      const doneTimer = window.setTimeout(() => {
        setState((prev) => ({ ...prev, phase: 'idle' }));
      }, COMPLETE_MS);

      timersRef.current = [swapTimer, exitTimer, doneTimer];
    },
    [clearAllTimers, prefersReducedMotion]
  );

  return {
    curtainState: state,
    triggerTransition,
  };
}

interface CafeRouteCurtainProps {
  state: CafeCurtainState;
}

export const CafeRouteCurtain: React.FC<CafeRouteCurtainProps> = ({ state }) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion || state.phase === 'idle') {
    return null;
  }

  const isForward = state.direction === 'forward';
  const isExiting = state.phase === 'exiting';
  const enterFromY = isForward ? '100%' : '-100%';
  const exitToY = isForward ? '-100%' : '100%';

  return (
    <div
      key={state.runId}
      aria-hidden="true"
      className="fixed inset-0 z-[90] pointer-events-none overflow-hidden"
    >
      {/* Layer 1: Leading Warm Amber Accent Sheet */}
      <motion.div
        initial={{ y: enterFromY }}
        animate={{ y: isExiting ? exitToY : '0%' }}
        transition={{
          duration: isExiting ? 0.35 : 0.35,
          delay: isExiting ? 0.055 : 0,
          ease: CURTAIN_EASE,
        }}
        className="absolute inset-0 bg-amber-800 will-change-transform"
      />

      {/* Layer 2: Main Warm Sunlit Board-Game-Cafe Linen Sheet */}
      <motion.div
        initial={{ y: enterFromY }}
        animate={{ y: isExiting ? exitToY : '0%' }}
        transition={{
          duration: isExiting ? 0.36 : 0.38,
          delay: isExiting ? 0 : 0.055,
          ease: CURTAIN_EASE,
        }}
        className="absolute inset-0 bg-[#F6EFE4] flex items-center justify-center will-change-transform"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 42%, rgba(217, 119, 6, 0.10), transparent 62%)',
        }}
      >
        {/* Centered TabletopNexus Emblem Only (Zero Text Clutter) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: isForward ? 14 : -14 }}
          animate={
            isExiting
              ? { opacity: 0, scale: 0.96, y: isForward ? -10 : 10 }
              : { opacity: 1, scale: 1, y: 0 }
          }
          transition={{
            duration: isExiting ? 0.18 : 0.32,
            delay: isExiting ? 0 : 0.14,
            ease: LOGO_EASE,
          }}
          className="flex flex-col items-center gap-3.5 select-none"
        >
          <div className="flex items-center gap-3.5">
            <span className="w-12 h-12 rounded-2xl bg-amber-800 text-white flex items-center justify-center shadow-md">
              <Dices className="w-6 h-6" />
            </span>
            <span className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-slate-900">
              TabletopNexus
            </span>
          </div>

          <motion.div
            initial={{ scaleX: 0, opacity: 0.4 }}
            animate={
              isExiting
                ? { scaleX: 0, opacity: 0 }
                : { scaleX: 1, opacity: 1 }
            }
            transition={{
              duration: isExiting ? 0.15 : 0.36,
              delay: isExiting ? 0 : 0.18,
              ease: LOGO_EASE,
            }}
            className="w-28 h-[2px] rounded-full bg-amber-700/75 origin-center"
          />
        </motion.div>
      </motion.div>
    </div>
  );
};
