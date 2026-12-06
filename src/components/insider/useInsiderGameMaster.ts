import { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  FirestoreRoom,
  FirestorePlayer,
  startInsiderQuizPhase,
  triggerInsiderQuizTimeout,
} from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';
import {
  PhaseAudioInstruction,
  TabletopAudioOrchestratorState,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

export const INSIDER_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: () => ({
    isIpadConnected: false,
    speakerMode: 'host',
  }),

  persistSpeakerMode: async () => {
    // Insider uses Host phone as single central GM speaker
  },

  resolvePhaseAudio: (room: FirestoreRoom): PhaseAudioInstruction | null => {
    const phaseKey = `${room.id}_${room.status}_${room.secretWord || ''}`;

    if (room.status === 'question_phase') {
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'in_quiz_start',
        },
      };
    }

    if (room.status === 'discussion_guesser_vote') {
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'in_word_guessed',
          dynamicText: room.guesserPlayerName || 'ผู้เล่น',
          dynamicPosition: 'after',
        },
      };
    }

    if (room.status === 'general_vote') {
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'in_general_vote',
        },
      };
    }

    if (room.status === 'game_over' && room.winnerTeam === 'nobody') {
      return {
        phaseKey: `${phaseKey}_timeout`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDramaticReveal(false),
        narration: {
          kind: 'clip',
          clipId: 'in_timeout_loss',
        },
      };
    }

    return null;
  },

  resolveReplayText: (room: FirestoreRoom) => {
    if (room.status === 'word_reveal') {
      return 'ช่วงตรวจสอบคำลับ ให้ทุกคนหลับตารอสัญญาณจากผู้คุมเกมครับ';
    }
    if (room.status === 'question_phase') {
      return 'เริ่มช่วงถามตอบทายคำลับ ถามคำถามใช่หรือไม่ใช่กับผู้คุมคำใบ้ได้เลยครับ';
    }
    if (room.status === 'discussion_guesser_vote') {
      return 'ทายคำลับสำเร็จแล้วครับ เริ่มพูดคุยจับผิดและโหวตหาตัวจอมบงการกันได้เลยครับ';
    }
    if (room.status === 'general_vote') {
      return 'เข้าสู่รอบโหวตใหญ่ ชี้ตัวผู้ต้องสงสัยว่าเป็นจอมบงการพร้อมกันครับ';
    }
    return 'ยินดีต้อนรับสู่โต๊ะจอมบงการคำใบ้ ระบบเสียงพากย์พร้อมใช้งานครับ';
  },

  testVoice: {
    clipId: 'in_test_voice',
    playSfx: () => tableAudio.playMorningGong(),
  },
};

export interface UseInsiderGameMasterOptions {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
}

export interface UseInsiderGameMasterReturn {
  audio: TabletopAudioOrchestratorState;
  isHostVoiceEnabled: boolean;
  setIsHostVoiceEnabled: (enabled: boolean) => void;
  isSfxEnabled: boolean;
  setIsSfxEnabled: (enabled: boolean) => void;
  testGmVoice: () => void;
  replayCurrentAnnouncement: () => void;
  insiderRevealCountdown: number | null;
  setInsiderRevealCountdown: React.Dispatch<React.SetStateAction<number | null>>;
  insiderRevealStage: 'idle' | 'master_closing' | 'insider_peeking';
  quizSecondsLeft: number;
  discussionSecondsLeft: number;
}

/**
 * Custom Hook isolating Insider Audio Orchestration (GM Voice + SFX),
 * 2-Stage Insider peek countdown (3s Master + 8s Insider), sand-timer quiz countdown,
 * discussion timer, and victory audio fanfare.
 */
