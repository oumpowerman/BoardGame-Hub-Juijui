import React, { useCallback, useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

export function useBrowserFullscreen() {
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleBrowserFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback when browser or iframe blocks Fullscreen API: toggle state anyway
      setIsBrowserFullscreen((prev) => !prev);
    }
  }, []);

  return {
    isBrowserFullscreen,
    toggleBrowserFullscreen,
  };
}

interface IpadFullscreenViewportProps {
  children: React.ReactNode;
}

export const IpadFullscreenViewport: React.FC<IpadFullscreenViewportProps> = ({
  children,
}) => {
  const { isBrowserFullscreen, toggleBrowserFullscreen } =
    useBrowserFullscreen();

  return (
    <div className="fixed inset-0 z-40 h-dvh w-screen overflow-y-auto overflow-x-hidden bg-[#071120]">
      {children}

      {/* Universal Floating Fullscreen Toggle Badge for any game's iPad Central Board */}
      <div className="pointer-events-auto fixed right-3 bottom-3 z-50">
        <button
          type="button"
          onClick={() => void toggleBrowserFullscreen()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[#071120]/90 px-3 py-1.5 text-xs font-extrabold text-amber-200 shadow-2xl backdrop-blur-md hover:bg-[#0E1E38]"
          title="ขยายจอ iPad เต็มหน้าจอ 100%"
        >
          {isBrowserFullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5 text-amber-300" />
              <span>ย่อเต็มจอ</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
              <span>ขยายจอ iPad 100%</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
