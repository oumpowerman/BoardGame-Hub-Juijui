import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface RouteLoadErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
}

interface RouteLoadErrorBoundaryState {
  hasError: boolean;
}

/**
 * Resilient Error Boundary guarding async lazy-loaded routes and game chunks.
 * Allows users to retry loading if their network drops while fetching a chunk.
 */
export class RouteLoadErrorBoundary extends React.Component<
  RouteLoadErrorBoundaryProps,
  RouteLoadErrorBoundaryState
> {
  state: RouteLoadErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteLoadErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: RouteLoadErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[320px] w-full flex items-center justify-center p-6">
          <div className="max-w-sm w-full rounded-2xl bg-white border border-stone-200 p-6 text-center shadow-xs space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-extrabold text-slate-900">
              โหลดหน้าจอไม่สำเร็จชั่วคราว
            </h2>
            <p className="text-xs text-stone-500 leading-relaxed">
              สัญญาณอินเทอร์เน็ตอาจขาดหายระหว่างดาวน์โหลดชิ้นส่วนหน้าเว็บ กดลองใหม่อีกครั้งได้เลยครับ
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>โหลดหน้านี้ใหม่</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AuthScreenSkeleton: React.FC = () => (
  <div className="min-h-dvh w-full bg-[#FDFBF7] flex items-center justify-center p-4 sm:p-6">
    <div className="w-full max-w-md space-y-4">
      <div className="h-[82px] sm:h-[104px] w-full" aria-hidden="true" />
      <div className="rounded-3xl bg-white border border-stone-200/80 p-6 sm:p-7 shadow-sm space-y-4 animate-pulse">
        <div className="h-10 rounded-xl bg-stone-100 w-full" />
        <div className="space-y-3 pt-1">
          <div className="h-11 rounded-xl bg-stone-100 w-full" />
          <div className="h-11 rounded-xl bg-stone-100 w-full" />
        </div>
        <div className="h-12 rounded-xl bg-amber-100/80 w-full" />
      </div>
    </div>
  </div>
);

export const HubSectionSkeleton: React.FC = () => (
  <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="กำลังโหลดเนื้อหา">
    <div className="flex items-center justify-between gap-3">
      <div className="h-8 w-44 rounded-xl bg-stone-200/80" />
      <div className="h-8 w-28 rounded-xl bg-stone-200/70" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl bg-white border border-stone-200/80 overflow-hidden"
        >
          <div className="aspect-[4/3] w-full bg-stone-200/70" />
          <div className="p-4 space-y-2.5">
            <div className="h-4 w-3/4 rounded-md bg-stone-200/80" />
            <div className="h-3 w-full rounded-md bg-stone-100" />
            <div className="h-9 w-full rounded-xl bg-stone-100 mt-2" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const AdminDashboardSkeleton: React.FC = () => (
  <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="กำลังโหลดแผงควบคุม">
    <div className="h-12 w-full rounded-2xl bg-stone-200/70" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="h-24 rounded-2xl bg-white border border-stone-200/80 p-4 space-y-2"
        >
          <div className="h-3 w-20 rounded bg-stone-200/80" />
          <div className="h-6 w-16 rounded bg-stone-200/90" />
        </div>
      ))}
    </div>
    <div className="h-72 w-full rounded-2xl bg-white border border-stone-200/80" />
  </div>
);
