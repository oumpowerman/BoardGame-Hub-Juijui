import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  LogOut,
  Tablet,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { GameHubScreen } from './GameHubScreen';
import { ShareRoomModal } from './ShareRoomModal';
import { DisbandRoomConfirmModal } from './DisbandRoomConfirmModal';
import { TabletopAudioControlBar } from './TabletopAudioControlBar';
import { IpadFullscreenViewport } from './IpadFullscreenViewport';
import { LobbyHostPackageCapacityBanner } from './LobbyHostPackageCapacityBanner';
import { GameSceneTransition } from '../transitions/GameSceneTransition';
import { useRoomTransition } from '../../hooks/useRoomTransition';
import {
  FirestorePlayer,
  FirestoreRoom,
  GamePhase,
  cleanupHostPreviousRooms,
  createTableRoom,
  deleteTableRoom,
  detachPlayerSeatForIpadMode,
  findRoomByCode,
  findRoomByIdOrCode,
  joinTableRoom,
  leaveOrCloseTableRoom,
  listenToRoom,
  listenToRoomPlayers,
} from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import {
  clearActiveRoomSession,
  getActiveRoomSession,
  saveActiveRoomSession,
} from '../../utils/activeRoomPersistence';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';
import { TabletopAudioOrchestratorState } from '../../hooks/useTabletopAudioOrchestrator';
import { getPluginBySlug } from '../../config/gameRegistry';
import {
  TabletopGameSlug,
  TabletopShellThemeVariant,
  resolveShellThemeTokens,
} from './TabletopShellThemes';

export interface TabletopHubConfig {
  emoji: string;
  tagText: string;
  title: string;
  description: string;
  createButtonLabel: string;
  activeRoomsTitle: string;
  emptyRoomsTitle: string;
  emptyRoomsSubtitle: string;
  guideButtonLabel: string;
  phaseLabels: Partial<Record<GamePhase, { label: string; color: string }>>;
}

export interface TabletopActiveRoomRenderContext {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  myPlayer: FirestorePlayer | undefined;
  isHost: boolean;
  isLoading: boolean;
  audio: TabletopAudioOrchestratorState;
  showToast: (message: string) => void;
  setErrorMessage: (message: string | null) => void;
  runAction: (fn: () => Promise<void>, fallbackError: string) => Promise<void>;
  runStartGameWithTransition: (startFn: () => Promise<void>) => Promise<void>;
  openShareModal: () => void;
  openGuideModal: () => void;
  openIpadModeHere: () => Promise<void>;
}

export interface TabletopIpadBoardRenderContext {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  isHost: boolean;
  isLoading: boolean;
  audio: TabletopAudioOrchestratorState;
  runAction: (fn: () => Promise<void>, fallbackError: string) => Promise<void>;
  exitIpadMode: () => void;
  openGuideModal: () => void;
}

export interface TabletopGameShellProps {
  themeVariant: TabletopShellThemeVariant;
  gameSlug: TabletopGameSlug;
  gameDisplayTitle: string;
  headerTitlePrefix: string;
  defaultShareRoomName: string;
  audioUnlockBannerText: string;
  roomClosedToastText: string;
  roomCreatedToastPrefix: string;
  wrongGameErrorText: (code: string) => string;
  maxPlayersOnCreate: number;
  currentUser: UserProfile;
  friends: UserProfile[];
  rooms: FirestoreRoom[];
  initialRoomCode?: string;
  initialBoardMode?: boolean;
  detachHostOnIpadMode?: boolean;
  hubConfig: TabletopHubConfig;
  /** Controlled room & player state lifted to parent so game-specific hooks (bot AI, countdowns, audio orchestrator) can observe live state */
  activeRoom: FirestoreRoom | null;
  setActiveRoom: React.Dispatch<React.SetStateAction<FirestoreRoom | null>>;
  players: FirestorePlayer[];
  setPlayers: React.Dispatch<React.SetStateAction<FirestorePlayer[]>>;
  isIpadBoardView: boolean;
  setIsIpadBoardView: React.Dispatch<React.SetStateAction<boolean>>;
  audio: TabletopAudioOrchestratorState;
  onRegisterIpadBoard: (roomId: string) => Promise<void>;
  onBackToCatalog: () => void;
  onOpenFriendModal: () => void;
  onActiveRoomChange?: (room: FirestoreRoom | null) => void;
  onIpadBoardModeChange?: (isIpadBoard: boolean) => void;
  renderIpadBoardView: (
    ctx: TabletopIpadBoardRenderContext
  ) => React.ReactNode;
  renderActiveRoomContent: (
    ctx: TabletopActiveRoomRenderContext
  ) => React.ReactNode;
  renderGuideModal: (props: {
    isOpen: boolean;
    onClose: () => void;
  }) => React.ReactNode;
}

