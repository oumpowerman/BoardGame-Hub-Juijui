import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  LogOut,
  RotateCcw,
  Tablet,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameHubScreen } from '../common/GameHubScreen';
import { ShareRoomModal } from '../common/ShareRoomModal';
import { DisbandRoomConfirmModal } from '../common/DisbandRoomConfirmModal';
import { GameSceneTransition } from '../transitions/GameSceneTransition';
import { useRoomTransition } from '../../hooks/useRoomTransition';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  addFriendToRoomSeat,
  addPracticeTablemate,
  advanceDeadLastNextRoundOrFinish,
  cleanupHostPreviousRooms,
  createTableRoom,
  deleteTableRoom,
  detachPlayerSeatForIpadMode,
  executeDeadLastAmbushRevenge,
  findRoomByCode,
  joinTableRoom,
  leaveOrCloseTableRoom,
  listenToRoom,
  listenToRoomPlayers,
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
  clearActiveRoomSession,
  saveActiveRoomSession,
} from '../../utils/activeRoomPersistence';
import {
  DeadLastCollusionDuration,
  DeadLastShowdownChoice,
} from '../../data/deadLastData';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';
import { useDeadLastGameMaster } from './useDeadLastGameMaster';
import { DeadLastLobby } from './DeadLastLobby';
import { DeadLastIpadBoardView } from './DeadLastIpadBoardView';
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
  onBackToCatalog: () => void;
  onOpenFriendModal: () => void;
  onActiveRoomChange?: (room: FirestoreRoom | null) => void;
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

