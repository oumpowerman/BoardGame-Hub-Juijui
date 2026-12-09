import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  Maximize2,
  Minimize2,
  Shrink,
  Sun,
  Tablet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  useBrowserFullscreen,
  useIpadTabletopLock,
} from '../../hooks/useIpadTabletopLock';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { IpadStandaloneInstallModal } from './IpadStandaloneInstallModal';

export { useBrowserFullscreen } from '../../hooks/useIpadTabletopLock';

export interface IpadViewportContextValue {
  isImmersiveMode: boolean;
  setImmersiveMode: (next: boolean) => void;
  toggleImmersiveMode: () => void;
  isStandalone: boolean;
  isIOSOrIpadOS: boolean;
  isWakeLockActive: boolean;
  openStandaloneGuide: () => void;
}

const DEFAULT_IPAD_VIEWPORT_CONTEXT: IpadViewportContextValue = {
  isImmersiveMode: false,
  setImmersiveMode: () => {},
  toggleImmersiveMode: () => {},
  isStandalone: false,
  isIOSOrIpadOS: false,
  isWakeLockActive: false,
  openStandaloneGuide: () => {},
};

const IpadViewportContext = createContext<IpadViewportContextValue>(
  DEFAULT_IPAD_VIEWPORT_CONTEXT
);

export function useIpadViewportContext(): IpadViewportContextValue {
  return useContext(IpadViewportContext);
}

const IPAD_STANDALONE_TIP_DISMISSED_KEY = 'tn_ipad_standalone_tip_dismissed_v1';

interface IpadFullscreenViewportProps {
  children: React.ReactNode;
}

