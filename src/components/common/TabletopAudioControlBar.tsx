import React from 'react';
import {
  Radio,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';

export interface TabletopAudioControlBarProps {
  isVoiceEnabled: boolean;
  onToggleVoice: () => void;
  isSfxEnabled: boolean;
  onToggleSfx: () => void;
  onReplayGm?: () => void;
  showSpeakerToggle?: boolean;
  activeSpeakerMode?: 'ipad' | 'host';
  onToggleSpeakerMode?: () => void;
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md';
  showLabels?: 'responsive' | 'always' | 'never';
  className?: string;
}

/**
 * Shared Enterprise Audio Control Strip for all TabletopNexus games.
 * Exposes independent GM Voice (TTS) and SFX (Web Audio) switches with
 * optional GM Replay and iPad/Host speaker routing toggle.
 */
export const TabletopAudioControlBar: React.FC<TabletopAudioControlBarProps> = ({
  isVoiceEnabled,
  onToggleVoice,
  isSfxEnabled,
  onToggleSfx,
  onReplayGm,
  showSpeakerToggle = false,
  activeSpeakerMode = 'ipad',
  onToggleSpeakerMode,
  tone = 'light',
  size = 'md',
  showLabels = 'responsive',
  className = '',
}) => {
  const heightCls =
    size === 'sm' ? 'h-8 text-[11px]' : 'h-8 sm:h-9 text-xs';
  const squareBtnCls =
    size === 'sm' ? 'h-8 w-8' : 'h-8 w-8 sm:h-9 sm:w-9';
  const toggleWidthCls =
    showLabels === 'always'
      ? 'px-2'
      : showLabels === 'never'
      ? size === 'sm'
        ? 'w-8'
        : 'w-8 sm:w-9'
      : 'w-8 sm:w-auto sm:px-2';
  const iconCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const labelCls =
    showLabels === 'always'
      ? 'inline'
      : showLabels === 'never'
      ? 'hidden'
      : 'hidden sm:inline';

  const isDark = tone === 'dark';

  const neutralBtn = isDark
    ? 'bg-zinc-800/90 hover:bg-zinc-700 border-zinc-700 text-zinc-300'
    : 'bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-600';

  const replayBtn = isDark
    ? 'bg-zinc-800/90 hover:bg-zinc-700 border-zinc-700 text-amber-300'
    : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800';

  const voiceActiveBtn = isDark
    ? 'bg-emerald-950/80 border-emerald-500/70 text-emerald-300'
    : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900';

  const sfxActiveBtn = isDark
    ? 'bg-amber-950/80 border-amber-500/70 text-amber-300'
    : 'bg-amber-100 hover:bg-amber-200/80 border-amber-300 text-amber-950';

  const speakerBtn = isDark
    ? 'bg-zinc-800/90 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
    : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900';

  return (
    <div
      className={`inline-flex items-center gap-1 sm:gap-1.5 shrink-0 ${className}`}
      role="group"
      aria-label="แผงควบคุมเสียงพากย์ GM และเสียงเอฟเฟกต์ SFX"
    >
      {showSpeakerToggle && onToggleSpeakerMode && (
        <button
          type="button"
          onClick={onToggleSpeakerMode}
          className={`${heightCls} px-2 sm:px-2.5 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${speakerBtn}`}
          title="สลับลำโพงเสียง GM ระหว่างจอกลาง iPad กับเครื่องโฮสต์"
          aria-label="สลับลำโพงเสียง GM"
        >
          <Radio className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span className="hidden md:inline">
            {activeSpeakerMode === 'ipad' ? 'ลำโพง: iPad' : 'ลำโพง: โฮสต์'}
          </span>
        </button>
      )}

      {onReplayGm && (
        <button
          type="button"
          onClick={onReplayGm}
          className={`${squareBtnCls} rounded-xl border inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors ${replayBtn}`}
          title="ฟังเสียงประกาศ GM ล่าสุดซ้ำ"
          aria-label="ฟังเสียงประกาศ GM ล่าสุดซ้ำ"
        >
          <RotateCcw className={iconCls} />
        </button>
      )}

      {/* Independent GM Voice (TTS) Toggle */}
      <button
        type="button"
        aria-pressed={isVoiceEnabled}
        onClick={onToggleVoice}
        className={`${heightCls} ${toggleWidthCls} rounded-xl border font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
          isVoiceEnabled ? voiceActiveBtn : neutralBtn
        }`}
        title={isVoiceEnabled ? 'ปิดเสียงพากย์ GM' : 'เปิดเสียงพากย์ GM'}
        aria-label={isVoiceEnabled ? 'ปิดเสียงพากย์ GM' : 'เปิดเสียงพากย์ GM'}
      >
        {isVoiceEnabled ? (
          <Volume2 className={`${iconCls} shrink-0`} />
        ) : (
          <VolumeX className={`${iconCls} shrink-0 opacity-75`} />
        )}
        <span className={`${labelCls} text-[11px] font-extrabold`}>GM</span>
      </button>

      {/* Independent SFX (Web Audio) Toggle */}
      <button
        type="button"
        aria-pressed={isSfxEnabled}
        onClick={onToggleSfx}
        className={`${heightCls} ${toggleWidthCls} rounded-xl border font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
          isSfxEnabled ? sfxActiveBtn : neutralBtn
        }`}
        title={isSfxEnabled ? 'ปิดเสียงเอฟเฟกต์ SFX' : 'เปิดเสียงเอฟเฟกต์ SFX'}
        aria-label={isSfxEnabled ? 'ปิดเสียงเอฟเฟกต์ SFX' : 'เปิดเสียงเอฟเฟกต์ SFX'}
      >
        <Sparkles
          className={`w-3.5 h-3.5 shrink-0 ${isSfxEnabled ? '' : 'opacity-45'}`}
        />
        <span
          className={`${labelCls} text-[11px] font-extrabold ${
            isSfxEnabled ? '' : 'line-through opacity-75'
          }`}
        >
          SFX
        </span>
      </button>
    </div>
  );
};
