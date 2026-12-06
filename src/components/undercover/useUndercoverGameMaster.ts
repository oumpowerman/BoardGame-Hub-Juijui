import { useEffect, useRef } from 'react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';
import {
  PhaseAudioInstruction,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

export const UNDERCOVER_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: () => ({
    isIpadConnected: false,
    speakerMode: 'host',
  }),

  persistSpeakerMode: async () => {
    // Undercover uses Host phone as single central GM speaker
  },

  resolvePhaseAudio: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ): PhaseAudioInstruction | null => {
    if (room.status === 'lobby') return null;
    const round = room.undercoverRoundNumber || 1;
    const phaseKey = `${room.id}_${room.status}_r${round}_v${Boolean(
      room.undercoverRoundVerdictPending
    )}`;

    if (room.status === 'undercover_deal') {
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDiceRoll(),
        narration: {
          kind: 'clip',
          clipId: 'uc_deal',
          dynamicText: `หมวด${room.undercoverCategoryLabel || 'ชีวิตประจำวัน'}`,
          dynamicPosition: 'after',
        },
      };
    }

    if (room.status === 'undercover_vote') {
      if (room.undercoverRoundVerdictPending) {
        const eliminatedName =
          room.undercoverLastEliminatedName || 'ผู้เล่นที่ถูกโหวต';
        const role = room.undercoverLastEliminatedRole;
        const roleLabel =
          role === 'undercover_spy'
            ? 'สายลับ'
            : role === 'undercover_mrwhite'
            ? 'มิสเตอร์ไวท์'
            : 'พลเมืองดี';
        return {
          phaseKey,
          priority: 'CRITICAL_PHASE',
          playSfx: () => tableAudio.playMorningGong(),
          narration: {
            kind: 'text',
            text: `ผลการโหวต ${eliminatedName} ถูกคัดออก และบทบาทคือ ${roleLabel} เตรียมเข้าสู่รอบที่ ${
              round + 1
            } ครับ`,
            rate: 0.96,
          },
        };
      }
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'uc_vote',
        },
      };
    }

    if (room.status === 'undercover_mrwhite_guess') {
      const accused = players.find((p) => p.id === room.accusedPlayerId);
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'uc_mrwhite_chance',
          dynamicText: accused?.name || 'มิสเตอร์ไวท์',
          dynamicPosition: 'before',
        },
      };
    }

    if (room.status === 'undercover_game_over') {
      const winnerLabel =
        room.winnerTeam === 'civilians'
          ? 'ฝ่ายพลเมืองดีชนะ'
          : room.winnerTeam === 'undercover'
          ? 'ฝ่ายสายลับชนะ'
          : 'มิสเตอร์ไวท์ชนะ';
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        narration: {
          kind: 'text',
          text: `จบเกมแล้วครับ ${winnerLabel} คำของพลเมืองคือ ${
            room.undercoverCivilianWord || '-'
          } และคำของสายลับคือ ${room.undercoverSpyWord || '-'}`,
          rate: 0.96,
        },
      };
    }

    return null;
  },

  resolveReplayText: (room: FirestoreRoom, players: FirestorePlayer[]) => {
    const round = room.undercoverRoundNumber || 1;
    if (room.status === 'undercover_deal') {
      return `แจกคำศัพท์ลับแล้วครับ หมวด ${
        room.undercoverCategoryLabel || 'ชีวิตประจำวัน'
      } ทุกคนแอบดูคำของตัวเองได้เลยครับ`;
    }
    if (room.status === 'undercover_clue') {
      const speaker = players.find((p) => p.id === room.undercoverTurnPlayerId);
      return `รอบที่ ${round} ถึงตาของ ${
        speaker?.name || 'ผู้เล่นคนถัดไป'
      } บอกคำใบ้ครับ`;
    }
    if (room.status === 'undercover_vote') {
      return `รอบที่ ${round} หมดเวลาบอกคำใบ้แล้วครับ เริ่มโหวตจับสายลับกันเลย`;
    }
    if (room.status === 'undercover_mrwhite_guess') {
      const accused = players.find((p) => p.id === room.accusedPlayerId);
      return `${accused?.name || 'มิสเตอร์ไวท์'} มีโอกาสทายคำลับของพลเมืองดีเพื่อพลิกชนะครับ`;
    }
    return 'ยินดีต้อนรับสู่โต๊ะสายลับสลับคำ ระบบเสียงพากย์พร้อมใช้งานครับ';
  },

  testVoice: {
    clipId: 'uc_test_voice',
    playSfx: () => tableAudio.playDiceRoll(),
  },
};

interface UseUndercoverGameMasterOptions {
  currentRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
}

export function useUndercoverGameMaster({
  currentRoom,
  players,
  currentUid,
}: UseUndercoverGameMasterOptions) {
  const audio = useTabletopAudioOrchestrator({
    activeRoom: currentRoom,
    players,
    currentUid,
    isIpadBoardView: false,
    audioPack: UNDERCOVER_AUDIO_PACK,
  });

  const lastSpeakerAnnouncedRef = useRef<string>('');

  // Speaker Turn Callout during Clue Phase (Host only, non-interrupting queue)
  useEffect(() => {
    if (!currentRoom || currentRoom.status !== 'undercover_clue') {
      lastSpeakerAnnouncedRef.current = '';
      return;
    }
    if (
      !audio.shouldSpeakOnThisDevice ||
      !currentRoom.undercoverTurnPlayerId
    ) {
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
    audio.shouldSpeakOnThisDevice,
  ]);

  return audio;
}
