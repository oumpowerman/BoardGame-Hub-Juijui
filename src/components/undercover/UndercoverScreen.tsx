import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { UndercoverPhases } from './UndercoverPhases';
import { UndercoverLobby } from './UndercoverLobby';
import { UndercoverGuideModal } from './UndercoverGuideModal';
import {
  TabletopGameShell,
  TabletopHubConfig,
} from '../common/TabletopGameShell';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  acknowledgeUndercoverRole,
  addFriendToRoomSeat,
  addPracticeTablemate,
  advanceToNextUndercoverRound,
  forceAcknowledgeAllUndercoverRoles,
  joinTableRoom,
  rematchUndercoverGame,
  removePlayer,
  setUndercoverWordPair,
  startUndercoverGameAndDealRoles,
  submitMrWhiteGuess,
  submitUndercoverClue,
  submitUndercoverVote,
  togglePlayerReady,
  updateUndercoverLobbySettings,
} from '../../firebase/tableService';
import {
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import {
  UndercoverWordCategoryId,
  UndercoverWordPair,
} from '../../data/undercoverWords';
import { tableAudio } from '../../utils/tableAudio';
import { useUndercoverGameMaster } from './useUndercoverGameMaster';

export interface UndercoverScreenProps {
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

const UNDERCOVER_PHASE_LABELS: Partial<
  Record<GamePhase, { label: string; color: string }>
> = {
  lobby: {
    label: 'STEP 1 · ตั้งโต๊ะ (4-10 คน)',
    color: 'text-emerald-800 bg-emerald-100 border-emerald-200',
  },
  undercover_deal: {
    label: 'STEP 2 · แจกการ์ดคำลับ',
    color: 'text-violet-900 bg-violet-100 border-violet-200',
  },
  undercover_clue: {
    label: 'STEP 3 · ผลัดกันบอกคำใบ้',
    color: 'text-amber-900 bg-amber-100 border-amber-200',
  },
  undercover_vote: {
    label: 'STEP 4 · โหวตคัดสายลับออก',
    color: 'text-rose-900 bg-rose-100 border-rose-200',
  },
  undercover_mrwhite_guess: {
    label: 'STEP 4 · Mr. White ทายคำลับ',
    color: 'text-orange-900 bg-orange-100 border-orange-200',
  },
  undercover_game_over: {
    label: 'STEP 5 · เฉลยคำคู่ & สรุปผล',
    color: 'text-purple-900 bg-purple-100 border-purple-200',
  },
};

const UNDERCOVER_HUB_CONFIG: TabletopHubConfig = {
  emoji: '🕶️',
  tagText: 'Word Spy Party · 4–10 คน · สายลับสลับคำ & Mr. White',
  title: 'สายลับสลับคำ (Undercover)',
  description:
    'ทุกคนจะได้รับคำลับภาษาไทยที่คล้ายกัน ยกเว้นสายลับ (Undercover) ที่ได้คำต่างออกไป และ Mr. White ที่ไม่ได้คำอะไรเลย! ผลัดกันบอกคำใบ้ จับผิด และโหวตคัดออก',
  createButtonLabel: '+ สร้างห้องใหม่ (โฮสต์โต๊ะ 4–10 คน)',
  activeRoomsTitle: 'โต๊ะ Undercover ที่เปิดรอผู้เล่น',
  emptyRoomsTitle: 'ยังไม่มีโต๊ะ Undercover ที่เปิดอยู่ขณะนี้',
  emptyRoomsSubtitle:
    'กดปุ่ม "+ สร้างห้องใหม่" ด้านบนเพื่อเปิดโต๊ะแรก แล้วชวนเพื่อนเข้ามาสนุกด้วยกันได้เลย',
  guideButtonLabel: 'กติกา & บทบาท Undercover',
  phaseLabels: UNDERCOVER_PHASE_LABELS,
};

export const UndercoverScreen: React.FC<UndercoverScreenProps> = ({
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

  // Lobby Settings Local States
  const [enableMrWhite, setEnableMrWhite] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] =
    useState<UndercoverWordCategoryId>('all');
  const [clueTimerSeconds, setClueTimerSeconds] = useState<number>(45);

  // Gemini AI Word Generation State
  const [aiCustomTopic, setAiCustomTopic] = useState<string>('');
  const [isGeneratingAiWords, setIsGeneratingAiWords] =
    useState<boolean>(false);
  const [aiGeneratedPair, setAiGeneratedPair] =
    useState<UndercoverWordPair | null>(null);

  const audio = useUndercoverGameMaster({
    currentRoom: activeRoom,
    players,
    currentUid: currentUser.uid,
  });

  // Sync local lobby configuration controls with Firestore room updates
  useEffect(() => {
    if (!activeRoom) {
      setAiGeneratedPair(null);
      return;
    }
    if (typeof activeRoom.enableMrWhite === 'boolean') {
      setEnableMrWhite(activeRoom.enableMrWhite);
    }
    if (activeRoom.undercoverCategory) {
      setSelectedCategory(
        activeRoom.undercoverCategory as UndercoverWordCategoryId
      );
    }
    if (activeRoom.clueDurationSeconds) {
      setClueTimerSeconds(activeRoom.clueDurationSeconds);
    }
  }, [
    activeRoom?.id,
    activeRoom?.enableMrWhite,
    activeRoom?.undercoverCategory,
    activeRoom?.clueDurationSeconds,
  ]);

  // Game Over Fanfare & Confetti
  useEffect(() => {
    if (activeRoom?.status === 'undercover_game_over') {
      const myPlayer = players.find((p) => p.id === currentUser.uid);
      const isWinner =
        (activeRoom.winnerTeam === 'civilians' &&
          myPlayer?.role === 'undercover_civilian') ||
        (activeRoom.winnerTeam === 'undercover' &&
          myPlayer?.role === 'undercover_spy') ||
        (activeRoom.winnerTeam === 'mr_white' &&
          myPlayer?.role === 'undercover_mrwhite');

      if (audio.isSfxEnabled) {
        tableAudio.playDramaticReveal(Boolean(isWinner));
      }
      confetti({
        particleCount: 90,
        spread: 65,
        origin: { y: 0.6 },
      });
    }
  }, [
    activeRoom?.status,
    activeRoom?.winnerTeam,
    players,
    currentUser.uid,
    audio.isSfxEnabled,
  ]);

  return (
    <TabletopGameShell
      themeVariant="undercover"
      gameSlug="undercover"
      gameDisplayTitle="สายลับสลับคำ (Undercover)"
      headerTitlePrefix="🕶️ สายลับสลับคำ"
      defaultShareRoomName="สายลับสลับคำ (Undercover)"
      audioUnlockBannerText="แตะแถบนี้เพื่อเปิดเสียงพากย์ GM ภาษาไทยของเกมสายลับสลับคำ"
      roomClosedToastText="ห้องเกมสายลับสลับคำถูกปิดลงแล้ว"
      roomCreatedToastPrefix="เปิดโต๊ะสายลับสลับคำ"
      wrongGameErrorText={(code) =>
        `โต๊ะ #${code} ไม่ใช่ห้องเกมสายลับสลับคำ (Undercover)`
      }
      maxPlayersOnCreate={10}
      currentUser={currentUser}
      friends={friends}
      rooms={rooms}
      initialRoomCode={initialRoomCode}
      hubConfig={UNDERCOVER_HUB_CONFIG}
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
        <UndercoverGuideModal isOpen={isOpen} onClose={onClose} />
      )}
      renderIpadBoardView={() => null}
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
      }) => {
        const handleSaveLobbySettings = async (
          newMrWhite: boolean,
          newCat: UndercoverWordCategoryId,
          newTimer: number
        ) => {
          if (!isHost) return;
          await updateUndercoverLobbySettings(
            room.id,
            newMrWhite,
            newCat,
            newTimer
          );
        };

        const handleGenerateAiWords = async () => {
          if (!isHost) return;
          setIsGeneratingAiWords(true);
          setErrorMessage(null);
          try {
            const res = await fetch('/api/undercover/generate-words', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                category: selectedCategory,
                themePrompt: aiCustomTopic.trim(),
              }),
            });
            if (!res.ok) throw new Error('API server returned error');
            const data = (await res.json()) as UndercoverWordPair & {
              isAiGenerated?: boolean;
              errorDetail?: string;
            };
            setAiGeneratedPair(data);
            await setUndercoverWordPair(room.id, data);
            if (audio.isSfxEnabled) tableAudio.playMorningGong();

            if (data.isAiGenerated === false) {
              setErrorMessage(
                'ไม่พบ API Key หรือการเชื่อมต่อ Gemini ล่าช้า: สลับไปใช้คู่คำคลังระบบแทน'
              );
            } else {
              showToast('สร้างคำคู่ภาษาไทยสดด้วย Gemini เรียบร้อยแล้ว!');
            }
          } catch {
            setErrorMessage(
              'การเชื่อมต่อ Gemini ล่าช้า สลับไปใช้คู่คำเริ่มต้นจากระบบแทน'
            );
          } finally {
            setIsGeneratingAiWords(false);
          }
        };

        const handleStartGame = async () => {
          if (!isHost || isLoading) return;
          await runStartGameWithTransition(async () => {
            if (!seatedPlayers.some((p) => p.id === currentUser.uid)) {
              await joinTableRoom(room.id, currentUser.accountName);
            }
            await startUndercoverGameAndDealRoles(room.id);
            if (audio.isSfxEnabled) tableAudio.playMorningGong();
          });
        };

        return (
          <div className="bg-gradient-to-b from-violet-50/80 via-white to-indigo-50/40 border border-violet-200 rounded-3xl p-4 sm:p-6 shadow-sm">
            {room.status === 'lobby' ? (
              <UndercoverLobby
                currentRoom={room}
                players={seatedPlayers}
                currentUser={currentUser}
                friends={friends}
                isHost={isHost}
                enableMrWhite={enableMrWhite}
                selectedCategory={selectedCategory}
                clueTimerSeconds={clueTimerSeconds}
                aiCustomTopic={aiCustomTopic}
                isGeneratingAiWords={isGeneratingAiWords}
                aiGeneratedPair={aiGeneratedPair}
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
                onToggleMrWhite={(enabled) => {
                  setEnableMrWhite(enabled);
                  void handleSaveLobbySettings(
                    enabled,
                    selectedCategory,
                    clueTimerSeconds
                  );
                }}
                onSelectCategory={(cat) => {
                  setSelectedCategory(cat);
                  void handleSaveLobbySettings(
                    enableMrWhite,
                    cat,
                    clueTimerSeconds
                  );
                }}
                onSelectClueTimer={(sec) => {
                  setClueTimerSeconds(sec);
                  void handleSaveLobbySettings(
                    enableMrWhite,
                    selectedCategory,
                    sec
                  );
                }}
                onAiCustomTopicChange={setAiCustomTopic}
                onGenerateAiWords={() => void handleGenerateAiWords()}
                onAddBot={() =>
                  void runAction(async () => {
                    await addPracticeTablemate(room.id);
                    if (audio.isSfxEnabled) tableAudio.playDiceRoll();
                  }, 'ไม่สามารถเพิ่มผู้เล่นบอทได้')
                }
                onRemovePlayer={(playerId) =>
                  void removePlayer(room.id, playerId)
                }
                onToggleReady={() =>
                  void runAction(async () => {
                    await togglePlayerReady(room.id, !myPlayer?.isReady);
                    if (audio.isSfxEnabled) tableAudio.playDiceRoll();
                  }, 'ไม่สามารถเปลี่ยนสถานะความพร้อมได้')
                }
                onStartGame={() => void handleStartGame()}
              />
            ) : (
              <UndercoverPhases
                currentRoom={room}
                players={seatedPlayers}
                currentUid={currentUser.uid}
                isLoading={isLoading}
                onAcknowledgeRole={() =>
                  runAction(async () => {
                    await acknowledgeUndercoverRole(room.id);
                    if (audio.isSfxEnabled) tableAudio.playDiceRoll();
                  }, 'ไม่สามารถยืนยันบทบาทได้')
                }
                onForceAcknowledgeRoles={() =>
                  forceAcknowledgeAllUndercoverRoles(room.id)
                }
                onSubmitClue={(clueText) =>
                  runAction(async () => {
                    await submitUndercoverClue(room.id, clueText);
                    if (audio.isSfxEnabled) tableAudio.playDiceRoll();
                  }, 'ไม่สามารถส่งคำใบ้ได้')
                }
                onSubmitVote={(targetId) =>
                  runAction(async () => {
                    await submitUndercoverVote(room.id, targetId);
                    if (audio.isSfxEnabled) tableAudio.playDiceRoll();
                  }, 'ไม่สามารถส่งผลโหวตได้')
                }
                onSubmitMrWhiteGuess={(guessedWord) =>
                  runAction(
                    () => submitMrWhiteGuess(room.id, guessedWord),
                    'ไม่สามารถส่งคำทายได้'
                  )
                }
                onAdvanceNextRound={() =>
                  runAction(async () => {
                    await advanceToNextUndercoverRound(room.id);
                    if (audio.isSfxEnabled) tableAudio.playMorningGong();
                  }, 'ไม่สามารถเริ่มรอบถัดไปได้')
                }
                onRematch={() =>
                  runAction(async () => {
                    await rematchUndercoverGame(room.id);
                    setAiGeneratedPair(null);
                    if (audio.isSfxEnabled) tableAudio.playMorningGong();
                  }, 'ไม่สามารถรีเซ็ตเกมได้')
                }
              />
            )}
          </div>
        );
      }}
    />
  );
};
