import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UserProfile } from '../../../firebase/userService';
import {
  AdminUserSortBy,
  CommercialConfigDoc,
  PaginatedResponse,
  adminUpdateUserCommercialStatus,
  bulkUpdateUsersTierByAdmin,
  fetchAdminUsersPaginated,
} from '../../../firebase/commercialService';
import {
  CorePackageTierId,
  getEffectivePackageTiers,
  getTierDisplayLabel,
} from '../../../utils/packageEntitlement';
import { downloadAdminCsvFile } from '../../../utils/adminCsvExport';
import { UserFilterId, isUserAdminAccount } from './usersTabTypes';

export interface UseSuperAdminUsersParams {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  onTotalCountChange: (total: number) => void;
  onUsersMutated?: () => void;
  initialFilter: UserFilterId;
  refreshTrigger: number;
}

export function useSuperAdminUsers({
  config,
  notify,
  onTotalCountChange,
  onUsersMutated,
  initialFilter,
  refreshTrigger,
}: UseSuperAdminUsersParams) {
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [filter, setFilter] = useState<UserFilterId>(initialFilter);
  const [sortBy, setSortBy] = useState<AdminUserSortBy>('last_seen_desc');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [pageJumpInput, setPageJumpInput] = useState<string>('');

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Bulk selection & actions state
  const [selectedUids, setSelectedUids] = useState<Set<string>>(new Set());
  const [bulkTier, setBulkTier] = useState<CorePackageTierId>('pro');
  const [confirmBulkApply, setConfirmBulkApply] = useState<boolean>(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState<boolean>(false);

  // Customer detail slide-over drawer
  const [inspectingUser, setInspectingUser] = useState<UserProfile | null>(null);

  // 2-step ban confirmation state
  const [confirmBanUser, setConfirmBanUser] = useState<UserProfile | null>(null);
  const [banReasonInput, setBanReasonInput] = useState<string>('');

  // Quick coupon assignment state
  const [assignCouponUser, setAssignCouponUser] = useState<UserProfile | null>(
    null
  );
  const [couponCodeInput, setCouponCodeInput] = useState<string>('');

  const [paged, setPaged] = useState<PaginatedResponse<UserProfile>>({
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 20,
    totalPages: 1,
  });

  const hasLoadedRef = useRef<boolean>(false);
  const lastRefreshTriggerRef = useRef<number>(refreshTrigger);

  useEffect(() => {
    setFilter(initialFilter);
    setPage(1);
    setSelectedUids(new Set());
  }, [initialFilter]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadUsers = useCallback(
    async (opts?: { silent?: boolean }) => {
      const showSkeleton = !opts?.silent && !hasLoadedRef.current;
      if (showSkeleton) {
        setIsInitialLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setErrorMsg(null);

      try {
        const res = await fetchAdminUsersPaginated({
          search: debouncedSearch,
          filter,
          sortBy,
          page,
          pageSize,
        });
        setPaged(res);
        hasLoadedRef.current = true;
        if (!debouncedSearch && filter === 'all') {
          onTotalCountChange(res.totalCount);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้'
        );
      } finally {
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [debouncedSearch, filter, sortBy, page, pageSize, onTotalCountChange]
  );

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (refreshTrigger === lastRefreshTriggerRef.current) return;
    lastRefreshTriggerRef.current = refreshTrigger;
    if (!hasLoadedRef.current) return;
    void loadUsers({ silent: true });
  }, [refreshTrigger, loadUsers]);

  const selectableItems = useMemo(
    () => paged.items.filter((u) => !isUserAdminAccount(u)),
    [paged.items]
  );

  const allSelectableChecked =
    selectableItems.length > 0 &&
    selectableItems.every((u) => selectedUids.has(u.uid));

  const toggleSelectAll = () => {
    setConfirmBulkApply(false);
    if (allSelectableChecked) {
      setSelectedUids(new Set());
    } else {
      setSelectedUids(new Set(selectableItems.map((u) => u.uid)));
    }
  };

  const toggleSelectRow = (uid: string) => {
    setConfirmBulkApply(false);
    setSelectedUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedUids(new Set());
    setConfirmBulkApply(false);
  };

  const handleSortChange = (nextSort: AdminUserSortBy) => {
    setSortBy(nextSort);
    setPage(1);
    setSelectedUids(new Set());
  };

  const handlePageSizeChange = (nextPageSize: number) => {
    setPageSize(nextPageSize);
    setPage(1);
    setSelectedUids(new Set());
  };

  const handleFilterChange = (nextFilter: UserFilterId) => {
    setFilter(nextFilter);
    setPage(1);
    setSelectedUids(new Set());
  };

  const handleClearFilters = () => {
    setSearch('');
    setFilter('all');
    setPage(1);
  };

  const handlePrevPage = () => {
    setPage((p) => Math.max(1, p - 1));
    setSelectedUids(new Set());
  };

  const handleNextPage = () => {
    setPage((p) => Math.min(paged.totalPages, p + 1));
    setSelectedUids(new Set());
  };

  const runUserAction = async (
    u: UserProfile,
    updates: Parameters<typeof adminUpdateUserCommercialStatus>[1],
    successText: string
  ) => {
    setBusyUid(u.uid);
    try {
      await adminUpdateUserCommercialStatus(u.uid, {
        ...updates,
        accountName: u.accountName,
      });

      setPaged((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (item.uid !== u.uid) return item;
          const nextLicenseKey =
            updates.licenseKey === null || updates.licenseKey === ''
              ? undefined
              : updates.licenseKey !== undefined
              ? updates.licenseKey
              : updates.packageTier !== undefined
              ? undefined
              : item.licenseKey;
          return {
            ...item,
            ...(updates.packageTier !== undefined
              ? { packageTier: updates.packageTier }
              : {}),
            licenseKey: nextLicenseKey,
            ...(updates.isBanned !== undefined
              ? { isBanned: updates.isBanned }
              : {}),
            ...(updates.banReason !== undefined
              ? { banReason: updates.banReason }
              : {}),
          };
        }),
      }));

      notify('success', successText);
      if (confirmBanUser?.uid === u.uid) {
        setConfirmBanUser(null);
        setBanReasonInput('');
      }
      if (assignCouponUser?.uid === u.uid) {
        setAssignCouponUser(null);
        setCouponCodeInput('');
      }
      onUsersMutated?.();
      void loadUsers({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะผู้ใช้ได้'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmBulkTierUpdate = async () => {
    const uids = Array.from(selectedUids);
    if (uids.length === 0) return;
    setIsBulkUpdating(true);
    try {
      const res = await bulkUpdateUsersTierByAdmin(uids, bulkTier);
      notify(
        'success',
        `ปรับแพ็กเกจเป็น ${getTierDisplayLabel(bulkTier)} สำเร็จ ${res.updatedCount} บัญชี${
          res.skippedCount > 0 ? ` (ข้าม ${res.skippedCount})` : ''
        }`
      );
      setSelectedUids(new Set());
      setConfirmBulkApply(false);
      onUsersMutated?.();
      await loadUsers({ silent: true });
    } catch (err) {
      notify(
        'error',
        err instanceof Error
          ? err.message
          : 'ไม่สามารถปรับแพ็กเกจหลายคนพร้อมกันได้'
      );
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleExportCsv = () => {
    const targetRows =
      selectedUids.size > 0
        ? paged.items.filter((u) => selectedUids.has(u.uid))
        : paged.items;
    if (targetRows.length === 0) {
      notify('error', 'ไม่มีรายชื่อผู้ใช้สำหรับส่งออก');
      return;
    }
    downloadAdminCsvFile(
      'tabletopnexus-users',
      [
        'UID',
        'AccountName',
        'Email',
        'PackageTier',
        'LicenseKey',
        'IsBanned',
        'LastSeenAt',
        'CreatedAt',
      ],
      targetRows.map((u) => [
        u.uid,
        u.accountName,
        u.email || '',
        getTierDisplayLabel(u.packageTier),
        u.licenseKey || '',
        u.isBanned ? 'BANNED' : 'ACTIVE',
        u.lastSeenAt || u.updatedAt || '',
        u.createdAt || '',
      ])
    );
    notify(
      'success',
      `ส่งออกรายชื่อลูกค้า ${targetRows.length} รายการเป็นไฟล์ CSV แล้ว`
    );
  };

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number.parseInt(pageJumpInput, 10);
    if (Number.isFinite(target) && target >= 1 && target <= paged.totalPages) {
      setPage(target);
      setPageJumpInput('');
    }
  };

  const startIdx =
    paged.totalCount === 0 ? 0 : (paged.page - 1) * paged.pageSize + 1;
  const endIdx = Math.min(paged.totalCount, paged.page * paged.pageSize);
  const effectiveTiers = getEffectivePackageTiers(config);

  return {
    search,
    setSearch,
    debouncedSearch,
    filter,
    sortBy,
    pageSize,
    pageJumpInput,
    setPageJumpInput,
    isInitialLoading,
    isRefreshing,
    errorMsg,
    busyUid,
    selectedUids,
    selectableItems,
    allSelectableChecked,
    bulkTier,
    setBulkTier,
    confirmBulkApply,
    setConfirmBulkApply,
    isBulkUpdating,
    inspectingUser,
    setInspectingUser,
    confirmBanUser,
    setConfirmBanUser,
    banReasonInput,
    setBanReasonInput,
    assignCouponUser,
    setAssignCouponUser,
    couponCodeInput,
    setCouponCodeInput,
    paged,
    startIdx,
    endIdx,
    effectiveTiers,
    loadUsers,
    toggleSelectAll,
    toggleSelectRow,
    clearSelection,
    handleSortChange,
    handlePageSizeChange,
    handleFilterChange,
    handleClearFilters,
    handlePrevPage,
    handleNextPage,
    runUserAction,
    handleConfirmBulkTierUpdate,
    handleExportCsv,
    handlePageJump,
  };
}
