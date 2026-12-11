import React, { useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  SabActionPayload,
  acknowledgeSaboteurRole,
  addFriendToRoomSeat,
  addPracticeTablemate,
  advanceSaboteurNextRoundOrFinish,
  discardSaboteurCards,
  executeSaboteurTheft,
  forceStartSaboteurPlaying,
  playSaboteurActionCard,
  playSaboteurPathTile,
  registerSaboteurIpadBoard,
  removePlayer,
  resetSaboteurToLobby,
  startSaboteurMatch,
  updateSaboteurLobbySettings,
} from '../../firebase/tableService';
import {
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import { SabToolType } from '../../data/saboteurCards';
import { resolveSabRoleConfig } from '../../utils/saboteurRoleConfig';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import { useSaboteurGameMaster } from './useSaboteurGameMaster';
import { SaboteurLobby } from './SaboteurLobby';
import { SaboteurIpadBoardView } from './SaboteurIpadBoardView';
import {
  PrivateRevealInfo,
  SaboteurMobileController,
} from './SaboteurMobileController';
import {
  SaboteurGameOverView,
  SaboteurRoleDealView,
  SaboteurRoleGuideModal,
  SaboteurRoundEndView,
} from './SaboteurRoundModals';

export interface SaboteurScreenProps {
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

const SAB_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'ตั้งโต๊ะ (3–10 คน)',
    color: 'text-amber-950 bg-amber-100 border-amber-300',
  },
  saboteur_role_deal: {
    label: 'แจกบทบาทลับ',
    color: 'text-amber-950 bg-amber-200 border-amber-400',
  },
  saboteur_playing: {
    label: 'กำลังขุดเหมือง',
    color: 'text-emerald-950 bg-emerald-100 border-emerald-300',
  },
  saboteur_round_end: {
    label: 'สรุปรอบ & แบ่งทอง',
    color: 'text-orange-950 bg-orange-100 border-orange-300',
  },
  saboteur_game_over: {
    label: 'ประกาศแชมป์เหมือง',
    color: 'text-yellow-950 bg-yellow-200 border-yellow-400',
  },
};

const SABOTEUR_HUB_CONFIG: TabletopHubConfig = {
  emoji: '⛏️',
  tagText: 'SABOTEUR 2 · GOLD MINE EXPANSION (IPAD BOARD READY)',
  title: 'ซาโบทัว 2 (Saboteur 2)',
  description:
    'บอร์ดเกมขุดเหมืองหักเหลี่ยมภาคเสริม! แบ่งทีมน้ำเงิน vs ทีมเขียว พร้อมบทพิเศษ Boss, Profiteer, นักธรณีวิทยา และผู้ก่อวินาศกรรม รองรับการวาง iPad เป็นแผนที่เหมืองใหญ่กลางโต๊ะ เล่นได้ทั้งโหมดไว 1 รอบ และสะสมทอง 3 รอบ!',
  createButtonLabel: 'เปิดโต๊ะซาโบทัว 2 ใหม่',
  activeRoomsTitle: 'โต๊ะขุดเหมืองที่เปิดอยู่ในขณะนี้',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะซาโบทัว 2 ที่เปิดอยู่',
  emptyRoomsSubtitle:
    'กดปุ่มเปิดโต๊ะใหม่ด้านบน เลือก 1 รอบ หรือ 3 รอบ แล้วสแกน QR เชื่อม iPad กลางโต๊ะได้เลย!',
  guideButtonLabel: 'กติกา & บทบาท Saboteur 2',
  phaseLabels: SAB_PHASE_LABELS,
};

