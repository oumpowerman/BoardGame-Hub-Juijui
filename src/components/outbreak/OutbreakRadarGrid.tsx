import React from 'react';
import { motion } from 'motion/react';
import {
  Flame,
  Lock,
  Package,
  Shield,
  Skull,
  TriangleAlert,
} from 'lucide-react';
import {
  OUTBREAK_CHARACTERS,
  OUTBREAK_TILES,
  OutbreakBoardTile,
  OutbreakGameState,
  OutbreakPlayerState,
} from '../../data/outbreakData';

interface OutbreakRadarGridProps {
  gameState: OutbreakGameState;
  mode: 'ipad' | 'mobile';
  currentUid?: string;
  highlightedTileIndices?: number[];
  selectedTileIndex?: number | null;
  onSelectTile?: (tileIndex: number) => void;
}

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export const OutbreakRadarGrid: React.FC<OutbreakRadarGridProps> = ({
  gameState,
  mode,
  currentUid,
  highlightedTileIndices = [],
  selectedTileIndex = null,
  onSelectTile,
}) => {
  const highlightedSet = new Set(highlightedTileIndices);
  const playersByTile = new Map<number, OutbreakPlayerState[]>();
  Object.values(gameState.players).forEach((p) => {
    if (p.isAlphaZombie || p.escaped || p.hp <= 0) return;
    const arr = playersByTile.get(p.tileIndex) || [];
    arr.push(p);
    playersByTile.set(p.tileIndex, arr);
  });

  const gridColsClass =
    gameState.gridCols === 5
      ? 'grid-cols-5'
      : gameState.gridCols === 4
      ? 'grid-cols-4'
      : 'grid-cols-3';

  const isPanic = gameState.stage === 'panic';
  const isIpad = mode === 'ipad';

  return (
    <div
      className={`relative w-full h-full rounded-2xl border p-2.5 sm:p-3 overflow-hidden ${
        isPanic
          ? 'bg-[#0E0B10] border-rose-500/35'
          : 'bg-[#0B121B] border-emerald-500/25'
      }`}
    >
      {/* Subtle tactical radar crosshair lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 50%, rgba(16,185,129,0.22) 0%, transparent 65%), linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 48px 48px, 48px 48px',
        }}
      />

      <div
        className={`relative z-10 grid ${gridColsClass} gap-1.5 sm:gap-2.5 w-full ${
          isIpad ? 'h-full auto-rows-fr' : ''
        }`}
      >
        {gameState.tiles.map((tile: OutbreakBoardTile) => {
          const def = OUTBREAK_TILES[tile.typeId];
          const occupants = playersByTile.get(tile.index) || [];
          const isHighlight = highlightedSet.has(tile.index);
          const isSelected = selectedTileIndex === tile.index;
          const isMyTile =
            Boolean(currentUid) &&
            occupants.some((p) => p.id === currentUid);
          const isContested =
            (tile.zombies > 0 || tile.tankHp > 0) && occupants.length > 0;
          const isLocked = tile.lockedUntilDay >= gameState.day;
          const coordLabel = `${ROW_LETTERS[tile.row] ?? tile.row}${tile.col + 1}`;
          const isHelicopterReady =
            def.escapeKind === 'helicopter' &&
            gameState.helicopterArrivesDay !== null &&
            gameState.day >= gameState.helicopterArrivesDay;

          return (
            <motion.button
              key={tile.index}
              type="button"
              whileTap={onSelectTile ? { scale: 0.97 } : undefined}
              onClick={() => onSelectTile?.(tile.index)}
              disabled={!onSelectTile}
              className={`relative flex flex-col justify-between text-left rounded-xl border p-2 sm:p-2.5 min-w-0 overflow-hidden ${
                isIpad ? 'min-h-[104px]' : 'min-h-[82px]'
              } ${
                onSelectTile ? 'cursor-pointer' : 'cursor-default'
              } ${
                !tile.revealed
                  ? isHighlight
                    ? 'bg-[#132030] border-emerald-400 ring-1 ring-emerald-400/60'
                    : 'bg-[#101823]/95 border-slate-800 text-slate-500'
                  : isContested
                  ? 'bg-[#221118] border-rose-500/80 ring-1 ring-rose-500/40'
                  : isSelected
                  ? 'bg-[#162736] border-amber-400 ring-1 ring-amber-400/70'
                  : isHighlight
                  ? 'bg-[#122624] border-emerald-400 ring-1 ring-emerald-400/60'
                  : def.isEscape
                  ? 'bg-[#102424] border-emerald-500/60'
                  : def.isStart
                  ? 'bg-[#191D29] border-amber-500/50'
                  : 'bg-[#141E2B] border-slate-700/80'
              }`}
            >
              {/* Top Row: Coordinate + Threat / Status Icons */}
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="text-[10px] font-mono tabular-nums font-bold text-slate-400">
                  {coordLabel}
                </span>

                <div className="flex items-center gap-1 shrink-0">
                  {isLocked && (
                    <span
                      title="ประตูล็อก"
                      className="inline-flex items-center text-amber-400"
                    >
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                  {tile.rubbleBlocked && (
                    <span
                      title="ซากประตูขวาง (2 AP หรือชะแลง)"
                      className="inline-flex items-center text-orange-400"
                    >
                      <TriangleAlert className="w-3 h-3" />
                    </span>
                  )}
                  {tile.trapCharges > 0 && (
                    <span
                      title={`กับดักประตูเหลือ ${tile.trapCharges}`}
                      className="inline-flex items-center text-sky-400 text-[10px] font-mono tabular-nums font-bold"
                    >
                      <Shield className="w-3 h-3 mr-0.5" />
                      {tile.trapCharges}
                    </span>
                  )}
                  {tile.exploded && (
                    <Flame className="w-3 h-3 text-orange-500" />
                  )}
                  {(tile.zombies > 0 || tile.tankHp > 0) && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-600/90 text-white text-[10px] font-mono tabular-nums font-black">
                      <Skull className="w-2.5 h-2.5" />
                      {tile.zombies + tile.tankHp}
                    </span>
                  )}
                </div>
              </div>

              {/* Center: Fog or Revealed Tile Identity */}
              {!tile.revealed ? (
                <div className="my-auto py-1 text-center">
                  <div className="text-base sm:text-lg opacity-55">🌫️</div>
                  <div className="text-[10px] font-semibold text-slate-400 truncate">
                    {isHighlight ? 'แตะเปิดหมอก' : 'เขตหมอก'}
                  </div>
                </div>
              ) : (
                <div className="my-auto py-0.5 min-w-0">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className={isIpad ? 'text-lg shrink-0' : 'text-sm shrink-0'}>
                      {def.emoji}
                    </span>
                    <span
                      className={`font-bold text-slate-100 truncate ${
                        isIpad ? 'text-xs sm:text-sm' : 'text-[11px]'
                      }`}
                    >
                      {def.nameTh}
                    </span>
                  </div>
                  {isIpad && (
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-0.5">
                        <Package className="w-2.5 h-2.5 text-amber-400" />
                        {tile.lootRemaining}
                      </span>
                      {tile.tankHp > 0 && (
                        <span className="text-rose-300 font-bold">
                          Tank {tile.tankHp}HP
                        </span>
                      )}
                      {isHelicopterReady && (
                        <span className="text-emerald-300 font-bold">
                          ฮ.ลงจอดแล้ว!
                        </span>
                      )}
                      {def.escapeKind === 'car' && gameState.stage === 'panic' && (
                        <span className="text-emerald-300 font-bold">
                          จุดหนีรถ
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom: Player Tokens on Tile */}
              <div className="flex items-center justify-between gap-1 mt-1 min-h-[20px]">
                <div className="flex flex-wrap items-center gap-1 min-w-0">
                  {occupants.map((occ) => {
                    const charDef = OUTBREAK_CHARACTERS[occ.characterId];
                    const isActiveTurn =
                      gameState.subPhase === 'action' &&
                      gameState.activePlayerId === occ.id;
                    const isMe = occ.id === currentUid;
                    return (
                      <span
                        key={occ.id}
                        title={`${occ.name} (${charDef.nameTh}) HP ${occ.hp}/${occ.maxHp}`}
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                          isActiveTurn
                            ? 'bg-amber-400 text-slate-950 border-amber-200'
                            : isMe
                            ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/70'
                            : 'bg-slate-900/90 text-slate-200 border-slate-600/80'
                        }`}
                      >
                        <span>{charDef.emoji}</span>
                        {isIpad && (
                          <span className="max-w-[56px] truncate">
                            {occ.name}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
                {!isIpad && tile.revealed && tile.lootRemaining > 0 && (
                  <span className="text-[10px] font-mono tabular-nums text-amber-400 shrink-0">
                    📦{tile.lootRemaining}
                  </span>
                )}
                {isMyTile && !isIpad && (
                  <span className="text-[9px] font-black text-emerald-400 shrink-0">
                    คุณ
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