export const TabletopGameShell: React.FC<TabletopGameShellProps> = ({
  themeVariant,
  gameSlug,
  gameDisplayTitle,
  headerTitlePrefix,
  defaultShareRoomName,
  audioUnlockBannerText,
  roomClosedToastText,
  roomCreatedToastPrefix,
  wrongGameErrorText,
  maxPlayersOnCreate,
  currentUser,
  friends,
  rooms,
  initialRoomCode = '',
  initialBoardMode = false,
  detachHostOnIpadMode = false,
  hubConfig,
  activeRoom,
  setActiveRoom,
  players,
  setPlayers,
  isIpadBoardView,
  setIsIpadBoardView,
  audio,
  onRegisterIpadBoard,
  onBackToCatalog,
  onOpenFriendModal,
  onActiveRoomChange,
  onIpadBoardModeChange,
  renderIpadBoardView,
  renderActiveRoomContent,
  renderGuideModal,
}) => {
  const gameRooms = rooms.filter((r) => r.gameId === gameSlug);
  const pluginConfig = getPluginBySlug(gameSlug);
  const supportsIpadBoard = Boolean(pluginConfig?.supportsIpadBoard);
  const tokens = resolveShellThemeTokens(
    themeVariant,
    pluginConfig?.shellTheme
  );

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickJoinCode, setQuickJoinCode] = useState<string>(initialRoomCode);
  const [fullRoomFallbackCode, setFullRoomFallbackCode] = useState<
    string | null
  >(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isDisbandModalOpen, setIsDisbandModalOpen] = useState<boolean>(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState<boolean>(false);

  const {
    transitionProps,
    isCodeInputError,
    clearCodeInputError,
    runCreateRoomTransition,
    runJoinRoomTransition,
    runLeaveRoomTransition,
    runStartGameTransition,
  } = useRoomTransition(gameSlug);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Notify App when entering/exiting iPad Central Board mode so global listeners pause on iPad
  useEffect(() => {
    onIpadBoardModeChange?.(isIpadBoardView);
    return () => {
      onIpadBoardModeChange?.(false);
    };
  }, [isIpadBoardView, onIpadBoardModeChange]);

  // Auto-join from URL (?game=...&mode=board&room=XXXX for iPad) or initialRoomCode / initialRoomId
  useEffect(() => {
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : null;
    const roomFromUrl = params?.get('room') || params?.get('code') || '';
    const targetCode = (initialRoomCode || roomFromUrl).trim();
    const savedSession = getActiveRoomSession();
    const isSavedBoardForTarget =
      Boolean(savedSession?.isIpadBoard) &&
      savedSession?.gameId === gameSlug &&
      (!targetCode ||
        savedSession.roomCode === targetCode.toUpperCase() ||
        savedSession.roomId === targetCode);
    const isBoardMode =
      supportsIpadBoard &&
      (params?.get('mode') === 'board' ||
        initialBoardMode ||
        isSavedBoardForTarget);

    if (isBoardMode) {
      setIsIpadBoardView(true);
    }

    if (targetCode && !selectedRoomId) {
      if (targetCode.length === 4) {
        setQuickJoinCode(targetCode);
      }
      void (async () => {
        try {
          const foundInList = rooms.find(
            (r) =>
              r.id === targetCode ||
              (targetCode.length === 4 && r.roomCode === targetCode.toUpperCase())
          );
          const found =
            foundInList ||
            (await findRoomByIdOrCode(
              targetCode,
              params?.get('code') || undefined
            ));
          if (found && found.gameId === gameSlug) {
            if (isBoardMode) {
              setIsIpadBoardView(true);
              await detachPlayerSeatForIpadMode(found.id);
              await onRegisterIpadBoard(found.id);
              saveActiveRoomSession({
                roomId: found.id,
                roomCode: found.roomCode,
                gameId: gameSlug,
                isIpadBoard: true,
              });
              setSelectedRoomId(found.id);
              showToast(`เชื่อมต่อจอกลาง iPad กับโต๊ะ #${found.roomCode} สำเร็จ!`);
            } else {
              await joinTableRoom(
                found.id,
                currentUser.accountName,
                currentUser.avatarUrl
              );
              setSelectedRoomId(found.id);
            }
          }
        } catch (err) {
          if (err instanceof Error && err.message) {
            setErrorMessage(err.message);
            if (err.name === 'RoomCapacityGateError' && supportsIpadBoard) {
              setFullRoomFallbackCode(
                params?.get('code')?.trim().toUpperCase() || targetCode
              );
            }
          }
        }
      })();
    }
  }, [
    initialRoomCode,
    initialBoardMode,
    currentUser.uid,
    currentUser.accountName,
    currentUser.avatarUrl,
    selectedRoomId,
    gameSlug,
    rooms,
    supportsIpadBoard,
    onRegisterIpadBoard,
    setIsIpadBoardView,
    showToast,
  ]);

  // Real-time Firestore room & players subscriptions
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
        showToast(roomClosedToastText);
        return;
      }
      setActiveRoom(roomData);
      onActiveRoomChange?.(roomData);
      saveActiveRoomSession({
        roomId: roomData.id,
        roomCode: roomData.roomCode,
        gameId: gameSlug,
        isIpadBoard: isIpadBoardView,
      });
    });

    const unsubPlayers = listenToRoomPlayers(selectedRoomId, (list) => {
      setPlayers(list);
    });

    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [
    selectedRoomId,
    gameSlug,
    isIpadBoardView,
    roomClosedToastText,
    onActiveRoomChange,
    setActiveRoom,
    setIsIpadBoardView,
    setPlayers,
    showToast,
  ]);

  const myPlayer = players.find((p) => p.id === currentUser.uid);
  const isHost = activeRoom?.hostId === currentUser.uid;

  const handleCreateRoom = async (customName?: string) => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const created = await runCreateRoomTransition(async () =>
        createTableRoom(
          currentUser.accountName,
          gameSlug,
          customName,
          maxPlayersOnCreate
        )
      );
      if (created) {
        setSelectedRoomId(created.id);
        showToast(`${roomCreatedToastPrefix} #${created.roomCode} เรียบร้อย!`);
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
    setFullRoomFallbackCode(null);
    setIsLoading(true);
    try {
      const joined = await runJoinRoomTransition(clean, async () => {
        const found = await findRoomByCode(clean);
        if (!found) {
          throw new Error(`ไม่พบโต๊ะรหัส #${clean}`);
        }
        if (found.gameId !== gameSlug) {
          throw new Error(wrongGameErrorText(clean));
        }
        await joinTableRoom(
          found.id,
          currentUser.accountName,
          currentUser.avatarUrl
        );
        return found;
      });
      if (joined) {
        setSelectedRoomId(joined.id);
      }
    } catch (err) {
      if (
        err instanceof Error &&
        err.name === 'RoomCapacityGateError' &&
        supportsIpadBoard
      ) {
        setFullRoomFallbackCode(clean);
      }
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมโต๊ะได้'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Dedicated iPad Central Board Join — NEVER calls joinTableRoom, NEVER counts as a player seat, works even when table is 8/8 full!
  const handleJoinAsIpadBoard = async (codeOrRoomId: string) => {
    const clean = codeOrRoomId.trim();
    if (!clean) {
      setErrorMessage('กรุณากรอกรหัสโต๊ะ 4 หลัก');
      return;
    }
    setErrorMessage(null);
    setFullRoomFallbackCode(null);
    setIsLoading(true);
    thaiGameMaster.unlockFromUserGesture();
    try {
      const displayCode = clean.length === 4 ? clean.toUpperCase() : clean;
      const joined = await runJoinRoomTransition(displayCode, async () => {
        const found = await findRoomByIdOrCode(clean, clean.length === 4 ? displayCode : undefined);
        if (!found) {
          throw new Error(`ไม่พบโต๊ะรหัส #${displayCode}`);
        }
        if (found.gameId !== gameSlug) {
          throw new Error(wrongGameErrorText(found.roomCode || displayCode));
        }
        await detachPlayerSeatForIpadMode(found.id);
        await onRegisterIpadBoard(found.id);
        return found;
      });
      if (joined) {
        setIsIpadBoardView(true);
        saveActiveRoomSession({
          roomId: joined.id,
          roomCode: joined.roomCode,
          gameId: gameSlug,
          isIpadBoard: true,
        });
        setSelectedRoomId(joined.id);
        showToast(
          `เชื่อมต่อจอกลาง iPad กับโต๊ะ #${joined.roomCode} สำเร็จ! (ไม่นับเป็นที่นั่งผู้เล่น)`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเชื่อมต่อเป็นจอกลาง iPad ได้'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenIpadModeHere = useCallback(async () => {
    if (!activeRoom) return;
    thaiGameMaster.unlockFromUserGesture();
    setIsIpadBoardView(true);
    if (!isHost || detachHostOnIpadMode) {
      await detachPlayerSeatForIpadMode(activeRoom.id);
    }
    await onRegisterIpadBoard(activeRoom.id);
    showToast('สลับเป็นโหมดจอกลาง iPad แล้ว');
  }, [
    activeRoom,
    isHost,
    detachHostOnIpadMode,
    onRegisterIpadBoard,
    setIsIpadBoardView,
    showToast,
  ]);

  const handleLeaveOrClose = async () => {
    if (!activeRoom) return;
    thaiGameMaster.cancel();
    await runLeaveRoomTransition(activeRoom.roomCode, async () => {
      if (!(isIpadBoardView && !isHost)) {
        await leaveOrCloseTableRoom(activeRoom.id, activeRoom.hostId);
      }
      clearActiveRoomSession();
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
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

  const runAction = useCallback(
    async (fn: () => Promise<void>, fallbackError: string) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        await fn();
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : fallbackError);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const runStartGameWithTransition = useCallback(
    async (startFn: () => Promise<void>) => {
      if (!activeRoom) return;
      thaiGameMaster.unlockFromUserGesture();
      setIsLoading(true);
      setErrorMessage(null);
      try {
        await runStartGameTransition(activeRoom.roomCode, startFn);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'ไม่สามารถเริ่มเกมได้'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [activeRoom, runStartGameTransition]
  );

  // =========================================================
  // VIEW 1: Dedicated iPad Central Tabletop Board View
  // =========================================================
  if (activeRoom && isIpadBoardView && activeRoom.status !== 'lobby') {
    return (
      <IpadFullscreenViewport>
        {renderIpadBoardView({
          room: activeRoom,
          players,
          isHost,
          isLoading,
          audio,
          runAction,
          exitIpadMode: () => setIsIpadBoardView(false),
          openGuideModal: () => setIsGuideModalOpen(true),
        })}
        {renderGuideModal({
          isOpen: isGuideModalOpen,
          onClose: () => setIsGuideModalOpen(false),
        })}
        <GameSceneTransition {...transitionProps} />
      </IpadFullscreenViewport>
    );
  }

  // =========================================================
  // VIEW 2: Game Hub (Create / Join Table)
  // =========================================================
  if (!activeRoom) {
    return (
      <div className="w-full max-w-4xl mx-auto min-w-0 box-border px-4 sm:px-6 py-4 sm:py-6 space-y-3">
        <div className="w-full max-w-2xl mx-auto flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="min-h-[42px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>กลับหน้ารวมบอร์ดเกม</span>
          </button>
          <button
            type="button"
            onClick={() => setIsGuideModalOpen(true)}
            className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer min-w-0 max-w-[54%] sm:max-w-none"
          >
            <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">{hubConfig.guideButtonLabel}</span>
          </button>
        </div>

        {errorMessage && (
          <div className="w-full max-w-2xl mx-auto p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="break-words">{errorMessage}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setFullRoomFallbackCode(null);
                }}
                className="p-1 cursor-pointer shrink-0"
                aria-label="ปิดข้อผิดพลาด"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {supportsIpadBoard && fullRoomFallbackCode && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void handleJoinAsIpadBoard(fullRoomFallbackCode)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-200 font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <Tablet className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  กำลังใช้ iPad อยู่ใช่ไหม? กดที่นี่เพื่อเข้าเป็นจอกลางแทน (ไม่นับที่นั่งผู้เล่น)
                </span>
              </button>
            )}
          </div>
        )}

        <GameHubScreen
          variant={gameSlug}
          emoji={hubConfig.emoji}
          tagText={hubConfig.tagText}
          title={hubConfig.title}
          description={hubConfig.description}
          createButtonLabel={hubConfig.createButtonLabel}
          activeRoomsTitle={hubConfig.activeRoomsTitle}
          emptyRoomsTitle={hubConfig.emptyRoomsTitle}
          emptyRoomsSubtitle={hubConfig.emptyRoomsSubtitle}
          rooms={gameRooms}
          phaseLabels={hubConfig.phaseLabels}
          currentUid={currentUser.uid}
          friends={friends}
          quickJoinCode={quickJoinCode}
          isLoading={isLoading}
          isCodeInputError={isCodeInputError}
          supportsIpadBoard={supportsIpadBoard}
          onQuickJoinCodeChange={(v) => {
            setQuickJoinCode(v);
            clearCodeInputError();
            setErrorMessage(null);
            setFullRoomFallbackCode(null);
          }}
          onCreateRoom={() => void handleCreateRoom()}
          onJoinByCode={(code) => void handleJoinByCode(code)}
          onJoinAsIpadBoard={
            supportsIpadBoard
              ? (code) => void handleJoinAsIpadBoard(code)
              : undefined
          }
          onSelectAndJoinRoom={(r) => void handleJoinByCode(r.roomCode)}
          onDeleteRoom={async (roomId, e) => {
            e.stopPropagation();
            await deleteTableRoom(roomId);
          }}
          onOpenFriendModal={onOpenFriendModal}
        />

        {renderGuideModal({
          isOpen: isGuideModalOpen,
          onClose: () => setIsGuideModalOpen(false),
        })}
        <GameSceneTransition {...transitionProps} />
      </div>
    );
  }

  // =========================================================
  // VIEW 3: Active Room Shell (Lobby & Active Phases)
  // =========================================================
  const needsAudioUnlock =
    audio.isDesignatedSpeaker &&
    audio.isVoiceEnabled &&
    audio.ttsSnapshot.status === 'needs_unlock';

  return (
    <div className={`min-h-dvh ${tokens.rootBg}`}>
      {/* Slim Room Top Bar with Separate GM Voice & SFX Switches */}
      <header
        className={`sticky top-0 z-20 h-14 px-2.5 sm:px-5 backdrop-blur border-b flex items-center justify-between gap-1.5 sm:gap-2 overflow-x-clip ${tokens.headerBg}`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              if (isHost) {
                setIsDisbandModalOpen(true);
              } else {
                void handleLeaveOrClose();
              }
            }}
            className={`h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0 ${tokens.headerButton}`}
            aria-label="ออกจากห้อง"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">ออกห้อง</span>
          </button>

          <div
            className={`min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-1.5 ${tokens.titleAccent}`}
          >
            <span className="text-[12px] sm:text-sm font-black leading-tight whitespace-nowrap truncate">
              {headerTitlePrefix}
            </span>
            <span
              className="hidden sm:inline opacity-45 shrink-0"
              aria-hidden="true"
            >
              ·
            </span>
            <span className="text-[11px] sm:text-sm font-mono font-extrabold leading-tight opacity-85 shrink-0 tabular-nums whitespace-nowrap">
              #{activeRoom.roomCode}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {supportsIpadBoard && activeRoom.status !== 'lobby' && (
            <button
              type="button"
              onClick={() => void handleOpenIpadModeHere()}
              className={`h-8 px-2 sm:h-9 sm:px-2.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap ${tokens.ipadHeaderButton}`}
              title="เปิดโหมดจอกลาง iPad เต็มจอ"
            >
              <Tablet className="w-3.5 h-3.5" />
              <span className="hidden md:inline">จอกลาง iPad</span>
            </button>
          )}

          <TabletopAudioControlBar
            tone={tokens.audioBarTone}
            isVoiceEnabled={audio.isVoiceEnabled}
            onToggleVoice={() => audio.setIsVoiceEnabled(!audio.isVoiceEnabled)}
            isSfxEnabled={audio.isSfxEnabled}
            onToggleSfx={() => audio.setIsSfxEnabled(!audio.isSfxEnabled)}
            onReplayGm={audio.replayCurrentAnnouncement}
          />

          <button
            type="button"
            onClick={() => setIsGuideModalOpen(true)}
            className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${tokens.headerButton}`}
            title="คู่มือกติกาและบทบาท"
            aria-label="คู่มือกติกาและบทบาท"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          {isHost ? (
            <button
              type="button"
              onClick={() => setIsDisbandModalOpen(true)}
              className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${tokens.disbandButton}`}
              title="ยุบโต๊ะเกม"
              aria-label="ยุบโต๊ะเกม"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleLeaveOrClose()}
              className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl hover:bg-rose-500/20 flex items-center justify-center cursor-pointer shrink-0 ${tokens.headerButton}`}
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
          onClick={audio.replayCurrentAnnouncement}
          className={`w-full py-2 px-4 bg-amber-500 hover:bg-amber-400 text-xs font-black flex items-center justify-center gap-2 cursor-pointer ${tokens.unlockBannerText}`}
        >
          <Volume2 className="w-4 h-4" />
          {audioUnlockBannerText}
        </button>
      )}

      {/* Main Content Container */}
      <main className="w-full max-w-4xl mx-auto box-border px-3 sm:px-5 py-4 space-y-3 min-w-0">
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`p-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 ${tokens.toastBanner}`}
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${tokens.toastIcon}`} />
                {toastMessage}
              </span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className={`p-1 cursor-pointer ${tokens.toastClose}`}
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
              className={`p-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 ${tokens.errorBanner}`}
            >
              <span className="flex items-center gap-2">
                <AlertCircle className={`w-4 h-4 shrink-0 ${tokens.errorIcon}`} />
                {errorMessage}
              </span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className={`p-1 cursor-pointer ${tokens.errorClose}`}
                aria-label="ปิดข้อความผิดพลาด"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {activeRoom.status === 'lobby' && (
          <LobbyHostPackageCapacityBanner
            room={activeRoom}
            playersCount={players.length}
            gameRuleMaxPlayers={maxPlayersOnCreate}
            isHost={isHost}
            currentUser={currentUser}
            onRoomCapacityExpanded={(msg) => showToast(msg)}
          />
        )}

        {renderActiveRoomContent({
          room: activeRoom,
          players,
          myPlayer,
          isHost,
          isLoading,
          audio,
          showToast,
          setErrorMessage,
          runAction,
          runStartGameWithTransition,
          openShareModal: () => setIsShareModalOpen(true),
          openGuideModal: () => setIsGuideModalOpen(true),
          openIpadModeHere: handleOpenIpadModeHere,
        })}
      </main>

      {/* Shared Modals */}
      <ShareRoomModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        roomId={activeRoom.id}
        roomCode={activeRoom.roomCode}
        roomName={activeRoom.roomName || defaultShareRoomName}
        gameSlug={gameSlug}
      />

      <DisbandRoomConfirmModal
        isOpen={isDisbandModalOpen}
        onClose={() => setIsDisbandModalOpen(false)}
        onConfirmDisband={() => void handleDisbandRoom()}
        roomCode={activeRoom.roomCode}
        gameTitle={gameDisplayTitle}
      />

      {renderGuideModal({
        isOpen: isGuideModalOpen,
        onClose: () => setIsGuideModalOpen(false),
      })}

      <GameSceneTransition {...transitionProps} />
    </div>
  );
};
