import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  executeDeadLastAmbushRevenge,
  isAutoControlledSeat,
  revealDeadLastVotes,
  submitDeadLastShowdownChoice,
  submitDeadLastVote,
  resolveUnifiedSpeakerState,
  updateDeadLastSpeakerMode,
} from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import { DeadLastShowdownChoice } from '../../data/deadLastData';
import { pickPendingBotAmbusher } from '../../utils/deadLastEngine';
import {
  EventAudioInstruction,
  PhaseAudioInstruction,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

interface UseDeadLastGameMasterProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
}

export const DEAD_LAST_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: (room) =>
    resolveUnifiedSpeakerState(room, {
      ipadConnectedKey: 'dlIpadConnected',
      speakerModeKey: 'dlSpeakerMode',
    }),

  persistSpeakerMode: async (roomId, nextMode) => {
    await updateDeadLastSpeakerMode(roomId, nextMode);
  },

  resolvePhaseAudio: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ): PhaseAudioInstruction | null => {
    if (room.status === 'lobby') return null;

    const round = room.dlRoundNumber || 1;
    const turn = room.dlVoteTurnNumber || 1;
    const phaseKey = `${room.id}_${room.status}_r${round}_t${turn}`;

    if (room.status === 'dl_collusion') {
      const aliveCount = room.dlAliveIds?.length || 0;
      if (room.dlIsTiebreakerShowdown && turn === 1) {
        return {
          phaseKey,
          priority: 'CRITICAL_PHASE',
          playSfx: () => tableAudio.playSuspensePulse(),
          narration: {
            kind: 'text',
            text: `แต้มนำเสมอกัน ${aliveCount} คน! เริ่มรอบไทเบรกเกอร์คัดออกเฉพาะกลุ่มผู้นำ`,
            rate: 0.98,
            pitch: 1.0,
          },
        };
      }
      if (turn === 1) {
        return {
          phaseKey,
          priority: 'CRITICAL_PHASE',
          playSfx: () => tableAudio.playDeadLastGoldClink(),
          narration: {
            kind: 'clip',
            clipId: 'dl_round_start',
            dynamicText: `รอบที่ ${round}`,
            dynamicPosition: 'before',
          },
        };
      }
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDeadLastGoldClink(),
        narration: {
          kind: 'text',
          text: `เหลือผู้รอดชีวิต ${aliveCount} คน! เริ่มช่วงสมคบคิดรอบโหวตที่ ${turn}`,
          rate: 0.98,
          pitch: 1.0,
        },
      };
    }

    if (room.status === 'dl_vote_reveal') {
      const elimCount = room.dlLastVoteResult?.eliminated?.length ?? 0;
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => {
          tableAudio.playDeadLastRevealSlam();
          if (elimCount > 0) {
            window.setTimeout(() => tableAudio.playDeadLastEliminate(), 320);
          }
        },
        narration: {
          kind: 'clip',
          clipId: 'dl_vote_reveal',
          dynamicText: room.dlLastVoteResult?.summaryTh,
          dynamicPosition: 'after',
        },
      };
    }

    if (room.status === 'dl_ambush_revenge') {
      const firstAmbusherId = room.dlPendingAmbushers?.[0]?.ambusherId;
      const ambusherName = players.find((p) => p.id === firstAmbusherId)?.name;
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDeadLastAmbush(),
        narration: {
          kind: 'clip',
          clipId: 'dl_ambush_success',
          dynamicText: ambusherName
            ? `คุณ ${ambusherName} ซุ่มโจมตีสำเร็จ! เลือกกำจัดคนที่โหวตคุณได้เลย`
            : undefined,
          dynamicPosition: 'after',
        },
      };
    }

    if (room.status === 'dl_showdown') {
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playSuspensePulse(),
        narration: {
          kind: 'clip',
          clipId: 'dl_showdown_start',
          dynamicText: room.dlIsTiebreakerShowdown
            ? 'รอบตัดสินไทเบรกเกอร์คะแนนนำเท่ากัน!'
            : undefined,
          dynamicPosition: 'before',
        },
      };
    }

    if (room.status === 'dl_round_end') {
      const summary = room.dlRoundSummary;
      if (summary?.outcomeType === 'no_survivors') {
        return {
          phaseKey,
          priority: 'CRITICAL_PHASE',
          playSfx: () => tableAudio.playDeadLastEliminate(),
          narration: {
            kind: 'clip',
            clipId: 'dl_no_survivors',
          },
        };
      }
      if (room.dlShowdownResult?.isDoubleSteal) {
        return {
          phaseKey,
          priority: 'CRITICAL_PHASE',
          playSfx: () => tableAudio.playDeadLastEliminate(),
          narration: {
            kind: 'clip',
            clipId: 'dl_double_steal',
          },
        };
      }
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDeadLastGoldClink(),
        narration: {
          kind: 'text',
          text: summary?.summaryTh || 'สรุปการแบ่งทองคำประจำรอบ!',
          rate: 0.98,
          pitch: 1.0,
        },
      };
    }

    if (room.status === 'dl_game_over') {
      const winnerName = room.dlWinnerName || 'ผู้ชนะ';
      const winScore = room.dlWinnerId
        ? room.dlScores?.[room.dlWinnerId] ?? 0
        : 0;
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playGoldFoundFanfare(),
        narration: {
          kind: 'clip',
          clipId: 'dl_game_over',
          dynamicText: `คุณ ${winnerName} ชนะไปด้วยคะแนนรวม ${winScore} แต้ม!`,
          dynamicPosition: 'after',
        },
      };
    }

    return null;
  },

  resolveEventAudio: (room: FirestoreRoom): EventAudioInstruction | null => {
    const evt = room.dlLastEvent;
    if (!evt) return null;

    if (evt.type === 'ambush_revenge') {
      return {
        eventId: evt.id,
        priority: 'GAME_EVENT',
        playSfx: () => tableAudio.playDeadLastEliminate(),
      };
    }

    return null;
  },

  resolveReplayText: (room: FirestoreRoom) => {
    return (
      room.dlLastEvent?.summaryTh ||
      room.dlLastVoteResult?.summaryTh ||
      'เกม Dead Last แผนปล้นหักหลังกำลังดำเนินอยู่'
    );
  },

  testVoice: {
    clipId: 'dl_test',
    playSfx: () => tableAudio.playDeadLastGoldClink(),
  },
};

