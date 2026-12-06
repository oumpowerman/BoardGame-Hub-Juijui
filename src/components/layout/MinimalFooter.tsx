import React from 'react';
import { Dices } from 'lucide-react';
import { ActiveSection } from '../Navbar';
import { GAME_REGISTRY } from '../../config/gameRegistry';

interface MinimalFooterProps {
  activeSection: ActiveSection;
  friendsCount: number;
  onSelectSection: (section: ActiveSection) => void;
  onOpenFriendModal: () => void;
}

export const MinimalFooter: React.FC<MinimalFooterProps> = ({
  activeSection,
  friendsCount,
  onSelectSection,
  onOpenFriendModal,
}) => {
  const handleNavigate = (section: ActiveSection) => {
    onSelectSection(section);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer className="border-t border-rose-100 bg-white/75 backdrop-blur-xs mt-10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 space-y-3.5">
        {/* Row 1: Brand Identity + Primary Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-tr from-amber-200 via-rose-100 to-pink-100 border border-amber-300/80 flex items-center justify-center shrink-0">
              <Dices className="w-3.5 h-3.5 text-amber-700" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-800 truncate">
                TabletopNexus
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                แพลตฟอร์มบอร์ดเกมปาร์ตี้ออนไลน์ · {GAME_REGISTRY.length} เกมเล่นสด
              </p>
            </div>
          </div>

          <nav
            aria-label="เมนูลัดท้ายหน้า"
            className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs"
          >
            <button
              type="button"
              onClick={() => handleNavigate('catalog')}
              className={`whitespace-nowrap shrink-0 py-1.5 cursor-pointer transition-colors ${
                activeSection === 'catalog'
                  ? 'text-amber-800 font-bold'
                  : 'text-slate-600 hover:text-amber-700 font-medium'
              }`}
            >
              คลังเกม
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('leaderboard')}
              className={`whitespace-nowrap shrink-0 py-1.5 cursor-pointer transition-colors ${
                activeSection === 'leaderboard'
                  ? 'text-amber-800 font-bold'
                  : 'text-slate-600 hover:text-amber-700 font-medium'
              }`}
            >
              ตารางอันดับ
            </button>
            <button
              type="button"
              onClick={onOpenFriendModal}
              className="whitespace-nowrap shrink-0 py-1.5 text-slate-600 hover:text-amber-700 font-medium cursor-pointer transition-colors"
            >
              เพื่อน ({friendsCount})
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('architecture')}
              className={`whitespace-nowrap shrink-0 py-1.5 cursor-pointer transition-colors ${
                activeSection === 'architecture'
                  ? 'text-amber-800 font-bold'
                  : 'text-slate-600 hover:text-amber-700 font-medium'
              }`}
            >
              โครงสร้างระบบ
            </button>
          </nav>
        </div>

        {/* Row 2: Quiet Sub-bar */}
        <div className="pt-3 border-t border-rose-100/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-400">
          <span>รองรับการเล่นร่วมกันบนมือถือและหน้าจอกลาง iPad</span>
          <span>TabletopNexus · ปาร์ตี้บอร์ดเกมสด</span>
        </div>
      </div>
    </footer>
  );
};
