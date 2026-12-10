/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BOARD_GAMES } from './data/seedData';
import { BoardGame, PlayerRankingEntry } from './types/boardgame';
import { ActiveSection, Navbar } from './components/Navbar';
import { MinimalFooter } from './components/layout/MinimalFooter';
import { LandingPageScreen } from './components/landing/LandingPageScreen';
import { GameSceneTransition, TransitionGameVariant } from './components/transitions/GameSceneTransition';
import { CafeRouteCurtain, useCafeRouteTransition } from './components/transitions/CafeRouteCurtain';
import {
  AdminDashboardSkeleton,
  AuthScreenSkeleton,
  HubSectionSkeleton,
  RouteLoadErrorBoundary,
} from './components/ui/RouteLoadBoundary';
import {
  GAME_REGISTRY_BY_SLUG,
  PlayableGameSlug,
  getPluginBySection,
  getPluginBySlug,
  isPlayableGameSlug,
} from './config/gameRegistry';
import { buildDefaultUserRankingEntry, mapLeaderboardEntryToRanking } from './utils/leaderboardMapper';
import type { FirestoreRoom } from './firebase/table/types';
import { listenToLeaderboard } from './firebase/table/leaderboardService';
import {
  listenToActiveRooms,
  addFriendToRoomSeat,
  findRoomByIdOrCode,
  syncHostActiveRoomCapacity,
} from './firebase/table/roomLifecycleService';
import { getClientUid, setCustomClientUid, signOutAccount } from './firebase/config';
import { getActiveSupabaseSession } from './services/supabaseBrowserClient';
import { exchangeEnterpriseSession, clearInMemoryEnterpriseToken } from './services/enterpriseAuthSession';
import {
  UserProfile,
  FriendRequestDoc,
  RoomInviteDoc,
  getUserProfile,
  listenToUserProfile,
  listenToIncomingFriendRequests,
  listenToOutgoingFriendRequests,
  listenToRoomInvites,
  getFriendsProfiles,
  sendRoomInviteToFriend,
  dismissRoomInvite,
  addInstantMutualFriendByCodeOrUid,
} from './firebase/userService';
import { getActiveRoomSession, clearActiveRoomSession } from './utils/activeRoomPersistence';
import {
  CommercialConfigDoc,
  LicensePackageDoc,
  buildDefaultCommercialConfig,
  claimActiveSeatIfAvailable,
  computeSeatQuotaStatus,
  isSuperAdminUser,
  listenToCommercialConfig,
  listenToLicensePackage,
  redeemLicenseKeyForUser,
  syncUserProfileToEnterprise,
} from './firebase/commercialService';
import type { LockedGameUpgradeContext } from './components/admin/PackageSeatManagerModal';

const LazyAuthAccountScreen = lazy(() =>
  import('./components/auth/AuthAccountScreen').then((mod) => ({
    default: mod.AuthAccountScreen,
  }))
);
const LazyGameCatalogGrid = lazy(() =>
  import('./components/GameCatalogGrid').then((mod) => ({
    default: mod.GameCatalogGrid,
  }))
);
const LazyGameSubForum = lazy(() =>
  import('./components/GameSubForum').then((mod) => ({
    default: mod.GameSubForum,
  }))
);
const LazyLeaderboardSection = lazy(() =>
  import('./components/LeaderboardSection').then((mod) => ({
    default: mod.LeaderboardSection,
  }))
);
const LazyDatabaseSchemaView = lazy(() =>
  import('./components/DatabaseSchemaView').then((mod) => ({
    default: mod.DatabaseSchemaView,
  }))
);
const LazySuperAdminDashboardScreen = lazy(() =>
  import('./components/admin/SuperAdminDashboardScreen').then((mod) => ({
    default: mod.SuperAdminDashboardScreen,
  }))
);
const LazySeatQuotaGateScreen = lazy(() =>
  import('./components/admin/SeatQuotaGateScreen').then((mod) => ({
    default: mod.SeatQuotaGateScreen,
  }))
);
const LazyFriendManagerModal = lazy(() =>
  import('./components/friends/FriendManagerModal').then((mod) => ({
    default: mod.FriendManagerModal,
  }))
);
const LazyPackageSeatManagerModal = lazy(() =>
  import('./components/admin/PackageSeatManagerModal').then((mod) => ({
    default: mod.PackageSeatManagerModal,
  }))
);
import {
  buildLockedGamesMap,
  getMinimumUnlockTierForGame,
  getTierDisplayLabel,
  isGameUnlockedForUser,
  setRuntimeCommercialSnapshot,
} from './utils/packageEntitlement';
import { useCommunityThreads } from './hooks/useCommunityThreads';
import {
  createHubSectionVariants,
  getHubSectionRank,
} from './utils/hubNavigationMotion';

