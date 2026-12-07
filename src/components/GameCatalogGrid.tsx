import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Unlock, LayoutGrid, List, Columns3 } from 'lucide-react';
import { BoardGame } from '../types/boardgame';
import { getPluginBySlug, PlayableGameSlug } from '../config/gameRegistry';
import {
  CatalogColumnCount,
  CatalogViewMode,
  GameCatalogCard,
} from './GameCatalogCard';

const STORAGE_VIEW_MODE_KEY = 'tabletop_catalog_view_mode';
const STORAGE_COLUMNS_KEY = 'tabletop_catalog_columns';

function getInitialViewMode(): CatalogViewMode {
  if (typeof window === 'undefined') return 'compact';
  const saved = localStorage.getItem(STORAGE_VIEW_MODE_KEY);
  if (saved === 'detailed' || saved === 'compact') return saved;
  return 'compact';
}

function getInitialColumnCount(): CatalogColumnCount {
  if (typeof window === 'undefined') return 3;
  const saved = Number(localStorage.getItem(STORAGE_COLUMNS_KEY));
  if (saved === 1 || saved === 2 || saved === 3) return saved;
  const width = window.innerWidth;
  if (width < 640) return 2;
  if (width < 1024) return 2;
  return 3;
}

interface GameCatalogGridProps {
  games: BoardGame[];
  liveRoomCountsByGame: Record<string, number>;
  onEnterGame: (slug: PlayableGameSlug) => void;
  onOpenGameSubForum: (gameSlug: BoardGame['slug']) => void;
  onResetFilter: () => void;
  lockedGamesMap?: Partial<Record<PlayableGameSlug, { requiredTierName: string }>>;
  onLockedGameClick?: (slug: PlayableGameSlug, requiredTierName: string) => void;
}

