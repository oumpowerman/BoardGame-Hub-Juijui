import React, { useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  addFriendToRoomSeat,
  addPracticeTablemate,
  advanceDeadLastNextRoundOrFinish,
  executeDeadLastAmbushRevenge,
  proceedAfterDeadLastVoteReveal,
  registerDeadLastIpadBoard,
  removePlayer,
  resetDeadLastToLobby,
  revealDeadLastVotes,
  startDeadLastMatch,
  submitDeadLastShowdownChoice,
  submitDeadLastVote,
  updateDeadLastLobbySettings,
} from '../../firebase/tableService';
import {
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import {
  DeadLastCollusionDuration,
  DeadLastShowdownChoice,
} from '../../data/deadLastData';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import { useDeadLastGameMaster } from './useDeadLastGameMaster';
import { DeadLastLobby } from './DeadLastLobby';
import { DeadLastIpadBoardView } from './DeadLastIpadBoardView';
import { DeadLastCinematicOverlays } from './DeadLastCinematicOverlays';
import { DeadLastMobileController } from './DeadLastMobileController';
import {
  DeadLastGameOverView,
  DeadLastRoundEndView,
  DeadLastRuleGuideModal,
} from './DeadLastModals';

export interface DeadLastScreenProps {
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

const DL_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'ตั้งโต๊ะ (4–12 คน)',
    color: 'text-amber-950 bg-amber-100 border-amber-300',
  },
  dl_collusion: {
    label: 'สมคบคิด & โหวต',
    color: 'text-amber-950 bg-amber-200 border-amber-400',
  },
  dl_ambush_revenge: {
    label: 'AMBUSH สวนกลับ!',
    color: 'text-rose-950 bg-rose-200 border-rose-400',
  },
  dl_vote_reveal: {
    label: 'เปิดการ์ดโหวต',
    color: 'text-orange-950 bg-orange-100 border-orange-300',
  },
  dl_showdown: {
    label: 'Final Showdown',
    color: 'text-purple-950 bg-purple-100 border-purple-300',
  },
  dl_round_end: {
    label: 'แบ่งแท่งทองคำ',
    color: 'text-emerald-950 bg-emerald-100 border-emerald-300',
  },
  dl_game_over: {
    label: 'ประกาศแชมป์',
    color: 'text-yellow-950 bg-yellow-200 border-yellow-400',
  },
};

const DEAD_LAST_HUB_CONFIG: TabletopHubConfig = {
  emoji: '💰',
  tagText: 'DEAD LAST · SOCIAL COLLUSION & AMBUSH HEIST',
  title: 'Dead Last (แผนปล้นหักหลัง)',
  description:
    'ปาร์ตี้เกมสมคบคิดหักเหลี่ยมสุดปั่น! ส่งสายตา ขยิบตา และรวมหัวโหวตเพื่อนทีละคน ระวังการ์ด AMBUSH สวนกลับ และวัดใจ 2 คนสุดท้ายในศึก Final Showdown ชิงแท่งทองคำครบ 15 แต้ม (รองรับ 4–12 คน พร้อมจอกลาง iPad และบอทซ้อมมือ)',
  createButtonLabel: 'เปิดโต๊ะ Dead Last ใหม่',
  activeRoomsTitle: 'โต๊ะแผนปล้นที่เปิดอยู่ในขณะนี้',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะ Dead Last ที่เปิดอยู่',
  emptyRoomsSubtitle:
    'กดปุ่มเปิดโต๊ะใหม่ด้านบน ตั้งเวลาสมคบคิด แล้วสแกน QR เชื่อม iPad กลางโต๊ะได้เลย!',
  guideButtonLabel: 'กติกา Dead Last',
  phaseLabels: DL_PHASE_LABELS,
};