export const IpadFullscreenViewport: React.FC<IpadFullscreenViewportProps> = ({
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isImmersiveMode, setIsImmersiveMode] = useState<boolean>(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);
  const [tipDismissed, setTipDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return localStorage.getItem(IPAD_STANDALONE_TIP_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const {
    isBrowserFullscreen,
    isStandalone,
    isIOSOrIpadOS,
    supportsBrowserFullscreen,
    toggleBrowserFullscreen,
  } = useBrowserFullscreen();
  const { isWakeLockActive } = useIpadTabletopLock(containerRef);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const runningAsStandaloneApp = isStandalone || isInstalled;

  const toggleImmersiveMode = useCallback(() => {
    setIsImmersiveMode((prev) => !prev);
  }, []);

  const openStandaloneGuide = useCallback(() => {
    setShowInstallModal(true);
  }, []);

  const handleDismissTip = useCallback(() => {
    setTipDismissed(true);
    try {
      localStorage.setItem(IPAD_STANDALONE_TIP_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const handleInstallAction = useCallback(async () => {
    if (isInstallable && !isIOSOrIpadOS) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowInstallModal(true);
  }, [install, isIOSOrIpadOS, isInstallable]);

  const contextValue = useMemo<IpadViewportContextValue>(
    () => ({
      isImmersiveMode,
      setImmersiveMode: setIsImmersiveMode,
      toggleImmersiveMode,
      isStandalone: runningAsStandaloneApp,
      isIOSOrIpadOS,
      isWakeLockActive,
      openStandaloneGuide,
    }),
    [
      isImmersiveMode,
      toggleImmersiveMode,
      runningAsStandaloneApp,
      isIOSOrIpadOS,
      isWakeLockActive,
      openStandaloneGuide,
    ]
  );

  const showIpadSafariTip =
    isIOSOrIpadOS && !runningAsStandaloneApp && !tipDismissed && !isDockCollapsed;

  return (
    <IpadViewportContext.Provider value={contextValue}>
      <div
        ref={containerRef}
        className="ipad-safe-area fixed inset-0 z-40 h-dvh w-screen overflow-hidden overscroll-none bg-[#071120] touch-none select-none"
      >
        <div className="relative h-full w-full overflow-hidden">
          {children}
        </div>

        {/* Bottom-Left Floating Tabletop Control Dock (never overlaps right-side 3D camera hints/toolbars) */}
        <div
          className="pointer-events-auto fixed z-50 flex flex-col items-start gap-2"
          style={{
            left: 'max(0.75rem, env(safe-area-inset-left, 0px))',
            bottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          {/* Concise 1-time iPad Safari Standalone Tip */}
          <AnimatePresence>
            {showIpadSafariTip && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.2 }}
                className="flex max-w-[290px] items-center gap-2 rounded-2xl border border-amber-400/45 bg-[#0b1526]/95 px-3 py-2 text-[11px] font-semibold text-amber-100 shadow-2xl"
              >
                <Tablet className="h-4 w-4 shrink-0 text-amber-400" />
                <button
                  type="button"
                  onClick={openStandaloneGuide}
                  className="min-w-0 flex-1 cursor-pointer text-left leading-snug hover:text-amber-300"
                >
                  เพิ่มลงหน้าจอโฮม 1 ครั้ง = เต็มจอ 100% ถาวร ปัดลงไม่หลุด
                </button>
                <button
                  type="button"
                  onClick={handleDismissTip}
                  aria-label="ซ่อนคำแนะนำหน้าจอโฮม"
                  className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Compact Dock Row */}
          <div className="flex items-center gap-1.5">
            {isDockCollapsed ? (
              <button
                type="button"
                onClick={() => setIsDockCollapsed(false)}
                aria-label="แสดงปุ่มควบคุมจอกลาง iPad"
                title="แสดงปุ่มควบคุมจอกลาง iPad"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#D4AF37]/50 bg-[#071120]/92 text-amber-300 shadow-2xl hover:bg-[#0E1E38]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#D4AF37]/40 bg-[#071120]/92 p-1 shadow-2xl">
                <button
                  type="button"
                  onClick={() => setIsDockCollapsed(true)}
                  aria-label="พับแถบควบคุมจอกลาง"
                  title="พับแถบควบคุม"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-stone-400 hover:bg-white/10 hover:text-amber-200"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {/* Stable In-App 100% Tabletop Mode (Never triggers Safari swipe-down exit) */}
                <button
                  type="button"
                  onClick={toggleImmersiveMode}
                  aria-pressed={isImmersiveMode}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-extrabold whitespace-nowrap ${
                    isImmersiveMode
                      ? 'border-amber-300 bg-amber-400 text-stone-950'
                      : 'border-amber-500/35 bg-white/5 text-amber-200 hover:bg-white/10'
                  }`}
                  title="ซ่อนขอบและแถบด้านบนเพื่อใช้พื้นที่กระดาน 100% แบบเสถียรในแอป"
                >
                  {isImmersiveMode ? (
                    <>
                      <Shrink className="h-3.5 w-3.5 shrink-0" />
                      <span>แสดงแถบ</span>
                    </>
                  ) : (
                    <>
                      <Expand className="h-3.5 w-3.5 shrink-0" />
                      <span>เต็มจอเสถียร 100%</span>
                    </>
                  )}
                </button>

                {/* Auto-hidden once running inside PWA Standalone App */}
                {!runningAsStandaloneApp && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleInstallAction()}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-2.5 text-[11px] font-extrabold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
                      title="ติดตั้งเป็นแอปบนหน้าจอโฮมเพื่อใช้งานเต็มจอถาวร ปัดลงไม่หลุด"
                    >
                      {isIOSOrIpadOS ? (
                        <Tablet className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                      ) : (
                        <Download className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                      )}
                      <span>
                        {isIOSOrIpadOS ? 'โหมดแอปไม่หลุด' : 'ติดตั้งแอป'}
                      </span>
                    </button>

                    {/* Native Browser Fullscreen for Desktop / Android (avoid Safari iPad video-fullscreen trap) */}
                    {!isIOSOrIpadOS && supportsBrowserFullscreen && (
                      <button
                        type="button"
                        onClick={() => void toggleBrowserFullscreen()}
                        aria-label={
                          isBrowserFullscreen
                            ? 'ออกจากเต็มจอเบราว์เซอร์'
                            : 'ขยายเต็มจอเบราว์เซอร์'
                        }
                        title={
                          isBrowserFullscreen
                            ? 'ย่อเต็มจอเบราว์เซอร์'
                            : 'ขยายเต็มจอเบราว์เซอร์'
                        }
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-amber-500/35 bg-white/5 text-amber-200 hover:bg-white/10"
                      >
                        {isBrowserFullscreen ? (
                          <Minimize2 className="h-3.5 w-3.5" />
                        ) : (
                          <Maximize2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </>
                )}

                {/* Subtle Wake Lock indicator icon */}
                {isWakeLockActive && (
                  <span
                    className="inline-flex h-8 w-7 items-center justify-center text-amber-400/90"
                    title="ล็อกหน้าจอไม่ให้ดับอัตโนมัติ (Wake Lock ทำงานอยู่)"
                    aria-label="หน้าจอถูกล็อกไม่ให้ดับ"
                  >
                    <Sun className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <IpadStandaloneInstallModal
          isOpen={showInstallModal}
          onClose={() => setShowInstallModal(false)}
          isIOSOrIpadOS={isIOSOrIpadOS}
          isInstallable={isInstallable}
          onTriggerNativeInstall={install}
        />
      </div>
    </IpadViewportContext.Provider>
  );
};
