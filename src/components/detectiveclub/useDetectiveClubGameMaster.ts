import { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';

export interface UseDetectiveClubGameMasterOptions {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  soundEnabled: boolean;
}

export interface UseDetectiveClubGameMasterReturn {
  discussionSecondsLeft: number;
  isDiscussionTimeUp: boolean;
}

/**
 * Custom Hook isolating Detective Club synced discussion countdown timer,
 * Thai Game Master voice narration (per-round deduped across card & speaker turns),
 * time-up alert chime, and per-phase celebratory reveal fanfare.
 */
export function useDetectiveClubGameMaster({
  activeRoom,
  players,
  currentUid,
  soundEnabled,
}: UseDetectiveClubGameMasterOptions): UseDetectiveClubGameMasterReturn {
  const [discussionSecondsLeft, setDiscussionSecondsLeft] = useState<number>(90);

  const prevStatusRef = useRef<string | undefined>(undefined);
  const prevRoundNumberRef = useRef<number | undefined>(undefined);
  const prevActivePlayerIdRef = useRef<string | undefined>(undefined);
  const prevCardRoundRef = useRef<number | undefined>(undefined);
  const prevTurnIndexRef = useRef<number | undefined>(undefined);
  const prevSpeakerIndexRef = useRef<number | undefined>(undefined);

  const lastTimeUpKeyRef = useRef<string>('');
  const lastCelebratedKeyRef = useRef<string>('');

  const isHost = Boolean(
    activeRoom && currentUid && activeRoom.hostId === currentUid
  );

  useEffect(() => {
    thaiGameMaster.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      thaiGameMaster.cancel();
    };
  }, []);

  // Thai Game Master Voice Narration on Phase, Card Round, Player Turn & Speaker Turn Changes (Host only)
  useEffect(() => {
    if (!activeRoom || !soundEnabled || !isHost) return;

    const status = activeRoom.status;
    const roundNumber = activeRoom.dcRoundNumber || 1;
    const cardRound = activeRoom.dcCardRound || 1;
    const turnOrderIds = activeRoom.dcTurnOrderIds || [];
    const turnIndex = activeRoom.dcTurnIndex ?? 0;
    const speakerIndex = activeRoom.dcSpeakerIndex ?? 0;
    const activePlayerId = activeRoom.dcActivePlayerId;

    const activePlayer = players.find((p) => p.id === activePlayerId);
    const activePlayerName = activePlayer?.name || 'ผู้ตั้งโจทย์';

    const currentTurnPlayerId = turnOrderIds[turnIndex];
    const currentTurnPlayerName =
      players.find((p) => p.id === currentTurnPlayerId)?.name || activePlayerName;

    const currentSpeakerId = turnOrderIds[speakerIndex];
    const currentSpeakerName =
      players.find((p) => p.id === currentSpeakerId)?.name || activePlayerName;

    const statusChanged = status !== prevStatusRef.current;
    const roundChanged = roundNumber !== prevRoundNumberRef.current;
    const activePlayerChanged = activePlayerId !== prevActivePlayerIdRef.current;
    const cardRoundChanged = cardRound !== prevCardRoundRef.current;
    const turnIndexChanged = turnIndex !== prevTurnIndexRef.current;
    const speakerIndexChanged = speakerIndex !== prevSpeakerIndexRef.current;

    prevStatusRef.current = status;
    prevRoundNumberRef.current = roundNumber;
    prevActivePlayerIdRef.current = activePlayerId;
    prevCardRoundRef.current = cardRound;
    prevTurnIndexRef.current = turnIndex;
    prevSpeakerIndexRef.current = speakerIndex;

    if (
      status === 'dc_word_entry' &&
      (statusChanged || roundChanged || activePlayerChanged)
    ) {
      thaiGameMaster.speakDetectiveWordEntry(activePlayerName, roundNumber);
    } else if (status === 'dc_card_rounds') {
      if (statusChanged || cardRoundChanged) {
        thaiGameMaster.speakDetectiveCardRound(
          cardRound,
          currentTurnPlayerName,
          roundNumber
        );
      } else if (turnIndexChanged && currentTurnPlayerId) {
        thaiGameMaster.speakDetectivePlayerCardTurn(
          cardRound,
          currentTurnPlayerName,
          roundNumber
        );
      }
    } else if (status === 'dc_discussion') {
      if (statusChanged) {
        thaiGameMaster.speakDetectiveDiscussion(
          activeRoom.dcSecretWord || '-',
          activePlayerName,
          roundNumber
        );
      } else if (speakerIndexChanged && speakerIndex > 0) {
        thaiGameMaster.speakDetectiveSpeakerTurn(
          currentSpeakerName,
          roundNumber,
          speakerIndex
        );
      }
    } else if (status === 'dc_voting' && statusChanged) {
      thaiGameMaster.speakDetectiveVoting(roundNumber);
    } else if (status === 'dc_scoring' && statusChanged) {
      const caught = Boolean(activeRoom.dcRoundSummary?.caught);
      const conspiratorName =
        activeRoom.dcRoundSummary?.conspiratorName || 'ผู้สมรู้ร่วมคิด';
      thaiGameMaster.speakDetectiveScoring(caught, conspiratorName, roundNumber);
    }
  }, [
    activeRoom?.status,
    activeRoom?.dcRoundNumber,
    activeRoom?.dcCardRound,
    activeRoom?.dcTurnIndex,
    activeRoom?.dcSpeakerIndex,
    activeRoom?.dcTurnOrderIds,
    activeRoom?.dcActivePlayerId,
    activeRoom?.dcSecretWord,
    activeRoom?.dcRoundSummary?.caught,
    activeRoom?.dcRoundSummary?.conspiratorName,
    players,
    soundEnabled,
    isHost,
  ]);

  // Synchronized Discussion Countdown Timer (uses dcDiscussionDeadline ISO timestamp)
  useEffect(() => {
    const defaultDuration = activeRoom?.dcDiscussionDurationSeconds || 90;

    if (!activeRoom || activeRoom.status !== 'dc_discussion') {
      setDiscussionSecondsLeft(defaultDuration);
      return;
    }

    const deadlineMs = activeRoom.dcDiscussionDeadline
      ? Date.parse(activeRoom.dcDiscussionDeadline)
      : NaN;

    if (!Number.isNaN(deadlineMs)) {
      const updateFromDeadline = () => {
        const remaining = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
        setDiscussionSecondsLeft(remaining);
      };
      updateFromDeadline();
      const timer = window.setInterval(updateFromDeadline, 500);
      return () => window.clearInterval(timer);
    }

    // Local fallback if deadline timestamp was not set
    setDiscussionSecondsLeft(defaultDuration);
    const timer = window.setInterval(() => {
      setDiscussionSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dcDiscussionDeadline,
    activeRoom?.dcDiscussionDurationSeconds,
  ]);

  const isDiscussionTimeUp =
    Boolean(activeRoom && activeRoom.status === 'dc_discussion') &&
    discussionSecondsLeft === 0;

  // Trigger alarm chime & GM prompt once per round when discussion countdown hits 0
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'dc_discussion') return;
    if (discussionSecondsLeft !== 0) return;

    const roundNumber = activeRoom.dcRoundNumber || 1;
    const timeUpKey = `${activeRoom.id}_r${roundNumber}_timeup_${
      activeRoom.dcDiscussionDeadline || 'local'
    }`;

    if (lastTimeUpKeyRef.current === timeUpKey) return;
    lastTimeUpKeyRef.current = timeUpKey;

    if (!soundEnabled) return;

    if (isHost) {
      thaiGameMaster.speakDetectiveTimeUp(roundNumber);
    } else {
      tableAudio.playMorningGong();
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dcRoundNumber,
    activeRoom?.dcDiscussionDeadline,
    discussionSecondsLeft,
    soundEnabled,
    isHost,
  ]);

  // Round Scoring & Match-Over Reveal Fanfare & Confetti (deduped strictly per phase+round)
  useEffect(() => {
    if (!activeRoom) return;
    const status = activeRoom.status;
    if (status !== 'dc_scoring' && status !== 'dc_match_over') return;

    const roundNumber = activeRoom.dcRoundNumber || 1;
    const celebrateKey = `${activeRoom.id}_r${roundNumber}_${status}`;
    if (lastCelebratedKeyRef.current === celebrateKey) return;
    lastCelebratedKeyRef.current = celebrateKey;

    if (status === 'dc_scoring') {
      const isConspiratorCaught = activeRoom.dcRoundSummary?.caught;
      const myPlayer = players.find((p) => p.id === currentUid);
      const isConspirator = myPlayer?.role === 'dc_conspirator';

      const didIWin = isConspirator
        ? !isConspiratorCaught
        : Boolean(isConspiratorCaught);

      if (soundEnabled) {
        tableAudio.playDramaticReveal(didIWin);
      }

      confetti({
        particleCount: 90,
        spread: 65,
        origin: { y: 0.6 },
      });
    } else if (status === 'dc_match_over') {
      const winnerIds = activeRoom.dcMatchWinnerIds || [];
      const didWinMatch = winnerIds.includes(currentUid);

      if (soundEnabled) {
        tableAudio.playDramaticReveal(didWinMatch);
      }

      confetti({
        particleCount: 130,
        spread: 80,
        origin: { y: 0.55 },
      });
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dcRoundNumber,
    activeRoom?.dcRoundSummary?.caught,
    activeRoom?.dcMatchWinnerIds,
    players,
    currentUid,
    soundEnabled,
  ]);

  return {
    discussionSecondsLeft,
    isDiscussionTimeUp,
  };
}
