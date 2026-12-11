import React, { Suspense, lazy, useState } from 'react';
import { Dices, Layers, Smartphone, Sparkles } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { BrandWordmark } from '../../common/BrandWordmark';

const LazyHeroTabletop3DCanvas = lazy(() =>
  import('./HeroTabletop3DCanvas').then((mod) => ({
    default: mod.HeroTabletop3DCanvas,
  }))
);

const HeroTabletop2DFallback: React.FC = () => {
  return (
    <div className="w-full h-full flex items-center justify-center py-2">
      <div className="flex items-center justify-center gap-3.5 sm:gap-5">
        <div className="flex items-center gap-1.5">
          <span className="w-10 h-10 rounded-xl bg-blue-900 text-amber-300 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </span>
          <span className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center">
            <Dices className="w-4 h-4" />
          </span>
        </div>

        <Sparkles className="w-5 h-5 text-amber-700 shrink-0" />

        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-900 text-white">
          <Smartphone className="w-5 h-5 text-amber-400 shrink-0" />
          <BrandWordmark className="text-sm text-white" />
        </div>
      </div>
    </div>
  );
};

export const HeroTabletop3DShowcase: React.FC = () => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [webglFailed, setWebglFailed] = useState(false);

  return (
    <div className="my-2 sm:my-3 -mx-2 sm:mx-0 h-[245px] sm:h-[275px] lg:h-[290px] relative overflow-visible">
      {prefersReducedMotion || webglFailed ? (
        <HeroTabletop2DFallback />
      ) : (
        <Suspense fallback={<HeroTabletop2DFallback />}>
          <LazyHeroTabletop3DCanvas onWebGLError={() => setWebglFailed(true)} />
        </Suspense>
      )}
    </div>
  );
};
