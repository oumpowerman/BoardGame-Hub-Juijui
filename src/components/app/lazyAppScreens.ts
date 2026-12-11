import { lazy } from 'react';

export const LazyAuthAccountScreen = lazy(() =>
  import('../auth/AuthAccountScreen').then((mod) => ({
    default: mod.AuthAccountScreen,
  }))
);

export const LazyGameCatalogGrid = lazy(() =>
  import('../GameCatalogGrid').then((mod) => ({
    default: mod.GameCatalogGrid,
  }))
);

export const LazyGameSubForum = lazy(() =>
  import('../GameSubForum').then((mod) => ({
    default: mod.GameSubForum,
  }))
);

export const LazyLeaderboardSection = lazy(() =>
  import('../LeaderboardSection').then((mod) => ({
    default: mod.LeaderboardSection,
  }))
);

export const LazyDatabaseSchemaView = lazy(() =>
  import('../DatabaseSchemaView').then((mod) => ({
    default: mod.DatabaseSchemaView,
  }))
);

export const LazySuperAdminDashboardScreen = lazy(() =>
  import('../admin/SuperAdminDashboardScreen').then((mod) => ({
    default: mod.SuperAdminDashboardScreen,
  }))
);

export const LazySeatQuotaGateScreen = lazy(() =>
  import('../admin/SeatQuotaGateScreen').then((mod) => ({
    default: mod.SeatQuotaGateScreen,
  }))
);

export const LazyFriendManagerModal = lazy(() =>
  import('../friends/FriendManagerModal').then((mod) => ({
    default: mod.FriendManagerModal,
  }))
);

export const LazyPackageSeatManagerModal = lazy(() =>
  import('../admin/PackageSeatManagerModal').then((mod) => ({
    default: mod.PackageSeatManagerModal,
  }))
);
