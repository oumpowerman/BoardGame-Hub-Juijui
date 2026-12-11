import { useEffect, useMemo } from 'react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/table/types';
import { isAutoControlledSeat } from '../../firebase/table/roomHelpers';
import { resolveUnifiedSpeakerState } from '../../firebase/table/roomEnvelopeAdapter';
import {
  getOutbreakStateFromRoom,
  stepOutbreakBotTurn,
  submitOutbreakTriggerEvent,
  triggerOutbreakPhaseTimeout,
  updateOutbreakSpeakerMode,
} from '../../firebase/table/outbreakService';
import { tableAudio } from '../../utils/tableAudio';
import {
  PhaseAudioInstruction,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

interface UseOutbreakGameMasterProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
}

export const OUTBREAK_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: (room) => resolveUnifiedSpeakerState(room),

  persistSpeakerMode: async (roomId, nextMode) => {
    await updateOutbreakSpeakerMode(roomId, nextMode);
  },

  resolvePhaseAudio: (room: FirestoreRoom): PhaseAudioInstruction | null => {
    if (room.status === 'lobby') return null;
    const ob = getOutbreakStateFromRoom(room);
    const eventId = ob.lastEventId || '';
    const summary = ob.lastEventSummaryTh || '';

    if (ob.subPhase === 'game_over' && ob.victory) {
      return {
        phaseKey: `${room.id}_ob_win_${ob.roundMatchNumber}_${ob.victory.winType}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () =>
          ob.victory?.winType === 'zombie'
            ? tableAudio.playOutbreakZombieGrowl()
            : tableAudio.playDramaticReveal(true),
        narration: {
          kind: 'text',
          text: `${ob.victory.headlineTh} ${ob.victory.detailTh}`,
          rate: 0.96,
          pitch: 0.98,
        },
      };
    }

    if (ob.lastEventType === 'panic_trigger') {
      return {
        phaseKey: `${room.id}_ob_panic_${eventId}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playOutbreakPanicSiren(),
        narration: {
          kind: 'text',
          text: summary,
          rate: 0.98,
          pitch: 0.96,
        },
      };
    }

    if (ob.lastEventType === 'explosion') {
      return {
        phaseKey: `${room.id}_ob_expl_${eventId}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playOutbreakExplosion(),
        narration: {
          kind: 'text',
          text: summary,
          rate: 1.0,
          pitch: 0.95,
        },
      };
    }

    if (ob.lastEventType === 'gunshot') {
      return {
        phaseKey: `${room.id}_ob_gun_${eventId}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playOutbreakGunshot(),
        narration: {
          kind: 'text',
          text: summary,
          rate: 1.0,
          pitch: 1.0,
        },
      };
    }

    if (
      ob.lastEventType === 'horde_event' ||
      ob.lastEventType === 'alpha_turn' ||
      ob.lastEventType === 'blind_defense' ||
      ob.lastEventType === 'defense_reveal' ||
      ob.lastEventType === 'scapegoat_vote' ||
      ob.lastEventType === 'infection_check' ||
      ob.lastEventType === 'escape' ||
      ob.lastEventType === 'match_start'
    ) {
      return {
        phaseKey: `${room.id}_ob_ev_${eventId}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => {
          if (ob.lastEventType === 'horde_event' || ob.lastEventType === 'alpha_turn') {
            tableAudio.playOutbreakZombieGrowl();
          } else if (ob.lastEventType === 'infection_check') {
            tableAudio.playOutbreakHeartbeat();
          } else if (ob.lastEventType === 'scapegoat_vote') {
            tableAudio.playOutbreakPanicSiren();
          } else {
            tableAudio.playMorningGong();
          }
        },
        narration: {
          kind: 'text',
          text: summary,
          rate: 0.98,
          pitch: 0.98,
        },
      };
    }

    return null;
  },

  resolveReplayText: (room: FirestoreRoom) => {
    const ob = getOutbreakStateFromRoom(room);
    return (
      ob.lastEventSummaryTh ||
      'เขตกักกัน OUTBREAK DISTRICT กำลังปฏิบัติการเอาตัวรอดครับ'
    );
  },

  testVoice: {
    text: 'ประกาศฉุกเฉินจากศูนย์กักกัน OUTBREAK DISTRICT เสียงพากย์ GM ภาษาไทยและไซเรนเตือนภัยพร้อมทำงานแล้วครับ',
    playSfx: () => tableAudio.playOutbreakPanicSiren(),
  },
};

export function useOutbreakGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseOutbreakGameMasterProps) {
  const audio = useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView,
    audioPack: OUTBREAK_AUDIO_PACK,
  });

  const isHost = activeRoom?.hostId === currentUid;
  const isIpadConnected = Boolean(activeRoom?.ipadConnected);
  const gameState = useMemo(
    () => getOutbreakStateFromRoom(activeRoom, players.length),
    [activeRoom, players.length]
  );

  // Single-coordinator stagger: iPad Board -> Host -> Guest fallback
  const coordinatorOffsetMs = useMemo(() => {
    const isVisible =
      typeof document === 'undefined' ||
      document.visibilityState === 'visible';
    if (isIpadBoardView && isVisible) return 0;
    if (isHost && !isIpadConnected && isVisible) return 0;
    if (isHost && isIpadConnected && isVisible) return 1100;
    return 2500;
  }, [isHost, isIpadBoardView, isIpadConnected]);

  // 1. Auto-draw Zombie Event Card when entering `horde_event` with no card drawn yet
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') return;
    if (gameState.subPhase !== 'horde_event' || gameState.activeEventId) return;

    const timer = window.setTimeout(() => {
      void submitOutbreakTriggerEvent(activeRoom.id, players);
    }, 900 + coordinatorOffsetMs);

    return () => window.clearTimeout(timer);
  }, [
    activeRoom,
    players,
    coordinatorOffsetMs,
    gameState.subPhase,
    gameState.activeEventId,
  ]);

  // 2. Auto-enforce Phase Deadlines (Action Timer, Horde Banner, Alpha 15s, Blind Defense, Scapegoat, Infection, Food)
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') return;
    if (gameState.subPhase === 'game_over' || !gameState.phaseDeadlineIso) return;

    const deadlineMs = Date.parse(gameState.phaseDeadlineIso);
    if (Number.isNaN(deadlineMs)) return;

    const waitMs = Math.max(400, deadlineMs - Date.now() + 650 + coordinatorOffsetMs);
    const timer = window.setTimeout(() => {
      void triggerOutbreakPhaseTimeout(activeRoom.id, players);
    }, waitMs);

    return () => window.clearTimeout(timer);
  }, [
    activeRoom,
    players,
    coordinatorOffsetMs,
    gameState.subPhase,
    gameState.phaseDeadlineIso,
    gameState.activePlayerId,
    gameState.activeAlphaId,
    gameState.activeScapegoatIndex,
  ]);

  // 3. AI Bot Autopilot across all interactive phases
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') return;
    if (gameState.subPhase === 'game_over') return;

    let actingBotId: string | null = null;

    if (
      gameState.pendingTrade &&
      players.some(
        (p) =>
          p.id === gameState.pendingTrade?.toPlayerId &&
          isAutoControlledSeat(p, currentUid)
      )
    ) {
      actingBotId = gameState.pendingTrade.toPlayerId;
    } else if (gameState.subPhase === 'action' && gameState.activePlayerId) {
      const p = players.find((pl) => pl.id === gameState.activePlayerId);
      if (p && isAutoControlledSeat(p, currentUid)) {
        actingBotId = p.id;
      }
    } else if (gameState.subPhase === 'alpha_turn' && gameState.activeAlphaId) {
      const p = players.find((pl) => pl.id === gameState.activeAlphaId);
      if (p && isAutoControlledSeat(p, currentUid)) {
        actingBotId = p.id;
      }
    } else if (gameState.subPhase === 'blind_defense') {
      for (const dt of gameState.defenseTiles) {
        const pendingBot = dt.playerIds.find((pid) => {
          if (dt.submissions[pid]) return false;
          const p = players.find((pl) => pl.id === pid);
          return Boolean(p && isAutoControlledSeat(p, currentUid));
        });
        if (pendingBot) {
          actingBotId = pendingBot;
          break;
        }
      }
    } else if (gameState.subPhase === 'scapegoat_vote') {
      const activeVote = gameState.scapegoatQueue[gameState.activeScapegoatIndex];
      if (activeVote && !activeVote.resolved) {
        const pendingBot = activeVote.voterIds.find((pid) => {
          if (activeVote.votes[pid]) return false;
          const p = players.find((pl) => pl.id === pid);
          return Boolean(p && isAutoControlledSeat(p, currentUid));
        });
        if (pendingBot) actingBotId = pendingBot;
      }
    } else if (gameState.subPhase === 'infection_check') {
      const botNeedingDraw = players.find(
        (p) =>
          isAutoControlledSeat(p, currentUid) &&
          gameState.players[p.id]?.needsInfectionDraw
      );
      if (botNeedingDraw) actingBotId = botNeedingDraw.id;
    } else if (gameState.subPhase === 'end_of_day') {
      const botNeedingFood = gameState.foodPendingIds.find((pid) => {
        const p = players.find((pl) => pl.id === pid);
        return Boolean(p && isAutoControlledSeat(p, currentUid));
      });
      if (botNeedingFood) actingBotId = botNeedingFood;
    }

    if (!actingBotId) return;

    const timer = window.setTimeout(() => {
      void stepOutbreakBotTurn(activeRoom.id, players, actingBotId!);
    }, 900 + coordinatorOffsetMs);

    return () => window.clearTimeout(timer);
  }, [
    activeRoom,
    players,
    currentUid,
    coordinatorOffsetMs,
    gameState,
  ]);

  return audio;
}
