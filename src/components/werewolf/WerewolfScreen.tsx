import React, { useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  addFriendToRoomSeat,
  addPracticeTablemate,
  autoFillWerewolfBots,
  confirmWerewolfRolePeek,
  extendWerewolfDiscussion,
  forceResolveWerewolfVotes,
  forceSkipCurrentNightStep,
  forceStartWerewolfNight,
  getWerewolfStateFromRoom,
  registerWerewolfIpadBoard,
  removePlayer,
  resetWerewolfToLobby,
  startWerewolfMatch,
  startWerewolfVoting,
  submitWerewolfNightAction,
  submitWerewolfVote,
  updateWerewolfLobbySettings,
} from '../../firebase/tableService';
import {
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import { getRecommendedDeckForPlayerCount } from '../../data/werewolfData';
import { validateWerewolfDeck } from '../../utils/werewolfEngine';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import { useWerewolfGameMaster } from './useWerewolfGameMaster';
import { WerewolfLobby } from './WerewolfLobby';
import { WerewolfDealRolesView } from './WerewolfDealRolesView';
import { WerewolfNightActionView } from './WerewolfNightActionView';
import { WerewolfDayVoteView } from './WerewolfDayVoteView';
import { WerewolfIpadBoardView } from './WerewolfIpadBoardView';
import { WerewolfRuleGuideModal } from './WerewolfRuleGuideModal';

export interface WerewolfScreenProps {
  currentUser: UserProfile;
  friends: UserProfile[];
  pendingFriendRequestsCount: number;
  roomInvites: RoomInviteDoc[];
  rooms: FirestoreRoom[];
  initialRoomCode?: string;
  initialBoardMode?: boolean;
  onBackToCatalog: () => void;
  onOpenFriendModal: () => void;
  onActiveRoomChange?: (room: FirestoreRoom | null) => void;
  onIpadBoardModeChange?: (isIpadBoard: boolean) => void;
}

const WW_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'ตั้งหมู่บ้าน (3–10 คน)',
    color: 'text-indigo-950 bg-indigo-100 border-indigo-300',
  },
  ww_deal_roles: {
    label: 'แอบดูบทบาทลับ',
    color: 'text-indigo-950 bg-indigo-200 border-indigo-400',
  },
  ww_night: {
    label: 'ค่ำคืนหมาป่า',
    color: 'text-violet-950 bg-violet-200 border-violet-400',
  },
  ww_discussion: {
    label: 'ถกเถียงยามเช้า',
    color: 'text-amber-950 bg-amber-100 border-amber-300',
  },
  ww_voting: {
    label: 'โหวตชี้ตัวพร้อมกัน',
    color: 'text-rose-950 bg-rose-200 border-rose-400',
  },
  ww_finished: {
    label: 'เฉลยผลคืนหมาป่า',
    color: 'text-emerald-950 bg-emerald-100 border-emerald-300',
  },
};

const WEREWOLF_HUB_CONFIG: TabletopHubConfig = {
  emoji: '🐺',
  tagText: 'ONE NIGHT WEREWOLF · MIDNIGHT SOCIAL DEDUCTION',
  title: 'คืนหมาป่า (One Night Werewolf)',
  description:
    'เกมจับผิดบลัฟจิตวิทยาที่จบในคืนเดียว! 10 บทบาทมาตรฐานพร้อมการ์ดกองกลาง 3 ใบ สลับการ์ดดิจิทัลบนมือถือ เสียงพากย์ GM ภาษาไทย จอกลาง iPad และบอทซ้อมมือ (3–10 คน)',
  createButtonLabel: 'เปิดหมู่บ้านคืนหมาป่าใหม่',
  activeRoomsTitle: 'หมู่บ้านคืนหมาป่าที่เปิดอยู่ขณะนี้',
  emptyRoomsTitle: 'ยังไม่มีหมู่บ้านคืนหมาป่าที่เปิดอยู่',
  emptyRoomsSubtitle:
    'กดปุ่มเปิดหมู่บ้านด้านบน จัดสำรับบทบาท หรือเติมบอทเพื่อเริ่มเล่นทันที!',
  guideButtonLabel: 'กติกาคืนหมาป่า',
  phaseLabels: WW_PHASE_LABELS,
};

