/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BOARD_GAMES } from './data/seedData';
import {
  BoardGame,
  ForumThread,
  PlayerRankingEntry,
  ServerWsEvent,
  ThreadTag,
} from './types/boardgame';
import { ActiveSection, Navbar } from './components/Navbar';
import { GameCatalogGrid } from './components/GameCatalogGrid';
import { GameSubForum } from './components/GameSubForum';
import { LeaderboardSection } from './components/LeaderboardSection';
import { DatabaseSchemaView } from './components/DatabaseSchemaView';
import { MinimalFooter } from './components/layout/MinimalFooter';
import { AuthAccountScreen } from './components/auth/AuthAccountScreen';
import { FriendManagerModal } from './components/friends/FriendManagerModal';
import {
  GameSceneTransition,
  TransitionGameVariant,
} from './components/transitions/GameSceneTransition';
import {
  GAME_REGISTRY_BY_SLUG,
  PlayableGameSlug,
  getPluginBySection,
  getPluginBySlug,
  isPlayableGameSlug,
} from './config/gameRegistry';
import {
  buildDefaultUserRankingEntry,
  mapLeaderboardEntryToRanking,
} from './utils/leaderboardMapper';
import {
  listenToActiveRooms,
  listenToLeaderboard,
  FirestoreRoom,
  addFriendToRoomSeat,
} from './firebase/tableService';
import {
  getClientUid,
  signOutAccount,
  testFirestoreConnection,
} from './firebase/config';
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
  addInstantMutualFriendByCodeOrUid,
} from './firebase/userService';
import {
  getActiveRoomSession,
  clearActiveRoomSession,
} from './utils/activeRoomPersistence';