export const SaboteurScreen: React.FC<SaboteurScreenProps> = ({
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

  const audio = useSaboteurGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  return (
    <TabletopGameShell
      themeVariant="saboteur"
      gameSlug="saboteur"
      gameDisplayTitle="ซาโบทัว 2 (Saboteur 2)"
      headerTitlePrefix="⛏️ ซาโบทัว 2"
      defaultShareRoomName="โต๊ะซาโบทัว 2"
      audioUnlockBannerText="แตะแถบนี้เพื่อเปิดเสียงพากย์ GM ภาษาไทยและเอฟเฟกต์เหมือง"
      roomClosedToastText="ห้องเกมซาโบทัว 2 ถูกปิดลงแล้ว"
      roomCreatedToastPrefix="สร้างโต๊ะซาโบทัว 2"
      wrongGameErrorText={(code) => `โต๊ะ #${code} ไม่ใช่ห้องเกม Saboteur 2`}
      maxPlayersOnCreate={10}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={initialRoomCode}
      initialBoardMode={initialBoardMode}
      hubConfig={SABOTEUR_HUB_CONFIG}
      activeRoom={activeRoom}
      setActiveRoom={setActiveRoom}
      players={players}
      setPlayers={setPlayers}
      isIpadBoardView={isIpadBoardView}
      setIsIpadBoardView={setIsIpadBoardView}
      audio={audio}
      onRegisterIpadBoard={registerSaboteurIpadBoard}
      onBackToCatalog={onBackToCatalog}
      onOpenFriendModal={onOpenFriendModal}
      onActiveRoomChange={onActiveRoomChange}
      onIpadBoardModeChange={onIpadBoardModeChange}
      renderGuideModal={({ isOpen, onClose }) => (
        <SaboteurRoleGuideModal isOpen={isOpen} onClose={onClose} />
      )}
      renderIpadBoardView={({
        room,
        players: seatedPlayers,
        isHost,
        exitIpadMode,
        openGuideModal,
      }) => (
        <SaboteurIpadBoardView
          room={room}
          players={seatedPlayers}
          isVoiceEnabled={audio.isVoiceEnabled}
          setIsVoiceEnabled={audio.setIsVoiceEnabled}
          isSfxEnabled={audio.isSfxEnabled}
          setIsSfxEnabled={audio.setIsSfxEnabled}
          ttsSnapshot={audio.ttsSnapshot}
          activeSpeakerMode={audio.activeSpeakerMode}
          isDesignatedSpeaker={audio.isDesignatedSpeaker}
          onReplayGm={audio.replayCurrentAnnouncement}
          onToggleSpeakerMode={() => void audio.toggleSpeakerMode()}
          onOpenRoleGuide={openGuideModal}
          onExitIpadMode={exitIpadMode}
          onForceStartPlaying={
            isHost ? () => void forceStartSaboteurPlaying(room.id) : undefined
          }
          onAdvanceNextRound={
            isHost
              ? () =>
                  void advanceSaboteurNextRoundOrFinish(
                    room.id,
                    room,
                    seatedPlayers
                  )
              : undefined
          }
          onResetToLobby={
            isHost
              ? () => void resetSaboteurToLobby(room.id, seatedPlayers)
              : undefined
          }
        />
      )}
      renderActiveRoomContent={({
        room,
        players: seatedPlayers,
        myPlayer,
        isHost,
        isLoading,
        showToast,
        setErrorMessage,
        runAction,
        runStartGameWithTransition,
        openShareModal,
        openGuideModal,
        openIpadModeHere,
        exitIpadModeHere,
        isIpadBoardView: activeIpadMode,
      }) => {
        const handleStartGame = async () => {
          const rounds: 1 | 3 = room.sabTotalRounds === 1 ? 1 : 3;
          const roleConfig = resolveSabRoleConfig(room);
          await runStartGameWithTransition(async () => {
            await startSaboteurMatch(
              room.id,
              seatedPlayers,
              rounds,
              roleConfig
            );
          });
        };

        const handlePlayPath = async (
          cardId: string,
          x: number,
          y: number,
          rotated: boolean
        ) => {
          await runAction(
            () =>
              playSaboteurPathTile(
                room.id,
                currentUser.uid,
                cardId,
                x,
                y,
                rotated
              ),
            'ไม่สามารถวางอุโมงค์ได้'
          );
        };

        const handlePlayAction = async (
          cardId: string,
          payload: SabActionPayload
        ): Promise<PrivateRevealInfo | undefined> => {
          setErrorMessage(null);
          try {
            const result = await playSaboteurActionCard(
              room.id,
              currentUser.uid,
              cardId,
              payload
            );
            return result.privateResult;
          } catch (err) {
            setErrorMessage(
              err instanceof Error
                ? err.message
                : 'ไม่สามารถใช้การ์ดแอ็กชันได้'
            );
            return undefined;
          }
        };

        const handleDiscardCards = async (
          cardIds: string[],
          repairTool?: SabToolType
        ) => {
          await runAction(
            () =>
              discardSaboteurCards(
                room.id,
                currentUser.uid,
                cardIds,
                repairTool
              ),
            'ไม่สามารถทิ้งไพ่ได้'
          );
        };

        return (
          <>
            {room.status === 'lobby' && (
              <SaboteurLobby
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
                onUpdateTotalRounds={(rounds) =>
                  void updateSaboteurLobbySettings(room.id, {
                    totalRounds: rounds,
                  })
                }
                onUpdateSpecialRoles={(patch) =>
                  void updateSaboteurLobbySettings(room.id, patch)
                }
                onAddBot={() => void addPracticeTablemate(room.id)}
                onRemovePlayer={(pid) => void removePlayer(room.id, pid)}
                onStartGame={() => void handleStartGame()}
                onOpenShareModal={openShareModal}
                onOpenRoleGuide={openGuideModal}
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
                  showToast(
                    `ดึง "${friend.accountName}" เข้ามานั่งที่โต๊ะแล้ว!`
                  );
                }}
              />
            )}

            {room.status === 'saboteur_role_deal' && (
              <SaboteurRoleDealView
                room={room}
                players={seatedPlayers}
                myPlayer={myPlayer}
                isHost={isHost}
                onAcknowledgeRole={() =>
                  void acknowledgeSaboteurRole(room.id, currentUser.uid)
                }
                onForceStartPlaying={() =>
                  void forceStartSaboteurPlaying(room.id)
                }
              />
            )}

            {room.status === 'saboteur_playing' && (
              <SaboteurMobileController
                room={room}
                players={seatedPlayers}
                myPlayer={myPlayer}
                isBusy={isLoading}
                onPlayPath={handlePlayPath}
                onPlayAction={handlePlayAction}
                onDiscardCards={handleDiscardCards}
              />
            )}

            {room.status === 'saboteur_round_end' && (
              <SaboteurRoundEndView
                room={room}
                players={seatedPlayers}
                currentUid={currentUser.uid}
                isHost={isHost}
                onExecuteTheft={(victimId) =>
                  void executeSaboteurTheft(room.id, currentUser.uid, victimId)
                }
                onAdvanceNextRound={() =>
                  void advanceSaboteurNextRoundOrFinish(
                    room.id,
                    room,
                    seatedPlayers
                  )
                }
              />
            )}

            {room.status === 'saboteur_game_over' && (
              <SaboteurGameOverView
                room={room}
                players={seatedPlayers}
                isHost={isHost}
                onPlayAgain={() =>
                  void resetSaboteurToLobby(room.id, seatedPlayers)
                }
              />
            )}
          </>
        );
      }}
    />
  );
};
