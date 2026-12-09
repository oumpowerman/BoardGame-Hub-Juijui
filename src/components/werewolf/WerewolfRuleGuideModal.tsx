import React from 'react';
import { BaseModal } from '../ui/BaseModal';
import {
  WEREWOLF_ROLE_META,
  WEREWOLF_ROLE_ORDER,
} from '../../data/werewolfData';

interface WerewolfRuleGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WerewolfRuleGuideModal: React.FC<WerewolfRuleGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="กติกาคืนหมาป่า (One Night Werewolf)"
      maxWidth="lg"
    >
      <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
        <section className="space-y-1.5">
          <h4 className="text-sm font-black text-slate-900">
            หัวใจของเกม (เล่นจบในคืนเดียว!)
          </h4>
          <p>
            ใช้การ์ดเท่ากับ <strong>จำนวนผู้เล่น + 3 ใบ</strong> (แจกให้ทุกคนคนละ 1 ใบ และวางคว่ำไว้กองกลาง 3 ใบ)
            ในตอนกลางคืนแต่ละบทบาทจะตื่นตามลำดับเพื่อแอบดูหรือสลับการ์ด
            จากนั้นตอนเช้าทุกคนถกเถียงและ<strong>โหวตพร้อมกันครั้งเดียว</strong>เพื่อจับมนุษย์หมาป่า
          </p>
        </section>

        <section className="space-y-1.5 p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
          <h4 className="text-xs font-black text-indigo-950">
            เงื่อนไขการชนะสำคัญ
          </h4>
          <ul className="space-y-1 list-disc pl-4 text-indigo-950/90">
            <li>
              <strong>ฝ่ายชาวบ้านชนะ:</strong> จับมนุษย์หมาป่าได้อย่างน้อย 1 ตัว หรือกรณีไม่มีหมาป่าในวงเลย ต้องโหวตวนคนละ 1 เสียง (ไม่มีใครตาย)
            </li>
            <li>
              <strong>ฝ่ายหมาป่าชนะ:</strong> มนุษย์หมาป่าทุกคนรอดชีวิต (และคนฟอกหนังไม่ถูกโหวตตาย)
            </li>
            <li>
              <strong>คนฟอกหนัง (Tanner) ชนะ:</strong> ถูกโหวตคัดออกได้สำเร็จ!
            </li>
            <li>
              <strong>นายพราน (Hunter):</strong> หากถูกโหวตตาย คนที่นายพรานชี้โหวตจะตายตามไปด้วยทันที
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h4 className="text-sm font-black text-slate-900">
            บทบาททั้งหมดและลำดับการตื่น (#1–#8)
          </h4>
          <div className="space-y-1.5">
            {WEREWOLF_ROLE_ORDER.map((roleId) => {
              const meta = WEREWOLF_ROLE_META[roleId];
              return (
                <div
                  key={roleId}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5"
                >
                  <span className="text-lg shrink-0" aria-hidden="true">
                    {meta.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="font-black text-slate-900">
                      {meta.nightOrder !== null && (
                        <span className="text-indigo-600 font-mono mr-1">
                          #{meta.nightOrder}
                        </span>
                      )}
                      {meta.nameTh}{' '}
                      <span className="font-medium text-slate-500">
                        ({meta.teamLabelTh})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {meta.shortAbilityTh}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="pt-2 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black cursor-pointer"
          >
            เข้าใจแล้ว
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
