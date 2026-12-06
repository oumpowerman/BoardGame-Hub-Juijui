import React, { useState, useMemo } from 'react';
import { ShareRoomModal } from '../common/ShareRoomModal';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import {
  FirestoreRoom,
  FirestorePlayer,
  GamePhase,
  joinTableRoom,
  addPracticeTablemate,
  removePlayer,
  addFriendToRoomSeat,
  leaveOrCloseTableRoom,
  registerDyingMessageIpadBoard,
  updateDyingMessageLobbySettings,
  startDyingMessageGame,
  acknowledgeDyingMessageRole,
  forceAcknowledgeAllDyingMessageRoles,
  selectDyingMessageVictim,
  submitVictimRealEvidenceCard,
  submitKillerFakeEvidenceCards,
  submitDetectiveInspection,
  useForensicDoctorSkill,
  startDyingMessageVoting,
  castDyingMessageVote,
  resolveDyingMessageVoteOnBoard,
  continueToNextDyingMessageNight,
  resetDyingMessageToLobby,
} from '../../firebase/tableService';
import {
  UserProfile,
  RoomInviteDoc,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';
import {
  clearActiveRoomSession,
  getActiveRoomSession,
} from '../../utils/activeRoomPersistence';
import { getDyingMessageCardById } from '../../data/dyingMessageCards';
import { DyingMessageLobby } from './DyingMessageLobby';
import { DyingMessageCentralBoard } from './DyingMessageCentralBoard';
import { DyingMessagePhases } from './DyingMessagePhases';
import { DyingMessageRoleGuideModal } from './DyingMessageRoleGuideModal';
import { DyingMessageGmVoiceBar } from './DyingMessageGmVoiceBar';
import { useDyingMessageGameMaster } from './useDyingMessageGameMaster';

export interface DyingMessageScreenProps {
  currentUser: UserProfile;
  friends: UserProfile[];
  pendingFriendRequestsCount: number;
  roomInvites: RoomInviteDoc[];
  rooms: FirestoreRoom[];
  initialRoomCode?: string;
  onBackToCatalog: () => void;
  onOpenFriendModal: () => void;
  onActiveRoomChange?: (room: FirestoreRoom | null) => void;
  onIpadBoardModeChange?: (isIpadBoard: boolean) => void;
}

const PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'STEP 1 · ตั้งโต๊ะ (4–12 คน)',
    color: 'text-sky-900 bg-sky-100 border-sky-200',
  },
  dm_role_deal: {
    label: 'STEP 2 · แจกบทบาทลับ',
    color: 'text-amber-900 bg-amber-100 border-amber-200',
  },
  dm_night_kill: {
    label: 'STEP 3 · คืนเกิดเหตุ',
    color: 'text-indigo-900 bg-indigo-100 border-indigo-200',
  },
  dm_victim_clue: {
    label: 'STEP 4 · ทิ้งเบาะแสมรณะ',
    color: 'text-purple-900 bg-purple-100 border-purple-200',
  },
  dm_special_roles: {
    label: 'STEP 4 · สกิลสายสืบ',
    color: 'text-sky-900 bg-sky-100 border-sky-200',
  },
  dm_day_discussion: {
    label: 'STEP 5 · สืบสวนหลักฐาน',
    color: 'text-emerald-900 bg-emerald-100 border-emerald-200',
  },
  dm_voting: {
    label: 'STEP 6 · โหวตชี้ตัวคนร้าย',
    color: 'text-rose-900 bg-rose-100 border-rose-200',
  },
  dm_round_verdict: {
    label: 'STEP 6 · ผลโหวตประจำวัน',
    color: 'text-orange-900 bg-orange-100 border-orange-200',
  },
  dm_game_over: {
    label: 'STEP 7 · ปิดคดี & เฉลย',
    color: 'text-amber-950 bg-amber-200 border-amber-300',
  },
};

