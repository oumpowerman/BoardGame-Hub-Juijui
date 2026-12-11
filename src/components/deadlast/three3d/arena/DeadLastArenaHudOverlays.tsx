import React from 'react';
import { Crosshair, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  DEAD_LAST_DEFAULT_TARGET_SCORE,
  DEAD_LAST_SHOWDOWN_CARDS,
  getDeadLastColorMeta,
} from '../../../../data/deadLastData';
import { FirestorePlayer, FirestoreRoom } from '../../../../firebase/tableService';

interface DeadLastArenaHudOverlaysProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  inspectedPlayerId: string | null;
  topRightOffset: boolean;
  onZoomBy: (delta: number) => void;
  onResetCamera: () => void;
  onClearInspectedPlayer: () => void;
}

export const DeadLastArenaHudOverlays: React.FC<
  DeadLastArenaHudOverlaysProps
> = ({
  room,
  players,
  inspectedPlayerId,
  topRightOffset,
  onZoomBy,
  onResetCamera,
  onClearInspectedPlayer,
}) => {
  const inspectedPlayer = inspectedPlayerId
    ? players.find((p) => p.id === inspectedPlayerId) || null
    : null;
  const inspectedColor = inspectedPlayer
    ? getDeadLastColorMeta(inspectedPlayer.dlColorId)
    : null;
  const inspectedScore = inspectedPlayer
    ? room.dlScores?.[inspectedPlayer.id] ?? 0
    : 0;
  const inspectedAlive = inspectedPlayer
    ? (room.dlAliveIds || []).includes(inspectedPlayer.id)
    : false;
  const inspectedVotedRaw =
    inspectedPlayer &&
    (room.status === 'dl_vote_reveal' || room.status === 'dl_ambush_revenge')
      ? room.dlLastVoteResult?.votes?.[inspectedPlayer.id]
      : null;
  const inspectedTargetPlayer =
    inspectedVotedRaw && inspectedVotedRaw !== 'AMBUSH'
      ? players.find((p) => p.id === inspectedVotedRaw)
      : null;

  return (
    <>
      {/* Camera Orbit / Zoom / Reset Toolbar (Solid surface, zero backdrop-blur over WebGL) */}
      <div
        className={`absolute right-2.5 z-10 flex flex-col items-end gap-1.5 ${
          topRightOffset ? 'top-14' : 'top-2.5'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onZoomBy(-1.1)}
            aria-label="ซูมเข้าโต๊ะ 3D"
            title="ซูมเข้าโต๊ะ 3D"
            className="flex h-10 w-10 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-400/45 bg-[#0d0a14]/94 text-amber-200 shadow-lg hover:bg-zinc-900"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onZoomBy(1.1)}
            aria-label="ซูมออกโต๊ะ 3D"
            title="ซูมออกโต๊ะ 3D"
            className="flex h-10 w-10 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-400/45 bg-[#0d0a14]/94 text-amber-200 shadow-lg hover:bg-zinc-900"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onClearInspectedPlayer();
              onResetCamera();
            }}
            aria-label="รีเซ็ตมุมกล้องโต๊ะ 3D"
            title="รีเซ็ตมุมกล้อง"
            className="flex h-10 sm:h-9 cursor-pointer items-center gap-1 rounded-xl border border-amber-400/60 bg-[#0d0a14]/94 px-2.5 text-xs font-black text-amber-300 shadow-lg hover:bg-zinc-900 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">รีเซ็ตกล้อง</span>
          </button>
        </div>

        <div className="pointer-events-none hidden sm:block rounded-lg border border-amber-500/35 bg-[#0d0a14]/92 px-2.5 py-0.5 text-[10px] font-bold text-amber-200/90 shadow">
          🧊 ลากหมุน 360° · ถ่างนิ้วซูม · แตะแท่นผู้เล่นเพื่อส่องดู
        </div>
      </div>

      {/* Tap-to-Inspect 3D Seat Floating Card (Bottom-Center, zero collision with corners) */}
      {inspectedPlayer && inspectedColor && (() => {
        const showAmbush = inspectedVotedRaw === 'AMBUSH';
        const showVoteTarget = Boolean(inspectedTargetPlayer);
        const showRevealedShowdown =
          Boolean(inspectedPlayer.dlShowdownChoice) &&
          room.status === 'dl_round_end';
        const showLockedShowdown =
          Boolean(inspectedPlayer.dlShowdownChoice) &&
          room.status === 'dl_showdown';
        const hasDetailStrip =
          showAmbush ||
          showVoteTarget ||
          showRevealedShowdown ||
          showLockedShowdown;

        return (
          <div
            className={`absolute bottom-12 left-1/2 z-20 w-[min(24rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-2xl border p-3 shadow-2xl ${
              inspectedAlive
                ? 'border-amber-400/60 bg-[#0d0a14]/96'
                : 'border-zinc-700 bg-[#101015]/96'
            }`}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base font-black shadow ${
                    inspectedAlive
                      ? `${inspectedColor.bgClass} ${inspectedColor.badgeTextClass}`
                      : 'bg-zinc-800 text-zinc-500 grayscale'
                  }`}
                >
                  {inspectedColor.symbol}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`truncate text-sm font-black ${
                        inspectedAlive ? 'text-white' : 'text-zinc-300'
                      }`}
                    >
                      {inspectedPlayer.name}
                    </span>
                    {!inspectedAlive && (
                      <span className="shrink-0 rounded border border-rose-500/70 bg-rose-950/90 px-1.5 py-0.5 text-[10px] font-black text-rose-200 uppercase">
                        OUT
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-amber-300 whitespace-nowrap">
                      · {inspectedColor.nameTh}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-zinc-300 tabular-nums">
                    ทองสะสม {inspectedScore} /{' '}
                    {room.dlTargetScore || DEAD_LAST_DEFAULT_TARGET_SCORE}★ ·{' '}
                    {inspectedAlive ? 'รอดชีวิตในรอบนี้' : 'ตกรอบนี้แล้ว'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClearInspectedPlayer}
                aria-label="ปิดหน้าต่างส่องผู้เล่น"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {hasDetailStrip && (
              <div className="mt-2 flex items-center justify-between rounded-xl border border-amber-500/30 bg-zinc-900/90 px-3 py-1.5 text-xs">
                {showAmbush ? (
                  <span className="font-black text-purple-300">
                    ⚡ เปิดการ์ด AMBUSH ซุ่มโจมตี!
                  </span>
                ) : showVoteTarget && inspectedTargetPlayer ? (
                  <span className="inline-flex items-center gap-1.5 font-black text-rose-300">
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>เล็งเป้าโหวต: {inspectedTargetPlayer.name}</span>
                  </span>
                ) : showRevealedShowdown && inspectedPlayer.dlShowdownChoice ? (
                  <span className="font-black text-amber-200">
                    ไพ่ดวล:{' '}
                    {
                      DEAD_LAST_SHOWDOWN_CARDS[inspectedPlayer.dlShowdownChoice]
                        .emoji
                    }{' '}
                    {
                      DEAD_LAST_SHOWDOWN_CARDS[inspectedPlayer.dlShowdownChoice]
                        .nameTh
                    }
                  </span>
                ) : showLockedShowdown ? (
                  <span className="font-black text-emerald-300">
                    🔒 ล็อกไพ่วัดใจเรียบร้อยแล้ว (รอเปิดพร้อมกัน)
                  </span>
                ) : null}
              </div>
            )}
          </div>
        );
      })()}
    </>
  );
};
