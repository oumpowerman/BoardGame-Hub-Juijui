import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Flame, Mountain, Sparkles } from 'lucide-react';
import {
  SAB_GRID_MAX_X,
  SAB_GRID_MAX_Y,
  SAB_GRID_MIN_X,
  SAB_GRID_MIN_Y,
  SabBoardMap,
  computeReachablePorts,
  coordKey,
} from '../../utils/saboteurEngine';
import { SaboteurTileSvg } from './SaboteurTileSvg';

export interface SaboteurMineBoardProps {
  board: SabBoardMap;
  validPlacementCoords?: { x: number; y: number }[];
  selectableRockfallMode?: boolean;
  selectableGoalMapMode?: boolean;
  previewCoord?: { x: number; y: number } | null;
  previewCardId?: string | null;
  previewRotated?: boolean;
  highlightCoord?: string;
  privatePeekedGoals?: Record<string, 'gold' | 'stone'>;
  onSelectEmptyCoord?: (x: number, y: number) => void;
  onSelectRockfallCoord?: (x: number, y: number) => void;
  onSelectGoalSlot?: (slotIndex: number) => void;
  sizeMode?: 'ipad' | 'mobile' | 'modal';
}

const SPARK_VECTORS = [
  { dx: -24, dy: -22 },
  { dx: 24, dy: -22 },
  { dx: -28, dy: 4 },
  { dx: 28, dy: 4 },
  { dx: -18, dy: 24 },
  { dx: 18, dy: 24 },
];