export const WerewolfScreen: React.FC<WerewolfScreenProps> = ({
  currentUser,
  friends,
  rooms,
  initialRoomCode = '',
  initialBoardMode = false,
  onBackToCatalog,
  onOpenFriendModal,
  onActiveRoomChange,
  onIpadBoardModeChange,
}) => {
  const [activeRoom, setActiveRoom] = useState<FirestoreRoom | null>(null);
  const [players, setPlayers] = useState<FirestorePlayer[]>([]);
  const [isIpadBoardView, setIsIpadBoardView] = useState<boolean>(initialBoardMode);

  const audio = useWerewolfGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  return (
    <TabletopGameShell
      themeVariant="werewolf-night"
      gameSlug="werewolf-night"
      gameDisplayTitle="คืนหมาป่า (One Night Werewolf)"
      headerTitlePrefix="🐺 คืนหมาป่า"
      defaultShareRoomName="หมู่บ้านคืนหมาป่า"
      audioUnlockBannerText="แตะแถบนี้เพื่อเปิดเสียงพากย์ GM คืนหมาป่าภาษาไทย"
      roomClosedToastText="หมู่บ้านคืนหมาป่าถูกปิดลงแล้ว"
      roomCreatedToastPrefix="เปิดหมู่บ้านคืนหมาป่า"
      wrongGameErrorText={(code) => `โต๊ะ #${code} ไม่ใช่ห้องเกมคืนหมาป่า`}
      maxPlayersOnCreate={10}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={initialRoomCode}
      initialBoardMode={initialBoardMode}
      hubConfig={WEREWOLF_HUB_CONFIG}
      activeRoom={activeRoom}
      setActiveRoom={setActiveRoom}
      players={players}
      setPlayers={setPlayers}
      isIpadBoardView={isIpadBoardView}
      setIsIpadBoardView={setIsIpadBoardView}
      audio={audio}
      onRegisterIpadBoard={registerWerewolfIpadBoard}
      onBackToCatalog={onBackToCatalog}
      onOpenFriendModal={onOpenFriendModal}
      onActiveRoomChange={onActiveRoomChange}
      onIpadBoardModeChange={onIpadBoardModeChange}
      renderGuideModal={({ isOpen, onClose }) => (
        <WerewolfRuleGuideModal isOpen={isOpen} onClose={onClose} />
      )}
      renderIpadBoardView={({
        room,
        players: seatedPlayers,
        isHost,
        isLoading,
        runAction,
        exitIpadMode,
        openGuideModal,
      }) => (
        <WerewolfIpadBoardView
          room={room}
          players={seatedPlayers}
          remainingSeconds={audio.remainingSeconds}
          isBusy={isLoading}
          isVoiceEnabled={audio.isVoiceEnabled}
          setIsVoiceEnabled={audio.setIsVoiceEnabled}
          isSfxEnabled={audio.isSfxEnabled}
          setIsSfxEnabled={audio.setIsSfxEnabled}
          ttsSnapshot={audio.ttsSnapshot}
          activeSpeakerMode={audio.activeSpeakerMode}
          isDesignatedSpeaker={audio.isDesignatedSpeaker}
          onReplayGm={audio.replayCurrentAnnouncement}
          onToggleSpeakerMode={() => void audio.toggleSpeakerMode()}
          onOpenRuleGuide={openGuideModal}
          onExitIpadMode={exitIpadMode}
          onForceStartNight={
            isHost || isIpadBoardView
              ? () =>
                  void runAction(
                    () => forceStartWerewolfNight(room.id),
                    'ไม่สามารถเริ่มช่วงกลางคืนได้'
                  )
              : undefined
          }
          onForceSkipNightStep={
            isHost || isIpadBoardView
              ? () =>
                  void runAction(
                    () => forceSkipCurrentNightStep(room.id),
                    'ไม่สามารถข้ามคิวกลางคืนได้'
                  )
              : undefined
          }
          onExtendDiscussion={
            isHost || isIpadBoardView
              ? () =>
                  void runAction(
                    () => extendWerewolfDiscussion(room.id, 60),
                    'ไม่สามารถเพิ่มเวลาได้'
                  )
              : undefined
          }
          onStartVoting={
            isHost || isIpadBoardView
              ? () =>
                  void runAction(
                    () => startWerewolfVoting(room.id),
                    'ไม่สามารถเปิดโหวตได้'
                  )
              : undefined
          }
          onForceResolveVotes={
            isHost || isIpadBoardView
              ? () =>
                  void runAction(
                    () => forceResolveWerewolfVotes(room.id, seatedPlayers),
                    'ไม่สามารถสรุปผลโหวตได้'
                  )
              : undefined
          }
          onResetToLobby={
            isHost
              ? () =>
                  void runAction(
                    () => resetWerewolfToLobby(room.id, seatedPlayers),
                    'ไม่สามารถกลับล็อบบี้ได้'
                  )
              : undefined
          }
        />
      )}
      renderActiveRoomContent={({
        room,
        players: seatedPlayers,
        isHost,
        isLoading,
        showToast,
        runAction,
        runStartGameWithTransition,
        openShareModal,
        openGuideModal,
        openIpadModeHere,
        exitIpadModeHere,
        isIpadBoardView: activeIpadMode,
      }) => {
        const wwState = getWerewolfStateFromRoom(room, seatedPlayers.length);

        const handleStartGame = async () => {
          const check = validateWerewolfDeck(
            wwState.selectedDeck,
            seatedPlayers.length
          );
          const finalDeck = check.valid
            ? wwState.selectedDeck
            : getRecommendedDeckForPlayerCount(seatedPlayers.length);
          await runStartGameWithTransition(async () => {
            await startWerewolfMatch(
              room.id,
              seatedPlayers,
              finalDeck,
              wwState.discussionMinutes
            );
          });
        };

        return (
          <>
            {room.status === 'lobby' && (
              <WerewolfLobby
                room={room}
                players={seatedPlayers}
                currentUser={currentUser}
                friends={friends}
                isLoading={isLoading}
                isIpadBoardView={activeIpadMode}
                activeSpeakerMode={audio.activeSpeakerMode}
                isVoiceEnabled={audio.isVoiceEnabled}
                isSfxEnabled={audio.isSfxEnabled}
                onToggleVoiceEnabled={() =>
                  audio.setIsVoiceEnabled(!audio.isVoiceEnabled)
                }
                onToggleSfxEnabled={() =>
                  audio.setIsSfxEnabled(!audio.isSfxEnabled)
                }
                onUpdateDeck={(nextDeck) =>
                  void updateWerewolfLobbySettings(room.id, {
                    selectedDeck: nextDeck,
                  })
                }
                onUpdateDiscussionMinutes={(minutes) =>
                  void updateWerewolfLobbySettings(room.id, {
                    discussionMinutes: minutes,
                  })
                }
                onAddBot={() =>
                  void runAction(
                    () => addPracticeTablemate(room.id).then(() => undefined),
                    'ไม่สามารถเพิ่มบอทได้'
                  )
                }
                onAutoFillBots={() =>
                  void runAction(
                    () =>
                      autoFillWerewolfBots(
                        room.id,
                        Math.min(5, Math.max(3, Number(room.maxPlayers) || 5))
                      ),
                    'ไม่สามารถเติมบอทได้'
                  )
                }
                onRemovePlayer={(pid) => void removePlayer(room.id, pid)}
                onStartGame={() => void handleStartGame()}
                onOpenShareModal={openShareModal}
                onOpenRuleGuide={openGuideModal}
                onOpenIpadModeHere={() => void openIpadModeHere()}
                onExitIpadModeHere={() => void exitIpadModeHere()}
                onTestGmVoice={audio.testGmVoice}
                onToggleSpeakerMode={() => void audio.toggleSpeakerMode()}
                onInviteFriend={(fUid) => {
                  const target = friends.find((f) => f.uid === fUid);
                  if (target) {
                    void sendRoomInviteToFriend(room, currentUser, target.uid);
                    showToast(`ส่งคำเชิญถึง ${target.accountName} แล้ว`);
                  }
                }}
                onAddFriendSeat={(friend) => {
                  void addFriendToRoomSeat(room.id, friend);
                  showToast(`ดึง "${friend.accountName}" เข้าหมู่บ้านแล้ว!`);
                }}
              />
            )}

            {room.status === 'ww_deal_roles' && (
              <WerewolfDealRolesView
                room={room}
                players={seatedPlayers}
                currentUid={currentUser.uid}
                isHost={isHost}
                isBusy={isLoading}
                onConfirmPeek={() =>
                  void runAction(
                    () => confirmWerewolfRolePeek(room.id, currentUser.uid),
                    'ไม่สามารถยืนยันได้'
                  )
                }
                onForceStartNight={() =>
                  void runAction(
                    () => forceStartWerewolfNight(room.id),
                    'ไม่สามารถเริ่มช่วงกลางคืนได้'
                  )
                }
              />
            )}

            {room.status === 'ww_night' && (
              <WerewolfNightActionView
                room={room}
                players={seatedPlayers}
                currentUid={currentUser.uid}
                isHost={isHost}
                isBusy={isLoading}
                onSubmitNightAction={(action) =>
                  void runAction(
                    () =>
                      submitWerewolfNightAction(room.id, currentUser.uid, action),
                    'ไม่สามารถบันทึกภารกิจกลางคืนได้'
                  )
                }
                onForceSkipNightStep={() =>
                  void runAction(
                    () => forceSkipCurrentNightStep(room.id),
                    'ไม่สามารถข้ามคิวได้'
                  )
                }
              />
            )}

            {(room.status === 'ww_discussion' ||
              room.status === 'ww_voting' ||
              room.status === 'ww_finished') && (
              <WerewolfDayVoteView
                room={room}
                players={seatedPlayers}
                currentUid={currentUser.uid}
                isHost={isHost}
                isBusy={isLoading}
                remainingSeconds={audio.remainingSeconds}
                onExtendDiscussion={() =>
                  void runAction(
                    () => extendWerewolfDiscussion(room.id, 60),
                    'ไม่สามารถเพิ่มเวลาได้'
                  )
                }
                onStartVoting={() =>
                  void runAction(
                    () => startWerewolfVoting(room.id),
                    'ไม่สามารถเปิดโหวตได้'
                  )
                }
                onSubmitVote={(targetUid) =>
                  void runAction(
                    () =>
                      submitWerewolfVote(
                        room.id,
                        currentUser.uid,
                        targetUid,
                        seatedPlayers
                      ),
                    'ไม่สามารถส่งโหวตได้'
                  )
                }
                onForceResolveVotes={() =>
                  void runAction(
                    () => forceResolveWerewolfVotes(room.id, seatedPlayers),
                    'ไม่สามารถสรุปผลโหวตได้'
                  )
                }
                onPlayAgain={() =>
                  void runAction(
                    () => resetWerewolfToLobby(room.id, seatedPlayers),
                    'ไม่สามารถเริ่มรอบใหม่ได้'
                  )
                }
              />
            )}
          </>
        );
      }}
    />
  );
};
