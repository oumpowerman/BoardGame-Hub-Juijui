import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { AVALON_QUEST_MATRIX } from '../../data/avalonRules';
import { tableAudio } from '../../utils/tableAudio';
import {
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

export const AVALON_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: () => ({
    isIpadConnected: false,
    speakerMode: 'host',
  }),
  persistSpeakerMode: async () => {},
  resolvePhaseAudio: (room, players) => {
    const status = room.status;
    const questIndex = room.avalonCurrentQuestIndex || 0;
    const questNumber = questIndex + 1;
    const totalPlayers = Math.min(10, Math.max(5, players.length || 5));
    const matrix = AVALON_QUEST_MATRIX[totalPlayers] || AVALON_QUEST_MATRIX[5];
    const currentQuestReq = matrix.quests[questIndex] || matrix.quests[0];

    if (status === 'avalon_role_reveal') {
      return {
        phaseKey: `${room.id}_avalon_role_reveal`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playWakeChime(2),
        narration: {
          kind: 'clip',
          clipId: 'av_role_deal',
        },
      };
    }

    if (status === 'avalon_team_selection') {
      const leaderId = room.avalonLeaderId || '';
      const leaderName =
        players.find((p) => p.id === leaderId)?.name || 'หัวหน้าอัศวิน';
      const rejectedCount = room.avalonRejectedTeamsCount || 0;
      const resultsLen = room.avalonQuestResults?.length || 0;
      return {
        phaseKey: `${room.id}_avalon_team_sel_q${questNumber}_l${leaderId}_r${rejectedCount}_res${resultsLen}`,
        priority: 'GAME_EVENT',
        playSfx: () => tableAudio.playWakeChime(questNumber),
        narration: {
          kind: 'clip',
          clipId: 'av_team_select',
          dynamicText: `ภารกิจที่ ${questNumber} หัวหน้าทีมคือคุณ ${leaderName} เลือกอัศวิน ${currentQuestReq.teamSize} คน`,
          dynamicPosition: 'after',
        },
      };
    }

    if (status === 'avalon_team_vote') {
      const rejectedCount = room.avalonRejectedTeamsCount || 0;
      return {
        phaseKey: `${room.id}_avalon_team_vote_q${questNumber}_r${rejectedCount}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playHourChime(3),
        narration: {
          kind: 'clip',
          clipId: 'av_team_vote',
        },
      };
    }

    if (status === 'avalon_team_vote_result') {
      const history = room.avalonVoteHistory || [];
      const latest = history[history.length - 1];
      const approved = latest ? latest.approved : true;
      const approves = latest?.approves ?? 0;
      const rejects = latest?.rejects ?? 0;
      return {
        phaseKey: `${room.id}_avalon_vote_res_${history.length}_${approved}`,
        priority: 'GAME_EVENT',
        playSfx: () =>
          approved ? tableAudio.playWakeChime(4) : tableAudio.playSleepChime(),
        narration: {
          kind: 'text',
          text: approved
            ? `ผลโหวตผ่านมติ เห็นชอบ ${approves} ต่อ ${rejects} เชิญทีมออกทำภารกิจครับ`
            : `ทีมถูกคัดค้าน ${rejects} ต่อ ${approves} เปลี่ยนหัวหน้าทีมคนถัดไปครับ`,
        },
      };
    }

    if (status === 'avalon_quest_vote') {
      return {
        phaseKey: `${room.id}_avalon_quest_vote_q${questNumber}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'av_quest_vote',
        },
      };
    }

    if (status === 'avalon_assassination') {
      return {
        phaseKey: `${room.id}_avalon_assassination`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playSleepChime(),
        narration: {
          kind: 'clip',
          clipId: 'av_assassination',
        },
      };
    }

    if (status === 'avalon_scoring') {
      const winnerTeam = room.winnerTeam || 'good';
      const assassinated = Boolean(room.avalonAssassinationSuccess);
      const clipId =
        winnerTeam === 'good'
          ? 'av_gameover_good'
          : assassinated
          ? 'av_gameover_evil_assassin'
          : 'av_gameover_evil_quests';
      return {
        phaseKey: `${room.id}_avalon_scoring_${winnerTeam}_${assassinated}`,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDramaticReveal(winnerTeam === 'good'),
        narration: {
          kind: 'clip',
          clipId,
        },
      };
    }

    return null;
  },
  resolveEventAudio: (room) => {
    const results = room.avalonQuestResults || [];
    if (results.length === 0) return null;
    const latest = results[results.length - 1];
    if (!latest) return null;
    const questNo = latest.questIndex + 1;

    return {
      eventId: `${room.id}_av_quest_res_${results.length}_${questNo}_${latest.passed}`,
      priority: 'GAME_EVENT',
      playSfx: () => {
        if (latest.passed) {
          tableAudio.playWakeChime(5);
        } else {
          tableAudio.playSleepChime();
        }
      },
      narration: latest.passed
        ? {
            kind: 'clip',
            clipId: 'av_quest_pass',
            dynamicText: `ภารกิจที่ ${questNo} สำเร็จ`,
            dynamicPosition: 'after',
          }
        : {
            kind: 'clip',
            clipId: 'av_quest_fail',
            dynamicText: `พบใบล้มเหลว ${latest.failCount} ใบ`,
            dynamicPosition: 'after',
          },
    };
  },
  resolveReplayText: (room, players) => {
    const questNumber = (room.avalonCurrentQuestIndex || 0) + 1;
    switch (room.status) {
      case 'avalon_role_reveal':
        return 'แจกบทบาทอัศวินโต๊ะกลมเรียบร้อยแล้ว ขอให้ทุกคนแอบดูบทบาทของตัวเอง';
      case 'avalon_team_selection': {
        const leaderName =
          players.find((p) => p.id === room.avalonLeaderId)?.name ||
          'หัวหน้าอัศวิน';
        return `ภารกิจที่ ${questNumber} เชิญหัวหน้าทีม คุณ ${leaderName} เสนอรายชื่ออัศวินออกทำภารกิจครับ`;
      }
      case 'avalon_team_vote':
        return `ถึงเวลาโหวตเห็นชอบหรือไม่เห็นชอบทีมภารกิจที่ ${questNumber} ครับ`;
      case 'avalon_team_vote_result':
        return 'กำลังแสดงผลโหวตรับรองทีมของทุกคนครับ';
      case 'avalon_quest_vote':
        return `อัศวินที่ถูกเลือกเข้าสู่ภารกิจที่ ${questNumber} โปรดลงการ์ดภารกิจแบบลับครับ`;
      case 'avalon_assassination':
        return 'ฝ่ายธรรมะชนะครบสามภารกิจแล้ว ถึงเวลาของนักฆ่าในการลอบสังหารเมอร์ลินครับ';
      case 'avalon_scoring':
        return room.winnerTeam === 'good'
          ? 'จบเกมครับ ฝ่ายอัศวินแห่งอาเธอร์เป็นฝ่ายชนะ!'
          : 'จบเกมครับ ฝ่ายสมุนแห่งมอร์เดร็ดเป็นฝ่ายชนะ!';
      default:
        return 'เตรียมพร้อมเข้าสู่ศึกอัศวินโต๊ะกลม อวาลอน ครับ';
    }
  },
  testVoice: {
    clipId: 'av_test',
    playSfx: () => tableAudio.playWakeChime(3),
  },
};

