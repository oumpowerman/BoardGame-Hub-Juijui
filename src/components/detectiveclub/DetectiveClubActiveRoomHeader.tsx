import React from 'react';
import {
  Volume2,
  VolumeX,
  QrCode,
  LogOut,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';

export interface DetectiveClubActiveRoomHeaderProps {
  roomCode: string;
  roomName?: string;
  hostName: string;
  isHost: boolean;
  soundEnabled: boolean;
  ttsSnapshot?: TtsStatusSnapshot;
  canReplayNarration?: boolean;
  onToggleSound: () => void;
  onTestVoice?: () => void;
  onReplayNarration?: () => void;
  onOpenShareModal: () => void;
  onLeaveRoom: () => void;
}

export const DetectiveClubActiveRoomHeader: React.FC<
  DetectiveClubActiveRoomHeaderProps
> = ({
  roomCode,
  roomName,
  hostName,
  isHost,
  soundEnabled,
  ttsSnapshot,
  canReplayNarration = false,
  onToggleSound,
  onTestVoice,
  onReplayNarration,
  onOpenShareModal,
  onLeaveRoom,
}) => {
  const needsAudioUnlock =
    isHost && soundEnabled && Boolean(ttsSnapshot && !ttsSnapshot.isUnlocked);

  return (
    <div className="space-y-3.5 pb-4 border-b border-amber-200/70">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span className="w-11 h-11 rounded-2xl bg-amber-500 text-amber-950 font-bold text-xl shadow-2xs flex items-center justify-center shrink-0">
          🔍
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-bold text-amber-800 uppercase truncate">
              DETECTIVE CLUB TABLE
            </span>
            <span className="text-[11px] font-mono font-extrabold text-amber-950 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">
              #{roomCode}
            </span>
          </div>
          <h1 className="text-base sm:text-xl font-extrabold text-slate-900 leading-snug truncate">
            {roomName || `โต๊ะของ ${hostName}`}
          </h1>
        </div>
      </div>

      {/* One-Tap Audio Unlock Banner for iOS/Mobile Hosts when browser blocks autoplay */}
      {needsAudioUnlock && onReplayNarration && (
        <button
          type="button"
          onClick={onReplayNarration}
          className="w-full py-2.5 px-3.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Volume2 className="w-4 h-4 text-amber-700 shrink-0 animate-pulse" />
          <span>แตะเพื่อปลดล็อกเสียงพากย์ GM บนอุปกรณ์นี้</span>
        </button>
      )}

      <div
        className={`grid gap-2 w-full ${
          isHost && onTestVoice
            ? 'grid-cols-2 sm:grid-cols-4'
            : 'grid-cols-2 sm:grid-cols-3'
        }`}
      >
        {isHost && onTestVoice ? (
          <>
            {canReplayNarration && onReplayNarration ? (
              <button
                type="button"
                onClick={onReplayNarration}
                aria-label="พากย์เสียง GM ซ้ำในเฟสปัจจุบัน"
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs bg-white hover:bg-amber-50 border border-amber-300 text-amber-950 transition-colors cursor-pointer whitespace-nowrap truncate"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate">
                  {ttsSnapshot?.isSpeaking ? 'กำลังพากย์...' : 'พากย์ซ้ำ'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onTestVoice}
                aria-label="ทดสอบเสียง GM"
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs bg-white hover:bg-amber-50 border border-amber-300 text-amber-950 transition-colors cursor-pointer whitespace-nowrap truncate"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate">ทดสอบเสียง GM</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'ปิดเสียง GM' : 'เปิดเสียง GM'}
              className={`w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs border transition-colors cursor-pointer whitespace-nowrap truncate ${
                soundEnabled
                  ? 'bg-amber-50 border-amber-300 text-amber-950 font-extrabold'
                  : 'bg-slate-100 border-slate-200 text-slate-500'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span className="truncate">
                {soundEnabled ? 'เสียง GM: เปิด' : 'เสียง GM: ปิด'}
              </span>
            </button>
          </>
        ) : (
          <div className="col-span-2 sm:col-span-1 w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs bg-amber-50/70 border border-amber-200/80 text-amber-900 whitespace-nowrap truncate">
            <Volume2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span className="truncate">เสียง GM: ออกที่เครื่องโฮสต์</span>
          </div>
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
