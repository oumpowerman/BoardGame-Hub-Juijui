import {
  FirestorePlayer,
  FirestoreRoom,
  resolveUnifiedSpeakerState,
  updateUnifiedSpeakerMode,
} from '../firebase/tableService';
import { tableAudio } from '../utils/tableAudio';
import {
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from './useTabletopAudioOrchestrator';

function resolveHuesCuesAnnouncementText(room: FirestoreRoom): string {
  const clueGiverName = room.hcClueGiverName || 'โฮสต์';
  const clue1 = room.hcClue1 || '';
  const clue2 = room.hcClue2 || '';

  switch (room.status) {
    case 'hc_clue_1':
      return `เริ่มรอบใหม่แล้วครับ ขอเชิญผู้ให้คำใบ้ คุณ ${clueGiverName} ดูสีลับในโทรศัพท์ แล้วตั้งคำใบ้ที่หนึ่ง จำนวนหนึ่งคำครับ`;
    case 'hc_guess_1':
      return `คำใบ้ที่หนึ่งคือคำว่า ${
        clue1 || 'ปริศนา'
      }... ขอเชิญผู้เล่นทุกคนเลือกสีในโทรศัพท์ของตัวเอง หรือลากหมากชื่อตัวเองบนกระดานไอแพดได้เลยครับ`;
    case 'hc_clue_2':
      return `เชิญผู้ให้คำใบ้ คุณ ${clueGiverName} ให้คำใบ้เพิ่มเติมรอบที่สอง หรือกดเปิดเผยเฉลยได้เลยครับ`;
    case 'hc_guess_2':
      return `คำใบ้เพิ่มเติมคือคำว่า ${clue2}... ผู้เล่นทุกคนสามารถขยับหมากทายสีในโทรศัพท์หรือบนไอแพดเพื่อปรับตำแหน่งได้เลยครับ`;
    case 'hc_scoring':
      return 'หมดเวลาทายสีแล้วครับ! เปิดเผยกรอบคะแนนสีเป้าหมาย 3 คูณ 3 บนกระดานไอแพด และสรุปคะแนนประจำรอบครับ';
    default:
      return 'เตรียมพร้อมเข้าสู่โต๊ะเกมทายสี Hues and Cues เมื่อพร้อมแล้วกดเริ่มเกมได้เลยครับ';
  }
}

export const HUES_CUES_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: (room) =>
    resolveUnifiedSpeakerState(room, {
      ipadConnectedKey: 'hcIpadConnected',
    }),
  persistSpeakerMode: async (roomId, nextMode) => {
    await updateUnifiedSpeakerMode(roomId, nextMode);
  },
  resolvePhaseAudio: (room) => {
    const status = room.status;
    if (
      status !== 'hc_clue_1' &&
      status !== 'hc_guess_1' &&
      status !== 'hc_clue_2' &&
      status !== 'hc_guess_2' &&
      status !== 'hc_scoring'
    ) {
      return null;
    }

    const phaseKey = `${room.id}_${status}_${room.hcClueGiverId || ''}_${
      room.hcClue1 || ''
    }_${room.hcClue2 || ''}_${room.hcSecretTileId || ''}`;
    const text = resolveHuesCuesAnnouncementText(room);

    const playSfx = () => {
      if (status === 'hc_clue_1') {
        tableAudio.playWakeChime(1);
      } else if (status === 'hc_guess_1') {
        tableAudio.playHourChime(3);
      } else if (status === 'hc_clue_2') {
        tableAudio.playWakeChime(4);
      } else if (status === 'hc_guess_2') {
        tableAudio.playHourChime(5);
      } else if (status === 'hc_scoring') {
        tableAudio.playMorningGong();
      }
    };

    return {
      phaseKey,
      priority: 'CRITICAL_PHASE',
      playSfx,
      narration: {
        kind: 'text',
        text,
      },
    };
  },
  resolveReplayText: (room) => resolveHuesCuesAnnouncementText(room),
  testVoice: {
    clipId: 'gm_test',
    playSfx: () => tableAudio.playWakeChime(1),
  },
};

export interface UseHuesCuesGameMasterProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
}

export function useHuesCuesGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseHuesCuesGameMasterProps) {
  return useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView,
    audioPack: HUES_CUES_AUDIO_PACK,
  });
}
