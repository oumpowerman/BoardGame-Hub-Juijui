import { useEffect, useState, useRef, useCallback } from 'react';
import {
  FirestoreRoom,
  FirestorePlayer,
  selectDyingMessageVictim,
  submitVictimRealEvidenceCard,
  submitKillerFakeEvidenceCards,
  submitDetectiveInspection,
  startDyingMessageVoting,
  castDyingMessageVote,
  updateDyingMessageSpeakerMode,
  isAutoControlledSeat,
} from '../../firebase/tableService';
import {
  thaiGameMaster,
  TtsStatusSnapshot,
} from '../../utils/thaiGameMasterTTS';
import { tableAudio } from '../../utils/tableAudio';

interface UseDyingMessageGameMasterProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
}

type ChimeType =
  | 'none'
  | 'dice'
  | 'sleep'
  | 'wake'
  | 'morning'
  | 'vote'
  | 'verdict_fail'
  | 'gameover_good'
  | 'gameover_evil';

function getDyingMessagePhaseNarration(room: FirestoreRoom | null): {
  phaseTitle: string;
  script: string;
  chime: ChimeType;
  clipId?: string;
  dynamicCallout?: string;
  calloutPosition?: 'after' | 'before';
} {
  if (!room) {
    return { phaseTitle: '', script: '', chime: 'none' };
  }
  const round = room.dmRoundNumber || 1;

  switch (room.status) {
    case 'lobby':
      return {
        phaseTitle: 'เตรียมพร้อมก่อนเริ่มเกม',
        script:
          'กดปุ่ม "ทดสอบเสียง GM" เพื่อปลดล็อกเสียงเบราว์เซอร์ล่วงหน้า เมื่อเริ่มเกมระบบจะพากย์นำทุกจังหวะให้อัตโนมัติ',
        chime: 'none',
        clipId: 'dm_test',
      };
    case 'dm_role_deal':
      return {
        phaseTitle: 'แจกบทบาทลับ',
        script:
          'แจกบทบาทลับเรียบร้อย กดค้างที่การ์ดในมือถือเพื่อดูบทบาทของตัวเอง แล้ววางมือถือลงเพื่อเตรียมเข้าสู่ยามค่ำคืน',
        chime: 'dice',
        clipId: 'dm_role_deal',
      };
    case 'dm_night_kill':
      return {
        phaseTitle: `คืนที่ ${round} · ฆาตกรเลือกเหยื่อ`,
        script:
          'ค่ำคืนแห่งคดีฆาตกรรมเริ่มต้นขึ้น ขอให้ทุกคนหลับตา ฆาตกรเงามืดโปรดเลือกเหยื่อหนึ่งคนบนหน้าจอ',
        chime: 'sleep',
        clipId: 'dm_night_kill',
      };
    case 'dm_victim_clue': {
      const victimName = room.dmVictimName?.trim();
      const victimCallout = victimName
        ? round === 1
          ? `ผู้เคราะห์ร้ายคืนนี้คือคุณ ${victimName} ขอเชิญลืมตาได้เลย`
          : `คืนที่ ${round} ผู้ตายคือคุณ ${victimName} ขอเชิญลืมตาได้เลย`
        : undefined;
      return {
        phaseTitle: `คืนที่ ${round} · ทิ้งเบาะแสมรณะ`,
        script: victimName
          ? `${victimCallout} — ผู้ตายโปรดเลือกการ์ดเบาะแสมรณะจริงหนึ่งใบที่สื่อถึงตัวฆาตกร และฆาตกรโปรดเลือกการ์ดเบาะแสปลอมสองใบเพื่อตบตาชาวบ้าน`
          : `คืนที่ ${round} ผู้ตายโปรดเลือกการ์ดเบาะแสมรณะจริงหนึ่งใบที่สื่อถึงตัวฆาตกร และฆาตกรโปรดเลือกการ์ดเบาะแสปลอมสองใบเพื่อตบตาชาวบ้าน`,
        chime: 'wake',
        clipId: 'dm_victim_clue',
        dynamicCallout: victimCallout,
        calloutPosition: 'before',
      };
    }
    case 'dm_special_roles':
      return {
        phaseTitle: `คืนที่ ${round} · ตำรวจสายสืบ`,
        script:
          'ถึงเวลาของตำรวจสายสืบ โปรดเลือกส่องผู้ต้องสงสัยหนึ่งคนบนหน้าจอมือถือ',
        chime: 'dice',
        clipId: 'dm_special_roles',
      };
    case 'dm_day_discussion': {
      const currentRoundEvidence = room.dmEvidenceRounds?.find(
        (r) => r.roundNumber === round
      );
      if (currentRoundEvidence?.eliminatedFakeCardId) {
        return {
          phaseTitle: `กลางวันรอบที่ ${round} · หมอชันสูตร`,
          script:
            'หมอชันสูตรได้ใช้ความสามารถพิเศษ ตัดการ์ดเบาะแสปลอมบนกระดานออกไปหนึ่งใบแล้ว!',
          chime: 'wake',
          clipId: 'dm_day_doctor_skill',
        };
      }
      return {
        phaseTitle: `กลางวันรอบที่ ${round} · สืบสวน`,
        script:
          'เช้าวันใหม่มาถึงแล้ว ทุกคนลืมตาและเงยหน้าดูการ์ดเบาะแสมรณะทั้งสามใบบนกระดานกลาง ห้ามผู้ตายพูดใบ้เพิ่มเติม เริ่มการสืบสวนได้!',
        chime: 'morning',
        clipId: 'dm_day_discussion',
      };
    }
    case 'dm_voting':
      return {
        phaseTitle: `รอบที่ ${round} · โหวตชี้ตัว`,
        script:
          'หมดเวลาสืบสวน ถึงเวลาชี้ตัวฆาตกร! นับสาม สอง หนึ่ง ชี้ตัวผู้ต้องสงสัยพร้อมกัน หรือกดโหวตยืนยันได้เลย',
        chime: 'vote',
        clipId: 'dm_voting',
      };
    case 'dm_round_verdict':
      return {
        phaseTitle: `ผลโหวตรอบที่ ${round}`,
        script: `ผู้ที่ถูกโหวตออกคือ ${
          room.dmLastEliminatedName || 'ผู้ต้องสงสัย'
        } แต่น่าเสียดายที่เขาไม่ใช่ฆาตกรตัวจริง! คดีจึงต้องดำเนินต่อไปในคืนถัดไป`,
        chime: 'verdict_fail',
        clipId: 'dm_round_verdict',
        dynamicCallout: room.dmLastEliminatedName
          ? `ผู้ที่ถูกโหวตออกคือคุณ ${room.dmLastEliminatedName}`
          : undefined,
      };
    case 'dm_game_over':
      if (room.winnerTeam === 'dm_civilians') {
        return {
          phaseTitle: 'ปิดคดีสำเร็จ · ฝ่ายคนดีชนะ',
          script: `ขอแสดงความยินดีด้วย! ชาวบ้านและสายสืบจับตัวฆาตกร ${
            room.dmKillerName || ''
          } ได้สำเร็จ ฝ่ายคนดีเป็นฝ่ายชนะ!`,
          chime: 'gameover_good',
          clipId: 'dm_gameover_good',
          dynamicCallout: room.dmKillerName
            ? `ฆาตกรตัวจริงคือคุณ ${room.dmKillerName}`
            : undefined,
        };
      }
      return {
        phaseTitle: 'คดีพลิก · ฝ่ายฆาตกรชนะ',
        script: `คดีปิดไม่ลง! ฆาตกรตัวจริงคือ ${
          room.dmKillerName || ''
        } สามารถตบตาชาวบ้านได้สำเร็จ ฝ่ายฆาตกรเป็นฝ่ายชนะ!`,
        chime: 'gameover_evil',
        clipId: 'dm_gameover_evil',
        dynamicCallout: room.dmKillerName
          ? `ฆาตกรตัวจริงคือคุณ ${room.dmKillerName}`
          : undefined,
      };
    default:
      return { phaseTitle: '', script: '', chime: 'none' };
  }
}

