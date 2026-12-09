import React from 'react';
import { BookOpen, EyeOff, MessageSquare, Shield, Sparkles, Vote } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

export interface UndercoverGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UndercoverGuideModal: React.FC<UndercoverGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      title="คู่มือกติกา & บทบาท: สายลับสลับคำ (Undercover)"
      subtitle="WORD SPY PARTY · 4–10 PLAYERS"
      icon={<BookOpen className="w-5 h-5 text-violet-900" />}
    >
      <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <div className="p-4 rounded-2xl bg-violet-50 border border-violet-200 space-y-1.5">
          <div className="font-black text-violet-950 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-600 shrink-0" />
            <span>หัวใจสำคัญของเกม</span>
          </div>
          <p>
            ผู้เล่นแต่ละคนจะได้รับการ์ดคำลับภาษาไทยในมือถือ (โดยไม่รู้ว่าตัวเองเป็นพลเมืองหรือสายลับ!)
            ทุกคนต้องผลัดกันบอกคำใบ้สั้นๆ เพื่อเช็กว่าใครได้คำเดียวกับเรา และโหวตคัดคนที่มีคำต่างออกไป
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-1">
            <div className="font-black text-emerald-950 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>พลเมืองดี (Civilian)</span>
            </div>
            <p className="text-xs text-slate-600">
              ได้รับคำลับหลักเหมือนกันทุกคน ชนะเมื่อโหวตคัดสายลับและ Mr. White ออกจากเกมได้หมด
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200 space-y-1">
            <div className="font-black text-rose-950 flex items-center gap-1.5">
              <EyeOff className="w-4 h-4 text-rose-600 shrink-0" />
              <span>สายลับ (Undercover)</span>
            </div>
            <p className="text-xs text-slate-600">
              ได้รับคำลับที่ใกล้เคียงกับพลเมืองมาก (เช่น กาแฟเย็น vs ชานมไข่มุก) ต้องเนียนให้รอดจนมีจำนวนเท่ากับพลเมือง
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-1">
            <div className="font-black text-amber-950 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Mr. White</span>
            </div>
            <p className="text-xs text-slate-600">
              ไม่ได้รับคำศัพท์เลย! ต้องฟังคำใบ้คนอื่นแล้วแถตาม หากถูกโหวตออกจะมีสิทธิ์ทายคำลับของพลเมืองเพื่อขโมยชัยชนะทันที
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="font-black text-slate-900 flex items-center gap-2">
            <Vote className="w-4 h-4 text-violet-600 shrink-0" />
            <span>ลำดับการเล่นในแต่ละรอบ</span>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700">
            <li>
              <strong>เปิดดูคำลับ:</strong> แตะพลิกการ์ดดูคำศัพท์ของตัวเองแล้วกดยืนยันความพร้อม
            </li>
            <li>
              <strong>ผลัดกันบอกคำใบ้:</strong> พูดหรือพิมพ์คำใบ้ทีละคนตามลำดับ (Mr. White จะไม่ได้พูดเป็นคนแรกเสมอ)
            </li>
            <li>
              <strong>ลงคะแนนโหวต:</strong> โหวตผู้ต้องสงสัยออกรอบละ 1 คน จนกว่าฝ่ายใดฝ่ายหนึ่งจะบรรลุเงื่อนไขชนะ
            </li>
          </ol>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white font-black text-xs rounded-xl cursor-pointer transition-colors"
          >
            เข้าใจกติกาแล้ว ✓
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
