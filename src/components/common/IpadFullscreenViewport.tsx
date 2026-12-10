import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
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

interface IpadFullscreenViewportProps {
  children: React.ReactNode;
}

export const IpadFullscreenViewport: React.FC<IpadFullscreenViewportProps> = ({
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isImmersiveMode, setIsImmersiveMode] = useState<boolean>(false);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);

  const { isStandalone, isIOSOrIpadOS } = useBrowserFullscreen();
  const { isWakeLockActive } = useIpadTabletopLock(containerRef);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const runningAsStandaloneApp = isStandalone || isInstalled;

  const toggleImmersiveMode = useCallback(() => {
    setIsImmersiveMode((prev) => !prev);
  }, []);

  const openStandaloneGuide = useCallback(() => {
    setShowInstallModal(true);
  }, []);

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

  return (
    <IpadViewportContext.Provider value={contextValue}>
      <div
        ref={containerRef}
        className="ipad-safe-area fixed inset-0 z-40 h-dvh w-screen overflow-hidden overscroll-none bg-[#071120] touch-none select-none"
      >
        <div className="relative h-full w-full overflow-hidden">
          {children}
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
