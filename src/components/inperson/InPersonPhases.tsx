import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Box, Film, Layers } from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { STEP_LIST } from './phases/phaseUtils';
import { RoleDealStep } from './phases/RoleDealStep';
import { DiceRollStep } from './phases/DiceRollStep';
import { NightTimelineStep } from './phases/NightTimelineStep';
import { FollowerStep } from './phases/FollowerStep';
import { MorningVoteStep } from './phases/MorningVoteStep';
import { GameOverVerdictStep } from './phases/GameOverVerdictStep';
import {
  CheeseThiefCinematicCutscenes,
  CheeseThiefNightDecoyRhythmBar,
} from '../cheesethief/CheeseThiefFamilyAndCutscenes';
import { useCheeseThief3DMode } from '../cheesethief/three3d/useCheeseThief3DMode';
import { LazyCheeseTheft3DCutscene } from '../cheesethief/three3d/CheeseThief3DLazy';

export interface InPersonPhasesProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isPeekingRole: boolean;
  rollingDice: boolean;
  rolledDicePair: number[];
  chosenWakeHour: number | null;
  hourSecondsLeft: number;
  selectedVoteTarget: string;
  debateSecondsLeft: number;
  isLoading: boolean;
  onPeekRoleStart: () => void;
  onPeekRoleEnd: () => void;
  onTogglePeekRole?: () => void;
  onAcknowledgeRole: () => void;
  onRollDiceInCup: () => void;
  onConfirmDiceCupChoice: (primaryHour: number, secondaryHour?: number) => void;
  onGrabCheese: () => void;
  onPeekPlayerCup: (targetPlayerId: string) => void;
  onSelectFollowers: (targetIds: string[]) => void;
  onConfirmFollowerPhase: () => void;
  onAdvanceNightHour: (hour: number) => void;
  onToggleNightPause?: (isPaused: boolean) => void;
  onChangeNightDuration?: (seconds: number) => void;
  onSelectVoteTarget: (targetId: string) => void;
  onCastVote: () => void;
  onPlayAgain: () => void;
  onOpenScoreModal?: () => void;
  onForceAdvancePhase?: () => void;
}

