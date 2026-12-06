import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  addFriendToRoomSeat,
  addPracticeTablemate,
  advanceToHuesCuesClue2,
  calculateHuesCuesScores,
  detachPlayerSeatForIpadMode,
  joinTableRoom,
  placeHuesCuesGuess,
  registerHuesCuesIpadBoard,
  removePlayer,
  selectHuesCuesTargetColor,
  startHuesCuesRound,
  submitHuesCuesClue1,
  submitHuesCuesClue2,
} from '../../firebase/tableService';
import {
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import { useHuesCuesGameMaster } from '../../hooks/useHuesCuesGameMaster';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import { HuesCuesLobby } from './HuesCuesLobby';
import {
  HuesCuesIpadBoardView,
  HuesCuesMobileControllerView,
} from './HuesCuesPlayViews';
import { HuesCuesRuleGuideModal } from './HuesCuesRuleGuideModal';

export interface HuesCuesScreenProps {
  currentUser: UserProfile;
  onBackToCatalog: () => void;
  initialRoomId?: string;
  initialRoomCode?: string;
  initialBoardMode?: boolean;
  rooms?: FirestoreRoom[];
  friends?: UserProfile[];
  roomInvites?: RoomInviteDoc[];
  onOpenFriendModal?: () => void;
  onInviteFriendToRoom?: (room: FirestoreRoom, friend: UserProfile) => void;
  onActiveRoomChange?: (room: FirestoreRoom | null) => void;
  onIpadBoardModeChange?: (isIpadBoard: boolean) => void;
}

const HC_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'ตั้งโต๊ะ (3–10 คน)',
    color: 'text-pink-950 bg-pink-100 border-pink-300',
  },
  hc_clue_1: {
    label: 'คิดคำใบ้ที่ 1',
    color: 'text-amber-950 bg-amber-100 border-amber-300',
  },
  hc_guess_1: {
    label: 'ทายสีรอบแรก',
    color: 'text-pink-950 bg-pink-200 border-pink-400',
  },
  hc_clue_2: {
    label: 'คิดคำใบ้ที่ 2',
    color: 'text-amber-950 bg-amber-100 border-amber-300',
  },
  hc_guess_2: {
    label: 'ขยับหมากรอบสอง',
    color: 'text-rose-950 bg-rose-100 border-rose-300',
  },
  hc_scoring: {
    label: 'เปิดกรอบ & สรุปคะแนน',
    color: 'text-emerald-950 bg-emerald-100 border-emerald-300',
  },
};

const HUES_CUES_HUB_CONFIG: TabletopHubConfig = {
  emoji: '🎨',
  tagText: 'HUES AND CUES · PARTY COLOR DEDUCTION (3–10 PLAYERS)',
  title: 'ทายสีจากคำใบ้ (Hues and Cues)',
  description:
    'เกมปาร์ตี้สื่อใจด้วยเฉดสี 480 ช่อง! โฮสต์สร้างห้องบนมือถือ เพื่อนเข้าร่วมด้วยรหัส 4 หลัก และใช้ iPad สแกน QR Code เพื่อวางเป็นกระดานสีกลางโต๊ะ ซิงค์หมากทายสีกับมือถือทุกคนแบบเรียลไทม์!',
  createButtonLabel: 'เปิดโต๊ะ Hues & Cues ใหม่',
  activeRoomsTitle: 'โต๊ะทายสีที่เปิดอยู่ในขณะนี้',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะ Hues & Cues ที่เปิดอยู่',
  emptyRoomsSubtitle:
    'กดปุ่มเปิดโต๊ะใหม่ด้านบน ชวนเพื่อนเข้าด้วยรหัส 4 หลัก แล้วสแกน QR เชื่อมกระดาน iPad ได้เลย!',
  guideButtonLabel: 'กติกา Hues & Cues',
  phaseLabels: HC_PHASE_LABELS,
};