export default function App() {
  // 1. Auth & Account Setup Gate State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);

  // 2. Navigation & Scene Transition State
  const [activeSection, setActiveSection] = useState<ActiveSection>('catalog');
  const [forumGameFilter, setForumGameFilter] =
    useState<'all' | BoardGame['slug']>('all');
  const [initialRoomCode, setInitialRoomCode] = useState<string>('');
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

  // 4. Live Rooms, Leaderboard & Community Threads
  const [firestoreRooms, setFirestoreRooms] = useState<FirestoreRoom[]>([]);
  const [leaderboard, setLeaderboard] = useState<PlayerRankingEntry[]>([]);
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [, setOnlineClientsCount] = useState<number>(1);
  const [, setWsConnected] = useState<boolean>(true);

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

  // Check connection & restore logged-in user profile if previously authenticated
  useEffect(() => {
    testFirestoreConnection();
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
    restoreSession();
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

    const unsubIncoming = listenToIncomingFriendRequests(
      currentUser.uid,
      (reqs) => {
        setIncomingFriendRequests(reqs);
      }
    );

    const unsubOutgoing = listenToOutgoingFriendRequests(
      currentUser.uid,
      (reqs) => {
        setOutgoingFriendRequests(reqs);
      }
    );

    const unsubInvites = listenToRoomInvites(currentUser.uid, (invites) => {
      setRoomInvites(invites);
    });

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
    const newUrl = `${window.location.pathname}${
      cleanSearch ? `?${cleanSearch}` : ''
    }${window.location.hash}`;
    window.history.replaceState({}, '', newUrl);

    addInstantMutualFriendByCodeOrUid(currentUser, addFriendCode.trim())
      .then((addedFriend) => {
        showLiveNotification(
          `🎉 เพิ่ม "${addedFriend.accountName}" เป็นเพื่อนผ่าน QR/ลิงก์ด่วนเรียบร้อยแล้ว!`
        );
      })
      .catch(() => {
        // Ignore if self or already added
      });
  }, [currentUser?.uid]);

  const isInsideActiveRoom = Boolean(activeCheeseRoom) || isIpadBoardActive;

  // Listen to Active Rooms (Automatically paused while inside an active room or on iPad Central Boards to avoid cross-room read fan-out)
  useEffect(() => {
    if (!currentUser || isInsideActiveRoom) return;
    const unsubRooms = listenToActiveRooms((liveRooms) => {
      setFirestoreRooms(liveRooms);
    });
    return () => {
      unsubRooms();
    };
  }, [currentUser?.uid, isInsideActiveRoom]);

  // Listen to Player Leaderboard (Paused while inside an active room or on iPad Central Boards to conserve Firestore quota)
  useEffect(() => {
    if (!currentUser || isInsideActiveRoom) return;
    const unsubLeaderboard = listenToLeaderboard((entries) => {
      setLeaderboard(entries.map(mapLeaderboardEntryToRanking));
    });

    return () => {
      unsubLeaderboard();
    };
  }, [currentUser?.uid, isInsideActiveRoom]);

  // Real-time connection for presence count & community threads
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let isUnmounted = false;

    const connectWebSocket = () => {
      if (isUnmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}`;

      try {
        ws = new WebSocket(wsUrl);
        ws.onopen = () => {
          if (!isUnmounted) setWsConnected(true);
        };
        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data) as ServerWsEvent;
            if (parsed.type === 'init:state') {
              setOnlineClientsCount(parsed.payload.onlineClients);
              if (Array.isArray(parsed.payload.threads)) {
                setThreads(parsed.payload.threads);
              }
            } else if (parsed.type === 'presence:count') {
              setOnlineClientsCount(parsed.payload.onlineClients);
            } else if (parsed.type === 'thread:created') {
              setThreads((prev) =>
                prev.some((t) => t.id === parsed.payload.id)
                  ? prev
                  : [parsed.payload, ...prev]
              );
            } else if (parsed.type === 'thread:liked') {
              setThreads((prev) =>
                prev.map((t) =>
                  t.id === parsed.payload.threadId
                    ? { ...t, likes: parsed.payload.likes }
                    : t
                )
              );
            } else if (parsed.type === 'comment:created') {
              setThreads((prev) =>
                prev.map((t) => {
                  if (t.id !== parsed.payload.threadId) return t;
                  if (
                    t.comments.some((c) => c.id === parsed.payload.comment.id)
                  )
                    return t;
                  return {
                    ...t,
                    comments: [...t.comments, parsed.payload.comment],
                  };
                })
              );
            }
          } catch {
            // Ignore malformed socket message
          }
        };
        ws.onclose = () => {
          if (!isUnmounted) {
            setWsConnected(false);
            reconnectTimer = window.setTimeout(connectWebSocket, 3000);
          }
        };
      } catch {
        // Fallback if WebSocket unavailable
      }
    };

    connectWebSocket();
    return () => {
      isUnmounted = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  // Unified Registry-Driven Game Launcher with Matching Scene Transition
  const handleEnterGame = (slug: PlayableGameSlug, roomCode?: string) => {
    const plugin = GAME_REGISTRY_BY_SLUG[slug];
    if (!plugin) return;

    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }
    setInitialRoomCode(roomCode || '');
    setSceneTransition({
      isVisible: true,
      direction: 'enter',
      gameVariant: slug,
      roomCode,
    });

    // Switch screen at 260ms when curtain is 100% opaque, without scroll jitter
    window.setTimeout(() => {
      setActiveSection(plugin.sectionId);
      window.scrollTo(0, 0);
    }, 260);

    transitionTimerRef.current = window.setTimeout(() => {
      setSceneTransition((prev) => ({ ...prev, isVisible: false }));
    }, 620);
  };

  // Check URL query parameters (?room=... or ?code=...) to auto-join friends
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    const codeParam = urlParams.get('code');
    const gameParam = urlParams.get('game');
    const targetRoom = (roomParam || codeParam || '').trim();
    if (targetRoom) {
      setInitialRoomCode(targetRoom);
      if (currentUser) {
        const targetSlug: PlayableGameSlug = isPlayableGameSlug(gameParam)
          ? gameParam
          : 'cheese-thief';
        handleEnterGame(targetSlug, targetRoom);
      }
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
    showLiveNotification(
      `🔄 เชื่อมต่อกลับเข้าโต๊ะเดิม #${targetCode} (${matchedRoom.roomName}) อัตโนมัติ`
    );

    const targetSlug: PlayableGameSlug = isPlayableGameSlug(matchedRoom.gameId)
      ? matchedRoom.gameId
      : 'cheese-thief';
    const plugin = GAME_REGISTRY_BY_SLUG[targetSlug];
    handleEnterGame(
      targetSlug,
      plugin.reconnectUseRoomId ? matchedRoom.id : targetCode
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
      setActiveCheeseRoom(null);
      setActiveSection(targetSection);
      window.scrollTo(0, 0);
    }, 260);

    transitionTimerRef.current = window.setTimeout(() => {
      setSceneTransition((prev) => ({ ...prev, isVisible: false }));
    }, 620);
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setIsIpadBoardActive(false);
    setCurrentUser(null);
    setActiveSection('catalog');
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

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7] text-slate-600 text-sm font-semibold">
        กำลังตรวจสอบสถานะบัญชีของคุณ...
      </div>
    );
  }

  // STEP 1 GATE: Everyone must Login & Set Account Name first
  if (!currentUser) {
    return (
      <AuthAccountScreen
        onLoginSuccess={(profile) => {
          setCurrentUser(profile);
          setActiveSection('catalog');
        }}
      />
    );
  }

  const currentUserEntry: PlayerRankingEntry =
    leaderboard.find((e) => e.id === currentUser.uid) ||
    buildDefaultUserRankingEntry(currentUser.uid, currentUser.accountName);

  const handleOpenGameSubForum = (slug: BoardGame['slug']) => {
    setForumGameFilter(slug);
    setActiveSection('sub-forums');
  };

  const handleCreateThread = async (payload: {
    gameId: BoardGame['slug'];
    gameTitleTh: string;
    tag: Exclude<ThreadTag, 'ทั้งหมด'>;
    title: string;
    content: string;
  }) => {
    try {
      const res = await fetch('/api/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          authorName: currentUser.accountName,
          authorRankTitle: currentUserEntry.rankTitle,
          authorElo: currentUserEntry.overallElo,
        }),
      });
      if (res.ok) {
        const created = (await res.json()) as ForumThread;
        setThreads((prev) =>
          prev.some((t) => t.id === created.id) ? prev : [created, ...prev]
        );
      }
    } catch {
      // Ignore error
    }
  };

  const handleAddComment = async (threadId: string, content: string) => {
    try {
      const res = await fetch(`/api/threads/${threadId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          authorName: currentUser.accountName,
          authorRankTitle: currentUserEntry.rankTitle,
          authorElo: currentUserEntry.overallElo,
        }),
      });
      if (res.ok) {
        const comment = await res.json();
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id !== threadId) return t;
            if (t.comments.some((c) => c.id === comment.id)) return t;
            return { ...t, comments: [...t.comments, comment] };
          })
        );
      }
    } catch {
      // Ignore error
    }
  };

  const handleLikeThread = async (threadId: string) => {
    try {
      const res = await fetch(`/api/threads/${threadId}/like`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setThreads((prev) =>
          prev.map((t) => (t.id === threadId ? { ...t, likes: data.likes } : t))
        );
      }
    } catch {
      // Ignore error
    }
  };

  const activeGamePlugin = getPluginBySection(activeSection);

  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-amber-50/40 text-slate-800 w-full max-w-full overflow-x-hidden"
    >
      {/* Top-Level Persistent Scene Transition */}
      <GameSceneTransition
        isVisible={sceneTransition.isVisible}
        direction={sceneTransition.direction}
        gameVariant={sceneTransition.gameVariant}
        roomCode={sceneTransition.roomCode}
      />

      {activeGamePlugin ? (
        <Suspense
          fallback={
            <div className="min-h-screen flex flex-col items-center justify-center bg-[#FDFBF7] px-6 text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-amber-100 border border-amber-300 flex items-center justify-center text-3xl animate-pulse shadow-xs">
                {activeGamePlugin.emoji}
              </div>
              <div className="text-base font-extrabold text-slate-800">
                กำลังจัดโต๊ะ {activeGamePlugin.navTitle}...
              </div>
              <p className="text-xs text-slate-500">
                กำลังโหลดชุดการ์ดและอุปกรณ์ของห้องเกมสด
              </p>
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
              onBackToCatalog: () =>
                handleExitGameToSection('catalog', activeGamePlugin.slug),
              onOpenFriendModal: () => setIsFriendModalOpen(true),
              onActiveRoomChange: setActiveCheeseRoom,
              onIpadBoardModeChange: setIsIpadBoardActive,
              onInviteFriendToRoom: async (room, friend) => {
                await sendRoomInviteToFriend(room, currentUser, friend.uid);
                showLiveNotification(
                  `ส่งคำเชิญห้อง #${room.roomCode} ให้ "${friend.accountName}" แล้ว`
                );
              },
            });
            return <LazyGameScreen {...screenProps} />;
          })()}
        </Suspense>
      ) : (
        <>
          {/* Top Bar */}
          <Navbar
            activeSection={activeSection}
            onSelectSection={(sec) => {
              const plugin = getPluginBySection(sec);
              if (plugin) {
                handleEnterGame(plugin.slug);
              } else {
                setActiveSection(sec);
              }
            }}
            onEnterGame={(slug) => handleEnterGame(slug)}
            onOpenFriendModal={() => setIsFriendModalOpen(true)}
            onSignOut={handleSignOut}
            currentUser={currentUser}
            friendsCount={friends.length}
            pendingRequestsCount={incomingFriendRequests.length}
            liveRoomCountsByGame={liveRoomCountsByGame}
          />

          {/* Live Notification Toast */}
          {liveBanner && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-5 right-5 z-40 px-4 py-2.5 bg-white/95 border border-amber-200 rounded-2xl shadow-xl text-xs sm:text-sm text-amber-900 font-medium flex items-center gap-2 backdrop-blur-sm"
            >
              <span>{liveBanner}</span>
            </div>
          )}

          {/* Main Content Container with Smooth Tab Transitions */}
          <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.24, ease: 'easeOut' }}
                className="space-y-10"
              >
                {/* View 1: Board Game Catalog */}
                {activeSection === 'catalog' && (
                  <GameCatalogGrid
                    games={BOARD_GAMES}
                    liveRoomCountsByGame={liveRoomCountsByGame}
                    onEnterGame={(slug) => handleEnterGame(slug)}
                    onOpenGameSubForum={handleOpenGameSubForum}
                    onResetFilter={() => {}}
                  />
                )}

                {/* View 2: Per-Game Sub-Forums */}
                {activeSection === 'sub-forums' && (
                  <GameSubForum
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

                {/* View 3: Player Leaderboard Rankings */}
                {activeSection === 'leaderboard' && (
                  <LeaderboardSection
                    leaderboard={leaderboard}
                    games={BOARD_GAMES}
                    currentUid={currentUser.uid}
                    onPlayGameForRank={(gameSlug) => {
                      const targetSlug: PlayableGameSlug = isPlayableGameSlug(
                        gameSlug
                      )
                        ? gameSlug
                        : 'cheese-thief';
                      handleEnterGame(targetSlug);
                    }}
                  />
                )}

                {/* View 4: Game System & Data Architecture */}
                {activeSection === 'architecture' && <DatabaseSchemaView />}
              </motion.div>
            </AnimatePresence>
          </main>

          {/* Minimal Light Pastel 2-Row Footer */}
          <MinimalFooter
            activeSection={activeSection}
            friendsCount={friends.length}
            onSelectSection={setActiveSection}
            onOpenFriendModal={() => setIsFriendModalOpen(true)}
          />
        </>
      )}

      {/* Friend Manager Modal */}
      <FriendManagerModal
        isOpen={isFriendModalOpen}
        onClose={() => setIsFriendModalOpen(false)}
        currentUser={currentUser}
        friends={friends}
        incomingRequests={incomingFriendRequests}
        outgoingRequests={outgoingFriendRequests}
        onProfileUpdated={setCurrentUser}
        activeRoomCode={activeCheeseRoom?.roomCode}
        onInviteFriendToActiveRoom={handleInviteFriendToActiveRoom}
      />
    </div>
  );
}
