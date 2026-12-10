import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Gamepad2,
  Loader2,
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

interface SuperAdminActiveRoomsTabProps {
  notify: (type: 'success' | 'error', text: string) => void;
  onActiveRoomCountChange?: (count: number) => void;
}

type RoomStatusFilter = 'all' | 'lobby' | 'playing';

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const GAME_NAME_MAP: Record<string, string> = Object.fromEntries(
  GAME_REGISTRY.map((g) => [g.slug, `${g.emoji} ${g.navTitle}`])
);

function formatRelativeTimeTh(iso?: string): string {
  if (!iso) return 'เมื่อสักครู่';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec} วินาทีที่แล้ว`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr} ชั่วโมงที่แล้ว`;
}

export const SuperAdminActiveRoomsTab: React.FC<SuperAdminActiveRoomsTabProps> = ({
  notify,
  onActiveRoomCountChange,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [rooms, setRooms] = useState<FirestoreRoom[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<RoomStatusFilter>('all');
  const [busyRoomId, setBusyRoomId] = useState<string | null>(null);
  const [isSweeping, setIsSweeping] = useState<boolean>(false);
  const [confirmCloseRoom, setConfirmCloseRoom] = useState<FirestoreRoom | null>(null);

  useEffect(() => {
    setIsLoading(true);
    const unsub = listenToActiveRooms((liveRooms) => {
      setRooms(liveRooms);
      setIsLoading(false);
      onActiveRoomCountChange?.(liveRooms.length);
    });
    return () => unsub();
  }, [onActiveRoomCountChange]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      const isLobby = r.status === 'lobby';
      if (statusFilter === 'lobby' && !isLobby) return false;
      if (statusFilter === 'playing' && isLobby) return false;
      if (!q) return true;
      const gameLabel = (GAME_NAME_MAP[r.gameId || 'cheese-thief'] || r.gameId || '').toLowerCase();
      return (
        (r.roomCode || '').toLowerCase().includes(q) ||
        (r.roomName || '').toLowerCase().includes(q) ||
        (r.hostName || '').toLowerCase().includes(q) ||
        gameLabel.includes(q)
      );
    });
  }, [rooms, search, statusFilter]);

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
      for (const emptyRoom of emptyRooms) {
        await deleteTableRoom(emptyRoom.id);
      }
      notify(
        'success',
        emptyRooms.length > 0
          ? `กวาดล้างห้องหมดอายุและห้องว่าง ${emptyRooms.length} ห้องเรียบร้อยแล้ว`
          : 'ตรวจสอบและกวาดล้างห้องที่หมดอายุเรียบร้อยแล้ว'
      );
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
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
    >
      {/* Top Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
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

          <span className="hidden xl:inline text-xs text-slate-500 whitespace-nowrap shrink-0">
            กำลังเปิดอยู่{' '}
            <AnimatedCounter
              value={rooms.length}
              durationMs={400}
              className="font-semibold text-slate-900"
            />{' '}
            ห้อง
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'lobby', label: 'รอในล็อบบี้' },
                { id: 'playing', label: 'กำลังเล่นในรอบ' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-2xs'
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
              <th className="py-2.5 px-4 whitespace-nowrap">สถานะ</th>
              <th className="py-2.5 px-4 text-right whitespace-nowrap">จัดการห้อง</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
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
                    <div className="h-4 w-24 bg-slate-200 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="h-6 w-36 bg-slate-200 rounded animate-pulse ml-auto" />
                  </td>
                </tr>
              ))
            ) : filteredRooms.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 px-4 text-center space-y-2">
                  <Gamepad2 className="w-7 h-7 text-slate-400 mx-auto" />
                  <div className="text-sm font-semibold text-slate-700">
                    {rooms.length === 0
                      ? 'ยังไม่มีห้องเกมที่เปิดเล่นอยู่ในขณะนี้'
                      : 'ไม่พบห้องเกมที่ตรงกับคำค้นหา'}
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
                      ล้างตัวกรอง
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              filteredRooms.map((room) => {
                const isLobby = room.status === 'lobby';
                const isBusy = busyRoomId === room.id;
                const gameLabel =
                  GAME_NAME_MAP[room.gameId || 'cheese-thief'] ||
                  room.gameId ||
                  'ชีสหนูอยู่ไหน';
                const playerCount = Number(room.playerCount) || 1;
                const maxPlayers = Number(room.maxPlayers) || 8;
                const hostTierLabel = room.hostTierName || 'Plus';

                return (
                  <tr
                    key={room.id}
                    className="hover:bg-slate-50/80 transition-colors"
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
                        {room.roomName} · สร้างเมื่อ {formatRelativeTimeTh(room.createdAt)}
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
                      <div className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-800 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {playerCount} / {maxPlayers} คน
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      {isLobby ? (
                        <span className="text-emerald-700 font-semibold">
                          รอในล็อบบี้
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold">
                          กำลังเล่น ({room.status})
                        </span>
                      )}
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
    </motion.div>
  );
};
