import { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  FirestoreRoom,
  FirestorePlayer,
  advanceNightHour,
  resolveUnifiedSpeakerState,
} from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';
import {
  PhaseAudioInstruction,
  TabletopAudioOrchestratorState,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

export const CHEESE_THIEF_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: (room) =>
    resolveUnifiedSpeakerState(room, {
      ipadConnectedKey: 'ctIpadConnected',
    }),

  persistSpeakerMode: async () => {
    // Cheese Thief automatically routes GM speech to iPad when connected, otherwise Host
  },

  resolvePhaseAudio: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ): PhaseAudioInstruction | null => {
    const round = room.ctRoundNumber || 1;
    const phaseKey = `${room.id}_${room.status}_r${round}`;

    if (room.status === 'follower_phase' && players.length >= 6) {
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        narration: {
          kind: 'clip',
          clipId: 'ct_follower_select',
        },
      };
    }

    if (room.status === 'voting') {
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'ct_morning_wake',
        },
      };
    }

    return null;
  },

  resolveReplayText: (room: FirestoreRoom) => {
    if (room.status === 'night_phases') {
      return `ขณะนี้เวลาตี ${room.nightHour || 1} ครับ หนูที่มีแต้มตรงกับชั่วโมงนี้ลืมตาตรวจสอบชีสและเพื่อนร่วมชั่วโมงได้ครับ`;
    }
    if (room.status === 'follower_phase') {
      return 'ช่วงหนูขโมยชีสเลือกลูกสมุน ทุกคนหลับตาไว้ก่อนนะครับ';
    }
    if (room.status === 'voting') {
      return 'เช้าแล้วครับ ทุกคนลืมตาขึ้นได้ เริ่มพูดคุยจับผิดและโหวตหาตัวหนูขโมยชีสกันเลยครับ';
    }
    return 'ยินดีต้อนรับสู่โต๊ะหนูขโมยชีส ระบบเสียงพากย์พร้อมใช้งานครับ';
  },

  testVoice: {
    clipId: 'ct_test_voice',
    playSfx: () => tableAudio.playMorningGong(),
  },
};

export interface UseCheeseThiefGameMasterOptions {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView?: boolean;
}

export interface UseCheeseThiefGameMasterReturn {
  audio: TabletopAudioOrchestratorState;
  isHostVoiceEnabled: boolean;
  setIsHostVoiceEnabled: (enabled: boolean) => void;
  isSfxEnabled: boolean;
  setIsSfxEnabled: (enabled: boolean) => void;
  testGmVoice: () => void;
  replayCurrentAnnouncement: () => void;
  hourSecondsLeft: number;
  debateSecondsLeft: number;
  nightDuration: number;
  isNightPaused: boolean;
}

/**
 * Custom Hook isolating Cheese Thief Audio Orchestration (GM Voice + SFX),
 * customizable night hour timer (5-20s), pause/resume support, 90-second debate countdown, and fanfare audio.
 */
