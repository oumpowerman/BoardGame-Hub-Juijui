import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { prefetchOnIdle } from '../../utils/prefetchOnIdle';
import { prefetchCheeseThief3DCutscenes } from './three3d/CheeseThief3DLazy';

export {
  FAMILY_CUTE_PENALTIES,
  FAMILY_INTERROGATION_PROMPTS,
  getPlayerFamilyFunTitle,
  type FamilyCutePenalty,
  type FamilyInterrogationPrompt,
} from './family/cheeseThiefFamilyData';

export {
  CheeseThiefFamilyInterrogationBox,
  CheeseThiefFamilyPenaltyCard,
  CheeseThiefNightDecoyRhythmBar,
} from './family/CheeseThiefFamilyWidgets';

const loadMidnightChime = () => import('./family/MidnightChimeCutscene');
const loadDawnRooster = () => import('./family/DawnRoosterCutscene');
const loadVerdictDrumroll = () => import('./family/VerdictDrumrollCutscene');

const LazyMidnightChimeCutscene = lazy(() =>
  loadMidnightChime().then((m) => ({ default: m.MidnightChimeCutscene }))
);
const LazyDawnRoosterCutscene = lazy(() =>
  loadDawnRooster().then((m) => ({ default: m.DawnRoosterCutscene }))
);
const LazyVerdictDrumrollCutscene = lazy(() =>
  loadVerdictDrumroll().then((m) => ({ default: m.VerdictDrumrollCutscene }))
);

export function prefetchCheeseThiefCutscenes(): void {
  prefetchOnIdle('cheesethief-2d-cutscenes', [
    loadMidnightChime,
    loadDawnRooster,
    loadVerdictDrumroll,
  ]);
  prefetchCheeseThief3DCutscenes();
}

interface CheeseThiefCinematicCutscenesProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  suppressDawnCutscene?: boolean;
  suppressVerdictCutscene?: boolean;
}

export const CheeseThiefCinematicCutscenes: React.FC<
  CheeseThiefCinematicCutscenesProps
> = ({
  room,
  players,
  suppressDawnCutscene = false,
  suppressVerdictCutscene = false,
}) => {
  const [activeHourCutscene, setActiveHourCutscene] = useState<number | null>(
    null
  );
  const [showDawnCutscene, setShowDawnCutscene] = useState<boolean>(false);
  const [verdictCountdown, setVerdictCountdown] = useState<number | null>(null);

  const prevStatusRef = useRef<string>(room.status);
  const prevHourRef = useRef<number>(room.nightHour || 0);

  // Idle background prefetch right after entering the Cheese Thief room
  useEffect(() => {
    prefetchCheeseThiefCutscenes();
  }, []);

  // 1. Cutscene when Night Hour advances (1:00 to 6:00 AM)
  useEffect(() => {
    const currHour = room.nightHour || 1;
    if (
      room.status === 'night_phases' &&
      currHour !== prevHourRef.current &&
      currHour >= 1 &&
      currHour <= 6
    ) {
      prevHourRef.current = currHour;
      setActiveHourCutscene(currHour);
      const timer = window.setTimeout(() => {
        setActiveHourCutscene(null);
      }, 1450);
      return () => window.clearTimeout(timer);
    }
    if (room.status !== 'night_phases') {
      prevHourRef.current = 0;
      setActiveHourCutscene(null);
    }
  }, [room.status, room.nightHour]);

  // 2. Cutscene when Dawn breaks (entering voting) & 3-2-1 Drumroll when entering game_over
  useEffect(() => {
    const prev = prevStatusRef.current;
    const next = room.status;
    prevStatusRef.current = next;

    if (next === 'voting' && prev !== 'voting' && !suppressDawnCutscene) {
      setShowDawnCutscene(true);
      const timer = window.setTimeout(() => {
        setShowDawnCutscene(false);
      }, 2000);
      return () => window.clearTimeout(timer);
    }

    if (
      next === 'game_over' &&
      prev !== 'game_over' &&
      !suppressVerdictCutscene
    ) {
      setVerdictCountdown(3);
      const t1 = window.setTimeout(() => setVerdictCountdown(2), 650);
      const t2 = window.setTimeout(() => setVerdictCountdown(1), 1300);
      const t3 = window.setTimeout(() => {
        setVerdictCountdown(0);
        try {
          void confetti({
            particleCount: 90,
            spread: 80,
            origin: { y: 0.55 },
            colors: ['#F59E0B', '#FDE047', '#10B981', '#F43F5E'],
          });
        } catch {
          // Ignore in headless tests
        }
      }, 1950);
      const t4 = window.setTimeout(() => setVerdictCountdown(null), 3600);

      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
        window.clearTimeout(t4);
      };
    }
  }, [room.status, suppressDawnCutscene, suppressVerdictCutscene]);

  const accusedPlayer = players.find((p) => p.id === room.accusedPlayerId);

  return (
    <Suspense fallback={null}>
      <AnimatePresence>
        {activeHourCutscene !== null && (
          <LazyMidnightChimeCutscene hour={activeHourCutscene} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showDawnCutscene && <LazyDawnRoosterCutscene />}
      </AnimatePresence>

      <AnimatePresence>
        {verdictCountdown !== null && (
          <LazyVerdictDrumrollCutscene
            countdown={verdictCountdown}
            room={room}
            accusedPlayer={accusedPlayer}
          />
        )}
      </AnimatePresence>
    </Suspense>
  );
};
