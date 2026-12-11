import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CommercialConfigDoc } from '../../firebase/commercialService';
import { getTierDisplayLabel } from '../../utils/packageEntitlement';
import { SuperAdminUserDetailDrawer } from './SuperAdminUserDetailDrawer';
import { SMOOTH_EASE, UserFilterId } from './users/usersTabTypes';
import { useSuperAdminUsers } from './users/useSuperAdminUsers';
import { UsersToolbar } from './users/UsersToolbar';
import { UsersActionBanners } from './users/UsersActionBanners';
import { UsersDataTable } from './users/UsersDataTable';
import { UsersPaginationFooter } from './users/UsersPaginationFooter';

interface SuperAdminUsersTabProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  onTotalCountChange: (total: number) => void;
  onUsersMutated?: () => void;
  initialFilter?: UserFilterId;
  refreshTrigger: number;
}

export const SuperAdminUsersTab: React.FC<SuperAdminUsersTabProps> = ({
  config,
  notify,
  onTotalCountChange,
  onUsersMutated,
  initialFilter = 'all',
  refreshTrigger,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const users = useSuperAdminUsers({
    config,
    notify,
    onTotalCountChange,
    onUsersMutated,
    initialFilter,
    refreshTrigger,
  });

  return (
    <>
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
        transition={{ duration: 0.18, ease: SMOOTH_EASE }}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      >
        <UsersToolbar
          search={users.search}
          onSearchChange={users.setSearch}
          totalCount={users.paged.totalCount}
          sortBy={users.sortBy}
          onSortChange={users.handleSortChange}
          pageSize={users.pageSize}
          onPageSizeChange={users.handlePageSizeChange}
          selectedCount={users.selectedUids.size}
          isRefreshing={users.isRefreshing}
          onExportCsv={users.handleExportCsv}
          onRefresh={() => void users.loadUsers({ silent: true })}
          filter={users.filter}
          onFilterChange={users.handleFilterChange}
        />

        <UsersActionBanners
          prefersReducedMotion={prefersReducedMotion}
          selectedCount={users.selectedUids.size}
          bulkTier={users.bulkTier}
          effectiveTiers={users.effectiveTiers}
          confirmBulkApply={users.confirmBulkApply}
          isBulkUpdating={users.isBulkUpdating}
          onClearSelection={users.clearSelection}
          onBulkTierChange={users.setBulkTier}
          onConfirmBulkApplyChange={users.setConfirmBulkApply}
          onConfirmBulkTierUpdate={() => void users.handleConfirmBulkTierUpdate()}
          assignCouponUser={users.assignCouponUser}
          couponCodeInput={users.couponCodeInput}
          onCouponCodeChange={users.setCouponCodeInput}
          onCancelAssignCoupon={() => {
            users.setAssignCouponUser(null);
            users.setCouponCodeInput('');
          }}
          onSaveAssignCoupon={(u, code) =>
            void users.runUserAction(
              u,
              { licenseKey: code },
              `ผูกคูปอง ${code} ให้ ${u.accountName} เรียบร้อยแล้ว`
            )
          }
          confirmBanUser={users.confirmBanUser}
          banReasonInput={users.banReasonInput}
          onBanReasonChange={users.setBanReasonInput}
          onCancelBan={() => {
            users.setConfirmBanUser(null);
            users.setBanReasonInput('');
          }}
          onConfirmBan={(u, reason) =>
            void users.runUserAction(
              u,
              {
                isBanned: true,
                banReason: reason || undefined,
              },
              `แบนบัญชี ${u.accountName} เรียบร้อยแล้ว`
            )
          }
          busyUid={users.busyUid}
        />

        {/* Error State */}
        {users.errorMsg && (
          <div className="m-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
            <span>{users.errorMsg}</span>
            <button
              type="button"
              onClick={() => void users.loadUsers()}
              className="underline font-semibold whitespace-nowrap cursor-pointer"
            >
              ลองใหม่
            </button>
          </div>
        )}

        <UsersDataTable
          items={users.paged.items}
          effectiveTiers={users.effectiveTiers}
          isInitialLoading={users.isInitialLoading}
          hasActiveFilters={Boolean(users.debouncedSearch || users.filter !== 'all')}
          selectableCount={users.selectableItems.length}
          allSelectableChecked={users.allSelectableChecked}
          selectedUids={users.selectedUids}
          busyUid={users.busyUid}
          onToggleSelectAll={users.toggleSelectAll}
          onToggleSelectRow={users.toggleSelectRow}
          onClearFilters={users.handleClearFilters}
          onInspect={users.setInspectingUser}
          onClearLicenseKey={(u) =>
            void users.runUserAction(
              u,
              { licenseKey: null },
              `ล้างรหัสคูปองของ ${u.accountName} แล้ว`
            )
          }
          onOpenAssignCoupon={(u) => {
            users.setAssignCouponUser(u);
            users.setCouponCodeInput('');
          }}
          onChangeTier={(u, nextTier) => {
            const nextLabel = getTierDisplayLabel(nextTier);
            void users.runUserAction(
              u,
              { packageTier: nextTier, licenseKey: null },
              `ปรับแพ็กเกจของ ${u.accountName} เป็น ${nextLabel} แล้ว`
            );
          }}
          onUnban={(u) =>
            void users.runUserAction(
              u,
              { isBanned: false },
              `ปลดแบน ${u.accountName} แล้ว`
            )
          }
          onOpenConfirmBan={(u) => {
            users.setConfirmBanUser(u);
            users.setBanReasonInput('');
          }}
        />

        <UsersPaginationFooter
          startIdx={users.startIdx}
          endIdx={users.endIdx}
          totalCount={users.paged.totalCount}
          page={users.paged.page}
          totalPages={users.paged.totalPages}
          isRefreshing={users.isRefreshing}
          pageJumpInput={users.pageJumpInput}
          onPageJumpInputChange={users.setPageJumpInput}
          onPageJumpSubmit={users.handlePageJump}
          onPrevPage={users.handlePrevPage}
          onNextPage={users.handleNextPage}
        />
      </motion.div>

      <SuperAdminUserDetailDrawer
        user={users.inspectingUser}
        config={config}
        onClose={() => users.setInspectingUser(null)}
        onUserMutated={() => {
          onUsersMutated?.();
          void users.loadUsers({ silent: true });
        }}
        notify={notify}
      />
    </>
  );
};
