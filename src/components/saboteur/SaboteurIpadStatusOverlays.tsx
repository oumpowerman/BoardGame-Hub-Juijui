import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Crosshair,
  Flame,
  Hammer,
  Lock,
  ShoppingBag,
  Sparkles,
  Users,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  SABOTEUR_ROLES,
  SabRoleId,
  getSabToolLabel,
} from '../../data/saboteurCards';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';
import {
  SaboteurPickaxeRhythmSoundcheckBar,
  getSaboteurDwarfFamilyTitle,
} from './SaboteurFamilyAndCutscenes';

export interface SaboteurIpadTopLeftRosterProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  goldScores: Record<string, number>;
  topGoldScore: number;
  showRoleReveal: boolean;
  isNearGoalCards: boolean;
  showRhythmBar: boolean;
  isRosterExpanded: boolean;
  selectedMinerId: string | null;
  onToggleRoster: () => void;
  onSelectMiner: (playerId: string | null) => void;
}

export const SaboteurIpadTopLeftRoster: React.FC<
  SaboteurIpadTopLeftRosterProps
> = ({
  room,
  players,
  goldScores,
  topGoldScore,
  showRoleReveal,
  isNearGoalCards,
  showRhythmBar,
  isRosterExpanded,
  selectedMinerId,
  onToggleRoster,
  onSelectMiner,
}) => {
  const selectedMiner =
    players.find((p) => p.id === selectedMinerId) || null;

  const renderToolIcon = (tool: 'pickaxe' | 'lantern' | 'cart') => {
    if (tool === 'pickaxe') return <Hammer className="w-3 h-3" />;
    if (tool === 'lantern') return <Flame className="w-3 h-3" />;
    return <Sparkles className="w-3 h-3" />;
  };

  const renderCircularMinerAvatar = (p: FirestorePlayer) => {
    const isTurn =
      room.status === 'saboteur_playing' && room.sabCurrentPlayerId === p.id;
    const gold = goldScores[p.id] ?? p.sabGold ?? 0;
    const broken = p.sabBrokenTools || [];
    const isSelected = selectedMinerId === p.id;

    return (
      <button
        key={p.id}
        type="button"
        onClick={() => onSelectMiner(isSelected ? null : p.id)}
        title={`${p.name} (ทอง ${gold})`}
        aria-label={`${p.name} (ทอง ${gold})`}
        className={`pointer-events-auto relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 text-[11px] font-black shadow-lg ${
          isSelected
            ? 'border-amber-200 bg-amber-300 text-stone-950 ring-2 ring-amber-400'
            : isTurn
            ? 'border-amber-300 bg-amber-400 text-stone-950 ring-2 ring-amber-400/80'
            : broken.length > 0 || p.sabJailed
            ? 'border-rose-400 bg-rose-950 text-rose-100'
            : 'border-stone-600 bg-stone-800 text-amber-200 hover:border-amber-300'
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

        {gold > 0 && (
          <span className="absolute -top-1.5 -right-1.5 rounded-full border border-stone-950 bg-amber-400 px-1 font-mono text-[9px] font-black text-stone-950 shadow tabular-nums">
            {gold}
          </span>
        )}
      </button>
    );
  };

  const renderMinerSeatBadge = (p: FirestorePlayer) => {
    const isTurn =
      room.status === 'saboteur_playing' && room.sabCurrentPlayerId === p.id;
    const gold = goldScores[p.id] ?? p.sabGold ?? 0;
    const lastGain =
      room.sabRoundSummary?.roundGoldAwards?.[p.id] ?? p.sabLastRoundGold ?? 0;
    const broken = p.sabBrokenTools || [];
    const handCount = p.sabHand?.length ?? 0;
    const roleMeta =
      showRoleReveal && p.role ? SABOTEUR_ROLES[p.role as SabRoleId] : null;
    const familyTitle = showRoleReveal
      ? getSaboteurDwarfFamilyTitle(
          p,
          lastGain,
          topGoldScore > 0 && gold === topGoldScore
        )
      : null;

    return (
      <motion.div
        key={p.id}
        layout
        className={`pointer-events-auto relative px-3 py-1.5 rounded-2xl border flex items-center gap-2.5 min-w-[165px] max-w-[240px] shadow-xl ${
          isTurn
            ? 'bg-amber-500/25 border-2 border-amber-400'
            : 'bg-stone-900/95 border-stone-700/90'
        }`}
      >
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 overflow-hidden border ${
            isTurn
              ? 'bg-amber-400 text-stone-950 border-yellow-200'
              : 'bg-stone-800 text-amber-300 border-stone-700'
          }`}
        >
          {p.avatarUrl ? (
            <img
              src={p.avatarUrl}
              alt={p.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            p.name.slice(0, 2).toUpperCase()
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-black text-white truncate">
              {p.name}
            </span>
            <span className="inline-flex items-center gap-0.5 text-xs font-black text-amber-400 font-mono tabular-nums shrink-0">
              <Coins className="w-3 h-3" />
              {gold}
            </span>
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            {isTurn && (
              <span className="px-1.5 py-0.2 rounded bg-amber-400 text-stone-950 text-[9px] font-black">
                กำลังขุด
              </span>
            )}
            {!showRoleReveal &&
              broken.length === 0 &&
              !p.sabJailed &&
              !p.sabHasTheft && (
                <span className="text-[10px] font-semibold text-stone-400 font-mono tabular-nums">
                  ไพ่ {handCount} ใบ
                </span>
              )}
            {broken.map((tool) => (
              <span
                key={tool}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-rose-950 border border-rose-500/70 text-rose-200 text-[9px] font-bold"
              >
                {renderToolIcon(tool)}
                {getSabToolLabel(tool)}พัง
              </span>
            ))}
            {p.sabJailed && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-rose-700 text-white text-[9px] font-black">
                <Lock className="w-2.5 h-2.5" />
                ติดกรง
              </span>
            )}
            {p.sabHasTheft && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-amber-900/90 border border-amber-500/60 text-amber-200 text-[9px] font-bold">
                <ShoppingBag className="w-2.5 h-2.5" />
                จ้องฉกทอง
              </span>
            )}
            {roleMeta && (
              <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-black ${roleMeta.badgeColor}`}
              >
                {roleMeta.emoji} {roleMeta.nameTh.split(' (')[0]}
              </span>
            )}
          </div>

          {familyTitle && (
            <div className="text-[9px] font-bold text-amber-300/95 truncate mt-0.5">
              {familyTitle}
            </div>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="pointer-events-none absolute top-2.5 right-36 left-3 z-10 flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleRoster}
          className="pointer-events-auto flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/45 bg-stone-950/92 px-3.5 text-xs font-black text-amber-200 shadow-lg hover:bg-stone-900"
        >
          <Users className="h-4 w-4 text-amber-400" />
          <span>คนแคระ ({players.length})</span>
          {isRosterExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {isRosterExpanded && players.map((p) => renderCircularMinerAvatar(p))}
      </div>

      <AnimatePresence>
        {isRosterExpanded && selectedMiner && (
          <motion.div
            key={`miner-detail-${selectedMiner.id}`}
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-auto relative"
          >
            {renderMinerSeatBadge(selectedMiner)}
          </motion.div>
        )}
      </AnimatePresence>

      {(isNearGoalCards || showRhythmBar) &&
        room.status === 'saboteur_playing' && (
          <div className="pointer-events-auto max-w-xl w-full">
            <SaboteurPickaxeRhythmSoundcheckBar
              nearGoalReached={isNearGoalCards}
              compact
            />
          </div>
        )}
    </div>
  );
};

export interface SaboteurIpadBottomStatusBarProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  activePlayer: FirestorePlayer | undefined;
  currentRound: number;
  totalRounds: number;
  is3DMineMode: boolean;
  onFocusHighlight: () => void;
  onForceStartPlaying?: () => void;
  onAdvanceNextRound?: () => void;
  onResetToLobby?: () => void;
}

export const SaboteurIpadBottomStatusBar: React.FC<
  SaboteurIpadBottomStatusBarProps
> = ({
  room,
  players,
  activePlayer,
  currentRound,
  totalRounds,
  is3DMineMode,
  onFocusHighlight,
  onForceStartPlaying,
  onAdvanceNextRound,
  onResetToLobby,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {activePlayer && room.status === 'saboteur_playing' && (
        <div className="pointer-events-auto min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-400 text-stone-950 text-xs font-black shadow-xl flex items-center">
          ⛏️ เทิร์นของ: {activePlayer.name}
        </div>
      )}

      {room.sabLastEvent &&
        (room.sabLastEvent.highlightCoord && is3DMineMode ? (
          <motion.button
            key={room.sabLastEvent.id}
            type="button"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            whileTap={{ scale: 0.97 }}
            onClick={onFocusHighlight}
            className="pointer-events-auto min-h-[38px] px-3.5 py-1.5 rounded-xl bg-stone-950/92 hover:bg-stone-900 border border-amber-500/55 text-xs font-bold text-amber-100 flex items-center gap-1.5 max-w-xl shadow-xl cursor-pointer"
            title="แตะเพื่อแพนกล้อง 3D โฟกัสช่องล่าสุดอีกครั้ง"
          >
            <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{room.sabLastEvent.summaryTh}</span>
          </motion.button>
        ) : (
          <motion.div
            key={room.sabLastEvent.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="pointer-events-auto min-h-[38px] px-3.5 py-1.5 rounded-xl bg-stone-950/92 border border-amber-500/40 text-xs font-bold text-amber-100 truncate max-w-xl shadow-xl flex items-center"
          >
            {room.sabLastEvent.summaryTh}
          </motion.div>
        ))}

      {room.status === 'saboteur_role_deal' && (
        <div className="pointer-events-auto px-4 py-2.5 rounded-2xl bg-stone-950/92 border border-amber-400/60 space-y-2 shadow-2xl max-w-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-black text-amber-200 tabular-nums">
              แจกบทบาทลับรอบ {currentRound}/{totalRounds} (พร้อมแล้ว{' '}
              {players.filter((p) => p.roleAcknowledged).length}/{players.length}{' '}
              คน)
            </span>
            {onForceStartPlaying && (
              <button
                type="button"
                onClick={onForceStartPlaying}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs cursor-pointer"
              >
                เริ่มขุดทันที
              </button>
            )}
          </div>
          <WaitingPlayersNotice
            theme="dark"
            compact
            waitingPlayers={players.filter((p) => !p.roleAcknowledged)}
            totalCount={players.length}
            completedLabel="ยืนยันบทบาทแล้ว"
            waitingLabel="เหลือยังไม่กดรับทราบบทบาท"
          />
        </div>
      )}

      {(room.status === 'saboteur_round_end' ||
        room.status === 'saboteur_game_over') &&
        room.sabRoundSummary && (
          <div className="pointer-events-auto px-4 py-2 rounded-2xl bg-stone-950/92 border border-amber-300 flex flex-wrap items-center gap-3 shadow-2xl">
            <span className="text-xs font-black text-white">
              🏆 {room.sabRoundSummary.winnerSummaryTh}
            </span>
            {room.status === 'saboteur_round_end' &&
              (room.sabPendingTheftIds?.length || 0) === 0 &&
              onAdvanceNextRound && (
                <button
                  type="button"
                  onClick={onAdvanceNextRound}
                  className="min-h-[44px] px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs cursor-pointer"
                >
                  {currentRound < totalRounds
                    ? `ไปรอบที่ ${currentRound + 1}`
                    : 'ประกาศแชมป์เหมือง!'}
                </button>
              )}
            {room.status === 'saboteur_game_over' && onResetToLobby && (
              <button
                type="button"
                onClick={onResetToLobby}
                className="min-h-[44px] px-4 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-xs cursor-pointer"
              >
                เล่นรอบใหม่
              </button>
            )}
          </div>
        )}
    </div>
  );
};
