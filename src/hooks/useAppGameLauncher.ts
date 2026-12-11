import { useEffect, useRef, useState } from 'react';
import { ActiveSection } from '../components/Navbar';
import { TransitionGameVariant } from '../components/transitions/GameSceneTransition';
import {
  GAME_REGISTRY_BY_SLUG,
  PlayableGameSlug,
  isPlayableGameSlug,
} from '../config/gameRegistry';
import type { FirestoreRoom } from '../firebase/table/types';
import { findRoomByIdOrCode } from '../firebase/table/roomLifecycleService';
import {
  RoomInviteDoc,
  UserProfile,
  dismissRoomInvite,
} from '../firebase/userService';
import {
  CommercialConfigDoc,
  isSuperAdminUser,
} from '../firebase/commercialService';
import {
  getMinimumUnlockTierForGame,
  isGameUnlockedForUser,
} from '../utils/packageEntitlement';
import {
  clearActiveRoomSession,
  getActiveRoomSession,
} from '../utils/activeRoomPersistence';
import type { LockedGameUpgradeContext } from '../components/admin/PackageSeatManagerModal';

export interface SceneTransitionState {
  isVisible: boolean;
  direction: 'enter' | 'exit';
  gameVariant: TransitionGameVariant;
  roomCode?: string;
}

interface UseAppGameLauncherParams {
  currentUser: UserProfile | null;
  commercialConfig: CommercialConfigDoc;
  firestoreRooms: FirestoreRoom[];
  navigateToSection: (section: ActiveSection) => void;
  setActiveCheeseRoom: (room: FirestoreRoom | null) => void;
  setIsIpadBoardActive: (active: boolean) => void;
  onOpenLockedGameModal: (context: LockedGameUpgradeContext) => void;
  onCloseModalsBeforeRoomJoin: () => void;
  showLiveNotification: (text: string) => void;
}

