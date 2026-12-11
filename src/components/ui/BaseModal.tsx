import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const MODAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerLeading?: React.ReactNode;
  headerContent?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | 'full';
  maxWidthClass?: string;
  accentBarClass?: string;
  headerClassName?: string;
  panelBorderClass?: string;
  footerClassName?: string;
  className?: string;
  showCloseButton?: boolean;
  showGrabHandle?: boolean;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  preventScroll?: boolean;
  ariaLabelledBy?: string;
  tone?: 'light' | 'dark';
}

const MAX_WIDTH_CLASSES: Record<NonNullable<BaseModalProps['maxWidth']>, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
  '2xl': 'sm:max-w-2xl',
  '3xl': 'sm:max-w-3xl',
  full: 'sm:max-w-5xl',
};

function detectIsMobile(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(max-width: 639px)').matches;
}

export const BaseModal: React.FC<BaseModalProps> = ({
  isOpen,
  onClose,
  children,
  title,
  subtitle,
  icon,
  headerLeading,
  headerContent,
  footer,
  maxWidth = 'xl',
  maxWidthClass,
  accentBarClass,
  headerClassName = '',
  panelBorderClass,
  footerClassName,
  className = '',
  showCloseButton = true,
  showGrabHandle = true,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  preventScroll = true,
  ariaLabelledBy = 'base-modal-title',
  tone = 'light',
}) => {
  const isDark = tone === 'dark';
  const resolvedPanelBorder =
    panelBorderClass ?? (isDark ? 'border-slate-700/80' : 'border-amber-200/85');
  const resolvedFooterClass =
    footerClassName ?? (isDark ? 'bg-[#121C2B]' : 'bg-white/95');
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(detectIsMobile);

  useEffect(() => {
    setMounted(true);
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!isOpen || !preventScroll || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, preventScroll]);

  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  const resolvedMaxWidth = maxWidthClass ?? MAX_WIDTH_CLASSES[maxWidth];
  const showHeader = Boolean(title || headerContent || showCloseButton);
  const resolvedAccentBar =
    accentBarClass ??
    (headerLeading || footer
      ? 'bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500'
      : undefined);

  const panelInitial = prefersReducedMotion
    ? { opacity: 1 }
    : isMobile
    ? { y: '100%' }
    : { opacity: 0, scale: 0.97, y: 10 };

  const panelAnimate = prefersReducedMotion
    ? { opacity: 1 }
    : isMobile
    ? { y: 0 }
    : { opacity: 1, scale: 1, y: 0 };

  const panelExit = prefersReducedMotion
    ? { opacity: 0 }
    : isMobile
    ? { y: '100%' }
    : { opacity: 0, scale: 0.97, y: 8 };

  const portalContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="base-modal-backdrop"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.2, ease: MODAL_EASE }}
          onClick={closeOnBackdropClick ? onClose : undefined}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-hidden"
        >
          <motion.div
            key="base-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? ariaLabelledBy : undefined}
            initial={panelInitial}
            animate={panelAnimate}
            exit={panelExit}
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : isMobile
                ? { type: 'spring', stiffness: 360, damping: 34 }
                : { duration: 0.22, ease: MODAL_EASE }
            }
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full ${resolvedMaxWidth} max-h-[90dvh] sm:max-h-[86dvh] flex flex-col ${
              isDark
                ? 'bg-[#0E1520] text-slate-100'
                : 'bg-gradient-to-b from-[#FFFDF8] via-[#FFFBF2] to-[#FFF6E5] text-slate-800'
            } border ${resolvedPanelBorder} rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-[0_28px_70px_-14px_rgba(15,23,42,0.5)] ${className}`}
          >
            {resolvedAccentBar && (
              <div
                aria-hidden="true"
                className={`h-1.5 w-full shrink-0 ${resolvedAccentBar}`}
              />
            )}

            {showGrabHandle && (
              <div
                aria-hidden="true"
                className={`sm:hidden flex justify-center pt-2 pb-0.5 shrink-0 ${headerClassName}`}
              >
                <span
                  className={`w-9 h-1 rounded-full ${
                    isDark ? 'bg-slate-600' : 'bg-amber-300/85'
                  }`}
                />
              </div>
            )}

            {showHeader && (
              <div
                className={`shrink-0 px-4 sm:px-5 py-2.5 sm:py-3 border-b ${
                  isDark ? 'border-slate-700/80 bg-[#121C2B]' : 'border-amber-200/70'
                } flex items-center justify-between gap-2.5 min-w-0 ${headerClassName}`}
              >
                {headerContent ? (
                  headerContent
                ) : (
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {headerLeading ? (
                      <div className="shrink-0">{headerLeading}</div>
                    ) : icon ? (
                      <span
                        className={`p-2 rounded-xl font-bold shadow-xs flex items-center justify-center shrink-0 ${
                          isDark
                            ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                            : 'bg-amber-400 text-amber-950'
                        }`}
                      >
                        {icon}
                      </span>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      {subtitle && typeof subtitle === 'string' && !headerLeading && (
                        <span
                          className={`text-[10px] font-mono tracking-wider font-bold uppercase block truncate ${
                            isDark ? 'text-emerald-300' : 'text-amber-800'
                          }`}
                        >
                          {subtitle}
                        </span>
                      )}
                      {title && (
                        <h3
                          id={ariaLabelledBy}
                          className={`text-sm sm:text-base font-extrabold leading-snug line-clamp-2 ${
                            isDark ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {title}
                        </h3>
                      )}
                      {subtitle && (typeof subtitle !== 'string' || Boolean(headerLeading)) && (
                        <div
                          className={`text-xs font-medium truncate mt-0.5 tabular-nums ${
                            isDark ? 'text-slate-300' : 'text-stone-600'
                          }`}
                        >
                          {subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {showCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    title="ปิดหน้าต่าง"
                    aria-label="ปิดหน้าต่าง"
                    className={`inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-xl cursor-pointer shrink-0 ${
                      isDark
                        ? 'text-slate-300 hover:text-white hover:bg-slate-800'
                        : 'text-stone-500 hover:text-rose-700 hover:bg-rose-50/90'
                    }`}
                  >
                    <X className="w-5 h-5 sm:w-4 sm:h-4" />
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3 sm:py-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
              {children}
            </div>

            {footer && (
              <div
                className={`shrink-0 px-4 sm:px-5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] border-t ${
                  isDark ? 'border-slate-700/80' : 'border-stone-200/80'
                } flex items-center justify-between gap-3 ${resolvedFooterClass}`}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(portalContent, document.body);
};
