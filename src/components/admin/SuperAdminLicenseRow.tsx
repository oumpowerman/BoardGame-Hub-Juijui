import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Copy,
  Loader2,
  Pencil,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { LicensePackageDoc } from '../../firebase/commercialService';
import { getTierDisplayLabel } from '../../utils/packageEntitlement';

interface SuperAdminLicenseRowProps {
  lic: LicensePackageDoc;
  maxLicenseSeats: number;
  busyKey: string | null;
  copiedKey: string | null;
  isExpanded: boolean;
  isConfirmingDelete: boolean;
  onCopyKey: (key: string) => void;
  onToggleExpand: (key: string) => void;
  onQuickPatch: (
    lic: LicensePackageDoc,
    patch: { maxSeats?: number; isActive?: boolean },
    successText: string
  ) => void;
  onEdit: (lic: LicensePackageDoc) => void;
  onRequestDelete: (key: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (key: string) => void;
  onRemoveMember: (licenseKey: string, uid: string, memberName: string) => void;
}

export const SuperAdminLicenseRow: React.FC<SuperAdminLicenseRowProps> = ({
  lic,
  maxLicenseSeats,
  busyKey,
  copiedKey,
  isExpanded,
  isConfirmingDelete,
  onCopyKey,
  onToggleExpand,
  onQuickPatch,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onRemoveMember,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isExpired = Boolean(
    lic.expiresAt && new Date(lic.expiresAt).getTime() < Date.now()
  );
  const isRowBusy = busyKey === lic.licenseKey;
  const memberCount = lic.activeMemberUids.length;

  return (
    <React.Fragment>
      <tr className="hover:bg-slate-50/80 transition-colors">
        {/* Key + 1-click Copy */}
        <td className="py-3 px-4 whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5">
            <span className="font-mono font-bold text-slate-900">
              {lic.licenseKey}
            </span>
            <button
              type="button"
              onClick={() => onCopyKey(lic.licenseKey)}
              className="p-1 rounded hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
              title="คัดลอกรหัสคูปอง"
              aria-label={`คัดลอกรหัส ${lic.licenseKey}`}
            >
              {copiedKey === lic.licenseKey ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </td>

        {/* Name & Tier & Customer Note */}
        <td className="py-3 px-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-slate-900">{lic.packageName}</span>
            <span className="text-[11px] font-medium text-slate-500">
              · {getTierDisplayLabel(lic.tier)}
            </span>
          </div>
          {lic.customerNote && (
            <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-xs">
              {lic.customerNote}
            </div>
          )}
        </td>

        {/* Seats Ratio + Quick -1 / +1 + Member Drawer Toggle */}
        <td className="py-3 px-4 whitespace-nowrap">
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleExpand(lic.licenseKey)}
              className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-slate-800 hover:text-slate-950 cursor-pointer"
              title="ดูรายชื่อสมาชิกในคูปอง"
            >
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {memberCount.toLocaleString()}/{lic.maxSeats.toLocaleString()}
              </span>
              {memberCount > 0 && (
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    isExpanded ? 'rotate-180' : ''
                  }`}
                />
              )}
            </button>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={isRowBusy || lic.maxSeats <= 1}
                onClick={() =>
                  onQuickPatch(
                    lic,
                    { maxSeats: Math.max(1, lic.maxSeats - 1) },
                    `ลดที่นั่งคูปอง ${lic.licenseKey} เป็น ${(lic.maxSeats - 1).toLocaleString()} ที่นั่ง`
                  )
                }
                className="px-1.5 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 font-mono text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                title="ลด 1 ที่นั่ง"
              >
                -1
              </button>
              <button
                type="button"
                disabled={isRowBusy || lic.maxSeats >= maxLicenseSeats}
                onClick={() =>
                  onQuickPatch(
                    lic,
                    { maxSeats: lic.maxSeats + 1 },
                    `เพิ่มที่นั่งคูปอง ${lic.licenseKey} เป็น ${(lic.maxSeats + 1).toLocaleString()} ที่นั่ง`
                  )
                }
                className="px-1.5 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 font-mono text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                title="เพิ่ม 1 ที่นั่ง"
              >
                +1
              </button>
            </div>
          </div>
        </td>

        {/* Inline Active Switch + Expiry */}
        <td className="py-3 px-4 whitespace-nowrap">
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={lic.isActive}
              disabled={isRowBusy}
              onClick={() =>
                onQuickPatch(
                  lic,
                  { isActive: !lic.isActive },
                  lic.isActive
                    ? `ปิดใช้งานคูปอง ${lic.licenseKey} แล้ว`
                    : `เปิดใช้งานคูปอง ${lic.licenseKey} แล้ว`
                )
              }
              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer disabled:opacity-50 transition-colors ${
                isExpired
                  ? 'bg-rose-50 text-rose-700'
                  : lic.isActive
                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {isExpired ? 'หมดอายุ' : lic.isActive ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
            </button>

            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              {lic.expiresAt
                ? new Date(lic.expiresAt).toLocaleDateString('th-TH')
                : 'ไม่จำกัด'}
            </span>
          </div>
        </td>

        {/* Row Actions + 2-Step Inline Delete */}
        <td className="py-3 px-4 text-right whitespace-nowrap">
          {isConfirmingDelete ? (
            <div className="inline-flex items-center justify-end gap-1.5">
              <button
                type="button"
                disabled={isRowBusy}
                onClick={onCancelDelete}
                className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => onConfirmDelete(lic.licenseKey)}
                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {isRowBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>ยืนยันลบ</span>
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center justify-end gap-1.5">
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => onEdit(lic)}
                className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-40"
                title="แก้ไขคูปอง"
                aria-label={`แก้ไขคูปอง ${lic.licenseKey}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => onRequestDelete(lic.licenseKey)}
                className="p-1.5 rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-40"
                title="ลบคูปอง"
                aria-label={`ลบคูปอง ${lic.licenseKey}`}
              >
                {isRowBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}
        </td>
      </tr>

      {/* Progressive Disclosure: Expanded Member Roster */}
      <AnimatePresence>
        {isExpanded && (
          <motion.tr
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="bg-slate-50/70"
          >
            <td colSpan={5} className="px-4 py-3">
              {memberCount === 0 ? (
                <div className="text-xs text-slate-500">
                  ยังไม่มีสมาชิกใช้งานรหัสคูปองนี้
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    สมาชิกที่ครองที่นั่งใน {lic.licenseKey} (
                    {memberCount.toLocaleString()})
                  </div>
                  <div className="divide-y divide-slate-200/70 border border-slate-200 rounded-lg bg-white">
                    {lic.activeMemberUids.map((uid, mIdx) => {
                      const memberName = lic.activeMemberNames?.[uid] || uid;
                      const isMemberBusy = busyKey === `${lic.licenseKey}:${uid}`;
                      return (
                        <div
                          key={uid}
                          className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono tabular-nums text-[11px] text-slate-400">
                              #{mIdx + 1}
                            </span>
                            <span className="font-semibold text-slate-800 truncate">
                              {memberName}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 truncate">
                              · {uid}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={isMemberBusy}
                            onClick={() =>
                              onRemoveMember(lic.licenseKey, uid, memberName)
                            }
                            className="px-2 py-1 rounded text-[11px] font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                          >
                            {isMemberBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <UserMinus className="w-3 h-3" />
                            )}
                            <span>ถอดออก</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </td>
          </motion.tr>
        )}
      </AnimatePresence>
    </React.Fragment>
  );
};