const DYING_MESSAGE_HUB_CONFIG: TabletopHubConfig = {
  emoji: '🔎',
  tagText: 'DYING MESSAGE · เบาะแสมรณะ (HEADS-UP TABLETOP)',
  title: 'เบาะแสมรณะ (Dying Message)',
  description:
    'บอร์ดเกมปาร์ตี้สืบสวนและละลายพฤติกรรม! ผู้ตายทิ้งการ์ดเบาะแสจริง 1 ใบที่สื่อถึงตัวจริงหรืออวตารของฆาตกร ส่วนฆาตกรแอบใส่การ์ดปลอม 2 ใบ รองรับการวาง iPad เป็นกระดานกลางเพื่อลดการก้มมองจอมือถือและพูดคุยจับพิรุธกันสดๆ ในวง!',
  createButtonLabel: 'เปิดโต๊ะเบาะแสมรณะใหม่',
  activeRoomsTitle: 'โต๊ะสืบคดีที่เปิดอยู่ในขณะนี้',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะเบาะแสมรณะที่เปิดอยู่',
  emptyRoomsSubtitle:
    'กดปุ่มเปิดโต๊ะใหม่ด้านบน แล้วสแกนเชื่อม iPad กระดานกลางหรือชวนเพื่อนเข้าวงได้เลย!',
  guideButtonLabel: 'คู่มือกติกา & บทบาท',
  phaseLabels: PHASE_LABELS,
};

