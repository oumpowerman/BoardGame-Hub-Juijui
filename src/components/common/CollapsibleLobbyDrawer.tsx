import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';

export type DrawerTheme = 'amber' | 'sky' | 'indigo' | 'pink' | 'slate' | 'emerald';

const DRAWER_STYLES: Record<
  DrawerTheme,
  { container: string; headerHover: string; badge: string }
> = {
  amber: {
    container: 'bg-amber-50/75 border-amber-200/90',
    headerHover: 'hover:bg-amber-100/50',
    badge: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  sky: {
    container: 'bg-sky-50/70 border-sky-200/90',
    headerHover: 'hover:bg-sky-100/50',
    badge: 'bg-sky-100 text-sky-900 border-sky-200',
  },
  indigo: {
    container: 'bg-indigo-50/65 border-indigo-200/90',
    headerHover: 'hover:bg-indigo-100/40',
    badge: 'bg-indigo-100 text-indigo-900 border-indigo-200',
  },
  pink: {
    container: 'bg-pink-50/65 border-pink-200/90',
    headerHover: 'hover:bg-pink-100/40',
    badge: 'bg-pink-100 text-pink-900 border-pink-200',
  },
  emerald: {
    container: 'bg-emerald-50/70 border-emerald-200/90',
    headerHover: 'hover:bg-emerald-100/50',
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  },
  slate: {
    container: 'bg-white/95 border-slate-200/90',
    headerHover: 'hover:bg-slate-50',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export interface CollapsibleLobbyDrawerProps {
  title: string;
  summaryText?: string;
  icon?: React.ReactNode;
  statusText?: string;
  statusTone?: 'active' | 'neutral';
  theme?: DrawerTheme;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const CollapsibleLobbyDrawer: React.FC<CollapsibleLobbyDrawerProps> = ({
  title,
  summaryText,
  icon,
  statusText,
  statusTone = 'neutral',
  theme = 'slate',
  defaultOpen = false,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const style = DRAWER_STYLES[theme];

  return (
    <div
      className={`rounded-2xl border overflow-hidden shadow-2xs transition-colors ${style.container}`}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className={`w-full min-h-[46px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${style.headerHover}`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {icon && <span className="shrink-0">{icon}</span>}
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
              {title}
            </div>
            {summaryText && !isOpen && (
              <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                {summaryText}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {statusText && (
            <span
              className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold whitespace-nowrap ${
                statusTone === 'active'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : style.badge
              }`}
            >
              {statusText}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-slate-700' : ''
            }`}
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/60">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