export function useAvalonGameMaster(
  room?: FirestoreRoom | null,
  players: FirestorePlayer[] = [],
  currentUid?: string
) {
  const orchestrator = useTabletopAudioOrchestrator({
    activeRoom: room || null,
    players,
    currentUid: currentUid || '',
    isIpadBoardView: false,
    audioPack: AVALON_AUDIO_PACK,
  });

  const {
    isVoiceEnabled,
    setIsVoiceEnabled,
    isSfxEnabled,
    setIsSfxEnabled,
    testGmVoice,
    replayCurrentAnnouncement,
    dispatchSfx,
  } = orchestrator;

  const isGameOver = room?.status === 'avalon_scoring';

  const playTone = (
    freq: number,
    duration: number,
    type: OscillatorType = 'sine'
  ) => {
    dispatchSfx(() => tableAudio.playTone(freq, duration, type));
  };

  const playChime = () => {
    playTone(523.25, 0.2); // C5
    setTimeout(() => playTone(659.25, 0.3), 150); // E5
  };

  const playCardFlipSound = () => {
    playTone(440, 0.08, 'triangle');
    setTimeout(() => playTone(587.33, 0.12, 'sine'), 60);
  };

  const playSuspenseTick = () => {
    playTone(164.81, 0.1, 'sawtooth'); // E3 suspense pulse
  };

  const playCardSuccessSound = () => {
    playTone(587.33, 0.12, 'sine'); // D5
    setTimeout(() => playTone(880, 0.25, 'sine'), 100); // A5
  };

  const playCardFailSound = () => {
    playTone(196, 0.2, 'sawtooth'); // G3
    setTimeout(() => playTone(146.83, 0.35, 'sawtooth'), 150); // D3
  };

  const playVoteCastSound = () => {
    playTone(659.25, 0.08, 'sine');
  };

  const playQuestFailSound = () => {
    playTone(220, 0.3, 'sawtooth');
    setTimeout(() => playTone(180, 0.4, 'sawtooth'), 200);
  };

  const playFanfare = () => {
    if (!isSfxEnabled) return;
    playTone(523.25, 0.15);
    setTimeout(() => playTone(659.25, 0.15), 150);
    setTimeout(() => playTone(783.99, 0.15), 300);
    setTimeout(() => playTone(1046.5, 0.4), 450);
  };

  useEffect(() => {
    if (isGameOver) {
      playFanfare();
      confetti({
        particleCount: 75,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#059669', '#d97706', '#2563eb', '#dc2626'],
      });
    }
  }, [isGameOver]);

  return {
    audio: orchestrator,
    isVoiceEnabled,
    setIsVoiceEnabled,
    isSfxEnabled,
    setIsSfxEnabled,
    testGmVoice,
    replayCurrentAnnouncement,
    playChime,
    playCardFlipSound,
    playSuspenseTick,
    playCardSuccessSound,
    playCardFailSound,
    playVoteCastSound,
    playQuestFailSound,
    playFanfare,
  };
}