export const GameCatalogGrid: React.FC<GameCatalogGridProps> = ({
  games,
  liveRoomCountsByGame,
  onEnterGame,
  onOpenGameSubForum,
  onResetFilter,
  lockedGamesMap,
  onLockedGameClick,
}) => {
  const [viewMode, setViewMode] = useState<CatalogViewMode>(getInitialViewMode);
  const [columnCount, setColumnCount] = useState<CatalogColumnCount>(
    getInitialColumnCount
  );
  const [expandedGameId, setExpandedGameId] = useState<string | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  // Developer mode unlock state via triple-click on cover images
  const [isDevUnlocked, setIsDevUnlocked] = useState<boolean>(false);
  const [unlockToast, setUnlockToast] = useState<boolean>(false);
  const clickTrackerRef = useRef<{ count: number; lastTime: number }>({
    count: 0,
    lastTime: 0,
  });

  // Custom Google Drive cover/video overrides stored in localStorage
  const [customCovers, setCustomCovers] = useState<Record<string, string>>({});
  const [editingGameSlug, setEditingGameSlug] = useState<string | null>(null);
  const [gdriveInput, setGdriveInput] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const loaded: Record<string, string> = {};
      for (const g of games) {
        const saved = localStorage.getItem(`tabletop_gdrive_cover_${g.slug}`);
        if (saved) {
          loaded[g.slug] = saved;
        }
      }
      setCustomCovers(loaded);
    }
  }, [games]);

  const handleChangeViewMode = (nextMode: CatalogViewMode) => {
    setViewMode(nextMode);
    if (nextMode === 'compact') {
      setExpandedGameId(null);
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_VIEW_MODE_KEY, nextMode);
    }
  };

  const handleChangeColumnCount = (nextCols: CatalogColumnCount) => {
    setColumnCount(nextCols);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_COLUMNS_KEY, String(nextCols));
    }
  };

  const handleQuickOpenRules = (gameId: string) => {
    setViewMode('detailed');
    setExpandedGameId(gameId);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_VIEW_MODE_KEY, 'detailed');
    }
  };

  const handleCoverClick = () => {
    const now = Date.now();
    const diff = now - clickTrackerRef.current.lastTime;
    if (diff < 450) {
      const nextCount = clickTrackerRef.current.count + 1;
      if (nextCount >= 3) {
        setIsDevUnlocked(true);
        setUnlockToast(true);
        setTimeout(() => setUnlockToast(false), 3000);
        clickTrackerRef.current = { count: 0, lastTime: 0 };
      } else {
        clickTrackerRef.current = { count: nextCount, lastTime: now };
      }
    } else {
      clickTrackerRef.current = { count: 1, lastTime: now };
    }
  };

  const handleSaveCover = (slug: string) => {
    const trimmed = gdriveInput.trim();
    if (typeof window !== 'undefined') {
      if (trimmed) {
        localStorage.setItem(`tabletop_gdrive_cover_${slug}`, trimmed);
        setCustomCovers((prev) => ({ ...prev, [slug]: trimmed }));
      } else {
        localStorage.removeItem(`tabletop_gdrive_cover_${slug}`);
        setCustomCovers((prev) => {
          const copy = { ...prev };
          delete copy[slug];
          return copy;
        });
      }
    }
    setEditingGameSlug(null);
    setGdriveInput('');
  };

  if (games.length === 0) {
    return (
      <div className="py-16 px-6 text-center bg-white/80 border border-rose-100 rounded-2xl shadow-xs space-y-4">
        <p className="text-base font-semibold text-slate-800">
          ไม่พบบอร์ดเกมที่ตรงกับคำค้นหาหรือหมวดหมู่ที่เลือก
        </p>
        <p className="text-sm text-slate-500">
          ลองเปลี่ยนหมวดหมู่เป็น &ldquo;ทุกหมวดหมู่&rdquo; หรือล้างคำค้นหาเพื่อดูบอร์ดเกมทั้งหมด
        </p>
        <button
          type="button"
          onClick={onResetFilter}
          className="px-4 py-2 text-xs font-bold text-rose-950 bg-rose-200 hover:bg-rose-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          แสดงบอร์ดเกมทั้งหมด
        </button>
      </div>
    );
  }

  const isCompact = viewMode === 'compact';

  const gridLayoutClass =
    columnCount === 1
      ? 'grid-cols-1 max-w-3xl mx-auto gap-4 sm:gap-5'
      : columnCount === 2
      ? 'grid-cols-2 gap-2.5 sm:gap-5'
      : 'grid-cols-3 gap-1.5 sm:gap-4';

  const totalLiveRooms = Object.values(liveRoomCountsByGame).reduce(
    (sum, n) => sum + (n || 0),
    0
  );

  return (
    <div className="space-y-4">
      {/* Compact Catalog Display Controls Toolbar */}
      <div className="w-full min-w-0 overflow-hidden flex items-center justify-between gap-2 px-2 py-1.5 sm:px-4 sm:py-2.5 bg-white/95 border border-amber-200/80 rounded-2xl shadow-2xs">
        <div className="hidden md:flex items-center gap-2 text-xs sm:text-sm text-slate-600 min-w-0">
          <span className="font-bold text-slate-900 whitespace-nowrap">
            คลังบอร์ดเกม
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap">
            {games.length} เกม
          </span>
          {totalLiveRooms > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-semibold text-emerald-700 font-mono tabular-nums whitespace-nowrap">
                เปิดโต๊ะอยู่ {totalLiveRooms} ห้อง
              </span>
            </>
          )}
        </div>

        <div className="flex flex-nowrap items-center justify-between md:justify-end gap-1.5 sm:gap-2 w-full md:w-auto min-w-0">
          {/* Segmented View Mode Toggle: Compact vs Detailed */}
          <div
            className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200/80 rounded-xl shrink-0"
            role="group"
            aria-label="สลับโหมดการแสดงผลการ์ดเกม"
          >
            <button
              type="button"
              aria-pressed={isCompact}
              onClick={() => handleChangeViewMode('compact')}
              className={`inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isCompact
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="sm:hidden">หด</span>
              <span className="hidden sm:inline">แบบหด</span>
            </button>
            <button
              type="button"
              aria-pressed={!isCompact}
              onClick={() => handleChangeViewMode('detailed')}
              className={`inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                !isCompact
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="sm:hidden">ละเอียด</span>
              <span className="hidden sm:inline">แบบละเอียด</span>
            </button>
          </div>

          {/* 1-2-3 Column Slide Control (single-row compact fit on mobile) */}
          <div className="inline-flex items-center gap-1 sm:gap-2 px-1.5 sm:px-2.5 py-1 bg-amber-50/70 border border-amber-200/70 rounded-xl min-w-0 shrink-0">
            <Columns3
              className="hidden sm:block w-3.5 h-3.5 text-amber-700 shrink-0"
              aria-hidden="true"
            />
            <input
              type="range"
              min={1}
              max={3}
              step={1}
              value={columnCount}
              onChange={(e) =>
                handleChangeColumnCount(
                  Number(e.target.value) as CatalogColumnCount
                )
              }
              aria-label="เลื่อนปรับจำนวนคอลัมน์ 1 ถึง 3"
              className="w-10 sm:w-20 min-w-0 h-1.5 accent-amber-600 bg-amber-200/80 rounded-lg cursor-pointer"
            />
            <div
              className="inline-flex items-center gap-0.5 font-mono tabular-nums shrink-0"
              role="group"
              aria-label="เลือกจำนวนคอลัมน์"
            >
              {([1, 2, 3] as CatalogColumnCount[]).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => handleChangeColumnCount(col)}
                  aria-pressed={columnCount === col}
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md text-[11px] sm:text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center ${
                    columnCount === col
                      ? 'bg-amber-500 text-amber-950 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-amber-100/80'
                  }`}
                  title={`แสดง ${col} คอลัมน์`}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Unlock Toast Notification */}
      <AnimatePresence>
        {unlockToast && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="p-3 bg-amber-500 text-amber-950 rounded-2xl shadow-lg flex items-center justify-between gap-3 text-xs font-black max-w-md mx-auto"
          >
            <div className="flex items-center gap-2">
              <Unlock className="w-4 h-4" />
              <span>ปลดล็อกโหมดตั้งค่า Google Drive ปกเกมสำเร็จ! (แสดงปุ่มตั้งค่าบนปกเกม)</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`grid items-stretch ${gridLayoutClass}`}>
        {games.map((game) => {
          const plugin = getPluginBySlug(game.slug);
          const liveRoomsCount = plugin ? liveRoomCountsByGame[plugin.slug] || 0 : 0;

          return (
            <GameCatalogCard
              key={game.id}
              game={game}
              plugin={plugin}
              viewMode={viewMode}
              columnCount={columnCount}
              liveRoomsCount={liveRoomsCount}
              isExpanded={expandedGameId === game.id}
              hasImageError={Boolean(imgErrors[game.id])}
              isDevUnlocked={isDevUnlocked}
              isEditingCover={editingGameSlug === game.slug}
              customCoverUrl={customCovers[game.slug]}
              gdriveInput={gdriveInput}
              onCoverClick={handleCoverClick}
              onImageError={() =>
                setImgErrors((prev) => ({ ...prev, [game.id]: true }))
              }
              onStartEditCover={() => {
                setEditingGameSlug(game.slug);
                setGdriveInput(customCovers[game.slug] || '');
              }}
              onCancelEditCover={() => {
                setEditingGameSlug(null);
                setGdriveInput('');
              }}
              onGdriveInputChange={setGdriveInput}
              onSaveCover={() => handleSaveCover(game.slug)}
              onToggleExpandRules={() =>
                setExpandedGameId(expandedGameId === game.id ? null : game.id)
              }
              onQuickOpenRules={() => handleQuickOpenRules(game.id)}
              onEnterGame={onEnterGame}
              onOpenGameSubForum={onOpenGameSubForum}
              lockedInfo={plugin ? lockedGamesMap?.[plugin.slug] || null : null}
              onLockedGameClick={onLockedGameClick}
            />
          );
        })}
      </div>
    </div>
  );
};
