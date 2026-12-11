import React from 'react';
import {
  ArrowUpDown,
  Download,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { AdminUserSortBy } from '../../../firebase/commercialService';
import { AnimatedCounter } from '../AnimatedCounter';
import { USER_FILTER_OPTIONS, UserFilterId } from './usersTabTypes';

interface UsersToolbarProps {
  search: string;
  onSearchChange: (val: string) => void;
  totalCount: number;
  sortBy: AdminUserSortBy;
  onSortChange: (val: AdminUserSortBy) => void;
  pageSize: number;
  onPageSizeChange: (val: number) => void;
  selectedCount: number;
  isRefreshing: boolean;
  onExportCsv: () => void;
  onRefresh: () => void;
  filter: UserFilterId;
  onFilterChange: (val: UserFilterId) => void;
}

export const UsersToolbar: React.FC<UsersToolbarProps> = ({
  search,
  onSearchChange,
  totalCount,
  sortBy,
  onSortChange,
  pageSize,
  onPageSizeChange,
  selectedCount,
  isRefreshing,
  onExportCsv,
  onRefresh,
  filter,
  onFilterChange,
}) => {
  return (
    <div className="p-4 border-b border-slate-200 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหาชื่อบัญชี อีเมล UID หรือรหัสคูปอง..."
              className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <span className="hidden xl:inline text-xs text-slate-500 whitespace-nowrap shrink-0 font-mono tabular-nums">
            <AnimatedCounter
              value={totalCount}
              durationMs={400}
              className="font-semibold text-slate-900"
            />{' '}
            บัญชี
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-700">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as AdminUserSortBy)}
              aria-label="เรียงลำดับรายชื่อผู้ใช้"
              className="bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="last_seen_desc">ใช้งานล่าสุด</option>
              <option value="created_desc">สมัครล่าสุด</option>
              <option value="name_asc">ชื่อบัญชี (ก–ฮ)</option>
              <option value="tier_desc">แพ็กเกจสูงสุด</option>
            </select>
          </div>

          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="จำนวนรายการต่อหน้า"
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-mono tabular-nums text-slate-700 cursor-pointer"
          >
            <option value={20}>20 / หน้า</option>
            <option value={50}>50 / หน้า</option>
            <option value={100}>100 / หน้า</option>
          </select>

          <button
            type="button"
            onClick={onExportCsv}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            title="ส่งออกรายชื่อเป็นไฟล์ CSV (เปิดใน Excel ได้ทันที)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {selectedCount > 0 ? `CSV (${selectedCount})` : 'Export CSV'}
            </span>
          </button>

          <button
            type="button"
            disabled={isRefreshing}
            onClick={onRefresh}
            className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
            title="รีเฟรช"
            aria-label="รีเฟรชรายชื่อผู้ใช้"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Filter Pills Strip */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit max-w-full">
        {USER_FILTER_OPTIONS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onFilterChange(f.id)}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              filter === f.id
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
};
