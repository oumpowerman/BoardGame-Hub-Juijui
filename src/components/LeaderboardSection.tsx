import React, { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  Trophy,
  Medal,
  Flame,
  Award,
  Gamepad2,
  TrendingUp,
  ChevronDown,
  Check,
  X,
} from 'lucide-react';
import { BoardGame, PlayerRankingEntry } from '../types/boardgame';
import { filterAndSortLeaderboard } from '../utils/gameLogic';

interface LeaderboardSectionProps {
  leaderboard: PlayerRankingEntry[];
  games: BoardGame[];
  currentUid?: string;
  onPlayGameForRank: (gameSlug: BoardGame['slug']) => void;
}

const GAME_META_BADGES: Record<
  string,
  {
    emoji: string;
    badgeBg: string;
    shortName: string;
    shortLabel: string;
  }
> = {
  'cheese-thief': {
    emoji: '🧀',
    badgeBg: 'bg-amber-100 border-amber-300',
    shortName: 'หนูขโมยชีส',
    shortLabel: 'หนูขโมยชีส (Cheese Thief)',
  },
  insider: {
    emoji: '🕵️',
    badgeBg: 'bg-rose-100 border-rose-300',
    shortName: 'Insider',
    shortLabel: 'จอมบงการคำใบ้ (Insider)',
  },
  undercover: {
    emoji: '🕶️',
    badgeBg: 'bg-indigo-100 border-indigo-300',
    shortName: 'Undercover',
    shortLabel: 'สายลับสลับคำ (Undercover)',
  },
  'detective-club': {
    emoji: '🔍',
    badgeBg: 'bg-amber-100 border-amber-300',
    shortName: 'นักสืบ',
    shortLabel: 'สมาคมนักสืบ (Detective Club)',
  },
  avalon: {
    emoji: '⚔️',
    badgeBg: 'bg-emerald-100 border-emerald-300',
    shortName: 'Avalon',
    shortLabel: 'Avalon: ศึกอัศวินโต๊ะกลม',
  },
  'hues-cues': {
    emoji: '🎨',
    badgeBg: 'bg-pink-100 border-pink-300',
    shortName: 'ทายสี',
    shortLabel: 'ทายสีจากคำใบ้ (Hues & Cues)',
  },
  'dying-message': {
    emoji: '🔎',
    badgeBg: 'bg-sky-100 border-sky-300',
    shortName: 'เบาะแสมรณะ',
    shortLabel: 'เบาะแสมรณะ (Dying Message)',
  },
  doraemon: {
    emoji: '🔔',
    badgeBg: 'bg-cyan-100 border-cyan-300',
    shortName: 'ไพ่โดเรม่อน',
    shortLabel: 'ไพ่โดเรม่อน (King’s Cup)',
  },
  saboteur: {
    emoji: '⛏️',
    badgeBg: 'bg-amber-100 border-amber-400',
    shortName: 'ซาโบทัว 2',
    shortLabel: 'ซาโบทัว 2 (Saboteur 2)',
  },
  'dead-last': {
    emoji: '💰',
    badgeBg: 'bg-amber-100 border-amber-500',
    shortName: 'Dead Last',
    shortLabel: 'แผนปล้นหักหลัง (Dead Last)',
  },
};

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  leaderboard,
  games,
  currentUid,
  onPlayGameForRank,
}) => {
  const [gameFilter, setGameFilter] = useState<'all' | BoardGame['slug']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const playableGames = games.filter((g) => g.playableOnline);

  const selectedGameObj =
    gameFilter === 'all'
      ? null
      : playableGames.find((g) => g.slug === gameFilter) || null;

  const activeCtaSlug: BoardGame['slug'] =
    gameFilter === 'all' ? 'cheese-thief' : gameFilter;
  const activeCtaMeta =
    GAME_META_BADGES[activeCtaSlug] || GAME_META_BADGES['cheese-thief'];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isDropdownOpen]);

  const rows = filterAndSortLeaderboard(leaderboard, gameFilter, searchQuery);

  const getPlayerStat = (entry: PlayerRankingEntry) => {
    if (gameFilter === 'all') {
      return {
        elo: entry.overallElo,
        matches: entry.totalMatches,
        wins: entry.wins,
        winRate: entry.winRate,
      };
    }
    return (
      entry.gameStats?.[gameFilter] || {
        elo: entry.overallElo,
        matches: 0,
        wins: 0,
        winRate: 0,
      }
    );
  };

  const renderRankBadge = (idx: number, compact = false) => {
    const sizeCls = compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs';
    if (idx === 0) {
      return (
        <span
          className={`inline-flex items-center gap-1 text-amber-800 font-extrabold bg-amber-100 border border-amber-300 rounded-lg font-mono tabular-nums ${sizeCls}`}
        >
          <Trophy className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />
          <span>1</span>
        </span>
      );
    }
    if (idx === 1) {
      return (
        <span
          className={`inline-flex items-center gap-1 text-slate-700 font-bold bg-slate-100 border border-slate-300 rounded-lg font-mono tabular-nums ${sizeCls}`}
        >
          <Medal className="w-3 h-3 text-slate-400 fill-slate-300 shrink-0" />
          <span>2</span>
        </span>
      );
    }
    if (idx === 2) {
      return (
        <span
          className={`inline-flex items-center gap-1 text-amber-900 font-bold bg-orange-100 border border-orange-300 rounded-lg font-mono tabular-nums ${sizeCls}`}
        >
          <Medal className="w-3 h-3 text-amber-600 fill-amber-500 shrink-0" />
          <span>3</span>
        </span>
      );
    }
    return (
      <span className="font-mono tabular-nums font-bold text-xs text-slate-500 pl-1.5">
        #{idx + 1}
      </span>
    );
  };

  return (
    <section aria-label="ตารางจัดอันดับผู้เล่น" className="space-y-4">
      {/* Compact Header Bar */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-rose-100">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
            ตารางอันดับผู้เล่น (ELO)
          </h2>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate mt-0.5">
            <span>
              {selectedGameObj ? activeCtaMeta.shortName : 'คะแนนรวมทุกเกม'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{rows.length} คน</span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline">อัปเดตทันทีหลังจบแมตช์</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onPlayGameForRank(activeCtaSlug)}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-bold text-amber-950 bg-amber-300 hover:bg-amber-400 border border-amber-400 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] shadow-2xs"
        >
          <Gamepad2 className="w-3.5 h-3.5 text-amber-900 shrink-0" />
          <span className="sm:hidden">เล่นเก็บแต้ม</span>
          <span className="hidden sm:inline">
            เข้าเล่น {activeCtaMeta.shortName}
          </span>
        </button>
      </div>

      {/* Unified Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-rose-50/80 border border-rose-100 rounded-xl w-full sm:w-auto">
          {/* 1. Overall Toggle */}
          <button
            type="button"
            onClick={() => {
              setGameFilter('all');
              setIsDropdownOpen(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs rounded-lg transition-colors whitespace-nowrap min-h-[38px] cursor-pointer ${
              gameFilter === 'all'
                ? 'bg-white text-amber-950 font-extrabold shadow-2xs border border-amber-300'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 font-semibold border border-transparent'
            }`}
          >
            <Trophy
              className={`w-3.5 h-3.5 shrink-0 ${
                gameFilter === 'all' ? 'text-amber-500' : 'text-slate-400'
              }`}
            />
            <span className="truncate">รวมทุกเกม</span>
          </button>

          {/* 2. Per-Game Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isDropdownOpen}
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className={`w-full inline-flex items-center justify-between gap-1.5 px-3 py-2 text-xs rounded-lg transition-colors whitespace-nowrap min-h-[38px] cursor-pointer ${
                selectedGameObj
                  ? 'bg-white text-amber-950 font-extrabold shadow-2xs border border-amber-300'
                  : isDropdownOpen
                  ? 'bg-white text-slate-900 font-bold border border-rose-200 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 font-semibold border border-transparent'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                {selectedGameObj ? (
                  <>
                    <span className="shrink-0">
                      {GAME_META_BADGES[selectedGameObj.slug]?.emoji || '🎲'}
                    </span>
                    <span className="truncate">
                      {GAME_META_BADGES[selectedGameObj.slug]?.shortName ||
                        selectedGameObj.titleTh}
                    </span>
                  </>
                ) : (
                  <span className="truncate">
                    รายเกม ({playableGames.length})
                  </span>
                )}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-150 ${
                  isDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {isDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  role="listbox"
                  aria-label="เลือกบอร์ดเกมเพื่อดูตารางอันดับ"
                  className="absolute right-0 sm:left-0 sm:right-auto mt-2 w-[min(calc(100vw-2rem),20rem)] bg-white/95 backdrop-blur-md border border-rose-200 rounded-2xl shadow-xl p-1.5 z-30 space-y-1 max-h-[65vh] overflow-y-auto"
                >
                  <div className="px-2.5 py-1 text-[11px] font-bold text-slate-400 flex items-center justify-between">
                    <span>เลือกดูอันดับรายเกม</span>
                    <span className="font-mono tabular-nums">
                      {playableGames.length} เกม
                    </span>
                  </div>

                  {playableGames.map((g) => {
                    const isSelected = gameFilter === g.slug;
                    const meta = GAME_META_BADGES[g.slug] || {
                      emoji: '🎲',
                      badgeBg: 'bg-slate-100 border-slate-200',
                      shortName: g.titleTh,
                      shortLabel: g.titleTh,
                    };

                    return (
                      <button
                        key={g.slug}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setGameFilter(g.slug);
                          setIsDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer min-h-[44px] ${
                          isSelected
                            ? 'bg-amber-50 border border-amber-300 text-amber-950 font-bold'
                            : 'hover:bg-rose-50/70 text-slate-700 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-xl border flex items-center justify-center text-base shrink-0 ${meta.badgeBg}`}
                          >
                            {meta.emoji}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 truncate">
                              {meta.shortLabel}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {g.categoryLabel} · {g.minPlayers}–{g.maxPlayers} คน
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-amber-300/60 text-amber-900 flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* 3. Player Search Input */}
        <div className="relative w-full sm:w-64 shrink-0">
          <label htmlFor="leaderboard-search" className="sr-only">
            ค้นหาชื่อผู้เล่นในตารางอันดับ
          </label>
          <Search className="w-4 h-4 text-rose-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="leaderboard-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อผู้เล่น หรือฉายา..."
            className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-white border border-rose-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-400 min-h-[40px]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="ล้างคำค้นหา"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {rows.length === 0 ? (
        <div className="bg-white border border-rose-100 rounded-2xl py-10 px-4 text-center space-y-3">
          <div className="font-bold text-sm text-slate-800">
            {searchQuery.trim()
              ? `ไม่พบผู้เล่นที่ตรงกับ "${searchQuery.trim()}"`
              : 'ยังไม่มีประวัติการแข่งขันในหมวดนี้'}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            เมื่อเล่นเกมบนโต๊ะสดจนจบแมตช์ คะแนน ELO และสถิติการชนะจะอัปเดตขึ้นสู่ตารางอันดับอัตโนมัติ
          </p>
          <div>
            <button
              type="button"
              onClick={() => onPlayGameForRank(activeCtaSlug)}
              className="px-4 py-2 text-xs font-bold text-amber-950 bg-amber-300 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer min-h-[40px]"
            >
              {activeCtaMeta.emoji} เข้าเล่น {activeCtaMeta.shortName}{' '}
              เพื่อประเดิมอันดับแรก
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile View: Compact Expandable Rows (Zero horizontal clipping) */}
          <div className="md:hidden bg-white border border-rose-100 rounded-2xl overflow-hidden shadow-2xs">
            {/* Subtle Header Legend */}
            <div className="px-3.5 py-2 bg-rose-50/60 border-b border-rose-100 flex items-center justify-between text-[11px] font-bold text-slate-600">
              <span>อันดับ · ผู้เล่น</span>
              <span>คะแนน ELO</span>
            </div>

            <div className="divide-y divide-rose-100/80">
              {rows.map((entry, idx) => {
                const isCurrentUser =
                  (currentUid && entry.id === currentUid) ||
                  entry.playerName.includes('(คุณ)');
                const stat = getPlayerStat(entry);
                const isExpanded = expandedRowId === entry.id;

                return (
                  <div
                    key={entry.id}
                    className={
                      isCurrentUser ? 'bg-amber-50/70' : 'bg-white'
                    }
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedRowId((prev) =>
                          prev === entry.id ? null : entry.id
                        )
                      }
                      className="w-full text-left px-3.5 py-3 min-h-[58px] flex items-center justify-between gap-2.5 cursor-pointer hover:bg-rose-50/30 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-10 shrink-0 flex items-center">
                          {renderRankBadge(idx, true)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 min-w-0">
                            {isCurrentUser && (
                              <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            )}
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {entry.playerName}
                            </span>
                            {currentUid &&
                              entry.id === currentUid &&
                              !entry.playerName.includes('(คุณ)') && (
                                <span className="text-[11px] font-bold text-amber-700 shrink-0">
                                  (คุณ)
                                </span>
                              )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                            <span className="truncate">{entry.rankTitle}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-emerald-700 font-semibold shrink-0">
                              {stat.winRate.toFixed(0)}%
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums shrink-0">
                              {stat.matches} เกม
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="font-mono tabular-nums font-extrabold text-sm text-amber-800 leading-tight">
                            {stat.elo}
                          </div>
                          <div className="text-[10px] text-slate-400 font-medium leading-none">
                            ELO
                          </div>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                            isExpanded ? 'rotate-180 text-amber-700' : ''
                          }`}
                        />
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18, ease: 'easeOut' }}
                          className="overflow-hidden"
                        >
                          <div className="px-3.5 pb-3.5 pt-2 bg-rose-50/35 border-t border-rose-100/70 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                            <div className="min-w-0">
                              <div className="text-[10px] text-slate-400 font-medium">
                                เกมถนัด
                              </div>
                              <div className="font-semibold text-slate-800 truncate">
                                {entry.signatureGameTitle}
                              </div>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[10px] text-slate-400 font-medium">
                                บทบาทหลัก
                              </div>
                              <div className="font-semibold text-slate-800 truncate">
                                {entry.signatureRole}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400 font-medium">
                                สถิติแมตช์
                              </div>
                              <div className="font-mono tabular-nums font-semibold text-slate-800">
                                ชนะ {stat.wins} / {stat.matches} เกม (
                                {stat.winRate.toFixed(1)}%)
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400 font-medium">
                                ชนะต่อเนื่อง
                              </div>
                              <div className="font-mono tabular-nums font-semibold text-orange-700 inline-flex items-center gap-1">
                                <Flame className="w-3 h-3 text-orange-500 fill-orange-400" />
                                <span>{entry.streak} แมตช์</span>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Desktop View: Full Multi-Column Tabular Table */}
          <div className="hidden md:block bg-white border border-rose-100 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-rose-100 bg-rose-50/50 text-xs font-bold text-slate-700">
                    <th className="py-3.5 px-4 w-20">อันดับ</th>
                    <th className="py-3.5 px-4">ผู้เล่น & ระดับฉายา</th>
                    <th className="py-3.5 px-4">เกมถนัด & บทบาทหลัก</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">
                      จำนวนแมตช์
                    </th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">
                      อัตราชนะ
                    </th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">
                      ชนะต่อเนื่อง
                    </th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">
                      คะแนน ELO
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-50 text-sm">
                  {rows.map((entry, idx) => {
                    const isCurrentUser =
                      (currentUid && entry.id === currentUid) ||
                      entry.playerName.includes('(คุณ)');
                    const stat = getPlayerStat(entry);

                    return (
                      <tr
                        key={entry.id}
                        className={`transition-colors ${
                          isCurrentUser
                            ? 'bg-amber-100/50 hover:bg-amber-100/70 font-semibold'
                            : 'hover:bg-rose-50/40'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono tabular-nums">
                          {renderRankBadge(idx)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            {isCurrentUser && (
                              <Award className="w-4 h-4 text-amber-600 shrink-0" />
                            )}
                            <span>{entry.playerName}</span>
                            {currentUid &&
                              entry.id === currentUid &&
                              !entry.playerName.includes('(คุณ)') && (
                                <span className="text-xs font-bold text-amber-700">
                                  (คุณ)
                                </span>
                              )}
                          </div>
                          <div className="text-xs text-slate-500 font-normal">
                            {entry.rankTitle}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          <div className="font-medium text-slate-800">
                            {entry.signatureGameTitle}
                          </div>
                          <div className="text-slate-400">
                            บทบาท: {entry.signatureRole}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {stat.matches} เกม ({stat.wins} ชนะ)
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-bold whitespace-nowrap">
                          <span className="inline-flex items-center gap-0.5">
                            <TrendingUp className="w-3 h-3 text-emerald-600" />
                            {stat.winRate.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-semibold text-orange-700">
                            <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-400" />
                            {entry.streak} แมตช์
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-extrabold text-amber-700 text-base whitespace-nowrap">
                          {stat.elo}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
