import React from 'react';
import { Volume2, VolumeX, QrCode, LogOut, Sparkles } from 'lucide-react';

export interface UndercoverActiveRoomHeaderProps {
  roomCode: string;
  roomName?: string;
  hostName: string;
  isHost: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onTestVoice?: () => void;
  onOpenShareModal: () => void;
  onLeaveRoom: () => void;
}

export const UndercoverActiveRoomHeader: React.FC<UndercoverActiveRoomHeaderProps> = ({
  roomCode,
  roomName,
  hostName,
  isHost,
  soundEnabled,
  onToggleSound,
  onTestVoice,
  onOpenShareModal,
  onLeaveRoom,
}) => {
  return (
    <div className="space-y-3.5 pb-4 border-b border-violet-200/70">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span className="w-11 h-11 rounded-2xl bg-violet-500 text-white font-bold text-xl shadow-2xs flex items-center justify-center shrink-0">
          🕶️
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-bold text-violet-700 uppercase truncate">
              UNDERCOVER TABLE
            </span>
            <span className="text-[11px] font-mono font-extrabold text-violet-900 bg-violet-100 border border-violet-200 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">
              #{roomCode}
            </span>
          </div>
          <h1 className="text-base sm:text-xl font-extrabold text-slate-900 leading-snug truncate">
            {roomName || `โต๊ะของ ${hostName}`}
          </h1>
        </div>
      </div>

      <div
        className={`grid gap-2 w-full ${
          onTestVoice ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
        }`}
      >
        {onTestVoice && (
          <button
            type="button"
            onClick={onTestVoice}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 transition-colors cursor-pointer whitespace-nowrap truncate"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">ทดสอบเสียง GM</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleSound}
          className={`w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs border transition-colors cursor-pointer whitespace-nowrap truncate ${
            soundEnabled
              ? 'bg-violet-50 border-violet-200 text-violet-900'
              : 'bg-slate-100 border-slate-200 text-slate-500'
          }`}
        >
          {soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5 text-violet-600 shrink-0" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <span className="truncate">
            {soundEnabled ? 'เสียง GM: เปิด' : 'เสียง GM: ปิด'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenShareModal}
          className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-black text-white bg-violet-500 hover:bg-violet-600 rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap truncate"
        >
          <QrCode className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">แชร์ / QR</span>
        </button>

        <button
          type="button"
          onClick={onLeaveRoom}
          className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap truncate"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{isHost ? 'ยุบห้อง' : 'ออกห้อง'}</span>
        </button>
      </div>
    </div>
  );
};
