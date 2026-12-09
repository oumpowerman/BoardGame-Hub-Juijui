import React from 'react';
import { BookOpen, Crown, Eye, Shield, Skull, Swords } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

export interface AvalonGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AvalonGuideModal: React.FC<AvalonGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      title="คู่มือกติกา & บทบาท: Avalon ศึกอัศวินโต๊ะกลม"
      subtitle="THE RESISTANCE: AVALON · 5–10 PLAYERS"
      icon={<BookOpen className="w-5 h-5 text-emerald-900" />}
    >
      <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5">
          <div className="font-black text-emerald-950 flex items-center gap-2">
            <Crown className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>การต่อสู้ระหว่างอัศวินแห่งอาเธอร์ (ฝ่ายดี) และสมุนแห่งมอร์เดร็ด (ฝ่ายร้าย)</span>
          </div>
          <p>
            แข่งขันกันทำภารกิจทั้งหมด 5 รอบ ฝ่ายใดชนะครบ <strong>3 ภารกิจก่อน</strong> จะเป็นผู้กุมชัยชนะ
            แต่หากฝ่ายดีชนะครบ 3 ภารกิจ <strong>มือสังหาร (Assassin)</strong> จะมีโอกาสสุดท้ายในการชี้ตัวลอบสังหารเมอร์ลินเพื่อพลิกกลับมาชนะ!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200 space-y-1">
            <div className="font-black text-emerald-950 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>เมอร์ลิน & เพอร์ซิวาล (ฝ่ายดี)</span>
            </div>
            <p className="text-xs text-slate-600">
              <strong>Merlin:</strong> ล่วงรู้ว่าใครคือฝ่ายร้าย (ยกเว้น Mordred) แต่ต้องเนียนชี้นำไม่ให้ถูกจับได้ /{' '}
              <strong>Percival:</strong> เห็นนิมิตผู้ต้องสงสัยว่าเป็น Merlin (และ Morgana) เพื่อคอยปกป้องตัวจริง
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/90 border border-rose-200 space-y-1">
            <div className="font-black text-rose-950 flex items-center gap-1.5">
              <Skull className="w-4 h-4 text-rose-700 shrink-0" />
              <span>มือสังหาร, มอร์กาน่า & มอร์เดร็ด (ฝ่ายร้าย)</span>
            </div>
            <p className="text-xs text-slate-600">
              <strong>Assassin:</strong> ลอบสังหาร Merlin ตอนท้าย / <strong>Morgana:</strong> ปลอมตัวหลอก Percival /{' '}
              <strong>Mordred:</strong> ซ่อนตัวจากนิมิตของ Merlin / <strong>Oberon:</strong> แยกเดี่ยวไม่เห็นเพื่อนฝ่ายร้าย
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
          <div className="font-black text-amber-950 flex items-center gap-2">
            <Swords className="w-4 h-4 text-amber-700 shrink-0" />
            <span>ขั้นตอนในแต่ละภารกิจ (Quest Flow)</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-xs text-slate-700">
            <li>
              <strong>1. จัดทีมภารกิจ:</strong> หัวหน้าทีมเลือกอัศวินตามจำนวนที่ภารกิจกำหนด (ทุกคนเห็นป้ายเล็งไว้แบบ Real-time)
            </li>
            <li>
              <strong>2. โหวตรับรองทีม:</strong> ทุกคนโหวตเห็นชอบ/คัดค้านพร้อมกัน หากถูกปัดตกครบ 5 ครั้งติดกันในรอบเดียว ฝ่ายร้ายชนะทันที!
            </li>
            <li>
              <strong>3. ลงการ์ดภารกิจลับ:</strong> สมาชิกในทีมกดเลือก <strong>สำเร็จ (Success)</strong> หรือ <strong>ล้มเหลว (Fail)</strong> แล้วลุ้นเปิดไพ่ทีละใบบนหน้าจอ
            </li>
          </ul>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl cursor-pointer transition-colors"
          >
            เข้าใจกติกาแล้ว ✓
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
