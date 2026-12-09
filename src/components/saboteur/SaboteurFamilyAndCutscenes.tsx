import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FirestoreRoom } from '../../firebase/tableService';
import { prefetchOnIdle } from '../../utils/prefetchOnIdle';

export {
  SABOTEUR_DWARF_INTERROGATION_CARDS,
  SABOTEUR_FAMILY_CUTE_PENALTIES,
  getSaboteurDwarfFamilyTitle,
  type DwarfFamilyMissionPrompt,
} from './cutscenes/saboteurFamilyData';

export {
  SaboteurDwarfMissionCardBox,
  SaboteurGoldSplitAndPenaltyCard,
  SaboteurPickaxeRhythmSoundcheckBar,
} from './cutscenes/SaboteurFamilyWidgets';

const loadGoalFlip = () => import('./cutscenes/GoalFlipCutscene');
const loadRockfallTremor = () => import('./cutscenes/RockfallTremorCutscene');
const loadActionProjectile = () =>
  import('./cutscenes/ActionProjectileCutscene');

const LazyGoalFlipCutscene = lazy(() =>
  loadGoalFlip().then((m) => ({ default: m.GoalFlipCutscene }))
);
const LazyRockfallTremorCutscene = lazy(() =>
  loadRockfallTremor().then((m) => ({ default: m.RockfallTremorCutscene }))
);
const LazyActionProjectileCutscene = lazy(() =>
  loadActionProjectile().then((m) => ({ default: m.ActionProjectileCutscene }))
);

export function prefetchSaboteurCutscenes(): void {
  prefetchOnIdle('saboteur-cutscenes', [
    loadGoalFlip,
    loadRockfallTremor,
    loadActionProjectile,
  ]);
}

/**
 * Suspenseful Framer Motion Cutscenes Overlay for Saboteur 2
 */
export const SaboteurCinematicCutscenes: React.FC<{
  room: FirestoreRoom;
}> = ({ room }) => {
  const lastEvent = room.sabLastEvent;
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [countdownStep, setCountdownStep] = useState<number>(3);
  const [goalCardFlipped, setGoalCardFlipped] = useState<boolean>(false);
  const lastShownEventIdRef = useRef<string | null>(null);

  // Idle background prefetch upon entering a Saboteur room
  useEffect(() => {
    prefetchSaboteurCutscenes();
  }, []);

  useEffect(() => {
    if (!lastEvent?.id) return;
    if (lastShownEventIdRef.current === lastEvent.id) return;

    const cinematicTypes: NonNullable<FirestoreRoom['sabLastEvent']>['type'][] =
      [
        'goal_gold',
        'goal_stone',
        'rockfall',
        'break_tool',
        'fix_tool',
        'discard_repair',
        'jail',
        'free_jail',
        'theft_steal',
      ];

    if (!cinematicTypes.includes(lastEvent.type)) {
      return;
    }

    lastShownEventIdRef.current = lastEvent.id;
    setActiveEventId(lastEvent.id);

    const isGoalEvent =
      lastEvent.type === 'goal_gold' || lastEvent.type === 'goal_stone';

    if (isGoalEvent) {
      setCountdownStep(3);
      setGoalCardFlipped(false);

      const t1 = window.setTimeout(() => setCountdownStep(2), 650);
      const t2 = window.setTimeout(() => setCountdownStep(1), 1300);
      const t3 = window.setTimeout(() => {
        setCountdownStep(0);
        setGoalCardFlipped(true);
      }, 1950);
      const tEnd = window.setTimeout(() => {
        setActiveEventId((curr) => (curr === lastEvent.id ? null : curr));
      }, 4300);

      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
        window.clearTimeout(tEnd);
      };
    }

    const duration = lastEvent.type === 'rockfall' ? 2500 : 2300;
    const timer = window.setTimeout(() => {
      setActiveEventId((curr) => (curr === lastEvent.id ? null : curr));
    }, duration);

    return () => window.clearTimeout(timer);
  }, [lastEvent?.id, lastEvent?.type]);

  const showOverlay = Boolean(
    lastEvent && activeEventId && lastEvent.id === activeEventId
  );

  if (!showOverlay || !lastEvent) return null;

  const isGoalReveal =
    lastEvent.type === 'goal_gold' || lastEvent.type === 'goal_stone';
  const isGoldFound = lastEvent.type === 'goal_gold';
  const isRockfall = lastEvent.type === 'rockfall';
  const dismiss = () => setActiveEventId(null);

  return (
    <AnimatePresence>
      <motion.div
        key={lastEvent.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 select-none"
        onClick={dismiss}
      >
        <Suspense fallback={null}>
          {isGoalReveal && (
            <LazyGoalFlipCutscene
              isGoldFound={isGoldFound}
              summaryTh={lastEvent.summaryTh}
              countdownStep={countdownStep}
              goalCardFlipped={goalCardFlipped}
              onDismiss={dismiss}
            />
          )}

          {isRockfall && (
            <LazyRockfallTremorCutscene
              actorName={lastEvent.actorName}
              summaryTh={lastEvent.summaryTh}
            />
          )}

          {!isGoalReveal && !isRockfall && (
            <LazyActionProjectileCutscene lastEvent={lastEvent} />
          )}
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
};
