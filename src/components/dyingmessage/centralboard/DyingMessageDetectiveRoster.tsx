import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Users,
  X,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import { DYING_MESSAGE_ROLES } from '../../../data/dyingMessageCards';
import {
  DyingMessageSirenHeartbeatBar,
  getDyingMessageDetectiveFamilyTitle,
} from '../DyingMessageFamilyAndCutscenes';

export interface DyingMessageDetectiveRosterProps {
  mode: '3d' | '2d';
  room: FirestoreRoom;
  players: FirestorePlayer[];
  voteCounts: Record<string, number>;
  isVoting: boolean;
  isGameOver: boolean;
  isLoading: boolean;
  showSirenBar: boolean;
  isRosterExpanded: boolean;
  selectedDetectiveId: string | null;
  selectedDetective: FirestorePlayer | null;
  onToggleRoster: () => void;
  onSelectDetective: (playerId: string | null) => void;
  onResolveAccusationOnBoard: (suspectId: string) => void;
}

export const DyingMessageDetectiveRoster: React.FC<
  DyingMessageDetectiveRosterProps
> = ({
  mode,
  room,
  players,
  voteCounts,
  isVoting,
  isGameOver,
  isLoading,
  showSirenBar,
  isRosterExpanded,
  selectedDetectiveId,
  selectedDetective,
  onToggleRoster,
  onSelectDetective,
  onResolveAccusationOnBoard,
}) => {
  const renderCircularDetectiveAvatar = (p: FirestorePlayer) => {
    const isAlive = p.dmIsAlive !== false;
    const votesOnPlayer = voteCounts[p.id] || 0;
    const isRevealedKiller = isGameOver && p.id === room.dmKillerId;
    const isSelected = selectedDetectiveId === p.id;

    return (
      <button
        key={p.id}
        type="button"
        onClick={() => onSelectDetective(isSelected ? null : p.id)}
        title={`${p.name} (${isAlive ? 'นักสืบ' : 'วิญญาณพยาน'})`}
        aria-label={`${p.name} (${isAlive ? 'นักสืบ' : 'วิญญาณพยาน'})`}
        className={`pointer-events-auto relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 text-[11px] font-black shadow-lg ${
          isSelected
            ? 'border-sky-300 bg-sky-400 text-slate-950 ring-2 ring-sky-400/70'
            : isRevealedKiller
            ? 'border-rose-400 bg-rose-600 text-white ring-2 ring-rose-500/70'
            : votesOnPlayer > 0
            ? 'border-rose-400 bg-rose-950 text-rose-100 ring-2 ring-rose-500/60'
            : !isAlive
            ? 'border-purple-400/80 bg-purple-900/95 text-purple-100 opacity-85'
            : 'border-amber-200 bg-amber-400 text-slate-950 hover:border-white'
        }`}
      >
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
          {p.avatarUrl ? (
            <img
              src={p.avatarUrl}
              alt={p.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            p.name.slice(0, 2).toUpperCase()
          )}
        </span>

        {/* Alive / Ghost Status Dot */}
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border border-slate-950 ${
            !isAlive ? 'bg-purple-400' : 'bg-emerald-400'
          }`}
        />

        {/* Vote Count Badge */}
        {votesOnPlayer > 0 && (
          <span className="absolute -top-1.5 -right-1.5 rounded-full border border-slate-950 bg-rose-500 px-1 font-mono text-[9px] font-black text-white shadow tabular-nums">
            {votesOnPlayer}
          </span>
        )}
      </button>
    );
  };

  const renderCompactDetectivePill = (p: FirestorePlayer) => {
    const isAlive = p.dmIsAlive !== false;
    const votesOnPlayer = voteCounts[p.id] || 0;
    const roleInfo =
      isGameOver && p.role
        ? DYING_MESSAGE_ROLES[p.role as keyof typeof DYING_MESSAGE_ROLES]
        : null;
    const isRevealedKiller = isGameOver && p.id === room.dmKillerId;
    const familyTitle = isGameOver
      ? getDyingMessageDetectiveFamilyTitle(p, room)
      : null;

    return (
      <motion.div
        key={p.id}
        layout
        className={`pointer-events-auto relative flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 shadow-lg ${
          isRevealedKiller
            ? 'border-2 border-rose-400 bg-rose-950/95'
            : !isAlive
            ? 'border-purple-500/60 bg-purple-950/90'
            : votesOnPlayer > 0
            ? 'border-rose-400/80 bg-rose-950/90'
            : 'border-slate-700/85 bg-slate-900/92'
        }`}
      >
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border text-[11px] font-black ${
            !isAlive
              ? 'border-purple-400 bg-purple-800 text-purple-100'
              : 'border-amber-200 bg-amber-400 text-slate-950'
          }`}
        >
          {p.avatarUrl ? (
            <img
              src={p.avatarUrl}
              alt={p.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            p.name.slice(0, 2).toUpperCase()
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="max-w-[115px] truncate text-xs font-black text-white">
              {p.name}
            </span>
            {votesOnPlayer > 0 && (
              <span className="shrink-0 rounded-full bg-rose-500 px-1.5 py-0.2 font-mono text-[9px] font-black text-white tabular-nums">
                🚨 {votesOnPlayer}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {!isAlive ? (
              <span className="text-[10px] font-bold text-purple-300">
                👻 วิญญาณพยาน
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-emerald-300">
                🕵️ นักสืบ
              </span>
            )}
            {roleInfo && (
              <span className="rounded bg-white/15 px-1 py-0.2 text-[9px] font-black text-amber-200">
                {roleInfo.emoji} {roleInfo.nameTh}
              </span>
            )}
            {familyTitle && (
              <span className="max-w-[90px] truncate text-[9px] font-bold text-amber-300">
                · {familyTitle}
              </span>
            )}
          </div>
        </div>

        {isVoting && isAlive && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onResolveAccusationOnBoard(p.id)}
            className="ml-1 flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-2.5 py-1 text-[10px] font-black text-white shadow hover:bg-rose-400 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3 w-3" />
            <span>ชี้จับกุม</span>
          </button>
        )}
      </motion.div>
    );
  };

  if (mode === '2d') {
    return (
      <>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {players.map((p) => renderCompactDetectivePill(p))}
        </div>

        {(isVoting || showSirenBar) && (
          <div className="mx-auto w-full max-w-3xl">
            <DyingMessageSirenHeartbeatBar isVotingPhase={isVoting} compact />
          </div>
        )}
      </>
    );
  }

  return (
    <div className="pointer-events-none absolute top-2.5 right-36 sm:right-40 left-3 z-10 flex flex-col items-start gap-2">
      <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
        <button
          type="button"
          onClick={onToggleRoster}
          className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-sky-400/45 bg-slate-950/92 px-3 text-xs font-black whitespace-nowrap text-sky-200 shadow-lg hover:bg-slate-900"
        >
          <Users className="h-3.5 w-3.5 text-amber-300" />
          <span>นักสืบ ({players.length})</span>
          {isRosterExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {isRosterExpanded &&
          players.map((p) => (
            <div key={p.id} className="shrink-0">
              {renderCircularDetectiveAvatar(p)}
            </div>
          ))}
      </div>

      {/* Compact Popover when tapping a circular detective avatar */}
      <AnimatePresence>
        {isRosterExpanded && selectedDetective && (
          <motion.div
            key={`detective-detail-${selectedDetective.id}`}
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-sky-400/50 bg-slate-950/95 px-3 py-1.5 shadow-2xl"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="max-w-[160px] truncate text-xs font-black text-white">
                  {selectedDetective.name}
                </span>
                {(voteCounts[selectedDetective.id] || 0) > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.2 font-mono text-[9px] font-black text-white tabular-nums">
                    🚨 {voteCounts[selectedDetective.id]} โหวต
                  </span>
                )}
              </div>
              <div className="text-[10px] font-bold text-slate-300">
                {selectedDetective.dmIsAlive !== false
                  ? '🕵️ นักสืบ/ผู้ต้องสงสัย'
                  : '👻 วิญญาณพยาน'}
              </div>
            </div>

            {isVoting && selectedDetective.dmIsAlive !== false && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => {
                  onResolveAccusationOnBoard(selectedDetective.id);
                  onSelectDetective(null);
                }}
                className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-rose-500 px-2.5 py-1 text-[11px] font-black text-white shadow hover:bg-rose-400 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>ชี้จับกุม</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectDetective(null)}
              aria-label="ปิดป้ายชื่อนักสืบ"
              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {(isVoting || showSirenBar) && (
        <div className="pointer-events-auto w-full max-w-xl">
          <DyingMessageSirenHeartbeatBar isVotingPhase={isVoting} compact />
        </div>
      )}
    </div>
  );
};
