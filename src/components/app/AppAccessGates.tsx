import React, { Suspense } from 'react';
import { LandingPageScreen } from '../landing/LandingPageScreen';
import { ServerMaintenanceScreen } from '../common/ServerMaintenanceScreen';
import {
  AuthScreenSkeleton,
  RouteLoadErrorBoundary,
} from '../ui/RouteLoadBoundary';
import {
  CommercialConfigDoc,
  SeatQuotaEvaluationResult,
  claimActiveSeatIfAvailable,
} from '../../firebase/commercialService';
import { RoomInviteDoc, UserProfile } from '../../firebase/userService';
import {
  LazyAuthAccountScreen,
  LazySeatQuotaGateScreen,
} from './lazyAppScreens';

interface AppAccessGatesProps {
  isCheckingAuth: boolean;
  isMaintenanceActive: boolean;
  isAuthenticatedAdmin: boolean;
  showAdminLoginDuringMaintenance: boolean;
  currentUser: UserProfile | null;
  guestView: 'landing' | 'auth';
  pendingCouponCode: string | null;
  commercialConfig: CommercialConfigDoc;
  quotaStatus: SeatQuotaEvaluationResult | null;
  roomInvites: RoomInviteDoc[];
  onRefreshMaintenanceStatus: () => Promise<boolean>;
  onOpenAdminLoginDuringMaintenance: () => void;
  onSignOutFromMaintenance: () => void;
  onEnterAuthFromLanding: () => void;
  onSubmitCouponAndLogin: (couponCode: string) => void;
  onBackToLanding: () => void;
  onLoginSuccess: (profile: UserProfile) => void;
  onUserUpdated: (profile: UserProfile) => void;
  onSignOutFromQuotaGate: () => Promise<void>;
  onJoinRoomByCode: (code: string) => Promise<void>;
  onAcceptRoomInvite: (invite: RoomInviteDoc) => Promise<void>;
}

export const AppAccessGates: React.FC<AppAccessGatesProps> = ({
  isCheckingAuth,
  isMaintenanceActive,
  isAuthenticatedAdmin,
  showAdminLoginDuringMaintenance,
  currentUser,
  guestView,
  pendingCouponCode,
  commercialConfig,
  quotaStatus,
  roomInvites,
  onRefreshMaintenanceStatus,
  onOpenAdminLoginDuringMaintenance,
  onSignOutFromMaintenance,
  onEnterAuthFromLanding,
  onSubmitCouponAndLogin,
  onBackToLanding,
  onLoginSuccess,
  onUserUpdated,
  onSignOutFromQuotaGate,
  onJoinRoomByCode,
  onAcceptRoomInvite,
}) => {
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7] text-slate-600 text-sm font-semibold">
        กำลังตรวจสอบสถานะบัญชีของคุณ...
      </div>
    );
  }

  if (
    isMaintenanceActive &&
    !isAuthenticatedAdmin &&
    !(showAdminLoginDuringMaintenance && !currentUser)
  ) {
    return (
      <ServerMaintenanceScreen
        config={commercialConfig}
        currentUserName={currentUser?.accountName}
        onRefreshStatus={onRefreshMaintenanceStatus}
        onOpenAdminLogin={onOpenAdminLoginDuringMaintenance}
        onSignOut={currentUser ? onSignOutFromMaintenance : undefined}
      />
    );
  }

  if (!currentUser) {
    // STEP 1 GATE: Public Landing Page -> Login & Set Account Name
    if (guestView === 'landing' && !showAdminLoginDuringMaintenance) {
      return (
        <LandingPageScreen
          config={commercialConfig}
          onEnterAuth={onEnterAuthFromLanding}
          onSubmitCouponAndLogin={onSubmitCouponAndLogin}
        />
      );
    }

    return (
      <RouteLoadErrorBoundary resetKey="auth-screen">
        <Suspense fallback={<AuthScreenSkeleton />}>
          <LazyAuthAccountScreen
            onBackToLanding={onBackToLanding}
            pendingCouponCode={pendingCouponCode}
            onLoginSuccess={onLoginSuccess}
          />
        </Suspense>
      </RouteLoadErrorBoundary>
    );
  }

  // STEP 2 GATE (Option B): Block the 5th account when the 4-seat quota is full (unless joining a host's room)
  if (quotaStatus) {
    return (
      <RouteLoadErrorBoundary resetKey="seat-quota-gate">
        <Suspense fallback={<AuthScreenSkeleton />}>
          <LazySeatQuotaGateScreen
            currentUser={currentUser}
            config={commercialConfig}
            quotaStatus={quotaStatus}
            onUserUpdated={onUserUpdated}
            onRecheckQuota={async () => {
              await claimActiveSeatIfAvailable(currentUser);
            }}
            onSignOut={onSignOutFromQuotaGate}
            roomInvites={roomInvites}
            onJoinRoomByCode={onJoinRoomByCode}
            onAcceptRoomInvite={onAcceptRoomInvite}
          />
        </Suspense>
      </RouteLoadErrorBoundary>
    );
  }

  return null;
};
