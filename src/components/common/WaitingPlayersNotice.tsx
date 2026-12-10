import React from 'react';
import { CheckCircle2, Clock } from 'lucide-react';

export interface WaitingPlayerItem {
  id: string;
  name: string;
  avatarUrl?: string;
}

export interface WaitingPlayersNoticeProps {
  /** Players who have NOT yet clicked ready / confirmed / voted */
  waitingPlayers: WaitingPlayerItem[];
  /** Total number of players expected in this gate */
  totalCount: number;
  /** Number of players who already completed the step */
  completedCount?: number;
  /** Label describing what completed players did (e.g. "กดพร้อมแล้ว", "ยืนยันบทบาทแล้ว", "โหวตแล้ว") */
  completedLabel?: string;
  /** Prefix before pending player names (e.g. "เหลือยังไม่กดพร้อม", "รอเพื่อนยังไม่ยืนยัน") */
  waitingLabel?: string;
  /** Message shown when all players are ready */
  allReadyLabel?: string;
  /** Surface theme matching the host game screen */
  theme?: 'light' | 'dark';
  /** Compact inline layout for iPad HUD bars */
  compact?: boolean;
  /** Optional extra CSS classes */
  className?: string;
}

export const WaitingPlayersNotice: React.FC<WaitingPlayersNoticeProps> = ({
  waitingPlayers,
  totalCount,
  completedCount,
  completedLabel = 'พร้อมแล้ว',
  waitingLabel = 'เหลือยังไม่กด',
  allReadyLabel = 'ครบทุกคนแล้ว พร้อมเริ่มได้เลย!',
  theme = 'light',
  compact = false,
  className = '',
}) => {
  const safeTotal = Math.max(totalCount, 0);
  const doneCount =
    completedCount !== undefined
      ? completedCount
      : Math.max(0, safeTotal - waitingPlayers.length);
  const isAllReady = safeTotal > 0 && waitingPlayers.length === 0;

  if (safeTotal === 0) return null;

  const isDark = theme === 'dark';

  if (compact) {
    return (
      <div
        className={`flex flex-wrap items-center gap-1.5 text-xs ${className}`}
      >
        {isAllReady ? (
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-extrabold ${
              isDark
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              {completedLabel}ครบ {doneCount}/{safeTotal} คน
            </span>
          </span>
        ) : (
          <>
            <span
              className={`inline-flex items-center gap-1 font-extrabold ${
                isDark ? 'text-amber-300' : 'text-amber-800'
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>
                {waitingLabel} ({waitingPlayers.length} คน):
              </span>
            </span>
            {waitingPlayers.map((p) => (
              <span
                key={p.id}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                  isDark
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-100'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                <span className="max-w-[110px] truncate">{p.name}</span>
              </span>
            ))}
          </>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
        isAllReady
          ? isDark
            ? 'border-emerald-500/40 bg-emerald-950/45 text-emerald-200'
            : 'border-emerald-200 bg-emerald-50/90 text-emerald-900'
          : isDark
          ? 'border-amber-500/40 bg-amber-950/35 text-amber-100'
          : 'border-amber-200 bg-amber-50/90 text-amber-950'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-extrabold">
          {isAllReady ? (
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                isDark ? 'text-emerald-400' : 'text-emerald-600'
              }`}
            />
          ) : (
            <Clock
              className={`h-4 w-4 shrink-0 ${
                isDark ? 'text-amber-400' : 'text-amber-600'
              }`}
            />
          )}
          <span>
            {isAllReady
              ? allReadyLabel
              : `${waitingLabel}อีก ${waitingPlayers.length} คน`}
          </span>
        </span>
        <span
          className={`font-mono text-[11px] font-black tabular-nums ${
            isAllReady
              ? isDark
                ? 'text-emerald-300'
                : 'text-emerald-700'
              : isDark
              ? 'text-amber-300'
              : 'text-amber-800'
          }`}
        >
          {completedLabel} {doneCount}/{safeTotal} คน
        </span>
      </div>

      {!isAllReady && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {waitingPlayers.map((p) => (
            <span
              key={p.id}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold shadow-2xs ${
                isDark
                  ? 'border-amber-400/35 bg-slate-900/80 text-amber-100'
                  : 'border-amber-300/80 bg-white text-slate-800'
              }`}
            >
              {p.avatarUrl ? (
                <img
                  src={p.avatarUrl}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  className="h-4 w-4 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0 animate-pulse" />
              )}
              <span className="max-w-[130px] truncate">{p.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
