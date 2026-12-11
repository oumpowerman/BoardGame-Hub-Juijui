import React, { Suspense, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Wrench } from 'lucide-react';
import { BOARD_GAMES } from '../../data/seedData';
import { BoardGame, PlayerRankingEntry } from '../../types/boardgame';
import { ActiveSection, Navbar } from '../Navbar';
import { MinimalFooter } from '../layout/MinimalFooter';
import {
  GameSceneTransition,
  TransitionGameVariant,
} from '../transitions/GameSceneTransition';
import {
  AdminDashboardSkeleton,
  HubSectionSkeleton,
  RouteLoadErrorBoundary,
} from '../ui/RouteLoadBoundary';
import {
  GAME_REGISTRY_BY_SLUG,
  PlayableGameSlug,
  getPluginBySection,
  isPlayableGameSlug,
} from '../../config/gameRegistry';
import type { FirestoreRoom } from '../../firebase/table/types';
import {
  FriendRequestDoc,
  RoomInviteDoc,
  UserProfile,
  sendRoomInviteToFriend,
} from '../../firebase/userService';
import {
  CommercialConfigDoc,
  SeatQuotaEvaluationResult,
} from '../../firebase/commercialService';
import type { LockedGameUpgradeContext } from '../admin/PackageSeatManagerModal';
import {
  buildLockedGamesMap,
  getTierDisplayLabel,
} from '../../utils/packageEntitlement';
import { createHubSectionVariants } from '../../utils/hubNavigationMotion';
import type { SceneTransitionState } from '../../hooks/useAppGameLauncher';
import { useCommunityThreads } from '../../hooks/useCommunityThreads';
import {
  LazyDatabaseSchemaView,
  LazyFriendManagerModal,
  LazyGameCatalogGrid,
  LazyGameSubForum,
  LazyLeaderboardSection,
  LazyPackageSeatManagerModal,
  LazySuperAdminDashboardScreen,
} from './lazyAppScreens';

interface AppHubWorkspaceProps {
  currentUser: UserProfile;
  currentUserEntry: PlayerRankingEntry;
  commercialConfig: CommercialConfigDoc;
  quotaStatus: SeatQuotaEvaluationResult;
  isSuperAdmin: boolean;
  isMaintenanceActive: boolean;
  isAuthenticatedAdmin: boolean;
  activeSection: ActiveSection;
  sectionDirection: number;
  forumGameFilter: 'all' | BoardGame['slug'];
  onSelectForumGameFilter: (slug: 'all' | BoardGame['slug']) => void;
  sceneTransition: SceneTransitionState;
  liveBanner: string | null;
  friends: UserProfile[];
  incomingFriendRequests: FriendRequestDoc[];
  outgoingFriendRequests: FriendRequestDoc[];
  roomInvites: RoomInviteDoc[];
  firestoreRooms: FirestoreRoom[];
  leaderboard: PlayerRankingEntry[];
  liveRoomCountsByGame: Record<string, number>;
  activeCheeseRoom: FirestoreRoom | null;
  initialRoomCode: string;
  initialBoardMode: boolean;
  isFriendModalOpen: boolean;
  isSeatModalOpen: boolean;
  lockedGameContext: LockedGameUpgradeContext | null;
  onNavigateToSection: (section: ActiveSection) => void;
  onEnterGame: (
    slug: PlayableGameSlug,
    roomCode?: string,
    asIpadBoard?: boolean
  ) => void;
  onExitGameToSection: (
    targetSection?: ActiveSection,
    fromVariant?: TransitionGameVariant
  ) => void;
  onSetActiveCheeseRoom: (room: FirestoreRoom | null) => void;
  onSetIpadBoardActive: (active: boolean) => void;
  onOpenFriendModal: () => void;
  onCloseFriendModal: () => void;
  onOpenSeatModal: (lockedCtx?: LockedGameUpgradeContext | null) => void;
  onCloseSeatModal: () => void;
  onSignOut: () => Promise<void>;
  onUserUpdated: (profile: UserProfile) => void;
  onConfigUpdated: (config: CommercialConfigDoc) => void;
  onInviteFriendToActiveRoom: (friend: UserProfile) => Promise<void>;
  onJoinRoomByCodeFromHub: (code: string) => Promise<void>;
  onJoinRoomAsIpadBoardFromHub: (code: string) => Promise<void>;
  onAcceptRoomInvite: (invite: RoomInviteDoc) => Promise<void>;
  onDismissRoomInvite: (inviteId: string) => Promise<void>;
  showLiveNotification: (text: string) => void;
}

