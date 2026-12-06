import { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import {
  thaiGameMaster,
  TtsStatusSnapshot,
} from '../../utils/thaiGameMasterTTS';
import {
  PhaseAudioInstruction,
  TabletopAudioOrchestratorState,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

export const DETECTIVE_CLUB_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: () => ({
    isIpadConnected: false,
    speakerMode: 'host',
  }),

  persistSpeakerMode: async () => {
    // Detective Club uses Host phone as central GM speaker
  },

  resolvePhaseAudio: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ): PhaseAudioInstruction | null => {
    const status = room.status;
    if (status === 'lobby' || status === 'dc_match_over') return null;

    const roundNumber = room.dcRoundNumber || 1;
    const cardRound = room.dcCardRound || 1;
    const turnOrderIds = room.dcTurnOrderIds || [];
    const turnIndex = room.dcTurnIndex ?? 0;
    const speakerIndex = room.dcSpeakerIndex ?? 0;
    const activePlayer = players.find((p) => p.id === room.dcActivePlayerId);
    const activePlayerName = activePlayer?.name || 'ผู้ตั้งโจทย์';
    const currentTurnPlayerName =
      players.find((p) => p.id === turnOrderIds[turnIndex])?.name ||
      activePlayerName;

    if (status === 'dc_word_entry') {
      return {
        phaseKey: `${room.id}_dc_word_entry_r${roundNumber}_${room.dcActivePlayerId || ''}`,
        priority: 'CRITICAL_PHASE',
        narration: {
          kind: 'clip',
          clipId: 'dc_word_entry',
          dynamicText: activePlayerName,
          dynamicPosition: 'after',
        },
      };
    }

    if (status === 'dc_card_rounds') {
      return {
        phaseKey: `${room.id}_dc_card_rounds_r${roundNumber}_c${cardRound}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playCardFlip(),
        narration: {
          kind: 'clip',
          clipId: cardRound === 1 ? 'dc_card_round_1' : 'dc_card_round_2',
          dynamicText: currentTurnPlayerName,
          dynamicPosition: 'after',
        },
      };
    }

    if (status === 'dc_discussion') {
      return {
        phaseKey: `${room.id}_dc_discussion_r${roundNumber}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'dc_discussion',
          dynamicText: `คำลับคือ ${room.dcSecretWord || '-'} เริ่มอธิบายที่ ${activePlayerName}`,
          dynamicPosition: 'after',
        },
      };
    }

    if (status === 'dc_voting') {
      return {
        phaseKey: `${room.id}_dc_voting_r${roundNumber}_s${speakerIndex}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'dc_voting',
        },
      };
    }

    if (status === 'dc_scoring') {
      const caught = Boolean(room.dcRoundSummary?.caught);
      const conspiratorName =
        room.dcRoundSummary?.conspiratorName || 'ผู้สมรู้ร่วมคิด';
      return {
        phaseKey: `${room.id}_dc_scoring_r${roundNumber}`,
        priority: 'CRITICAL_PHASE',
        narration: {
          kind: 'clip',
          clipId: caught ? 'dc_scoring_caught' : 'dc_scoring_escaped',
          dynamicText: conspiratorName,
          dynamicPosition: 'after',
        },
      };
    }

    return null;
  },

  resolveReplayText: (room: FirestoreRoom, players: FirestorePlayer[]) => {
    const activePlayer = players.find((p) => p.id === room.dcActivePlayerId);
    const activePlayerName = activePlayer?.name || 'ผู้ตั้งโจทย์';
    if (room.status === 'dc_word_entry') {
      return `ถึงตาของ ${activePlayerName} ตั้งคำลับและแจกสมุดบันทึกให้เพื่อนๆ ครับ`;
    }
    if (room.status === 'dc_card_rounds') {
      return `ช่วงลงการ์ดภาพรอบที่ ${room.dcCardRound || 1} ครับ`;
    }
    if (room.status === 'dc_discussion') {
      return `คำลับรอบนี้คือ ${room.dcSecretWord || '-'} ทุกคนผลัดกันอธิบายความเชื่อมโยงของการ์ดได้เลยครับ`;
    }
    if (room.status === 'dc_voting') {
      return 'หมดเวลาอภิปรายแล้วครับ วางแว่นขยายโหวตจับผู้สมรู้ร่วมคิดกันได้เลย';
    }
    return 'ยินดีต้อนรับสู่สมาคมนักสืบ ระบบเสียงพากย์พร้อมใช้งานครับ';
  },

  testVoice: {
    clipId: 'dc_test_voice',
    playSfx: () => tableAudio.playCardFlip(),
  },
};

export interface UseDetectiveClubGameMasterOptions {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
}

export interface UseDetectiveClubGameMasterReturn {
  audio: TabletopAudioOrchestratorState;
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (enabled: boolean) => void;
  isSfxEnabled: boolean;
  setIsSfxEnabled: (enabled: boolean) => void;
  testGmVoice: () => void;
  discussionSecondsLeft: number;
  isDiscussionTimeUp: boolean;
  ttsSnapshot: TtsStatusSnapshot;
  canReplayNarration: boolean;
  replayCurrentNarration: () => void;
}

/**
 * Custom Hook isolating Detective Club Audio Orchestration (GM Voice + SFX),
 * synced discussion countdown timer, non-chopping turn callouts, on-demand replay,
 * time-up chime, and per-phase celebratory reveal fanfare.
 */
export function useDetectiveClubGameMaster({
  activeRoom,
  players,
  currentUid,
}: UseDetectiveClubGameMasterOptions): UseDetectiveClubGameMasterReturn {
  const audio = useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView: false,
    audioPack: DETECTIVE_CLUB_AUDIO_PACK,
  });

  const [discussionSecondsLeft, setDiscussionSecondsLeft] = useState<number>(90);

  const prevTurnKeyRef = useRef<string>('');
  const prevSpeakerKeyRef = useRef<string>('');
  const lastTimeUpKeyRef = useRef<string>('');
  const lastCelebratedKeyRef = useRef<string>('');

  const isHost = Boolean(
    activeRoom && currentUid && activeRoom.hostId === currentUid
  );

  // Reset tracking when switching rooms or returning to lobby
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') {
      prevTurnKeyRef.current = '';
      prevSpeakerKeyRef.current = '';
      lastTimeUpKeyRef.current = '';
      lastCelebratedKeyRef.current = '';
    }
  }, [activeRoom?.id, activeRoom?.status]);

  // Sub-phase Player Card Turn & Speaker Turn Callouts (Queued smoothly without cutting off phase intro)
  useEffect(() => {
    if (!activeRoom || !audio.shouldSpeakOnThisDevice) return;
    const roundNumber = activeRoom.dcRoundNumber || 1;
    const cardRound = activeRoom.dcCardRound || 1;
    const turnOrderIds = activeRoom.dcTurnOrderIds || [];
    const turnIndex = activeRoom.dcTurnIndex ?? 0;
    const speakerIndex = activeRoom.dcSpeakerIndex ?? 0;

    if (activeRoom.status === 'dc_card_rounds' && turnIndex > 0) {
      const turnPlayerId = turnOrderIds[turnIndex];
      const turnKey = `${activeRoom.id}_r${roundNumber}_c${cardRound}_t${turnIndex}`;
      if (turnPlayerId && prevTurnKeyRef.current !== turnKey) {
        prevTurnKeyRef.current = turnKey;
        const playerName =
          players.find((p) => p.id === turnPlayerId)?.name || 'ผู้เล่นคนถัดไป';
        thaiGameMaster.speakDetectivePlayerCardTurn(
          cardRound,
          playerName,
          roundNumber,
          false
        );
      }
    } else if (activeRoom.status === 'dc_discussion' && speakerIndex > 0) {
      const speakerId = turnOrderIds[speakerIndex];
      const speakerKey = `${activeRoom.id}_r${roundNumber}_s${speakerIndex}`;
      if (speakerId && prevSpeakerKeyRef.current !== speakerKey) {
        prevSpeakerKeyRef.current = speakerKey;
        const speakerName =
          players.find((p) => p.id === speakerId)?.name || 'ผู้เล่นคนถัดไป';
        thaiGameMaster.speakDetectiveSpeakerTurn(
          speakerName,
          roundNumber,
          speakerIndex,
          false
        );
      }
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dcRoundNumber,
    activeRoom?.dcCardRound,
    activeRoom?.dcTurnIndex,
    activeRoom?.dcSpeakerIndex,
    activeRoom?.dcTurnOrderIds,
    players,
    audio.shouldSpeakOnThisDevice,
  ]);

  // Synchronized Discussion Countdown Timer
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
        const remaining = Math.max(
          0,
          Math.ceil((deadlineMs - Date.now()) / 1000)
        );
        setDiscussionSecondsLeft(remaining);
      };
      updateFromDeadline();
      const timer = window.setInterval(updateFromDeadline, 500);
      return () => window.clearInterval(timer);
    }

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

    if (isHost && audio.isVoiceEnabled) {
      thaiGameMaster.speakDetectiveTimeUp(roundNumber);
    } else if (audio.isSfxEnabled) {
      tableAudio.playMorningGong();
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dcRoundNumber,
    activeRoom?.dcDiscussionDeadline,
    discussionSecondsLeft,
    audio.isVoiceEnabled,
    audio.isSfxEnabled,
    isHost,
  ]);

  // Round Scoring & Match-Over Reveal Fanfare & Confetti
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

      if (audio.isSfxEnabled) {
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

      if (audio.isSfxEnabled) {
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
    audio.isSfxEnabled,
  ]);

  const canReplayNarration = Boolean(
    activeRoom &&
      activeRoom.status !== 'lobby' &&
      activeRoom.status !== 'dc_match_over'
  );

  const replayCurrentNarration = useCallback(() => {
    audio.replayCurrentAnnouncement();
  }, [audio]);

  return {
    audio,
    isVoiceEnabled: audio.isVoiceEnabled,
    setIsVoiceEnabled: audio.setIsVoiceEnabled,
    isSfxEnabled: audio.isSfxEnabled,
    setIsSfxEnabled: audio.setIsSfxEnabled,
    testGmVoice: audio.testGmVoice,
    discussionSecondsLeft,
    isDiscussionTimeUp,
    ttsSnapshot: audio.ttsSnapshot,
    canReplayNarration,
    replayCurrentNarration,
  };
}
