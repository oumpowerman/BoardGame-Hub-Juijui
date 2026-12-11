import React from 'react';
import { HuesCuesTile } from '../../types/huesCues';
import { HuesCuesGuessEntry } from '../../firebase/table/types';
import { HuesCuesPlayerMarker } from '../../data/huesCuesColors';

export interface HuesCuesTileCellProps {
  tile: HuesCuesTile;
  isMyGuess: boolean;
  tileGuesses: HuesCuesGuessEntry[];
  playerMarkerMap: Record<string, HuesCuesPlayerMarker>;
  distToSecret: number;
  canInteract: boolean;
  myUid: string;
  onTileClick: (tileId: string) => void;
  onTileDrop: (tileId: string, droppedUid?: string) => void;
  onTokenDragStart: (playerUid: string) => void;
}

/**
 * Memoized Cell Component for the 480-Tile Spectrum Grid (60 FPS on iPad with 6–10 players).
 * Uses lightweight CSS GPU transforms and distinct high-contrast per-player markers.
 */
export const HuesCuesTileCell = React.memo<HuesCuesTileCellProps>(
  ({
    tile,
    isMyGuess,
    tileGuesses,
    playerMarkerMap,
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
        className={`relative aspect-square rounded-[3px] sm:rounded-md cursor-pointer select-none transition-transform duration-150 will-change-transform ${
          canInteract ? 'active:scale-95 hover:scale-110 hover:z-25' : ''
        } ${
          isBullseye
            ? 'ring-4 ring-rose-600 ring-offset-1 ring-offset-white z-30 scale-110 shadow-lg'
            : isInnerFrame
            ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-white z-20'
            : isOuterFrame
            ? 'ring-1 ring-slate-900/50 border border-dashed border-white z-10'
            : isMyGuess
            ? 'ring-2 ring-slate-950 ring-offset-1 ring-offset-white z-20 scale-105 shadow-md'
            : 'border border-black/5 hover:ring-2 hover:ring-slate-900/40'
        }`}
        title={`ช่อง ${tile.id}`}
      >
        {/* Bullseye Target Score Indicator on Reveal */}
        {isBullseye && (
          <span className="absolute -top-2 -right-2 z-40 px-1 py-0.2 bg-rose-600 text-white text-[8px] font-mono font-black rounded shadow pointer-events-none">
            3pt
          </span>
        )}

        {/* Draggable Per-Player Distinct Colored Token Badges on this Tile */}
        {tileGuesses.length > 0 && (
          <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-0.5 p-0.5 pointer-events-none">
            {tileGuesses.map((g) => {
              const marker = playerMarkerMap[g.uid];
              const isSelf = g.uid === myUid;
              const badgeLabel =
                marker?.badgeLabel || g.playerName.slice(0, 1).toUpperCase();
              const isCompactTwoChar = badgeLabel.length > 1;

              return (
                <div
                  key={g.uid}
                  draggable={canInteract}
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.setData('text/plain', g.uid);
                    onTokenDragStart(g.uid);
                  }}
                  style={{
                    backgroundColor: marker?.bg || '#111827',
                    color: marker?.text || '#FFFFFF',
                    borderColor: marker?.ring || '#FFFFFF',
                  }}
                  className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center font-black leading-none border-2 shadow-[0_1px_4px_rgba(0,0,0,0.65)] cursor-grab active:cursor-grabbing pointer-events-auto transition-transform duration-150 ${
                    isCompactTwoChar
                      ? 'text-[6px] sm:text-[8px] tracking-tighter'
                      : 'text-[7px] sm:text-[10px]'
                  } ${
                    isSelf
                      ? 'ring-2 ring-amber-300 scale-105'
                      : 'ring-1 ring-slate-950/70'
                  }`}
                  title={`${g.playerName} · หมาก${marker?.labelTh || ''} · รอบทาย ${g.roundStep} (${tile.id})`}
                >
                  {badgeLabel}
                </div>
              );
            })}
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
    if (prev.tileGuesses.length !== next.tileGuesses.length) {
      return false;
    }
    for (let i = 0; i < prev.tileGuesses.length; i++) {
      const prevG = prev.tileGuesses[i];
      const nextG = next.tileGuesses[i];
      if (
        prevG.uid !== nextG.uid ||
        prevG.playerName !== nextG.playerName ||
        prevG.roundStep !== nextG.roundStep
      ) {
        return false;
      }
      const prevM = prev.playerMarkerMap[prevG.uid];
      const nextM = next.playerMarkerMap[nextG.uid];
      if (
        prevM?.bg !== nextM?.bg ||
        prevM?.badgeLabel !== nextM?.badgeLabel
      ) {
        return false;
      }
    }
    return true;
  }
);

HuesCuesTileCell.displayName = 'HuesCuesTileCell';