export function useCheeseThiefGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView = false,
}: UseCheeseThiefGameMasterOptions): UseCheeseThiefGameMasterReturn {
  const audio = useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView,
    audioPack: CHEESE_THIEF_AUDIO_PACK,
  });

  const nightDuration = activeRoom?.cheeseNightDuration || 10;
  const isNightPaused = Boolean(activeRoom?.cheeseNightPaused);
  const [hourSecondsLeft, setHourSecondsLeft] = useState<number>(nightDuration);
  const [debateSecondsLeft, setDebateSecondsLeft] = useState<number>(90);

  const openingSpokenKeyRef = useRef<string>('');
  const wakeSpokenKeyRef = useRef<string>('');
  const gameOverFanfareKeyRef = useRef<string>('');
  const playersRef = useRef<FirestorePlayer[]>(players);
  playersRef.current = players;
  const pausedRef = useRef<boolean>(isNightPaused);
  pausedRef.current = isNightPaused;
  const timersRef = useRef<{
    openingTimer?: number;
    interval?: number;
    failoverTimer?: number;
  }>({});

  useEffect(() => {
    return () => {
      if (timersRef.current.openingTimer) {
        window.clearTimeout(timersRef.current.openingTimer);
      }
      if (timersRef.current.interval) {
        window.clearInterval(timersRef.current.interval);
      }
      if (timersRef.current.failoverTimer) {
        window.clearTimeout(timersRef.current.failoverTimer);
      }
    };
  }, []);

  // Moderator Auto-Timer per Night Hour (1:00 to 6:00 AM) + Chimes & Thai TTS Narration
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'night_phases') {
      setHourSecondsLeft(activeRoom?.cheeseNightDuration || 10);
      openingSpokenKeyRef.current = '';
      wakeSpokenKeyRef.current = '';
      if (timersRef.current.openingTimer) {
        window.clearTimeout(timersRef.current.openingTimer);
        timersRef.current.openingTimer = undefined;
      }
      if (timersRef.current.interval) {
        window.clearInterval(timersRef.current.interval);
        timersRef.current.interval = undefined;
      }
      if (timersRef.current.failoverTimer) {
        window.clearTimeout(timersRef.current.failoverTimer);
        timersRef.current.failoverTimer = undefined;
      }
      return;
    }

    const isHost = activeRoom.hostId === currentUid;
    const isSpeakerDevice = audio.isDesignatedSpeaker;
    const currentHour = activeRoom.nightHour;
    const duration = activeRoom.cheeseNightDuration || 10;
    const paused = Boolean(activeRoom.cheeseNightPaused);
    const roundNumber = activeRoom.ctRoundNumber || 1;
    const hourKey = `${activeRoom.id}_r${roundNumber}_h${currentHour}`;

    const isMyWakeNow = () => {
      const myPlayer = playersRef.current.find((p) => p.id === currentUid);
      return Boolean(
        myPlayer &&
          (myPlayer.diceHour === currentHour ||
            myPlayer.secondaryDiceHour === currentHour)
      );
    };

    if (timersRef.current.interval) {
      window.clearInterval(timersRef.current.interval);
      timersRef.current.interval = undefined;
    }
    if (timersRef.current.failoverTimer) {
      window.clearTimeout(timersRef.current.failoverTimer);
      timersRef.current.failoverTimer = undefined;
    }

    const startHourCountdown = () => {
      setHourSecondsLeft(duration);

      const interval = window.setInterval(() => {
        setHourSecondsLeft((prev) => {
          if (pausedRef.current) {
            return prev;
          }

          const sleepTriggerSec = Math.max(
            2,
            Math.min(4, Math.floor(duration / 2))
          );
          if (
            prev === sleepTriggerSec &&
            currentHour >= 1 &&
            currentHour <= 6
          ) {
            if (isSpeakerDevice && audio.isVoiceEnabled) {
              thaiGameMaster.speakHourSleep(currentHour);
            } else if (!isSpeakerDevice && isMyWakeNow() && audio.isSfxEnabled) {
              tableAudio.playSleepChime();
            }
          }

          if (prev <= 1) {
            window.clearInterval(interval);
            const isTabVisible =
              typeof document === 'undefined' ||
              document.visibilityState === 'visible';

            if ((isHost || isIpadBoardView) && isTabVisible) {
              advanceNightHour(activeRoom.id, currentHour + 1);
            } else if (isTabVisible) {
              timersRef.current.failoverTimer = window.setTimeout(() => {
                advanceNightHour(activeRoom.id, currentHour + 1);
              }, 2200);
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      timersRef.current.interval = interval;
    };

    if (currentHour === 1) {
      if (openingSpokenKeyRef.current !== hourKey) {
        openingSpokenKeyRef.current = hourKey;
        setHourSecondsLeft(duration);

        if (isSpeakerDevice && audio.isVoiceEnabled && !paused) {
          thaiGameMaster.speakNightBegins();
        }

        if (timersRef.current.openingTimer) {
          window.clearTimeout(timersRef.current.openingTimer);
        }
        timersRef.current.openingTimer = window.setTimeout(() => {
          wakeSpokenKeyRef.current = hourKey;
          if (isSpeakerDevice && audio.isVoiceEnabled && !paused) {
            thaiGameMaster.speakHourWake(1);
          } else if (
            !isSpeakerDevice &&
            !paused &&
            isMyWakeNow() &&
            audio.isSfxEnabled
          ) {
            tableAudio.playWakeChime(1);
          }
          startHourCountdown();
        }, 4500);
      }
    } else if (currentHour >= 2 && currentHour <= 6) {
      if (wakeSpokenKeyRef.current !== hourKey) {
        wakeSpokenKeyRef.current = hourKey;
        if (isSpeakerDevice && audio.isVoiceEnabled && !paused) {
          thaiGameMaster.speakHourWake(currentHour);
        } else if (
          !isSpeakerDevice &&
          !paused &&
          isMyWakeNow() &&
          audio.isSfxEnabled
        ) {
          tableAudio.playWakeChime(currentHour);
        }
      }
      startHourCountdown();
    }

    return () => {
      if (timersRef.current.interval) {
        window.clearInterval(timersRef.current.interval);
        timersRef.current.interval = undefined;
      }
      if (timersRef.current.failoverTimer) {
        window.clearTimeout(timersRef.current.failoverTimer);
        timersRef.current.failoverTimer = undefined;
      }
    };
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.nightHour,
    activeRoom?.cheeseNightDuration,
    activeRoom?.cheeseNightPaused,
    activeRoom?.ctRoundNumber,
    activeRoom?.ctIpadConnected,
    activeRoom?.ipadConnected,
    activeRoom?.hostId,
    currentUid,
    audio.isDesignatedSpeaker,
    audio.isVoiceEnabled,
    audio.isSfxEnabled,
    isIpadBoardView,
  ]);

  // Non-speaker morning gong chime when entering voting phase
  useEffect(() => {
    if (
      activeRoom?.status === 'voting' &&
      !audio.isDesignatedSpeaker &&
      audio.isSfxEnabled
    ) {
      tableAudio.playMorningGong();
    }
  }, [activeRoom?.status, audio.isDesignatedSpeaker, audio.isSfxEnabled]);

  // Morning Debate Countdown
  useEffect(() => {
    if (activeRoom?.status !== 'voting') {
      setDebateSecondsLeft(90);
      return;
    }
    const timer = window.setInterval(() => {
      setDebateSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeRoom?.status]);

  // Game Over Fanfare & Confetti (once per round)
  useEffect(() => {
    if (activeRoom?.status !== 'game_over') {
      gameOverFanfareKeyRef.current = '';
      return;
    }
    const fanfareKey = `${activeRoom.id}_r${activeRoom.ctRoundNumber || 1}`;
    if (gameOverFanfareKeyRef.current === fanfareKey) return;
    gameOverFanfareKeyRef.current = fanfareKey;

    const myPlayer = playersRef.current.find((p) => p.id === currentUid);
    const isWinner =
      (activeRoom.winnerTeam === 'fall_mouse' &&
        myPlayer?.role === 'fall_mouse') ||
      (activeRoom.winnerTeam === 'mice' &&
        myPlayer?.role === 'sleepy_mouse' &&
        !myPlayer?.isFollower) ||
      (activeRoom.winnerTeam === 'thief' &&
        (myPlayer?.role === 'cheese_thief' || myPlayer?.isFollower === true));
    if (audio.isSfxEnabled) {
      tableAudio.playDramaticReveal(Boolean(isWinner));
    }
    try {
      confetti({
        particleCount: 90,
        spread: 65,
        origin: { y: 0.6 },
      });
    } catch {
      // Ignore in headless environments
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.ctRoundNumber,
    activeRoom?.winnerTeam,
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
    hourSecondsLeft,
    debateSecondsLeft,
    nightDuration,
    isNightPaused,
  };
}
