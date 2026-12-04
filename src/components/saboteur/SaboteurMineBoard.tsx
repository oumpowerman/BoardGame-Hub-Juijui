import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Flame, Mountain, Sparkles } from 'lucide-react';
import {
  SAB_GRID_MAX_X,
  SAB_GRID_MAX_Y,
  SAB_GRID_MIN_X,
  SAB_GRID_MIN_Y,
  SabBoardMap,
  coordKey,
} from '../../utils/saboteurEngine';
import { SaboteurTileSvg } from './SaboteurTileSvg';

export interface SaboteurMineBoardProps {
  board: SabBoardMap;
  validPlacementCoords?: { x: number; y: number }[];
  selectableRockfallMode?: boolean;
  selectableGoalMapMode?: boolean;
  highlightCoord?: string;
  privatePeekedGoals?: Record<string, 'gold' | 'stone'>;
  onSelectEmptyCoord?: (x: number, y: number) => void;
  onSelectRockfallCoord?: (x: number, y: number) => void;
  onSelectGoalSlot?: (slotIndex: number) => void;
  sizeMode?: 'ipad' | 'mobile' | 'modal';
}

export const SaboteurMineBoard: React.FC<SaboteurMineBoardProps> = ({
  board,
  validPlacementCoords = [],
  selectableRockfallMode = false,
  selectableGoalMapMode = false,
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

    return { minX: loX, maxX: hiX, minY: loY, maxY: hiY };
  }, [board, validPlacementCoords]);

  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;

  const cellSizeClass =
    sizeMode === 'ipad'
      ? 'min-w-[66px] sm:min-w-[78px] lg:min-w-[88px] xl:min-w-[96px]'
      : sizeMode === 'modal'
      ? 'min-w-[64px] sm:min-w-[74px]'
      : 'min-w-[46px] sm:min-w-[56px]';

  const cells: { x: number; y: number }[] = [];
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      cells.push({ x, y });
    }
  }

  return (
    <div className="w-full overflow-x-auto overflow-y-auto rounded-2xl bg-[#161210] border border-amber-900/40 p-2.5 sm:p-3.5 shadow-inner">
      <div
        className="grid gap-1 sm:gap-1.5 mx-auto w-fit"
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
          const isHighlighted = highlightCoord === key;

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
                key={key}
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
                initial={{ scale: 0.85, opacity: 0.4 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.18 }}
                whileHover={isInteractive ? { scale: 1.06 } : undefined}
                whileTap={isInteractive ? { scale: 0.96 } : undefined}
                className={`relative aspect-square ${cellSizeClass} rounded-lg p-0 focus:outline-none ${
                  isInteractive ? 'cursor-pointer' : 'cursor-default'
                } ${
                  isRockfallTarget
                    ? 'ring-2 ring-orange-400 shadow-[0_0_16px_rgba(251,146,60,0.45)]'
                    : isGoalMapTarget
                    ? 'ring-2 ring-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                    : isHighlighted
                    ? 'ring-2 ring-amber-400/90 shadow-[0_0_14px_rgba(245,158,11,0.4)]'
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

                {isRockfallTarget && (
                  <span className="absolute inset-0 bg-orange-500/20 rounded-lg flex items-center justify-center pointer-events-none">
                    <Mountain className="w-5 h-5 text-orange-200 drop-shadow" />
                  </span>
                )}

                {isGoalMapTarget && (
                  <span className="absolute inset-0 bg-amber-400/15 rounded-lg flex items-center justify-center pointer-events-none">
                    <Sparkles className="w-5 h-5 text-amber-200 drop-shadow" />
                  </span>
                )}
              </motion.button>
            );
          }

          if (isValidPlace) {
            return (
              <motion.button
                key={key}
                type="button"
                onClick={() => onSelectEmptyCoord?.(x, y)}
                initial={{ opacity: 0.5 }}
                animate={{ opacity: 1 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                className={`relative aspect-square ${cellSizeClass} rounded-lg border-2 border-dashed border-amber-400 bg-amber-500/15 hover:bg-amber-500/25 flex items-center justify-center cursor-pointer shadow-[0_0_12px_rgba(245,158,11,0.22)]`}
                aria-label={`วางไพ่อุโมงค์ที่ช่อง (${x},${y})`}
              >
                <Flame className="w-4 h-4 text-amber-300" />
              </motion.button>
            );
          }

          return (
            <div
              key={key}
              className={`aspect-square ${cellSizeClass} rounded-lg border border-stone-800/70 bg-[#1c1714]/70`}
            />
          );
        })}
      </div>
    </div>
  );
};
