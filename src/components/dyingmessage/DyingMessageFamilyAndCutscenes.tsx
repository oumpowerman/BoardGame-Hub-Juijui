import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FirestoreRoom } from '../../firebase/tableService';
import { prefetchOnIdle } from '../../utils/prefetchOnIdle';

export {
  DYING_MESSAGE_ACTING_PROMPTS,
  DYING_MESSAGE_CUTE_PENALTIES,
  getDyingMessageDetectiveFamilyTitle,
  type DyingMessageActingPrompt,
} from './cutscenes/dyingMessageFamilyData';

export {
  DyingMessageDetectiveActingBox,
  DyingMessageMedalAndPenaltyCard,
  DyingMessageSirenHeartbeatBar,
} from './cutscenes/DyingMessageFamilyWidgets';

const loadCrimeSceneTape = () => import('./cutscenes/CrimeSceneTapeCutscene');
const loadGhostClue = () => import('./cutscenes/GhostClueCutscene');
const loadArrestVerdict = () => import('./cutscenes/ArrestVerdictCutscene');

const LazyCrimeSceneTapeCutscene = lazy(() =>
  loadCrimeSceneTape().then((m) => ({ default: m.CrimeSceneTapeCutscene }))
);
const LazyGhostClueCutscene = lazy(() =>
  loadGhostClue().then((m) => ({ default: m.GhostClueCutscene }))
);
const LazyArrestVerdictCutscene = lazy(() =>
  loadArrestVerdict().then((m) => ({ default: m.ArrestVerdictCutscene }))
);

export function prefetchDyingMessageCutscenes(): void {
  prefetchOnIdle('dyingmessage-cutscenes', [
    loadCrimeSceneTape,
    loadGhostClue,
    loadArrestVerdict,
  ]);
}

/**
 * Suspenseful Framer Motion Cutscenes Overlay for Dying Message
 */
export const DyingMessageCinematicCutscenes: React.FC<{
  room: FirestoreRoom;
  onActiveChange?: (isActive: boolean) => void;
}> = ({ room, onActiveChange }) => {
  const [activeCutsceneKey, setActiveCutsceneKey] = useState<string | null>(
    null
  );
  const [cutsceneKind, setCutsceneKind] = useState<
    'crime_scene' | 'ghost_clue' | 'arrest_verdict' | null
  >(null);
  const [countdown, setCountdown] = useState<number>(3);
  const [fileOpened, setFileOpened] = useState<boolean>(false);
  const lastShownKeyRef = useRef<string | null>(null);

  const roundNum = room.dmRoundNumber || 1;

  // Idle background prefetch upon entering a Dying Message room
  useEffect(() => {
    prefetchDyingMessageCutscenes();
  }, []);

  useEffect(() => {
    const status = room.status;

    if (status === 'dm_night_kill' || status === 'dm_victim_clue') {
      const key = `${room.id}_${status}_r${roundNum}_${room.dmVictimId || 'none'}`;
      if (lastShownKeyRef.current === key) return;
      lastShownKeyRef.current = key;
      setActiveCutsceneKey(key);
      setCutsceneKind('crime_scene');
      const timer = window.setTimeout(() => {
        setActiveCutsceneKey((curr) => (curr === key ? null : curr));
      }, 2700);
      return () => window.clearTimeout(timer);
    }

    if (status === 'dm_day_discussion') {
      const key = `${room.id}_day_r${roundNum}`;
      if (lastShownKeyRef.current === key) return;
      lastShownKeyRef.current = key;
      setActiveCutsceneKey(key);
      setCutsceneKind('ghost_clue');
      const timer = window.setTimeout(() => {
        setActiveCutsceneKey((curr) => (curr === key ? null : curr));
      }, 2600);
      return () => window.clearTimeout(timer);
    }

    if (status === 'dm_round_verdict' || status === 'dm_game_over') {
      const key = `${room.id}_${status}_r${roundNum}_${room.dmLastEliminatedId || room.winnerTeam}`;
      if (lastShownKeyRef.current === key) return;
      lastShownKeyRef.current = key;
      setActiveCutsceneKey(key);
      setCutsceneKind('arrest_verdict');
      setCountdown(3);
      setFileOpened(false);

      const t1 = window.setTimeout(() => setCountdown(2), 620);
      const t2 = window.setTimeout(() => setCountdown(1), 1240);
      const t3 = window.setTimeout(() => {
        setCountdown(0);
        setFileOpened(true);
      }, 1860);
      const tEnd = window.setTimeout(() => {
        setActiveCutsceneKey((curr) => (curr === key ? null : curr));
      }, 4200);

      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
        window.clearTimeout(tEnd);
      };
    }
  }, [
    room.id,
    room.status,
    roundNum,
    room.dmVictimId,
    room.dmLastEliminatedId,
    room.winnerTeam,
  ]);

  const isCutsceneVisible = Boolean(activeCutsceneKey && cutsceneKind);

  useEffect(() => {
    onActiveChange?.(isCutsceneVisible);
    return () => {
      onActiveChange?.(false);
    };
  }, [isCutsceneVisible, onActiveChange]);

  if (!isCutsceneVisible || !activeCutsceneKey || !cutsceneKind) return null;

  const dismiss = () => setActiveCutsceneKey(null);

  return (
    <AnimatePresence>
      <motion.div
        key={activeCutsceneKey}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={dismiss}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4 select-none overflow-hidden"
      >
        <Suspense fallback={null}>
          {cutsceneKind === 'crime_scene' && (
            <LazyCrimeSceneTapeCutscene
              room={room}
              roundNum={roundNum}
              onDismiss={dismiss}
            />
          )}
          {cutsceneKind === 'ghost_clue' && (
            <LazyGhostClueCutscene room={room} roundNum={roundNum} />
          )}
          {cutsceneKind === 'arrest_verdict' && (
            <LazyArrestVerdictCutscene
              room={room}
              countdown={countdown}
              fileOpened={fileOpened}
              onDismiss={dismiss}
            />
          )}
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
};
