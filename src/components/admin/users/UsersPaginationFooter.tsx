import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface UsersPaginationFooterProps {
  startIdx: number;
  endIdx: number;
  totalCount: number;
  page: number;
  totalPages: number;
  isRefreshing: boolean;
  pageJumpInput: string;
  onPageJumpInputChange: (val: string) => void;
  onPageJumpSubmit: (e: React.FormEvent) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
}

export const UsersPaginationFooter: React.FC<UsersPaginationFooterProps> = ({
  startIdx,
  endIdx,
  totalCount,
  page,
  totalPages,
  isRefreshing,
  pageJumpInput,
  onPageJumpInputChange,
  onPageJumpSubmit,
  onPrevPage,
  onNextPage,
}) => {
  return (
    <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
      <span className="font-mono tabular-nums">
        แสดง {startIdx.toLocaleString()}–{endIdx.toLocaleString()} จาก{' '}
        {totalCount.toLocaleString()} บัญชี
      </span>

      <div className="flex flex-wrap items-center gap-2">
        {totalPages > 5 && (
          <form
            onSubmit={onPageJumpSubmit}
            className="inline-flex items-center"
          >
            <input
              type="number"
              min={1}
              max={totalPages}
              value={pageJumpInput}
              onChange={(e) => onPageJumpInputChange(e.target.value)}
              placeholder="ไปหน้า"
              aria-label="ข้ามไปยังหน้าที่"
              className="w-16 px-2 py-1 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-800 focus:outline-none focus:border-slate-900"
            />
          </form>
        )}

        <button
          type="button"
          disabled={page <= 1 || isRefreshing}
          onClick={onPrevPage}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>ก่อนหน้า</span>
        </button>

        <span className="font-mono tabular-nums px-1.5">
          หน้า {page.toLocaleString()} / {totalPages.toLocaleString()}
        </span>

        <button
          type="button"
          disabled={page >= totalPages || isRefreshing}
          onClick={onNextPage}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <span>ถัดไป</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
