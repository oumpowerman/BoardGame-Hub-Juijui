import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  executeDeadLastAmbushRevenge,
  isAutoControlledSeat,
  revealDeadLastVotes,
  submitDeadLastShowdownChoice,
  submitDeadLastVote,
  updateDeadLastSpeakerMode,
} from '../../firebase/tableService';
import {
  TtsStatusSnapshot,
  thaiGameMaster,
} from '../../utils/thaiGameMasterTTS';
import { tableAudio } from '../../utils/tableAudio';
import { DeadLastShowdownChoice } from '../../data/deadLastData';

interface UseDeadLastGameMasterProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
}

export function useDeadLastGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseDeadLastGameMasterProps) {
  const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(true);
  const [ttsSnapshot, setTtsSnapshot] = useState<TtsStatusSnapshot>(() =>
    thaiGameMaster.getStatusSnapshot()
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const lastPhaseKeyRef = useRef<string>('');
  const lastEventIdRef = useRef<string>('');
  const warned30sKeyRef = useRef<string>('');
  const autoRevealedDeadlineRef = useRef<string>('');
  const lastTickSecRef = useRef<number>(-1);

  const isHost = activeRoom?.hostId === currentUid;
  const activeSpeakerMode: 'ipad' | 'host' = activeRoom?.dlIpadConnected
    ? activeRoom.dlSpeakerMode === 'host'
      ? 'host'
      : 'ipad'
    : 'host';

  const isDesignatedSpeaker = activeRoom
    ? activeRoom.dlIpadConnected
      ? activeSpeakerMode === 'host'
        ? isHost
        : isIpadBoardView
      : isHost
    : false;

  const shouldSpeakOnThisDevice = isVoiceEnabled && isDesignatedSpeaker;

  useEffect(() => {
    const unsub = thaiGameMaster.subscribeStatus(setTtsSnapshot);
    return () => unsub();
  }, []);

  // Passive audio unlock on first pointer/keyboard gesture
  useEffect(() => {
    if (!activeRoom || typeof window === 'undefined') return;
    const unlock = () => {
      thaiGameMaster.unlockFromUserGesture();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [activeRoom?.id]);

  useEffect(() => {
    return () => {
      thaiGameMaster.cancel();
    };
  }, []);

  // 1. Collusion Countdown Timer + 30s GM Callout + Final 10s Ticks + Auto-Reveal
  useEffect(() => {
    if (
      !activeRoom ||
      activeRoom.status !== 'dl_collusion' ||
      !activeRoom.dlPhaseDeadline
    ) {
      setRemainingSeconds(null);
      lastTickSecRef.current = -1;
      return;
    }

    const deadlineMs = new Date(activeRoom.dlPhaseDeadline).getTime();
    if (Number.isNaN(deadlineMs)) {
      setRemainingSeconds(null);
      return;
    }

    const updateTick = () => {
      const diffMs = deadlineMs - Date.now();
      const secs = Math.max(0, Math.ceil(diffMs / 1000));
      setRemainingSeconds(secs);

      // 30-second Thai GM warning
      const warnKey = `${activeRoom.id}_${activeRoom.dlPhaseDeadline}_30s`;
      if (
        secs === 30 &&
        shouldSpeakOnThisDevice &&
        warned30sKeyRef.current !== warnKey &&
        (activeRoom.dlCollusionDurationSeconds ?? 90) >= 60
      ) {
        warned30sKeyRef.current = warnKey;
        thaiGameMaster.speakClip('dl_collusion_30s', warnKey, undefined, false);
      }

      // Final 10-second heist watch ticks on designated speaker
      if (secs > 0 && secs <= 10 && secs !== lastTickSecRef.current) {
        lastTickSecRef.current = secs;
        if (isDesignatedSpeaker) {
          tableAudio.playDeadLastTick(secs <= 3);
        }
      }

      // Auto-trigger reveal when timer hits 0 (Host or iPad triggers once)
      if (
        secs <= 0 &&
        (isHost || isIpadBoardView) &&
        autoRevealedDeadlineRef.current !== activeRoom.dlPhaseDeadline
      ) {
        autoRevealedDeadlineRef.current = activeRoom.dlPhaseDeadline || '';
        void revealDeadLastVotes(activeRoom.id);
      }
    };

    updateTick();
    const interval = window.setInterval(updateTick, 250);
    return () => window.clearInterval(interval);
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dlPhaseDeadline,
    activeRoom?.dlCollusionDurationSeconds,
    isDesignatedSpeaker,
    isHost,
    isIpadBoardView,
    shouldSpeakOnThisDevice,
  ]);

  // 2. Phase-level Thai GM Narration & Dramatic SFX
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') {
      lastPhaseKeyRef.current = '';
      lastEventIdRef.current = '';
      return;
    }
    if (!shouldSpeakOnThisDevice) return;

    const round = activeRoom.dlRoundNumber || 1;
    const turn = activeRoom.dlVoteTurnNumber || 1;
    const phaseKey = `${activeRoom.id}_${activeRoom.status}_r${round}_t${turn}`;
    if (lastPhaseKeyRef.current === phaseKey) return;
    lastPhaseKeyRef.current = phaseKey;

    if (activeRoom.status === 'dl_collusion') {
      tableAudio.playDeadLastGoldClink();
      if (turn === 1) {
        thaiGameMaster.speakClip(
          'dl_round_start',
          phaseKey,
          `รอบที่ ${round}`,
          true,
          'before'
        );
      } else {
        const aliveCount = activeRoom.dlAliveIds?.length || 0;
        thaiGameMaster.speak(
          `เหลือผู้รอดชีวิต ${aliveCount} คน! เริ่มช่วงสมคบคิดรอบโหวตที่ ${turn}`,
          phaseKey,
          0.98,
          1.0,
          true
        );
      }
    } else if (activeRoom.status === 'dl_vote_reveal') {
      tableAudio.playDeadLastRevealSlam();
      const elimCount = activeRoom.dlLastVoteResult?.eliminated?.length ?? 0;
      if (elimCount > 0) {
        window.setTimeout(() => tableAudio.playDeadLastEliminate(), 320);
      }
      thaiGameMaster.speakClip(
        'dl_vote_reveal',
        phaseKey,
        activeRoom.dlLastVoteResult?.summaryTh,
        true,
        'after'
      );
    } else if (activeRoom.status === 'dl_ambush_revenge') {
      tableAudio.playDeadLastAmbush();
      const firstAmbusherId = activeRoom.dlPendingAmbushers?.[0]?.ambusherId;
      const ambusherName = players.find((p) => p.id === firstAmbusherId)?.name;
      thaiGameMaster.speakClip(
        'dl_ambush_success',
        phaseKey,
        ambusherName
          ? `คุณ ${ambusherName} ซุ่มโจมตีสำเร็จ! เลือกกำจัดคนที่โหวตคุณได้เลย`
          : undefined,
        true,
        'after'
      );
    } else if (activeRoom.status === 'dl_showdown') {
      tableAudio.playSuspensePulse();
      thaiGameMaster.speakClip(
        'dl_showdown_start',
        phaseKey,
        activeRoom.dlIsTiebreakerShowdown
          ? 'รอบตัดสินไทเบรกเกอร์คะแนนนำเท่ากัน!'
          : undefined,
        true,
        'before'
      );
    } else if (activeRoom.status === 'dl_round_end') {
      const summary = activeRoom.dlRoundSummary;
      if (summary?.outcomeType === 'no_survivors') {
        tableAudio.playDeadLastEliminate();
        thaiGameMaster.speakClip('dl_no_survivors', phaseKey, undefined, true);
      } else if (activeRoom.dlShowdownResult?.isDoubleSteal) {
        tableAudio.playDeadLastEliminate();
        thaiGameMaster.speakClip('dl_double_steal', phaseKey, undefined, true);
      } else {
        tableAudio.playDeadLastGoldClink();
        thaiGameMaster.speak(
          summary?.summaryTh || 'สรุปการแบ่งทองคำประจำรอบ!',
          phaseKey,
          0.98,
          1.0,
          true
        );
      }
    } else if (activeRoom.status === 'dl_game_over') {
      tableAudio.playGoldFoundFanfare();
      const winnerName = activeRoom.dlWinnerName || 'ผู้ชนะ';
      const winScore = activeRoom.dlWinnerId
        ? activeRoom.dlScores?.[activeRoom.dlWinnerId] ?? 0
        : 0;
      thaiGameMaster.speakClip(
        'dl_game_over',
        phaseKey,
        `คุณ ${winnerName} ชนะไปด้วยคะแนนรวม ${winScore} แต้ม!`,
        true,
        'after'
      );
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dlRoundNumber,
    activeRoom?.dlVoteTurnNumber,
    activeRoom?.dlAliveIds,
    activeRoom?.dlLastVoteResult?.summaryTh,
    activeRoom?.dlLastVoteResult?.eliminated,
    activeRoom?.dlPendingAmbushers,
    activeRoom?.dlIsTiebreakerShowdown,
    activeRoom?.dlRoundSummary,
    activeRoom?.dlShowdownResult?.isDoubleSteal,
    activeRoom?.dlWinnerId,
    activeRoom?.dlWinnerName,
    activeRoom?.dlScores,
    players,
    shouldSpeakOnThisDevice,
  ]);

  // 3. Event-level SFX for Ambush Revenge follow-ups
  useEffect(() => {
    if (!activeRoom?.dlLastEvent) return;
    const evt = activeRoom.dlLastEvent;
    if (lastEventIdRef.current === evt.id) return;
    lastEventIdRef.current = evt.id;

    if (evt.type === 'ambush_revenge' && isDesignatedSpeaker) {
      tableAudio.playDeadLastEliminate();
    }
  }, [activeRoom?.dlLastEvent, isDesignatedSpeaker]);

  // 4. Coalition-Aware Practice Bot AI (Collusion Voting, Ambush Revenge, Showdown)
  useEffect(() => {
    if (!activeRoom) return;
    const isPrimaryController =
      (isHost || isIpadBoardView) &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible';
    const failoverOffsetMs = isPrimaryController ? 0 : 2200;

    // 4A. Bots vote during dl_collusion (forming a realistic leader-targeting coalition)
    if (activeRoom.status === 'dl_collusion') {
      const aliveIds = activeRoom.dlAliveIds || [];
      const alivePlayers = players.filter((p) => aliveIds.includes(p.id));
      const pendingBots = alivePlayers.filter(
        (p) => !p.dlVoteTargetId && isAutoControlledSeat(p, currentUid)
      );
      if (pendingBots.length === 0) return;

      const timer = window.setTimeout(async () => {
        try {
          const scores = activeRoom.dlScores || {};
          // Pick a coalition consensus target (highest-scoring living player, seeded stably per round+turn)
          const sortedByThreat = [...alivePlayers].sort(
            (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
          );
          const primaryTarget = sortedByThreat[0];
          const secondaryTarget = sortedByThreat[1] || sortedByThreat[0];

          const bot = pendingBots[0];
          let choice: string;

          // If this bot IS the top threat, 45% chance to play AMBUSH!
          if (primaryTarget && bot.id === primaryTarget.id) {
            choice = Math.random() < 0.45 ? 'AMBUSH' : secondaryTarget.id;
          } else {
            // 78% join coalition against primary threat, 12% vote secondary, 10% bluff AMBUSH
            const roll = Math.random();
            if (roll < 0.78 && primaryTarget) {
              choice = primaryTarget.id;
            } else if (roll < 0.9 && secondaryTarget && secondaryTarget.id !== bot.id) {
              choice = secondaryTarget.id;
            } else {
              const fallback = alivePlayers.find((p) => p.id !== bot.id);
              choice = roll > 0.95 ? 'AMBUSH' : fallback?.id || 'AMBUSH';
            }
          }

          await submitDeadLastVote(activeRoom.id, bot.id, choice);
        } catch {
          // Ignore transient race errors
        }
      }, 1100 + Math.floor(Math.random() * 650) + failoverOffsetMs);

      return () => window.clearTimeout(timer);
    }

    // 4B. Bot executes Ambush Revenge if it survived via Ambush
    if (
      activeRoom.status === 'dl_ambush_revenge' &&
      (activeRoom.dlPendingAmbushers?.length || 0) > 0
    ) {
      const entry = activeRoom.dlPendingAmbushers![0];
      const botAmbusher = players.find((p) => p.id === entry.ambusherId);
      if (!botAmbusher || !isAutoControlledSeat(botAmbusher, currentUid)) return;
      if (entry.voterIds.length === 0) return;

      const timer = window.setTimeout(async () => {
        try {
          const scores = activeRoom.dlScores || {};
          const sortedVoters = [...entry.voterIds].sort(
            (a, b) => (scores[b] ?? 0) - (scores[a] ?? 0)
          );
          await executeDeadLastAmbushRevenge(
            activeRoom.id,
            botAmbusher.id,
            sortedVoters[0]
          );
        } catch {
          // Ignore transient errors
        }
      }, 1300 + failoverOffsetMs);

      return () => window.clearTimeout(timer);
    }

    // 4C. Bot Final Showdown Decision (Share / Steal / Grab One & Go)
    if (activeRoom.status === 'dl_showdown') {
      const aliveIds = activeRoom.dlAliveIds || [];
      const pendingBot = players.find(
        (p) =>
          aliveIds.includes(p.id) &&
          !p.dlShowdownChoice &&
          isAutoControlledSeat(p, currentUid)
      );
      if (!pendingBot) return;

      const timer = window.setTimeout(async () => {
        try {
          const roll = Math.random();
          const choice: DeadLastShowdownChoice =
            roll < 0.45 ? 'share' : roll < 0.8 ? 'steal' : 'grab';
          await submitDeadLastShowdownChoice(activeRoom.id, pendingBot.id, choice);
        } catch {
          // Ignore transient errors
        }
      }, 1250 + failoverOffsetMs);

      return () => window.clearTimeout(timer);
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dlAliveIds,
    activeRoom?.dlPendingAmbushers,
    activeRoom?.dlScores,
    activeRoom?.dlVoteTurnNumber,
    players,
    isHost,
    isIpadBoardView,
    currentUid,
  ]);

  const testGmVoice = useCallback(() => {
    thaiGameMaster.unlockFromUserGesture();
    if (!isVoiceEnabled) setIsVoiceEnabled(true);
    thaiGameMaster.setEnabled(true);
    tableAudio.playDeadLastGoldClink();
    thaiGameMaster.speakClip('dl_test', `dl_test_${Date.now()}`, undefined, true);
  }, [isVoiceEnabled]);

  const replayCurrentAnnouncement = useCallback(() => {
    thaiGameMaster.unlockFromUserGesture();
    if (!isVoiceEnabled) setIsVoiceEnabled(true);
    thaiGameMaster.setEnabled(true);

    if (!activeRoom || activeRoom.status === 'lobby') {
      testGmVoice();
      return;
    }

    const summary =
      activeRoom.dlLastEvent?.summaryTh ||
      activeRoom.dlLastVoteResult?.summaryTh ||
      'เกม Dead Last แผนปล้นหักหลังกำลังดำเนินอยู่';
    thaiGameMaster.speak(summary, `dl_replay_${Date.now()}`, 0.96, 1.0, true);
  }, [activeRoom, isVoiceEnabled, testGmVoice]);

  const toggleSpeakerMode = useCallback(async () => {
    if (!activeRoom) return;
    thaiGameMaster.unlockFromUserGesture();
    const nextMode: 'ipad' | 'host' =
      activeSpeakerMode === 'host' ? 'ipad' : 'host';
    await updateDeadLastSpeakerMode(activeRoom.id, nextMode);
  }, [activeRoom, activeSpeakerMode]);

  return {
    isVoiceEnabled,
    setIsVoiceEnabled,
    ttsSnapshot,
    remainingSeconds,
    activeSpeakerMode,
    isDesignatedSpeaker,
    shouldSpeakOnThisDevice,
    testGmVoice,
    replayCurrentAnnouncement,
    toggleSpeakerMode,
  };
}
