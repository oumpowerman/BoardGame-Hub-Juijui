import React, { useEffect, useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  addFriendToRoomSeat,
  addPracticeTablemate,
  advanceDetectiveClubCardRound,
  advanceDetectiveClubSpeaker,
  confirmDetectiveClubCardPlaced,
  finishDetectiveClubMatch,
  joinTableRoom,
  reassignDetectiveClubActivePlayer,
  rematchDetectiveClubGame,
  removePlayer,
  restartDetectiveClubNewMatch,
  startDetectiveClubGame,
  startDetectiveClubVoting,
  submitDetectiveClubSecretWord,
  submitDetectiveClubVote,
  togglePlayerReady,
  updateDetectiveClubLobbySettings,
} from '../../firebase/tableService';
import {
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import { DetectiveClubLobby } from './DetectiveClubLobby';
import { DetectiveClubPhases } from './DetectiveClubPhases';
import { DetectiveClubGuideModal } from './DetectiveClubGuideModal';
import { useDetectiveClubGameMaster } from './useDetectiveClubGameMaster';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';

export interface DetectiveClubScreenProps {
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

const DETECTIVE_CLUB_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'STEP 1 · ตั้งโต๊ะ (4-8 คน)',
    color: 'text-emerald-800 bg-emerald-100 border-emerald-200',
  },
  dc_word_entry: {
    label: 'STEP 2 · ตั้งคำศัพท์ลับ',
    color: 'text-amber-900 bg-amber-100 border-amber-200',
  },
  dc_card_rounds: {
    label: 'STEP 3 · วางการ์ดจริง 2 รอบ',
    color: 'text-indigo-900 bg-indigo-100 border-indigo-200',
  },
  dc_discussion: {
    label: 'STEP 4 · ถกเถียง & อธิบาย',
    color: 'text-amber-950 bg-amber-200 border-amber-300',
  },
  dc_voting: {
    label: 'STEP 5 · โหวตชี้ตัว Conspirator',
    color: 'text-rose-900 bg-rose-100 border-rose-200',
  },
  dc_scoring: {
    label: 'STEP 6 · สรุปคะแนน Victory Points',
    color: 'text-purple-900 bg-purple-100 border-purple-200',
  },
  dc_match_over: {
    label: '🏆 จบแมตช์ · สรุปแชมป์ประจำโต๊ะ',
    color: 'text-amber-950 bg-amber-300 border-amber-400',
  },
};

const DETECTIVE_CLUB_HUB_CONFIG: TabletopHubConfig = {
  emoji: '🔍',
  tagText: 'In-Person Companion · 4–8 คน · สมาคมนักสืบ & ไพ่จริง',
  title: 'สมาคมนักสืบ (Detective Club)',
  description:
    'เล่นคู่กับไพ่จริงบนโต๊ะ! ผู้ตั้งโจทย์พิมพ์คำลับลงในสมุดลับดิจิทัล นักสืบทุกคนจะได้รับคำลับ ส่วน Conspirator ได้สมุดว่างเปล่า วางการ์ดจริง 2 ใบ ถกเถียงหาเหตุผล และชี้ตัวสายลับที่แอบเนียน',
  createButtonLabel: '+ สร้างห้องใหม่ (โฮสต์โต๊ะ 4–8 คน)',
  activeRoomsTitle: 'โต๊ะ Detective Club ที่เปิดรอผู้เล่น',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะ Detective Club ที่เปิดอยู่ขณะนี้',
  emptyRoomsSubtitle:
    'กดปุ่ม "+ สร้างห้องใหม่" ด้านบนเพื่อเปิดโต๊ะแรก แล้วชวนเพื่อนนำไพ่จริงมาล้อมวงเล่นด้วยกันได้เลย',
  guideButtonLabel: 'กติกา & การนับคะแนน Detective Club',
  phaseLabels: DETECTIVE_CLUB_PHASE_LABELS,
};