export const DyingMessageScreen: React.FC<DyingMessageScreenProps> = ({
  currentUser,
  friends,
  rooms,
  initialRoomCode = '',
  onBackToCatalog,
  onOpenFriendModal,
  onActiveRoomChange,
  onIpadBoardModeChange,
}) => {
  const [activeRoom, setActiveRoom] = useState<FirestoreRoom | null>(null);
  const [players, setPlayers] = useState<FirestorePlayer[]>([]);
  const [isIpadBoardView, setIsIpadBoardView] = useState<boolean>(false);
  const [isBoardShareModalOpen, setIsBoardShareModalOpen] =
    useState<boolean>(false);

  const savedSession = useMemo(() => {
    const s = getActiveRoomSession();
    return s && s.gameId === 'dying-message' ? s : null;
  }, []);

  const effectiveInitialCode =
    initialRoomCode || savedSession?.roomCode || '';
  const effectiveInitialBoardMode = Boolean(savedSession?.isIpadBoard);

  const {
    audio,
    isVoiceEnabled,
    setIsVoiceEnabled,
    isSfxEnabled,
    setIsSfxEnabled,
    debateSecondsLeft,
    ttsSnapshot,
    activeSpeakerMode,
    isDesignatedSpeaker,
    currentPhaseTitle,
    currentGmScript,
    unlockAndReplay,
    replayCurrentScript,
    testGmVoice,
    toggleSpeakerMode,
  } = useDyingMessageGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  const handleSwitchToPhoneView = async () => {
    setIsIpadBoardView(false);
    if (
      activeRoom &&
      activeRoom.status === 'lobby' &&
      !players.some((p) => p.id === currentUser.uid)
    ) {
      await joinTableRoom(
        activeRoom.id,
        currentUser.accountName,
        currentUser.avatarUrl
      );
    }
  };

  const renderCentralBoard = (
    room: FirestoreRoom,
    isHost: boolean,
    isLoading: boolean,
    runAction: (fn: () => Promise<void>, fallbackError: string) => Promise<void>,
    onOpenShare: () => void
  ) => (
    <DyingMessageCentralBoard
      room={room}
      players={players}
      isHost={isHost}
      isVoiceEnabled={isVoiceEnabled}
      isSfxEnabled={isSfxEnabled}
      ttsSnapshot={ttsSnapshot}
      activeSpeakerMode={activeSpeakerMode}
      isDesignatedSpeaker={isDesignatedSpeaker}
      currentPhaseTitle={currentPhaseTitle}
      currentGmScript={currentGmScript}
      debateSecondsLeft={debateSecondsLeft}
      isLoading={isLoading}
      onToggleVoice={() => {
        const next = !isVoiceEnabled;
        if (next) {
          thaiGameMaster.unlockFromUserGesture();
        }
        setIsVoiceEnabled(next);
      }}
      onToggleSfx={() => setIsSfxEnabled(!isSfxEnabled)}
      onTestVoice={testGmVoice}
      onUnlockAndReplay={unlockAndReplay}
      onReplayScript={replayCurrentScript}
      onToggleSpeakerMode={toggleSpeakerMode}
      onSwitchToPhoneView={() => void handleSwitchToPhoneView()}
      onOpenShareModal={onOpenShare}
      onStartGameFromBoard={() => {
        thaiGameMaster.unlockFromUserGesture();
        void runAction(
          () => startDyingMessageGame(room.id),
          'ไม่สามารถเริ่มเกมได้ในขณะนี้ กรุณาลองใหม่'
        );
      }}
      onForceAcknowledgeRoles={() =>
        void runAction(
          () => forceAcknowledgeAllDyingMessageRoles(room.id),
          'ไม่สามารถข้ามขั้นตอนรับทราบบทบาทได้ กรุณาลองใหม่'
        )
      }
      onStartVoting={() =>
        void runAction(
          () => startDyingMessageVoting(room.id),
          'ไม่สามารถเริ่มช่วงโหวตได้ กรุณาลองใหม่'
        )
      }
      onResolveAccusationOnBoard={(suspectId) =>
        void runAction(
          () => resolveDyingMessageVoteOnBoard(room.id, suspectId),
          'ไม่สามารถบันทึกผลโหวตได้ กรุณาลองใหม่'
        )
      }
      onContinueNextNight={() =>
        void runAction(
          () => continueToNextDyingMessageNight(room.id),
          'ไม่สามารถเข้าสู่คืนถัดไปได้ กรุณาลองใหม่'
        )
      }
      onPlayAgain={() =>
        void runAction(
          () => resetDyingMessageToLobby(room.id),
          'ไม่สามารถรีเซ็ตโต๊ะได้ กรุณาลองใหม่'
        )
      }
    />
  );

  return (
    <>
      <TabletopGameShell
        themeVariant="dying-message"
        gameSlug="dying-message"
        gameDisplayTitle="เบาะแสมรณะ (Dying Message)"
        headerTitlePrefix="🔎 เบาะแสมรณะ"
        defaultShareRoomName={`โต๊ะเบาะแสมรณะของ ${currentUser.accountName}`}
        audioUnlockBannerText="แตะเพื่อเปิดเสียงพากย์ Game Master ประจำโต๊ะเบาะแสมรณะ"
        roomClosedToastText="โฮสต์ได้ปิดโต๊ะเบาะแสมรณะแล้ว"
        roomCreatedToastPrefix="เปิดโต๊ะเบาะแสมรณะ"
        wrongGameErrorText={(code) =>
          `รหัส #${code} ไม่ใช่โต๊ะเกมเบาะแสมรณะ (Dying Message)`
        }
        maxPlayersOnCreate={10}
        currentUser={currentUser}
        friends={friends}
        rooms={rooms}
        initialRoomCode={effectiveInitialCode}
        initialBoardMode={effectiveInitialBoardMode}
        hubConfig={DYING_MESSAGE_HUB_CONFIG}
        activeRoom={activeRoom}
        setActiveRoom={setActiveRoom}
        players={players}
        setPlayers={setPlayers}
        isIpadBoardView={isIpadBoardView}
        setIsIpadBoardView={setIsIpadBoardView}
        audio={audio}
        onRegisterIpadBoard={(roomId) =>
          registerDyingMessageIpadBoard(roomId, true)
        }
        onBackToCatalog={onBackToCatalog}
        onOpenFriendModal={onOpenFriendModal}
        onActiveRoomChange={onActiveRoomChange}
        onIpadBoardModeChange={onIpadBoardModeChange}
        renderIpadBoardView={({ room, isHost, isLoading, runAction }) => (
          <div className="min-h-dvh bg-[#FFFDF9] text-slate-800 px-3 sm:px-6 py-6">
            <div className="max-w-[1200px] mx-auto w-full">
              {renderCentralBoard(
                room,
                isHost,
                isLoading,
                runAction,
                () => setIsBoardShareModalOpen(true)
              )}
            </div>
          </div>
        )}
        renderActiveRoomContent={({
          room,
          isHost,
          isLoading,
          showToast,
          runAction,
          runStartGameWithTransition,
          openShareModal,
          openIpadModeHere,
        }) => {
          if (isIpadBoardView) {
            return renderCentralBoard(
              room,
              isHost,
              isLoading,
              runAction,
              openShareModal
            );
          }

          return (
            <div className="space-y-4">
              <DyingMessageGmVoiceBar
                room={room}
                isHost={isHost}
                isIpadBoardView={false}
                isVoiceEnabled={isVoiceEnabled}
                ttsSnapshot={ttsSnapshot}
                activeSpeakerMode={activeSpeakerMode}
                isDesignatedSpeaker={isDesignatedSpeaker}
                currentPhaseTitle={currentPhaseTitle}
                currentGmScript={currentGmScript}
                onUnlockAndReplay={unlockAndReplay}
                onReplayScript={replayCurrentScript}
                onTestVoice={testGmVoice}
                onToggleSpeakerMode={toggleSpeakerMode}
              />

              {room.status === 'lobby' ? (
                <DyingMessageLobby
                  room={room}
                  players={players}
                  currentUser={currentUser}
                  friends={friends}
                  isLoading={isLoading}
                  onUpdateSettings={(settings) =>
                    void runAction(
                      () => updateDyingMessageLobbySettings(room.id, settings),
                      'ไม่สามารถบันทึกการตั้งค่าได้'
                    )
                  }
                  onAddBot={() =>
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
                  onPullFriendToSeat={(friend) =>
                    void runAction(async () => {
                      await addFriendToRoomSeat(room.id, friend);
                      await sendRoomInviteToFriend(
                        room,
                        currentUser,
                        friend.uid
                      );
                      showToast(
                        `ดึง "${friend.accountName}" เข้ามานั่งในโต๊ะแล้ว!`
                      );
                    }, 'ไม่สามารถดึงเพื่อนเข้าโต๊ะได้')
                  }
                  onToggleIpadConnected={(connected) =>
                    void runAction(async () => {
                      await registerDyingMessageIpadBoard(room.id, connected);
                      showToast(
                        connected
                          ? 'เปิดโหมดเชื่อมจอ iPad แล้ว — ข้อมูลกองกลางจะซ่อนจากมือถืออัตโนมัติ'
                          : 'ปิดโหมดเชื่อมจอ iPad — แสดงการ์ดหลักฐานบนมือถือตามปกติ'
                      );
                    }, 'ไม่สามารถสลับโหมดเชื่อมจอ iPad ได้')
                  }
                  onSwitchToIpadView={() => void openIpadModeHere()}
                  onOpenShareModal={openShareModal}
                  onOpenFriendModal={onOpenFriendModal}
                  onLeaveOrCloseRoom={() =>
                    void runAction(async () => {
                      const targetId = room.id;
                      const hostId = room.hostId;
                      clearActiveRoomSession(targetId);
                      await leaveOrCloseTableRoom(targetId, hostId);
                      setActiveRoom(null);
                      setIsIpadBoardView(false);
                    }, 'ไม่สามารถออกจากโต๊ะได้')
                  }
                  onStartGame={() =>
                    void runStartGameWithTransition(() =>
                      startDyingMessageGame(room.id)
                    )
                  }
                />
              ) : (
                <DyingMessagePhases
                  room={room}
                  players={players}
                  currentUid={currentUser.uid}
                  debateSecondsLeft={debateSecondsLeft}
                  isLoading={isLoading}
                  onAcknowledgeRole={() =>
                    void runAction(
                      () => acknowledgeDyingMessageRole(room.id),
                      'ไม่สามารถยืนยันบทบาทได้ กรุณาลองใหม่'
                    )
                  }
                  onForceAcknowledgeRoles={() =>
                    void runAction(
                      () => forceAcknowledgeAllDyingMessageRoles(room.id),
                      'ไม่สามารถข้ามขั้นตอนรับทราบบทบาทได้ กรุณาลองใหม่'
                    )
                  }
                  onReDealRoles={() =>
                    void runAction(
                      () => startDyingMessageGame(room.id),
                      'ไม่สามารถสุ่มบทบาทใหม่ได้ กรุณาลองใหม่'
                    )
                  }
                  onSelectVictim={(victimId) =>
                    void runAction(
                      () => selectDyingMessageVictim(room.id, victimId),
                      'ไม่สามารถเลือกเหยื่อได้ กรุณาลองใหม่'
                    )
                  }
                  onSubmitVictimRealClue={(cardId) =>
                    void runAction(
                      () =>
                        submitVictimRealEvidenceCard(
                          room.id,
                          currentUser.uid,
                          cardId
                        ),
                      'ไม่สามารถส่งการ์ดเบาะแสจริงได้ กรุณาลองใหม่'
                    )
                  }
                  onSubmitKillerFakeClues={(cardIds) =>
                    void runAction(
                      () =>
                        submitKillerFakeEvidenceCards(
                          room.id,
                          currentUser.uid,
                          cardIds
                        ),
                      'ไม่สามารถส่งการ์ดเบาะแสปลอมได้ กรุณาลองใหม่'
                    )
                  }
                  onSubmitDetectiveInspect={(targetId) =>
                    void runAction(
                      () =>
                        submitDetectiveInspection(
                          room.id,
                          currentUser.uid,
                          targetId
                        ),
                      'ไม่สามารถส่องประวัติผู้ต้องสงสัยได้ กรุณาลองใหม่'
                    )
                  }
                  onUseDoctorSkill={() =>
                    void runAction(async () => {
                      const eliminatedCardId = await useForensicDoctorSkill(
                        room.id
                      );
                      if (eliminatedCardId) {
                        const card = getDyingMessageCardById(eliminatedCardId);
                        showToast(
                          card
                            ? `🧪 ใช้สกิลหมอชันสูตรสำเร็จ! ตัดหลักฐานปลอม "${card.titleTh}" บนจอ iPad แล้ว`
                            : '🧪 ใช้สกิลหมอชันสูตรสำเร็จ! ตัดหลักฐานปลอมบนจอ iPad ออก 1 ใบแล้ว'
                        );
                      }
                    }, 'ไม่สามารถใช้สกิลหมอชันสูตรได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง')
                  }
                  onStartVoting={() =>
                    void runAction(
                      () => startDyingMessageVoting(room.id),
                      'ไม่สามารถเริ่มช่วงโหวตได้ กรุณาลองใหม่'
                    )
                  }
                  onCastVote={(targetId) =>
                    void runAction(
                      () => castDyingMessageVote(room.id, targetId),
                      'ไม่สามารถส่งผลโหวตได้ กรุณาลองใหม่'
                    )
                  }
                  onContinueNextNight={() =>
                    void runAction(
                      () => continueToNextDyingMessageNight(room.id),
                      'ไม่สามารถเข้าสู่คืนถัดไปได้ กรุณาลองใหม่'
                    )
                  }
                  onPlayAgain={() =>
                    void runAction(
                      () => resetDyingMessageToLobby(room.id),
                      'ไม่สามารถรีเซ็ตโต๊ะได้ กรุณาลองใหม่'
                    )
                  }
                />
              )}
            </div>
          );
        }}
        renderGuideModal={({ isOpen, onClose }) => (
          <DyingMessageRoleGuideModal isOpen={isOpen} onClose={onClose} />
        )}
      />

      {activeRoom && (
        <ShareRoomModal
          isOpen={isBoardShareModalOpen}
          onClose={() => setIsBoardShareModalOpen(false)}
          roomId={activeRoom.id}
          roomCode={activeRoom.roomCode}
          roomName={
            activeRoom.roomName ||
            `โต๊ะเบาะแสมรณะของ ${currentUser.accountName}`
          }
        />
      )}
    </>
  );
};
