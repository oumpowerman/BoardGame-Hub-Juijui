import React from 'react';
import {
  Volume2,
  VolumeX,
  RotateCcw,
  Smartphone,
  Tablet,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { FirestoreRoom } from '../../firebase/tableService';
import { TtsStatusSnapshot } from '../../utils/thaiGameMasterTTS';

interface DyingMessageGmVoiceBarProps {
  room: FirestoreRoom;
  isHost: boolean;
  isIpadBoardView: boolean;
  isVoiceEnabled: boolean;
  ttsSnapshot: TtsStatusSnapshot;
  activeSpeakerMode: 'ipad' | 'host';
  isDesignatedSpeaker: boolean;
  currentPhaseTitle: string;
  currentGmScript: string;
  onUnlockAndReplay: () => void;
  onReplayScript: () => void;
  onTestVoice: () => void;
  onToggleSpeakerMode: () => void;
}

export const DyingMessageGmVoiceBar: React.FC<DyingMessageGmVoiceBarProps> = ({
  room,
  isHost,
  isIpadBoardView,
  isVoiceEnabled,
  ttsSnapshot,
  activeSpeakerMode,
  isDesignatedSpeaker,
  currentPhaseTitle,
  currentGmScript,
  onUnlockAndReplay,
  onReplayScript,
  onTestVoice,
  onToggleSpeakerMode,
}) => {
  const showUnlockBanner =
    isDesignatedSpeaker &&
    isVoiceEnabled &&
    ttsSnapshot.status !== 'ready';

  const canSwitchSpeaker =
    Boolean(room.dmIpadConnected) && (isHost || isIpadBoardView);

  if (!currentGmScript && !showUnlockBanner) {
    return null;
  }

  const speakerLabel = room.dmIpadConnected
    ? activeSpeakerMode === 'host'
      ? 'มือถือโฮสต์เป็นตัวพากย์หลัก'
      : 'จอ iPad กลางโต๊ะเป็นตัวพากย์หลัก'
    : 'มือถือโฮสต์เป็นตัวพากย์หลัก';

  return (
    <div className="space-y-2.5">
      {/* 1. Audio Unlock / Browser Compatibility Banner */}
      {showUnlockBanner && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0 text-amber-800">
              {ttsSnapshot.status === 'needs_unlock' ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-extrabold text-amber-950">
                {ttsSnapshot.status === 'needs_unlock'
                  ? 'เบราว์เซอร์รอการแตะหน้าจอเพื่อปลดล็อกเสียง GM'
                  : ttsSnapshot.status === 'no_thai_voice'
                  ? 'อุปกรณ์นี้ยังไม่มีชุดเสียงภาษาไทยในระบบ'
                  : 'เบราว์เซอร์นี้ไม่รองรับเสียงสังเคราะห์ (Speech API)'}
              </div>
              <p className="text-[11px] sm:text-xs text-amber-800 leading-relaxed">
                {ttsSnapshot.status === 'needs_unlock'
                  ? 'แตะปุ่มด้านขวา 1 ครั้งเพื่อให้ iOS / Android / iPad อนุญาตเสียงพากย์ GM อัตโนมัติ (ตรวจสอบว่าไม่ได้เปิดปุ่มปิดเสียงข้างเครื่อง)'
                  : ttsSnapshot.status === 'no_thai_voice'
                  ? 'เสียงระฆังสัญญาณและแถบคำพูด GM ด้านล่างยังทำงานตามปกติ สามารถกดฟังซ้ำหรือเปิดเสียงภาษาไทยในการตั้งค่าเครื่องได้'
                  : 'หากเปิดผ่านแอปแชท (เช่น LINE / Messenger) แนะนำให้กดเปิดใน Safari หรือ Chrome เพื่อให้ได้ยินเสียงพากย์ GM'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onUnlockAndReplay}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
          >
            <Volume2 className="w-4 h-4 shrink-0" />
            <span>
              {ttsSnapshot.status === 'needs_unlock'
                ? 'แตะเพื่อเปิดเสียง GM'
                : 'ลองเล่นเสียงอีกครั้ง'}
            </span>
          </button>
        </div>
      )}

      {/* 2. Live GM Spoken Script Bar */}
      {currentGmScript && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-sky-50/90 border border-sky-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                isVoiceEnabled
                  ? 'bg-white border-sky-200 text-sky-700'
                  : 'bg-slate-100 border-slate-200 text-slate-400'
              }`}
            >
              {isVoiceEnabled ? (
                <Sparkles className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-sky-800">
                <span>บทพากย์ GM</span>
                {currentPhaseTitle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{currentPhaseTitle}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="text-slate-600">{speakerLabel}</span>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-relaxed">
                “{currentGmScript}”
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onReplayScript}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>{room.status === 'lobby' ? 'ทดสอบเสียง GM' : 'ฟังซ้ำ'}</span>
            </button>

            {room.status !== 'lobby' && (
              <button
                type="button"
                onClick={onTestVoice}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>ทดสอบเสียง</span>
              </button>
            )}

            {canSwitchSpeaker && (
              <button
                type="button"
                onClick={onToggleSpeakerMode}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  activeSpeakerMode === 'host'
                    ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-900'
                    : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-900'
                }`}
                title="สลับเครื่องหลักที่ออกเสียงพากย์ GM ระหว่างจอ iPad กับมือถือโฮสต์"
              >
                {activeSpeakerMode === 'host' ? (
                  <>
                    <Tablet className="w-3.5 h-3.5 shrink-0" />
                    <span>คืนเสียงให้ iPad</span>
                  </>
                ) : (
                  <>
                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                    <span>ให้มือถือโฮสต์พูดแทน</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
