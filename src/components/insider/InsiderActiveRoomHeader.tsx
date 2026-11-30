import React from 'react';
import { QrCode, LogOut } from 'lucide-react';

export interface InsiderActiveRoomHeaderProps {
  roomCode: string;
  roomName?: string;
  hostName: string;
  isHost: boolean;
  onOpenShareModal: () => void;
  onLeaveOrCloseRoom: () => void;
}

export const InsiderActiveRoomHeader: React.FC<InsiderActiveRoomHeaderProps> = ({
  roomCode,
  roomName,
  hostName,
  isHost,
  onOpenShareModal,
  onLeaveOrCloseRoom,
}) => {
  return (
    <div className="space-y-3.5 pb-4 border-b border-rose-200/70">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span className="w-11 h-11 rounded-2xl bg-rose-500 text-white font-bold text-xl shadow-2xs flex items-center justify-center shrink-0">
          🕵️
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-bold text-rose-700 uppercase truncate">
              INSIDER TABLE
            </span>
            <span className="text-[11px] font-mono font-extrabold text-rose-900 bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">
              #{roomCode}
            </span>
          </div>
          <h1 className="text-base sm:text-xl font-extrabold text-slate-900 leading-snug truncate">
            {roomName || `โต๊ะของ ${hostName}`}
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 w-full sm:max-w-sm">
        <button
          type="button"
          onClick={onOpenShareModal}
          className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-black text-white bg-rose-500 hover:bg-rose-600 rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap truncate"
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
