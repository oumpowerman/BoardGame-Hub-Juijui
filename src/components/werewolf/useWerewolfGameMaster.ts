import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  advanceWerewolfNightStep,
  getWerewolfStateFromRoom,
  isAutoControlledSeat,
  resolveUnifiedSpeakerState,
  startWerewolfVoting,
  submitWerewolfNightAction,
  submitWerewolfVote,
  updateWerewolfSpeakerMode,
} from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import { WEREWOLF_ROLE_META } from '../../data/werewolfData';
import {
  buildBotNightAction,
  buildBotVoteTarget,
  getActiveNightStepRole,
  getActorsForNightRole,
  isCurrentNightStepComplete,
} from '../../utils/werewolfEngine';
import {
  PhaseAudioInstruction,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

interface UseWerewolfGameMasterProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
}

export const WEREWOLF_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: (room) => resolveUnifiedSpeakerState(room),

  persistSpeakerMode: async (roomId, nextMode) => {
    await updateWerewolfSpeakerMode(roomId, nextMode);
  },

  resolvePhaseAudio: (
    room: FirestoreRoom
  ): PhaseAudioInstruction | null => {
    if (room.status === 'lobby') return null;
    const ww = getWerewolfStateFromRoom(room);
    const round = ww.roundNumber || 1;

    if (room.status === 'ww_deal_roles') {
      return {
        phaseKey: `${room.id}_ww_deal_r${round}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playWakeChime(2),
        narration: {
          kind: 'text',
          text: `รอบที่ ${round} แจกการ์ดบทบาทคืนหมาป่าเรียบร้อยแล้ว กดค้างบนหน้าจอเพื่อแอบดูบทบาทลับของคุณ แล้วกดพร้อมหลับตาได้เลยครับ`,
          rate: 0.96,
          pitch: 1.0,
        },
      };
    }

    if (room.status === 'ww_night') {
      const activeRole = getActiveNightStepRole(ww);
      if (!activeRole) return null;
      const meta = WEREWOLF_ROLE_META[activeRole];
      const stepNum = ww.nightStepIndex + 1;
      const introPrefix =
        ww.nightStepIndex === 0
          ? 'ทุกคนหลับตาลง ค่ำคืนในหมู่บ้านหมาป่าเริ่มต้นขึ้นแล้ว... '
          : '';
      return {
        phaseKey: `${room.id}_ww_night_r${round}_s${ww.nightStepIndex}_${activeRole}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () =>
          ww.nightStepIndex === 0
            ? tableAudio.playSleepChime()
            : tableAudio.playWakeChime((stepNum % 6) + 1),
        narration: {
          kind: 'text',
          text: `${introPrefix}${meta.gmWakeScriptTh}`,
          rate: 0.94,
          pitch: 0.98,
        },
      };
    }

    if (room.status === 'ww_discussion') {
      return {
        phaseKey: `${room.id}_ww_discussion_r${round}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'text',
          text: `อรุณสวัสดิ์ครับ ชาวบ้านทุกคนลืมตาขึ้น! เริ่มจับเวลาถกเถียง ${ww.discussionMinutes} นาที ช่วยกันจับผิดหาตัวมนุษย์หมาป่าได้เลย`,
          rate: 0.97,
          pitch: 1.02,
        },
      };
    }

    if (room.status === 'ww_voting') {
      return {
        phaseKey: `${room.id}_ww_voting_r${round}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playHourChime(5),
        narration: {
          kind: 'text',
          text: 'หมดเวลาถกเถียงแล้วครับ! เชิญทุกคนเลือกโหวตชี้ตัวผู้ต้องสงสัยบนมือถือพร้อมกันได้เลย',
          rate: 0.98,
          pitch: 1.0,
        },
      };
    }

    if (room.status === 'ww_finished' && ww.resolution) {
      const villageWon = ww.resolution.winningTeams.includes('village');
      return {
        phaseKey: `${room.id}_ww_finished_r${round}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDramaticReveal(villageWon),
        narration: {
          kind: 'text',
          text: `${ww.resolution.headlineTh} ${ww.resolution.summaryTh}`,
          rate: 0.95,
          pitch: 1.0,
        },
      };
    }

    return null;
  },

  resolveReplayText: (room: FirestoreRoom) => {
    const ww = getWerewolfStateFromRoom(room);
    if (room.status === 'ww_night') {
      const activeRole = getActiveNightStepRole(ww);
      if (activeRole) {
        return WEREWOLF_ROLE_META[activeRole].gmWakeScriptTh;
      }
    }
    if (room.status === 'ww_finished' && ww.resolution) {
      return `${ww.resolution.headlineTh} ${ww.resolution.summaryTh}`;
    }
    return ww.lastEventSummaryTh || 'เกมคืนหมาป่ากำลังดำเนินอยู่ครับ';
  },

  testVoice: {
    text: 'สวัสดีครับ ยินดีต้อนรับสู่หมู่บ้านคืนหมาป่า ทุกคนหลับตาลงได้เลยครับ',
    playSfx: () => tableAudio.playWakeChime(3),
  },
};

export function useWerewolfGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseWerewolfGameMasterProps) {
  const audio = useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView,
    audioPack: WEREWOLF_AUDIO_PACK,
  });

  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const warned30sRef = useRef<string>('');
  const lastTickSecRef = useRef<number>(-1);
  const autoVoteTriggeredRef = useRef<string>('');
  const autoVoteTimerRef = useRef<number | null>(null);

  const audioRef = useRef(audio);
  audioRef.current = audio;
  const roomRef = useRef(activeRoom);
  roomRef.current = activeRoom;
  const playersRef = useRef(players);
  playersRef.current = players;

  const isHost = activeRoom?.hostId === currentUid;
  const isIpadConnected = Boolean(activeRoom?.ipadConnected);

  const wwState = useMemo(
    () => (activeRoom ? getWerewolfStateFromRoom(activeRoom, players.length) : null),
    [activeRoom, players.length]
  );

  // Coordinator delay so only 1 visible device drives timers/bots (iPad -> Host -> Guest failover)
  const coordinatorOffsetMs = useMemo(() => {
    const isVisible =
      typeof document === 'undefined' || document.visibilityState === 'visible';
    if (isIpadBoardView && isVisible) return 0;
    if (isHost && !isIpadConnected && isVisible) return 0;
    if (isHost && isIpadConnected && isVisible) return 1100;
    return 2400;
  }, [isHost, isIpadBoardView, isIpadConnected]);

  // 1. Night Phase Bluff-Safe Queue Orchestrator + Bot Night Actions
  const nightStepKey = useMemo(() => {
    if (!activeRoom || activeRoom.status !== 'ww_night' || !wwState) return '';
    const activeRole = getActiveNightStepRole(wwState);
    if (!activeRole) return '';
    const actors = getActorsForNightRole(wwState, activeRole);
    const actedMask = actors.map((a) => (a.hasActedNight ? '1' : '0')).join('');
    const actorControlMask = actors
      .map((a) => {
        const pObj = players.find((p) => p.id === a.playerId);
        const isAuto = pObj
          ? isAutoControlledSeat(pObj, currentUid)
          : a.playerId.startsWith('bot_');
        return isAuto ? 'B' : 'H';
      })
      .join('');
    return `${activeRoom.id}|r${wwState.roundNumber}|s${wwState.nightStepIndex}|${activeRole}|${actors.length}|${actedMask}|${actorControlMask}`;
  }, [activeRoom?.id, activeRoom?.status, wwState, players, currentUid]);

  useEffect(() => {
    if (!nightStepKey) return;
    const initialRoom = roomRef.current;
    if (!initialRoom || initialRoom.status !== 'ww_night') return;
    const currentPlayers = playersRef.current;
    const initialWw = getWerewolfStateFromRoom(initialRoom, currentPlayers.length);
    const roomId = initialRoom.id;
    const stepIndex = initialWw.nightStepIndex;
    const activeRole = getActiveNightStepRole(initialWw);
    if (!activeRole) return;

    const actors = getActorsForNightRole(initialWw, activeRole);
    const timers: number[] = [];

    // Case A: Center-card bluff slot (0 seated actors) -> wait 4.8s then advance automatically
    if (actors.length === 0) {
      const timer = window.setTimeout(() => {
        const latestRoom = roomRef.current;
        if (!latestRoom || latestRoom.status !== 'ww_night') return;
        const latestWw = getWerewolfStateFromRoom(
          latestRoom,
          playersRef.current.length
        );
        if (latestWw.nightStepIndex !== stepIndex) return;
        void advanceWerewolfNightStep(roomId, stepIndex);
      }, 4800 + coordinatorOffsetMs);
      timers.push(timer);
      return () => timers.forEach((t) => window.clearTimeout(t));
    }

    // Case B: Auto-controlled bot actors act automatically after natural pacing
    const pendingBots = actors.filter((seat) => {
      if (seat.hasActedNight) return false;
      const pObj = currentPlayers.find((p) => p.id === seat.playerId);
      return pObj
        ? isAutoControlledSeat(pObj, currentUid)
        : seat.playerId.startsWith('bot_');
    });

    pendingBots.forEach((botSeat, idx) => {
      const timer = window.setTimeout(() => {
        const latestRoom = roomRef.current;
        if (!latestRoom || latestRoom.status !== 'ww_night') return;
        const latestWw = getWerewolfStateFromRoom(
          latestRoom,
          playersRef.current.length
        );
        if (latestWw.nightStepIndex !== stepIndex) return;
        if (latestWw.seatRoles[botSeat.playerId]?.hasActedNight) return;
        const action = buildBotNightAction(latestWw, botSeat.playerId);
        void submitWerewolfNightAction(roomId, botSeat.playerId, action);
      }, 2200 + idx * 650 + coordinatorOffsetMs);
      timers.push(timer);
    });

    // Case C: All actors for this night role completed -> brief pause so player reads result, then advance
    if (isCurrentNightStepComplete(initialWw)) {
      const hasHumanActor = actors.some((seat) => {
        const pObj = currentPlayers.find((p) => p.id === seat.playerId);
        return pObj
          ? !isAutoControlledSeat(pObj, currentUid)
          : !seat.playerId.startsWith('bot_');
      });
      const holdMs = hasHumanActor ? 2600 : 1200;
      const timer = window.setTimeout(() => {
        const latestRoom = roomRef.current;
        if (!latestRoom || latestRoom.status !== 'ww_night') return;
        const latestWw = getWerewolfStateFromRoom(
          latestRoom,
          playersRef.current.length
        );
        if (latestWw.nightStepIndex !== stepIndex) return;
        void advanceWerewolfNightStep(roomId, stepIndex);
      }, holdMs + coordinatorOffsetMs);
      timers.push(timer);
    }

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [nightStepKey, coordinatorOffsetMs, currentUid]);

  // 2. Dawn Discussion Synchronized Countdown Timer
  useEffect(() => {
    const roomId = activeRoom?.id;
    const status = activeRoom?.status;
    const deadline = wwState?.discussionEndsAt;

    if (!roomId || status !== 'ww_discussion' || !deadline) {
      setRemainingSeconds(null);
      lastTickSecRef.current = -1;
      return;
    }

    const deadlineMs = Date.parse(deadline);
    if (Number.isNaN(deadlineMs)) {
      setRemainingSeconds(null);
      return;
    }

    const tick = () => {
      const diffMs = deadlineMs - Date.now();
      const secs = Math.max(0, Math.ceil(diffMs / 1000));
      setRemainingSeconds((prev) => (prev === secs ? prev : secs));

      const currentAudio = audioRef.current;
      const warnKey = `${roomId}_${deadline}_30s`;
      if (
        secs === 30 &&
        currentAudio.shouldSpeakOnThisDevice &&
        warned30sRef.current !== warnKey
      ) {
        warned30sRef.current = warnKey;
        currentAudio.dispatchNarration(
          {
            kind: 'text',
            text: 'เหลือเวลาถกเถียงอีก 30 วินาทีสุดท้ายครับ เตรียมตัวชี้โหวตมนุษย์หมาป่า!',
            rate: 1.0,
            pitch: 1.0,
          },
          warnKey,
          'GAME_EVENT'
        );
      }

      if (secs > 0 && secs <= 10 && secs !== lastTickSecRef.current) {
        lastTickSecRef.current = secs;
        if (currentAudio.shouldPlaySfxOnThisDevice) {
          currentAudio.dispatchSfx(() => tableAudio.playDeadLastTick(secs <= 3));
        }
      }

      if (secs <= 0 && autoVoteTriggeredRef.current !== deadline) {
        autoVoteTriggeredRef.current = deadline;
        if (autoVoteTimerRef.current !== null) {
          window.clearTimeout(autoVoteTimerRef.current);
        }
        autoVoteTimerRef.current = window.setTimeout(() => {
          autoVoteTimerRef.current = null;
          if (roomRef.current?.status !== 'ww_discussion') return;
          void startWerewolfVoting(roomId).catch(() => {
            if (autoVoteTriggeredRef.current === deadline) {
              autoVoteTriggeredRef.current = '';
            }
          });
        }, coordinatorOffsetMs);
      }
    };

    tick();
    const interval = window.setInterval(tick, 300);
    return () => {
      window.clearInterval(interval);
      if (autoVoteTimerRef.current !== null) {
        window.clearTimeout(autoVoteTimerRef.current);
        autoVoteTimerRef.current = null;
      }
    };
  }, [
    activeRoom?.id,
    activeRoom?.status,
    wwState?.discussionEndsAt,
    coordinatorOffsetMs,
  ]);

  // 3. Automated Bot Voting during ww_voting
  const nextBotVoterKey = useMemo(() => {
    if (!activeRoom || activeRoom.status !== 'ww_voting' || !wwState) return '';
    const nextBot = players.find(
      (p) =>
        p.id in wwState.seatRoles &&
        !wwState.votes[p.id] &&
        isAutoControlledSeat(p, currentUid)
    );
    return nextBot
      ? `${activeRoom.id}|r${wwState.roundNumber}|${nextBot.id}`
      : '';
  }, [activeRoom?.id, activeRoom?.status, wwState, players, currentUid]);

  useEffect(() => {
    if (!nextBotVoterKey) return;
    const [roomId, , botId] = nextBotVoterKey.split('|');

    const timer = window.setTimeout(() => {
      const latestRoom = roomRef.current;
      const latestPlayers = playersRef.current;
      if (!latestRoom || latestRoom.status !== 'ww_voting') return;
      const latestWw = getWerewolfStateFromRoom(latestRoom, latestPlayers.length);
      if (latestWw.votes[botId]) return;
      const targetId = buildBotVoteTarget(latestWw, botId);
      void submitWerewolfVote(roomId, botId, targetId, latestPlayers);
    }, 950 + Math.floor(Math.random() * 550) + coordinatorOffsetMs);

    return () => window.clearTimeout(timer);
  }, [nextBotVoterKey, coordinatorOffsetMs]);

  return {
    ...audio,
    remainingSeconds,
  };
}
