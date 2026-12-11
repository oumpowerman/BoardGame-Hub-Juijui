import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Box,
  Compass,
  LogOut,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Ayutthaya3DCameraView } from './three3d/Ayutthaya3DIslandBoard';
import { Ayutthaya3DShowcaseId } from './three3d/ayutthaya3DModels';

interface AyutthayaIpadSettingsMenuProps {
  showSettingsMenu: boolean;
  setShowSettingsMenu: React.Dispatch<React.SetStateAction<boolean>>;
  is3DMode: boolean;
  setIs3DMode: React.Dispatch<React.SetStateAction<boolean>>;
  cameraViewMode: Ayutthaya3DCameraView;
  setCameraViewMode: React.Dispatch<
    React.SetStateAction<Ayutthaya3DCameraView>
  >;
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (v: boolean) => void;
  onInspectLandmark: (landmark: Ayutthaya3DShowcaseId) => void;
  onReplayGm: () => void;
  onOpenRuleGuide: () => void;
  onExitIpadMode: () => void;
}

export const AyutthayaIpadSettingsMenu: React.FC<
  AyutthayaIpadSettingsMenuProps
> = ({
  showSettingsMenu,
  setShowSettingsMenu,
  is3DMode,
  setIs3DMode,
  cameraViewMode,
  setCameraViewMode,
  isVoiceEnabled,
  setIsVoiceEnabled,
  onInspectLandmark,
  onReplayGm,
  onOpenRuleGuide,
  onExitIpadMode,
}) => {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowSettingsMenu((v) => !v)}
        aria-label="ตั้งค่ากระดานและเสียง"
        className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-bold ${
          showSettingsMenu
            ? 'border-amber-300 bg-amber-400 text-slate-950 font-black'
            : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:bg-slate-800'
        }`}
      >
        <Settings className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">ตั้งค่า</span>
      </button>

      <AnimatePresence>
        {showSettingsMenu && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setShowSettingsMenu(false)}
            />
            <motion.div
              key="ayu-settings-popover"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="absolute top-10 right-0 z-40 w-72 space-y-3 rounded-2xl border border-[#D4AF37]/45 bg-[#071120] p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-black text-amber-300">
                  ⚙️ ตั้งค่าเกาะเมืองอยุธยา & เสียง
                </span>
                <button
                  type="button"
                  onClick={() => setShowSettingsMenu(false)}
                  aria-label="ปิดเมนูตั้งค่า"
                  className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* 1. 3D vs 2D & Camera Preset */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIs3DMode((v) => !v)}
                  className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 text-xs font-black text-amber-200 hover:bg-amber-500/30"
                >
                  <Box className="h-3.5 w-3.5 text-amber-300" />
                  <span>โหมด: {is3DMode ? '3D' : '2D'}</span>
                </button>

                {is3DMode && (
                  <button
                    type="button"
                    onClick={() =>
                      setCameraViewMode((v) =>
                        v === 'tilted' ? 'high' : 'tilted'
                      )
                    }
                    className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-amber-100 hover:bg-slate-800"
                  >
                    <Compass className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      {cameraViewMode === 'tilted' ? 'มุมเอียง 3D' : 'มุมสูง'}
                    </span>
                  </button>
                )}
              </div>

              {is3DMode && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsMenu(false);
                    onInspectLandmark('citadel');
                  }}
                  className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-slate-900 text-xs font-bold text-amber-200 hover:bg-slate-800"
                >
                  <span>🔍 ส่องโมเดล 3D รอบเกาะเมือง 360°</span>
                </button>
              )}

              {/* 2. Audio & Rulebook */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
                  className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  {isVoiceEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                  )}
                  <span>{isVoiceEnabled ? 'GM เปิด' : 'GM ปิด'}</span>
                </button>
                <button
                  type="button"
                  onClick={onReplayGm}
                  className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-amber-300 hover:bg-slate-800"
                >
                  <span>🔊 ทวนเสียง</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsMenu(false);
                    onOpenRuleGuide();
                  }}
                  className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>กติกา</span>
                </button>
              </div>

              {/* 3. Exit iPad Mode */}
              <button
                type="button"
                onClick={() => {
                  setShowSettingsMenu(false);
                  onExitIpadMode();
                }}
                className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/70 text-xs font-black text-rose-200 hover:bg-rose-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>ออกจากโหมดจอ iPad</span>
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