export const DeadLastScreen: React.FC<DeadLastScreenProps> = ({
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

  const audio = useDeadLastGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  return (
    <TabletopGameShell
      themeVariant="dead-last"
      gameSlug="dead-last"
      gameDisplayTitle="แผนปล้นหักหลัง (Dead Last)"
      headerTitlePrefix="💰 แผนปล้นหักหลัง"
      defaultShareRoomName="โต๊ะแผนปล้นหักหลัง (Dead Last)"
      audioUnlockBannerText="แตะแถบนี้เพื่อเปิดเสียงพากย์ GM ภาษาไทยและเอฟเฟกต์แผนปล้น"
      roomClosedToastText="ห้องเกมแผนปล้นหักหลัง (Dead Last) ถูกปิดลงแล้ว"
      roomCreatedToastPrefix="สร้างโต๊ะแผนปล้นหักหลัง"
      wrongGameErrorText={(code) => `โต๊ะ #${code} ไม่ใช่ห้องเกมแผนปล้นหักหลัง (Dead Last)`}
      maxPlayersOnCreate={12}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={initialRoomCode}
      initialBoardMode={initialBoardMode}
      hubConfig={DEAD_LAST_HUB_CONFIG}
      activeRoom={activeRoom}
      setActiveRoom={setActiveRoom}
      players={players}
      setPlayers={setPlayers}
      isIpadBoardView={isIpadBoardView}
      setIsIpadBoardView={setIsIpadBoardView}
      audio={audio}
      onRegisterIpadBoard={registerDeadLastIpadBoard}
      onBackToCatalog={onBackToCatalog}
      onOpenFriendModal={onOpenFriendModal}
      onActiveRoomChange={onActiveRoomChange}
      onIpadBoardModeChange={onIpadBoardModeChange}
      renderGuideModal={({ isOpen, onClose }) => (
        <DeadLastRuleGuideModal isOpen={isOpen} onClose={onClose} />
      )}
      renderIpadBoardView={({
        room,
        players: seatedPlayers,
        isHost,
        isLoading,
        runAction,
        exitIpadMode,
        openGuideModal,
      }) => {
        const playerIds = seatedPlayers.map((p) => p.id);
        return (
          <DeadLastIpadBoardView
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
            onForceRevealVotes={
              isHost || isIpadBoardView
                ? () =>
                    void runAction(
                      () => revealDeadLastVotes(room.id),
                      'ไม่สามารถเปิดการ์ดโหวตได้'
                    )
                : undefined
            }
            onProceedAfterReveal={
              isHost || isIpadBoardView
                ? () =>
                    void runAction(
                      () => proceedAfterDeadLastVoteReveal(room.id, playerIds),
                      'ไม่สามารถไปขั้นตอนถัดไปได้'
                    )
                : undefined
            }
            onAdvanceNextRound={
              isHost || isIpadBoardView
                ? () =>
                    void runAction(
                      () =>
                        advanceDeadLastNextRoundOrFinish(
                          room.id,
                          room,
                          seatedPlayers
                        ),
                      'ไม่สามารถเริ่มรอบถัดไปได้'
                    )
                : undefined
            }
            onResetToLobby={
              isHost || isIpadBoardView
                ? () =>
                    void runAction(
                      () => resetDeadLastToLobby(room.id, seatedPlayers),
                      'ไม่สามารถรีเซ็ตห้องได้'
                    )
                : undefined
            }
          />
        );
      }}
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
        openGuideModal,
        openIpadModeHere,
        exitIpadModeHere,
        isIpadBoardView: activeIpadMode,
      }) => {
        const playerIds = seatedPlayers.map((p) => p.id);
        const handleStartGame = async () => {
          const dur: DeadLastCollusionDuration =
            room.dlCollusionDurationSeconds === 0 ||
            room.dlCollusionDurationSeconds === 60 ||
            room.dlCollusionDurationSeconds === 90 ||
            room.dlCollusionDurationSeconds === 120
              ? room.dlCollusionDurationSeconds
              : 90;
          await runStartGameWithTransition(async () => {
            await startDeadLastMatch(room.id, seatedPlayers, dur);
          });
        };

        return (
          <>
            {room.status !== 'lobby' && (
              <DeadLastCinematicOverlays
                room={room}
                players={seatedPlayers}
                variant="mobile-compact"
              />
            )}

            {room.status === 'lobby' && (
              <DeadLastLobby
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
                onUpdateCollusionDuration={(secs) =>
                  void updateDeadLastLobbySettings(room.id, {
                    collusionDurationSeconds: secs,
                  })
                }
                onAddBot={() => void addPracticeTablemate(room.id)}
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
                  showToast(`ดึง "${friend.accountName}" เข้าแก๊งแล้ว!`);
                }}
              />
            )}

            {(room.status === 'dl_collusion' ||
              room.status === 'dl_ambush_revenge' ||
              room.status === 'dl_vote_reveal' ||
              room.status === 'dl_showdown') && (
              <DeadLastMobileController
                room={room}
                players={seatedPlayers}
                myPlayer={myPlayer}
                isHost={isHost}
                isBusy={isLoading}
                remainingSeconds={audio.remainingSeconds}
                onSubmitVote={(targetIdOrAmbush) =>
                  void runAction(
                    () =>
                      submitDeadLastVote(
                        room.id,
                        currentUser.uid,
                        targetIdOrAmbush
                      ),
                    'ไม่สามารถบันทึกการ์ดโหวตได้'
                  )
                }
                onForceRevealVotes={() =>
                  void runAction(
                    () => revealDeadLastVotes(room.id),
                    'ไม่สามารถเปิดการ์ดโหวตได้'
                  )
                }
                onExecuteAmbushRevenge={(victimId) =>
                  void runAction(
                    () =>
                      executeDeadLastAmbushRevenge(
                        room.id,
                        currentUser.uid,
                        victimId
                      ),
                    'ไม่สามารถเลือกเหยื่อสวนกลับได้'
                  )
                }
                onProceedAfterReveal={() =>
                  void runAction(
                    () => proceedAfterDeadLastVoteReveal(room.id, playerIds),
                    'ไม่สามารถไปขั้นตอนถัดไปได้'
                  )
                }
                onSubmitShowdownChoice={(choice: DeadLastShowdownChoice) =>
                  void runAction(
                    () =>
                      submitDeadLastShowdownChoice(
                        room.id,
                        currentUser.uid,
                        choice,
                        playerIds
                      ),
                    'ไม่สามารถบันทึกการ์ดวัดใจได้'
                  )
                }
              />
            )}

            {room.status === 'dl_round_end' && (
              <DeadLastRoundEndView
                room={room}
                players={seatedPlayers}
                isHost={isHost}
                isBusy={isLoading}
                onAdvanceNextRound={() =>
                  void runAction(
                    () =>
                      advanceDeadLastNextRoundOrFinish(
                        room.id,
                        room,
                        seatedPlayers
                      ),
                    'ไม่สามารถเริ่มรอบถัดไปได้'
                  )
                }
              />
            )}

            {room.status === 'dl_game_over' && (
              <DeadLastGameOverView
                room={room}
                players={seatedPlayers}
                isHost={isHost}
                isBusy={isLoading}
                onPlayAgain={() =>
                  void runAction(
                    () => resetDeadLastToLobby(room.id, seatedPlayers),
                    'ไม่สามารถรีเซ็ตห้องได้'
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
