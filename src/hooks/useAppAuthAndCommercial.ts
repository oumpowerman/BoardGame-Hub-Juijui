import { useEffect, useState } from 'react';
import { getPluginBySlug } from '../config/gameRegistry';
import type { FirestoreRoom } from '../firebase/table/types';
import { syncHostActiveRoomCapacity } from '../firebase/table/roomLifecycleService';
import { getClientUid, setCustomClientUid, signOutAccount } from '../firebase/config';
import { getActiveSupabaseSession } from '../services/supabaseBrowserClient';
import {
  clearInMemoryEnterpriseToken,
  exchangeEnterpriseSession,
} from '../services/enterpriseAuthSession';
import { UserProfile, getUserProfile } from '../firebase/userService';
import {
  CommercialConfigDoc,
  LicensePackageDoc,
  buildDefaultCommercialConfig,
  claimActiveSeatIfAvailable,
  getOrCreateCommercialConfig,
  isAuthenticatedSuperAdminUser,
  isSuperAdminUser,
  listenToCommercialConfig,
  listenToLicensePackage,
  redeemLicenseKeyForUser,
  syncUserProfileToEnterprise,
} from '../firebase/commercialService';
import { setRuntimeCommercialSnapshot } from '../utils/packageEntitlement';
import { syncRuntimeAppBranding } from '../utils/appBrandingRuntime';
import type { LockedGameUpgradeContext } from '../components/admin/PackageSeatManagerModal';
import type { ActiveSection } from '../components/Navbar';

interface UseAppAuthAndCommercialParams {
  activeCheeseRoom: FirestoreRoom | null;
  showLiveNotification: (text: string) => void;
  triggerCafeTransition: (
    onMidpoint: () => void,
    direction?: 'forward' | 'backward'
  ) => void;
}

export function useAppAuthAndCommercial({
  activeCheeseRoom,
  showLiveNotification,
  triggerCafeTransition,
}: UseAppAuthAndCommercialParams) {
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
  const [pendingCouponCode, setPendingCouponCode] = useState<string | null>(null);

  const [commercialConfig, setCommercialConfig] = useState<CommercialConfigDoc>(
    () => buildDefaultCommercialConfig()
  );
  const [userLicenseDoc, setUserLicenseDoc] =
    useState<LicensePackageDoc | null>(null);
  const [isSeatModalOpen, setIsSeatModalOpen] = useState<boolean>(false);
  const [lockedGameContext, setLockedGameContext] =
    useState<LockedGameUpgradeContext | null>(null);
  const [
    showAdminLoginDuringMaintenance,
    setShowAdminLoginDuringMaintenance,
  ] = useState<boolean>(false);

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

  // Listen to Commercial Seat Quota Config & User's License Package in real time
  useEffect(() => {
    const unsubConfig = listenToCommercialConfig(setCommercialConfig);
    return () => unsubConfig();
  }, []);

  useEffect(() => {
    syncRuntimeAppBranding(commercialConfig.appBranding);
  }, [commercialConfig.appBranding]);

  useEffect(() => {
    if (!currentUser?.licenseKey) {
      setUserLicenseDoc(null);
      return;
    }
    const unsubLic = listenToLicensePackage(
      currentUser.licenseKey,
      setUserLicenseDoc
    );
    return () => unsubLic();
  }, [currentUser?.licenseKey]);

  // Sync runtime snapshot & host active room capacity
  useEffect(() => {
    setRuntimeCommercialSnapshot({
      user: currentUser,
      config: commercialConfig,
      licenseDoc: userLicenseDoc,
    });
    if (
      currentUser?.uid &&
      activeCheeseRoom?.id &&
      activeCheeseRoom.hostId === currentUser.uid
    ) {
      void syncHostActiveRoomCapacity(activeCheeseRoom.id, currentUser);
    }
  }, [
    currentUser,
    commercialConfig,
    userLicenseDoc,
    activeCheeseRoom?.id,
    activeCheeseRoom?.hostId,
  ]);

  // Sync user profile to Enterprise PostgreSQL & claim active seat
  useEffect(() => {
    if (!currentUser?.uid) return;
    void syncUserProfileToEnterprise(currentUser)
      .then(() =>
        claimActiveSeatIfAvailable(currentUser, commercialConfig, userLicenseDoc)
      )
      .catch(() => {});
  }, [
    currentUser?.uid,
    currentUser?.licenseKey,
    commercialConfig.baseMaxSeats,
  ]);

  const handleRefreshMaintenanceStatus = async (): Promise<boolean> => {
    const latest = await getOrCreateCommercialConfig();
    setCommercialConfig(latest);
    return !latest.maintenanceMode;
  };

  const handleLoginSuccess = (
    profile: UserProfile,
    onNavigateSection: (section: ActiveSection) => void
  ) => {
    const queuedCode = pendingCouponCode;
    setShowAdminLoginDuringMaintenance(false);
    triggerCafeTransition(() => {
      setCurrentUser(profile);
      onNavigateSection(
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
  };

  const handleSignOut = async (onAfterSignOut: () => void) => {
    clearInMemoryEnterpriseToken();
    await signOutAccount();
    triggerCafeTransition(() => {
      setCurrentUser(null);
      setGuestView('landing');
      onAfterSignOut();
    }, 'backward');
  };

  const isMaintenanceActive = Boolean(commercialConfig.maintenanceMode);
  const isAuthenticatedAdmin = isAuthenticatedSuperAdminUser(
    currentUser,
    commercialConfig
  );
  const isSuperAdmin = currentUser
    ? isSuperAdminUser(currentUser, commercialConfig)
    : false;

  return {
    currentUser,
    setCurrentUser,
    isCheckingAuth,
    guestView,
    setGuestView,
    pendingCouponCode,
    setPendingCouponCode,
    commercialConfig,
    setCommercialConfig,
    userLicenseDoc,
    isSeatModalOpen,
    setIsSeatModalOpen,
    lockedGameContext,
    setLockedGameContext,
    showAdminLoginDuringMaintenance,
    setShowAdminLoginDuringMaintenance,
    isMaintenanceActive,
    isAuthenticatedAdmin,
    isSuperAdmin,
    handleRefreshMaintenanceStatus,
    handleLoginSuccess,
    handleSignOut,
  };
}
