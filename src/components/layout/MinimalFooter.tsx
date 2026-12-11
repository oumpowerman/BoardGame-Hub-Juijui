import React from 'react';
import { Dices } from 'lucide-react';
import { ActiveSection } from '../Navbar';
import { GAME_REGISTRY } from '../../config/gameRegistry';
import { BrandWordmark } from '../common/BrandWordmark';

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
    <footer className="border-t border-[#E8DFD1] bg-[#FDFBF7]/85 backdrop-blur-xs mt-10 pb-24 md:pb-0">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 space-y-3.5">
        {/* Row 1: Brand Identity + Primary Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#1C1917] text-[#E8CFA0] border border-[#C8A46B]/40 flex items-center justify-center shrink-0">
              <Dices className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="truncate">
                <BrandWordmark className="text-xs" />
              </div>
              <p className="text-[11px] text-[#7A6C5B] truncate">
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
                  ? 'text-[#9A7440] font-bold'
                  : 'text-[#6E604E] hover:text-[#1C1917] font-medium'
              }`}
            >
              คลังเกม
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('leaderboard')}
              className={`whitespace-nowrap shrink-0 py-1.5 cursor-pointer transition-colors ${
                activeSection === 'leaderboard'
                  ? 'text-[#9A7440] font-bold'
                  : 'text-[#6E604E] hover:text-[#1C1917] font-medium'
              }`}
            >
              ตารางอันดับ
            </button>
            <button
              type="button"
              onClick={onOpenFriendModal}
              className="whitespace-nowrap shrink-0 py-1.5 text-[#6E604E] hover:text-[#1C1917] font-medium cursor-pointer transition-colors"
            >
              เพื่อน ({friendsCount})
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('architecture')}
              className={`whitespace-nowrap shrink-0 py-1.5 cursor-pointer transition-colors ${
                activeSection === 'architecture'
                  ? 'text-[#9A7440] font-bold'
                  : 'text-[#6E604E] hover:text-[#1C1917] font-medium'
              }`}
            >
              โครงสร้างระบบ
            </button>
          </nav>
        </div>

        {/* Row 2: Quiet Sub-bar */}
        <div className="pt-3 border-t border-[#EFE7DA] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-[#9B8C78]">
          <span>รองรับการเล่นร่วมกันบนมือถือและหน้าจอกลาง iPad</span>
          <span>Boardgame ฮับ · ปาร์ตี้บอร์ดเกมสด</span>
        </div>
      </div>
    </footer>
  );
};