export const AppHubWorkspace: React.FC<AppHubWorkspaceProps> = ({
  currentUser,
  currentUserEntry,
  commercialConfig,
  quotaStatus,
  isSuperAdmin,
  isMaintenanceActive,
  isAuthenticatedAdmin,
  activeSection,
  sectionDirection,
  forumGameFilter,
  onSelectForumGameFilter,
  sceneTransition,
  liveBanner,
  friends,
  incomingFriendRequests,
  outgoingFriendRequests,
  roomInvites,
  firestoreRooms,
  leaderboard,
  liveRoomCountsByGame,
  activeCheeseRoom,
  initialRoomCode,
  initialBoardMode,
  isFriendModalOpen,
  isSeatModalOpen,
  lockedGameContext,
  onNavigateToSection,
  onEnterGame,
  onExitGameToSection,
  onSetActiveCheeseRoom,
  onSetIpadBoardActive,
  onOpenFriendModal,
  onCloseFriendModal,
  onOpenSeatModal,
  onCloseSeatModal,
  onSignOut,
  onUserUpdated,
  onConfigUpdated,
  onInviteFriendToActiveRoom,
  onJoinRoomByCodeFromHub,
  onJoinRoomAsIpadBoardFromHub,
  onAcceptRoomInvite,
  onDismissRoomInvite,
  showLiveNotification,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const hubSectionVariants = useMemo(
    () => createHubSectionVariants(prefersReducedMotion),
    [prefersReducedMotion]
  );

  const {
    threads,
    handleCreateThread,
    handleAddComment,
    handleLikeThread,
  } = useCommunityThreads({
    authorName: currentUser.accountName || 'Player',
    authorRankTitle: currentUserEntry.rankTitle,
    authorElo: currentUserEntry.overallElo,
  });

  const handleOpenGameSubForum = (slug: BoardGame['slug']) => {
    onSelectForumGameFilter(slug);
    onNavigateToSection('sub-forums');
  };

  const activeGamePlugin = getPluginBySection(activeSection);
  const lockedGamesMap = buildLockedGamesMap(
    currentUser,
    commercialConfig,
    isSuperAdmin
  );
  const seatQuotaLabel = `${getTierDisplayLabel(currentUser.packageTier)} · ${
    quotaStatus.currentSeats
  }/${quotaStatus.maxSeats}`;

  return (
    <div
      id="top"
      className="min-h-dvh flex flex-col bg-[#FAF7F2] text-[#1C1917] w-full max-w-full overflow-x-clip"
    >
      {isMaintenanceActive && isAuthenticatedAdmin && (
        <div
          role="status"
          aria-live="polite"
          className="w-full bg-rose-600 text-white px-4 py-2 text-xs sm:text-sm font-semibold flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 z-[55]"
        >
          <span className="inline-flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span>
              โหมดปิดปรับปรุงเซิร์ฟเวอร์กำลังเปิดอยู่ — ผู้เล่นทั่วไปยังไม่สามารถเข้าใช้งานได้
            </span>
          </span>
          {activeSection !== 'admin-dashboard' && (
            <button
              type="button"
              onClick={() => {
                if (activeGamePlugin) {
                  onExitGameToSection('admin-dashboard', activeGamePlugin.slug);
                } else {
                  onNavigateToSection('admin-dashboard');
                }
              }}
              className="px-2.5 py-0.5 rounded-lg bg-white text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
            >
              เปิดหน้าแอดมินเพื่อเปิดเซิร์ฟเวอร์
            </button>
          )}
        </div>
      )}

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
                initialBoardMode,
                onBackToCatalog: () =>
                  onExitGameToSection('catalog', activeGamePlugin.slug),
                onOpenFriendModal,
                onActiveRoomChange: onSetActiveCheeseRoom,
                onIpadBoardModeChange: onSetIpadBoardActive,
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
        </RouteLoadErrorBoundary>
      ) : (
        <>
          <Navbar
            activeSection={activeSection}
            onSelectSection={(sec) => {
              const plugin = getPluginBySection(sec);
              if (plugin) {
                onEnterGame(plugin.slug);
              } else {
                onNavigateToSection(sec);
              }
            }}
            onEnterGame={(slug) => onEnterGame(slug)}
            onOpenFriendModal={onOpenFriendModal}
            onOpenSeatModal={() => onOpenSeatModal(null)}
            onSignOut={onSignOut}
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
                        onEnterGame={(slug) => onEnterGame(slug)}
                        onOpenGameSubForum={handleOpenGameSubForum}
                        onResetFilter={() => {}}
                        lockedGamesMap={lockedGamesMap}
                        onLockedGameClick={(slug, requiredTierName) => {
                          const plugin = GAME_REGISTRY_BY_SLUG[slug];
                          onOpenSeatModal({
                            gameTitle: plugin?.navTitle || slug,
                            requiredTierName,
                          });
                        }}
                        onOpenUpgradeModal={() => onOpenSeatModal(null)}
                        roomInvites={roomInvites}
                        onJoinRoomByCode={onJoinRoomByCodeFromHub}
                        onJoinRoomAsIpadBoard={onJoinRoomAsIpadBoardFromHub}
                        onAcceptRoomInvite={onAcceptRoomInvite}
                        onDismissRoomInvite={onDismissRoomInvite}
                        tutorialVideosMap={commercialConfig.gameTutorialVideos}
                      />
                    )}

                    {activeSection === 'sub-forums' && (
                      <LazyGameSubForum
                        threads={threads}
                        games={BOARD_GAMES}
                        selectedGameFilter={forumGameFilter}
                        onSelectGameFilter={onSelectForumGameFilter}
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
                          const targetSlug: PlayableGameSlug =
                            isPlayableGameSlug(gameSlug)
                              ? gameSlug
                              : 'cheese-thief';
                          onEnterGame(targetSlug);
                        }}
                      />
                    )}

                    {activeSection === 'architecture' && (
                      <LazyDatabaseSchemaView />
                    )}

                    {activeSection === 'admin-dashboard' && isSuperAdmin && (
                      <LazySuperAdminDashboardScreen
                        currentUser={currentUser}
                        config={commercialConfig}
                        activeRooms={firestoreRooms}
                        onBackToCatalog={() => onNavigateToSection('catalog')}
                        onConfigUpdated={onConfigUpdated}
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
            onSelectSection={onNavigateToSection}
            onOpenFriendModal={onOpenFriendModal}
          />
        </>
      )}

      {isFriendModalOpen && (
        <Suspense fallback={null}>
          <LazyFriendManagerModal
            isOpen={isFriendModalOpen}
            onClose={onCloseFriendModal}
            currentUser={currentUser}
            friends={friends}
            incomingRequests={incomingFriendRequests}
            outgoingRequests={outgoingFriendRequests}
            roomInvites={roomInvites}
            onProfileUpdated={onUserUpdated}
            activeRoomCode={activeCheeseRoom?.roomCode}
            onInviteFriendToActiveRoom={onInviteFriendToActiveRoom}
            onAcceptRoomInvite={onAcceptRoomInvite}
            onDismissRoomInvite={onDismissRoomInvite}
          />
        </Suspense>
      )}

      {isSeatModalOpen && (
        <Suspense fallback={null}>
          <LazyPackageSeatManagerModal
            isOpen={isSeatModalOpen}
            onClose={onCloseSeatModal}
            currentUser={currentUser}
            config={commercialConfig}
            quotaStatus={quotaStatus}
            isSuperAdmin={isSuperAdmin}
            onUserUpdated={onUserUpdated}
            onOpenAdminDashboard={() => onNavigateToSection('admin-dashboard')}
            lockedGameContext={lockedGameContext}
            onJoinRoomByCode={onJoinRoomByCodeFromHub}
          />
        </Suspense>
      )}
    </div>
  );
};
