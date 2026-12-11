import { useEffect, useMemo } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
} from '../../firebase/table/types';
import { isAutoControlledSeat } from '../../firebase/table/roomHelpers';
import { resolveUnifiedSpeakerState } from '../../firebase/table/roomEnvelopeAdapter';
import {
  getAyutthayaStateFromRoom,
  stepAyutthayaBotTurn,
  updateAyutthayaSpeakerMode,
} from '../../firebase/table/ayutthayaService';
import { tableAudio } from '../../utils/tableAudio';
import {
  PhaseAudioInstruction,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

interface UseAyutthayaGameMasterProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
}

export const AYUTTHAYA_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: (room) => resolveUnifiedSpeakerState(room),

  persistSpeakerMode: async (roomId, nextMode) => {
    await updateAyutthayaSpeakerMode(roomId, nextMode);
  },

  resolvePhaseAudio: (
    room: FirestoreRoom
  ): PhaseAudioInstruction | null => {
    if (room.status === 'lobby') return null;
    const ayu = getAyutthayaStateFromRoom(room);
    const eventId = ayu.lastEventId || '';
    const summary = ayu.lastEventSummaryTh || '';

    if (room.status === 'ayu_finished' && ayu.winnerId) {
      return {
        phaseKey: `${room.id}_ayu_win_${ayu.roundNumber}_${ayu.winnerId}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDramaticReveal(true),
        narration: {
          kind: 'text',
          text: summary,
          rate: 0.96,
          pitch: 1.0,
        },
      };
    }

    if (
      eventId.startsWith('start_') ||
      eventId.startsWith('roll7_') ||
      eventId.startsWith('play_') ||
      eventId.startsWith('citadel_')
    ) {
      return {
        phaseKey: `${room.id}_ayu_ev_${eventId}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () =>
          eventId.startsWith('roll7_')
            ? tableAudio.playHourChime(4)
            : tableAudio.playMorningGong(),
        narration: {
          kind: 'text',
          text: summary,
          rate: 0.98,
          pitch: 1.0,
        },
      };
    }

    return null;
  },

  resolveReplayText: (room: FirestoreRoom) => {
    const ayu = getAyutthayaStateFromRoom(room);
    return (
      ayu.lastEventSummaryTh ||
      'ศึกการค้าแห่งลุ่มน้ำเจ้าพระยากำลังดำเนินอยู่ครับ'
    );
  },

  testVoice: {
    text: 'สวัสดีครับ ยินดีต้อนรับสู่บุกเบิกอโยธยา เสียงพากย์เจ้ากรมท่าพร้อมทำหน้าที่แล้วครับ',
    playSfx: () => tableAudio.playMorningGong(),
  },
};

export function useAyutthayaGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseAyutthayaGameMasterProps) {
  const audio = useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView,
    audioPack: AYUTTHAYA_AUDIO_PACK,
  });

  const isHost = activeRoom?.hostId === currentUid;
  const isIpadConnected = Boolean(activeRoom?.ipadConnected);
  const gameState = useMemo(
    () => getAyutthayaStateFromRoom(activeRoom),
    [activeRoom]
  );

  // Coordinator delay so iPad -> Host -> Guest drives AI bot steps without race conditions
  const coordinatorOffsetMs = useMemo(() => {
    const isVisible =
      typeof document === 'undefined' ||
      document.visibilityState === 'visible';
    if (isIpadBoardView && isVisible) return 0;
    if (isHost && !isIpadConnected && isVisible) return 0;
    if (isHost && isIpadConnected && isVisible) return 1100;
    return 2400;
  }, [isHost, isIpadBoardView, isIpadConnected]);

  // AI Bot Turn Autopilot (Setup, Monsoon Discard, Trade Offer Response, Active Turn)
  useEffect(() => {
    if (!activeRoom) return;
    if (
      activeRoom.status !== 'ayu_setup' &&
      activeRoom.status !== 'ayu_playing'
    ) {
      return;
    }
    if (gameState.subPhase === 'finished') return;

    let actingBotId: string | null = null;

    if (gameState.subPhase === 'monsoon_discard') {
      const botNeedingDiscard = players.find(
        (p) =>
          isAutoControlledSeat(p, currentUid) &&
          (gameState.merchants[p.id]?.pendingDiscardCount ?? 0) > 0
      );
      if (botNeedingDiscard) {
        actingBotId = botNeedingDiscard.id;
      }
    } else if (gameState.pendingTradeOffer) {
      const offer = gameState.pendingTradeOffer;
      const botToRespond = players.find(
        (p) =>
          isAutoControlledSeat(p, currentUid) &&
          p.id !== offer.fromPlayerId &&
          !offer.declinedByIds.includes(p.id)
      );
      if (botToRespond) {
        actingBotId = botToRespond.id;
      }
    } else {
      const activePlayer = players.find(
        (p) => p.id === gameState.activePlayerId
      );
      if (activePlayer && isAutoControlledSeat(activePlayer, currentUid)) {
        actingBotId = activePlayer.id;
      }
    }

    if (!actingBotId) return;

    const timer = window.setTimeout(() => {
      void stepAyutthayaBotTurn(activeRoom.id, players, actingBotId!);
    }, 850 + coordinatorOffsetMs);

    return () => window.clearTimeout(timer);
  }, [
    activeRoom,
    players,
    currentUid,
    coordinatorOffsetMs,
    gameState.subPhase,
    gameState.activePlayerId,
    gameState.setupStepIndex,
    gameState.lastEventId,
    gameState.pendingTradeOffer,
    gameState.merchants,
  ]);

  return audio;
}