export function useAppGameLauncher({
  currentUser,
  commercialConfig,
  firestoreRooms,
  navigateToSection,
  setActiveCheeseRoom,
  setIsIpadBoardActive,
  onOpenLockedGameModal,
  onCloseModalsBeforeRoomJoin,
  showLiveNotification,
}: UseAppGameLauncherParams) {
  const [hasGuestRoomPass, setHasGuestRoomPass] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('room') || params.get('code'));
    }
    return false;
  });
  const [initialRoomCode, setInitialRoomCode] = useState<string>('');
  const [initialBoardMode, setInitialBoardMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'board';
  });
  const [sceneTransition, setSceneTransition] = useState<SceneTransitionState>({
    isVisible: false,
    direction: 'enter',
    gameVariant: 'cheese-thief',
  });
  const transitionTimerRef = useRef<number | null>(null);

  // Unified Registry-Driven Game Launcher with Matching Scene Transition
  const handleEnterGame = (
    slug: PlayableGameSlug,
    roomCode?: string,
    asIpadBoard: boolean = false
  ) => {
    const plugin = GAME_REGISTRY_BY_SLUG[slug];
    if (!plugin) return;

    // Host entitlement gate: direct entry without a friend's roomCode requires tier unlock
    if (!roomCode && currentUser) {
      const adminFlag = isSuperAdminUser(currentUser, commercialConfig);
      if (
        !isGameUnlockedForUser(slug, currentUser, commercialConfig, adminFlag)
      ) {
        const minTier = getMinimumUnlockTierForGame(slug, commercialConfig);
        onOpenLockedGameModal({
          gameTitle: plugin.navTitle,
          requiredTierName: minTier ? minTier.name : 'Pro',
        });
        return;
      }
    }

    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }
    const effectiveBoardMode = Boolean(asIpadBoard && plugin.supportsIpadBoard);
    setInitialRoomCode(roomCode || '');
    setInitialBoardMode(effectiveBoardMode);
    if (effectiveBoardMode) {
      setIsIpadBoardActive(true);
    }
    setSceneTransition({
      isVisible: true,
      direction: 'enter',
      gameVariant: slug,
      roomCode,
    });

    // Switch screen at 260ms when curtain is 100% opaque, without scroll jitter
    window.setTimeout(() => {
      navigateToSection(plugin.sectionId);
      window.scrollTo(0, 0);
    }, 260);

    transitionTimerRef.current = window.setTimeout(() => {
      setSceneTransition((prev) => ({ ...prev, isVisible: false }));
    }, 620);
  };

  // Resolve any room by 4-digit code or room ID, discover its true gameId, and enter directly (Host-Entitlement Model)
  const resolveAndEnterRoomByCodeOrId = async (
    roomOrCode: string,
    explicitGameSlug?: string | null,
    fallbackCode?: string | null,
    asIpadBoard: boolean = false
  ): Promise<void> => {
    const cleanPrimary = (roomOrCode || '').trim();
    const cleanFallback = (fallbackCode || '').trim();
    if (!cleanPrimary && !cleanFallback) return;

    const localMatch = firestoreRooms.find(
      (r) =>
        r.id === cleanPrimary ||
        r.roomCode === cleanPrimary.toUpperCase() ||
        (cleanFallback && r.roomCode === cleanFallback.toUpperCase())
    );

    const matchedRoom =
      localMatch ||
      (await findRoomByIdOrCode(cleanPrimary, cleanFallback || undefined));

    if (matchedRoom && isPlayableGameSlug(matchedRoom.gameId)) {
      const targetSlug = matchedRoom.gameId;
      const plugin = GAME_REGISTRY_BY_SLUG[targetSlug];
      if (asIpadBoard && !plugin.supportsIpadBoard) {
        const noBoardMsg = `เกม ${plugin.navTitle} ไม่มีโหมดจอกลาง iPad แยก (เล่นบนมือถือได้เลย)`;
        showLiveNotification(`ℹ️ ${noBoardMsg}`);
        throw new Error(noBoardMsg);
      }
      const launchCode = plugin.reconnectUseRoomId
        ? matchedRoom.id
        : matchedRoom.roomCode;
      setHasGuestRoomPass(true);
      onCloseModalsBeforeRoomJoin();
      handleEnterGame(targetSlug, launchCode, asIpadBoard);
      return;
    }

    if (isPlayableGameSlug(explicitGameSlug)) {
      const plugin = GAME_REGISTRY_BY_SLUG[explicitGameSlug];
      if (asIpadBoard && !plugin.supportsIpadBoard) {
        const noBoardMsg = `เกม ${plugin.navTitle} ไม่มีโหมดจอกลาง iPad แยก`;
        showLiveNotification(`ℹ️ ${noBoardMsg}`);
        throw new Error(noBoardMsg);
      }
      setHasGuestRoomPass(true);
      onCloseModalsBeforeRoomJoin();
      handleEnterGame(
        explicitGameSlug,
        cleanFallback || cleanPrimary,
        asIpadBoard
      );
      return;
    }

    const displayCode = cleanFallback || cleanPrimary;
    const notFoundMsg = `ไม่พบโต๊ะรหัส #${displayCode} หรือโฮสต์ได้ปิดโต๊ะไปแล้ว`;
    showLiveNotification(`⚠️ ${notFoundMsg}`);
    throw new Error(notFoundMsg);
  };

  const handleJoinRoomByCodeFromHub = async (code: string): Promise<void> => {
    await resolveAndEnterRoomByCodeOrId(code, null, code, false);
  };

  const handleJoinRoomAsIpadBoardFromHub = async (
    code: string
  ): Promise<void> => {
    await resolveAndEnterRoomByCodeOrId(code, null, code, true);
  };

  const handleAcceptRoomInvite = async (
    invite: RoomInviteDoc
  ): Promise<void> => {
    try {
      await resolveAndEnterRoomByCodeOrId(
        invite.roomId,
        invite.gameId,
        invite.roomCode
      );
      void dismissRoomInvite(invite.id).catch(() => {});
    } catch {
      void dismissRoomInvite(invite.id).catch(() => {});
    }
  };

  const handleDismissRoomInvite = async (inviteId: string): Promise<void> => {
    try {
      await dismissRoomInvite(inviteId);
    } catch {
      // Ignore dismiss error
    }
  };

  // Check URL query parameters (?game=...&room=...&code=...&mode=board) to auto-join friends or iPad board into the exact game
  const hasHandledUrlJoinRef = useRef<boolean>(false);
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !currentUser ||
      hasHandledUrlJoinRef.current
    ) {
      return;
    }
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    const codeParam = urlParams.get('code');
    const gameParam = urlParams.get('game');
    const isBoardParam = urlParams.get('mode') === 'board';
    const targetRoom = (roomParam || codeParam || '').trim();
    if (targetRoom) {
      hasHandledUrlJoinRef.current = true;
      setHasGuestRoomPass(true);
      setInitialRoomCode(codeParam?.trim() || targetRoom);
      setInitialBoardMode(isBoardParam);
      if (isBoardParam) {
        setIsIpadBoardActive(true);
      }
      void resolveAndEnterRoomByCodeOrId(
        targetRoom,
        gameParam,
        codeParam,
        isBoardParam
      ).catch(() => {});
    }
  }, [currentUser]);

  // Auto-Reconnect to saved active room session upon opening or refreshing the app
  const hasCheckedAutoReconnectRef = useRef<boolean>(false);
  useEffect(() => {
    if (!currentUser || hasCheckedAutoReconnectRef.current) return;
    if (firestoreRooms.length === 0) return;

    const urlParams =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : null;
    if (urlParams?.get('room') || urlParams?.get('code')) {
      hasCheckedAutoReconnectRef.current = true;
      return;
    }

    hasCheckedAutoReconnectRef.current = true;
    const saved = getActiveRoomSession();
    if (!saved) return;

    const matchedRoom = firestoreRooms.find(
      (r) => r.id === saved.roomId || r.roomCode === saved.roomCode
    );
    if (!matchedRoom) {
      clearActiveRoomSession(saved.roomId);
      return;
    }

    const targetCode = matchedRoom.roomCode;
    const reconnectAsBoard = Boolean(saved.isIpadBoard);
    showLiveNotification(
      reconnectAsBoard
        ? `🖥️ เชื่อมต่อจอกลาง iPad กลับเข้าโต๊ะเดิม #${targetCode} อัตโนมัติ`
        : `🔄 เชื่อมต่อกลับเข้าโต๊ะเดิม #${targetCode} (${matchedRoom.roomName}) อัตโนมัติ`
    );

    const targetSlug: PlayableGameSlug = isPlayableGameSlug(matchedRoom.gameId)
      ? matchedRoom.gameId
      : 'cheese-thief';
    const plugin = GAME_REGISTRY_BY_SLUG[targetSlug];
    handleEnterGame(
      targetSlug,
      plugin.reconnectUseRoomId ? matchedRoom.id : targetCode,
      reconnectAsBoard
    );
  }, [currentUser, firestoreRooms]);

  // Exit Game Screen back to another tab with Matching Game Variant Transition
  const handleExitGameToSection = (
    targetSection: ActiveSection = 'catalog',
    fromVariant: TransitionGameVariant = 'cheese-thief'
  ) => {
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }
    setSceneTransition({
      isVisible: true,
      direction: 'exit',
      gameVariant: fromVariant,
    });

    window.setTimeout(() => {
      setIsIpadBoardActive(false);
      setInitialBoardMode(false);
      setActiveCheeseRoom(null);
      navigateToSection(targetSection);
      window.scrollTo(0, 0);
    }, 260);

    transitionTimerRef.current = window.setTimeout(() => {
      setSceneTransition((prev) => ({ ...prev, isVisible: false }));
    }, 620);
  };

  return {
    hasGuestRoomPass,
    initialRoomCode,
    initialBoardMode,
    sceneTransition,
    handleEnterGame,
    handleExitGameToSection,
    handleJoinRoomByCodeFromHub,
    handleJoinRoomAsIpadBoardFromHub,
    handleAcceptRoomInvite,
    handleDismissRoomInvite,
  };
}
