import React from 'react';
import { BaseModal } from '../../ui/BaseModal';
import { AYUTTHAYA_BUILDING_COSTS } from '../../../data/ayutthayaData';
import { AYUTTHAYA_DARK_MODAL_PROPS } from './ayutthayaModalTheme';

export interface AyutthayaRuleGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AyutthayaRuleGuideModal: React.FC<
  AyutthayaRuleGuideModalProps
> = ({ isOpen, onClose }) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="📖 คู่มือเจ้าสัว: บุกเบิกอโยธยา (Ayutthaya: Golden Trade)"
      maxWidth="lg"
      {...AYUTTHAYA_DARK_MODAL_PROPS}
    >
      <div className="space-y-4 text-xs leading-relaxed text-slate-200">
        <div className="rounded-xl border border-amber-500/45 bg-amber-950/85 p-3">
          <div className="font-bold text-amber-300">
            🏆 เป้าหมายชัยชนะ (เจ้าสัวเอกแห่งอโยธยา)
          </div>
          <p className="mt-1 text-amber-50">
            ผู้เล่นคนแรกที่สะสม <strong>คะแนนบารมี (Prestige Points)</strong>{' '}
            ครบ <strong>10 คะแนน</strong> ในเทิร์นของตนเอง จะเป็นผู้ชนะทันที!
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900/95 p-3">
          <div className="font-bold text-amber-300">
            🏗️ ตารางสิ่งก่อสร้างและต้นทุนทรัพยากร
          </div>
          {Object.values(AYUTTHAYA_BUILDING_COSTS).map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2 last:border-none last:pb-0"
            >
              <div>
                <div className="font-bold text-white">
                  {item.emoji} {item.nameTh}
                </div>
                <div className="text-slate-300">{item.shortDescTh}</div>
              </div>
              <span className="shrink-0 rounded-md bg-amber-500/25 px-2 py-0.5 font-bold text-amber-300">
                {item.prestigePoints}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/95 p-3">
          <div className="font-bold text-sky-300">
            🌊 กติกาพิเศษเมื่อทอยได้ 7: &ldquo;พายุน้ำหลาก&rdquo;
          </div>
          <ul className="mt-1 list-inside list-disc space-y-1 text-slate-200">
            <li>
              ผู้เล่นที่ถือการ์ดทรัพยากรในมือ <strong>เกิน 7 ใบ</strong>{' '}
              ต้องสละการ์ดครึ่งหนึ่ง (ปัดเศษลง)
            </li>
            <li>
              ผู้เล่นเจ้าของเทิร์นย้ายหมาก <strong>พายุน้ำหลาก (🌊)</strong>{' '}
              ไปวางบนช่องใดก็ได้ (ช่องนั้นจะไม่ผลิตทรัพยากรจนกว่าพายุจะย้ายออก)
              และสุ่มริบทรัพยากร 1 ใบจากผู้เล่นที่มีหมู่บ้าน/เมืองท่าติดช่องนั้น
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/95 p-3">
          <div className="font-bold text-emerald-300">
            🎖️ ตำแหน่งเกียรติยศพิเศษ (+2 คะแนนบารมี)
          </div>
          <ul className="mt-1 list-inside list-disc space-y-1 text-slate-200">
            <li>
              <strong>🛶 เจ้าแห่งเส้นทางน้ำ (+2 บารมี):</strong>{' '}
              ผู้เล่นคนแรกที่เชื่อมคลองต่อเนื่องกันอย่างน้อย 5 เส้น
              (เปลี่ยนมือเมื่อมีผู้ขุดยาวกว่า)
            </li>
            <li>
              <strong>⛵ แม่ทัพใหญ่กรุงศรีฯ (+2 บารมี):</strong>{' '}
              ผู้เล่นคนแรกที่เปิดใช้การ์ด &ldquo;กองเรือลาดตระเวน&rdquo; ครบ 3
              ใบ (เปลี่ยนมือเมื่อมีผู้เปิดใช้มากกว่า)
            </li>
          </ul>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-amber-500 px-4 py-2 font-extrabold text-slate-950 hover:bg-amber-400"
          >
            เข้าใจกติกาแล้ว
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
