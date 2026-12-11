import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Gamepad2,
  Loader2,
  Radio,
  RotateCcw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  cleanupExpiredRooms,
  deleteTableRoom,
  listenToActiveRooms,
  resetRoomToPlayAgain,
} from '../../firebase/table/roomLifecycleService';
import { FirestoreRoom } from '../../firebase/table/types';
import { GAME_REGISTRY } from '../../config/gameRegistry';
import { AnimatedCounter } from './AnimatedCounter';

export type RoomStatusFilter = 'all' | 'lobby' | 'playing' | 'stale';
type RoomSortBy = 'recent' | 'players_desc' | 'oldest';

interface SuperAdminActiveRoomsTabProps {
  notify: (type: 'success' | 'error', text: string) => void;
  initialFilter?: RoomStatusFilter;
  onActiveRoomCountChange?: (count: number) => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const STALE_IDLE_MS = 60 * 60 * 1000;
const PAGE_SIZE = 20;

const GAME_NAME_MAP: Record<string, string> = Object.fromEntries(
  GAME_REGISTRY.map((g) => [g.slug, `${g.emoji} ${g.navTitle}`])
);

const GAME_PLAIN_TITLE_MAP: Record<string, string> = Object.fromEntries(
  GAME_REGISTRY.map((g) => [g.slug, g.navTitle])
);

function parseIsoMs(iso?: string): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function getRoomLastActivityMs(room: FirestoreRoom): number {
  return parseIsoMs(room.updatedAt) || parseIsoMs(room.createdAt);
}

function getRoomIdleMs(room: FirestoreRoom, nowMs: number): number {
  const lastActivity = getRoomLastActivityMs(room);
  if (!lastActivity) return 0;
  return Math.max(0, nowMs - lastActivity);
}

function isRoomStale(room: FirestoreRoom, nowMs: number): boolean {
  const players = Number(room.playerCount) || 0;
  if (players <= 0) return true;
  return getRoomIdleMs(room, nowMs) >= STALE_IDLE_MS;
}

function formatRelativeTimeTh(iso: string | undefined, nowMs: number): string {
  const ts = parseIsoMs(iso);
  if (!ts) return 'เมื่อสักครู่';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `${diffSec} วินาทีที่แล้ว`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  return remMin > 0 ? `${diffHr} ชม. ${remMin} น. ที่แล้ว` : `${diffHr} ชั่วโมงที่แล้ว`;
}

function formatIdleDurationTh(idleMs: number): string {
  const mins = Math.max(1, Math.floor(idleMs / 60_000));
  if (mins < 60) return `${mins} นาที`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} ชม. ${rem} น.` : `${hrs} ชม.`;
}

export const SuperAdminActiveRoomsTab: React.FC<SuperAdminActiveRoomsTabProps> = ({
  notify,
  initialFilter = 'all',
  onActiveRoomCountChange,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [rooms, setRooms] = useState<FirestoreRoom[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<RoomStatusFilter>(initialFilter);
  const [sortBy, setSortBy] = useState<RoomSortBy>('recent');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyRoomId, setBusyRoomId] = useState<string | null>(null);
  const [isSweeping, setIsSweeping] = useState<boolean>(false);
  const [confirmCloseRoom, setConfirmCloseRoom] = useState<FirestoreRoom | null>(null);

  useEffect(() => {
    setStatusFilter(initialFilter);
    setCurrentPage(1);
  }, [initialFilter]);

  useEffect(() => {
    setIsLoading(true);
    const unsub = listenToActiveRooms((liveRooms) => {
      setRooms(liveRooms);
      setIsLoading(false);
      onActiveRoomCountChange?.(liveRooms.length);
    });
    return () => unsub();
  }, [onActiveRoomCountChange]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, sortBy]);

  const telemetry = useMemo(() => {
    let totalPlayers = 0;
    let lobbyCount = 0;
    let playingCount = 0;
    let staleCount = 0;
    let emptyCount = 0;

    const byGame = new Map<
      string,
      { slug: string; label: string; plainTitle: string; rooms: number; players: number }
    >();

    for (const room of rooms) {
      const players = Math.max(0, Number(room.playerCount) || 0);
      totalPlayers += players;
      if (room.status === 'lobby') {
        lobbyCount += 1;
      } else {
        playingCount += 1;
      }
      if (players <= 0) {
        emptyCount += 1;
      }
      if (isRoomStale(room, nowMs)) {
        staleCount += 1;
      }

      const slug = room.gameId || 'cheese-thief';
      const existing = byGame.get(slug);
      if (existing) {
        existing.rooms += 1;
        existing.players += players;
      } else {
        byGame.set(slug, {
          slug,
          label: GAME_NAME_MAP[slug] || slug,
          plainTitle: GAME_PLAIN_TITLE_MAP[slug] || slug,
          rooms: 1,
          players,
        });
      }
    }

    const topGames = Array.from(byGame.values())
      .sort((a, b) => b.rooms - a.rooms || b.players - a.players)
      .slice(0, 4);

    return {
      totalPlayers,
      lobbyCount,
      playingCount,
      staleCount,
      emptyCount,
      avgPlayersPerRoom: rooms.length > 0 ? totalPlayers / rooms.length : 0,
      topGames,
    };
  }, [rooms, nowMs]);

  const filteredAndSortedRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rooms.filter((r) => {
      const isLobby = r.status === 'lobby';
      const stale = isRoomStale(r, nowMs);

      if (statusFilter === 'lobby' && !isLobby) return false;
      if (statusFilter === 'playing' && isLobby) return false;
      if (statusFilter === 'stale' && !stale) return false;

      if (!q) return true;
      const gameLabel = (GAME_NAME_MAP[r.gameId || 'cheese-thief'] || r.gameId || '').toLowerCase();
      return (
        (r.roomCode || '').toLowerCase().includes(q) ||
        (r.roomName || '').toLowerCase().includes(q) ||
        (r.hostName || '').toLowerCase().includes(q) ||
        (r.gameId || '').toLowerCase().includes(q) ||
        gameLabel.includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'players_desc') {
        const diff = (Number(b.playerCount) || 0) - (Number(a.playerCount) || 0);
        if (diff !== 0) return diff;
        return getRoomLastActivityMs(b) - getRoomLastActivityMs(a);
      }
      if (sortBy === 'oldest') {
        const aTime = getRoomLastActivityMs(a) || Number.MAX_SAFE_INTEGER;
        const bTime = getRoomLastActivityMs(b) || Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      }
      // 'recent'
      return getRoomLastActivityMs(b) - getRoomLastActivityMs(a);
    });
  }, [rooms, search, statusFilter, sortBy, nowMs]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedRooms.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedRooms = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAndSortedRooms.slice(start, start + PAGE_SIZE);
  }, [filteredAndSortedRooms, safePage]);

  const pageRangeStart =
    filteredAndSortedRooms.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const pageRangeEnd = Math.min(safePage * PAGE_SIZE, filteredAndSortedRooms.length);

  const handleResetToLobby = async (room: FirestoreRoom) => {
    setBusyRoomId(room.id);
    try {
      await resetRoomToPlayAgain(room.id);
      notify('success', `รีเซ็ตห้อง #${room.roomCode} (${room.hostName}) กลับสู่ล็อบบี้แล้ว`);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถรีเซ็ตห้องกลับล็อบบี้ได้'
      );
    } finally {
      setBusyRoomId(null);
    }
  };

  const handleForceCloseRoom = async (room: FirestoreRoom) => {
    setBusyRoomId(room.id);
    try {
      await deleteTableRoom(room.id);
      setConfirmCloseRoom(null);
      notify('success', `ปิดและลบห้อง #${room.roomCode} ของ ${room.hostName} เรียบร้อยแล้ว`);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถปิดห้องเกมได้'
      );
    } finally {
      setBusyRoomId(null);
    }
  };

  const handleSweepStaleRooms = async () => {
    setIsSweeping(true);
    try {
      await cleanupExpiredRooms();
      const emptyRooms = rooms.filter((r) => (Number(r.playerCount) || 0) <= 0);
      if (emptyRooms.length > 0) {
        const results = await Promise.allSettled(
          emptyRooms.map((emptyRoom) => deleteTableRoom(emptyRoom.id))
        );
        const deletedCount = results.filter((res) => res.status === 'fulfilled').length;
        notify(
          'success',
          `กวาดล้างห้องหมดอายุและห้องว่าง ${deletedCount}/${emptyRooms.length} ห้องเรียบร้อยแล้ว`
        );
      } else {
        notify('success', 'ตรวจสอบและกวาดล้างห้องที่หมดอายุเรียบร้อยแล้ว');
      }
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถกวาดล้างห้องค้างได้'
      );
    } finally {
      setIsSweeping(false);
    }
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
      transition={{ duration: 0.2, ease: SMOOTH_EASE }}
      className="space-y-4"
    >
      {/* Live Telemetry Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500">ผู้เล่นออนไลน์ในห้อง</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <AnimatedCounter
                value={telemetry.totalPlayers}
                durationMs={350}
                className="text-2xl font-bold text-slate-900 font-mono tabular-nums"
              />
              <span className="text-xs font-medium text-slate-500">คน</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
              เฉลี่ย {telemetry.avgPlayersPerRoom.toFixed(1)} คน / โต๊ะ
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500">ห้องเกมที่เปิดอยู่</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <AnimatedCounter
                value={rooms.length}
                durationMs={350}
                className="text-2xl font-bold text-slate-900 font-mono tabular-nums"
              />
              <span className="text-xs font-medium text-slate-500">ห้อง</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11px] font-mono tabular-nums">
              <span className="text-amber-700 font-semibold">
                กำลังเล่น {telemetry.playingCount}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-emerald-700 font-semibold">
                ล็อบบี้ {telemetry.lobbyCount}
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'stale' ? 'all' : 'stale'))
          }
          className={`text-left rounded-xl border p-4 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
            statusFilter === 'stale'
              ? 'bg-amber-50 border-amber-400'
              : telemetry.staleCount > 0
                ? 'bg-white border-amber-200 hover:border-amber-300'
                : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500">
              ห้องค้างนาน (&gt;60 น.) / ห้องว่าง
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <AnimatedCounter
                value={telemetry.staleCount}
                durationMs={350}
                className={`text-2xl font-bold font-mono tabular-nums ${
                  telemetry.staleCount > 0 ? 'text-amber-700' : 'text-slate-900'
                }`}
              />
              <span className="text-xs font-medium text-slate-500">ห้อง</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {telemetry.staleCount > 0
                ? statusFilter === 'stale'
                  ? 'กำลังกรองแสดงเฉพาะห้องค้าง (คลิกเพื่อดูทั้งหมด)'
                  : `ว่าง ${telemetry.emptyCount} ห้อง · คลิกเพื่อคัดกรองตรวจสอบ`
                : 'ทุกห้องยังอัปเดตและใช้งานปกติ'}
            </div>
          </div>
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              telemetry.staleCount > 0
                ? 'bg-amber-100 text-amber-700'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <Clock className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* Top Played Games Breakdown */}
      {telemetry.topGames.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 shrink-0">
            <Flame className="w-3.5 h-3.5 text-amber-600" />
            <span>เกมยอดนิยมขณะนี้</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 md:justify-end">
            {telemetry.topGames.map((game) => {
              const isSelected = search.trim().toLowerCase() === game.plainTitle.toLowerCase();
              const sharePct = rooms.length > 0 ? Math.round((game.rooms / rooms.length) * 100) : 0;
              return (
                <button
                  key={game.slug}
                  type="button"
                  onClick={() => setSearch(isSelected ? '' : game.plainTitle)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span className="font-semibold truncate max-w-[140px]">{game.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {game.rooms} ห้อง · {game.players} คน ({sharePct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Rooms Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Top Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหารหัสห้อง 4 หลัก, ชื่อโฮสต์ หรือชื่อเกม..."
                className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900 transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as RoomSortBy)}
                aria-label="เรียงลำดับห้องเกม"
                className="px-2.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 focus:outline-none focus:border-slate-900 cursor-pointer"
              >
                <option value="recent">อัปเดตล่าสุด</option>
                <option value="players_desc">ผู้เล่นมากที่สุด</option>
                <option value="oldest">เปิดค้างนานที่สุด</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'lobby', label: 'รอในล็อบบี้' },
                  { id: 'playing', label: 'กำลังเล่น' },
                  {
                    id: 'stale',
                    label:
                      telemetry.staleCount > 0
                        ? `ห้องค้าง (${telemetry.staleCount})`
                        : 'ห้องค้าง',
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    statusFilter === tab.id
                      ? tab.id === 'stale'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-white text-slate-900 shadow-2xs'
                      : tab.id === 'stale' && telemetry.staleCount > 0
                        ? 'text-amber-800 hover:text-amber-950'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isSweeping}
              onClick={() => void handleSweepStaleRooms()}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isSweeping ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>กวาดล้างห้องหมดอายุ</span>
            </button>
          </div>
        </div>

        {/* 2-Step Confirmation Banner before Force Closing a Room */}
        <AnimatePresence>
          {confirmCloseRoom && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: SMOOTH_EASE }}
              className="px-5 py-3.5 bg-rose-50 border-b border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 text-xs text-rose-900 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  ยืนยันบังคับปิดห้อง{' '}
                  <strong className="font-mono font-bold">#{confirmCloseRoom.roomCode}</strong>{' '}
                  ของโฮสต์ <strong className="font-bold">{confirmCloseRoom.hostName}</strong>?
                  (ผู้เล่นในห้องจะถูกส่งกลับหน้าล็อบบี้หลักทันที)
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyRoomId === confirmCloseRoom.id}
                  onClick={() => setConfirmCloseRoom(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={busyRoomId === confirmCloseRoom.id}
                  onClick={() => void handleForceCloseRoom(confirmCloseRoom)}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {busyRoomId === confirmCloseRoom.id && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>ยืนยันปิดห้อง</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Rooms Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4 whitespace-nowrap">รหัสห้อง</th>
                <th className="py-2.5 px-4">เกม & ชื่อโต๊ะ</th>
                <th className="py-2.5 px-4 whitespace-nowrap">โฮสต์ผู้สร้างห้อง</th>
                <th className="py-2.5 px-4 whitespace-nowrap">ผู้เล่นในห้อง</th>
                <th className="py-2.5 px-4 whitespace-nowrap">สถานะ & อัปเดตล่าสุด</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">จัดการห้อง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="h-12">
                    <td className="px-4 py-2.5">
                      <div className="h-4 w-16 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="h-4 w-44 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="h-4 w-32 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="h-4 w-16 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="h-4 w-28 bg-slate-200 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="h-6 w-36 bg-slate-200 rounded animate-pulse ml-auto" />
                    </td>
                  </tr>
                ))
              ) : paginatedRooms.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center space-y-2">
                    <Gamepad2 className="w-7 h-7 text-slate-400 mx-auto" />
                    <div className="text-sm font-semibold text-slate-700">
                      {rooms.length === 0
                        ? 'ยังไม่มีห้องเกมที่เปิดเล่นอยู่ในขณะนี้'
                        : statusFilter === 'stale'
                          ? 'ไม่พบห้องที่ค้างนานหรือห้องว่างในขณะนี้'
                          : 'ไม่พบห้องเกมที่ตรงกับเงื่อนไขการค้นหา'}
                    </div>
                    {(search || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setStatusFilter('all');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        ล้างตัวกรองทั้งหมด
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedRooms.map((room) => {
                  const isLobby = room.status === 'lobby';
                  const isBusy = busyRoomId === room.id;
                  const gameLabel =
                    GAME_NAME_MAP[room.gameId || 'cheese-thief'] ||
                    room.gameId ||
                    'ชีสหนูอยู่ไหน';
                  const playerCount = Math.max(0, Number(room.playerCount) || 0);
                  const maxPlayers = Number(room.maxPlayers) || 8;
                  const hostTierLabel = room.hostTierName || 'Plus';
                  const idleMs = getRoomIdleMs(room, nowMs);
                  const stale = isRoomStale(room, nowMs);
                  const lastIso = room.updatedAt || room.createdAt;

                  return (
                    <tr
                      key={room.id}
                      className={
                        stale
                          ? 'bg-amber-50/45 hover:bg-amber-50/80 transition-colors'
                          : 'hover:bg-slate-50/80 transition-colors'
                      }
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                          #{room.roomCode}
                        </span>
                      </td>

                      <td className="py-3 px-4 min-w-0">
                        <div className="font-semibold text-slate-900 truncate max-w-xs">
                          {gameLabel}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs mt-0.5">
                          {room.roomName} · สร้างเมื่อ {formatRelativeTimeTh(room.createdAt, nowMs)}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">
                          {room.hostName || 'โฮสต์'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          แพ็กเกจโฮสต์: {hostTierLabel}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div
                          className={`inline-flex items-center gap-1.5 font-mono font-semibold tabular-nums ${
                            playerCount === 0 ? 'text-rose-700' : 'text-slate-800'
                          }`}
                        >
                          <Users
                            className={`w-3.5 h-3.5 ${
                              playerCount === 0 ? 'text-rose-500' : 'text-slate-400'
                            }`}
                          />
                          <span>
                            {playerCount} / {maxPlayers} คน
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2">
                            {isLobby ? (
                              <span className="text-emerald-700 font-semibold">รอในล็อบบี้</span>
                            ) : (
                              <span className="text-blue-700 font-semibold">
                                กำลังเล่น ({room.status})
                              </span>
                            )}
                            {stale && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-semibold">
                                {playerCount === 0
                                  ? 'ห้องว่าง'
                                  : `นิ่ง ${formatIdleDurationTh(idleMs)}`}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                            อัปเดต {formatRelativeTimeTh(lastIso, nowMs)}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {!isLobby && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleResetToLobby(room)}
                              title="รีเซ็ตห้องที่ค้างระหว่างเกมให้กลับสู่หน้าล็อบบี้"
                              className="px-2.5 py-1.5 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3 h-3" />
                              )}
                              <span>รีเซ็ตกลับล็อบบี้</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmCloseRoom(room)}
                            className="px-2.5 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>ปิดห้องเกม</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Client Pagination Footer */}
        {filteredAndSortedRooms.length > 0 && (
          <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
            <div className="font-mono tabular-nums">
              แสดง{' '}
              <span className="font-semibold text-slate-900">
                {pageRangeStart}–{pageRangeEnd}
              </span>{' '}
              จาก <span className="font-semibold text-slate-900">{filteredAndSortedRooms.length}</span>{' '}
              ห้อง
              {filteredAndSortedRooms.length !== rooms.length && (
                <span className="text-slate-500"> (ทั้งหมด {rooms.length} ห้อง)</span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>ก่อนหน้า</span>
              </button>
              <span className="px-2.5 py-1 font-mono tabular-nums text-slate-700">
                หน้า {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>ถัดไป</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
