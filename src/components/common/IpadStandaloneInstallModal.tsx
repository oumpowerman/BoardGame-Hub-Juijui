import React from 'react';
import {
  CheckCircle2,
  Download,
  PlusSquare,
  Share,
  ShieldCheck,
  Tablet,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

interface IpadStandaloneInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  isIOSOrIpadOS: boolean;
  isInstallable: boolean;
  onTriggerNativeInstall: () => Promise<boolean>;
}

export const IpadStandaloneInstallModal: React.FC<
  IpadStandaloneInstallModalProps
> = ({
  isOpen,
  onClose,
  isIOSOrIpadOS,
  isInstallable,
  onTriggerNativeInstall,
}) => {
  const handleInstallClick = async () => {
    const accepted = await onTriggerNativeInstall();
    if (accepted) {
      onClose();
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title="เปิดเป็นแอปเต็มจอ 100% ถาวร"
      subtitle="ปัดลงหมุนกระดาน 3D แรงแค่ไหนก็ไม่หลุด"
      icon={
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800 border border-amber-300">
          <Tablet className="h-4 w-4" />
        </div>
      }
      panelBorderClass="border-amber-300/80"
      footer={
        <div className="flex items-center justify-end gap-2">
          {isInstallable && (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ติดตั้งแอปทันที</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-slate-800"
          >
            เข้าใจแล้ว
          </button>
        </div>
      }
    >
      <div className="space-y-3.5 p-4 sm:p-5 text-xs sm:text-sm text-slate-700">
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-emerald-950">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <p className="text-xs leading-relaxed font-semibold">
            {isIOSOrIpadOS
              ? 'Safari บน iPadOS จะปิดโหมด Fullscreen ทันทีเมื่อปัดลง — แค่เพิ่มลงหน้าจอโฮม 1 ครั้ง แล้วเปิดจากไอคอน จะได้จอเต็ม 100% แบบแอปจริง ไร้แถบเบราว์เซอร์และไม่หลุดตลอดเกม'
              : 'ติดตั้งเป็นแอปบนหน้าจอหลักเพื่อเปิดเล่นกระดานกลางเต็มจอ 100% ไร้แถบเบราว์เซอร์ พร้อมล็อกหน้าจอไม่ให้ดับอัตโนมัติ'}
          </p>
        </div>

        <ol className="space-y-2.5">
          <li className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-300 text-xs font-black text-amber-950 tabular-nums">
              1
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                <span>แตะปุ่มแชร์ (Share) บนแถบ Safari</span>
                <Share className="h-4 w-4 text-sky-600 shrink-0" />
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้นที่มุมขวาบนของหน้าจอ iPad
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-300 text-xs font-black text-amber-950 tabular-nums">
              2
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                <span>แตะ "เพิ่มไปยังหน้าจอโฮม"</span>
                <PlusSquare className="h-4 w-4 text-slate-800 shrink-0" />
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                (Add to Home Screen) แล้วแตะ "เพิ่ม" ที่มุมขวาบน
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-xs font-black text-white tabular-nums">
              3
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                <span>เปิดจากไอคอน TabletopNexus</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                ใช้งานเต็มจอ 100% ถาวร หมุนกล้อง 3D ลื่นๆ ไม่เด้งหลุดอีกต่อไป
              </p>
            </div>
          </li>
        </ol>
      </div>
    </BaseModal>
  );
};
