import React, { useState } from 'react';
import { BookOpen, Hammer, MapPin, ShieldAlert, Users } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  OUTBREAK_CHARACTER_IDS,
  OUTBREAK_CHARACTERS,
  OUTBREAK_CRAFTING_RECIPES,
  OUTBREAK_ITEMS,
  OUTBREAK_TILES,
  OutbreakTileTypeId,
} from '../../data/outbreakData';

interface OutbreakRuleGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'rules' | 'characters' | 'recipes' | 'tiles';

export const OutbreakRuleGuideModal: React.FC<OutbreakRuleGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [tab, setTab] = useState<GuideTab>('rules');

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="คู่มือ OUTBREAK DISTRICT"
      subtitle="กติกา 2 ช่วงเกม · 8 ตัวละคร · 8 สูตรคราฟต์ · 18 สถานที่"
      icon={<BookOpen className="w-5 h-5 text-emerald-400" />}
      maxWidth="2xl"
      className="!bg-[#0E1520] !text-slate-100"
      panelBorderClass="border-emerald-500/40"
      headerClassName="!bg-[#121C2B] !border-slate-800"
      footerClassName="!bg-[#121C2B] !border-slate-800"
      footer={
        <div className="flex justify-end w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
          >
            เข้าใจแล้ว · กลับเข้าเกม
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-slate-200">
        {/* Segmented Tab Controls */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
          {(
            [
              { id: 'rules', label: 'กติกาหลัก', icon: ShieldAlert },
              { id: 'characters', label: '8 ตัวละคร', icon: Users },
              { id: 'recipes', label: '8 สูตรคราฟต์', icon: Hammer },
              { id: 'tiles', label: '18 สถานที่', icon: MapPin },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'rules' && (
          <div className="space-y-3 text-xs leading-relaxed">
            <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1">
              <div className="font-black text-emerald-300">
                1. โครงสร้าง 2 ช่วงเกม (Co-op → Panic & Betrayal)
              </div>
              <p className="text-slate-300">
                ช่วงแรกคือ <strong>โหมดร่วมมือ</strong> (วันแรกในโหมดจบไว / 2 วันแรกในโหมดเข้มข้น) ระบบจะล็อกการหักหลังและ PvP ทั้งหมด จากนั้นจะเข้าสู่ <strong>โหมดตื่นตระหนกและหักหลัง</strong> ปลดล็อกกุญแจมือ, ลูกซองข่มขู่, รปภ.ล็อกประตู, ค่าผ่านทางสะพาน, เส้นทางหลบหนี (ที่นั่ง = ครึ่งหนึ่งของผู้เล่น) และการโหวตแพะรับบาป! ตั้งแต่วันที่ 2 สี่แยกกลางเมืองจะถูกซอมบี้บุกวันละ 2 ตัว
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
              <div className="font-black text-amber-300">
                2. ลูปประจำวัน 4 เฟส & กฎกันโกง
              </div>
              <p className="text-slate-300">
                <strong>Phase 1 Action (2 AP):</strong> เดิน/เปิดหมอก, ค้นหาของ, แลกของในช่องเดียวกัน, คราฟต์ของ, ใช้สกิล/ไอเทม อาวุธที่ใช้แล้วจะถูกล็อกจนจบวันแม้ส่งต่อให้เพื่อน ·{' '}
                <strong>Phase 2 Horde & Blind Defense:</strong> เปิดการ์ดเหตุการณ์, เทิร์น Alpha Zombie (2 Zombie AP), ป้องกันแบบปิด (เฉลยเฉพาะพลังโจมตีรวม! กันไม่แตกช่วง Panic ต้องโหวตแพะ ถ้าเสมอ/หมดเวลาโดนกัดทุกคน!) ·{' '}
                <strong>Phase 3 Secret Infection:</strong> ผู้ถูกกัดจั่วการ์ดติดเชื้อลับ (แผลถลอก / ติดเชื้อ 2 วันต้องใช้ยาต้านไวรัส / พาหะไร้พ่าย) ·{' '}
                <strong>Phase 4 End of Day:</strong> กินอาหาร/น้ำ 1 ชิ้น หรือเสีย 1 HP ผู้ที่ HP=0 หรือเชื้อครบกำหนดจะกลายเป็น Alpha Zombie
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/90 border border-rose-500/30 space-y-1">
              <div className="font-black text-rose-300">
                3. เงื่อนไขชนะ 4 รูปแบบ
              </div>
              <p className="text-slate-300">
                <strong>หลบหนีสำเร็จ:</strong> ขึ้นรถที่ลานจอดรถกู้ภัย (กุญแจ+น้ำมัน หรือ รถสปอร์ตแต่งซิ่งสูงสุด 2 ที่นั่ง) หรือขึ้นเฮลิคอปเตอร์ที่ดาดฟ้าห้าง ·{' '}
                <strong>รอดครบวันสุดท้าย:</strong> มนุษย์ที่ไม่ติดเชื้อชนะร่วมกัน ·{' '}
                <strong>ซอมบี้ชนะ:</strong> มนุษย์ตายหรือกลายร่างหมด ·{' '}
                <strong>พาหะไร้พ่ายชนะเดี่ยว:</strong> แพร่เชื้อลับใส่เพื่อนครบ 2+ คน (ผ่านการแลกของหรืออยู่ช่องเดียวกันตอนจบวัน) และรอดชีวิต
              </p>
            </div>
          </div>
        )}

        {tab === 'characters' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {OUTBREAK_CHARACTER_IDS.map((cid) => {
              const c = OUTBREAK_CHARACTERS[cid];
              return (
                <div
                  key={cid}
                  className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white">
                      {c.emoji} {c.nameTh}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-rose-300">
                      HP {c.maxHp}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-emerald-300">
                    {c.skillNameTh}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {c.skillDescTh}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'recipes' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {OUTBREAK_CRAFTING_RECIPES.map((r) => {
              const ingA = OUTBREAK_ITEMS[r.ingredients[0]];
              const ingB = OUTBREAK_ITEMS[r.ingredients[1]];
              const res = OUTBREAK_ITEMS[r.resultItemId];
              return (
                <div
                  key={r.id}
                  className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1"
                >
                  <div className="text-xs font-black text-amber-300">
                    {res.emoji} {r.nameTh}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {ingA.emoji} {ingA.nameTh} + {ingB.emoji} {ingB.nameTh}
                  </div>
                  <div className="text-[11px] text-slate-400">{r.effectTh}</div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'tiles' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.keys(OUTBREAK_TILES) as OutbreakTileTypeId[]).map((tid) => {
              const t = OUTBREAK_TILES[tid];
              return (
                <div
                  key={tid}
                  className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs font-black text-white">
                    <span>
                      {t.emoji} {t.nameTh}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-amber-300">
                      ของ {t.defaultLoot}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {t.shortRuleTh}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BaseModal>
  );
};
