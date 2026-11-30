import React from 'react';
import { Radio, Volume2, VolumeX } from 'lucide-react';

export interface InsiderSpeakerBarProps {
  isHost: boolean;
  isHostVoiceEnabled: boolean;
  hostName: string;
  onTestVoice: () => void;
  onToggleVoice: () => void;
}

export const InsiderSpeakerBar: React.FC<InsiderSpeakerBarProps> = ({
  isHost,
  isHostVoiceEnabled,
  hostName,
  onTestVoice,
  onToggleVoice,
}) => {
  return (
    <div className="p-3.5 sm:p-4 bg-rose-50/90 border border-rose-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <span className="p-2 rounded-xl bg-rose-500 text-white font-bold shrink-0">
          <Radio
            className={`w-3.5 h-3.5 ${
              isHostVoiceEnabled ? 'animate-pulse text-white' : 'text-rose-200'
            }`}
          />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
            <span>ลำโพง Game Master:</span>
            <span
              className={
                isHostVoiceEnabled
                  ? 'text-emerald-700 font-bold'
                  : 'text-slate-500 font-bold'
              }
            >
              {isHostVoiceEnabled
                ? 'เปิดเสียงพากย์ไทย (โฮสต์)'
                : 'ปิดเสียงพากย์ (Mute)'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {isHost
              ? 'เครื่องนี้จะพากย์เสียงสั่ง "ทุกคนหลับตา - อินไซเดอร์ลืมตาดูคำลับ" ให้ทั้งโต๊ะ'
              : `เสียง Game Master จะเปล่งออกจากเครื่องของ ${hostName} (โฮสต์)`}
          </p>
        </div>
      </div>

      <div className="w-full sm:w-auto shrink-0">
        {isHost ? (
          <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onTestVoice}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-rose-100/60 text-rose-950 border border-rose-300 rounded-xl font-bold text-xs transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              <span className="truncate">🔊 ทดสอบเสียง</span>
            </button>
            <button
              type="button"
              onClick={onToggleVoice}
              className={`w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-extrabold text-xs transition-all cursor-pointer whitespace-nowrap truncate ${
                isHostVoiceEnabled
                  ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-2xs'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
              }`}
            >
              {isHostVoiceEnabled ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {isHostVoiceEnabled ? 'เสียง: เปิด' : 'เสียง: ปิด'}
              </span>
            </button>
          </div>
        ) : (
          <div className="w-full sm:w-auto text-center text-[11px] font-semibold text-slate-500 bg-white/80 px-3 py-2 rounded-xl border border-slate-200">
            ฟังเสียงจากเครื่องโฮสต์
          </div>
        )}
      </div>
    </div>
  );
};