export default function App() {
  // 1. Auth & Account Setup Gate State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [guestView, setGuestView] = useState<'landing' | 'auth'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (
        params.get('addFriend') ||
        params.get('room') ||
        params.get('code')
      ) {
        return 'auth';
      }
    }
    return 'landing';
  });
  const [hasGuestRoomPass, setHasGuestRoomPass] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('room') || params.get('code'));
    }
    return false;
  });
  const [pendingCouponCode, setPendingCouponCode] = useState<string | null>(null);
  const { curtainState, triggerTransition: triggerCafeTransition } =
    useCafeRouteTransition();

  // 1.5 Commercial Seat Quota & Super Admin State
  const [commercialConfig, setCommercialConfig] = useState<CommercialConfigDoc>(
    () => buildDefaultCommercialConfig()
  );
  const [userLicenseDoc, setUserLicenseDoc] =
    useState<LicensePackageDoc | null>(null);
  const [isSeatModalOpen, setIsSeatModalOpen] = useState<boolean>(false);
  const [lockedGameContext, setLockedGameContext] =
    useState<LockedGameUpgradeContext | null>(null);

  // 2. Navigation & Scene Transition State
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [[activeSection, sectionDirection], setSectionState] = useState<
    [ActiveSection, number]
  >(['catalog', 1]);

  const navigateToSection = (nextSection: ActiveSection) => {
    setSectionState(([prevSection]) => {
      if (prevSection === nextSection) return [prevSection, 1];
      const dir =
        getHubSectionRank(nextSection) >= getHubSectionRank(prevSection)
          ? 1
          : -1;
      return [nextSection, dir];
    });
  };

  const hubSectionVariants = useMemo(
    () => createHubSectionVariants(prefersReducedMotion),
    [prefersReducedMotion]
  );

  const [forumGameFilter, setForumGameFilter] =
    useState<'all' | BoardGame['slug']>('all');
  const [initialRoomCode, setInitialRoomCode] = useState<string>('');
  const [initialBoardMode, setInitialBoardMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'board';
  });
  const [sceneTransition, setSceneTransition] = useState<{
    isVisible: boolean;
    direction: 'enter' | 'exit';
    gameVariant: TransitionGameVariant;
    roomCode?: string;
  }>({
    isVisible: false,
    direction: 'enter',
    gameVariant: 'cheese-thief',
  });
  const transitionTimerRef = useRef<number | null>(null);

  // 3. Friend System & Real-Time Invites State
  const [isFriendModalOpen, setIsFriendModalOpen] = useState<boolean>(false);
  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<
    FriendRequestDoc[]
  >([]);
  const [outgoingFriendRequests, setOutgoingFriendRequests] = useState<
    FriendRequestDoc[]
  >([]);
  const [roomInvites, setRoomInvites] = useState<RoomInviteDoc[]>([]);
  const [activeCheeseRoom, setActiveCheeseRoom] =
    useState<FirestoreRoom | null>(null);
  const [isIpadBoardActive, setIsIpadBoardActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'board';
  });

  // 4. Live Rooms & Leaderboard
  const [firestoreRooms, setFirestoreRooms] = useState<FirestoreRoom[]>([]);
  const [leaderboard, setLeaderboard] = useState<PlayerRankingEntry[]>([]);

  // Notification banner
  const [liveBanner, setLiveBanner] = useState<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const showLiveNotification = (text: string) => {
    setLiveBanner(text);
    if (bannerTimerRef.current) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setLiveBanner(null);
    }, 4000);
  };

  // Restore Supabase Auth (Google OAuth return) or PIN session on boot
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const urlParams =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search)
            : null;
        const requestedPlugin = getPluginBySlug(urlParams?.get('game'));
        const isIpadBoardScan =
          Boolean(requestedPlugin?.supportsIpadBoard) &&
          urlParams?.get('mode') === 'board' &&
          Boolean(urlParams?.get('room'));

        // 1. Check active Supabase Auth session (including Google OAuth callback redirect)
        const sbSession = await getActiveSupabaseSession().catch(() => null);
        if (sbSession?.accessToken) {
          const exchanged = await exchangeEnterpriseSession({
            supabaseAccessToken: sbSession.accessToken,
            uid: sbSession.uid,
            accountName:
              sbSession.displayName ||
              (sbSession.email ? sbSession.email.split('@')[0] : undefined),
            email: sbSession.email || undefined,
            avatarUrl: sbSession.avatarUrl || undefined,
          });
          const exchangedUid =
            exchanged?.profile && typeof exchanged.profile.uid === 'string'
              ? exchanged.profile.uid
              : '';
          const canonicalUid: string = exchangedUid || sbSession.uid;
          setCustomClientUid(canonicalUid);
          const profile = await getUserProfile(canonicalUid);
          if (profile) {
            if (typeof window !== 'undefined') {
              localStorage.setItem('tabletop_player_name', profile.accountName);
              localStorage.setItem('tabletop_account_logged_in', '1');
              if (profile.email) {
                localStorage.setItem('tabletop_admin_email', profile.email);
              }
            }
            setCurrentUser(profile);
            return;
          }
        }

        // 2. Restore existing PIN session from localStorage
        const isLoggedFlag =
          typeof window !== 'undefined' &&
          localStorage.getItem('tabletop_account_logged_in') === '1';
        if (isLoggedFlag) {
          const uid = getClientUid();
          const profile = await getUserProfile(uid);
          if (profile) {
            setCurrentUser(profile);
            return;
          }
        }

        if (isIpadBoardScan) {
          const uid = getClientUid();
          const nowIso = new Date().toISOString();
          setCurrentUser({
            uid,
            accountName: 'iPad Central Board',
            friendCode: 'IPAD00',
            friends: [],
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      } catch {
        // Require fresh login
      } finally {
        setIsCheckingAuth(false);
      }
    };
    void restoreSession();
  }, []);

  // Listen to currentUser profile, Friends, Friend Requests, and Room Invites in real time
  useEffect(() => {
    if (!currentUser?.uid) {
      setFriends([]);
      setIncomingFriendRequests([]);
      setOutgoingFriendRequests([]);
      setRoomInvites([]);
      return;
    }

    const unsubProfile = listenToUserProfile(currentUser.uid, async (updated) => {
      if (updated) {
        setCurrentUser(updated);
        const friendProfiles = await getFriendsProfiles(updated.friends || []);
        setFriends(friendProfiles);
      }
    });
    const unsubIncoming = listenToIncomingFriendRequests(currentUser.uid, setIncomingFriendRequests);
    const unsubOutgoing = listenToOutgoingFriendRequests(currentUser.uid, setOutgoingFriendRequests);
    const unsubInvites = listenToRoomInvites(currentUser.uid, setRoomInvites);

    return () => {
      unsubProfile();
      unsubIncoming();
      unsubOutgoing();
      unsubInvites();
    };
  }, [currentUser?.uid]);

  // Auto-detect ?addFriend=CTxxxx from QR Code scan or shared friend link
  useEffect(() => {
    if (!currentUser?.uid || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const addFriendCode = params.get('addFriend');
    if (!addFriendCode || !addFriendCode.trim()) return;

    params.delete('addFriend');
    const cleanSearch = params.toString();
    const newUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', newUrl);

    addInstantMutualFriendByCodeOrUid(currentUser, addFriendCode.trim())
      .then((addedFriend) => {
        showLiveNotification(`🎉 เพิ่ม "${addedFriend.accountName}" เป็นเพื่อนผ่าน QR/ลิงก์ด่วนเรียบร้อยแล้ว!`);
      })
      .catch(() => {});
  }, [currentUser?.uid]);

  const isInsideActiveRoom = Boolean(activeCheeseRoom) || isIpadBoardActive;
  const activeGameLobbySlug = getPluginBySection(activeSection)?.slug;

  useEffect(() => {
    if (!currentUser) return;
    return listenToActiveRooms(setFirestoreRooms, activeGameLobbySlug);
  }, [currentUser?.uid, activeGameLobbySlug]);

  useEffect(() => {
    if (!currentUser || isInsideActiveRoom) return;
    return listenToLeaderboard((entries) => {
      setLeaderboard(entries.map(mapLeaderboardEntryToRanking));
    });
  }, [currentUser?.uid, isInsideActiveRoom]);

  const currentUserEntryForForum: PlayerRankingEntry =
    (currentUser &&
      leaderboard.find((e) => e.id === currentUser.uid)) ||
    buildDefaultUserRankingEntry(
      currentUser?.uid || 'guest',
      currentUser?.accountName || 'Player'
    );

  const {
    threads,
    handleCreateThread,
    handleAddComment,
    handleLikeThread,
  } = useCommunityThreads({
    authorName: currentUser?.accountName || 'Player',
    authorRankTitle: currentUserEntryForForum.rankTitle,
    authorElo: currentUserEntryForForum.overallElo,
  });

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
      if (!isGameUnlockedForUser(slug, currentUser, commercialConfig, adminFlag)) {
        const minTier = getMinimumUnlockTierForGame(slug, commercialConfig);
        setLockedGameContext({
          gameTitle: plugin.navTitle,
          requiredTierName: minTier ? minTier.name : 'Pro',
        });
        setIsSeatModalOpen(true);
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
      setIsSeatModalOpen(false);
      setLockedGameContext(null);
      setIsFriendModalOpen(false);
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
      setIsSeatModalOpen(false);
      setLockedGameContext(null);
      setIsFriendModalOpen(false);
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
    if (typeof window === 'undefined' || !currentUser || hasHandledUrlJoinRef.current) {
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

  const handleSignOut = async () => {
    clearInMemoryEnterpriseToken();
    await signOutAccount();
    triggerCafeTransition(() => {
      setIsIpadBoardActive(false);
      setCurrentUser(null);
      setGuestView('landing');
      navigateToSection('catalog');
    }, 'backward');
  };

  const handleInviteFriendToActiveRoom = async (friend: UserProfile) => {
    if (!activeCheeseRoom || !currentUser) return;
    await addFriendToRoomSeat(activeCheeseRoom.id, friend);
    await sendRoomInviteToFriend(activeCheeseRoom, currentUser, friend.uid);
    showLiveNotification(
      `ดึง "${friend.accountName}" เข้าห้อง #${activeCheeseRoom.roomCode} แล้ว`
    );
  };

  // Aggregate live room counts by game slug once via memoization
  const liveRoomCountsByGame = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const room of firestoreRooms) {
      counts[room.gameId] = (counts[room.gameId] || 0) + 1;
    }
    return counts;
  }, [firestoreRooms]);

  // Listen to Commercial Seat Quota Config & User's License Package in real time
  useEffect(() => {
    const unsubConfig = listenToCommercialConfig(setCommercialConfig);
    return () => unsubConfig();
  }, []);

  useEffect(() => {
    if (!currentUser?.licenseKey) {
      setUserLicenseDoc(null);
      return;
    }
    const unsubLic = listenToLicensePackage(currentUser.licenseKey, setUserLicenseDoc);
    return () => unsubLic();
  }, [currentUser?.licenseKey]);

  // Sync user profile to Enterprise PostgreSQL, claim active seat & sync host room capacity
  useEffect(() => {
    setRuntimeCommercialSnapshot({ user: currentUser, config: commercialConfig, licenseDoc: userLicenseDoc });
    if (currentUser?.uid && activeCheeseRoom?.id && activeCheeseRoom.hostId === currentUser.uid) {
      void syncHostActiveRoomCapacity(activeCheeseRoom.id, currentUser);
    }
  }, [currentUser, commercialConfig, userLicenseDoc, activeCheeseRoom?.id, activeCheeseRoom?.hostId]);

  useEffect(() => {
    if (!currentUser?.uid) return;
    void syncUserProfileToEnterprise(currentUser)
      .then(() => claimActiveSeatIfAvailable(currentUser, commercialConfig, userLicenseDoc))
      .catch(() => {});
  }, [currentUser?.uid, currentUser?.licenseKey, commercialConfig.baseMaxSeats]);

  let renderedScreen: React.ReactNode;

  if (isCheckingAuth) {
    renderedScreen = (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7] text-slate-600 text-sm font-semibold">
        กำลังตรวจสอบสถานะบัญชีของคุณ...
      </div>
    );
  } else if (!currentUser) {
    // STEP 1 GATE: Public Landing Page -> Login & Set Account Name
    renderedScreen =
      guestView === 'landing' ? (
        <LandingPageScreen
          config={commercialConfig}
          onEnterAuth={() => {
            triggerCafeTransition(() => setGuestView('auth'), 'forward');
          }}
          onSubmitCouponAndLogin={(couponCode) => {
            triggerCafeTransition(() => {
              setPendingCouponCode(couponCode);
              setGuestView('auth');
            }, 'forward');
          }}
        />
      ) : (
        <RouteLoadErrorBoundary resetKey="auth-screen">
          <Suspense fallback={<AuthScreenSkeleton />}>
            <LazyAuthAccountScreen
              onBackToLanding={() => {
                triggerCafeTransition(() => setGuestView('landing'), 'backward');
              }}
              pendingCouponCode={pendingCouponCode}
              onLoginSuccess={(profile) => {
                const queuedCode = pendingCouponCode;
                triggerCafeTransition(() => {
                  setCurrentUser(profile);
                  navigateToSection(
                    isSuperAdminUser(profile, commercialConfig)
                      ? 'admin-dashboard'
                      : 'catalog'
                  );
                  if (queuedCode) {
                    setPendingCouponCode(null);
                    void redeemLicenseKeyForUser(profile, queuedCode)
                      .then(({ license, updatedUser }) => {
                        setCurrentUser(updatedUser);
                        setUserLicenseDoc(license);
                        showLiveNotification(
                          `เปิดใช้งานคูปอง ${license.packageName || queuedCode} สำเร็จแล้ว`
                        );
                      })
                      .catch((err) => {
                        showLiveNotification(
                          err instanceof Error
                            ? `ไม่สามารถใช้คูปอง ${queuedCode}: ${err.message}`
                            : `ไม่สามารถใช้คูปอง ${queuedCode} ได้ กรุณาตรวจสอบรหัสอีกครั้ง`
                        );
                      });
                  }
                }, 'forward');
              }}
            />
          </Suspense>
        </RouteLoadErrorBoundary>
      );
  } else {
    const isSuperAdmin = isSuperAdminUser(currentUser, commercialConfig);
    const quotaStatus = computeSeatQuotaStatus(
      currentUser,
      commercialConfig,
      userLicenseDoc,
      isIpadBoardActive || initialBoardMode
    );
    const isGuestBypassingBaseQuota =
      hasGuestRoomPass && quotaStatus.reason === 'base_quota_full';

    // STEP 2 GATE (Option B): Block the 5th account when the 4-seat quota is full (unless joining a host's room)
    if (!quotaStatus.allowed && !isSuperAdmin && !isGuestBypassingBaseQuota) {
      renderedScreen = (
        <RouteLoadErrorBoundary resetKey="seat-quota-gate">
          <Suspense fallback={<AuthScreenSkeleton />}>
            <LazySeatQuotaGateScreen
              currentUser={currentUser}
              config={commercialConfig}
              quotaStatus={quotaStatus}
              onUserUpdated={setCurrentUser}
              onRecheckQuota={async () => {
                await claimActiveSeatIfAvailable(currentUser);
              }}
              onSignOut={handleSignOut}
              roomInvites={roomInvites}
              onJoinRoomByCode={handleJoinRoomByCodeFromHub}
              onAcceptRoomInvite={handleAcceptRoomInvite}
            />
          </Suspense>
        </RouteLoadErrorBoundary>
      );
    } else {
      const currentUserEntry = currentUserEntryForForum;

      const handleOpenGameSubForum = (slug: BoardGame['slug']) => {
        setForumGameFilter(slug);
        navigateToSection('sub-forums');
      };

      const activeGamePlugin = getPluginBySection(activeSection);
      const lockedGamesMap = buildLockedGamesMap(
        currentUser,
        commercialConfig,
        isSuperAdmin
      );
      const seatQuotaLabel = `${getTierDisplayLabel(currentUser.packageTier)} · ${quotaStatus.currentSeats}/${quotaStatus.maxSeats}`;

      renderedScreen = (
    <div id="top" className="min-h-dvh flex flex-col bg-[#FAF7F2] text-[#1C1917] w-full max-w-full overflow-x-hidden">
      <GameSceneTransition
        isVisible={sceneTransition.isVisible}
        direction={sceneTransition.direction}
        gameVariant={sceneTransition.gameVariant}
        roomCode={sceneTransition.roomCode}
      />

      {activeGamePlugin ? (
        <RouteLoadErrorBoundary resetKey={activeGamePlugin.slug}>
          <Suspense
            fallback={
              <div className="min-h-dvh flex flex-col items-center justify-center bg-[#FDFBF7] px-6 text-center space-y-3">
                <div className="w-16 h-16 rounded-3xl bg-amber-100 border border-amber-300 flex items-center justify-center text-3xl animate-pulse shadow-xs">
                  {activeGamePlugin.emoji}
                </div>
                <div className="text-base font-extrabold text-slate-800">กำลังจัดโต๊ะ {activeGamePlugin.navTitle}...</div>
                <p className="text-xs text-slate-500">กำลังโหลดชุดการ์ดและอุปกรณ์ของห้องเกมสด</p>
              </div>
            }
          >
            {(() => {
              const LazyGameScreen = activeGamePlugin.LazyScreen;
              const screenProps = activeGamePlugin.mapHostProps({
                currentUser,
                friends,
                pendingFriendRequestsCount: incomingFriendRequests.length,
                roomInvites,
                rooms: firestoreRooms,
                initialRoomCode,
                initialBoardMode,
                onBackToCatalog: () => handleExitGameToSection('catalog', activeGamePlugin.slug),
                onOpenFriendModal: () => setIsFriendModalOpen(true),
                onActiveRoomChange: setActiveCheeseRoom,
                onIpadBoardModeChange: setIsIpadBoardActive,
                onInviteFriendToRoom: async (room, friend) => {
                  await sendRoomInviteToFriend(room, currentUser, friend.uid);
                  showLiveNotification(`ส่งคำเชิญห้อง #${room.roomCode} ให้ "${friend.accountName}" แล้ว`);
                },
              });
              return <LazyGameScreen {...screenProps} />;
            })()}
          </Suspense>
        </RouteLoadErrorBoundary>
      ) : (
        <>
          <Navbar
            activeSection={activeSection}
            onSelectSection={(sec) => {
              const plugin = getPluginBySection(sec);
              if (plugin) {
                handleEnterGame(plugin.slug);
              } else {
                navigateToSection(sec);
              }
            }}
            onEnterGame={(slug) => handleEnterGame(slug)}
            onOpenFriendModal={() => setIsFriendModalOpen(true)}
            onOpenSeatModal={() => {
              setLockedGameContext(null);
              setIsSeatModalOpen(true);
            }}
            onSignOut={handleSignOut}
            currentUser={currentUser}
            friendsCount={friends.length}
            pendingRequestsCount={incomingFriendRequests.length}
            liveRoomCountsByGame={liveRoomCountsByGame}
            isSuperAdmin={isSuperAdmin}
            seatQuotaLabel={seatQuotaLabel}
            lockedGamesMap={lockedGamesMap}
          />

          {liveBanner && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-24 md:bottom-5 right-4 sm:right-5 z-[60] max-w-[calc(100vw-2rem)] px-4 py-2.5 bg-[#FDFBF7]/95 border border-[#D9C6A8] rounded-2xl shadow-xl text-xs sm:text-sm text-[#1C1917] font-medium flex items-center gap-2 backdrop-blur-sm"
            >
              <span>{liveBanner}</span>
            </div>
          )}

          <main className="flex-1 max-w-[1280px] w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-7 overflow-x-clip">
            <AnimatePresence mode="wait" custom={sectionDirection}>
              <motion.div
                key={activeSection}
                custom={sectionDirection}
                variants={hubSectionVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="space-y-10"
              >
                <RouteLoadErrorBoundary resetKey={activeSection}>
                  <Suspense
                    fallback={
                      activeSection === 'admin-dashboard' ? (
                        <AdminDashboardSkeleton />
                      ) : (
                        <HubSectionSkeleton />
                      )
                    }
                  >
                    {activeSection === 'catalog' && (
                      <LazyGameCatalogGrid
                        games={BOARD_GAMES}
                        liveRoomCountsByGame={liveRoomCountsByGame}
                        onEnterGame={(slug) => handleEnterGame(slug)}
                        onOpenGameSubForum={handleOpenGameSubForum}
                        onResetFilter={() => {}}
                        lockedGamesMap={lockedGamesMap}
                        onLockedGameClick={(slug, requiredTierName) => {
                          const plugin = GAME_REGISTRY_BY_SLUG[slug];
                          setLockedGameContext({
                            gameTitle: plugin?.navTitle || slug,
                            requiredTierName,
                          });
                          setIsSeatModalOpen(true);
                        }}
                        onOpenUpgradeModal={() => {
                          setLockedGameContext(null);
                          setIsSeatModalOpen(true);
                        }}
                        roomInvites={roomInvites}
                        onJoinRoomByCode={handleJoinRoomByCodeFromHub}
                        onJoinRoomAsIpadBoard={handleJoinRoomAsIpadBoardFromHub}
                        onAcceptRoomInvite={handleAcceptRoomInvite}
                        onDismissRoomInvite={handleDismissRoomInvite}
                      />
                    )}

                    {activeSection === 'sub-forums' && (
                      <LazyGameSubForum
                        threads={threads}
                        games={BOARD_GAMES}
                        selectedGameFilter={forumGameFilter}
                        onSelectGameFilter={setForumGameFilter}
                        activePlayerName={currentUser.accountName}
                        activePlayerRank={currentUserEntry.rankTitle}
                        activePlayerElo={currentUserEntry.overallElo}
                        onCreateThread={handleCreateThread}
                        onAddComment={handleAddComment}
                        onLikeThread={handleLikeThread}
                      />
                    )}

                    {activeSection === 'leaderboard' && (
                      <LazyLeaderboardSection
                        leaderboard={leaderboard}
                        games={BOARD_GAMES}
                        currentUid={currentUser.uid}
                        onPlayGameForRank={(gameSlug) => {
                          const targetSlug: PlayableGameSlug = isPlayableGameSlug(gameSlug) ? gameSlug : 'cheese-thief';
                          handleEnterGame(targetSlug);
                        }}
                      />
                    )}

                    {activeSection === 'architecture' && <LazyDatabaseSchemaView />}

                    {activeSection === 'admin-dashboard' && isSuperAdmin && (
                      <LazySuperAdminDashboardScreen
                        currentUser={currentUser}
                        config={commercialConfig}
                        activeRooms={firestoreRooms}
                        onBackToCatalog={() => navigateToSection('catalog')}
                      />
                    )}
                  </Suspense>
                </RouteLoadErrorBoundary>
              </motion.div>
            </AnimatePresence>
          </main>

          <MinimalFooter
            activeSection={activeSection}
            friendsCount={friends.length}
            onSelectSection={navigateToSection}
            onOpenFriendModal={() => setIsFriendModalOpen(true)}
          />
        </>
      )}

      {isFriendModalOpen && (
        <Suspense fallback={null}>
          <LazyFriendManagerModal
            isOpen={isFriendModalOpen}
            onClose={() => setIsFriendModalOpen(false)}
            currentUser={currentUser}
            friends={friends}
            incomingRequests={incomingFriendRequests}
            outgoingRequests={outgoingFriendRequests}
            roomInvites={roomInvites}
            onProfileUpdated={setCurrentUser}
            activeRoomCode={activeCheeseRoom?.roomCode}
            onInviteFriendToActiveRoom={handleInviteFriendToActiveRoom}
            onAcceptRoomInvite={handleAcceptRoomInvite}
            onDismissRoomInvite={handleDismissRoomInvite}
          />
        </Suspense>
      )}

      {isSeatModalOpen && (
        <Suspense fallback={null}>
          <LazyPackageSeatManagerModal
            isOpen={isSeatModalOpen}
            onClose={() => {
              setIsSeatModalOpen(false);
              setLockedGameContext(null);
            }}
            currentUser={currentUser}
            config={commercialConfig}
            quotaStatus={quotaStatus}
            isSuperAdmin={isSuperAdmin}
            onUserUpdated={setCurrentUser}
            onOpenAdminDashboard={() => navigateToSection('admin-dashboard')}
            lockedGameContext={lockedGameContext}
            onJoinRoomByCode={handleJoinRoomByCodeFromHub}
          />
        </Suspense>
      )}
    </div>
      );
    }
  }

  return (
    <>
      <CafeRouteCurtain state={curtainState} />
      {renderedScreen}
    </>
  );
}
