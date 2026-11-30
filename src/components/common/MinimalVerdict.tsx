import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';

export type VerdictTheme =
  | 'emerald'
  | 'amber'
  | 'purple'
  | 'rose'
  | 'violet'
  | 'slate';

const THEME_CLASSES: Record<
  VerdictTheme,
  { card: string; kicker: string; factBg: string }
> = {
  emerald: {
    card: 'bg-gradient-to-br from-emerald-50 via-teal-50/60 to-white border-emerald-200',
    kicker: 'text-emerald-800',
    factBg: 'bg-white/90 border-emerald-100',
  },
  amber: {
    card: 'bg-gradient-to-br from-amber-50 via-orange-50/50 to-white border-amber-200',
    kicker: 'text-amber-800',
    factBg: 'bg-white/90 border-amber-100',
  },
  purple: {
    card: 'bg-gradient-to-br from-purple-50 via-fuchsia-50/50 to-white border-purple-200',
    kicker: 'text-purple-800',
    factBg: 'bg-white/90 border-purple-100',
  },
  rose: {
    card: 'bg-gradient-to-br from-rose-50 via-pink-50/50 to-white border-rose-200',
    kicker: 'text-rose-800',
    factBg: 'bg-white/90 border-rose-100',
  },
  violet: {
    card: 'bg-gradient-to-br from-violet-50 via-purple-50/50 to-white border-violet-200',
    kicker: 'text-violet-800',
    factBg: 'bg-white/90 border-violet-100',
  },
  slate: {
    card: 'bg-gradient-to-br from-slate-100 via-slate-50 to-white border-slate-200',
    kicker: 'text-slate-600',
    factBg: 'bg-white/90 border-slate-200',
  },
};

export interface VerdictFactItem {
  label: string;
  value: string;
  sub?: string;
}

export interface CompactVerdictHeaderProps {
  theme: VerdictTheme;
  kicker: string;
  emoji: string;
  title: string;
  subtitle?: string;
  personalResult?: {
    won: boolean;
    label: string;
    pointsText?: string;
  };
  facts?: VerdictFactItem[];
}

