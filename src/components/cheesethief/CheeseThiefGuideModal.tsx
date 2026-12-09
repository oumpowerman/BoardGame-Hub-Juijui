import React from 'react';
import { BookOpen, Dice5, Eye, Moon, Shield, Trophy, Users } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

export interface CheeseThiefGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CheeseThiefGuideModal: React.FC<CheeseThiefGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      title="คู่มือกติกา & บทบาท: หนูขโมยชีส (Cheese Thief)"
      subtitle="PARTY BLUFFING & DICE DEDUCTION · 4–8 PLAYERS"
      icon={<BookOpen className="w-5 h-5 text-amber-950" />}
    >
      <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
          <div className="font-black text-amber-950 flex items-center gap-2">
            <Dice5 className="w-4 h-4 text-amber-700 shrink-0" />
            <span>กติกาการทอยเต๋าในถ้วยและการตื่นตอนกลางคืน (1:00 – 6:00 น.)</span>
          </div>
          <p>
            ทุกคนทอยลูกเต๋าในถ้วยลับเพื่อกำหนด <strong>ชั่วโมงตื่นนอน (1–6 น.)</strong> ของตัวเอง
            เมื่อถึงชั่วโมงที่ตรงกับแต้มลูกเต๋าของตน ให้ลืมตาดูว่าชีสยังอยู่กลางโต๊ะหรือไม่ และมีใครตื่นพร้อมเราบ้าง!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-rose-50/90 border border-rose-200 space-y-1">
            <div className="font-black text-rose-950 flex items-center gap-1.5">
              <Moon className="w-4 h-4 text-rose-700 shrink-0" />
              <span>หนูขโมยชีส (Cheese Thief)</span>
            </div>
            <p className="text-xs text-slate-600">
              ตื่นในชั่วโมงลูกเต๋าของตัวเองเพื่อแอบหยิบชีสซ่อนไว้ และตอนเช้าต้องบลัฟฟ์โยนความผิดให้หนูตัวอื่นเพื่อให้รอดจากการถูกโหวต
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200 space-y-1">
            <div className="font-black text-emerald-950 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>หนูขี้เซา (Sleepyhead)</span>
            </div>
            <p className="text-xs text-slate-600">
              ตื่นตามชั่วโมงลูกเต๋าเพื่อเช็กว่าชีสหายไปหรือยัง หากตื่นคนเดียวในโหมด 5–8 คน จะได้แอบเปิดถ้วยดูแต้มเต๋าของเพื่อน 1 คน
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-orange-50/90 border border-orange-200 space-y-1">
            <div className="font-black text-orange-950 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-orange-700 shrink-0" />
              <span>ลูกสมุน (Follower · 5–8 คน)</span>
            </div>
            <p className="text-xs text-slate-600">
              โหมด 5 คน: คนที่ตื่นตรงกับโจรจะกลายเป็นลูกสมุนอัตโนมัติ / โหมด 6–8 คน: โจรแอบจิ้มเลือกลูกสมุน 1–2 คนตอนท้ายคืนเพื่อช่วยกันปกป้องโจร
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-purple-50/90 border border-purple-200 space-y-1">
            <div className="font-black text-purple-950 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-purple-700 shrink-0" />
              <span>หนูรับบาป (Fall Mouse · โหมดเสริม 6–8 คน)</span>
            </div>
            <p className="text-xs text-slate-600">
              ไม่ได้ขโมยชีส แต่มีเป้าหมายหลอกล่อให้ทุกคนเข้าใจผิดและโหวตชี้ตัวตัวเองให้มากที่สุดเพื่อขโมยชัยชนะเดี่ยวทันที!
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
          <div className="font-black text-slate-900 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-700 shrink-0" />
            <span>การคิดคะแนนสะสมประจำโต๊ะ (Table Session Points)</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-xs text-slate-700">
            <li>
              <strong>ทีมหนูขี้เซาจับโจรสำเร็จ:</strong> หนูขี้เซาทุกคนได้ <strong>+1 คะแนน</strong> (คนที่ชี้โหวตถูกตัวโจรรับโบนัสนักสืบอีก <strong>+1 คะแนน</strong>)
            </li>
            <li>
              <strong>หนูขโมยชีสหนีรอดสำเร็จ:</strong> หนูขโมยชีสได้ <strong>+2 คะแนน</strong> และลูกสมุนได้คนละ <strong>+1 คะแนน</strong>
            </li>
            <li>
              <strong>โหวตโดนหนูรับบาป (Fall Mouse):</strong> หนูรับบาปชนะเดี่ยวทันที รับ <strong>+3 คะแนน</strong>
            </li>
          </ul>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs rounded-xl cursor-pointer transition-colors"
          >
            เข้าใจกติกาแล้ว ✓
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
