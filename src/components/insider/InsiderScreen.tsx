import React, { useState, useEffect, useMemo } from 'react';
import { InsiderPhases } from './InsiderPhases';
import { InsiderLobby } from './InsiderLobby';
import { InsiderGuideModal } from './InsiderGuideModal';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import {
  FirestoreRoom,
  FirestorePlayer,
  GamePhase,
  joinTableRoom,
  togglePlayerReady,
  updateInsiderLobbySettings,
  startInsiderGameAndDealRoles,
  acknowledgeInsiderRole,
  updateInsiderSecretWord,
  triggerInsiderWakeReveal,
  startInsiderQuizPhase,
  sendMasterQuickSignal,
  confirmWordGuessedByPlayer,
  triggerInsiderQuizTimeout,
  castGuesserJudgmentVote,
  castInsiderGeneralVote,
  resetRoomToPlayAgain,
  addPracticeTablemate,
  removePlayer,
  addFriendToRoomSeat,
  forceAcknowledgeAllInsiderRoles,
} from '../../firebase/tableService';
import {
  UserProfile,
  RoomInviteDoc,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import { getActiveRoomSession } from '../../utils/activeRoomPersistence';
import { useInsiderGameMaster } from './useInsiderGameMaster';

export interface InsiderScreenProps {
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

const INSIDER_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'STEP 1 · ตั้งโต๊ะ (4-8 คน)',
    color: 'text-emerald-800 bg-emerald-100 border-emerald-200',
  },
  role_deal: {
    label: 'STEP 2 · แจกบทบาทลับ',
    color: 'text-amber-900 bg-amber-100 border-amber-200',
  },
  word_reveal: {
    label: 'STEP 3 · เปิดดูคำศัพท์ลับ',
    color: 'text-indigo-900 bg-indigo-100 border-indigo-200',
  },
  question_phase: {
    label: 'STEP 4 · ถาม-ตอบทายคำ',
    color: 'text-rose-900 bg-rose-100 border-rose-200',
  },
  discussion_guesser_vote: {
    label: 'STEP 5 (1/2) · โหวตตัดสินคนทายถูก',
    color: 'text-amber-950 bg-amber-200 border-amber-300',
  },
  general_vote: {
    label: 'STEP 5 (2/2) · โหวตชี้ตัว Insider',
    color: 'text-rose-900 bg-rose-100 border-rose-200',
  },
  game_over: {
    label: 'STEP 6 · เฉลย & สรุปผล',
    color: 'text-purple-900 bg-purple-100 border-purple-200',
  },
};

const INSIDER_HUB_CONFIG: TabletopHubConfig = {
  emoji: '🕵️',
  tagText: 'Oink Games Edition · 4–8 คน · สืบสวนทายคำลับ',
  title: 'จอมบงการคำใบ้ (Insider)',
  description:
    'ช่วยกันถามคำถาม "ใช่ / ไม่ใช่" กับผู้คุมคำใบ้ (Master) เพื่อทายคำศัพท์ลับให้ทันเวลา และจับผิดจอมบงการ (Insider) ที่แอบรู้คำตอบแต่แรก!',
  createButtonLabel: '+ สร้างห้องใหม่ (โฮสต์โต๊ะ 4–8 คน)',
  activeRoomsTitle: 'โต๊ะ Insider ที่เปิดรอผู้เล่น',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะ Insider ที่เปิดอยู่ขณะนี้',
  emptyRoomsSubtitle:
    'กดปุ่ม "+ สร้างห้องใหม่" ด้านบนเพื่อเปิดโต๊ะแรก แล้วชวนเพื่อนเข้ามาทายคำศัพท์ลับกันเลย',
  guideButtonLabel: 'คู่มือกติกา & บทบาท',
  phaseLabels: INSIDER_PHASE_LABELS,
};

