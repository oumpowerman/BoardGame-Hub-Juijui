import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Tablet,
  Target,
  Move,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  HUES_CUES_BOARD_TILES,
  HUES_CUES_TILE_MAP,
  COL_LETTERS,
  calculateTileDistance,
  buildHuesCuesPlayerMarkerMap,
} from '../../data/huesCuesColors';
import { FirestorePlayer, HuesCuesGuessEntry } from '../../firebase/table/types';
import { HuesCuesTileCell } from './HuesCuesTileCell';

const EMPTY_GUESSES: HuesCuesGuessEntry[] = [];

export interface HuesCuesIpadGridProps {
  onSelectTile: (
    tileId: string,
    targetPlayerUid?: string,
    source?: 'phone' | 'ipad'
  ) => void | Promise<void>;
  guesses: Record<string, HuesCuesGuessEntry>;
  players: FirestorePlayer[];
  clueGiverId?: string;
  myUid: string;
  mySelectedTileId?: string;
  secretTileId?: string;
  showSecret: boolean;
  canInteract: boolean;
}

export const HuesCuesIpadGrid: React.FC<HuesCuesIpadGridProps> = ({
  onSelectTile,
  guesses,
  players,
  clueGiverId,
  myUid,
  mySelectedTileId,
  secretTileId,
  showSecret,
  canInteract,
}) => {
  const guesserPlayers = players.filter((p) => p.id !== clueGiverId);
  const [activeIpadPlayerId, setActiveIpadPlayerId] = useState<string>('');
  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const boardContainerRef = useRef<HTMLDivElement>(null);

  const toggleFullscreen = async () => {
    try {
      if (!isFullscreen) {
        if (boardContainerRef.current?.requestFullscreen) {
          await boardContainerRef.current.requestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const effectiveIpadPlayerId =
    activeIpadPlayerId &&
    guesserPlayers.some((p) => p.id === activeIpadPlayerId)
      ? activeIpadPlayerId
      : guesserPlayers[0]?.id || myUid;

  const playerMarkerMap = useMemo(
    () => buildHuesCuesPlayerMarkerMap(players),
    [players]
  );

  const tilesWithGuesses = useMemo(() => {
    const map: Record<string, HuesCuesGuessEntry[]> = {};
    Object.values(guesses).forEach((g) => {
      if (!map[g.tileId]) {
        map[g.tileId] = [];
      }
      map[g.tileId].push(g);
    });
    return map;
  }, [guesses]);

  const handleTileClick = useCallback(
    (tileId: string) => {
      if (!canInteract) return;
      onSelectTile(tileId, effectiveIpadPlayerId, 'ipad');
    },
    [canInteract, effectiveIpadPlayerId, onSelectTile]
  );

  const handleTileDrop = useCallback(
    (tileId: string, droppedUid?: string) => {
      if (!canInteract) return;
      const targetUid =
        droppedUid || draggedPlayerId || effectiveIpadPlayerId;
      if (targetUid) {
        onSelectTile(tileId, targetUid, 'ipad');
      }
      setDraggedPlayerId(null);
    },
    [canInteract, draggedPlayerId, effectiveIpadPlayerId, onSelectTile]
  );

  const handleTokenDragStart = useCallback((playerUid: string) => {
    setDraggedPlayerId(playerUid);
    setActiveIpadPlayerId(playerUid);
  }, []);

  return (
    <div
      ref={boardContainerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-950 text-white p-3 sm:p-5 flex flex-col justify-between overflow-y-auto w-screen h-screen select-none'
          : 'w-full bg-white/95 backdrop-blur-md rounded-3xl p-3 sm:p-5 shadow-xl border border-pink-200 space-y-3'
      }
    >
      {/* Header Bar with Fullscreen Toggle */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b ${
          isFullscreen ? 'border-slate-800' : 'border-pink-100'
        }`}
      >
        <div>
          <h2
            className={`text-sm sm:text-base font-extrabold font-display flex items-center gap-2 ${
              isFullscreen ? 'text-white' : 'text-slate-900'
            }`}
          >
            <Tablet
              className={`w-4 h-4 shrink-0 ${
                isFullscreen ? 'text-pink-400' : 'text-pink-600'
              }`}
            />
            <span>กระดานสีกลาง iPad (480 ช่อง · ซิงค์สองทางกับโทรศัพท์ทุกคน)</span>
          </h2>
          <p
            className={`text-xs ${
              isFullscreen ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            ลากหมากชื่อผู้เล่นไปวางบนช่องสี หรือแตะชื่อด้านล่างแล้วจิ้มช่องสี
            (โทรศัพท์ของผู้เล่นจะซิงค์ตามทันที)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {showSecret && secretTileId && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-rose-50 border border-rose-300 rounded-xl">
              <Target className="w-4 h-4 text-rose-600" />
              <span className="text-xs font-bold text-rose-900 font-mono tabular-nums">
                สีเป้าหมาย: {secretTileId}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs ${
              isFullscreen
                ? 'bg-amber-400 text-amber-950 hover:bg-amber-300 border border-amber-300'
                : 'bg-pink-100 hover:bg-pink-200 text-pink-950 border border-pink-300'
            }`}
            title={
              isFullscreen ? 'ย่อกลับเป็นขนาดปกติ' : 'ขยายกระดานเต็มหน้าจอ iPad'
            }
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>ย่อจอ</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>ขยายเต็มจอ iPad</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* iPad Mode: Draggable & Selectable Player Token Dock */}
      {guesserPlayers.length > 0 && (
        <div
          className={`p-2.5 sm:p-3 rounded-2xl space-y-1.5 sm:space-y-2 border ${
            isFullscreen
              ? 'bg-slate-900/90 border-slate-800'
              : 'bg-pink-50/70 border-pink-200'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 text-xs font-bold ${
              isFullscreen ? 'text-pink-300' : 'text-pink-950'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5 text-pink-500" />
              <span>
                หมากผู้เล่นบนกระดาน iPad (ลากหมากไปวางบนช่องสี
                หรือแตะชื่อแล้วจิ้มช่องสี):
              </span>
            </span>
            <span
              className={`text-[11px] font-mono ${
                isFullscreen ? 'text-pink-400' : 'text-pink-700'
              }`}
            >
              ซิงค์ไปที่มือถือผู้เล่นอัตโนมัติ
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {guesserPlayers.map((p) => {
              const pGuess = guesses[p.id];
              const pTile = pGuess
                ? HUES_CUES_TILE_MAP[pGuess.tileId]
                : undefined;
              const marker = playerMarkerMap[p.id];
              const isSelectedForTap = effectiveIpadPlayerId === p.id;
              const badgeLabel =
                marker?.badgeLabel || p.name.slice(0, 1).toUpperCase();

              return (
                <div
                  key={p.id}
                  draggable={canInteract}
                  onDragStart={(e) => {
                    setDraggedPlayerId(p.id);
                    setActiveIpadPlayerId(p.id);
                    e.dataTransfer.setData('text/plain', p.id);
                  }}
                  onDragEnd={() => setDraggedPlayerId(null)}
                  onClick={() => setActiveIpadPlayerId(p.id)}
                  className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border text-xs font-bold transition-all duration-150 cursor-grab active:cursor-grabbing select-none ${
                    isSelectedForTap
                      ? isFullscreen
                        ? 'bg-amber-400 text-amber-950 border-amber-300 shadow-sm scale-[1.02]'
                        : 'bg-slate-900 text-white border-slate-900 shadow-sm scale-[1.02]'
                      : isFullscreen
                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                      : 'bg-white text-slate-800 border-pink-200 hover:bg-pink-100/50'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] sm:text-[10px] font-black border-2 shadow-xs ring-1 ring-slate-950/30 shrink-0"
                    style={{
                      backgroundColor: marker?.bg || '#111827',
                      color: marker?.text || '#FFFFFF',
                      borderColor: marker?.ring || '#FFFFFF',
                    }}
                    title={`สีหมากประจำตัว: ${marker?.labelTh || ''}`}
                  >
                    {badgeLabel}
                  </span>
                  <span className="truncate max-w-[90px]">{p.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                      isSelectedForTap
                        ? isFullscreen
                          ? 'bg-amber-950/15 text-amber-950 font-black'
                          : 'bg-white/15 text-white font-black'
                        : isFullscreen
                        ? 'bg-slate-900 text-slate-300'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {pTile && (
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-black/20 shrink-0"
                        style={{ backgroundColor: pTile.hex }}
                      />
                    )}
                    <span>{pGuess ? pGuess.tileId : 'ยังไม่วาง'}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 480-Tile Color Spectrum Grid */}
      <div
        className={
          isFullscreen
            ? 'flex-1 flex flex-col items-center justify-center p-1 w-full min-h-0'
            : 'overflow-x-auto pb-2 scrollbar-thin'
        }
      >
        <div
          className={
            isFullscreen
              ? 'w-full max-w-[860px] max-h-[75vh] aspect-[20/24] flex flex-col justify-center select-none mx-auto'
              : 'select-none w-full min-w-[560px] sm:min-w-0 max-w-full mx-auto'
          }
        >
          {/* Column Header Letters A - T */}
          <div
            className={`grid grid-cols-[20px_repeat(20,minmax(0,1fr))] sm:grid-cols-[28px_repeat(20,minmax(0,1fr))] gap-0.5 sm:gap-1 mb-1 text-center text-[8px] sm:text-xs font-mono font-bold ${
              isFullscreen ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            <div />
            {COL_LETTERS.map((letter) => (
              <div
                key={letter}
                className={`py-0.5 rounded text-center ${
                  isFullscreen ? 'bg-slate-900 text-slate-300' : 'bg-slate-100'
                }`}
              >
                {letter}
              </div>
            ))}
          </div>

          {/* Rows 1 to 24 */}
          <div className="space-y-0.5 sm:space-y-1">
            {HUES_CUES_BOARD_TILES.map((rowTiles, rowIndex) => {
              const rowNumber = rowIndex + 1;
              return (
                <div
                  key={`row-${rowNumber}`}
                  className="grid grid-cols-[20px_repeat(20,minmax(0,1fr))] sm:grid-cols-[28px_repeat(20,minmax(0,1fr))] gap-0.5 sm:gap-1 items-center"
                >
                  <div
                    className={`text-center text-[8px] sm:text-xs font-mono font-bold py-0.5 rounded tabular-nums ${
                      isFullscreen
                        ? 'bg-slate-900 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {rowNumber}
                  </div>

                  {rowTiles.map((tile) => {
                    const isMyGuess = mySelectedTileId === tile.id;
                    const tileGuesses =
                      tilesWithGuesses[tile.id] || EMPTY_GUESSES;
                    const distToSecret =
                      showSecret && secretTileId
                        ? calculateTileDistance(tile.id, secretTileId)
                        : 999;

                    return (
                      <HuesCuesTileCell
                        key={tile.id}
                        tile={tile}
                        isMyGuess={isMyGuess}
                        tileGuesses={tileGuesses}
                        playerMarkerMap={playerMarkerMap}
                        distToSecret={distToSecret}
                        canInteract={canInteract}
                        myUid={myUid}
                        onTileClick={handleTileClick}
                        onTileDrop={handleTileDrop}
                        onTokenDragStart={handleTokenDragStart}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scoring Legend when Secret Target Frame is Revealed */}
      {showSecret && (
        <div
          className={`pt-2 border-t flex flex-wrap items-center justify-center gap-3 sm:gap-5 text-xs font-bold ${
            isFullscreen
              ? 'border-slate-800 text-slate-300'
              : 'border-pink-100 text-slate-700'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-rose-600 inline-block ring-2 ring-rose-300" />
            <span>ตรงช่องเป้าหมายเป๊ะ: +3 คะแนน</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-amber-400 inline-block ring-2 ring-amber-200" />
            <span>ในกรอบ 3×3 รอบเป้าหมาย: +2 คะแนน</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded border border-dashed border-slate-700 bg-slate-100 inline-block" />
            <span>ขอบนอก 5×5 ถัดออกมา: +1 คะแนน</span>
          </span>
        </div>
      )}
    </div>
  );
};
