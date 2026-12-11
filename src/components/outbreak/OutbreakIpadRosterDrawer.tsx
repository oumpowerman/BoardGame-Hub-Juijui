import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  CheckCircle2,
  Heart,
  ShieldAlert,
  Skull,
  X,
} from 'lucide-react';
import {
  OUTBREAK_CHARACTERS,
  OUTBREAK_TILES,
  OutbreakGameState,
  OutbreakPlayerState,
} from '../../data/outbreakData';

interface OutbreakIpadRosterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: OutbreakGameState;
  orderedPlayers: OutbreakPlayerState[];
  onFocusTile?: (tileIndex: number) => void;
}

export const OutbreakIpadRosterDrawer: React.FC<OutbreakIpadRosterDrawerProps> = ({
  isOpen,
  onClose,
  gameState,
  orderedPlayers,
  onFocusTile,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          key="outbreak-ipad-roster-drawer"
          initial={{ x: '100%', opacity: 0.4 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0.4 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="absolute top-0 right-0 bottom-0 z-30 w-full max-w-[340px] sm:max-w-[360px] border-l border-slate-700/85 bg-[#0C131F]/95 flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Drawer Header */}
          <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-700/80 flex items-center justify-between gap-2 bg-[#101928]">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0" />
              <h2 className="text-xs font-black text-white truncate">
                ผู้รอดชีวิต ({orderedPlayers.length}) · บันทึกสด
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="พับเก็บแผงรายชื่อ"
              title="พับเก็บแผงรายชื่อ"
              className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Player Roster (Zero Secret Leaks) */}
          <div className="p-3 border-b border-slate-700/80 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-300">
                แตะชื่อเพื่อเลื่อนกล้องไปยังตำแหน่ง
              </span>
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                ซ่อนผลติดเชื้อลับ
              </span>
            </div>

            <div className="space-y-1.5 max-h-[38dvh] overflow-y-auto pr-1">
              {orderedPlayers.map((p) => {
                const charDef = OUTBREAK_CHARACTERS[p.characterId];
                const tileDef =
                  OUTBREAK_TILES[
                    gameState.tiles[p.tileIndex]?.typeId || 'crossroads_start'
                  ];
                const isTurn =
                  (gameState.subPhase === 'action' &&
                    gameState.activePlayerId === p.id) ||
                  (gameState.subPhase === 'alpha_turn' &&
                    gameState.activeAlphaId === p.id);
                const defenseLocked =
                  gameState.subPhase === 'blind_defense' &&
                  gameState.defenseTiles.some((d) => Boolean(d.submissions[p.id]));
                const canFocus = !p.isAlphaZombie && !p.escaped && p.hp > 0 && Boolean(onFocusTile);

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!canFocus}
                    onClick={() => canFocus && onFocusTile?.(p.tileIndex)}
                    className={`w-full text-left px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                      canFocus ? 'cursor-pointer hover:border-sky-400/70' : 'cursor-default'
                    } ${
                      p.isAlphaZombie
                        ? 'bg-[#162512] border-lime-500/50'
                        : p.escaped
                        ? 'bg-emerald-950/60 border-emerald-500/55'
                        : isTurn
                        ? 'bg-amber-500/20 border-amber-400/80'
                        : 'bg-[#141F2F] border-slate-700/80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">
                        {p.isAlphaZombie ? '☣️' : charDef.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                          <span className="truncate">{p.name}</span>
                          {p.bittenThisRound && !p.isAlphaZombie && (
                            <span className="text-[10px] text-rose-300 font-black shrink-0">
                              ถูกกัด
                            </span>
                          )}
                          {defenseLocked && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-300 truncate">
                          {p.isAlphaZombie
                            ? 'Alpha Zombie (บัญชาการฝูง)'
                            : p.escaped
                            ? 'หลบหนีออกจากเขตแล้ว!'
                            : `${charDef.nameTh} · ${tileDef.nameTh}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 font-mono tabular-nums text-xs shrink-0">
                      {p.isAlphaZombie ? (
                        <Skull className="w-4 h-4 text-lime-400" />
                      ) : p.escaped ? (
                        <span className="text-emerald-300 font-black">รอด</span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-rose-300 font-black">
                          <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                          {p.hp}/{p.maxHp}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Activity Feed */}
          <div className="flex-1 min-h-0 flex flex-col p-3 overflow-hidden">
            <h3 className="text-xs font-black text-white flex items-center gap-1.5 mb-2 shrink-0">
              <AlertOctagon className="w-3.5 h-3.5 text-amber-400" />
              บันทึกเหตุการณ์สด
            </h3>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {gameState.activityFeed.map((entry) => (
                <div
                  key={entry.id}
                  className={`p-2 rounded-lg border text-[11px] leading-relaxed ${
                    entry.tone === 'danger'
                      ? 'bg-rose-950/70 border-rose-500/45 text-rose-100'
                      : entry.tone === 'zombie'
                      ? 'bg-lime-950/55 border-lime-500/40 text-lime-100'
                      : entry.tone === 'success'
                      ? 'bg-emerald-950/55 border-emerald-500/40 text-emerald-100'
                      : entry.tone === 'warn'
                      ? 'bg-amber-950/55 border-amber-500/40 text-amber-100'
                      : 'bg-[#141F2F] border-slate-700/80 text-slate-100'
                  }`}
                >
                  <span className="font-mono tabular-nums text-[10px] text-slate-300 mr-1.5">
                    D{entry.day}
                  </span>
                  <span>{entry.textTh}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