function playPhaseChime(chime: ChimeType, round: number) {
  switch (chime) {
    case 'dice':
      tableAudio.playDiceRoll();
      break;
    case 'sleep':
      tableAudio.playSleepChime();
      break;
    case 'wake':
      tableAudio.playWakeChime(round);
      break;
    case 'morning':
      tableAudio.playMorningGong();
      break;
    case 'vote':
      tableAudio.playWakeChime(3);
      break;
    case 'verdict_fail':
      tableAudio.playDramaticReveal(false);
      break;
    case 'gameover_good':
      tableAudio.playDramaticReveal(true);
      break;
    case 'gameover_evil':
      tableAudio.playDramaticReveal(false);
      break;
    default:
      break;
  }
}

export function useDyingMessageGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseDyingMessageGameMasterProps) {
  const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(true);
  const [debateSecondsLeft, setDebateSecondsLeft] = useState<number>(180);
  const [ttsSnapshot, setTtsSnapshot] = useState<TtsStatusSnapshot>(() =>
    thaiGameMaster.getStatusSnapshot()
  );
  const lastAnnouncedKeyRef = useRef<string>('');

  const isHost = activeRoom?.hostId === currentUid;
  const activeSpeakerMode: 'ipad' | 'host' = activeRoom?.dmIpadConnected
    ? activeRoom.dmSpeakerMode === 'host'
      ? 'host'
      : 'ipad'
    : 'host';

  const isDesignatedSpeaker = activeRoom
    ? activeRoom.dmIpadConnected
      ? activeSpeakerMode === 'host'
        ? isHost
        : isIpadBoardView
      : isHost
    : false;

  const shouldSpeakOnThisDevice = isVoiceEnabled && isDesignatedSpeaker;

  const {
    phaseTitle: currentPhaseTitle,
    script: currentGmScript,
    chime: currentPhaseChime,
    clipId: currentPhaseClipId,
    dynamicCallout: currentDynamicCallout,
    calloutPosition: currentCalloutPosition,
  } = getDyingMessagePhaseNarration(activeRoom);

  // 0. Subscribe to global TTS status & passively unlock audio on first user gesture
  useEffect(() => {
    const unsub = thaiGameMaster.subscribeStatus(setTtsSnapshot);
    return () => unsub();
  }, []);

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

  // Cancel any lingering speech when leaving Dying Message
  useEffect(() => {
    return () => {
      thaiGameMaster.cancel();
    };
  }, []);

  // 1. Debate Countdown Timer during dm_day_discussion + failover auto-transition
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'dm_day_discussion') {
      setDebateSecondsLeft(activeRoom?.dmDebateDurationSeconds || 180);
      return;
    }

    setDebateSecondsLeft(activeRoom.dmDebateDurationSeconds || 180);
    let failoverTimerId: number | null = null;
    const interval = window.setInterval(() => {
      setDebateSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          const isPrimaryActive =
            (isHost || isIpadBoardView) &&
            typeof document !== 'undefined' &&
            document.visibilityState === 'visible';
          if (isPrimaryActive) {
            startDyingMessageVoting(activeRoom.id);
          } else {
            failoverTimerId = window.setTimeout(() => {
              startDyingMessageVoting(activeRoom.id);
            }, 2200);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(interval);
      if (failoverTimerId !== null) {
        window.clearTimeout(failoverTimerId);
      }
    };
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dmRoundNumber,
    activeRoom?.dmDebateDurationSeconds,
    isHost,
    isIpadBoardView,
  ]);

  // 2. Thai Game Master TTS Narration & Sound Effects
  useEffect(() => {
    if (!activeRoom) {
      lastAnnouncedKeyRef.current = '';
      return;
    }

    if (activeRoom.status === 'lobby') {
      lastAnnouncedKeyRef.current = '';
      return;
    }

    // Check speaker permission BEFORE marking phaseKey as announced
    if (!shouldSpeakOnThisDevice || !currentGmScript) return;

    const round = activeRoom.dmRoundNumber || 1;
    const currentRoundEvidence = activeRoom.dmEvidenceRounds?.find(
      (r) => r.roundNumber === round
    );
    const doctorEliminatedThisRound = Boolean(
      currentRoundEvidence?.eliminatedFakeCardId
    );
    const phaseKey = `${activeRoom.id}_${activeRoom.status}_r${round}_${doctorEliminatedThisRound}`;

    if (lastAnnouncedKeyRef.current === phaseKey) return;
    lastAnnouncedKeyRef.current = phaseKey;

    playPhaseChime(currentPhaseChime, round);
    if (currentPhaseClipId) {
      thaiGameMaster.speakDyingMessagePhase(
        currentPhaseClipId,
        phaseKey,
        currentDynamicCallout,
        true,
        currentCalloutPosition
      );
    } else {
      thaiGameMaster.speak(currentGmScript, phaseKey, 0.95, 1.0, true);
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dmRoundNumber,
    activeRoom?.dmDoctorSkillUsed,
    activeRoom?.dmEvidenceRounds,
    activeRoom?.dmVictimName,
    activeRoom?.winnerTeam,
    activeRoom?.dmKillerName,
    activeRoom?.dmLastEliminatedName,
    shouldSpeakOnThisDevice,
    currentGmScript,
    currentPhaseChime,
    currentPhaseClipId,
    currentDynamicCallout,
    currentCalloutPosition,
  ]);

  // 3. Automated Bot AI Controller (Runs on Host/iPad immediately, or any active client as fallback)
  useEffect(() => {
    if (!activeRoom) return;
    const isPrimaryController =
      (isHost || isIpadBoardView) &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible';
    const failoverOffsetMs = isPrimaryController ? 0 : 2000;

    const killer = players.find((p) => p.id === activeRoom.dmKillerId);
    const victim = players.find((p) => p.id === activeRoom.dmVictimId);
    const detective = players.find((p) => p.id === activeRoom.dmDetectiveId);

    // 3A. Bot Killer selects Victim in dm_night_kill
    if (
      activeRoom.status === 'dm_night_kill' &&
      killer &&
      isAutoControlledSeat(killer, currentUid)
    ) {
      const candidates = players.filter(
        (p) =>
          p.id !== killer.id &&
          p.id !== activeRoom.dmAccompliceId &&
          p.dmIsAlive !== false
      );
      if (candidates.length > 0) {
        const timer = window.setTimeout(() => {
          const humanCivilians = candidates.filter(
            (p) => !isAutoControlledSeat(p, currentUid) && p.role === 'dm_civilian'
          );
          const botCandidates = candidates.filter((p) =>
            isAutoControlledSeat(p, currentUid)
          );

          const pool =
            humanCivilians.length > 0
              ? humanCivilians
              : botCandidates.length > 0
              ? botCandidates
              : candidates;

          const picked = pool[Math.floor(Math.random() * pool.length)];
          selectDyingMessageVictim(activeRoom.id, picked.id);
        }, 1600 + failoverOffsetMs);
        return () => window.clearTimeout(timer);
      }
    }

    // 3B. Bot Victim or Bot Killer selects Evidence Cards in dm_victim_clue
    if (activeRoom.status === 'dm_victim_clue') {
      const timers: number[] = [];

      if (
        victim &&
        isAutoControlledSeat(victim, currentUid) &&
        (victim.dmSelectedCardIds?.length || 0) === 0 &&
        (victim.dmCandidateCards?.length || 0) > 0
      ) {
        const t1 = window.setTimeout(() => {
          const hand = victim.dmCandidateCards || [];
          const pickedCard = hand[Math.floor(Math.random() * hand.length)];
          if (pickedCard) {
            submitVictimRealEvidenceCard(activeRoom.id, victim.id, pickedCard);
          }
        }, 1600 + failoverOffsetMs);
        timers.push(t1);
      }

      if (
        killer &&
        isAutoControlledSeat(killer, currentUid) &&
        (killer.dmSelectedCardIds?.length || 0) < 2 &&
        (killer.dmCandidateCards?.length || 0) >= 2
      ) {
        const t2 = window.setTimeout(() => {
          const hand = killer.dmCandidateCards || [];
          submitKillerFakeEvidenceCards(
            activeRoom.id,
            killer.id,
            hand.slice(0, 2)
          );
        }, 2100 + failoverOffsetMs);
        timers.push(t2);
      }

      return () => timers.forEach((t) => window.clearTimeout(t));
    }

    // 3C. Bot Detective inspects a suspect in dm_special_roles
    if (
      activeRoom.status === 'dm_special_roles' &&
      detective &&
      isAutoControlledSeat(detective, currentUid)
    ) {
      const suspects = players.filter(
        (p) => p.id !== detective.id && p.dmIsAlive !== false
      );
      if (suspects.length > 0) {
        const timer = window.setTimeout(() => {
          const target = suspects[Math.floor(Math.random() * suspects.length)];
          submitDetectiveInspection(activeRoom.id, detective.id, target.id);
        }, 1800 + failoverOffsetMs);
        return () => window.clearTimeout(timer);
      }
    }

    // 3D. Bot Players cast votes in dm_voting
    if (activeRoom.status === 'dm_voting') {
      const alivePlayers = players.filter((p) => p.dmIsAlive !== false);
      const aliveHumans = alivePlayers.filter(
        (p) => !isAutoControlledSeat(p, currentUid)
      );
      const anyHumanVoted =
        aliveHumans.length === 0 ||
        aliveHumans.some((h) => Boolean(h.voteTargetId));

      if (anyHumanVoted) {
        const unvotedBots = alivePlayers.filter(
          (p) => isAutoControlledSeat(p, currentUid) && !p.voteTargetId
        );
        if (unvotedBots.length > 0) {
          const timer = window.setTimeout(async () => {
            for (const bot of unvotedBots) {
              const validTargets = alivePlayers.filter((t) => t.id !== bot.id);
              if (validTargets.length > 0) {
                const picked =
                  validTargets[Math.floor(Math.random() * validTargets.length)];
                await castDyingMessageVote(activeRoom.id, picked.id, bot.id);
              }
            }
          }, 1500 + failoverOffsetMs);
          return () => window.clearTimeout(timer);
        }
      }
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dmKillerId,
    activeRoom?.dmVictimId,
    activeRoom?.dmDetectiveId,
    activeRoom?.dmAccompliceId,
    players,
    isHost,
    isIpadBoardView,
    currentUid,
  ]);

  const unlockAndReplay = useCallback(() => {
    thaiGameMaster.unlockFromUserGesture();
    if (!isVoiceEnabled) {
      setIsVoiceEnabled(true);
    }
    thaiGameMaster.setEnabled(true);

    if (!activeRoom || activeRoom.status === 'lobby') {
      thaiGameMaster.testDyingMessageVoice();
      return;
    }

    const round = activeRoom.dmRoundNumber || 1;
    playPhaseChime(currentPhaseChime, round);
    const replayKey = `replay_${activeRoom.id}_${activeRoom.status}_${Date.now()}`;
    if (currentPhaseClipId) {
      thaiGameMaster.speakClip(
        currentPhaseClipId,
        replayKey,
        currentDynamicCallout,
        true,
        currentCalloutPosition
      );
    } else if (currentGmScript) {
      thaiGameMaster.speak(currentGmScript, replayKey, 0.95, 1.0, true);
    }
  }, [
    activeRoom,
    isVoiceEnabled,
    currentPhaseChime,
    currentPhaseClipId,
    currentDynamicCallout,
    currentCalloutPosition,
    currentGmScript,
  ]);

  const replayCurrentScript = useCallback(() => {
    unlockAndReplay();
  }, [unlockAndReplay]);

  const testGmVoice = useCallback(() => {
    if (!isVoiceEnabled) {
      setIsVoiceEnabled(true);
    }
    thaiGameMaster.setEnabled(true);
    thaiGameMaster.testDyingMessageVoice();
  }, [isVoiceEnabled]);

  const toggleSpeakerMode = useCallback(async () => {
    if (!activeRoom) return;
    thaiGameMaster.unlockFromUserGesture();
    const nextMode: 'ipad' | 'host' =
      activeSpeakerMode === 'host' ? 'ipad' : 'host';
    await updateDyingMessageSpeakerMode(activeRoom.id, nextMode);
  }, [activeRoom, activeSpeakerMode]);

  return {
    isVoiceEnabled,
    setIsVoiceEnabled,
    debateSecondsLeft,
    ttsSnapshot,
    activeSpeakerMode,
    isDesignatedSpeaker,
    shouldSpeakOnThisDevice,
    currentPhaseTitle,
    currentGmScript,
    unlockAndReplay,
    replayCurrentScript,
    testGmVoice,
    toggleSpeakerMode,
  };
}
