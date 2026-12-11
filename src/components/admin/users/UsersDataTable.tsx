import React from 'react';
import { UserProfile } from '../../../firebase/userService';
import {
  CommercialPackageTier,
  PricingTierCard,
} from '../../../firebase/commercialService';
import { UsersTableRow } from './UsersTableRow';

interface UsersDataTableProps {
  items: UserProfile[];
  effectiveTiers: PricingTierCard[];
  isInitialLoading: boolean;
  hasActiveFilters: boolean;
  selectableCount: number;
  allSelectableChecked: boolean;
  selectedUids: Set<string>;
  busyUid: string | null;
  onToggleSelectAll: () => void;
  onToggleSelectRow: (uid: string) => void;
  onClearFilters: () => void;
  onInspect: (user: UserProfile) => void;
  onClearLicenseKey: (user: UserProfile) => void;
  onOpenAssignCoupon: (user: UserProfile) => void;
  onChangeTier: (user: UserProfile, nextTier: CommercialPackageTier) => void;
  onUnban: (user: UserProfile) => void;
  onOpenConfirmBan: (user: UserProfile) => void;
}

export const UsersDataTable: React.FC<UsersDataTableProps> = ({
  items,
  effectiveTiers,
  isInitialLoading,
  hasActiveFilters,
  selectableCount,
  allSelectableChecked,
  selectedUids,
  busyUid,
  onToggleSelectAll,
  onToggleSelectRow,
  onClearFilters,
  onInspect,
  onClearLicenseKey,
  onOpenAssignCoupon,
  onChangeTier,
  onUnban,
  onOpenConfirmBan,
}) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
            <th className="py-2.5 pl-4 pr-2 w-9">
              <input
                type="checkbox"
                checked={allSelectableChecked}
                disabled={selectableCount === 0}
                onChange={onToggleSelectAll}
                aria-label="เลือกผู้ใช้ทั้งหมดในหน้านี้"
                className="rounded border-slate-300 text-slate-900 cursor-pointer"
              />
            </th>
            <th className="py-2.5 px-3">ผู้ใช้งาน</th>
            <th className="py-2.5 px-3 whitespace-nowrap">ระดับแพ็กเกจ</th>
            <th className="py-2.5 px-3 whitespace-nowrap">รหัสคูปอง</th>
            <th className="py-2.5 px-3 whitespace-nowrap">
              ใช้งานล่าสุด / สมัคร
            </th>
            <th className="py-2.5 px-4 text-right whitespace-nowrap">จัดการ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-xs">
          {isInitialLoading ? (
            Array.from({ length: 6 }).map((_, idx) => (
              <tr key={idx} className="h-12">
                <td className="pl-4 pr-2">
                  <div className="h-3.5 w-3.5 bg-slate-200 rounded animate-pulse" />
                </td>
                <td className="px-3 py-2.5">
                  <div className="h-3.5 w-44 bg-slate-200 rounded animate-pulse" />
                </td>
                <td className="px-3 py-2.5">
                  <div className="h-3.5 w-24 bg-slate-200 rounded animate-pulse" />
                </td>
                <td className="px-3 py-2.5">
                  <div className="h-3.5 w-20 bg-slate-200 rounded animate-pulse" />
                </td>
                <td className="px-3 py-2.5">
                  <div className="h-3.5 w-28 bg-slate-200 rounded animate-pulse" />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <div className="h-6 w-44 bg-slate-200 rounded animate-pulse ml-auto" />
                </td>
              </tr>
            ))
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-12 px-4 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-700">
                  ไม่พบบัญชีผู้ใช้ที่ตรงกับเงื่อนไข
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
              </td>
            </tr>
          ) : (
            items.map((u) => (
              <UsersTableRow
                key={u.uid}
                user={u}
                effectiveTiers={effectiveTiers}
                isRowBusy={busyUid === u.uid}
                isChecked={selectedUids.has(u.uid)}
                onToggleSelect={onToggleSelectRow}
                onInspect={onInspect}
                onClearLicenseKey={onClearLicenseKey}
                onOpenAssignCoupon={onOpenAssignCoupon}
                onChangeTier={onChangeTier}
                onUnban={onUnban}
                onOpenConfirmBan={onOpenConfirmBan}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
