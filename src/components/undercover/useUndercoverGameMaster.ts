import { useEffect, useRef } from 'react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';

interface UseUndercoverGameMasterOptions {
  currentRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  soundEnabled: boolean;
}

export function useUndercoverGameMaster({
  currentRoom,
  players,
  currentUid,
  soundEnabled,
}: UseUndercoverGameMasterOptions) {
  const lastPhaseAnnouncedRef = useRef<string>('');
  const lastSpeakerAnnouncedRef = useRef<string>('');
  const isHost = Boolean(
    currentRoom && currentUid && currentRoom.hostId === currentUid
  );

  useEffect(() => {
    thaiGameMaster.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      thaiGameMaster.cancel();
    };
  }, []);

  // Phase & Round Verdict Voice Narration (Host only)
  useEffect(() => {
    if (!currentRoom || !soundEnabled || !isHost) return;
    if (currentRoom.status === 'lobby') {
      lastPhaseAnnouncedRef.current = '';
      lastSpeakerAnnouncedRef.current = '';
      return;
    }

    const round = currentRoom.undercoverRoundNumber || 1;
    const phaseKey = `${currentRoom.id}_${currentRoom.status}_r${round}_v${Boolean(
      currentRoom.undercoverRoundVerdictPending
    )}`;

    if (lastPhaseAnnouncedRef.current === phaseKey) return;
    lastPhaseAnnouncedRef.current = phaseKey;

    if (currentRoom.status === 'undercover_deal') {
      thaiGameMaster.speakUndercoverDeal(
        currentRoom.undercoverCategoryLabel || 'ชีวิตประจำวัน'
      );
    } else if (currentRoom.status === 'undercover_vote') {
      if (currentRoom.undercoverRoundVerdictPending) {
        const eliminatedName =
          currentRoom.undercoverLastEliminatedName || 'ผู้เล่นที่ถูกโหวต';
        const role = currentRoom.undercoverLastEliminatedRole;
        const roleLabel =
          role === 'undercover_spy'
            ? 'สายลับ'
            : role === 'undercover_mrwhite'
            ? 'มิสเตอร์ไวท์'
            : 'พลเมืองดี';
        thaiGameMaster.speakUndercoverRoundVerdict(
          eliminatedName,
          roleLabel,
          round + 1
        );
      } else {
        thaiGameMaster.speakUndercoverVotePhase(round);
      }
    } else if (currentRoom.status === 'undercover_mrwhite_guess') {
      const accused = players.find((p) => p.id === currentRoom.accusedPlayerId);
      thaiGameMaster.speakUndercoverMrWhiteChance(
        accused?.name || 'มิสเตอร์ไวท์'
      );
    } else if (currentRoom.status === 'undercover_game_over') {
      thaiGameMaster.speakUndercoverGameOver(
        currentRoom.winnerTeam,
        currentRoom.undercoverCivilianWord || '-',
        currentRoom.undercoverSpyWord || '-'
      );
    }
  }, [
    currentRoom?.id,
    currentRoom?.status,
    currentRoom?.undercoverRoundVerdictPending,
    currentRoom?.undercoverRoundNumber,
    currentRoom?.undercoverLastEliminatedName,
    currentRoom?.undercoverLastEliminatedRole,
    currentRoom?.accusedPlayerId,
    currentRoom?.winnerTeam,
    soundEnabled,
    isHost,
    players,
  ]);

  // Speaker Turn Callout during Clue Phase (Host only)
  useEffect(() => {
    if (!currentRoom || currentRoom.status !== 'undercover_clue') {
      lastSpeakerAnnouncedRef.current = '';
      return;
    }
    if (!soundEnabled || !isHost || !currentRoom.undercoverTurnPlayerId) {
      return;
    }

    const round = currentRoom.undercoverRoundNumber || 1;
    const speakerKey = `${currentRoom.id}_r${round}_${currentRoom.undercoverTurnPlayerId}`;
    if (lastSpeakerAnnouncedRef.current === speakerKey) return;

    const speaker = players.find(
      (p) => p.id === currentRoom.undercoverTurnPlayerId
    );
    if (!speaker) return;

    lastSpeakerAnnouncedRef.current = speakerKey;
    thaiGameMaster.speakUndercoverSpeakerTurn(round, speaker.name);
  }, [
    currentRoom?.id,
    currentRoom?.status,
    currentRoom?.undercoverTurnPlayerId,
    currentRoom?.undercoverRoundNumber,
    players,
    soundEnabled,
    isHost,
  ]);
}
