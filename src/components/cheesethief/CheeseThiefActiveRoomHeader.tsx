import React from 'react';
import { QrCode, LogOut, Tablet, Trophy } from 'lucide-react';

export interface CheeseThiefActiveRoomHeaderProps {
  roomCode: string;
  roomName?: string;
  hostName: string;
  isHost: boolean;
  roundNumber?: number;
  isIpadConnected?: boolean;
  onOpenShareModal: () => void;
  onOpenScoreModal?: () => void;
  onSwitchToIpadTable?: () => void;
  onLeaveOrCloseRoom: () => void;
}

export const CheeseThiefActiveRoomHeader: React.FC<CheeseThiefActiveRoomHeaderProps> = ({
  roomCode,
  roomName,
  hostName,
  isHost,
  roundNumber = 1,
  isIpadConnected = false,
  onOpenShareModal,
  onOpenScoreModal,
  onSwitchToIpadTable,
  onLeaveOrCloseRoom,
}) => {
  return (
    <div className="space-y-3.5 pb-4 border-b border-amber-200/70">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span className="w-11 h-11 rounded-2xl bg-amber-400 text-amber-950 font-bold text-xl shadow-2xs flex items-center justify-center shrink-0">
          🧀
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-bold text-amber-800 uppercase truncate">
              CHEESE THIEF TABLE
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-mono font-extrabold text-amber-950 bg-amber-200/80 px-2 py-0.5 rounded-md whitespace-nowrap">
                รอบ {Math.max(1, roundNumber)}
              </span>
              <span className="text-[11px] font-mono font-extrabold text-amber-950 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-md whitespace-nowrap">
                #{roomCode}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 leading-snug truncate">
              {roomName || `โต๊ะของ ${hostName}`}
            </h1>
            {isIpadConnected && (
              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1 shrink-0">
                <Tablet className="w-3 h-3 text-emerald-600" />
                <span>iPad เชื่อมแล้ว</span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
        {onSwitchToIpadTable && (
          <button
            type="button"
            onClick={onSwitchToIpadTable}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-extrabold text-indigo-950 bg-indigo-100 hover:bg-indigo-200 border border-indigo-200 rounded-xl transition-all cursor-pointer whitespace-nowrap truncate"
          >
            <Tablet className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
            <span className="truncate">จอ iPad กลาง</span>
          </button>
        )}

        {onOpenScoreModal && (
          <button
            type="button"
            onClick={onOpenScoreModal}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-black text-emerald-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap truncate"
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">สรุปคะแนน</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenShareModal}
          className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-black text-amber-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap truncate"
        >
          <QrCode className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">แชร์ / QR</span>
        </button>

        <button
          type="button"
          onClick={onLeaveOrCloseRoom}
          className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap truncate"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{isHost ? 'ยุบห้อง' : 'ออกห้อง'}</span>
        </button>
      </div>
    </div>
  );
};
