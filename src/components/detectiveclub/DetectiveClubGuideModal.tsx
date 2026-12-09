import React from 'react';
import { BookOpen, EyeOff, Search, Shield, Sparkles, Trophy } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

export interface DetectiveClubGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DetectiveClubGuideModal: React.FC<
  DetectiveClubGuideModalProps
> = ({ isOpen, onClose }) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      title="คู่มือกติกา & การนับคะแนน: สมาคมนักสืบ (Detective Club)"
      subtitle="MYSTERY CARD COMPANION · 4–8 PLAYERS"
      icon={<BookOpen className="w-5 h-5 text-amber-950" />}
    >
      <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
          <div className="font-black text-amber-950 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-700 shrink-0" />
            <span>วิธีเล่นคู่กับการ์ดภาพจริงบนโต๊ะ</span>
          </div>
          <p>
            ทุกคนจั่วการ์ดภาพจริงขึ้นมือคนละ 6 ใบ แอปจะทำหน้าที่สุ่มบทบาทลับและส่ง
            <strong> &ldquo;สมุดบันทึกดิจิทัล&rdquo; </strong>
            เข้ามือถือของแต่ละคนโดยไม่ต้องเขียนกระดาษจริง!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-300 space-y-1">
            <div className="font-black text-amber-950 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-amber-700 shrink-0" />
              <span>ผู้ตั้งโจทย์ (Informer)</span>
            </div>
            <p className="text-xs text-slate-600">
              ดูไพ่ในมือตัวเอง 2 ใบที่เชื่อมโยงกัน แล้วพิมพ์ &ldquo;คำลับ&rdquo; ลงในแอปพร้อมวางไพ่ใบแรกเปิดหน้าบนโต๊ะ
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200 space-y-1">
            <div className="font-black text-emerald-950 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>นักสืบ (Detective)</span>
            </div>
            <p className="text-xs text-slate-600">
              เห็นคำลับในสมุดบันทึก ต้องวางไพ่ที่เข้ากับคำลับ 2 รอบ และสังเกตว่าใครวางไพ่แปลกๆ แล้วแถสีข้างถลอก
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/90 border border-rose-200 space-y-1">
            <div className="font-black text-rose-950 flex items-center gap-1.5">
              <EyeOff className="w-4 h-4 text-rose-700 shrink-0" />
              <span>ผู้สมรู้ร่วมคิด (Conspirator)</span>
            </div>
            <p className="text-xs text-slate-600">
              เปิดสมุดมาจะเจอหน้าว่างเปล่า! ต้องเดาคำลับจากไพ่บนโต๊ะ วางไพ่เนียนตามน้ำ และอธิบายให้รอดจากการถูกโหวต
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
          <div className="font-black text-slate-900 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-700 shrink-0" />
            <span>การให้คะแนน Victory Points (VP) ในแต่ละรอบ</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-xs text-slate-700">
            <li>
              <strong>นักสืบที่โหวตถูกตัว Conspirator:</strong> ได้รับ <strong>+3 VP</strong> เสมอ
            </li>
            <li>
              <strong>ถ้า Conspirator โดนโหวตไม่เกิน 1 เสียง (หนีรอดสำเร็จ):</strong> Conspirator ได้รับ{' '}
              <strong>+5 VP</strong> และผู้ตั้งโจทย์ได้รับ <strong>+4 VP</strong>
            </li>
            <li>
              <strong>ถ้า Conspirator โดนโหวตตั้งแต่ 2 เสียงขึ้นไป (ถูกจับได้):</strong> Conspirator และผู้ตั้งโจทย์ได้{' '}
              <strong>0 VP</strong>
            </li>
          </ul>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 bg-amber-500 hover:bg-amber-400 text-amber-950 font-black text-xs rounded-xl cursor-pointer transition-colors"
          >
            เข้าใจกติกาแล้ว ✓
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