export const InsiderScreen: React.FC<InsiderScreenProps> = ({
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
  const [customLobbyWord, setCustomLobbyWord] = useState<string>('');
  const [isPeekingRole, setIsPeekingRole] = useState<boolean>(false);
  const [selectedVoteTarget, setSelectedVoteTarget] = useState<string>('');

  const savedSession = useMemo(() => {
    const s = getActiveRoomSession();
    return s && s.gameId === 'insider' ? s : null;
  }, []);

  const effectiveInitialCode =
    initialRoomCode || savedSession?.roomCode || '';

  const {
    audio,
    insiderRevealCountdown,
    setInsiderRevealCountdown,
    insiderRevealStage,
    quizSecondsLeft,
    discussionSecondsLeft,
  } = useInsiderGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
  });

  // Reset local round states when returning to lobby or leaving room
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') {
      setSelectedVoteTarget('');
      setIsPeekingRole(false);
    }
  }, [activeRoom?.id, activeRoom?.status]);

  return (
    <TabletopGameShell
      themeVariant="insider"
      gameSlug="insider"
      gameDisplayTitle="จอมบงการคำใบ้ (Insider)"
      headerTitlePrefix="🕵️ จอมบงการคำใบ้"
      defaultShareRoomName={`โต๊ะ Insider ของ ${currentUser.accountName}`}
      audioUnlockBannerText="แตะเพื่อเปิดเสียงพากย์ Game Master ประจำโต๊ะ Insider"
      roomClosedToastText="โฮสต์ได้ปิดโต๊ะจอมบงการคำใบ้แล้ว"
      roomCreatedToastPrefix="เปิดโต๊ะ Insider"
      wrongGameErrorText={(code) =>
        `รหัส #${code} ไม่ใช่โต๊ะเกมจอมบงการคำใบ้ (Insider)`
      }
      maxPlayersOnCreate={8}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={effectiveInitialCode}
      hubConfig={INSIDER_HUB_CONFIG}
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
        myPlayer,
        isLoading,
        showToast,
        runAction,
        runStartGameWithTransition,
        openShareModal,
      }) => (
        <div className="bg-gradient-to-b from-rose-50/80 via-white to-amber-50/40 border border-rose-200 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
          {room.status === 'lobby' ? (
            <InsiderLobby
              activeRoom={room}
              players={players}
              currentUser={currentUser}
              friends={friends}
              customLobbyWord={customLobbyWord}
              isLoading={isLoading}
              onCustomLobbyWordChange={setCustomLobbyWord}
              onOpenShareModal={openShareModal}
              onOpenFriendModal={onOpenFriendModal}
              onInviteFriendToRoom={(friend) =>
                void runAction(async () => {
                  await addFriendToRoomSeat(room.id, friend);
                  await sendRoomInviteToFriend(room, currentUser, friend.uid);
                  showToast(
                    `ดึงเพื่อน "${friend.accountName}" เข้าห้อง #${room.roomCode} เรียบร้อยแล้ว!`
                  );
                }, 'ไม่สามารถชวนเพื่อนเข้าห้องได้')
              }
              onUpdateLobbySettings={(cat, sec) =>
                void runAction(
                  () => updateInsiderLobbySettings(room.id, cat, sec),
                  'ไม่สามารถบันทึกการตั้งค่าโต๊ะได้'
                )
              }
              onAddPracticeBot={() =>
                void runAction(async () => {
                  await addPracticeTablemate(room.id);
                }, 'ไม่สามารถเพิ่มบอทฝึกซ้อมได้')
              }
              onRemovePlayer={(pid) =>
                void runAction(
                  () => removePlayer(room.id, pid),
                  'ไม่สามารถนำผู้เล่นออกจากโต๊ะได้'
                )
              }
              onToggleReady={() =>
                void runAction(
                  () => togglePlayerReady(room.id, !myPlayer?.isReady),
                  'ไม่สามารถเปลี่ยนสถานะพร้อมได้'
                )
              }
              onStartGame={() =>
                void runStartGameWithTransition(async () => {
                  if (!players.some((p) => p.id === currentUser.uid)) {
                    await joinTableRoom(
                      room.id,
                      currentUser.accountName,
                      currentUser.avatarUrl
                    );
                  }
                  setSelectedVoteTarget('');
                  setIsPeekingRole(false);
                  await startInsiderGameAndDealRoles(room.id);
                  if (customLobbyWord.trim()) {
                    await updateInsiderSecretWord(
                      room.id,
                      customLobbyWord.trim(),
                      'คำที่โฮสต์/Master กำหนดเอง'
                    );
                  }
                  setCustomLobbyWord('');
                })
              }
            />
          ) : (
            <InsiderPhases
              currentRoom={room}
              players={players}
              currentUid={currentUser.uid}
              isPeekingRole={isPeekingRole}
              insiderRevealCountdown={insiderRevealCountdown}
              insiderRevealStage={insiderRevealStage}
              quizSecondsLeft={quizSecondsLeft}
              discussionSecondsLeft={discussionSecondsLeft}
              selectedVoteTarget={selectedVoteTarget}
              isLoading={isLoading}
              onTogglePeekRole={() => setIsPeekingRole((prev) => !prev)}
              onAcknowledgeRole={() =>
                void runAction(
                  () => acknowledgeInsiderRole(room.id),
                  'ไม่สามารถยืนยันบทบาทได้'
                )
              }
              onUpdateSecretWord={(w, cat) =>
                void runAction(
                  () => updateInsiderSecretWord(room.id, w, cat),
                  'ไม่สามารถเปลี่ยนคำลับได้'
                )
              }
              onStartInsiderPeekSequence={() =>
                void runAction(
                  () => triggerInsiderWakeReveal(room.id, true),
                  'ไม่สามารถเริ่มลำดับลืมตาดูคำลับได้'
                )
              }
              onStartQuizImmediately={() =>
                void runAction(
                  () => startInsiderQuizPhase(room.id),
                  'ไม่สามารถเริ่มช่วงถาม-ตอบได้'
                )
              }
              onSendMasterSignal={(sig) =>
                void runAction(
                  () =>
                    sendMasterQuickSignal(
                      room.id,
                      sig,
                      room.masterSignalCount || 0
                    ),
                  'ไม่สามารถส่งสัญญาณคำตอบได้'
                )
              }
              onConfirmWordGuessed={(gid, gname) =>
                void runAction(
                  () =>
                    confirmWordGuessedByPlayer(
                      room.id,
                      gid,
                      gname,
                      Math.max(
                        30,
                        (room.quizDurationSeconds || 180) - quizSecondsLeft
                      )
                    ),
                  'ไม่สามารถบันทึกผู้ทายคำถูกได้'
                )
              }
              onTriggerTimeoutLoss={() =>
                void runAction(
                  () => triggerInsiderQuizTimeout(room.id),
                  'ไม่สามารถจบช่วงเวลาทายคำได้'
                )
              }
              onCastGuesserJudgment={(judgment) =>
                void runAction(
                  () => castGuesserJudgmentVote(room.id, judgment),
                  'ไม่สามารถส่งผลโหวตตัดสินได้'
                )
              }
              onSelectVoteTarget={setSelectedVoteTarget}
              onCastGeneralVote={() => {
                if (!selectedVoteTarget) return;
                void runAction(
                  () => castInsiderGeneralVote(room.id, selectedVoteTarget),
                  'ไม่สามารถส่งผลโหวตชี้ตัวได้'
                );
              }}
              onPlayAgain={() =>
                void runAction(async () => {
                  await resetRoomToPlayAgain(room.id);
                  setSelectedVoteTarget('');
                  setIsPeekingRole(false);
                  setInsiderRevealCountdown(null);
                }, 'ไม่สามารถเริ่มรอบใหม่ได้')
              }
              onForceAcknowledgeRoles={() =>
                void runAction(
                  () => forceAcknowledgeAllInsiderRoles(room.id),
                  'ไม่สามารถบังคับข้ามการรับทราบบทบาทได้'
                )
              }
            />
          )}
        </div>
      )}
      renderGuideModal={({ isOpen, onClose }) => (
        <InsiderGuideModal isOpen={isOpen} onClose={onClose} />
      )}
    />
  );
};
