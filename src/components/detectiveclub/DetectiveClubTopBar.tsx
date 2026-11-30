import React from 'react';
import { ArrowLeft, QrCode, Users } from 'lucide-react';
import { FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';

export interface DetectiveClubTopBarProps {
  activeRoom: FirestoreRoom | null;
  currentUser: UserProfile;
  friendsCount: number;
  pendingFriendRequestsCount: number;
  onBackClick: () => void;
  onOpenFriendModal: () => void;
  onOpenShareModal: () => void;
}

export const DetectiveClubTopBar: React.FC<DetectiveClubTopBarProps> = ({
  activeRoom,
  currentUser,
  friendsCount,
  pendingFriendRequestsCount,
  onBackClick,
  onOpenFriendModal,
  onOpenShareModal,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-amber-200/80 shadow-xs">
      <div className="max-w-[1320px] mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Back to Catalog + Game Branding */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBackClick}
            title="กลับสู่คลังบอร์ดเกม"
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors cursor-pointer shrink-0 min-h-[40px] sm:min-h-[42px]"
          >
            <ArrowLeft className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="hidden sm:inline">กลับสู่คลังบอร์ดเกม</span>
          </button>

          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-amber-500 text-amber-950 flex items-center justify-center font-bold text-base sm:text-lg shadow-2xs shrink-0">
              🔍
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-base font-extrabold text-slate-900 truncate">
                สมาคมนักสืบ (Detective Club)
              </div>
              <div className="text-[11px] text-slate-500 hidden sm:block truncate">
                เล่น 4–8 คนด้วยการ์ดจริง · ตั้งคำลับ แจกสมุดบันทึกดิจิทัล และจับผิดสายลับที่แอบเนียน!
              </div>
            </div>
          </div>
        </div>

        {/* Right: QR Share, Friends & Account */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {activeRoom && (
            <button
              type="button"
              onClick={onOpenShareModal}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-extrabold rounded-xl transition-all cursor-pointer min-h-[40px] sm:min-h-[42px] shadow-2xs shrink-0 whitespace-nowrap"
              title="ชวนเพื่อนด้วย QR Code หรือคัดลอกลิงก์"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">ชวนเพื่อน / QR</span>
              <span className="sm:hidden font-mono text-[11px]">
                #{activeRoom.roomCode}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenFriendModal}
            className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-900 text-xs font-bold rounded-xl transition-colors cursor-pointer min-h-[40px] sm:min-h-[42px] shrink-0 whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="hidden sm:inline">เพื่อน ({friendsCount})</span>
            <span className="sm:hidden">({friendsCount})</span>
            {pendingFriendRequestsCount > 0 && (
              <span className="px-1.5 py-0.5 bg-rose-600 text-white text-[10px] font-mono font-extrabold rounded-md">
                +{pendingFriendRequestsCount}
              </span>
            )}
          </button>

          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl text-xs">
            <span className="text-slate-500">Account:</span>
            <strong className="text-slate-900 font-bold">
              {currentUser.accountName}
            </strong>
            <span className="font-mono text-[11px] text-amber-800">
              ({currentUser.friendCode})
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
