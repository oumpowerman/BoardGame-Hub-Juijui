import React, { useState, useEffect, useMemo } from 'react';
import { InPersonLobby } from '../inperson/InPersonLobby';
import { InPersonPhases } from '../inperson/InPersonPhases';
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
  togglePlayerReady,
  toggleFallMouseMode,
  setCheeseNightDuration,
  toggleCheeseNightPause,
  startGameAndDealRoles,
  acknowledgePlayerRole,
  submitSecretDiceRoll,
  grabCheeseInNight,
  peekPlayerDiceCup,
  selectFollowersByThief,
  confirmFollowerPhaseToMorning,
  advanceNightHour,
  castAccusationVote,
  resetRoomToPlayAgain,
  addPracticeTablemate,
  removePlayer,
  addFriendToRoomSeat,
  leaveOrCloseTableRoom,
  updatePlayerAvatarInRoom,
  registerCheeseThiefIpadBoard,
  toggleCheeseThiefSessionSummary,
  resetCheeseThiefTableScores,
  detachPlayerSeatForIpadMode,
  forceAdvanceCheeseThiefPhase,
} from '../../firebase/tableService';
import {
  UserProfile,
  RoomInviteDoc,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import { tableAudio } from '../../utils/tableAudio';
import {
  clearActiveRoomSession,
  getActiveRoomSession,
} from '../../utils/activeRoomPersistence';
import { CheeseThiefCentralBoard } from './CheeseThiefCentralBoard';
import { CheeseThiefScoreModal } from './CheeseThiefScoreModal';
import { CheeseThiefGuideModal } from './CheeseThiefGuideModal';
import { useCheeseThiefGameMaster } from './useCheeseThiefGameMaster';

export interface CheeseThiefScreenProps {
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

const PHASE_LABELS: Partial<Record<GamePhase, { label: string; color: string }>> = {
  lobby: {
    label: 'STEP 1 · ตั้งโต๊ะ (4-8 คน)',
    color: 'text-emerald-800 bg-emerald-100 border-emerald-200',
  },
  role_deal: {
    label: 'STEP 2 · แจกการ์ดบทบาท',
    color: 'text-amber-900 bg-amber-100 border-amber-200',
  },
  dice_roll: {
    label: 'STEP 3 · ทอยเต๋าในถ้วย',
    color: 'text-orange-900 bg-orange-100 border-orange-200',
  },
  night_phases: {
    label: 'STEP 4 · คืนขโมยชีส (1-6 น.)',
    color: 'text-indigo-900 bg-indigo-100 border-indigo-200',
  },
  follower_phase: {
    label: 'STEP 4 · ช่วงลูกน้อง (Follower)',
    color: 'text-rose-900 bg-rose-100 border-rose-200',
  },
  voting: {
    label: 'STEP 5 · ถกเถียง & โหวต',
    color: 'text-rose-900 bg-rose-100 border-rose-200',
  },
  game_over: {
    label: 'STEP 6 · เปิดการ์ด & ชนะ',
    color: 'text-purple-900 bg-purple-100 border-purple-200',
  },
};

const CHEESE_THIEF_HUB_CONFIG: TabletopHubConfig = {
  emoji: '🧀',
  tagText: 'ปาร์ตี้บอร์ดเกมสืบสวน · 4–8 คน · จบใน 10 นาที',
  title: 'ชีสหนูอยู่ไหน (Cheese Thief)',
  description:
    'วางก้อนชีสกลางโต๊ะ แจกการ์ดบทบาทลับ ทอยเต๋าในถ้วย แอบส่องเบาะแสตอนกลางคืน และโหวตจับจอมโจรชีสพร้อมกัน พร้อมระบบเสียงพากย์ Game Master ภาษาไทย',
  createButtonLabel: '+ สร้างห้องใหม่ (โฮสต์โต๊ะ 4–8 คน)',
  activeRoomsTitle: 'โต๊ะหนูขโมยชีสที่เปิดรอผู้เล่น',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะที่เปิดรอผู้เล่นในขณะนี้',
  emptyRoomsSubtitle:
    'กดปุ่ม "+ สร้างห้องใหม่" ด้านบนเพื่อเปิดโต๊ะแรก แล้วชวนเพื่อนเข้ามาสนุกด้วยกันได้เลย',
  guideButtonLabel: 'คู่มือกติกา & บทบาท',
  phaseLabels: PHASE_LABELS,
};

export const CheeseThiefScreen: React.FC<CheeseThiefScreenProps> = ({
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
  const [isScoreModalOpen, setIsScoreModalOpen] = useState<boolean>(false);
  const [isBoardShareModalOpen, setIsBoardShareModalOpen] =
    useState<boolean>(false);

  // Gameplay Local Interaction States
  const [isPeekingRole, setIsPeekingRole] = useState<boolean>(false);
  const [rollingDice, setRollingDice] = useState<boolean>(false);
  const [rolledDicePair, setRolledDicePair] = useState<number[]>([]);
  const [chosenWakeHour, setChosenWakeHour] = useState<number | null>(null);
  const [selectedVoteTarget, setSelectedVoteTarget] = useState<string>('');

  const savedSession = useMemo(() => {
    const s = getActiveRoomSession();
    return s && s.gameId === 'cheese-thief' ? s : null;
  }, []);

  const effectiveInitialCode =
    initialRoomCode || savedSession?.roomCode || '';
  const effectiveInitialBoardMode = Boolean(savedSession?.isIpadBoard);

  // Custom Hook: Game Master TTS Narration, SFX Orchestrator, Night Timer, 90s Debate Countdown
  const {
    audio,
    isHostVoiceEnabled,
    setIsHostVoiceEnabled,
    isSfxEnabled,
    setIsSfxEnabled,
    testGmVoice,
    replayCurrentAnnouncement,
    hourSecondsLeft,
    debateSecondsLeft,
  } = useCheeseThiefGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  // Reset local round states when returning to lobby or switching room
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') {
      setRolledDicePair([]);
      setChosenWakeHour(null);
      setSelectedVoteTarget('');
      setIsPeekingRole(false);
    }
  }, [activeRoom?.id, activeRoom?.status]);

  // Auto-switch to iPad view if this UID is registered as the active iPad board for the room
  useEffect(() => {
    if (activeRoom && activeRoom.ctIpadUid === currentUser.uid) {
      setIsIpadBoardView(true);
    }
  }, [activeRoom, currentUser.uid]);

  // Auto-sync player avatar to room seat when seated as a mobile player
  useEffect(() => {
    if (!activeRoom || isIpadBoardView || !currentUser.avatarUrl) return;
    const meInRoom = players.find((p) => p.id === currentUser.uid);
    if (meInRoom && meInRoom.avatarUrl !== currentUser.avatarUrl) {
      updatePlayerAvatarInRoom(
        activeRoom.id,
        currentUser.uid,
        currentUser.avatarUrl
      ).catch(() => {});
    }
  }, [
    activeRoom,
    players,
    isIpadBoardView,
    currentUser.uid,
    currentUser.avatarUrl,
  ]);

  const handleRollDiceInCup = () => {
    if (!activeRoom || rollingDice) return;
    setRollingDice(true);
    tableAudio.playDiceRoll();
    const isFourPlayer = players.length === 4;
    const d1 = Math.floor(1 + Math.random() * 6);
    let d2 = Math.floor(1 + Math.random() * 6);
    while (d2 === d1) {
      d2 = Math.floor(1 + Math.random() * 6);
    }

    setTimeout(() => {
      setRolledDicePair(isFourPlayer ? [d1, d2] : [d1]);
      setRollingDice(false);
    }, 600);
  };

  const handleConfirmDiceCupChoice = async (
    primaryHour: number,
    secondaryHour: number = 0
  ) => {
    if (!activeRoom) return;
    setChosenWakeHour(primaryHour);
    await submitSecretDiceRoll(
      activeRoom.id,
      primaryHour,
      secondaryHour,
      rolledDicePair
    );
  };

  const handleOpenScoreModal = async () => {
    setIsScoreModalOpen(true);
    if (activeRoom && activeRoom.hostId === currentUser.uid) {
      await toggleCheeseThiefSessionSummary(activeRoom.id, true);
    }
  };

  const handleCloseScoreModal = async () => {
    setIsScoreModalOpen(false);
    if (activeRoom && activeRoom.ctSessionSummaryOpen) {
      await toggleCheeseThiefSessionSummary(activeRoom.id, false);
    }
  };

  const handleSwitchToPhoneView = async () => {
    setIsIpadBoardView(false);
    if (activeRoom && !players.some((p) => p.id === currentUser.uid)) {
      await joinTableRoom(
        activeRoom.id,
        currentUser.accountName,
        currentUser.avatarUrl
      );
    }
  };

  const renderCentralBoard = (
    room: FirestoreRoom,
    isLoading: boolean,
    runAction: (fn: () => Promise<void>, fallbackError: string) => Promise<void>,
    onOpenShare: () => void,
    onStart: () => void
  ) => (
    <div className="max-w-5xl mx-auto w-full">
      <CheeseThiefCentralBoard
        room={room}
        players={players}
        currentUid={currentUser.uid}
        isHostVoiceEnabled={isHostVoiceEnabled}
        isSfxEnabled={isSfxEnabled}
        hourSecondsLeft={hourSecondsLeft}
        debateSecondsLeft={debateSecondsLeft}
        isLoading={isLoading}
        onToggleVoice={() => setIsHostVoiceEnabled(!isHostVoiceEnabled)}
        onToggleSfx={() => setIsSfxEnabled(!isSfxEnabled)}
        onTestVoice={testGmVoice}
        onReplayGm={replayCurrentAnnouncement}
        onSwitchToPhoneView={() => void handleSwitchToPhoneView()}
        onOpenScoreModal={() => void handleOpenScoreModal()}
        onOpenShareModal={onOpenShare}
        onStartGame={onStart}
        onGrabCheese={() =>
          void runAction(
            () => grabCheeseInNight(room.id),
            'ไม่สามารถหยิบชีสได้'
          )
        }
        onAdvanceNightHour={(h) =>
          void runAction(
            () => advanceNightHour(room.id, h),
            'ไม่สามารถเปลี่ยนชั่วโมงได้'
          )
        }
        onToggleNightPause={(paused) =>
          void runAction(
            () => toggleCheeseNightPause(room.id, paused),
            'ไม่สามารถหยุดเวลาชั่วคราวได้'
          )
        }
        onPlayAgain={() =>
          void runAction(async () => {
            await resetRoomToPlayAgain(room.id);
            if (isIpadBoardView) {
              await detachPlayerSeatForIpadMode(room.id);
            }
            setRolledDicePair([]);
            setChosenWakeHour(null);
            setSelectedVoteTarget('');
            setIsPeekingRole(false);
          }, 'ไม่สามารถเริ่มรอบใหม่ได้')
        }
        onForceAdvancePhase={() =>
          void runAction(
            () => forceAdvanceCheeseThiefPhase(room.id),
            'ไม่สามารถข้ามขั้นตอนได้'
          )
        }
      />
    </div>
  );

  return (
    <>
      <TabletopGameShell
        themeVariant="cheese-thief"
        gameSlug="cheese-thief"
        gameDisplayTitle="หนูขโมยชีส (Cheese Thief)"
        headerTitlePrefix="🧀 หนูขโมยชีส"
        defaultShareRoomName={`โต๊ะหนูขโมยชีสของ ${currentUser.accountName}`}
        audioUnlockBannerText="แตะเพื่อเปิดเสียงพากย์ Game Master ประจำโต๊ะหนูขโมยชีส"
        roomClosedToastText="โฮสต์ได้ปิดโต๊ะหนูขโมยชีสแล้ว"
        roomCreatedToastPrefix="เปิดโต๊ะหนูขโมยชีส"
        wrongGameErrorText={(code) =>
          `รหัส #${code} ไม่ใช่โต๊ะเกมหนูขโมยชีส (Cheese Thief)`
        }
        maxPlayersOnCreate={8}
        currentUser={currentUser}
        friends={friends}
        rooms={rooms}
        initialRoomCode={effectiveInitialCode}
        initialBoardMode={effectiveInitialBoardMode}
        detachHostOnIpadMode={true}
        hubConfig={CHEESE_THIEF_HUB_CONFIG}
        activeRoom={activeRoom}
        setActiveRoom={setActiveRoom}
        players={players}
        setPlayers={setPlayers}
        isIpadBoardView={isIpadBoardView}
        setIsIpadBoardView={setIsIpadBoardView}
        audio={audio}
        onRegisterIpadBoard={(roomId) =>
          registerCheeseThiefIpadBoard(roomId, true)
        }
        onBackToCatalog={onBackToCatalog}
        onOpenFriendModal={onOpenFriendModal}
        onActiveRoomChange={onActiveRoomChange}
        onIpadBoardModeChange={onIpadBoardModeChange}
        renderIpadBoardView={({ room, isLoading, runAction }) => (
          <div className="min-h-dvh bg-gradient-to-b from-amber-50/60 via-[#FDFBF7] to-rose-50/40 text-slate-800 px-4 sm:px-6 py-6">
            {renderCentralBoard(
              room,
              isLoading,
              runAction,
              () => setIsBoardShareModalOpen(true),
              () =>
                void runAction(async () => {
                  await detachPlayerSeatForIpadMode(room.id);
                  await startGameAndDealRoles(room.id);
                }, 'ไม่สามารถเริ่มเกมได้')
            )}
          </div>
        )}
        renderActiveRoomContent={({
          room,
          myPlayer,
          isLoading,
          showToast,
          runAction,
          runStartGameWithTransition,
          openShareModal,
          openIpadModeHere,
        }) => {
          const handleStartGame = () =>
            void runStartGameWithTransition(async () => {
              if (
                !isIpadBoardView &&
                !players.some((p) => p.id === currentUser.uid)
              ) {
                await joinTableRoom(
                  room.id,
                  currentUser.accountName,
                  currentUser.avatarUrl
                );
              }
              if (isIpadBoardView) {
                await detachPlayerSeatForIpadMode(room.id);
              }
              setRolledDicePair([]);
              setChosenWakeHour(null);
              setSelectedVoteTarget('');
              await startGameAndDealRoles(room.id);
            });

          if (isIpadBoardView) {
            return renderCentralBoard(
              room,
              isLoading,
              runAction,
              openShareModal,
              handleStartGame
            );
          }

          return (
            <div className="bg-gradient-to-b from-amber-50/90 via-white to-rose-50/50 border border-amber-200 rounded-3xl p-4 sm:p-6 shadow-xs space-y-5">
              {room.status === 'lobby' ? (
                <InPersonLobby
                  currentRoom={room}
                  players={players}
                  currentUid={currentUser.uid}
                  playerName={currentUser.accountName}
                  roomCodeInput=""
                  isLoading={isLoading}
                  friends={friends}
                  onPlayerNameChange={() => {}}
                  onRoomCodeChange={() => {}}
                  onJoinTable={() => {}}
                  onCreateTable={() => {}}
                  onToggleReady={() =>
                    void runAction(
                      () => togglePlayerReady(room.id, !myPlayer?.isReady),
                      'ไม่สามารถเปลี่ยนสถานะพร้อมได้'
                    )
                  }
                  onStartGame={handleStartGame}
                  onToggleFallMouse={(enabled) =>
                    void runAction(
                      () => toggleFallMouseMode(room.id, enabled),
                      'ไม่สามารถสลับโหมดหนูรับบาปได้'
                    )
                  }
                  onChangeNightDuration={(sec) =>
                    void runAction(
                      () => setCheeseNightDuration(room.id, sec),
                      'ไม่สามารถปรับเวลาชั่วโมงกลางคืนได้'
                    )
                  }
                  onAddPracticeTablemate={() =>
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
                  onInviteFriend={(friend) =>
                    void runAction(async () => {
                      await addFriendToRoomSeat(room.id, friend);
                      await sendRoomInviteToFriend(
                        room,
                        currentUser,
                        friend.uid
                      );
                      showToast(
                        `ดึงเพื่อน "${friend.accountName}" เข้าห้อง #${room.roomCode} เรียบร้อยแล้ว!`
                      );
                    }, 'ไม่สามารถชวนเพื่อนเข้าห้องได้')
                  }
                  onOpenFriendModal={onOpenFriendModal}
                  onOpenShareModal={openShareModal}
                  onSwitchToIpadTable={() => void openIpadModeHere()}
                  onOpenScoreModal={() => void handleOpenScoreModal()}
                />
              ) : (
                <InPersonPhases
                  currentRoom={room}
                  players={players}
                  currentUid={currentUser.uid}
                  isPeekingRole={isPeekingRole}
                  rollingDice={rollingDice}
                  rolledDicePair={rolledDicePair}
                  chosenWakeHour={chosenWakeHour}
                  hourSecondsLeft={hourSecondsLeft}
                  selectedVoteTarget={selectedVoteTarget}
                  debateSecondsLeft={debateSecondsLeft}
                  isLoading={isLoading}
                  onPeekRoleStart={() => setIsPeekingRole(true)}
                  onPeekRoleEnd={() => setIsPeekingRole(false)}
                  onTogglePeekRole={() => setIsPeekingRole((prev) => !prev)}
                  onAcknowledgeRole={() =>
                    void runAction(
                      () => acknowledgePlayerRole(room.id),
                      'ไม่สามารถยืนยันบทบาทได้'
                    )
                  }
                  onRollDiceInCup={handleRollDiceInCup}
                  onConfirmDiceCupChoice={(pHour, sHour) =>
                    void runAction(
                      () => handleConfirmDiceCupChoice(pHour, sHour),
                      'ไม่สามารถยืนยันแต้มลูกเต๋าได้'
                    )
                  }
                  onGrabCheese={() =>
                    void runAction(
                      () => grabCheeseInNight(room.id),
                      'ไม่สามารถหยิบชีสได้'
                    )
                  }
                  onPeekPlayerCup={(tid) =>
                    void runAction(
                      () => peekPlayerDiceCup(room.id, tid),
                      'ไม่สามารถแอบส่องถ้วยลูกเต๋าได้'
                    )
                  }
                  onSelectFollowers={(tids) =>
                    void runAction(
                      () => selectFollowersByThief(room.id, tids),
                      'ไม่สามารถเลือกลูกสมุนได้'
                    )
                  }
                  onConfirmFollowerPhase={() =>
                    void runAction(
                      () => confirmFollowerPhaseToMorning(room.id),
                      'ไม่สามารถเข้าสู่ช่วงเช้าได้'
                    )
                  }
                  onAdvanceNightHour={(h) =>
                    void runAction(
                      () => advanceNightHour(room.id, h),
                      'ไม่สามารถเปลี่ยนชั่วโมงได้'
                    )
                  }
                  onToggleNightPause={(paused) =>
                    void runAction(
                      () => toggleCheeseNightPause(room.id, paused),
                      'ไม่สามารถหยุดเวลาชั่วคราวได้'
                    )
                  }
                  onChangeNightDuration={(sec) =>
                    void runAction(
                      () => setCheeseNightDuration(room.id, sec),
                      'ไม่สามารถปรับเวลาชั่วโมงกลางคืนได้'
                    )
                  }
                  onSelectVoteTarget={setSelectedVoteTarget}
                  onCastVote={() => {
                    if (!selectedVoteTarget) return;
                    void runAction(
                      () => castAccusationVote(room.id, selectedVoteTarget),
                      'ไม่สามารถส่งผลโหวตได้'
                    );
                  }}
                  onPlayAgain={() =>
                    void runAction(async () => {
                      await resetRoomToPlayAgain(room.id);
                      setRolledDicePair([]);
                      setChosenWakeHour(null);
                      setSelectedVoteTarget('');
                      setIsPeekingRole(false);
                    }, 'ไม่สามารถเริ่มรอบใหม่ได้')
                  }
                  onOpenScoreModal={() => void handleOpenScoreModal()}
                  onForceAdvancePhase={() =>
                    void runAction(
                      () => forceAdvanceCheeseThiefPhase(room.id),
                      'ไม่สามารถข้ามขั้นตอนได้'
                    )
                  }
                />
              )}
            </div>
          );
        }}
        renderGuideModal={({ isOpen, onClose }) => (
          <CheeseThiefGuideModal isOpen={isOpen} onClose={onClose} />
        )}
      />

      {activeRoom && (
        <>
          <CheeseThiefScoreModal
            isOpen={isScoreModalOpen || Boolean(activeRoom.ctSessionSummaryOpen)}
            room={activeRoom}
            players={players}
            currentUid={currentUser.uid}
            onClose={() => void handleCloseScoreModal()}
            onPlayNextRound={() =>
              void (async () => {
                await resetRoomToPlayAgain(activeRoom.id);
                if (isIpadBoardView) {
                  await detachPlayerSeatForIpadMode(activeRoom.id);
                }
                setRolledDicePair([]);
                setChosenWakeHour(null);
                setSelectedVoteTarget('');
                setIsPeekingRole(false);
              })()
            }
            onResetScores={() =>
              void resetCheeseThiefTableScores(activeRoom.id)
            }
            onEndAndCloseTable={() =>
              void (async () => {
                const targetId = activeRoom.id;
                const hostId = activeRoom.hostId;
                setIsScoreModalOpen(false);
                clearActiveRoomSession(targetId);
                await leaveOrCloseTableRoom(targetId, hostId);
                setActiveRoom(null);
                setIsIpadBoardView(false);
              })()
            }
          />

          <ShareRoomModal
            isOpen={isBoardShareModalOpen}
            onClose={() => setIsBoardShareModalOpen(false)}
            roomId={activeRoom.id}
            roomCode={activeRoom.roomCode}
            roomName={
              activeRoom.roomName ||
              `โต๊ะหนูขโมยชีสของ ${currentUser.accountName}`
            }
          />
        </>
      )}
    </>
  );
};