export function useDeadLastGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseDeadLastGameMasterProps) {
  const audio = useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView,
    audioPack: DEAD_LAST_AUDIO_PACK,
  });

  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const warned30sKeyRef = useRef<string>('');
  const autoRevealedDeadlineRef = useRef<string>('');
  const autoRevealedAllLockedKeyRef = useRef<string>('');
  const lastTickSecRef = useRef<number>(-1);

  // Stable refs prevent interval & bot timers from resetting on every render / unrelated player vote
  const audioRef = useRef(audio);
  audioRef.current = audio;
  const roomRef = useRef(activeRoom);
  roomRef.current = activeRoom;
  const playersRef = useRef(players);
  playersRef.current = players;

  const isHost = activeRoom?.hostId === currentUid;
  const isIpadConnected = Boolean(
    activeRoom?.dlIpadConnected || activeRoom?.ipadConnected
  );

  // 1. Collusion Countdown Timer + 30s GM Callout + Final 10s Ticks + Staggered Auto-Reveal
  useEffect(() => {
    const roomId = activeRoom?.id;
    const status = activeRoom?.status;
    const deadline = activeRoom?.dlPhaseDeadline;
    const durationSecs = activeRoom?.dlCollusionDurationSeconds ?? 90;

    if (!roomId || status !== 'dl_collusion' || !deadline) {
      setRemainingSeconds(null);
      lastTickSecRef.current = -1;
      return;
    }

    const deadlineMs = new Date(deadline).getTime();
    if (Number.isNaN(deadlineMs)) {
      setRemainingSeconds(null);
      return;
    }

    let revealFailoverTimer: number | null = null;

    const updateTick = () => {
      const diffMs = deadlineMs - Date.now();
      const secs = Math.max(0, Math.ceil(diffMs / 1000));
      setRemainingSeconds((prev) => (prev === secs ? prev : secs));

      const currentAudio = audioRef.current;

      // 30-second Thai GM warning
      const warnKey = `${roomId}_${deadline}_30s`;
      if (
        secs === 30 &&
        currentAudio.shouldSpeakOnThisDevice &&
        warned30sKeyRef.current !== warnKey &&
        durationSecs >= 60
      ) {
        warned30sKeyRef.current = warnKey;
        currentAudio.dispatchNarration(
          { kind: 'clip', clipId: 'dl_collusion_30s' },
          warnKey,
          'GAME_EVENT'
        );
      }

      // Final 10-second heist watch ticks on designated speaker
      if (secs > 0 && secs <= 10 && secs !== lastTickSecRef.current) {
        lastTickSecRef.current = secs;
        if (currentAudio.shouldPlaySfxOnThisDevice) {
          currentAudio.dispatchSfx(() => tableAudio.playDeadLastTick(secs <= 3));
        }
      }

      // Staggered Auto-Reveal when timer hits 0:
      // iPad primary (0ms) -> Host failover (850ms if iPad connected) -> Guest failover (2400ms)
      // Automatically resets latch on transient failure so the table can never freeze at 0:00.
      if (secs <= 0 && autoRevealedDeadlineRef.current !== deadline) {
        autoRevealedDeadlineRef.current = deadline;
        const delayMs = isIpadBoardView
          ? 0
          : isHost
          ? isIpadConnected
            ? 850
            : 0
          : 2400;

        const attemptReveal = () => {
          if (roomRef.current?.status !== 'dl_collusion') return;
          void revealDeadLastVotes(roomId).catch(() => {
            if (autoRevealedDeadlineRef.current === deadline) {
              autoRevealedDeadlineRef.current = '';
            }
          });
        };

        if (delayMs > 0) {
          revealFailoverTimer = window.setTimeout(attemptReveal, delayMs);
        } else {
          attemptReveal();
        }
      }
    };

    updateTick();
    const interval = window.setInterval(updateTick, 250);
    return () => {
      window.clearInterval(interval);
      if (revealFailoverTimer !== null) {
        window.clearTimeout(revealFailoverTimer);
      }
    };
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dlPhaseDeadline,
    activeRoom?.dlCollusionDurationSeconds,
    isHost,
    isIpadBoardView,
    isIpadConnected,
  ]);

  // 2. Reactive All-Votes-Locked Auto-Reveal (replaces per-voter getDocs scans with zero extra reads)
  const allAliveVotesLocked = useMemo(() => {
    if (!activeRoom || activeRoom.status !== 'dl_collusion') return false;
    const aliveIds = activeRoom.dlAliveIds || [];
    if (aliveIds.length < 3) return false;
    const aliveMap = new Map(players.map((p) => [p.id, p]));
    return aliveIds.every((pid) => Boolean(aliveMap.get(pid)?.dlVoteTargetId));
  }, [activeRoom?.status, activeRoom?.dlAliveIds, players]);

  useEffect(() => {
    if (!activeRoom || !allAliveVotesLocked) return;
    const roomId = activeRoom.id;
    const turnKey = `${roomId}_r${activeRoom.dlRoundNumber || 1}_t${
      activeRoom.dlVoteTurnNumber || 1
    }`;
    if (autoRevealedAllLockedKeyRef.current === turnKey) return;

    // Coordinator precedence: iPad (350ms) -> Host (350ms if no iPad, 1100ms failover if iPad) -> Guest failover (2400ms)
    const delayMs = isIpadBoardView
      ? 350
      : isHost
      ? isIpadConnected
        ? 1100
        : 350
      : 2400;

    const timer = window.setTimeout(() => {
      if (
        roomRef.current?.status !== 'dl_collusion' ||
        autoRevealedAllLockedKeyRef.current === turnKey
      ) {
        return;
      }
      autoRevealedAllLockedKeyRef.current = turnKey;
      void revealDeadLastVotes(roomId).catch(() => {
        if (autoRevealedAllLockedKeyRef.current === turnKey) {
          autoRevealedAllLockedKeyRef.current = '';
        }
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    activeRoom?.id,
    activeRoom?.dlRoundNumber,
    activeRoom?.dlVoteTurnNumber,
    allAliveVotesLocked,
    isHost,
    isIpadBoardView,
    isIpadConnected,
  ]);

  // 3. Stable Coalition-Aware Practice Bot AI (never resets bot think timer when human players vote)
  const nextBotActionKey = useMemo(() => {
    if (!activeRoom) return '';
    const round = activeRoom.dlRoundNumber || 1;
    const turn = activeRoom.dlVoteTurnNumber || 1;

    if (activeRoom.status === 'dl_collusion') {
      const aliveIds = activeRoom.dlAliveIds || [];
      const aliveSet = new Set(aliveIds);
      const nextBot = players.find(
        (p) =>
          aliveSet.has(p.id) &&
          !p.dlVoteTargetId &&
          isAutoControlledSeat(p, currentUid)
      );
      return nextBot
        ? `collusion|${activeRoom.id}|r${round}|t${turn}|${nextBot.id}`
        : '';
    }

    if (
      activeRoom.status === 'dl_ambush_revenge' &&
      (activeRoom.dlPendingAmbushers?.length || 0) > 0
    ) {
      const match = pickPendingBotAmbusher(
        activeRoom.dlPendingAmbushers || [],
        activeRoom.dlAliveIds || [],
        players,
        (p) => isAutoControlledSeat(p, currentUid)
      );
      return match
        ? `revenge|${activeRoom.id}|r${round}|t${turn}|${match.ambusher.id}`
        : '';
    }

    if (activeRoom.status === 'dl_showdown') {
      const aliveIds = activeRoom.dlAliveIds || [];
      const pendingBot = players.find(
        (p) =>
          aliveIds.includes(p.id) &&
          !p.dlShowdownChoice &&
          isAutoControlledSeat(p, currentUid)
      );
      return pendingBot
        ? `showdown|${activeRoom.id}|r${round}|${pendingBot.id}`
        : '';
    }

    return '';
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.dlRoundNumber,
    activeRoom?.dlVoteTurnNumber,
    activeRoom?.dlAliveIds,
    activeRoom?.dlPendingAmbushers,
    players,
    currentUid,
  ]);

  useEffect(() => {
    if (!nextBotActionKey) return;
    const [mode, roomId, , , targetBotId] = nextBotActionKey.split('|');

    const isPrimaryController =
      (isIpadBoardView || (isHost && !isIpadConnected)) &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible';
    const isSecondaryHost =
      isHost &&
      !isIpadBoardView &&
      isIpadConnected &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible';

    const failoverOffsetMs = isPrimaryController
      ? 0
      : isSecondaryHost
      ? 1400
      : 2800;

    if (mode === 'collusion') {
      const botId = targetBotId;
      const timer = window.setTimeout(async () => {
        try {
          const room = roomRef.current;
          const allPlayers = playersRef.current;
          if (!room || room.status !== 'dl_collusion') return;

          const aliveIds = room.dlAliveIds || [];
          const alivePlayers = allPlayers.filter((p) =>
            aliveIds.includes(p.id)
          );
          const bot = alivePlayers.find((p) => p.id === botId);
          if (!bot || bot.dlVoteTargetId) return;

          const scores = room.dlScores || {};
          const sortedByThreat = [...alivePlayers].sort(
            (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
          );
          const primaryTarget = sortedByThreat[0];
          const secondaryTarget = sortedByThreat[1] || sortedByThreat[0];

          let choice: string;
          if (primaryTarget && bot.id === primaryTarget.id) {
            choice =
              Math.random() < 0.45
                ? 'AMBUSH'
                : secondaryTarget && secondaryTarget.id !== bot.id
                ? secondaryTarget.id
                : 'AMBUSH';
          } else {
            const roll = Math.random();
            if (roll < 0.78 && primaryTarget && primaryTarget.id !== bot.id) {
              choice = primaryTarget.id;
            } else if (
              roll < 0.9 &&
              secondaryTarget &&
              secondaryTarget.id !== bot.id
            ) {
              choice = secondaryTarget.id;
            } else {
              const fallback = alivePlayers.find((p) => p.id !== bot.id);
              choice = roll > 0.95 ? 'AMBUSH' : fallback?.id || 'AMBUSH';
            }
          }

          await submitDeadLastVote(roomId, bot.id, choice);
        } catch {
          // Ignore transient race errors
        }
      }, 1050 + Math.floor(Math.random() * 550) + failoverOffsetMs);

      return () => window.clearTimeout(timer);
    }

    if (mode === 'revenge') {
      const ambusherId = targetBotId;
      const timer = window.setTimeout(async () => {
        try {
          const room = roomRef.current;
          if (!room || room.status !== 'dl_ambush_revenge') return;
          const entry = (room.dlPendingAmbushers || []).find(
            (a) => a.ambusherId === ambusherId
          );
          if (!entry || entry.voterIds.length === 0) return;

          const aliveSet = new Set(room.dlAliveIds || []);
          const scores = room.dlScores || {};
          const sortedVoters = entry.voterIds
            .filter((vid) => aliveSet.has(vid))
            .sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));
          if (sortedVoters.length === 0) return;

          await executeDeadLastAmbushRevenge(
            roomId,
            ambusherId,
            sortedVoters[0]
          );
        } catch {
          // Ignore transient errors
        }
      }, 1200 + failoverOffsetMs);

      return () => window.clearTimeout(timer);
    }

    if (mode === 'showdown') {
      const [, , , botId] = nextBotActionKey.split('|');
      const timer = window.setTimeout(async () => {
        try {
          const room = roomRef.current;
          const allPlayers = playersRef.current;
          if (!room || room.status !== 'dl_showdown') return;
          const bot = allPlayers.find((p) => p.id === botId);
          if (!bot || bot.dlShowdownChoice) return;

          const roll = Math.random();
          const choice: DeadLastShowdownChoice =
            roll < 0.45 ? 'share' : roll < 0.8 ? 'steal' : 'grab';
          await submitDeadLastShowdownChoice(
            roomId,
            bot.id,
            choice,
            allPlayers.map((p) => p.id)
          );
        } catch {
          // Ignore transient errors
        }
      }, 1200 + failoverOffsetMs);

      return () => window.clearTimeout(timer);
    }
  }, [nextBotActionKey, isHost, isIpadBoardView, isIpadConnected]);

  return {
    ...audio,
    remainingSeconds,
  };
}
