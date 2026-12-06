import React from 'react';
import { HuesCuesTile } from '../../types/huesCues';
import { HuesCuesGuessEntry } from '../../firebase/table/types';

export interface HuesCuesTileCellProps {
  tile: HuesCuesTile;
  isMyGuess: boolean;
  tileGuesses: HuesCuesGuessEntry[];
  distToSecret: number;
  canInteract: boolean;
  myUid: string;
  onTileClick: (tileId: string) => void;
  onTileDrop: (tileId: string, droppedUid?: string) => void;
  onTokenDragStart: (playerUid: string) => void;
}

/**
 * Memoized Cell Component for the 480-Tile Spectrum Grid (60 FPS on iPad with 6–10 players).
 * Uses lightweight CSS GPU transforms instead of per-tile animation instances.
 */
export const HuesCuesTileCell = React.memo<HuesCuesTileCellProps>(
  ({
    tile,
    isMyGuess,
    tileGuesses,
    distToSecret,
    canInteract,
    myUid,
    onTileClick,
    onTileDrop,
    onTokenDragStart,
  }) => {
    const isBullseye = distToSecret === 0;
    const isInnerFrame = distToSecret === 1;
    const isOuterFrame = distToSecret === 2;

    return (
      <button
        type="button"
        onDragOver={(e) => {
          if (canInteract) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (!canInteract) return;
          const droppedUid = e.dataTransfer.getData('text/plain');
          onTileDrop(tile.id, droppedUid);
        }}
        onClick={() => {
          if (!canInteract) return;
          onTileClick(tile.id);
        }}
        style={{ backgroundColor: tile.hex }}
        className={`relative aspect-square rounded-[3px] sm:rounded-md cursor-pointer border select-none transition-transform will-change-transform ${
          canInteract ? 'active:scale-95 hover:scale-110 hover:z-25' : ''
        } ${
          isBullseye
            ? 'ring-4 ring-rose-600 border-2 border-white z-30 scale-110 shadow-lg'
            : isInnerFrame
            ? 'ring-2 ring-amber-400 border-2 border-white z-20'
            : isOuterFrame
            ? 'ring-1 ring-white/90 border border-dashed border-slate-900/60 z-10'
            : isMyGuess
            ? 'ring-2 ring-slate-950 border-2 border-white z-20 scale-105 shadow-md'
            : 'border-black/10 hover:border-white'
        }`}
        title={`ช่อง ${tile.id}`}
      >
        {/* Bullseye Target Score Indicator on Reveal */}
        {isBullseye && (
          <span className="absolute -top-2 -right-2 z-40 px-1 py-0.2 bg-rose-600 text-white text-[8px] font-mono font-black rounded shadow pointer-events-none">
            3pt
          </span>
        )}

        {/* Draggable Player Token Badges on this Tile */}
        {tileGuesses.length > 0 && (
          <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-0.5 p-0.5 pointer-events-none">
            {tileGuesses.map((g) => (
              <div
                key={g.uid}
                draggable={canInteract}
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.setData('text/plain', g.uid);
                  onTokenDragStart(g.uid);
                }}
                className={`w-3.5 h-3.5 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[7px] sm:text-[10px] font-black shadow-md border border-white cursor-grab active:cursor-grabbing pointer-events-auto ${
                  g.uid === myUid
                    ? 'bg-amber-400 text-amber-950 ring-1 ring-black/40'
                    : 'bg-slate-900 text-white'
                }`}
                title={`${g.playerName} (${tile.id})`}
              >
                {g.playerName.slice(0, 1).toUpperCase()}
              </div>
            ))}
          </div>
        )}
      </button>
    );
  },
  (prev, next) => {
    if (
      prev.tile.id !== next.tile.id ||
      prev.isMyGuess !== next.isMyGuess ||
      prev.distToSecret !== next.distToSecret ||
      prev.canInteract !== next.canInteract ||
      prev.myUid !== next.myUid
    ) {
      return false;
    }
    if (prev.tileGuesses === next.tileGuesses) {
      return true;
    }
    if (prev.tileGuesses.length !== next.tileGuesses.length) {
      return false;
    }
    for (let i = 0; i < prev.tileGuesses.length; i++) {
      if (
        prev.tileGuesses[i].uid !== next.tileGuesses[i].uid ||
        prev.tileGuesses[i].playerName !== next.tileGuesses[i].playerName
      ) {
        return false;
      }
    }
    return true;
  }
);

HuesCuesTileCell.displayName = 'HuesCuesTileCell';
