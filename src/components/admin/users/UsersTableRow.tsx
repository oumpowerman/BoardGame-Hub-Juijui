import React from 'react';
import { Ban, Eye, Loader2 } from 'lucide-react';
import { UserProfile } from '../../../firebase/userService';
import {
  CommercialPackageTier,
  PricingTierCard,
} from '../../../firebase/commercialService';
import {
  getTierDisplayLabel,
  normalizeCoreTierId,
} from '../../../utils/packageEntitlement';
import { formatCompactDateTh, isUserAdminAccount } from './usersTabTypes';

interface UsersTableRowProps {
  user: UserProfile;
  effectiveTiers: PricingTierCard[];
  isRowBusy: boolean;
  isChecked: boolean;
  onToggleSelect: (uid: string) => void;
  onInspect: (user: UserProfile) => void;
  onClearLicenseKey: (user: UserProfile) => void;
  onOpenAssignCoupon: (user: UserProfile) => void;
  onChangeTier: (user: UserProfile, nextTier: CommercialPackageTier) => void;
  onUnban: (user: UserProfile) => void;
  onOpenConfirmBan: (user: UserProfile) => void;
}

export const UsersTableRow: React.FC<UsersTableRowProps> = ({
  user: u,
  effectiveTiers,
  isRowBusy,
  isChecked,
  onToggleSelect,
  onInspect,
  onClearLicenseKey,
  onOpenAssignCoupon,
  onChangeTier,
  onUnban,
  onOpenConfirmBan,
}) => {
  const coreTier = normalizeCoreTierId(u.packageTier);
  const tierLabel = getTierDisplayLabel(u.packageTier);
  const tierObj =
    effectiveTiers.find((t) => t.id === coreTier) || effectiveTiers[0];
  const isAdmin = isUserAdminAccount(u);

  const tierToneClass =
    coreTier === 'enterprise'
      ? 'text-emerald-700 font-semibold'
      : coreTier === 'ultra'
      ? 'text-violet-700 font-semibold'
      : coreTier === 'pro'
      ? 'text-sky-700 font-semibold'
      : 'text-slate-700 font-semibold';

  return (
    <tr
      className={`transition-colors ${
        isChecked ? 'bg-sky-50/60' : 'hover:bg-slate-50/80'
      }`}
    >
      <td className="py-2.5 pl-4 pr-2">
        {!isAdmin && (
          <input
            type="checkbox"
            checked={isChecked}
            onChange={() => onToggleSelect(u.uid)}
            aria-label={`เลือก ${u.accountName}`}
            className="rounded border-slate-300 text-slate-900 cursor-pointer"
          />
        )}
      </td>

      <td className="py-2.5 px-3">
        <button
          type="button"
          onClick={() => onInspect(u)}
          className="text-left group cursor-pointer"
        >
          <div className="font-semibold text-slate-900 group-hover:text-sky-700 group-hover:underline">
            {u.accountName}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5 truncate max-w-[230px]">
            {u.email ? `${u.email} · ` : ''}
            {u.uid}
          </div>
        </button>
      </td>

      <td className="py-2.5 px-3 whitespace-nowrap">
        <div className="text-xs font-medium text-slate-700">
          {isAdmin ? (
            <span className="text-indigo-700 font-semibold">Super Admin</span>
          ) : u.isBanned ? (
            <span className="text-rose-700 font-semibold">ถูกแบน</span>
          ) : (
            <>
              <span className={tierToneClass}>{tierLabel}</span>
              <span className="text-slate-500 font-mono tabular-nums">
                {' '}
                · {tierObj.maxSeats} คน
              </span>
            </>
          )}
        </div>
      </td>

      <td className="py-2.5 px-3 whitespace-nowrap">
        {u.licenseKey ? (
          <div className="inline-flex items-center gap-1.5">
            <span className="font-mono font-semibold text-slate-800">
              {u.licenseKey}
            </span>
            {!isAdmin && (
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => onClearLicenseKey(u)}
                title="ถอดรหัสคูปองออกจากผู้ใช้นี้"
                className="px-1.5 py-0.5 rounded border border-slate-300 hover:border-rose-300 text-[10px] text-slate-500 hover:text-rose-700 cursor-pointer"
              >
                ล้าง
              </button>
            )}
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 text-slate-400">
            <span>—</span>
            {!isAdmin && (
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => onOpenAssignCoupon(u)}
                className="text-[11px] text-sky-700 hover:underline font-medium cursor-pointer"
              >
                + ผูกคูปอง
              </button>
            )}
          </div>
        )}
      </td>

      <td className="py-2.5 px-3 whitespace-nowrap font-mono tabular-nums">
        <div className="text-[11px] text-slate-800">
          {formatCompactDateTh(u.lastSeenAt || u.updatedAt)}
        </div>
        <div className="text-[10px] text-slate-400">
          สมัคร {formatCompactDateTh(u.createdAt)}
        </div>
      </td>

      <td className="py-2.5 px-4 text-right whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => onInspect(u)}
            className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 cursor-pointer"
            title="ดูประวัติและรายละเอียดลูกค้า"
            aria-label={`ดูรายละเอียด ${u.accountName}`}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          {!isAdmin && (
            <select
              aria-label={`เปลี่ยนแพ็กเกจของ ${u.accountName}`}
              disabled={isRowBusy}
              value={coreTier}
              onChange={(e) =>
                onChangeTier(u, e.target.value as CommercialPackageTier)
              }
              className="px-2 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 focus:outline-none focus:border-slate-900"
            >
              {effectiveTiers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.maxSeats})
                </option>
              ))}
            </select>
          )}

          {!isAdmin && (
            <button
              type="button"
              disabled={isRowBusy}
              onClick={() => {
                if (u.isBanned) {
                  onUnban(u);
                } else {
                  onOpenConfirmBan(u);
                }
              }}
              className={`px-2 py-1.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 transition-colors ${
                u.isBanned
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-800'
              }`}
            >
              {isRowBusy ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Ban className="w-3 h-3" />
              )}
              <span>{u.isBanned ? 'ปลดแบน' : 'แบน'}</span>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
};