export const HuesCuesScreen: React.FC<HuesCuesScreenProps> = ({
  currentUser,
  onBackToCatalog,
  initialRoomId = '',
  initialRoomCode = '',
  initialBoardMode = false,
  rooms = [],
  friends = [],
  onOpenFriendModal,
  onInviteFriendToRoom,
  onActiveRoomChange,
  onIpadBoardModeChange,
}) => {
  const [activeRoom, setActiveRoom] = useState<FirestoreRoom | null>(null);
  const [players, setPlayers] = useState<FirestorePlayer[]>([]);
  const [isIpadBoardView, setIsIpadBoardView] =
    useState<boolean>(initialBoardMode);

  const audio = useHuesCuesGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  return (
    <TabletopGameShell
      themeVariant="hues-cues"
      gameSlug="hues-cues"
      gameDisplayTitle="Hues & Cues (ทายสีจากคำใบ้)"
      headerTitlePrefix="🎨 Hues & Cues"
      defaultShareRoomName="โต๊ะทายสี Hues & Cues"
      audioUnlockBannerText="แตะแถบนี้เพื่อเปิดเสียงพากย์ GM ภาษาไทยและเอฟเฟกต์ทายสี"
      roomClosedToastText="ห้องเกม Hues & Cues ถูกปิดลงแล้ว"
      roomCreatedToastPrefix="สร้างโต๊ะทายสี"
      wrongGameErrorText={(code) => `โต๊ะ #${code} ไม่ใช่ห้องเกม Hues & Cues`}
      maxPlayersOnCreate={10}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={initialRoomCode || initialRoomId}
      initialBoardMode={initialBoardMode}
      detachHostOnIpadMode={true}
      hubConfig={HUES_CUES_HUB_CONFIG}
      activeRoom={activeRoom}
      setActiveRoom={setActiveRoom}
      players={players}
      setPlayers={setPlayers}
      isIpadBoardView={isIpadBoardView}
      setIsIpadBoardView={setIsIpadBoardView}
      audio={audio}
      onRegisterIpadBoard={(roomId) => registerHuesCuesIpadBoard(roomId, true)}
      onBackToCatalog={onBackToCatalog}
      onOpenFriendModal={() => onOpenFriendModal?.()}
      onActiveRoomChange={onActiveRoomChange}
      onIpadBoardModeChange={onIpadBoardModeChange}
      renderGuideModal={({ isOpen, onClose }) => (
        <HuesCuesRuleGuideModal isOpen={isOpen} onClose={onClose} />
      )}
      renderIpadBoardView={({
        room,
        players: seatedPlayers,
        isHost,
        exitIpadMode,
        openGuideModal,
      }) => {
        const handleSelectTile = async (
          tileId: string,
          targetPlayerUid?: string,
          source: 'phone' | 'ipad' = 'ipad'
        ) => {
          const uidToMove = targetPlayerUid || currentUser.uid;
          if (uidToMove === room.hcClueGiverId) return;
          const targetPlayer = seatedPlayers.find((p) => p.id === uidToMove);
          const roundStep: 1 | 2 = room.status === 'hc_guess_2' ? 2 : 1;
          await placeHuesCuesGuess(
            room.id,
            uidToMove,
            targetPlayer?.name || currentUser.accountName,
            targetPlayer?.avatarUrl || currentUser.avatarUrl || '',
            tileId,
            source,
            roundStep
          );
        };

        const handleStartNewRound = async () => {
          await registerHuesCuesIpadBoard(room.id, true);
          await detachPlayerSeatForIpadMode(room.id);
          await startHuesCuesRound(room.id);
          confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
        };

        return (
          <HuesCuesIpadBoardView
            room={room}
            players={seatedPlayers}
            myUid={currentUser.uid}
            isHost={isHost}
            audio={audio}
            onExitIpadMode={exitIpadMode}
            onOpenRuleGuide={openGuideModal}
            onSelectTile={handleSelectTile}
            onSelectTargetColor={(tileId) =>
              selectHuesCuesTargetColor(room.id, tileId)
            }
            onSubmitClue1={(c1) => submitHuesCuesClue1(room.id, c1)}
            onAdvanceToClue2={() => advanceToHuesCuesClue2(room.id)}
            onSubmitClue2={(c2) => submitHuesCuesClue2(room.id, c2)}
            onCalculateScores={() => calculateHuesCuesScores(room.id)}
            onStartNewRound={handleStartNewRound}
          />
        );
      }}
      renderActiveRoomContent={({
        room,
        players: seatedPlayers,
        isLoading,
        showToast,
        runStartGameWithTransition,
        openShareModal,
        openGuideModal,
        openIpadModeHere,
      }) => {
        const handleStartGame = async () => {
          await runStartGameWithTransition(async () => {
            if (isIpadBoardView) {
              await registerHuesCuesIpadBoard(room.id, true);
              await detachPlayerSeatForIpadMode(room.id);
            } else if (!seatedPlayers.some((p) => p.id === currentUser.uid)) {
              await joinTableRoom(
                room.id,
                currentUser.accountName,
                currentUser.avatarUrl
              );
            }
            await startHuesCuesRound(room.id);
            confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
          });
        };

        const handleSelectTile = async (
          tileId: string,
          targetPlayerUid?: string,
          source: 'phone' | 'ipad' = 'phone'
        ) => {
          const uidToMove = targetPlayerUid || currentUser.uid;
          if (uidToMove === room.hcClueGiverId) return;
          const targetPlayer = seatedPlayers.find((p) => p.id === uidToMove);
          const roundStep: 1 | 2 = room.status === 'hc_guess_2' ? 2 : 1;
          await placeHuesCuesGuess(
            room.id,
            uidToMove,
            targetPlayer?.name || currentUser.accountName,
            targetPlayer?.avatarUrl || currentUser.avatarUrl || '',
            tileId,
            source,
            roundStep
          );
        };

        if (room.status === 'lobby') {
          return (
            <HuesCuesLobby
              room={room}
              players={seatedPlayers}
              currentUser={currentUser}
              friends={friends}
              isLoading={isLoading}
              isIpadBoardView={isIpadBoardView}
              activeSpeakerMode={audio.activeSpeakerMode}
              isVoiceEnabled={audio.isVoiceEnabled}
              isSfxEnabled={audio.isSfxEnabled}
              onToggleVoiceEnabled={() =>
                audio.setIsVoiceEnabled(!audio.isVoiceEnabled)
              }
              onToggleSfxEnabled={() =>
                audio.setIsSfxEnabled(!audio.isSfxEnabled)
              }
              onAddBot={() => void addPracticeTablemate(room.id)}
              onRemovePlayer={(pid) => void removePlayer(room.id, pid)}
              onStartGame={() => void handleStartGame()}
              onOpenShareModal={openShareModal}
              onOpenRuleGuide={openGuideModal}
              onOpenIpadModeHere={() => void openIpadModeHere()}
              onSwitchBackToMobileSeat={() => {
                setIsIpadBoardView(false);
                void joinTableRoom(
                  room.id,
                  currentUser.accountName,
                  currentUser.avatarUrl
                );
                showToast('สลับกลับเป็นโหมดผู้เล่นบนมือถือแล้ว');
              }}
              onTestGmVoice={audio.testGmVoice}
              onToggleSpeakerMode={() => void audio.toggleSpeakerMode()}
              onInviteFriend={(fUid) => {
                const target = friends.find((f) => f.uid === fUid);
                if (!target) return;
                if (onInviteFriendToRoom) {
                  onInviteFriendToRoom(room, target);
                } else {
                  void sendRoomInviteToFriend(room, currentUser, target.uid);
                }
                showToast(`ส่งคำเชิญถึง ${target.accountName} แล้ว`);
              }}
              onAddFriendSeat={(friend) => {
                void addFriendToRoomSeat(room.id, friend);
                showToast(`ดึง "${friend.accountName}" เข้าโต๊ะทายสีแล้ว!`);
              }}
            />
          );
        }

        return (
          <HuesCuesMobileControllerView
            room={room}
            players={seatedPlayers}
            myUid={currentUser.uid}
            onSelectTile={handleSelectTile}
            onSelectTargetColor={(tileId) =>
              selectHuesCuesTargetColor(room.id, tileId)
            }
            onSubmitClue1={(c1) => submitHuesCuesClue1(room.id, c1)}
            onAdvanceToClue2={() => advanceToHuesCuesClue2(room.id)}
            onSubmitClue2={(c2) => submitHuesCuesClue2(room.id, c2)}
            onCalculateScores={() => calculateHuesCuesScores(room.id)}
            onStartNewRound={handleStartGame}
          />
        );
      }}
    />
  );
};