export const SaboteurMineBoard: React.FC<SaboteurMineBoardProps> = ({
  board,
  validPlacementCoords = [],
  selectableRockfallMode = false,
  selectableGoalMapMode = false,
  previewCoord = null,
  previewCardId = null,
  previewRotated = false,
  highlightCoord,
  privatePeekedGoals,
  onSelectEmptyCoord,
  onSelectRockfallCoord,
  onSelectGoalSlot,
  sizeMode = 'ipad',
}) => {
  const validSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of validPlacementCoords) {
      s.add(coordKey(c.x, c.y));
    }
    return s;
  }, [validPlacementCoords]);

  // Compute which placed tiles are actively connected to the Start Ladder torchlight network
  const connectedTileSet = useMemo(() => {
    const reachablePorts = computeReachablePorts(board);
    const connected = new Set<string>();
    for (const portKey of reachablePorts) {
      const [coord] = portKey.split(':');
      if (coord) connected.add(coord);
    }
    for (const [k, t] of Object.entries(board)) {
      if (t.isStart) connected.add(k);
    }
    return connected;
  }, [board]);

  // Compute grid bounds dynamically (at least classic 0..8 x 0..4, expanding if tiles or valid spots sit outside)
  const { minX, maxX, minY, maxY } = useMemo(() => {
    let loX = SAB_GRID_MIN_X;
    let hiX = SAB_GRID_MAX_X;
    let loY = SAB_GRID_MIN_Y;
    let hiY = SAB_GRID_MAX_Y;

    for (const tile of Object.values(board)) {
      if (tile.x < loX) loX = tile.x;
      if (tile.x > hiX) hiX = tile.x;
      if (tile.y < loY) loY = tile.y;
      if (tile.y > hiY) hiY = tile.y;
    }
    for (const c of validPlacementCoords) {
      if (c.x < loX) loX = c.x;
      if (c.x > hiX) hiX = c.x;
      if (c.y < loY) loY = c.y;
      if (c.y > hiY) hiY = c.y;
    }
    if (previewCoord) {
      if (previewCoord.x < loX) loX = previewCoord.x;
      if (previewCoord.x > hiX) hiX = previewCoord.x;
      if (previewCoord.y < loY) loY = previewCoord.y;
      if (previewCoord.y > hiY) hiY = previewCoord.y;
    }

    return { minX: loX, maxX: hiX, minY: loY, maxY: hiY };
  }, [board, validPlacementCoords, previewCoord]);

  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;

  const cellSizeClass =
    sizeMode === 'ipad'
      ? 'min-w-[70px] sm:min-w-[84px] lg:min-w-[96px] xl:min-w-[106px]'
      : sizeMode === 'modal'
      ? 'min-w-[64px] sm:min-w-[76px]'
      : 'min-w-[46px] sm:min-w-[56px]';

  const cells: { x: number; y: number }[] = [];
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      cells.push({ x, y });
    }
  }

  return (
    <div
      className={`w-full overflow-x-auto overflow-y-auto rounded-3xl bg-[radial-gradient(circle_at_center,#221914_0%,#130e0c_75%)] border border-amber-800/50 ${
        sizeMode === 'ipad' ? 'p-3 sm:p-4' : 'p-2.5 sm:p-3'
      } shadow-[inset_0_0_40px_rgba(0,0,0,0.85)]`}
    >
      <div
        className="grid gap-1.5 sm:gap-2 mx-auto w-fit"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {cells.map(({ x, y }) => {
          const key = coordKey(x, y);
          const tile = board[key];
          const isValidPlace = !tile && validSet.has(key);
          const isRockfallTarget =
            selectableRockfallMode &&
            Boolean(tile) &&
            !tile.isStart &&
            !tile.isGoal;
          const isGoalMapTarget =
            selectableGoalMapMode &&
            Boolean(tile) &&
            Boolean(tile.isGoal) &&
            !tile.revealed;
          const isPreviewTarget =
            Boolean(previewCoord) &&
            previewCoord?.x === x &&
            previewCoord?.y === y;
          const isHighlighted = highlightCoord === key;
          const isTorchConnected =
            Boolean(tile) &&
            (connectedTileSet.has(key) || (tile.isGoal && !tile.revealed));

          if (tile) {
            const privateHint =
              tile.isGoal &&
              !tile.revealed &&
              tile.goalSlotIndex !== undefined &&
              privatePeekedGoals
                ? privatePeekedGoals[String(tile.goalSlotIndex)]
                : undefined;

            const isInteractive = isRockfallTarget || isGoalMapTarget;

            return (
              <motion.button
                key={`${key}_${tile.cardId}_${tile.rotated ? 'r' : 'n'}_${tile.revealed ? 'v' : 'h'}`}
                type="button"
                disabled={!isInteractive}
                onClick={() => {
                  if (isRockfallTarget && onSelectRockfallCoord) {
                    onSelectRockfallCoord(x, y);
                  } else if (
                    isGoalMapTarget &&
                    onSelectGoalSlot &&
                    tile.goalSlotIndex !== undefined
                  ) {
                    onSelectGoalSlot(tile.goalSlotIndex);
                  }
                }}
                initial={
                  isHighlighted
                    ? { scale: 1.35, opacity: 0.2, rotate: -6 }
                    : { scale: 0.9, opacity: 0.6 }
                }
                animate={{
                  scale: 1,
                  opacity: isTorchConnected ? 1 : 0.62,
                  rotate: 0,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 340,
                  damping: 22,
                }}
                whileHover={isInteractive ? { scale: 1.06 } : undefined}
                whileTap={isInteractive ? { scale: 0.95 } : undefined}
                className={`relative aspect-square ${cellSizeClass} rounded-xl p-0 focus:outline-none ${
                  isInteractive ? 'cursor-pointer' : 'cursor-default'
                } ${
                  isRockfallTarget && isPreviewTarget
                    ? 'ring-4 ring-orange-300 shadow-[0_0_26px_rgba(249,115,22,0.85)]'
                    : isRockfallTarget
                    ? 'ring-2 ring-orange-400 shadow-[0_0_18px_rgba(251,146,60,0.5)]'
                    : isGoalMapTarget
                    ? 'ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.55)]'
                    : isHighlighted
                    ? 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.75)]'
                    : isTorchConnected && (!tile.isGoal || tile.revealed)
                    ? 'ring-1 ring-amber-500/45 shadow-[0_0_14px_rgba(245,158,11,0.22)]'
                    : ''
                }`}
                aria-label={`ช่องเหมือง (${x},${y})`}
              >
                <SaboteurTileSvg
                  cardId={tile.cardId}
                  rotated={tile.rotated}
                  isStart={tile.isStart}
                  isGoal={tile.isGoal}
                  revealed={tile.revealed}
                  privateGoalHint={privateHint}
                />

                {/* Connected Torchlight Corner Flicker on Active Connected Tunnels */}
                {isTorchConnected && (!tile.isGoal || tile.revealed) && (
                  <motion.span
                    animate={{
                      opacity: [0.65, 1, 0.75],
                      scale: [0.95, 1.08, 0.98],
                    }}
                    transition={{
                      duration: 1.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute top-1 left-1 w-3.5 h-3.5 rounded-full bg-amber-500/30 flex items-center justify-center pointer-events-none"
                    title="มีแสงคบเพลิงเชื่อมถึงจากจุดเริ่มต้น"
                  >
                    <Flame className="w-2.5 h-2.5 text-amber-300 drop-shadow" />
                  </motion.span>
                )}

                {/* Cut-off Tunnel Dim Indicator */}
                {!isTorchConnected && !tile.isGoal && !tile.isStart && (
                  <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded bg-stone-950/85 border border-stone-700 text-[8px] font-black text-stone-400 pointer-events-none">
                    ทางขาด
                  </span>
                )}

                {/* Rock-Smash Impact Shockwave & Pickaxe Sparks on Newly Placed Tile */}
                {isHighlighted && (
                  <>
                    <motion.span
                      initial={{ scale: 0.5, opacity: 0.95 }}
                      animate={{ scale: 1.55, opacity: 0 }}
                      transition={{ duration: 0.75, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-xl border-2 border-amber-300 pointer-events-none"
                    />
                    {SPARK_VECTORS.map((vec, sIdx) => (
                      <motion.span
                        key={sIdx}
                        initial={{ x: 0, y: 0, scale: 1.1, opacity: 1 }}
                        animate={{
                          x: vec.dx,
                          y: vec.dy,
                          scale: 0.2,
                          opacity: 0,
                        }}
                        transition={{ duration: 0.65, ease: 'easeOut' }}
                        className="absolute left-1/2 top-1/2 w-2 h-2 -ml-1 -mt-1 rounded-full bg-amber-300 shadow-[0_0_8px_#fbbf24] pointer-events-none"
                      />
                    ))}
                  </>
                )}

                {isRockfallTarget && (
                  <span
                    className={`absolute inset-0 rounded-xl flex flex-col items-center justify-center gap-0.5 pointer-events-none ${
                      isPreviewTarget ? 'bg-orange-600/45' : 'bg-orange-500/20'
                    }`}
                  >
                    <Mountain className="w-5 h-5 text-orange-100 drop-shadow" />
                    {isPreviewTarget && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-950/90 text-[9px] font-black text-orange-200 border border-orange-300/60">
                        เตรียมถล่ม
                      </span>
                    )}
                  </span>
                )}

                {isGoalMapTarget && (
                  <span className="absolute inset-0 bg-amber-400/15 rounded-xl flex items-center justify-center pointer-events-none">
                    <Sparkles className="w-5 h-5 text-amber-200 drop-shadow" />
                  </span>
                )}
              </motion.button>
            );
          }

          if (isValidPlace) {
            if (isPreviewTarget && previewCardId) {
              return (
                <motion.button
                  key={`${key}_preview_${previewCardId}_${previewRotated ? 'r' : 'n'}`}
                  type="button"
                  onClick={() => onSelectEmptyCoord?.(x, y)}
                  initial={{ scale: 0.9, opacity: 0.7 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className={`relative aspect-square ${cellSizeClass} rounded-xl p-0 border-2 border-emerald-400 ring-2 ring-amber-300 shadow-[0_0_24px_rgba(16,185,129,0.6)] cursor-pointer overflow-hidden`}
                  aria-label={`พรีวิววางอุโมงค์ที่ช่อง (${x},${y})`}
                >
                  <div className="w-full h-full opacity-90">
                    <SaboteurTileSvg
                      cardId={previewCardId}
                      rotated={Boolean(previewRotated)}
                    />
                  </div>
                  <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-400 text-[9px] font-black text-emerald-200 pointer-events-none">
                    พรีวิว
                  </span>
                </motion.button>
              );
            }

            return (
              <motion.button
                key={key}
                type="button"
                onClick={() => onSelectEmptyCoord?.(x, y)}
                initial={{ opacity: 0.5 }}
                animate={{ opacity: 1 }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                className={`relative aspect-square ${cellSizeClass} rounded-xl border-2 border-dashed border-amber-400 bg-amber-500/15 hover:bg-amber-500/25 flex items-center justify-center cursor-pointer shadow-[0_0_14px_rgba(245,158,11,0.28)]`}
                aria-label={`วางไพ่อุโมงค์ที่ช่อง (${x},${y})`}
              >
                <Flame className="w-4 h-4 text-amber-300" />
              </motion.button>
            );
          }

          return (
            <div
              key={key}
              className={`aspect-square ${cellSizeClass} rounded-xl border border-stone-800/70 bg-[#1a1411]/75 flex items-center justify-center`}
            >
              {/* Rockfall rubble effect if a tile was just demolished here */}
              {isHighlighted && (
                <motion.div
                  initial={{ scale: 1.4, opacity: 1 }}
                  animate={{ scale: 0.9, opacity: 0.35 }}
                  transition={{ duration: 0.8 }}
                  className="text-orange-400/70 flex flex-col items-center"
                >
                  <Mountain className="w-5 h-5" />
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
