import { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import {
  thaiGameMaster,
  TtsStatusSnapshot,
} from '../../utils/thaiGameMasterTTS';

export interface UseDetectiveClubGameMasterOptions {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  soundEnabled: boolean;
}

export interface UseDetectiveClubGameMasterReturn {
  discussionSecondsLeft: number;
  isDiscussionTimeUp: boolean;
  ttsSnapshot: TtsStatusSnapshot;
  canReplayNarration: boolean;
  replayCurrentNarration: () => void;
}

/**
 * Custom Hook isolating Detective Club synced discussion countdown timer,
 * passive user-gesture audio unlock, smooth non-chopping Thai Game Master
 * voice queue (deduped across phases/turns), on-demand replay, time-up chime,
 * and per-phase celebratory reveal fanfare.
 */
export function useDetectiveClubGameMaster({
  activeRoom,
  players,
  currentUid,
  soundEnabled,
}: UseDetectiveClubGameMasterOptions): UseDetectiveClubGameMasterReturn {
  const [discussionSecondsLeft, setDiscussionSecondsLeft] = useState<number>(90);
  const [ttsSnapshot, setTtsSnapshot] = useState<TtsStatusSnapshot>(() =>
    thaiGameMaster.getStatusSnapshot()
  );

  const prevRoomIdRef = useRef<string | undefined>(undefined);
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

  // Subscribe to global TTS engine status snapshot
  useEffect(() => {
    const unsub = thaiGameMaster.subscribeStatus(setTtsSnapshot);
    return () => unsub();
  }, []);

  // Passively unlock Web Audio & HTMLAudio on first user gesture (safe, non-destructive)
  useEffect(() => {
    if (!activeRoom || typeof window === 'undefined') return;
    const handleFirstGesture = () => {
      thaiGameMaster.unlockFromUserGesture();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [activeRoom?.id]);

  useEffect(() => {
    thaiGameMaster.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      thaiGameMaster.cancel();
    };
  }, []);

  // Reset phase/turn tracking when switching rooms or returning to lobby
  useEffect(() => {
    if (
      !activeRoom ||
      activeRoom.status === 'lobby' ||
      activeRoom.id !== prevRoomIdRef.current
    ) {
      prevRoomIdRef.current = activeRoom?.id;
      prevStatusRef.current = activeRoom?.status;
      prevRoundNumberRef.current = undefined;
      prevActivePlayerIdRef.current = undefined;
      prevCardRoundRef.current = undefined;
      prevTurnIndexRef.current = undefined;
      prevSpeakerIndexRef.current = undefined;
      lastTimeUpKeyRef.current = '';
      lastCelebratedKeyRef.current = '';
    }
  }, [activeRoom?.id, activeRoom?.status]);

  // Thai Game Master Voice Narration on Phase, Card Round, Player Turn & Speaker Turn Changes (Host only)
  useEffect(() => {
    if (!activeRoom || !soundEnabled || !isHost) return;
    if (activeRoom.status === 'lobby') return;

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
        // Queue smoothly without cutting off previous player's turn announcement mid-sentence
        thaiGameMaster.speakDetectivePlayerCardTurn(
          cardRound,
          currentTurnPlayerName,
          roundNumber,
          false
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
        // Queue smoothly without harshly cutting off previous speaker callout
        thaiGameMaster.speakDetectiveSpeakerTurn(
          currentSpeakerName,
          roundNumber,
          speakerIndex,
          false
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
    activeRoom?.id,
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

  const canReplayNarration = Boolean(
    activeRoom &&
      activeRoom.status !== 'lobby' &&
      activeRoom.status !== 'dc_match_over'
  );

  // On-demand unlock & replay of the current phase/turn narration (mirrors Dying Message UX)
  const replayCurrentNarration = useCallback(() => {
    thaiGameMaster.unlockFromUserGesture();
    thaiGameMaster.setEnabled(true);

    if (!activeRoom || activeRoom.status === 'lobby') {
      thaiGameMaster.testDetectiveVoice();
      return;
    }

    const status = activeRoom.status;
    const roundNumber = activeRoom.dcRoundNumber || 1;
    const cardRound = activeRoom.dcCardRound || 1;
    const turnOrderIds = activeRoom.dcTurnOrderIds || [];
    const turnIndex = activeRoom.dcTurnIndex ?? 0;
    const speakerIndex = activeRoom.dcSpeakerIndex ?? 0;
    const activePlayer = players.find(
      (p) => p.id === activeRoom.dcActivePlayerId
    );
    const activePlayerName = activePlayer?.name || 'ผู้ตั้งโจทย์';
    const currentTurnPlayerName =
      players.find((p) => p.id === turnOrderIds[turnIndex])?.name ||
      activePlayerName;
    const currentSpeakerName =
      players.find((p) => p.id === turnOrderIds[speakerIndex])?.name ||
      activePlayerName;
    const replayKey = `dc_replay_${activeRoom.id}_${status}_${Date.now()}`;

    if (status === 'dc_word_entry') {
      thaiGameMaster.speakDetectiveWordEntry(
        activePlayerName,
        roundNumber,
        replayKey
      );
    } else if (status === 'dc_card_rounds') {
      if (turnIndex === 0) {
        thaiGameMaster.speakDetectiveCardRound(
          cardRound,
          currentTurnPlayerName,
          roundNumber,
          replayKey
        );
      } else {
        thaiGameMaster.speakDetectivePlayerCardTurn(
          cardRound,
          currentTurnPlayerName,
          roundNumber,
          true,
          replayKey
        );
      }
    } else if (status === 'dc_discussion') {
      if (speakerIndex === 0) {
        thaiGameMaster.speakDetectiveDiscussion(
          activeRoom.dcSecretWord || '-',
          activePlayerName,
          roundNumber,
          replayKey
        );
      } else {
        thaiGameMaster.speakDetectiveSpeakerTurn(
          currentSpeakerName,
          roundNumber,
          speakerIndex,
          true,
          replayKey
        );
      }
    } else if (status === 'dc_voting') {
      thaiGameMaster.speakDetectiveVoting(roundNumber, replayKey);
    } else if (status === 'dc_scoring') {
      const caught = Boolean(activeRoom.dcRoundSummary?.caught);
      const conspiratorName =
        activeRoom.dcRoundSummary?.conspiratorName || 'ผู้สมรู้ร่วมคิด';
      thaiGameMaster.speakDetectiveScoring(
        caught,
        conspiratorName,
        roundNumber,
        replayKey
      );
    } else {
      thaiGameMaster.testDetectiveVoice();
    }
  }, [activeRoom, players]);

  return {
    discussionSecondsLeft,
    isDiscussionTimeUp,
    ttsSnapshot,
    canReplayNarration,
    replayCurrentNarration,
  };
}
