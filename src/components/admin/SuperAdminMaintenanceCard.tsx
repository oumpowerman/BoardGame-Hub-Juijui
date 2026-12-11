import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Power,
  Save,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  CommercialConfigDoc,
  DEFAULT_MAINTENANCE_MESSAGE,
  DEFAULT_MAINTENANCE_TITLE,
  updateCommercialConfig,
} from '../../firebase/commercialService';

interface SuperAdminMaintenanceCardProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  onConfigUpdated?: (nextConfig: CommercialConfigDoc) => void;
}

function formatUpdatedAt(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const SuperAdminMaintenanceCard: React.FC<
  SuperAdminMaintenanceCardProps
> = ({ config, notify, onConfigUpdated }) => {
  const isMaintenanceOn = Boolean(config.maintenanceMode);

  const [title, setTitle] = useState<string>(
    config.maintenanceTitle || DEFAULT_MAINTENANCE_TITLE
  );
  const [message, setMessage] = useState<string>(
    config.maintenanceMessage || DEFAULT_MAINTENANCE_MESSAGE
  );
  const [estimatedReturn, setEstimatedReturn] = useState<string>(
    config.maintenanceEstimatedReturn || ''
  );

  const [confirmEnable, setConfirmEnable] = useState<boolean>(false);
  const [isToggling, setIsToggling] = useState<boolean>(false);
  const [isSavingCopy, setIsSavingCopy] = useState<boolean>(false);

  useEffect(() => {
    setTitle(config.maintenanceTitle || DEFAULT_MAINTENANCE_TITLE);
    setMessage(config.maintenanceMessage || DEFAULT_MAINTENANCE_MESSAGE);
    setEstimatedReturn(config.maintenanceEstimatedReturn || '');
  }, [
    config.maintenanceTitle,
    config.maintenanceMessage,
    config.maintenanceEstimatedReturn,
  ]);

  const handleToggleMaintenance = async (nextMode: boolean) => {
    setIsToggling(true);
    try {
      const updated = await updateCommercialConfig({
        maintenanceMode: nextMode,
        maintenanceTitle: title.trim() || DEFAULT_MAINTENANCE_TITLE,
        maintenanceMessage: message.trim() || DEFAULT_MAINTENANCE_MESSAGE,
        maintenanceEstimatedReturn: estimatedReturn.trim(),
      });
      onConfigUpdated?.(updated);
      setConfirmEnable(false);
      notify(
        'success',
        nextMode
          ? 'เปิดโหมดปิดปรับปรุงเซิร์ฟเวอร์แล้ว — ผู้เล่นทั่วไปจะเห็นหน้าแจ้งปิดปรับปรุงทันที'
          : 'เปิดเซิร์ฟเวอร์กลับมาให้บริการตามปกติเรียบร้อยแล้ว'
      );
    } catch (err) {
      notify(
        'error',
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเปลี่ยนสถานะโหมดปิดปรับปรุงได้'
      );
    } finally {
      setIsToggling(false);
    }
  };

  const handleSaveCopyOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingCopy(true);
    try {
      const updated = await updateCommercialConfig({
        maintenanceMode: isMaintenanceOn,
        maintenanceTitle: title.trim() || DEFAULT_MAINTENANCE_TITLE,
        maintenanceMessage: message.trim() || DEFAULT_MAINTENANCE_MESSAGE,
        maintenanceEstimatedReturn: estimatedReturn.trim(),
      });
      onConfigUpdated?.(updated);
      notify('success', 'บันทึกข้อความประกาศปิดปรับปรุงเรียบร้อยแล้ว');
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อความประกาศได้'
      );
    } finally {
      setIsSavingCopy(false);
    }
  };

  const updatedLabel = formatUpdatedAt(config.maintenanceUpdatedAt);

  return (
    <section
      className={`rounded-2xl border p-5 sm:p-6 space-y-5 transition-colors ${
        isMaintenanceOn
          ? 'bg-rose-50/75 border-rose-300 shadow-sm'
          : 'bg-white border-slate-200'
      }`}
    >
      {/* Header + Live Status + Primary Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isMaintenanceOn
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 text-white'
              }`}
            >
              <Wrench className="w-4 h-4" />
            </span>
            <h2 className="text-base font-bold text-slate-900">
              โหมดปิดปรับปรุงเซิร์ฟเวอร์ (Maintenance Mode)
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                isMaintenanceOn
                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isMaintenanceOn
                    ? 'bg-rose-600 animate-pulse'
                    : 'bg-emerald-600'
                }`}
              />
              {isMaintenanceOn ? 'กำลังปิดปรับปรุง' : 'ออนไลน์ปกติ'}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            เมื่อเปิดใช้งาน ผู้เล่นทั่วไปและแขกทุกคนจะถูกสลับไปยังหน้าแจ้งปิดปรับปรุงทันทีแบบเรียลไทม์
            ส่วนบัญชี Super Admin ยังสามารถเข้าสู่ระบบและจัดการหลังบ้านได้ตามปกติ
            {updatedLabel ? ` · อัปเดตล่าสุด ${updatedLabel}` : ''}
          </p>
        </div>

        <div className="shrink-0 flex flex-wrap items-center gap-2">
          {isMaintenanceOn ? (
            <button
              type="button"
              disabled={isToggling || isSavingCopy}
              onClick={() => void handleToggleMaintenance(false)}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
            >
              {isToggling ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>เปิดเซิร์ฟเวอร์ให้บริการปกติ</span>
            </button>
          ) : confirmEnable ? (
            <div className="flex flex-wrap items-center gap-2 bg-rose-50 border border-rose-300 rounded-xl px-3 py-2">
              <span className="text-xs font-semibold text-rose-900 inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                ยืนยันปิดเซิร์ฟเวอร์ทันที?
              </span>
              <button
                type="button"
                disabled={isToggling}
                onClick={() => setConfirmEnable(false)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isToggling}
                onClick={() => void handleToggleMaintenance(true)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isToggling ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Power className="w-3.5 h-3.5" />
                )}
                <span>ยืนยันปิดเซิร์ฟเวอร์</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isToggling || isSavingCopy}
              onClick={() => setConfirmEnable(true)}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <Power className="w-4 h-4" />
              <span>ปิดเซิร์ฟเวอร์เพื่อปรับปรุง</span>
            </button>
          )}
        </div>
      </div>

      {/* Customizable Maintenance Notice Form */}
      <form onSubmit={handleSaveCopyOnly} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-1.5">
            <label
              htmlFor="maint-title"
              className="text-xs font-semibold text-slate-700 block"
            >
              หัวข้อประกาศบนหน้าปิดปรับปรุง (สูงสุด 100 ตัวอักษร)
            </label>
            <input
              id="maint-title"
              type="text"
              maxLength={100}
              disabled={isToggling || isSavingCopy}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={DEFAULT_MAINTENANCE_TITLE}
              className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900 disabled:opacity-60"
            />
          </div>

          <div className="lg:col-span-5 space-y-1.5">
            <label
              htmlFor="maint-return"
              className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>เวลาที่คาดว่าจะกลับมาเปิด (ไม่บังคับ)</span>
            </label>
            <input
              id="maint-return"
              type="text"
              maxLength={80}
              disabled={isToggling || isSavingCopy}
              value={estimatedReturn}
              onChange={(e) => setEstimatedReturn(e.target.value)}
              placeholder="เช่น ประมาณ 22:30 น. หรือ อีก 15 นาที"
              className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900 disabled:opacity-60"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="maint-message"
            className="text-xs font-semibold text-slate-700 block"
          >
            รายละเอียดข้อความแจ้งผู้เล่น (สูงสุด 400 ตัวอักษร)
          </label>
          <textarea
            id="maint-message"
            rows={2}
            maxLength={400}
            disabled={isToggling || isSavingCopy}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={DEFAULT_MAINTENANCE_MESSAGE}
            className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-slate-900 disabled:opacity-60 resize-y"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="inline-flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              หากออกจากระบบขณะปิดปรับปรุง สามารถกดปุ่ม "เข้าสู่ระบบผู้ดูแลระบบ"
              ด้านล่างหน้าปิดปรับปรุงเพื่อกลับมาเปิดเซิร์ฟเวอร์ได้เสมอ
            </span>
          </div>

          <button
            type="submit"
            disabled={isToggling || isSavingCopy}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSavingCopy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>บันทึกข้อความประกาศ</span>
          </button>
        </div>
      </form>
    </section>
  );
};
