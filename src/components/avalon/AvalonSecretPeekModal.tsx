import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Shield, Sparkles } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { AVALON_ROLES_META } from '../../data/avalonRules';
import { FirestorePlayer } from '../../firebase/tableService';
import { getAvalonRoleVisionList } from '../../firebase/table/avalonService';
import { AvalonRoleIcon } from './AvalonRoleIcon';

export interface AvalonSecretPeekModalProps {
  isOpen: boolean;
  onClose: () => void;
  myPlayer: FirestorePlayer | undefined;
  players: FirestorePlayer[];
  onPlayFlipSound?: () => void;
}

/**
 * In-Game Secret Role & Vision Peek Modal.
 * Always opens FACE-DOWN by default so neighbors at the table cannot accidentally see the role.
 */
export const AvalonSecretPeekModal: React.FC<AvalonSecretPeekModalProps> = ({
  isOpen,
  onClose,
  myPlayer,
  players,
  onPlayFlipSound,
}) => {
  const [isRevealed, setIsRevealed] = useState(false);

  // Always hide card again when modal closes
  useEffect(() => {
    if (!isOpen) {
      setIsRevealed(false);
    }
  }, [isOpen]);

  const roleMeta = AVALON_ROLES_META[myPlayer?.role || 'avalon_loyal_servant'];
  const isGood = roleMeta?.faction === 'good';
  const visionList = getAvalonRoleVisionList(myPlayer, players);

  const handleToggleReveal = () => {
    onPlayFlipSound?.();
    setIsRevealed((prev) => !prev);
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="แอบดูบทบาทและนิมิตของฉัน"
      subtitle="ปิดบังหน้าจอจากผู้เล่นข้างเคียงก่อนแตะเปิดไพ่"
      icon={<Shield className="w-5 h-5 text-emerald-700" />}
      maxWidth="md"
    >
      <div className="space-y-4">
        {!isRevealed ? (
          <button
            type="button"
            onClick={handleToggleReveal}
            className="w-full py-10 px-6 rounded-3xl bg-gradient-to-br from-slate-800 via-slate-900 to-amber-950 border-2 border-amber-400/70 text-amber-100 flex flex-col items-center justify-center gap-3 cursor-pointer shadow-lg hover:scale-[1.01] transition-transform"
          >
            <div className="w-16 h-16 rounded-full bg-amber-400/15 border border-amber-400/60 flex items-center justify-center text-3xl">
              ⚔️
            </div>
            <div className="space-y-1 text-center">
              <div className="text-base font-black text-amber-200">
                ไพ่บทบาทถูกคว่ำอยู่
              </div>
              <p className="text-xs text-amber-100/75">
                แตะที่นี่เพื่อเปิดดูบทบาทและนิมิตลับของคุณ
              </p>
            </div>
            <span className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400/20 border border-amber-400/50 text-xs font-bold text-amber-200 whitespace-nowrap">
              <Eye className="w-4 h-4" />
              แตะเพื่อเปิดดูชั่วคราว
            </span>
          </button>
        ) : (
          <div className="space-y-4">
            <div
              className={`p-5 rounded-3xl border-2 text-center space-y-3 ${
                isGood
                  ? 'bg-gradient-to-b from-emerald-50 via-white to-amber-50/40 border-emerald-400 text-emerald-950'
                  : 'bg-gradient-to-b from-rose-50 via-white to-amber-50/40 border-rose-400 text-rose-950'
              }`}
            >
              <div className="text-xs font-bold text-slate-600">
                {isGood ? 'ฝ่ายอัศวินแห่งอาเธอร์ (Good)' : 'ฝ่ายปีศาจแห่งมอร์ดเร็ด (Evil)'}
              </div>

              <div className="flex justify-center py-1">
                <AvalonRoleIcon roleId={roleMeta?.roleId} size="lg" />
              </div>

              <div>
                <h3 className="text-xl font-black text-slate-900">
                  {roleMeta?.nameTh || 'ไม่ทราบบทบาท'}
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {roleMeta?.description}
                </p>
              </div>
            </div>

            {visionList.length > 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                  <Sparkles
                    className={`w-4 h-4 ${
                      isGood ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  />
                  <span>นิมิตลับที่คุณมองเห็น ({visionList.length} คน)</span>
                </div>
                <div className="space-y-1.5">
                  {visionList.map((target) => (
                    <div
                      key={target.id}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-slate-900 truncate">
                        {target.name}
                      </span>
                      <span className="font-semibold text-slate-600 shrink-0">
                        {myPlayer?.role === 'avalon_percival'
                          ? 'Merlin หรือ Morgana'
                          : isGood
                          ? 'ฝ่ายปีศาจ'
                          : 'พวกพ้องปีศาจ'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600">
                บทบาทนี้ไม่มีนิมิตลับเพิ่มเติม ใช้การสังเกตและประวัติการโหวตช่วยวิเคราะห์
              </div>
            )}

            <button
              type="button"
              onClick={handleToggleReveal}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <EyeOff className="w-4 h-4" />
              คว่ำไพ่ซ่อนบทบาทกลับทันที
            </button>
          </div>
        )}
      </div>
    </BaseModal>
  );
};
