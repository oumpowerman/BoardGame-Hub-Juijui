import React, { useState } from 'react';
import {
  Clock,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  CommercialConfigDoc,
  DEFAULT_MAINTENANCE_MESSAGE,
  DEFAULT_MAINTENANCE_TITLE,
} from '../../firebase/commercialService';

interface ServerMaintenanceScreenProps {
  config: CommercialConfigDoc;
  currentUserName?: string;
  onRefreshStatus: () => Promise<boolean>;
  onOpenAdminLogin: () => void;
  onSignOut?: () => void;
}

export const ServerMaintenanceScreen: React.FC<
  ServerMaintenanceScreenProps
> = ({
  config,
  currentUserName,
  onRefreshStatus,
  onOpenAdminLogin,
  onSignOut,
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastCheckNote, setLastCheckNote] = useState<string | null>(null);

  const title =
    (config.maintenanceTitle || '').trim() || DEFAULT_MAINTENANCE_TITLE;
  const message =
    (config.maintenanceMessage || '').trim() || DEFAULT_MAINTENANCE_MESSAGE;
  const estimatedReturn = (config.maintenanceEstimatedReturn || '').trim();

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setLastCheckNote(null);
    try {
      const isBackOnline = await onRefreshStatus();
      if (!isBackOnline) {
        setLastCheckNote(
          'ขณะนี้เซิร์ฟเวอร์ยังอยู่ระหว่างปิดปรับปรุง กรุณาลองใหม่อีกครั้งภายหลังครับ'
        );
      }
    } catch {
      setLastCheckNote('ไม่สามารถตรวจสอบสถานะได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#FAF7F2] text-[#1C1917] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-[#E6DCCB] shadow-xl shadow-stone-900/5 p-7 sm:p-9 text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shadow-xs">
          <Wrench className="w-8 h-8" />
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
            Boardgame ฮับ · ปิดปรับปรุงระบบ
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight text-balance">
            {title}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {message}
          </p>
        </div>

        {estimatedReturn && (
          <div className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-50/90 border border-amber-200/90 text-xs sm:text-sm font-semibold text-amber-950">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>คาดว่าจะกลับมาเปิดให้บริการ: {estimatedReturn}</span>
          </div>
        )}

        <div className="space-y-3 pt-1">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void handleRefresh()}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            {isRefreshing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            <span>
              {isRefreshing ? 'กำลังตรวจสอบสถานะ...' : 'ตรวจสอบสถานะอีกครั้ง'}
            </span>
          </button>

          {lastCheckNote && (
            <p
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-amber-800"
            >
              {lastCheckNote}
            </p>
          )}
        </div>

        <div className="pt-5 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          {currentUserName && onSignOut ? (
            <div className="flex items-center gap-2">
              <span>เข้าสู่ระบบในชื่อ {currentUserName}</span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-950 underline underline-offset-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          ) : (
            <span>หน้าจอจะเปิดอัตโนมัติทันทีเมื่ออัปเดตเสร็จ</span>
          )}

          {!currentUserName && (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-slate-950 cursor-pointer transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>เข้าสู่ระบบผู้ดูแลระบบ</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