export const CompactVerdictHeader: React.FC<CompactVerdictHeaderProps> = ({
  theme,
  kicker,
  emoji,
  title,
  subtitle,
  personalResult,
  facts,
}) => {
  const styles = THEME_CLASSES[theme];

  return (
    <div
      className={`p-3.5 sm:p-4 rounded-2xl border space-y-2.5 shadow-2xs ${styles.card}`}
    >
      {/* Top Headline Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5 text-left">
          <div
            className={`text-[11px] font-bold tracking-tight ${styles.kicker}`}
          >
            {kicker}
          </div>
          <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-snug tracking-tight">
            {title}
          </h3>
          {subtitle && (
            <p className="text-[11px] sm:text-xs text-slate-600 leading-snug">
              {subtitle}
            </p>
          )}
        </div>
        <div
          className="w-11 h-11 rounded-2xl bg-white/90 border border-white shadow-2xs flex items-center justify-center text-2xl shrink-0"
          aria-hidden="true"
        >
          {emoji}
        </div>
      </div>

      {/* Personal Result 1-Line Bar */}
      {personalResult && (
        <div
          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
            personalResult.won
              ? 'bg-emerald-100/80 border-emerald-300/80 text-emerald-950'
              : 'bg-white/85 border-slate-200/80 text-slate-700'
          }`}
        >
          <span className="font-bold truncate">{personalResult.label}</span>
          {personalResult.pointsText && (
            <span
              className={`shrink-0 font-mono tabular-nums text-xs font-black ${
                personalResult.won ? 'text-emerald-800' : 'text-slate-500'
              }`}
            >
              {personalResult.pointsText}
            </span>
          )}
        </div>
      )}

      {/* 2-Column Key Facts Strip */}
      {facts && facts.length > 0 && (
        <div className="grid grid-cols-2 gap-2 text-left">
          {facts.slice(0, 2).map((fact, index) => (
            <div
              key={index}
              className={`px-2.5 py-2 rounded-xl border ${styles.factBg}`}
            >
              <div className="text-[10px] font-semibold text-slate-500 truncate">
                {fact.label}
              </div>
              <div className="text-xs sm:text-sm font-black text-slate-900 truncate">
                {fact.value}
              </div>
              {fact.sub && (
                <div className="text-[10px] text-slate-500 truncate">
                  {fact.sub}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export interface CompactVerdictRosterProps {
  title: string;
  hint?: string;
  children: React.ReactNode;
}

export const CompactVerdictRoster: React.FC<CompactVerdictRosterProps> = ({
  title,
  hint = 'แตะแถวเพื่อดูเพิ่ม',
  children,
}) => {
  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs text-left">
      <div className="px-3.5 py-2 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold text-slate-700">
          {title}
        </span>
        <span className="text-[10px] font-medium text-slate-400">{hint}</span>
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </div>
  );
};

export interface ExpandableVerdictRowProps {
  isExpanded: boolean;
  onToggle: () => void;
  name: string;
  isMe?: boolean;
  avatarUrl?: string;
  roleEmoji: string;
  roleShort: string;
  statusNote?: string;
  rightValue?: string;
  rightTone?: 'win' | 'neutral' | 'alert';
  highlightTone?: 'win' | 'accused' | 'none';
  details: { label: string; value: string }[];
}

export const ExpandableVerdictRow: React.FC<ExpandableVerdictRowProps> = ({
  isExpanded,
  onToggle,
  name,
  isMe = false,
  avatarUrl,
  roleEmoji,
  roleShort,
  statusNote,
  rightValue,
  rightTone = 'neutral',
  highlightTone = 'none',
  details,
}) => {
  const rowBg =
    highlightTone === 'win'
      ? 'bg-emerald-50/35 hover:bg-emerald-50/70'
      : highlightTone === 'accused'
      ? 'bg-rose-50/40 hover:bg-rose-50/70'
      : 'bg-white hover:bg-slate-50/70';

  const rightToneClass =
    rightTone === 'win'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : rightTone === 'alert'
      ? 'text-rose-700 bg-rose-50 border-rose-200'
      : 'text-slate-600 bg-slate-50 border-slate-200/80';

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className={`w-full min-h-[48px] px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${rowBg}`}
      >
        {/* Left: Compact Avatar + Name & Inline Role Metadata */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-7 h-7 rounded-full bg-amber-50 border border-amber-200/80 flex items-center justify-center text-xs font-bold text-amber-900 shrink-0 overflow-hidden">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{roleEmoji}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 min-w-0 leading-tight">
              <span className="font-bold text-[13px] text-slate-900 truncate">
                {name}
              </span>
              {isMe && (
                <span className="text-[10px] font-bold text-sky-700 shrink-0">
                  (คุณ)
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 truncate leading-tight mt-0.5">
              <span>
                {roleEmoji} {roleShort}
              </span>
              {statusNote && (
                <span className="text-slate-600 font-semibold">
                  {' '}
                  · {statusNote}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Tabular Score / Status + Expand Chevron */}
        <div className="flex items-center gap-1.5 shrink-0">
          {rightValue && (
            <span
              className={`px-2 py-0.5 rounded-lg border font-mono tabular-nums text-[11px] font-extrabold ${rightToneClass}`}
            >
              {rightValue}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
              isExpanded ? 'rotate-180 text-slate-600' : ''
            }`}
          />
        </div>
      </button>

      {/* Expandable Detail Drawer */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-2.5 pt-1.5 pl-12 bg-slate-50/75 border-t border-slate-100 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              {details.map((item, idx) => (
                <div key={idx} className="min-w-0">
                  <span className="text-slate-400">{item.label}: </span>
                  <span className="font-semibold text-slate-800 break-words">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