export function useInsiderGameMaster({
  activeRoom,
  players,
  currentUid,
}: UseInsiderGameMasterOptions): UseInsiderGameMasterReturn {
  const audio = useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView: false,
    audioPack: INSIDER_AUDIO_PACK,
  });

  const [insiderRevealCountdown, setInsiderRevealCountdown] = useState<
    number | null
  >(null);
  const [insiderRevealStage, setInsiderRevealStage] = useState<
    'idle' | 'master_closing' | 'insider_peeking'
  >('idle');
  const [quizSecondsLeft, setQuizSecondsLeft] = useState<number>(180);
  const [discussionSecondsLeft, setDiscussionSecondsLeft] =
    useState<number>(120);
  const timerSequenceActiveRef = useRef<{ activeKey: string }>({
    activeKey: '',
  });

  // STEP 3: Night Secret Word Reveal + 2-Stage Smooth Sequence
  // Stage 1: Master Close Eyes (3s) -> Stage 2: Insider Peek Word (8s) (Total 11s)
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'word_reveal') {
      setInsiderRevealCountdown(null);
      setInsiderRevealStage('idle');
      timerSequenceActiveRef.current.activeKey = '';
      return;
    }

    const isHost = activeRoom.hostId === currentUid;

    if (!activeRoom.insiderEyesOpen) {
      setInsiderRevealCountdown(null);
      setInsiderRevealStage('idle');
      timerSequenceActiveRef.current.activeKey = '';
      if (isHost && audio.isVoiceEnabled) {
        thaiGameMaster.speakInsiderMasterWordCheck();
      } else if (audio.isSfxEnabled) {
        tableAudio.playHourChime(1);
      }
      return;
    }

    const sequenceKey = `${activeRoom.id}_${activeRoom.secretWord}_revealed`;
    if (timerSequenceActiveRef.current.activeKey === sequenceKey) {
      return;
    }
    timerSequenceActiveRef.current.activeKey = sequenceKey;

    setInsiderRevealStage('master_closing');
    setInsiderRevealCountdown(3);
    if (isHost && audio.isVoiceEnabled) {
      thaiGameMaster.speakInsiderMasterCloseEyes();
    } else if (audio.isSfxEnabled) {
      tableAudio.playSleepChime();
    }

    let remainingInStage1 = 3;
    let stage2Interval: number | null = null;
    const stage1Interval = window.setInterval(() => {
      remainingInStage1 -= 1;
      setInsiderRevealCountdown(remainingInStage1);

      if (remainingInStage1 <= 0) {
        window.clearInterval(stage1Interval);

        setInsiderRevealStage('insider_peeking');
        setInsiderRevealCountdown(8);
        if (isHost && audio.isVoiceEnabled) {
          thaiGameMaster.speakInsiderWakeToPeekWord();
        } else if (audio.isSfxEnabled) {
          tableAudio.playHourChime(4);
        }

        let remainingInStage2 = 8;
        stage2Interval = window.setInterval(() => {
          remainingInStage2 -= 1;
          setInsiderRevealCountdown(remainingInStage2);

          if (remainingInStage2 === 2 && isHost && audio.isVoiceEnabled) {
            thaiGameMaster.speakInsiderCloseEyes();
          }

          if (remainingInStage2 <= 0) {
            if (stage2Interval) window.clearInterval(stage2Interval);
            setInsiderRevealCountdown(null);
            setInsiderRevealStage('idle');

            const isPrimaryActive =
              isHost &&
              typeof document !== 'undefined' &&
              document.visibilityState === 'visible';
            if (isPrimaryActive) {
              startInsiderQuizPhase(activeRoom.id);
            } else {
              window.setTimeout(() => {
                startInsiderQuizPhase(activeRoom.id);
              }, 2200);
            }
          }
        }, 1000);
      }
    }, 1000);

    return () => {
      window.clearInterval(stage1Interval);
      if (stage2Interval) window.clearInterval(stage2Interval);
    };
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.insiderEyesOpen,
    activeRoom?.hostId,
    activeRoom?.secretWord,
    currentUid,
    audio.isVoiceEnabled,
    audio.isSfxEnabled,
  ]);

  // STEP 4: Question / Quiz Phase Sand Timer Countdown
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'question_phase') {
      return;
    }

    const duration = activeRoom.quizDurationSeconds || 180;
    setQuizSecondsLeft(duration);

    const isHost = activeRoom.hostId === currentUid;
    if (!isHost && audio.isSfxEnabled) {
      tableAudio.playMorningGong();
    }

    const interval = window.setInterval(() => {
      setQuizSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          const isPrimaryActive =
            isHost &&
            typeof document !== 'undefined' &&
            document.visibilityState === 'visible';
          if (isPrimaryActive) {
            triggerInsiderQuizTimeout(activeRoom.id);
          } else {
            window.setTimeout(() => {
              triggerInsiderQuizTimeout(activeRoom.id);
            }, 2200);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.quizDurationSeconds,
    activeRoom?.hostId,
    currentUid,
    audio.isSfxEnabled,
  ]);

  // Master Quick Signal Audio Chime
  useEffect(() => {
    if (
      activeRoom?.status === 'question_phase' &&
      activeRoom.masterSignalCount &&
      activeRoom.masterSignalCount > 0 &&
      audio.isSfxEnabled
    ) {
      tableAudio.playHourChime(2);
    }
  }, [activeRoom?.masterSignalCount, activeRoom?.status, audio.isSfxEnabled]);

  // STEP 5A: Flipped Sand Timer Discussion Countdown
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'discussion_guesser_vote') {
      return;
    }

    const discussDuration = activeRoom.elapsedQuizSeconds || 120;
    setDiscussionSecondsLeft(discussDuration);

    const isHost = activeRoom.hostId === currentUid;
    if (!isHost && audio.isSfxEnabled) {
      tableAudio.playMorningGong();
    }

    const timer = window.setInterval(() => {
      setDiscussionSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.elapsedQuizSeconds,
    activeRoom?.hostId,
    currentUid,
    audio.isSfxEnabled,
  ]);

  // Non-host gong on general vote
  useEffect(() => {
    if (
      activeRoom?.status === 'general_vote' &&
      activeRoom.hostId !== currentUid &&
      audio.isSfxEnabled
    ) {
      tableAudio.playMorningGong();
    }
  }, [activeRoom?.status, activeRoom?.hostId, currentUid, audio.isSfxEnabled]);

  // STEP 6: Game Over Audio & Fanfare
  useEffect(() => {
    if (activeRoom?.status === 'game_over') {
      if (activeRoom.winnerTeam === 'nobody') {
        if (audio.isSfxEnabled) {
          tableAudio.playDramaticReveal(false);
        }
        return;
      }

      const myPlayer = players.find((p) => p.id === currentUid);
      const isWinner =
        (activeRoom.winnerTeam === 'insider' &&
          myPlayer?.role === 'insider_traitor') ||
        (activeRoom.winnerTeam === 'commons' &&
          (myPlayer?.role === 'insider_common' ||
            myPlayer?.role === 'insider_master'));

      if (audio.isSfxEnabled) {
        tableAudio.playDramaticReveal(Boolean(isWinner));
      }
      confetti({
        particleCount: 90,
        spread: 65,
        origin: { y: 0.6 },
      });
    }
  }, [
    activeRoom?.status,
    activeRoom?.winnerTeam,
    players,
    currentUid,
    audio.isSfxEnabled,
  ]);

  return {
    audio,
    isHostVoiceEnabled: audio.isVoiceEnabled,
    setIsHostVoiceEnabled: audio.setIsVoiceEnabled,
    isSfxEnabled: audio.isSfxEnabled,
    setIsSfxEnabled: audio.setIsSfxEnabled,
    testGmVoice: audio.testGmVoice,
    replayCurrentAnnouncement: audio.replayCurrentAnnouncement,
    insiderRevealCountdown,
    setInsiderRevealCountdown,
    insiderRevealStage,
    quizSecondsLeft,
    discussionSecondsLeft,
  };
}