export const DetectiveClubScreen: React.FC<DetectiveClubScreenProps> = ({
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
  const [discussionDurationSeconds, setDiscussionDurationSeconds] =
    useState<number>(90);

  const { audio, discussionSecondsLeft, isDiscussionTimeUp } =
    useDetectiveClubGameMaster({
      activeRoom,
      players,
      currentUid: currentUser.uid,
    });

  useEffect(() => {
    if (activeRoom?.dcDiscussionDurationSeconds) {
      setDiscussionDurationSeconds(activeRoom.dcDiscussionDurationSeconds);
    }
  }, [activeRoom?.dcDiscussionDurationSeconds]);

  return (
    <TabletopGameShell
      themeVariant="detective-club"
      gameSlug="detective-club"
      gameDisplayTitle="สมาคมนักสืบ (Detective Club)"
      headerTitlePrefix="🔍 สมาคมนักสืบ"
      defaultShareRoomName="สมาคมนักสืบ (Detective Club)"
      audioUnlockBannerText="แตะแถบนี้เพื่อเปิดเสียงพากย์ GM ภาษาไทยของเกมสมาคมนักสืบ"
      roomClosedToastText="ห้องเกมสมาคมนักสืบถูกปิดลงแล้ว"
      roomCreatedToastPrefix="เปิดโต๊ะสมาคมนักสืบ"
      wrongGameErrorText={(code) =>
        `โต๊ะ #${code} ไม่ใช่ห้องเกมสมาคมนักสืบ (Detective Club)`
      }
      maxPlayersOnCreate={8}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={initialRoomCode}
      hubConfig={DETECTIVE_CLUB_HUB_CONFIG}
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
      renderGuideModal={({ isOpen, onClose }) => (
        <DetectiveClubGuideModal isOpen={isOpen} onClose={onClose} />
      )}
      renderIpadBoardView={() => null}
      renderActiveRoomContent={({
        room,
        players: seatedPlayers,
        myPlayer,
        isHost,
        isLoading,
        showToast,
        runAction,
        runStartGameWithTransition,
        openShareModal,
      }) => {
        const handleStartGame = async () => {
          if (!isHost || isLoading) return;
          await runStartGameWithTransition(async () => {
            if (!seatedPlayers.some((p) => p.id === currentUser.uid)) {
              await joinTableRoom(room.id, currentUser.accountName);
            }
            await startDetectiveClubGame(
              room.id,
              room.dcDiscussionDurationSeconds ?? discussionDurationSeconds
            );
          });
        };

        return (
          <div className="bg-gradient-to-b from-amber-50/80 via-white to-stone-50/50 border border-amber-300 rounded-3xl p-4 sm:p-6 shadow-sm">
            {room.status === 'lobby' ? (
              <DetectiveClubLobby
                currentRoom={room}
                players={seatedPlayers}
                currentUser={currentUser}
                friends={friends}
                isHost={isHost}
                discussionDurationSeconds={discussionDurationSeconds}
                isLoading={isLoading}
                onOpenShareModal={openShareModal}
                onOpenFriendModal={onOpenFriendModal}
                onInviteFriend={async (friend) => {
                  await runAction(async () => {
                    await addFriendToRoomSeat(room.id, friend);
                    await sendRoomInviteToFriend(room, currentUser, friend.uid);
                    showToast(
                      `ดึงเพื่อน "${friend.accountName}" เข้าห้อง #${room.roomCode} เรียบร้อยแล้ว!`
                    );
                  }, 'ไม่สามารถชวนเพื่อนเข้าห้องได้');
                }}
                onSelectDiscussionDuration={async (seconds) => {
                  setDiscussionDurationSeconds(seconds);
                  if (!isHost) return;
                  await runAction(
                    () => updateDetectiveClubLobbySettings(room.id, seconds),
                    'ไม่สามารถบันทึกเวลาถกเถียงของโต๊ะได้'
                  );
                }}
                onAddBot={() =>
                  void runAction(async () => {
                    await addPracticeTablemate(room.id);
                  }, 'ไม่สามารถเพิ่มผู้เล่นบอทได้')
                }
                onRemovePlayer={(playerId) =>
                  void runAction(
                    () => removePlayer(room.id, playerId),
                    'ไม่สามารถนำผู้เล่นออกจากโต๊ะได้'
                  )
                }
                onToggleReady={() =>
                  void runAction(
                    () => togglePlayerReady(room.id, !myPlayer?.isReady),
                    'ไม่สามารถอัปเดตสถานะพร้อมได้'
                  )
                }
                onStartGame={() => void handleStartGame()}
              />
            ) : (
              <DetectiveClubPhases
                currentRoom={room}
                players={seatedPlayers}
                currentUid={currentUser.uid}
                discussionSecondsLeft={discussionSecondsLeft}
                isDiscussionTimeUp={isDiscussionTimeUp}
                isLoading={isLoading}
                onSubmitSecretWord={(word) =>
                  runAction(async () => {
                    await submitDetectiveClubSecretWord(room.id, word);
                    showToast('แจกสมุดบันทึกดิจิทัลให้ทุกคนเรียบร้อยแล้ว!');
                  }, 'ไม่สามารถตั้งคำลับได้')
                }
                onReassignActivePlayer={() =>
                  runAction(async () => {
                    await reassignDetectiveClubActivePlayer(room.id);
                    showToast(
                      'สลับสิทธิ์ผู้ตั้งโจทย์ให้ผู้เล่นคนถัดไปเรียบร้อยแล้ว'
                    );
                  }, 'ไม่สามารถสลับผู้ตั้งโจทย์ได้')
                }
                onConfirmCardPlaced={(playerId) =>
                  runAction(
                    () => confirmDetectiveClubCardPlaced(room.id, playerId),
                    'ไม่สามารถยืนยันการวางไพ่ได้'
                  )
                }
                onAdvanceCardRound={(target) =>
                  runAction(
                    () => advanceDetectiveClubCardRound(room.id, target),
                    'ไม่สามารถเปลี่ยนรอบไพ่ได้'
                  )
                }
                onAdvanceSpeaker={(nextSpeakerIndex) =>
                  runAction(
                    () =>
                      advanceDetectiveClubSpeaker(room.id, nextSpeakerIndex),
                    'ไม่สามารถเลื่อนคิวผู้พูดได้'
                  )
                }
                onStartVoting={() =>
                  runAction(
                    () => startDetectiveClubVoting(room.id),
                    'ไม่สามารถเปิดโหวตได้'
                  )
                }
                onSubmitVote={(targetId) =>
                  runAction(
                    () =>
                      submitDetectiveClubVote(
                        room.id,
                        currentUser.uid,
                        targetId
                      ),
                    'ไม่สามารถส่งผลโหวตได้'
                  )
                }
                onRematch={() =>
                  runAction(async () => {
                    thaiGameMaster.unlockFromUserGesture();
                    await rematchDetectiveClubGame(room.id);
                  }, 'ไม่สามารถเริ่มรอบถัดไปได้')
                }
                onFinishMatch={() =>
                  runAction(async () => {
                    await finishDetectiveClubMatch(room.id);
                    showToast(
                      'จบแมตช์ & บันทึกคะแนนอันดับ ELO ประจำโต๊ะเรียบร้อยแล้ว!'
                    );
                  }, 'ไม่สามารถสรุปแชมป์แมตช์ได้')
                }
                onRestartMatch={() =>
                  runAction(async () => {
                    thaiGameMaster.unlockFromUserGesture();
                    await restartDetectiveClubNewMatch(
                      room.id,
                      room.dcDiscussionDurationSeconds ??
                        discussionDurationSeconds
                    );
                    showToast('เริ่มแมตช์ใหม่ (รีเซ็ต 0 VP) เรียบร้อยแล้ว!');
                  }, 'ไม่สามารถเริ่มแมตช์ใหม่ได้')
                }
              />
            )}
          </div>
        );
      }}
    />
  );
};
