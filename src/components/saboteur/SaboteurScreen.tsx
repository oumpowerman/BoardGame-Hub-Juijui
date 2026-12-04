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
  SabActionPayload,
  acknowledgeSaboteurRole,
  addFriendToRoomSeat,
  addPracticeTablemate,
  advanceSaboteurNextRoundOrFinish,
  cleanupHostPreviousRooms,
  createTableRoom,
  deleteTableRoom,
  detachPlayerSeatForIpadMode,
  discardSaboteurCards,
  executeSaboteurTheft,
  findRoomByCode,
  forceStartSaboteurPlaying,
  joinTableRoom,
  leaveOrCloseTableRoom,
  listenToRoom,
  listenToRoomPlayers,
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
import {
  clearActiveRoomSession,
  saveActiveRoomSession,
} from '../../utils/activeRoomPersistence';
import { SabToolType } from '../../data/saboteurCards';
import { resolveSabRoleConfig } from '../../utils/saboteurRoleConfig';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';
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
  onBackToCatalog: () => void;
  onOpenFriendModal: () => void;
  onActiveRoomChange?: (room: FirestoreRoom | null) => void;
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

export const SaboteurScreen: React.FC<SaboteurScreenProps> = ({
  currentUser,
  friends,
  pendingFriendRequestsCount,
  rooms,
  initialRoomCode = '',
  onBackToCatalog,
  onOpenFriendModal,
  onActiveRoomChange,
}) => {
  const saboteurRooms = rooms.filter((r) => r.gameId === 'saboteur');

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<FirestoreRoom | null>(null);
  const [players, setPlayers] = useState<FirestorePlayer[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickJoinCode, setQuickJoinCode] = useState<string>(initialRoomCode);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isDisbandModalOpen, setIsDisbandModalOpen] = useState<boolean>(false);
  const [isRoleGuideOpen, setIsRoleGuideOpen] = useState<boolean>(false);
  const [isIpadBoardView, setIsIpadBoardView] = useState<boolean>(false);

  const {
    transitionProps,
    isCodeInputError,
    clearCodeInputError,
    runCreateRoomTransition,
    runJoinRoomTransition,
    runLeaveRoomTransition,
    runStartGameTransition,
  } = useRoomTransition('saboteur');

  const {
    isVoiceEnabled,
    setIsVoiceEnabled,
    ttsSnapshot,
    activeSpeakerMode,
    isDesignatedSpeaker,
    testGmVoice,
    replayCurrentAnnouncement,
    toggleSpeakerMode,
  } = useSaboteurGameMaster({
    activeRoom,
    players,
    currentUid: currentUser.uid,
    isIpadBoardView,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3500);
  };

  // Auto-join from URL or initialRoomCode (including ?game=saboteur&mode=board&room=XXXX for iPad)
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
          if (found && found.gameId === 'saboteur') {
            if (isBoardMode) {
              setIsIpadBoardView(true);
              await detachPlayerSeatForIpadMode(found.id);
              await registerSaboteurIpadBoard(found.id);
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
        showToast('ห้องเกมซาโบทัว 2 ถูกปิดลงแล้ว');
        return;
      }
      setActiveRoom(roomData);
      onActiveRoomChange?.(roomData);
      saveActiveRoomSession({
        roomId: roomData.id,
        roomCode: roomData.roomCode,
        gameId: 'saboteur',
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
        createTableRoom(currentUser.accountName, 'saboteur', customName, 10)
      );
      if (created) {
        setSelectedRoomId(created.id);
        showToast(`สร้างโต๊ะซาโบทัว 2 #${created.roomCode} เรียบร้อย!`);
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
        if (found.gameId !== 'saboteur') {
          throw new Error(`โต๊ะ #${clean} ไม่ใช่ห้องเกม Saboteur 2`);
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

  const handleEnterRoomFromList = async (room: FirestoreRoom) => {
    await handleJoinByCode(room.roomCode);
  };

  const handleOpenIpadModeHere = async () => {
    if (!activeRoom) return;
    thaiGameMaster.unlockFromUserGesture();
    setIsIpadBoardView(true);
    // Only detach seat if current user is NOT host (or if host wants dedicated iPad board view, keep room alive)
    if (!isHost) {
      await detachPlayerSeatForIpadMode(activeRoom.id);
    }
    await registerSaboteurIpadBoard(activeRoom.id);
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
      const rounds: 1 | 3 = activeRoom.sabTotalRounds === 1 ? 1 : 3;
      const roleConfig = resolveSabRoleConfig(activeRoom);
      await runStartGameTransition(activeRoom.roomCode, async () => {
        await startSaboteurMatch(activeRoom.id, players, rounds, roleConfig);
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถเริ่มเกมได้'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayPath = async (
    cardId: string,
    x: number,
    y: number,
    rotated: boolean
  ) => {
    if (!activeRoom) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await playSaboteurPathTile(
        activeRoom.id,
        currentUser.uid,
        cardId,
        x,
        y,
        rotated
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถวางอุโมงค์ได้'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayAction = async (
    cardId: string,
    payload: SabActionPayload
  ): Promise<PrivateRevealInfo | undefined> => {
    if (!activeRoom) return undefined;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await playSaboteurActionCard(
        activeRoom.id,
        currentUser.uid,
        cardId,
        payload
      );
      return result.privateResult;
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถใช้การ์ดแอ็กชันได้'
      );
      return undefined;
    } finally {
      setIsLoading(false);
    }
  };

  const handleDiscardCards = async (
    cardIds: string[],
    repairTool?: SabToolType
  ) => {
    if (!activeRoom) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await discardSaboteurCards(
        activeRoom.id,
        currentUser.uid,
        cardIds,
        repairTool
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถทิ้งไพ่ได้'
      );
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
        <SaboteurIpadBoardView
          room={activeRoom}
          players={players}
          isVoiceEnabled={isVoiceEnabled}
          setIsVoiceEnabled={setIsVoiceEnabled}
          ttsSnapshot={ttsSnapshot}
          activeSpeakerMode={activeSpeakerMode}
          isDesignatedSpeaker={isDesignatedSpeaker}
          onReplayGm={replayCurrentAnnouncement}
          onToggleSpeakerMode={toggleSpeakerMode}
          onOpenRoleGuide={() => setIsRoleGuideOpen(true)}
          onExitIpadMode={() => setIsIpadBoardView(false)}
          onForceStartPlaying={
            isHost
              ? () => void forceStartSaboteurPlaying(activeRoom.id)
              : undefined
          }
          onAdvanceNextRound={
            isHost
              ? () =>
                  void advanceSaboteurNextRoundOrFinish(
                    activeRoom.id,
                    activeRoom,
                    players
                  )
              : undefined
          }
          onResetToLobby={
            isHost
              ? () => void resetSaboteurToLobby(activeRoom.id, players)
              : undefined
          }
        />
        <SaboteurRoleGuideModal
          isOpen={isRoleGuideOpen}
          onClose={() => setIsRoleGuideOpen(false)}
        />
        <GameSceneTransition {...transitionProps} />
      </>
    );
  }

  // =========================================================
  // VIEW 2: Game Hub (Create / Join Saboteur 2 Table)
  // =========================================================
  if (!activeRoom) {
    return (
      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="min-h-[40px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับหน้ารวมบอร์ดเกม
          </button>
          <button
            type="button"
            onClick={() => setIsRoleGuideOpen(true)}
            className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-600" />
            กติกา & บทบาท Saboteur 2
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
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <GameHubScreen
          variant="saboteur"
          emoji="⛏️"
          tagText="SABOTEUR 2 · GOLD MINE EXPANSION (IPAD BOARD READY)"
          title="ซาโบทัว 2 (Saboteur 2)"
          description="บอร์ดเกมขุดเหมืองหักเหลี่ยมภาคเสริม! แบ่งทีมน้ำเงิน vs ทีมเขียว พร้อมบทพิเศษ Boss, Profiteer, นักธรณีวิทยา และผู้ก่อวินาศกรรม รองรับการวาง iPad เป็นแผนที่เหมืองใหญ่กลางโต๊ะ เล่นได้ทั้งโหมดไว 1 รอบ และสะสมทอง 3 รอบ!"
          createButtonLabel="เปิดโต๊ะซาโบทัว 2 ใหม่"
          activeRoomsTitle="โต๊ะขุดเหมืองที่เปิดอยู่ในขณะนี้"
          emptyRoomsTitle="ยังไม่มีโต๊ะซาโบทัว 2 ที่เปิดอยู่"
          emptyRoomsSubtitle="กดปุ่มเปิดโต๊ะใหม่ด้านบน เลือก 1 รอบ หรือ 3 รอบ แล้วสแกน QR เชื่อม iPad กลางโต๊ะได้เลย!"
          rooms={saboteurRooms}
          phaseLabels={SAB_PHASE_LABELS}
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
          onSelectAndJoinRoom={(r) => void handleEnterRoomFromList(r)}
          onDeleteRoom={async (roomId, e) => {
            e.stopPropagation();
            await deleteTableRoom(roomId);
          }}
          onOpenFriendModal={onOpenFriendModal}
        />

        <SaboteurRoleGuideModal
          isOpen={isRoleGuideOpen}
          onClose={() => setIsRoleGuideOpen(false)}
        />
        <GameSceneTransition {...transitionProps} />
      </div>
    );
  }

  // =========================================================
  // VIEW 3: Active Room (Lobby / Role Deal / Playing / Round End / Game Over)
  // =========================================================
  const needsAudioUnlock =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status === 'needs_unlock';

  return (
    <div className="min-h-dvh bg-[#120e0c] text-stone-100">
      {/* Slim Room Top Bar */}
      <header className="sticky top-0 z-20 h-14 px-3 sm:px-5 bg-[#1a1411]/95 backdrop-blur border-b border-amber-900/40 flex items-center justify-between gap-2 overflow-x-clip">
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
            className="h-9 px-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
            aria-label="ออกจากห้อง"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">ออกห้อง</span>
          </button>

          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-black text-amber-300 truncate">
              ⛏️ ซาโบทัว 2 · #{activeRoom.roomCode}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeRoom.status !== 'lobby' && (
            <button
              type="button"
              onClick={handleOpenIpadModeHere}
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
            className="h-9 w-9 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 flex items-center justify-center cursor-pointer"
            title="ฟังเสียงประกาศ GM ซ้ำ"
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
                : 'bg-stone-800 border-stone-700 text-stone-400'
            }`}
            title={isVoiceEnabled ? 'ปิดเสียง GM' : 'เปิดเสียง GM'}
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
            onClick={() => setIsRoleGuideOpen(true)}
            className="h-9 w-9 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center justify-center cursor-pointer"
            title="คู่มือกติกาและบทบาท"
            aria-label="คู่มือกติกาและบทบาท"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          {isHost ? (
            <button
              type="button"
              onClick={() => setIsDisbandModalOpen(true)}
              className="h-9 w-9 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-300 flex items-center justify-center cursor-pointer"
              title="ยุบโต๊ะเกม"
              aria-label="ยุบโต๊ะเกม"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleLeaveOrClose()}
              className="h-9 w-9 rounded-xl bg-stone-800 hover:bg-rose-900 text-stone-300 flex items-center justify-center cursor-pointer"
              title="ลุกจากโต๊ะ"
              aria-label="ลุกจากโต๊ะ"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Auto-Unlock Audio Banner */}
      {needsAudioUnlock && (
        <button
          type="button"
          onClick={replayCurrentAnnouncement}
          className="w-full py-2 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          แตะแถบนี้เพื่อเปิดเสียงพากย์ GM ภาษาไทยและเอฟเฟกต์เหมือง
        </button>
      )}

      {/* Main Content Container */}
      <main className="max-w-4xl mx-auto px-3 sm:px-5 py-4 space-y-3 min-w-0">
        {/* Toast & Error Alerts */}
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
                aria-label="ปิดข้อความผิดพลาด"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Phase Router */}
        {activeRoom.status === 'lobby' && (
          <SaboteurLobby
            room={activeRoom}
            players={players}
            currentUser={currentUser}
            friends={friends}
            isLoading={isLoading}
            activeSpeakerMode={activeSpeakerMode}
            onUpdateTotalRounds={(rounds) =>
              void updateSaboteurLobbySettings(activeRoom.id, {
                totalRounds: rounds,
              })
            }
            onUpdateSpecialRoles={(patch) =>
              void updateSaboteurLobbySettings(activeRoom.id, patch)
            }
            onAddBot={() => void addPracticeTablemate(activeRoom.id)}
            onRemovePlayer={(pid) => void removePlayer(activeRoom.id, pid)}
            onStartGame={() => void handleStartGame()}
            onOpenShareModal={() => setIsShareModalOpen(true)}
            onOpenRoleGuide={() => setIsRoleGuideOpen(true)}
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
              showToast(`ดึง "${friend.accountName}" เข้ามานั่งที่โต๊ะแล้ว!`);
            }}
          />
        )}

        {activeRoom.status === 'saboteur_role_deal' && (
          <SaboteurRoleDealView
            room={activeRoom}
            players={players}
            myPlayer={myPlayer}
            isHost={isHost}
            onAcknowledgeRole={() =>
              void acknowledgeSaboteurRole(activeRoom.id, currentUser.uid)
            }
            onForceStartPlaying={() =>
              void forceStartSaboteurPlaying(activeRoom.id)
            }
          />
        )}

        {activeRoom.status === 'saboteur_playing' && (
          <SaboteurMobileController
            room={activeRoom}
            players={players}
            myPlayer={myPlayer}
            isBusy={isLoading}
            onPlayPath={handlePlayPath}
            onPlayAction={handlePlayAction}
            onDiscardCards={handleDiscardCards}
          />
        )}

        {activeRoom.status === 'saboteur_round_end' && (
          <SaboteurRoundEndView
            room={activeRoom}
            players={players}
            currentUid={currentUser.uid}
            isHost={isHost}
            onExecuteTheft={(victimId) =>
              void executeSaboteurTheft(
                activeRoom.id,
                currentUser.uid,
                victimId
              )
            }
            onAdvanceNextRound={() =>
              void advanceSaboteurNextRoundOrFinish(
                activeRoom.id,
                activeRoom,
                players
              )
            }
          />
        )}

        {activeRoom.status === 'saboteur_game_over' && (
          <SaboteurGameOverView
            room={activeRoom}
            players={players}
            isHost={isHost}
            onPlayAgain={() => void resetSaboteurToLobby(activeRoom.id, players)}
          />
        )}
      </main>

      {/* Modals */}
      <ShareRoomModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        roomId={activeRoom.id}
        roomCode={activeRoom.roomCode}
        roomName={activeRoom.roomName || 'โต๊ะซาโบทัว 2'}
      />

      <DisbandRoomConfirmModal
        isOpen={isDisbandModalOpen}
        onClose={() => setIsDisbandModalOpen(false)}
        onConfirmDisband={() => void handleDisbandRoom()}
        roomCode={activeRoom.roomCode}
        gameTitle="ซาโบทัว 2 (Saboteur 2)"
      />

      <SaboteurRoleGuideModal
        isOpen={isRoleGuideOpen}
        onClose={() => setIsRoleGuideOpen(false)}
      />

      <GameSceneTransition {...transitionProps} />
    </div>
  );
};
