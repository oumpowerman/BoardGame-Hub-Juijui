/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { BoardGame, PlayerRankingEntry } from './types/boardgame';
import { ActiveSection } from './components/Navbar';
import {
  CafeRouteCurtain,
  useCafeRouteTransition,
} from './components/transitions/CafeRouteCurtain';
import { buildDefaultUserRankingEntry } from './utils/leaderboardMapper';
import { getHubSectionRank } from './utils/hubNavigationMotion';
import type { FirestoreRoom } from './firebase/table/types';
import { computeSeatQuotaStatus } from './firebase/commercialService';
import { useAppAuthAndCommercial } from './hooks/useAppAuthAndCommercial';
import { useAppRealtimeSocial } from './hooks/useAppRealtimeSocial';
import { useAppGameLauncher } from './hooks/useAppGameLauncher';
import { AppAccessGates } from './components/app/AppAccessGates';
import { AppHubWorkspace } from './components/app/AppHubWorkspace';

export default function App() {
  const { curtainState, triggerTransition: triggerCafeTransition } =
    useCafeRouteTransition();

  // Navigation section & shared workspace session flags
  const [[activeSection, sectionDirection], setSectionState] = useState<
    [ActiveSection, number]
  >(['catalog', 1]);
  const [forumGameFilter, setForumGameFilter] =
    useState<'all' | BoardGame['slug']>('all');
  const [isFriendModalOpen, setIsFriendModalOpen] = useState<boolean>(false);
  const [activeCheeseRoom, setActiveCheeseRoom] =
    useState<FirestoreRoom | null>(null);
  const [isIpadBoardActive, setIsIpadBoardActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'board';
  });

  // Live notification toast banner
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

  // 1. Auth Session Boot & Commercial Entitlements Hook
  const auth = useAppAuthAndCommercial({
    activeCheeseRoom,
    showLiveNotification,
    triggerCafeTransition,
  });

  // 2. Real-Time Social, Active Rooms, Leaderboard & Wake Lock Hook
  const social = useAppRealtimeSocial({
    currentUser: auth.currentUser,
    setCurrentUser: auth.setCurrentUser,
    activeSection,
    activeCheeseRoom,
    isIpadBoardActive,
    showLiveNotification,
  });

  // 3. Game Launcher, Room Resolver & Scene Transitions Hook
  const launcher = useAppGameLauncher({
    currentUser: auth.currentUser,
    commercialConfig: auth.commercialConfig,
    firestoreRooms: social.firestoreRooms,
    navigateToSection,
    setActiveCheeseRoom,
    setIsIpadBoardActive,
    onOpenLockedGameModal: (ctx) => {
      auth.setLockedGameContext(ctx);
      auth.setIsSeatModalOpen(true);
    },
    onCloseModalsBeforeRoomJoin: () => {
      auth.setIsSeatModalOpen(false);
      auth.setLockedGameContext(null);
      setIsFriendModalOpen(false);
    },
    showLiveNotification,
  });

  const handleSignOutWithReset = () =>
    auth.handleSignOut(() => {
      setIsIpadBoardActive(false);
      navigateToSection('catalog');
    });

  const needsPreAuthGate =
    auth.isCheckingAuth ||
    (auth.isMaintenanceActive &&
      !auth.isAuthenticatedAdmin &&
      !(auth.showAdminLoginDuringMaintenance && !auth.currentUser)) ||
    !auth.currentUser;

  let renderedScreen: React.ReactNode;

  if (needsPreAuthGate || !auth.currentUser) {
    renderedScreen = (
      <AppAccessGates
        isCheckingAuth={auth.isCheckingAuth}
        isMaintenanceActive={auth.isMaintenanceActive}
        isAuthenticatedAdmin={auth.isAuthenticatedAdmin}
        showAdminLoginDuringMaintenance={auth.showAdminLoginDuringMaintenance}
        currentUser={auth.currentUser}
        guestView={auth.guestView}
        pendingCouponCode={auth.pendingCouponCode}
        commercialConfig={auth.commercialConfig}
        quotaStatus={null}
        roomInvites={social.roomInvites}
        onRefreshMaintenanceStatus={auth.handleRefreshMaintenanceStatus}
        onOpenAdminLoginDuringMaintenance={() => {
          auth.setShowAdminLoginDuringMaintenance(true);
          auth.setGuestView('auth');
        }}
        onSignOutFromMaintenance={() => {
          auth.setShowAdminLoginDuringMaintenance(false);
          void handleSignOutWithReset();
        }}
        onEnterAuthFromLanding={() => {
          triggerCafeTransition(() => auth.setGuestView('auth'), 'forward');
        }}
        onSubmitCouponAndLogin={(couponCode) => {
          triggerCafeTransition(() => {
            auth.setPendingCouponCode(couponCode);
            auth.setGuestView('auth');
          }, 'forward');
        }}
        onBackToLanding={() => {
          if (auth.showAdminLoginDuringMaintenance) {
            auth.setShowAdminLoginDuringMaintenance(false);
            return;
          }
          triggerCafeTransition(() => auth.setGuestView('landing'), 'backward');
        }}
        onLoginSuccess={(profile) =>
          auth.handleLoginSuccess(profile, navigateToSection)
        }
        onUserUpdated={auth.setCurrentUser}
        onSignOutFromQuotaGate={handleSignOutWithReset}
        onJoinRoomByCode={launcher.handleJoinRoomByCodeFromHub}
        onAcceptRoomInvite={launcher.handleAcceptRoomInvite}
      />
    );
  } else {
    const quotaStatus = computeSeatQuotaStatus(
      auth.currentUser,
      auth.commercialConfig,
      auth.userLicenseDoc,
      isIpadBoardActive || launcher.initialBoardMode
    );
    const isGuestBypassingBaseQuota =
      launcher.hasGuestRoomPass && quotaStatus.reason === 'base_quota_full';

    if (
      !quotaStatus.allowed &&
      !auth.isSuperAdmin &&
      !isGuestBypassingBaseQuota
    ) {
      renderedScreen = (
        <AppAccessGates
          isCheckingAuth={false}
          isMaintenanceActive={false}
          isAuthenticatedAdmin={auth.isAuthenticatedAdmin}
          showAdminLoginDuringMaintenance={false}
          currentUser={auth.currentUser}
          guestView={auth.guestView}
          pendingCouponCode={auth.pendingCouponCode}
          commercialConfig={auth.commercialConfig}
          quotaStatus={quotaStatus}
          roomInvites={social.roomInvites}
          onRefreshMaintenanceStatus={auth.handleRefreshMaintenanceStatus}
          onOpenAdminLoginDuringMaintenance={() => {}}
          onSignOutFromMaintenance={() => void handleSignOutWithReset()}
          onEnterAuthFromLanding={() => {}}
          onSubmitCouponAndLogin={() => {}}
          onBackToLanding={() => {}}
          onLoginSuccess={() => {}}
          onUserUpdated={auth.setCurrentUser}
          onSignOutFromQuotaGate={handleSignOutWithReset}
          onJoinRoomByCode={launcher.handleJoinRoomByCodeFromHub}
          onAcceptRoomInvite={launcher.handleAcceptRoomInvite}
        />
      );
    } else {
      const currentUserEntry: PlayerRankingEntry =
        social.leaderboard.find((e) => e.id === auth.currentUser?.uid) ||
        buildDefaultUserRankingEntry(
          auth.currentUser.uid,
          auth.currentUser.accountName || 'Player'
        );

      renderedScreen = (
        <AppHubWorkspace
          currentUser={auth.currentUser}
          currentUserEntry={currentUserEntry}
          commercialConfig={auth.commercialConfig}
          quotaStatus={quotaStatus}
          isSuperAdmin={auth.isSuperAdmin}
          isMaintenanceActive={auth.isMaintenanceActive}
          isAuthenticatedAdmin={auth.isAuthenticatedAdmin}
          activeSection={activeSection}
          sectionDirection={sectionDirection}
          forumGameFilter={forumGameFilter}
          onSelectForumGameFilter={setForumGameFilter}
          sceneTransition={launcher.sceneTransition}
          liveBanner={liveBanner}
          friends={social.friends}
          incomingFriendRequests={social.incomingFriendRequests}
          outgoingFriendRequests={social.outgoingFriendRequests}
          roomInvites={social.roomInvites}
          firestoreRooms={social.firestoreRooms}
          leaderboard={social.leaderboard}
          liveRoomCountsByGame={social.liveRoomCountsByGame}
          activeCheeseRoom={activeCheeseRoom}
          initialRoomCode={launcher.initialRoomCode}
          initialBoardMode={launcher.initialBoardMode}
          isFriendModalOpen={isFriendModalOpen}
          isSeatModalOpen={auth.isSeatModalOpen}
          lockedGameContext={auth.lockedGameContext}
          onNavigateToSection={navigateToSection}
          onEnterGame={launcher.handleEnterGame}
          onExitGameToSection={launcher.handleExitGameToSection}
          onSetActiveCheeseRoom={setActiveCheeseRoom}
          onSetIpadBoardActive={setIsIpadBoardActive}
          onOpenFriendModal={() => setIsFriendModalOpen(true)}
          onCloseFriendModal={() => setIsFriendModalOpen(false)}
          onOpenSeatModal={(lockedCtx) => {
            auth.setLockedGameContext(lockedCtx ?? null);
            auth.setIsSeatModalOpen(true);
          }}
          onCloseSeatModal={() => {
            auth.setIsSeatModalOpen(false);
            auth.setLockedGameContext(null);
          }}
          onSignOut={handleSignOutWithReset}
          onUserUpdated={auth.setCurrentUser}
          onConfigUpdated={auth.setCommercialConfig}
          onInviteFriendToActiveRoom={social.handleInviteFriendToActiveRoom}
          onJoinRoomByCodeFromHub={launcher.handleJoinRoomByCodeFromHub}
          onJoinRoomAsIpadBoardFromHub={
            launcher.handleJoinRoomAsIpadBoardFromHub
          }
          onAcceptRoomInvite={launcher.handleAcceptRoomInvite}
          onDismissRoomInvite={launcher.handleDismissRoomInvite}
          showLiveNotification={showLiveNotification}
        />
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