export const DeadLastScreen: React.FC<DeadLastScreenProps> = ({
  currentUser,
  friends,
  rooms,
  initialRoomCode = '',
  onBackToCatalog,
  onOpenFriendModal,
  onActiveRoomChange,
}) => {
  const deadLastRooms = rooms.filter((r) => r.gameId === 'dead-last');

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<FirestoreRoom | null>(null);
  const [players, setPlayers] = useState<FirestorePlayer[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickJoinCode, setQuickJoinCode] = useState<string>(initialRoomCode);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isDisbandModalOpen, setIsDisbandModalOpen] = useState<boolean>(false);
  const [isRuleGuideOpen, setIsRuleGuideOpen] = useState<boolean>(false);
  const [isIpadBoardView, setIsIpadBoardView] = useState<boolean>(false);

  const {
    transitionProps,
    isCodeInputError,
    clearCodeInputError,
    runCreateRoomTransition,
    runJoinRoomTransition,
    runLeaveRoomTransition,
    runStartGameTransition,
  } = useRoomTransition('dead-last');

  const {
    isVoiceEnabled,
    setIsVoiceEnabled,
    ttsSnapshot,
    remainingSeconds,
    activeSpeakerMode,
    isDesignatedSpeaker,
    testGmVoice,
    replayCurrentAnnouncement,
    toggleSpeakerMode,
  } = useDeadLastGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3500);
  };

  // Auto-join from URL or initialRoomCode (?game=dead-last&mode=board&room=XXXX for iPad)
  useEffect(() => {
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : null;
    const isBoardMode = params?.get('mode') === 'board';
    const roomFromUrl = params?.get('room') || params?.get('code') || '';
    const targetCode = (initialRoomCode || roomFromUrl).trim();

    if (targetCode.length === 4 && !selectedRoomId) {
      setQuickJoinCode(targetCode);
      void (async () => {
        try {
          const found = await findRoomByCode(targetCode);
          if (found && found.gameId === 'dead-last') {
            if (isBoardMode) {
              setIsIpadBoardView(true);
              await detachPlayerSeatForIpadMode(found.id);
              await registerDeadLastIpadBoard(found.id);
              setSelectedRoomId(found.id);
              showToast(`เชื่อมต่อจอกลาง iPad กับโต๊ะ #${found.roomCode} สำเร็จ!`);
            } else {
              await joinTableRoom(found.id, currentUser.accountName);
              setSelectedRoomId(found.id);
            }
          }
        } catch {
          // Ignore silent auto-join error
        }
      })();
    }
  }, [initialRoomCode, currentUser.uid, currentUser.accountName, selectedRoomId]);

  // Listen to active room & players
  useEffect(() => {
    if (!selectedRoomId) {
      setActiveRoom(null);
      setPlayers([]);
      onActiveRoomChange?.(null);
      return;
    }

    const unsubRoom = listenToRoom(selectedRoomId, (roomData) => {
      if (!roomData) {
        setActiveRoom(null);
        setSelectedRoomId(null);
        setIsIpadBoardView(false);
        clearActiveRoomSession();
        onActiveRoomChange?.(null);
        showToast('ห้องเกม Dead Last ถูกปิดลงแล้ว');
        return;
      }
      setActiveRoom(roomData);
      onActiveRoomChange?.(roomData);
      saveActiveRoomSession({
        roomId: roomData.id,
        roomCode: roomData.roomCode,
        gameId: 'dead-last',
      });
    });

    const unsubPlayers = listenToRoomPlayers(selectedRoomId, (list) => {
      setPlayers(list);
    });

    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [selectedRoomId]);

  const myPlayer = players.find((p) => p.id === currentUser.uid);
  const isHost = activeRoom?.hostId === currentUser.uid;

  const handleCreateRoom = async (customName?: string) => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const created = await runCreateRoomTransition(async () =>
        createTableRoom(currentUser.accountName, 'dead-last', customName, 12)
      );
      if (created) {
        setSelectedRoomId(created.id);
        showToast(`สร้างโต๊ะ Dead Last #${created.roomCode} เรียบร้อย!`);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถสร้างห้องได้'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinByCode = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (clean.length !== 4) {
      setErrorMessage('กรุณากรอกรหัสโต๊ะ 4 หลัก');
      return;
    }
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const joined = await runJoinRoomTransition(clean, async () => {
        const found = await findRoomByCode(clean);
        if (!found) {
          throw new Error(`ไม่พบโต๊ะรหัส #${clean}`);
        }
        if (found.gameId !== 'dead-last') {
          throw new Error(`โต๊ะ #${clean} ไม่ใช่ห้องเกม Dead Last`);
        }
        await joinTableRoom(found.id, currentUser.accountName);
        return found;
      });
      if (joined) {
        setSelectedRoomId(joined.id);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมโต๊ะได้'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenIpadModeHere = async () => {
    if (!activeRoom) return;
    thaiGameMaster.unlockFromUserGesture();
    setIsIpadBoardView(true);
    if (!isHost) {
      await detachPlayerSeatForIpadMode(activeRoom.id);
    }
    await registerDeadLastIpadBoard(activeRoom.id);
    showToast('สลับเป็นโหมดจอกลาง iPad แล้ว');
  };

  const handleLeaveOrClose = async () => {
    if (!activeRoom) return;
    thaiGameMaster.cancel();
    await runLeaveRoomTransition(activeRoom.roomCode, async () => {
      await leaveOrCloseTableRoom(activeRoom.id, activeRoom.hostId);
      clearActiveRoomSession();
      setSelectedRoomId(null);
      setActiveRoom(null);
      setIsIpadBoardView(false);
      setIsDisbandModalOpen(false);
    });
  };

  const handleDisbandRoom = async () => {
    if (!activeRoom) return;
    thaiGameMaster.cancel();
    await deleteTableRoom(activeRoom.id);
    await cleanupHostPreviousRooms(currentUser.uid);
    clearActiveRoomSession();
    setSelectedRoomId(null);
    setActiveRoom(null);
    setIsIpadBoardView(false);
    setIsDisbandModalOpen(false);
  };

  const handleStartGame = async () => {
    if (!activeRoom) return;
    thaiGameMaster.unlockFromUserGesture();
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const dur: DeadLastCollusionDuration =
        activeRoom.dlCollusionDurationSeconds === 0 ||
        activeRoom.dlCollusionDurationSeconds === 60 ||
        activeRoom.dlCollusionDurationSeconds === 90 ||
        activeRoom.dlCollusionDurationSeconds === 120
          ? activeRoom.dlCollusionDurationSeconds
          : 90;
      await runStartGameTransition(activeRoom.roomCode, async () => {
        await startDeadLastMatch(activeRoom.id, players, dur);
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถเริ่มเกมได้'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const runAction = async (fn: () => Promise<void>, fallbackErr: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await fn();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : fallbackErr);
    } finally {
      setIsLoading(false);
    }
  };

  // =========================================================
  // VIEW 1: Dedicated iPad Central Tabletop Board View
  // =========================================================
  if (activeRoom && isIpadBoardView && activeRoom.status !== 'lobby') {
    return (
      <>
        <DeadLastIpadBoardView
          room={activeRoom}
          players={players}
          remainingSeconds={remainingSeconds}
          isVoiceEnabled={isVoiceEnabled}
          setIsVoiceEnabled={setIsVoiceEnabled}
          ttsSnapshot={ttsSnapshot}
          activeSpeakerMode={activeSpeakerMode}
          isDesignatedSpeaker={isDesignatedSpeaker}
          onReplayGm={replayCurrentAnnouncement}
          onToggleSpeakerMode={() => void toggleSpeakerMode()}
          onOpenRuleGuide={() => setIsRuleGuideOpen(true)}
          onExitIpadMode={() => setIsIpadBoardView(false)}
          onForceRevealVotes={
            isHost || isIpadBoardView
              ? () => void revealDeadLastVotes(activeRoom.id)
              : undefined
          }
          onProceedAfterReveal={
            isHost || isIpadBoardView
              ? () => void proceedAfterDeadLastVoteReveal(activeRoom.id)
              : undefined
          }
          onAdvanceNextRound={
            isHost || isIpadBoardView
              ? () =>
                  void advanceDeadLastNextRoundOrFinish(
                    activeRoom.id,
                    activeRoom,
                    players
                  )
              : undefined
          }
          onResetToLobby={
            isHost
              ? () => void resetDeadLastToLobby(activeRoom.id, players)
              : undefined
          }
        />
        <DeadLastRuleGuideModal
          isOpen={isRuleGuideOpen}
          onClose={() => setIsRuleGuideOpen(false)}
        />
        <GameSceneTransition {...transitionProps} />
      </>
    );
  }

  // =========================================================
  // VIEW 2: Game Hub (Create / Join Dead Last Table)
  // =========================================================
  if (!activeRoom) {
    return (
      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="min-h-[42px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับหน้ารวมบอร์ดเกม
          </button>
          <button
            type="button"
            onClick={() => setIsRuleGuideOpen(true)}
            className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-600" />
            กติกา Dead Last
          </button>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              {errorMessage}
            </span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="p-1 cursor-pointer"
              aria-label="ปิดข้อผิดพลาด"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <GameHubScreen
          variant="dead-last"
          emoji="💰"
          tagText="DEAD LAST · SOCIAL COLLUSION & AMBUSH HEIST"
          title="Dead Last (แผนปล้นหักหลัง)"
          description="ปาร์ตี้เกมสมคบคิดหักเหลี่ยมสุดปั่น! ส่งสายตา ขยิบตา และรวมหัวโหวตเพื่อนทีละคน ระวังการ์ด AMBUSH สวนกลับ และวัดใจ 2 คนสุดท้ายในศึก Final Showdown ชิงแท่งทองคำครบ 25 แต้ม (รองรับ 4–12 คน พร้อมจอกลาง iPad และบอทซ้อมมือ)"
          createButtonLabel="เปิดโต๊ะ Dead Last ใหม่"
          activeRoomsTitle="โต๊ะแผนปล้นที่เปิดอยู่ในขณะนี้"
          emptyRoomsTitle="ยังไม่มีโต๊ะ Dead Last ที่เปิดอยู่"
          emptyRoomsSubtitle="กดปุ่มเปิดโต๊ะใหม่ด้านบน ตั้งเวลาสมคบคิด แล้วสแกน QR เชื่อม iPad กลางโต๊ะได้เลย!"
          rooms={deadLastRooms}
          phaseLabels={DL_PHASE_LABELS}
          currentUid={currentUser.uid}
          friends={friends}
          quickJoinCode={quickJoinCode}
          isLoading={isLoading}
          isCodeInputError={isCodeInputError}
          onQuickJoinCodeChange={(v) => {
            setQuickJoinCode(v);
            clearCodeInputError();
            setErrorMessage(null);
          }}
          onCreateRoom={() => void handleCreateRoom()}
          onJoinByCode={(code) => void handleJoinByCode(code)}
          onSelectAndJoinRoom={(r) => void handleJoinByCode(r.roomCode)}
          onDeleteRoom={async (roomId, e) => {
            e.stopPropagation();
            await deleteTableRoom(roomId);
          }}
          onOpenFriendModal={onOpenFriendModal}
        />

        <DeadLastRuleGuideModal
          isOpen={isRuleGuideOpen}
          onClose={() => setIsRuleGuideOpen(false)}
        />
        <GameSceneTransition {...transitionProps} />
      </div>
    );
  }

  // =========================================================
  // VIEW 3: Active Room (Lobby / Collusion / Reveal / Showdown / End)
  // =========================================================
  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  return (
    <div className="min-h-dvh bg-[#0c0b0f] text-zinc-100">
      <header className="sticky top-0 z-20 h-14 px-3 sm:px-5 bg-[#141219]/95 backdrop-blur border-b border-amber-500/30 flex items-center justify-between gap-2 overflow-x-clip">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (isHost) {
                setIsDisbandModalOpen(true);
              } else {
                void handleLeaveOrClose();
              }
            }}
            className="h-9 px-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
            aria-label="ออกจากห้อง"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">ออกห้อง</span>
          </button>

          <div className="min-w-0 text-xs sm:text-sm font-black text-amber-400 truncate">
            💰 Dead Last · #{activeRoom.roomCode}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeRoom.status !== 'lobby' && (
            <button
              type="button"
              onClick={() => void handleOpenIpadModeHere()}
              className="h-9 px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center gap-1 cursor-pointer"
              title="เปิดโหมดจอกลาง iPad เต็มจอ"
            >
              <Tablet className="w-3.5 h-3.5" />
              <span className="hidden md:inline">จอกลาง iPad</span>
            </button>
          )}

          <button
            type="button"
            onClick={replayCurrentAnnouncement}
            className="h-9 w-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-amber-300 flex items-center justify-center cursor-pointer"
            aria-label="ฟังเสียงประกาศ GM ซ้ำ"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
            className={`h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer ${
              isVoiceEnabled
                ? 'bg-emerald-950/70 border-emerald-600/60 text-emerald-300'
                : 'bg-zinc-800 border-zinc-700 text-zinc-400'
            }`}
            aria-label={isVoiceEnabled ? 'ปิดเสียง GM' : 'เปิดเสียง GM'}
          >
            {isVoiceEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsRuleGuideOpen(true)}
            className="h-9 w-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center cursor-pointer"
            aria-label="ดูกติกาเกม"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          {isHost ? (
            <button
              type="button"
              onClick={() => setIsDisbandModalOpen(true)}
              className="h-9 w-9 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-300 flex items-center justify-center cursor-pointer"
              aria-label="ยุบโต๊ะเกม"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleLeaveOrClose()}
              className="h-9 w-9 rounded-xl bg-zinc-800 hover:bg-rose-900 text-zinc-300 flex items-center justify-center cursor-pointer"
              aria-label="ลุกจากโต๊ะ"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {needsAudioUnlock && (
        <button
          type="button"
          onClick={replayCurrentAnnouncement}
          className="w-full py-2 px-4 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          แตะแถบนี้เพื่อเปิดเสียงพากย์ GM ภาษาไทยและเอฟเฟกต์แผนปล้น
        </button>
      )}

      <main className="max-w-4xl mx-auto px-3 sm:px-5 py-4 space-y-3 min-w-0">
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3 rounded-2xl bg-emerald-950/90 border border-emerald-500/60 text-emerald-200 text-xs font-bold flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                {toastMessage}
              </span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="p-1 text-emerald-300 cursor-pointer"
                aria-label="ปิดการแจ้งเตือน"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}

          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3 rounded-2xl bg-rose-950/90 border border-rose-500/70 text-rose-200 text-xs font-bold flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                {errorMessage}
              </span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="p-1 text-rose-300 cursor-pointer"
                aria-label="ปิดข้อผิดพลาด"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {activeRoom.status === 'lobby' && (
          <DeadLastLobby
            room={activeRoom}
            players={players}
            currentUser={currentUser}
            friends={friends}
            isLoading={isLoading}
            activeSpeakerMode={activeSpeakerMode}
            onUpdateCollusionDuration={(secs) =>
              void updateDeadLastLobbySettings(activeRoom.id, {
                collusionDurationSeconds: secs,
              })
            }
            onAddBot={() => void addPracticeTablemate(activeRoom.id)}
            onRemovePlayer={(pid) => void removePlayer(activeRoom.id, pid)}
            onStartGame={() => void handleStartGame()}
            onOpenShareModal={() => setIsShareModalOpen(true)}
            onOpenRuleGuide={() => setIsRuleGuideOpen(true)}
            onOpenIpadModeHere={() => void handleOpenIpadModeHere()}
            onTestGmVoice={testGmVoice}
            onToggleSpeakerMode={() => void toggleSpeakerMode()}
            onInviteFriend={(fUid) => {
              const target = friends.find((f) => f.uid === fUid);
              if (target) {
                void sendRoomInviteToFriend(activeRoom, currentUser, target.uid);
                showToast(`ส่งคำเชิญถึง ${target.accountName} แล้ว`);
              }
            }}
            onAddFriendSeat={(friend) => {
              void addFriendToRoomSeat(activeRoom.id, friend);
              showToast(`ดึง "${friend.accountName}" เข้าแก๊งแล้ว!`);
            }}
          />
        )}

        {(activeRoom.status === 'dl_collusion' ||
          activeRoom.status === 'dl_ambush_revenge' ||
          activeRoom.status === 'dl_vote_reveal' ||
          activeRoom.status === 'dl_showdown') && (
          <DeadLastMobileController
            room={activeRoom}
            players={players}
            myPlayer={myPlayer}
            isHost={isHost}
            isBusy={isLoading}
            remainingSeconds={remainingSeconds}
            onSubmitVote={(targetIdOrAmbush) =>
              void runAction(
                () =>
                  submitDeadLastVote(
                    activeRoom.id,
                    currentUser.uid,
                    targetIdOrAmbush
                  ),
                'ไม่สามารถบันทึกการ์ดโหวตได้'
              )
            }
            onForceRevealVotes={() =>
              void runAction(
                () => revealDeadLastVotes(activeRoom.id),
                'ไม่สามารถเปิดการ์ดโหวตได้'
              )
            }
            onExecuteAmbushRevenge={(victimId) =>
              void runAction(
                () =>
                  executeDeadLastAmbushRevenge(
                    activeRoom.id,
                    currentUser.uid,
                    victimId
                  ),
                'ไม่สามารถเลือกเหยื่อสวนกลับได้'
              )
            }
            onProceedAfterReveal={() =>
              void runAction(
                () => proceedAfterDeadLastVoteReveal(activeRoom.id),
                'ไม่สามารถไปขั้นตอนถัดไปได้'
              )
            }
            onSubmitShowdownChoice={(choice: DeadLastShowdownChoice) =>
              void runAction(
                () =>
                  submitDeadLastShowdownChoice(
                    activeRoom.id,
                    currentUser.uid,
                    choice
                  ),
                'ไม่สามารถบันทึกการ์ดวัดใจได้'
              )
            }
          />
        )}

        {activeRoom.status === 'dl_round_end' && (
          <DeadLastRoundEndView
            room={activeRoom}
            players={players}
            isHost={isHost}
            onAdvanceNextRound={() =>
              void runAction(
                () =>
                  advanceDeadLastNextRoundOrFinish(
                    activeRoom.id,
                    activeRoom,
                    players
                  ),
                'ไม่สามารถเริ่มรอบถัดไปได้'
              )
            }
          />
        )}

        {activeRoom.status === 'dl_game_over' && (
          <DeadLastGameOverView
            room={activeRoom}
            players={players}
            isHost={isHost}
            onPlayAgain={() =>
              void runAction(
                () => resetDeadLastToLobby(activeRoom.id, players),
                'ไม่สามารถรีเซ็ตห้องได้'
              )
            }
          />
        )}
      </main>

      <ShareRoomModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        roomId={activeRoom.id}
        roomCode={activeRoom.roomCode}
        roomName={activeRoom.roomName || 'โต๊ะแผนปล้น Dead Last'}
      />

      <DisbandRoomConfirmModal
        isOpen={isDisbandModalOpen}
        onClose={() => setIsDisbandModalOpen(false)}
        onConfirmDisband={() => void handleDisbandRoom()}
        roomCode={activeRoom.roomCode}
        gameTitle="Dead Last (แผนปล้นหักหลัง)"
      />

      <DeadLastRuleGuideModal
        isOpen={isRuleGuideOpen}
        onClose={() => setIsRuleGuideOpen(false)}
      />

      <GameSceneTransition {...transitionProps} />
    </div>
  );
};
