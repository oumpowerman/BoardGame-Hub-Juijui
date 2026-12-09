import React from 'react';
import { Palette, Sparkles, Tablet, Target } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

export interface HuesCuesRuleGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HuesCuesRuleGuideModal: React.FC<HuesCuesRuleGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      showGrabHandle={true}
      icon={<Palette className="w-5 h-5 text-pink-700" />}
      title="กติกาการเล่น Hues & Cues (ทายสีจากคำใบ้)"
      subtitle="ปาร์ตี้เกมสื่อใจด้วย 480 เฉดสี · รองรับ 3–10 คน"
    >
      <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
        <div className="p-4 rounded-2xl bg-gradient-to-br from-pink-50 via-white to-amber-50 border border-pink-200 space-y-2">
          <div className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-pink-600" />
            <span>ขั้นตอนการเล่นในแต่ละรอบ</span>
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-slate-700">
            <li>
              <strong>ดูสีลับ &amp; ให้คำใบ้แรก (1 คำ):</strong>{' '}
              ผู้ให้คำใบ้ประจำรอบเลือก 1 สีจาก 4 สีลับบนมือถือ แล้วพิมพ์คำใบ้ที่ 1{' '}
              <em>(ความยาว 1 คำ เช่น &ldquo;แตงโม&rdquo;, &ldquo;ชาไทย&rdquo;)</em>
            </li>
            <li>
              <strong>ผู้เล่นวางหมากทายสีรอบแรก:</strong>{' '}
              เพื่อนทุกคนเลื่อนพิกัดผ่านปุ่มลูกศร <code>▲ ▼ ◄ ►</code> บนมือถือ
              หรือลากหมากบนกระดาน iPad กลางโต๊ะ
            </li>
            <li>
              <strong>คำใบ้เสริมรอบสอง (ไม่เกิน 2 คำ):</strong>{' '}
              ผู้ให้คำใบ้ให้คำใบ้เพิ่มเติม <em>(เช่น &ldquo;เขียวขี้ม้า&rdquo;)</em>{' '}
              เพื่อให้ทุกคนขยับปรับตำแหน่งหมากให้แม่นยิ่งขึ้น
            </li>
            <li>
              <strong>เปิดกรอบคะแนน 3×3 และ 5×5:</strong>{' '}
              วางกรอบคะแนนลงบนกระดาน iPad เพื่อคำนวณแต้มให้ทั้งผู้ทายและผู้ให้คำใบ้
            </li>
          </ol>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
          <div className="font-extrabold text-sm text-amber-950 flex items-center gap-1.5">
            <Target className="w-4 h-4 text-rose-600" />
            <span>กติกาการคิดคะแนน</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-white border border-rose-200">
              <div className="font-black text-rose-700 tabular-nums">
                +3 คะแนน
              </div>
              <div className="text-[11px] text-slate-600">
                ทายตรงช่องสีเป้าหมายเป๊ะ
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-amber-300">
              <div className="font-black text-amber-700 tabular-nums">
                +2 คะแนน
              </div>
              <div className="text-[11px] text-slate-600">
                อยู่ในกรอบ 3×3 รอบเป้าหมาย
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-slate-200">
              <div className="font-black text-slate-800 tabular-nums">
                +1 คะแนน
              </div>
              <div className="text-[11px] text-slate-600">
                อยู่ในขอบนอกกรอบ 5×5
              </div>
            </div>
          </div>
          <p className="text-[11px] text-amber-900 pt-1">
            💡 <strong>ผู้ให้คำใบ้:</strong> ได้รับ <strong>+1 คะแนน</strong>{' '}
            ต่อทุกหมากของผู้เล่นที่เข้ามาอยู่ในกรอบ 3×3 รอบสีเป้าหมาย (ยิ่งใบ้แม่น
            เพื่อนได้แต้ม เรายิ่งได้แต้มตาม!)
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
          <Tablet className="w-4 h-4 text-pink-600 shrink-0 mt-0.5" />
          <div className="text-[11px] text-slate-600">
            <strong>เคล็ดลับจอกลาง iPad:</strong> สามารถกด{' '}
            <em>ขยายเต็มจอ iPad</em> เพื่อให้ทุกคนล้อมวงดู 480 สีได้ชัดเจน
            และยังสามารถลากหมากบนจอ iPad ให้ซิงค์กลับไปยังมือถือของผู้เล่นแต่ละคนได้ทันที
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-extrabold text-xs cursor-pointer transition-colors"
        >
          เข้าใจแล้ว กลับไปเล่นต่อ
        </button>
      </div>
    </BaseModal>
  );
};