export const InPersonPhases: React.FC<InPersonPhasesProps> = ({
  currentRoom,
  players,
  currentUid,
  isPeekingRole,
  rollingDice,
  rolledDicePair,
  chosenWakeHour,
  hourSecondsLeft,
  selectedVoteTarget,
  debateSecondsLeft,
  isLoading,
  onPeekRoleStart,
  onPeekRoleEnd,
  onTogglePeekRole,
  onAcknowledgeRole,
  onRollDiceInCup,
  onConfirmDiceCupChoice,
  onGrabCheese,
  onPeekPlayerCup,
  onSelectFollowers,
  onConfirmFollowerPhase,
  onAdvanceNightHour,
  onToggleNightPause,
  onChangeNightDuration,
  onSelectVoteTarget,
  onCastVote,
  onPlayAgain,
  onOpenScoreModal,
  onForceAdvancePhase,
}) => {
  const [selectedFollowerTargets, setSelectedFollowerTargets] = useState<
    string[]
  >([]);

  const {
    displayMode,
    is3DEnabled,
    webglAvailable,
    setDisplayMode,
    handleWebGLFallback,
  } = useCheeseThief3DMode();

  // 3D Cheese Theft Cutscene State
  const [theftCutscene, setTheftCutscene] = useState<{
    open: boolean;
    variant: 'thief_self' | 'witness' | 'mystery_dawn';
  }>({ open: false, variant: 'mystery_dawn' });

  const hasSeenTheftCutsceneRef = useRef<boolean>(false);
  const prevCheeseStolenRef = useRef<boolean>(Boolean(currentRoom.cheeseStolen));
  const prevPhaseRef = useRef<string>(currentRoom.status);

  const totalPlayers = players.length;
  const isFourPlayerDualDice = totalPlayers === 4;
  const myPlayer = players.find((p) => p.id === currentUid);
  const myWakeHour = myPlayer?.diceHour || chosenWakeHour || 0;
  const mySecondHour = myPlayer?.secondaryDiceHour || 0;

  // In 4-player mode, Cheese Thief wakes on BOTH dice hours; Sleepyheads wake on their chosen 1 die hour
  const isMyHour =
    currentRoom.nightHour === myWakeHour ||
    (isFourPlayerDualDice &&
      myPlayer?.role === 'cheese_thief' &&
      mySecondHour > 0 &&
      currentRoom.nightHour === mySecondHour);

  const thiefPlayer = players.find((p) => p.role === 'cheese_thief');

  // Reset per-round cutscene tracker on new rounds
  useEffect(() => {
    if (
      currentRoom.status === 'role_deal' ||
      currentRoom.status === 'dice_roll' ||
      currentRoom.status === 'lobby'
    ) {
      hasSeenTheftCutsceneRef.current = false;
      setTheftCutscene((prev) => (prev.open ? { ...prev, open: false } : prev));
    }
  }, [currentRoom.status, currentRoom.id]);

  // Trigger 3D Theft Cutscene for a co-awake witness when cheese is stolen during stolenHour
  useEffect(() => {
    const nowStolen = Boolean(currentRoom.cheeseStolen);
    const wasStolen = prevCheeseStolenRef.current;
    prevCheeseStolenRef.current = nowStolen;

    if (
      is3DEnabled &&
      nowStolen &&
      !wasStolen &&
      currentRoom.status === 'night_phases' &&
      isMyHour &&
      currentRoom.nightHour === currentRoom.stolenHour &&
      myPlayer?.role !== 'cheese_thief' &&
      !hasSeenTheftCutsceneRef.current
    ) {
      hasSeenTheftCutsceneRef.current = true;
      setTheftCutscene({ open: true, variant: 'witness' });
    }
  }, [
    is3DEnabled,
    currentRoom.cheeseStolen,
    currentRoom.status,
    currentRoom.nightHour,
    currentRoom.stolenHour,
    isMyHour,
    myPlayer?.role,
  ]);

  // Trigger anonymous 3D Theft Flashback Cutscene at Dawn (voting) if player didn't see it live at night
  useEffect(() => {
    const prev = prevPhaseRef.current;
    const next = currentRoom.status;
    prevPhaseRef.current = next;

    if (
      is3DEnabled &&
      next === 'voting' &&
      (prev === 'night_phases' || prev === 'follower_phase') &&
      !hasSeenTheftCutsceneRef.current
    ) {
      hasSeenTheftCutsceneRef.current = true;
      setTheftCutscene({ open: true, variant: 'mystery_dawn' });
    }
  }, [is3DEnabled, currentRoom.status]);

  const handleGrabCheeseWithCutscene = () => {
    onGrabCheese();
    if (is3DEnabled) {
      hasSeenTheftCutsceneRef.current = true;
      setTheftCutscene({ open: true, variant: 'thief_self' });
    }
  };

  // Who else is awake at the current nightHour?
  const awakePlayersAtCurrentHour = players.filter((p) => {
    const wakesPrimary = p.diceHour === currentRoom.nightHour;
    const wakesSecondary =
      isFourPlayerDualDice &&
      p.role === 'cheese_thief' &&
      (p.secondaryDiceHour || 0) === currentRoom.nightHour;
    return wakesPrimary || wakesSecondary;
  });

  const coAwakeWithMeNow = awakePlayersAtCurrentHour.filter(
    (p) => p.id !== currentUid
  );

  // Co-awake players during my primary wake hour (for morning summary)
  const coAwakeInMyPrimaryHour = players.filter((p) => {
    if (p.id === currentUid) return false;
    return (
      p.diceHour === myWakeHour ||
      (isFourPlayerDualDice &&
        p.role === 'cheese_thief' &&
        (p.secondaryDiceHour || 0) === myWakeHour)
    );
  });

  const activeStepNumber =
    STEP_LIST.find((s) => s.phases.includes(currentRoom.status))?.step || 2;

  const toggleFollowerSelection = (pid: string, maxNeeded: number) => {
    setSelectedFollowerTargets((prev) => {
      if (prev.includes(pid)) {
        return prev.filter((id) => id !== pid);
      }
      if (prev.length >= maxNeeded) {
        return [...prev.slice(1), pid];
      }
      return [...prev, pid];
    });
  };

  const followersList = players.filter(
    (p) => p.isFollower || currentRoom.followerIds?.includes(p.id)
  );
  const isHost = currentRoom.hostId === currentUid;

  return (
    <div className="space-y-4 pb-6">
      {/* Compact Display Mode Switcher Bar (3D Default on Mobile / Instant 2D Toggle) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
          <Box className="w-4 h-4 text-amber-600" />
          <span>โหมดแสดงผลมือถือ</span>
        </div>

        <div className="flex items-center gap-2">
          {is3DEnabled &&
            (currentRoom.status === 'voting' ||
              currentRoom.status === 'game_over') && (
              <button
                type="button"
                onClick={() =>
                  setTheftCutscene({ open: true, variant: 'mystery_dawn' })
                }
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
              >
                <Film className="w-3.5 h-3.5 text-amber-700" />
                <span>ดูคัทซีน 3D</span>
              </button>
            )}

          <div
            role="group"
            aria-label="สลับโหมดแสดงผล 3D หรือ 2D"
            className="inline-flex rounded-xl border border-amber-300 bg-amber-50/90 p-0.5 shadow-2xs"
          >
            <button
              type="button"
              disabled={!webglAvailable}
              onClick={() => setDisplayMode('3d')}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-black transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                displayMode === '3d' && webglAvailable
                  ? 'bg-amber-400 text-amber-950 shadow-xs'
                  : 'text-amber-900/70 hover:text-amber-950'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('2d')}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-black transition-all cursor-pointer ${
                displayMode === '2d' || !webglAvailable
                  ? 'bg-amber-400 text-amber-950 shadow-xs'
                  : 'text-amber-900/70 hover:text-amber-950'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2D</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6-Step Progress Bar */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 p-2 bg-white/90 border border-amber-200/80 rounded-2xl">
        {STEP_LIST.map((item) => {
          const isCurrent = item.step === activeStepNumber;
          const isCompleted = item.step < activeStepNumber;
          return (
            <div
              key={item.step}
              className={`py-2 px-1.5 rounded-xl text-center transition-all ${
                isCurrent
                  ? 'bg-amber-400 text-amber-950 font-extrabold shadow-2xs'
                  : isCompleted
                  ? 'bg-emerald-100 text-emerald-900 font-bold'
                  : 'bg-slate-50 text-slate-400 font-medium'
              }`}
            >
              <div className="text-[10px] font-mono leading-tight">STEP {item.step}</div>
              <div className="text-[11px] leading-tight mt-0.5 truncate">{item.label}</div>
            </div>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {/* STEP 2: INITIAL ROLE CARD DEAL */}
        {currentRoom.status === 'role_deal' && (
          <RoleDealStep
            currentRoom={currentRoom}
            players={players}
            myPlayer={myPlayer}
            isHost={isHost}
            isPeekingRole={isPeekingRole}
            onTogglePeekRole={onTogglePeekRole}
            onPeekRoleStart={onPeekRoleStart}
            onPeekRoleEnd={onPeekRoleEnd}
            onAcknowledgeRole={onAcknowledgeRole}
            onForceAdvancePhase={onForceAdvancePhase}
          />
        )}

        {/* STEP 3: ROLL DICE IN CUP & SLIDE CUP TOWARD THE CHEESE */}
        {currentRoom.status === 'dice_roll' && (
          <DiceRollStep
            players={players}
            myPlayer={myPlayer}
            isHost={isHost}
            isFourPlayerDualDice={isFourPlayerDualDice}
            rollingDice={rollingDice}
            rolledDicePair={rolledDicePair}
            is3DEnabled={is3DEnabled}
            onWebGLFallback={handleWebGLFallback}
            onRollDiceInCup={onRollDiceInCup}
            onConfirmDiceCupChoice={onConfirmDiceCupChoice}
            onForceAdvancePhase={onForceAdvancePhase}
          />
        )}

        {/* STEP 4A: NIGHT PHASE (1:00 - 6:00 AM) */}
        {currentRoom.status === 'night_phases' && (
          <div className="space-y-3">
            <CheeseThiefNightDecoyRhythmBar
              currentHour={currentRoom.nightHour || 1}
            />
            <NightTimelineStep
              currentRoom={currentRoom}
              players={players}
              currentUid={currentUid}
              myPlayer={myPlayer}
              thiefPlayer={thiefPlayer}
              isFourPlayerDualDice={isFourPlayerDualDice}
              myWakeHour={myWakeHour}
              mySecondHour={mySecondHour}
              isMyHour={isMyHour}
              coAwakeWithMeNow={coAwakeWithMeNow}
              hourSecondsLeft={hourSecondsLeft}
              is3DEnabled={is3DEnabled}
              is3DCutsceneOpen={is3DEnabled && theftCutscene.open}
              onWebGLFallback={handleWebGLFallback}
              onGrabCheese={handleGrabCheeseWithCutscene}
              onPeekPlayerCup={onPeekPlayerCup}
              onAdvanceNightHour={onAdvanceNightHour}
              onToggleNightPause={onToggleNightPause}
              onChangeNightDuration={onChangeNightDuration}
            />
          </div>
        )}

        {/* STEP 4B: FOLLOWER PHASE (5-8 PLAYERS) */}
        {currentRoom.status === 'follower_phase' && (
          <FollowerStep
            currentRoom={currentRoom}
            players={players}
            currentUid={currentUid}
            myPlayer={myPlayer}
            thiefPlayer={thiefPlayer}
            followersList={followersList}
            selectedFollowerTargets={selectedFollowerTargets}
            onToggleFollowerSelection={toggleFollowerSelection}
            onSelectFollowers={onSelectFollowers}
            onConfirmFollowerPhase={onConfirmFollowerPhase}
          />
        )}

        {/* STEP 5: MORNING DEBATE & SIMULTANEOUS VOTE */}
        {currentRoom.status === 'voting' && (
          <MorningVoteStep
            currentRoom={currentRoom}
            players={players}
            currentUid={currentUid}
            myPlayer={myPlayer}
            thiefPlayer={thiefPlayer}
            followersList={followersList}
            myWakeHour={myWakeHour}
            mySecondHour={mySecondHour}
            coAwakeInMyPrimaryHour={coAwakeInMyPrimaryHour}
            debateSecondsLeft={debateSecondsLeft}
            selectedVoteTarget={selectedVoteTarget}
            isLoading={isLoading}
            onSelectVoteTarget={onSelectVoteTarget}
            onCastVote={onCastVote}
          />
        )}

        {/* STEP 6: FLIP ACCUSED CARD & WIN CONDITION VERDICT */}
        {currentRoom.status === 'game_over' && (
          <GameOverVerdictStep
            currentRoom={currentRoom}
            players={players}
            currentUid={currentUid}
            isLoading={isLoading}
            onPlayAgain={onPlayAgain}
            onOpenScoreModal={onOpenScoreModal}
          />
        )}
      </AnimatePresence>

      {/* Fullscreen 3D Cheese Theft Cutscene (Skippable Anytime) */}
      <LazyCheeseTheft3DCutscene
        isOpen={is3DEnabled && theftCutscene.open}
        variant={theftCutscene.variant}
        thiefName={thiefPlayer?.name}
        onComplete={() => setTheftCutscene((prev) => ({ ...prev, open: false }))}
        onSkip={() => setTheftCutscene((prev) => ({ ...prev, open: false }))}
      />

      {/* Suspenseful Framer Motion Cutscenes (Midnight Chime, Dawn Rooster Alarm, 3-2-1 Suspect Flip) */}
      <CheeseThiefCinematicCutscenes
        room={currentRoom}
        players={players}
        suppressDawnCutscene={is3DEnabled}
      />
    </div>
  );
};
