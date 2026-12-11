import React, { useState, useMemo } from 'react';
import {
  joinTableRoom,
  addPracticeTablemate,
  addFriendToRoomSeat,
  removePlayer,
  FirestoreRoom,
  FirestorePlayer,
  GamePhase,
} from '../../firebase/tableService';
import {
  updateAvalonLobbySettings,
  setPlayerAvalonRole,
  startAvalonGame,
  acknowledgeAvalonRole,
  updateAvalonDraftTeam,
  proposeAvalonTeam,
  submitAvalonTeamVote,
  advanceFromAvalonVoteResult,
  submitAvalonQuestVote,
  submitAvalonAssassination,
  rematchAvalonGame,
} from '../../firebase/table/avalonService';
import {
  UserProfile,
  RoomInviteDoc,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import { getActiveRoomSession } from '../../utils/activeRoomPersistence';
import { useAvalonGameMaster } from './useAvalonGameMaster';
import { useAvalonBotAutomation } from './useAvalonBotAutomation';
import { AvalonLobby } from './AvalonLobby';
import { AvalonPhases } from './AvalonPhases';
import { AvalonGuideModal } from './AvalonGuideModal';

export interface AvalonScreenProps {
  currentUser: UserProfile;
  friends: UserProfile[];
  pendingFriendRequestsCount: number;
  roomInvites: RoomInviteDoc[];
  rooms: FirestoreRoom[];
  initialRoomCode?: string;
  onBackToCatalog: () => void;
  onOpenFriendModal: () => void;
  onActiveRoomChange?: (room: FirestoreRoom | null) => void;
}

const AVALON_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'STEP 1 · ตั้งโต๊ะอัศวิน (5–10 คน)',
    color: 'text-emerald-800 bg-emerald-100 border-emerald-200',
  },
  avalon_role_reveal: {
    label: 'STEP 2 · ส่องบทบาท & นิมิตลับ',
    color: 'text-amber-900 bg-amber-100 border-amber-200',
  },
  avalon_team_selection: {
    label: 'STEP 3 · หัวหน้าทีมจัดทัพ',
    color: 'text-sky-900 bg-sky-100 border-sky-200',
  },
  avalon_team_vote: {
    label: 'STEP 4 · โหวตรับรองทีมภารกิจ',
    color: 'text-indigo-900 bg-indigo-100 border-indigo-200',
  },
  avalon_team_vote_result: {
    label: 'STEP 4 · ผลมติโหวตทีม',
    color: 'text-amber-950 bg-amber-200 border-amber-300',
  },
  avalon_quest_vote: {
    label: 'STEP 5 · ลงการ์ดภารกิจลับ',
    color: 'text-rose-900 bg-rose-100 border-rose-200',
  },
  avalon_assassination: {
    label: 'STEP 6 · ลอบสังหารเมอร์ลิน',
    color: 'text-purple-900 bg-purple-100 border-purple-200',
  },
  avalon_scoring: {
    label: 'STEP 7 · เฉลยบทบาท & สรุปผล',
    color: 'text-emerald-950 bg-emerald-200 border-emerald-300',
  },
};

const AVALON_HUB_CONFIG: TabletopHubConfig = {
  emoji: '👑',
  tagText: 'THE RESISTANCE: AVALON · 5–10 คน · บลัฟฟ์ & สืบสวน',
  title: 'Avalon: ศึกอัศวินโต๊ะกลม',
  description:
    'เกมซ่อนบทบาทระดับตำนาน เล่นสดที่โต๊ะต่อหน้ากัน โดยให้ระบบดิจิทัลช่วยแจกบทบาท แอบส่องนิมิตเมอร์ลิน โหวตรับรองทีม ลุ้นเปิดการ์ดภารกิจทีละใบ และบันทึกคะแนน ELO อย่างแม่นยำ!',
  createButtonLabel: 'เปิดโต๊ะอัศวินใหม่ (5–10 คน)',
  activeRoomsTitle: 'โต๊ะอัศวิน Avalon ที่เปิดรอผู้เล่น',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะอัศวินที่เปิดอยู่ขณะนี้',
  emptyRoomsSubtitle:
    'กดปุ่ม "เปิดโต๊ะอัศวินใหม่" ด้านบนเพื่อสร้างห้องแรก แล้วชวนเพื่อนอัศวินเข้าวงได้เลย',
  guideButtonLabel: 'คู่มือกติกา & บทบาท',
  phaseLabels: AVALON_PHASE_LABELS,
};

