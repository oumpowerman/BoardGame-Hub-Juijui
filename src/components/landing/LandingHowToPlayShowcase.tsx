import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Dices,
  Film,
  Image as ImageIcon,
  Maximize2,
  Pause,
  Play,
  X,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from 'motion/react';
import {
  DEFAULT_HOW_TO_PLAY_CARDS,
  HowToPlayMediaCard,
  resolveHowToPlayMedia,
} from '../../utils/howToPlayMedia';
import { LANDING_EASE, ScrollReveal } from './LandingMotionPrimitives';

interface MediaSurfaceProps {
  card: HowToPlayMediaCard;
  interactiveVideo?: boolean;
  className?: string;
}

export const HowToPlayMediaSurface: React.FC<MediaSurfaceProps> = ({
  card,
  interactiveVideo = false,
  className = '',
}) => {
  const resolved = useMemo(
    () => resolveHowToPlayMedia(card.mediaUrl, card.mediaType),
    [card.mediaUrl, card.mediaType]
  );

  const [imgStage, setImgStage] = useState<'primary' | 'fallback' | 'broken'>(
    'primary'
  );
  const [videoStage, setVideoStage] = useState<'direct' | 'iframe' | 'broken'>(
    'direct'
  );

  useEffect(() => {
    setImgStage('primary');
    setVideoStage('direct');
  }, [card.mediaUrl, card.mediaType]);

  if (!resolved.isValid) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-50 to-stone-200/80 text-stone-600 px-4 text-center ${className}`}
      >
        <Dices className="w-7 h-7 text-amber-800/70 mb-1.5" />
        <span className="text-xs font-semibold text-stone-700 line-clamp-1">
          {card.title}
        </span>
      </div>
    );
  }

  if (card.mediaType === 'video') {
    if (videoStage === 'direct' && resolved.directVideoUrl) {
      return (
        <video
          src={resolved.directVideoUrl}
          poster={resolved.primaryImageUrl || undefined}
          autoPlay
          loop
          muted={!interactiveVideo}
          controls={interactiveVideo}
          playsInline
          preload="metadata"
          onError={() => {
            if (resolved.drivePreviewUrl) {
              setVideoStage('iframe');
            } else {
              setVideoStage('broken');
            }
          }}
          className={`w-full h-full object-cover bg-slate-950 ${className}`}
        />
      );
    }

    if (videoStage === 'iframe' && resolved.drivePreviewUrl) {
      return (
        <iframe
          src={resolved.drivePreviewUrl}
          title={card.title}
          allow="autoplay; encrypted-media"
          referrerPolicy="no-referrer"
          loading="lazy"
          className={`w-full h-full border-0 bg-slate-950 ${
            interactiveVideo ? '' : 'pointer-events-none'
          } ${className}`}
        />
      );
    }

    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-stone-800 to-slate-900 text-stone-200 px-4 text-center ${className}`}
      >
        <Film className="w-7 h-7 text-amber-400 mb-1.5" />
        <span className="text-xs font-semibold line-clamp-1">{card.title}</span>
        <span className="text-[11px] text-stone-400 mt-0.5">
          ตั้งแชร์ไฟล์เป็นสาธารณะเพื่อเล่นวิดีโอ
        </span>
      </div>
    );
  }

  const activeImgSrc =
    imgStage === 'primary'
      ? resolved.primaryImageUrl
      : imgStage === 'fallback'
      ? resolved.fallbackImageUrl
      : '';

  if (activeImgSrc) {
    return (
      <img
        src={activeImgSrc}
        alt={card.title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (imgStage === 'primary' && resolved.fallbackImageUrl) {
            setImgStage('fallback');
          } else {
            setImgStage('broken');
          }
        }}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-50 to-stone-200/80 text-stone-600 px-4 text-center ${className}`}
    >
      <Dices className="w-7 h-7 text-amber-800/70 mb-1.5" />
      <span className="text-xs font-semibold text-stone-700 line-clamp-1">
        {card.title}
      </span>
    </div>
  );
};

interface LandingHowToPlayShowcaseProps {
  cards?: HowToPlayMediaCard[];
}

const DRIFT_PX_PER_SEC = 44;

export const LandingHowToPlayShowcase: React.FC<
  LandingHowToPlayShowcaseProps
> = ({ cards }) => {
  const prefersReducedMotion = useReducedMotion();
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [lightboxCard, setLightboxCard] = useState<HowToPlayMediaCard | null>(
    null
  );

  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const pendingStepRef = useRef(0);
  const stridePxRef = useRef(0);
  const pausedStateRef = useRef(false);
  const isViewportVisible = useInView(viewportRef, { amount: 0.05 });

  const touchRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    axis: 'undecided' | 'horizontal' | 'vertical';
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    axis: 'undecided',
    moved: false,
  });

  const activeCards = useMemo(
    () => (cards && cards.length > 0 ? cards : DEFAULT_HOW_TO_PLAY_CARDS),
    [cards]
  );

  const { baseCount, loopCards } = useMemo(() => {
    if (prefersReducedMotion) {
      return { baseCount: activeCards.length, loopCards: activeCards };
    }
    const repeatTimes = Math.max(1, Math.ceil(6 / Math.max(1, activeCards.length)));
    const base: HowToPlayMediaCard[] = [];
    for (let r = 0; r < repeatTimes; r += 1) {
      base.push(...activeCards);
    }
    return {
      baseCount: base.length,
      loopCards: [...base, ...base],
    };
  }, [activeCards, prefersReducedMotion]);

  pausedStateRef.current =
    isPaused || isHovered || Boolean(lightboxCard) || !isViewportVisible;

  const measureCardStepWidth = useCallback((): number => {
    const track = trackRef.current;
    if (!track || track.children.length < 2) {
      return typeof window !== 'undefined' && window.innerWidth < 640 ? 301 : 350;
    }
    const firstEl = track.children[0] as HTMLElement;
    const secondEl = track.children[1] as HTMLElement;
    const diff = secondEl.offsetLeft - firstEl.offsetLeft;
    return diff > 0 ? diff : Math.round(firstEl.getBoundingClientRect().width + 16);
  }, []);

  const updateCachedStride = useCallback(() => {
    const track = trackRef.current;
    if (!track || track.children.length <= baseCount || baseCount <= 0) return;
    const firstEl = track.children[0] as HTMLElement;
    const secondHalfStartEl = track.children[baseCount] as HTMLElement;
    const exactStride = secondHalfStartEl.offsetLeft - firstEl.offsetLeft;
    if (exactStride > 0) {
      stridePxRef.current = exactStride;
    } else {
      stridePxRef.current = track.scrollWidth / 2;
    }
  }, [baseCount]);

  useEffect(() => {
    updateCachedStride();
    const track = trackRef.current;
    if (!track || typeof window === 'undefined') return;

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateCachedStride);
      observer.observe(track);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateCachedStride, { passive: true });
    return () => window.removeEventListener('resize', updateCachedStride);
  }, [updateCachedStride, loopCards.length]);

  const wrapAndApplyTransform = useCallback(
    (nextOffset: number) => {
      const track = trackRef.current;
      if (!track) return;
      if (stridePxRef.current <= 0) {
        updateCachedStride();
      }
      const strideWidth = stridePxRef.current;
      let wrapped = nextOffset;
      if (strideWidth > 0) {
        wrapped = ((wrapped % strideWidth) + strideWidth) % strideWidth;
      }
      offsetRef.current = wrapped;
      track.style.transform = `translate3d(${-wrapped.toFixed(2)}px, 0, 0)`;
    },
    [updateCachedStride]
  );

  // Reset offset smoothly when card set changes
  useEffect(() => {
    offsetRef.current = 0;
    pendingStepRef.current = 0;
    updateCachedStride();
    if (trackRef.current) {
      trackRef.current.style.transform = 'translate3d(0px, 0, 0)';
    }
  }, [loopCards.length, updateCachedStride]);

  // Bidirectional GPU-composited rAF marquee loop (auto-pauses when off-screen)
  useEffect(() => {
    if (prefersReducedMotion || !isViewportVisible) {
      if (prefersReducedMotion && trackRef.current) {
        trackRef.current.style.transform = '';
      }
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      let nextOffset = offsetRef.current;
      const isTouchingHorizontally =
        touchRef.current.active && touchRef.current.axis === 'horizontal';

      if (!pausedStateRef.current && !isTouchingHorizontally) {
        nextOffset += DRIFT_PX_PER_SEC * dt;
      }

      if (Math.abs(pendingStepRef.current) > 0.4) {
        const chunk = pendingStepRef.current * Math.min(1, dt * 11);
        nextOffset += chunk;
        pendingStepRef.current -= chunk;
      } else if (pendingStepRef.current !== 0) {
        nextOffset += pendingStepRef.current;
        pendingStepRef.current = 0;
      }

      wrapAndApplyTransform(nextOffset);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [prefersReducedMotion, isViewportVisible, wrapAndApplyTransform]);

  const handleStep = useCallback(
    (direction: -1 | 1) => {
      const stepPx = measureCardStepWidth();
      if (prefersReducedMotion) {
        viewportRef.current?.scrollBy({
          left: direction * stepPx,
          behavior: 'auto',
        });
        return;
      }
      pendingStepRef.current += direction * stepPx;
    },
    [measureCardStepWidth, prefersReducedMotion]
  );

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.touches.length !== 1) return;
    const t = e.touches[0];
    pendingStepRef.current = 0;
    touchRef.current = {
      active: true,
      startX: t.clientX,
      startY: t.clientY,
      lastX: t.clientX,
      axis: 'undecided',
      moved: false,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !touchRef.current.active || e.touches.length !== 1) {
      return;
    }
    const t = e.touches[0];
    const state = touchRef.current;

    if (state.axis === 'undecided') {
      const dx = Math.abs(t.clientX - state.startX);
      const dy = Math.abs(t.clientY - state.startY);
      if (dx < 6 && dy < 6) return;
      state.axis = dx >= dy ? 'horizontal' : 'vertical';
    }

    if (state.axis !== 'horizontal') return;

    const deltaX = state.lastX - t.clientX;
    state.lastX = t.clientX;
    if (Math.abs(deltaX) > 1) {
      state.moved = true;
    }
    wrapAndApplyTransform(offsetRef.current + deltaX);
  };

  const handleTouchEnd = () => {
    if (prefersReducedMotion) return;
    const wasMoved = touchRef.current.moved;
    touchRef.current.active = false;
    touchRef.current.axis = 'undecided';
    if (wasMoved) {
      window.setTimeout(() => {
        touchRef.current.moved = false;
      }, 120);
    }
  };

  useEffect(() => {
    if (!lightboxCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxCard(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxCard]);

  return (
    <ScrollReveal yOffset={22} delay={0.12} amount={0.12} className="mt-10">
      {/* Quiet Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="text-xs text-stone-500 font-medium tabular-nums">
          ตัวอย่างบรรยากาศและขั้นตอนจริง · {activeCards.length} ตัวอย่าง · ไหลวนอัตโนมัติ (คลิกที่การ์ดเพื่อขยาย)
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="เลื่อนดูการ์ดก่อนหน้า"
            title="การ์ดก่อนหน้า"
            className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg border border-stone-200 bg-white hover:border-stone-400 hover:bg-stone-50 text-stone-700 transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="เลื่อนดูการ์ดถัดไป"
            title="การ์ดถัดไป"
            className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg border border-stone-200 bg-white hover:border-stone-400 hover:bg-stone-50 text-stone-700 transition-colors cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {!prefersReducedMotion && (
            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              className="inline-flex items-center gap-1.5 h-11 sm:h-9 px-3 rounded-lg border border-stone-200 bg-white hover:border-stone-400 text-xs font-semibold text-stone-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                  <span>เล่นสไลด์ต่อ</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-stone-600 shrink-0" />
                  <span>หยุดชั่วคราว</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Infinite Bidirectional Auto-Sliding Media Card Strip */}
      <div
        ref={viewportRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`relative ${
          prefersReducedMotion
            ? 'overflow-x-auto pb-2'
            : 'overflow-hidden touch-pan-y select-none'
        }`}
      >
        {/* Left & Right Soft Warm Linen Edge Masks */}
        {!prefersReducedMotion && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 w-12 z-10 bg-gradient-to-r from-[#FDFBF7] to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-12 z-10 bg-gradient-to-l from-[#FDFBF7] to-transparent"
            />
          </>
        )}

        <div
          ref={trackRef}
          className={
            prefersReducedMotion
              ? 'flex gap-4'
              : 'flex w-max will-change-transform gap-4 sm:gap-5 py-1'
          }
        >
          {loopCards.map((card, idx) => {
            const stepAccent =
              idx % 4 === 0
                ? {
                    label: 'text-indigo-700',
                    hoverBorder: 'hover:border-indigo-400/70',
                    action: 'text-indigo-700 group-hover:text-indigo-900',
                    bar: 'bg-indigo-500',
                  }
                : idx % 4 === 1
                ? {
                    label: 'text-emerald-700',
                    hoverBorder: 'hover:border-emerald-400/70',
                    action: 'text-emerald-700 group-hover:text-emerald-900',
                    bar: 'bg-emerald-500',
                  }
                : idx % 4 === 2
                ? {
                    label: 'text-orange-700',
                    hoverBorder: 'hover:border-orange-400/70',
                    action: 'text-orange-700 group-hover:text-orange-900',
                    bar: 'bg-orange-500',
                  }
                : {
                    label: 'text-rose-700',
                    hoverBorder: 'hover:border-rose-400/70',
                    action: 'text-rose-700 group-hover:text-rose-900',
                    bar: 'bg-rose-500',
                  };

            return (
              <article
                key={`${card.id}-${idx}`}
                onClick={() => {
                  if (touchRef.current.moved) return;
                  setLightboxCard(card);
                }}
                className={`group w-[285px] sm:w-[330px] shrink-0 flex flex-col bg-white border border-stone-200/90 rounded-2xl overflow-hidden transition-[border-color,transform] duration-200 ${stepAccent.hoverBorder} hover:-translate-y-0.5 cursor-pointer`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100 shrink-0">
                  <HowToPlayMediaSurface
                    card={card}
                    className="transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-1 ${stepAccent.bar}`}
                  />
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-stone-500 mb-1.5">
                    <span className={`font-mono font-semibold truncate ${stepAccent.label}`}>
                      {card.stepLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 text-stone-400 shrink-0">
                      {card.mediaType === 'video' ? (
                        <>
                          <Film className="w-3 h-3" />
                          <span>วิดีโอวนลูป</span>
                        </>
                      ) : (
                        <>
                          <ImageIcon className="w-3 h-3" />
                          <span>ภาพตัวอย่าง</span>
                        </>
                      )}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-1">
                    {card.title}
                  </h3>

                  <p className="text-xs text-stone-600 leading-relaxed mt-1.5 line-clamp-2 min-h-[2.45rem] flex-1">
                    {card.caption || 'ดูตัวอย่างการใช้งานจริงบนมือถือและจอ iPad กลางโต๊ะ'}
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-end">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${stepAccent.action}`}
                    >
                      <Maximize2 className="w-3 h-3" />
                      ขยายดูชัดๆ
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Lightbox Modal for Full-Size Image or Interactive Video (Portaled to document.body) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {lightboxCard && (
              <motion.div
                key="htp-lightbox-backdrop"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.2, ease: LANDING_EASE }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="htp-lightbox-title"
                onClick={() => setLightboxCard(null)}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
              >
                <motion.div
                  key="htp-lightbox-dialog"
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, scale: 0.96, y: 12 }
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : { opacity: 0, scale: 0.97, y: 8 }
                  }
                  transition={{ duration: 0.22, ease: LANDING_EASE }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-3xl bg-[#FFFDF8] border border-amber-200/90 rounded-2xl overflow-hidden shadow-[0_28px_70px_-14px_rgba(15,23,42,0.55)]"
                >
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500"
                  />
                  <div className="px-5 py-3.5 bg-gradient-to-r from-amber-50/90 via-white to-rose-50/60 border-b border-stone-200/80 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <span className="text-[11px] font-mono font-bold text-amber-700 block">
                        {lightboxCard.stepLabel}
                      </span>
                      <h4
                        id="htp-lightbox-title"
                        className="text-base sm:text-lg font-extrabold text-slate-900 truncate"
                      >
                        {lightboxCard.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLightboxCard(null)}
                      aria-label="ปิดหน้าต่างขยาย"
                      className="p-2 rounded-xl text-stone-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="aspect-[16/10] w-full bg-slate-950 overflow-hidden">
                    <HowToPlayMediaSurface
                      card={lightboxCard}
                      interactiveVideo={true}
                      className="object-contain"
                    />
                  </div>

                  {lightboxCard.caption && (
                    <div className="px-5 py-3 bg-white border-t border-stone-200/80 text-xs sm:text-sm text-stone-700 leading-relaxed">
                      {lightboxCard.caption}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </ScrollReveal>
  );
};
