import React from 'react';
import { BookOpen, Crown, Eye, Hourglass, Shield, Trophy } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

export interface InsiderGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InsiderGuideModal: React.FC<InsiderGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      title="คู่มือกติกา & บทบาท: จอมบงการคำใบ้ (Insider)"
      subtitle="OINK GAMES EDITION · 4–8 PLAYERS"
      icon={<BookOpen className="w-5 h-5 text-rose-900" />}
    >
      <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5">
          <div className="font-black text-rose-950 flex items-center gap-2">
            <Hourglass className="w-4 h-4 text-rose-700 shrink-0" />
            <span>กติกานาฬิกาทราย 2 ช่วง (ถาม-ตอบทายคำ &rarr; พลิกนาฬิกาจับผิด)</span>
          </div>
          <p>
            ทุกคนต้องช่วยกันถามคำถาม <strong>&ldquo;ใช่ / ไม่ใช่&rdquo;</strong> กับผู้คุมคำใบ้ (Master) เพื่อทายคำศัพท์ลับให้ถูกก่อนเวลาหมด
            เมื่อมีคนทายถูก นาฬิกาทรายจะถูกพลิกกลับทันที — ยิ่งใช้เวลาทายคำนานเท่าไหร่ เวลาคุยจับผิดหาตัวจอมบงการก็จะยิ่งมีมากเท่านั้น!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-300 space-y-1">
            <div className="font-black text-amber-950 flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-amber-700 shrink-0" />
              <span>ผู้คุมคำใบ้ (Master)</span>
            </div>
            <p className="text-xs text-slate-600">
              เปิดเผยตัวตนตั้งแต่ต้น เห็นคำลับและคอยตอบแค่ &ldquo;ใช่ / ไม่ใช่ / ไม่แน่ใจ&rdquo; พร้อมช่วยชาวบ้านโหวตหาตัว Insider ตอนท้าย
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/90 border border-rose-200 space-y-1">
            <div className="font-black text-rose-950 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-rose-700 shrink-0" />
              <span>จอมบงการ (Insider)</span>
            </div>
            <p className="text-xs text-slate-600">
              แอบลืมตาดูคำลับตอนกลางคืน! ต้องแกล้งถามชี้นำให้ชาวบ้านทายคำถูกทันเวลาโดยไม่ให้ใครจับได้ว่าตัวเองรู้คำตอบอยู่แล้ว
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200 space-y-1">
            <div className="font-black text-emerald-950 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>พลเมืองทั่วไป (Commons)</span>
            </div>
            <p className="text-xs text-slate-600">
              ไม่รู้คำลับ ต้องช่วยกันยิงคำถามเพื่อหาคำตอบ และสังเกตว่าใครถามคำถามที่แคบผิดปกติหรือชี้นำตรงเกินไป
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
          <div className="font-black text-slate-900 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-rose-700 shrink-0" />
            <span>การโหวตตัดสิน 2 ขั้นตอน (Two-Stage Voting)</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-xs text-slate-700">
            <li>
              <strong>หากเวลาหมดก่อนทายคำถูก:</strong> ทุกคนแพ้ร่วมกันทันที (รวมถึง Insider ด้วย!)
            </li>
            <li>
              <strong>โหวตรอบที่ 1 (ตัดสินคนทายคำถูก):</strong> ทุกคนโหวตว่าคนที่ทายคำถูกคือ Insider หรือไม่ หากเสียงข้างมากโหวตว่า &ldquo;ใช่&rdquo; จะเปิดการ์ดตัดสินผลแพ้-ชนะทันที
            </li>
            <li>
              <strong>โหวตรอบที่ 2 (โหวตใหญ่ทั้งวง):</strong> หากคนทายถูกรอดจากรอบแรก ทุกคนจะชี้โหวตผู้ต้องสงสัยพร้อมกัน (หากคะแนนเท่ากัน เสียงของ Master จะเป็นตัวตัดสิน)
            </li>
          </ul>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl cursor-pointer transition-colors"
          >
            เข้าใจกติกาแล้ว ✓
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