export const AvalonScreen: React.FC<AvalonScreenProps> = ({
  currentUser,
  friends,
  rooms,
  initialRoomCode = '',
  onBackToCatalog,
  onOpenFriendModal,
  onActiveRoomChange,
}) => {
  const [activeRoom, setActiveRoom] = useState<FirestoreRoom | null>(null);
  const [players, setPlayers] = useState<FirestorePlayer[]>([]);
  const [isIpadBoardView, setIsIpadBoardView] = useState<boolean>(false);

  const savedSession = useMemo(() => {
    const s = getActiveRoomSession();
    return s && s.gameId === 'avalon' ? s : null;
  }, []);

  const effectiveInitialCode =
    initialRoomCode || savedSession?.roomCode || '';

  const {
    audio,
    playCardFlipSound,
    playSuspenseTick,
    playCardSuccessSound,
    playCardFailSound,
    playVoteCastSound,
  } = useAvalonGameMaster(activeRoom, players, currentUser.uid);

  // Host-driven Bot AI & Vote-Result Auto-Advance (prevents all soft-locks)
  useAvalonBotAutomation(activeRoom, players, currentUser.uid);

  return (
    <TabletopGameShell
      themeVariant="avalon"
      gameSlug="avalon"
      gameDisplayTitle="ศึกอัศวินโต๊ะกลม (Avalon)"
      headerTitlePrefix="👑 ศึกอัศวินโต๊ะกลม"
      defaultShareRoomName={`โต๊ะอัศวินของ ${currentUser.accountName}`}
      audioUnlockBannerText="แตะเพื่อเปิดเสียงพากย์ Game Master ประจำโต๊ะ Avalon"
      roomClosedToastText="โฮสต์ได้ปิดโต๊ะอัศวิน Avalon แล้ว"
      roomCreatedToastPrefix="เปิดโต๊ะอัศวิน Avalon"
      wrongGameErrorText={(code) =>
        `รหัส #${code} ไม่ใช่โต๊ะเกมศึกอัศวินโต๊ะกลม (Avalon)`
      }
      maxPlayersOnCreate={10}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={effectiveInitialCode}
      hubConfig={AVALON_HUB_CONFIG}
      activeRoom={activeRoom}
      setActiveRoom={setActiveRoom}
      players={players}
      setPlayers={setPlayers}
      isIpadBoardView={isIpadBoardView}
      setIsIpadBoardView={setIsIpadBoardView}
      audio={audio}
      onRegisterIpadBoard={async () => {}}
      onBackToCatalog={onBackToCatalog}
      onOpenFriendModal={onOpenFriendModal}
      onActiveRoomChange={onActiveRoomChange}
      renderIpadBoardView={() => null}
      renderActiveRoomContent={({
        room,
        isLoading,
        showToast,
        setErrorMessage,
        runAction,
        runStartGameWithTransition,
      }) =>
        room.status === 'lobby' ? (
          <AvalonLobby
            currentRoom={room}
            players={players}
            currentUid={currentUser.uid}
            friends={friends}
            isLoading={isLoading}
            onUpdateSettings={(settings) =>
              runAction(
                () => updateAvalonLobbySettings(room.id, settings),
                'ไม่สามารถบันทึกการตั้งค่าโต๊ะได้'
              )
            }
            onAddBot={() =>
              runAction(async () => {
                await addPracticeTablemate(room.id);
              }, 'ไม่สามารถเพิ่มบอทอัศวินได้')
            }
            onRemovePlayer={(pid) =>
              runAction(
                () => removePlayer(room.id, pid),
                'ไม่สามารถนำผู้เล่นออกจากโต๊ะได้'
              )
            }
            onPullFriend={(friend) =>
              runAction(async () => {
                await addFriendToRoomSeat(room.id, friend);
                await sendRoomInviteToFriend(room, currentUser, friend.uid);
                showToast(
                  `ดึงเพื่อน "${friend.accountName}" เข้าสู่โต๊ะ #${room.roomCode} แล้ว!`
                );
              }, 'ไม่สามารถดึงเพื่อนเข้าโต๊ะได้')
            }
            onStartGame={() =>
              runStartGameWithTransition(async () => {
                if (!players.some((p) => p.id === currentUser.uid)) {
                  await joinTableRoom(
                    room.id,
                    currentUser.accountName,
                    currentUser.avatarUrl
                  );
                }
                const targetMin = Math.max(5, room.avalonTargetPlayers || 5);
                const botsNeeded = Math.max(0, targetMin - players.length);
                for (let i = 0; i < botsNeeded; i++) {
                  await addPracticeTablemate(room.id);
                }
                await startAvalonGame(room.id);
              })
            }
            onOpenInviteModal={onOpenFriendModal}
            onPlayFlipSound={playCardFlipSound}
          />
        ) : (
          <AvalonPhases
            currentRoom={room}
            players={players}
            currentUid={currentUser.uid}
            isLoading={isLoading}
            onSelectManualRole={(role) =>
              runAction(
                () => setPlayerAvalonRole(room.id, currentUser.uid, role),
                'ไม่สามารถเลือกบทบาทได้'
              )
            }
            onConfirmRoleRevealed={() =>
              runAction(async () => {
                const res = await acknowledgeAvalonRole(
                  room.id,
                  currentUser.uid
                );
                if (res.manualConflictMessage) {
                  setErrorMessage(res.manualConflictMessage);
                }
              }, 'ไม่สามารถยืนยันบทบาทได้')
            }
            onUpdateDraftTeam={(draftIds) =>
              updateAvalonDraftTeam(room.id, draftIds)
            }
            onProposeTeam={(ids) =>
              runAction(
                () => proposeAvalonTeam(room.id, ids),
                'ไม่สามารถส่งรายชื่อทีมภารกิจได้'
              )
            }
            onSubmitTeamVote={(choice) =>
              runAction(
                () => submitAvalonTeamVote(room.id, currentUser.uid, choice),
                'ไม่สามารถส่งผลโหวตรับรองทีมได้'
              )
            }
            onAdvanceVoteResult={() =>
              runAction(
                () => advanceFromAvalonVoteResult(room.id),
                'ไม่สามารถดำเนินการต่อได้'
              )
            }
            onSubmitQuestVote={(choice) =>
              runAction(
                () => submitAvalonQuestVote(room.id, currentUser.uid, choice),
                'ไม่สามารถส่งการ์ดภารกิจได้'
              )
            }
            onSubmitAssassination={(targetId) =>
              runAction(
                () => submitAvalonAssassination(room.id, targetId),
                'ไม่สามารถลอบสังหารได้'
              )
            }
            onRematch={() =>
              runAction(
                () => rematchAvalonGame(room.id),
                'ไม่สามารถเริ่มเกมรอบใหม่ได้'
              )
            }
            onPlayCardFlipSound={playCardFlipSound}
            onPlaySuspenseTick={playSuspenseTick}
            onPlayCardSuccessSound={playCardSuccessSound}
            onPlayCardFailSound={playCardFailSound}
            onPlayVoteCastSound={playVoteCastSound}
          />
        )
      }
      renderGuideModal={({ isOpen, onClose }) => (
        <AvalonGuideModal isOpen={isOpen} onClose={onClose} />
      )}
    />
  );
};

export default AvalonScreen;
