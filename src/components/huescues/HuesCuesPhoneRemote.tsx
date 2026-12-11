import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Tablet,
  CheckCircle2,
  Sparkles,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  HUES_CUES_TILE_MAP,
  COL_LETTERS,
  COLS_COUNT,
  ROWS_COUNT,
  getContrastingTextColor,
} from '../../data/huesCuesColors';
import { HuesCuesGuessEntry } from '../../firebase/table/types';

export interface HuesCuesPhoneRemoteProps {
  onSelectTile: (
    tileId: string,
    targetPlayerUid?: string,
    source?: 'phone' | 'ipad'
  ) => void | Promise<void>;
  myUid: string;
  myCurrentGuess?: HuesCuesGuessEntry;
  mySelectedTileId?: string;
  secretTileId?: string;
  showSecret: boolean;
  isClueGiver: boolean;
  canInteract: boolean;
}

const SYNC_DEBOUNCE_MS = 320;

export const HuesCuesPhoneRemote: React.FC<HuesCuesPhoneRemoteProps> = ({
  onSelectTile,
  myUid,
  myCurrentGuess,
  mySelectedTileId,
  secretTileId,
  showSecret,
  isClueGiver,
  canInteract,
}) => {
  // Optimistic local state + 320ms debounced atomic Firestore sync (0ms UI latency)
  const [localTileId, setLocalTileId] = useState<string>(
    mySelectedTileId || 'K12'
  );
  const [syncStatus, setSyncStatus] = useState<
    'idle' | 'syncing' | 'synced' | 'error'
  >(mySelectedTileId ? 'synced' : 'idle');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingTileRef = useRef<string | null>(null);
  const latestSyncSeqRef = useRef<number>(0);

  // Sync server tile position into local state only when no local nudge is in flight
  useEffect(() => {
    if (!pendingTileRef.current && mySelectedTileId) {
      setLocalTileId(mySelectedTileId);
      setSyncStatus('synced');
    } else if (!pendingTileRef.current && !mySelectedTileId) {
      setSyncStatus('idle');
    }
  }, [mySelectedTileId]);

  const commitTileToServer = useCallback(
    async (tileId: string) => {
      const seq = ++latestSyncSeqRef.current;
      try {
        await Promise.resolve(onSelectTile(tileId, myUid, 'phone'));
        if (seq === latestSyncSeqRef.current) {
          pendingTileRef.current = null;
          setSyncStatus('synced');
        }
      } catch {
        if (seq === latestSyncSeqRef.current) {
          pendingTileRef.current = null;
          setSyncStatus('error');
        }
      }
    },
    [myUid, onSelectTile]
  );

  // Flush any pending debounced tile before unmount so the last tap is never lost
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (pendingTileRef.current) {
        const finalTile = pendingTileRef.current;
        pendingTileRef.current = null;
        void Promise.resolve(onSelectTile(finalTile, myUid, 'phone'));
      }
    };
  }, [myUid, onSelectTile]);

  const scheduleNudge = useCallback(
    (nextId: string) => {
      setLocalTileId(nextId);
      pendingTileRef.current = nextId;
      setSyncStatus('syncing');

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        void commitTileToServer(nextId);
      }, SYNC_DEBOUNCE_MS);
    },
    [commitTileToServer]
  );

  const handleNudge = (dCol: number, dRow: number) => {
    if (!canInteract || isClueGiver) return;
    const baseTile =
      HUES_CUES_TILE_MAP[localTileId] ||
      (mySelectedTileId ? HUES_CUES_TILE_MAP[mySelectedTileId] : undefined) ||
      HUES_CUES_TILE_MAP['K12'];
    if (!baseTile) return;
    const nextCol = Math.max(0, Math.min(COLS_COUNT - 1, baseTile.col + dCol));
    const nextRow = Math.max(0, Math.min(ROWS_COUNT - 1, baseTile.row + dRow));
    const nextId = `${COL_LETTERS[nextCol]}${nextRow + 1}`;
    scheduleNudge(nextId);
  };

  const handleCoordChange = (newColLetter: string, newRowNum: number) => {
    if (!canInteract || isClueGiver) return;
    const nextId = `${newColLetter}${newRowNum}`;
    if (HUES_CUES_TILE_MAP[nextId]) {
      scheduleNudge(nextId);
    }
  };

  const activePhoneTileObj =
    HUES_CUES_TILE_MAP[localTileId] ||
    (mySelectedTileId ? HUES_CUES_TILE_MAP[mySelectedTileId] : undefined);

  return (
    <div className="w-full bg-white/95 backdrop-blur-md rounded-3xl p-4 sm:p-6 shadow-xl border border-amber-200/90 space-y-4">
      {/* Banner prompting user to look up at iPad */}
      <div className="p-3.5 bg-gradient-to-r from-amber-50 via-pink-50 to-amber-50 border border-amber-200/80 rounded-2xl flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-pink-500 text-white flex items-center justify-center shrink-0 shadow-sm">
          <Tablet className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 font-display flex items-center gap-1.5">
            <span>มองกระดานสีที่จอ iPad กลางโต๊ะ</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-600 leading-snug">
            {isClueGiver
              ? 'คุณคือผู้ให้คำใบ้ — มองกระดานกลางแล้วใบ้คำให้เพื่อนทาย'
              : 'เลือกพิกัดหรือใช้ปุ่มลูกศรด้านล่าง เพื่อเลื่อนหมากของคุณบนจอ iPad'}
          </p>
        </div>
      </div>

      {/* Clue Giver Guidance Card */}
      {isClueGiver ? (
        <div className="p-5 bg-amber-50/70 border-2 border-dashed border-amber-300 rounded-3xl text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-200 text-amber-900 flex items-center justify-center mx-auto text-xl shadow-xs">
            👑
          </div>
          <h4 className="text-sm font-extrabold text-amber-950 font-display">
            รอบนี้คุณคือผู้ให้คำใบ้
          </h4>
          <p className="text-xs text-amber-800 leading-relaxed max-w-sm mx-auto">
            มองหาช่องสีเป้าหมายลับของคุณบนกระดาน iPad กลางโต๊ะ
            แล้วพิมพ์หรือพูดคำใบ้ในช่องด้านล่างเพื่อให้เพื่อนเริ่มทายสี
          </p>
        </div>
      ) : (
        /* Guesser Phone Controller Remote */
        <div className="space-y-4">
          {/* Selected Coordinate & Color Display Card */}
          <div className="p-4 bg-gradient-to-br from-slate-50 via-white to-amber-50/40 border border-amber-200 rounded-2xl flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-1.5 rounded-2xl bg-white border border-stone-200 shadow-xs shrink-0">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center font-mono text-sm font-black tabular-nums"
                  style={{
                    backgroundColor: activePhoneTileObj
                      ? activePhoneTileObj.hex
                      : '#E2E8F0',
                    color: activePhoneTileObj
                      ? getContrastingTextColor(activePhoneTileObj.hex)
                      : '#334155',
                  }}
                >
                  {localTileId || '—'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  ตำแหน่งหมากของคุณ
                </div>
                <div className="text-base sm:text-lg font-black text-slate-900 font-mono flex items-center gap-2 tabular-nums">
                  <span>
                    {localTileId ? `พิกัด ${localTileId}` : 'ยังไม่ได้วางหมาก'}
                  </span>
                  {localTileId && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  )}
                </div>
                <div className="text-[11px] text-slate-500 font-medium">
                  {syncStatus === 'syncing' ? (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      <span>กำลังซิงค์ตำแหน่งไป iPad...</span>
                    </span>
                  ) : syncStatus === 'error' ? (
                    <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>ซิงค์ไม่สำเร็จ · แตะเลือกอีกครั้ง</span>
                    </span>
                  ) : myCurrentGuess?.updatedBy === 'ipad' ? (
                    <span className="text-pink-700 font-bold">
                      ปรับตำแหน่งจากจอ iPad
                    </span>
                  ) : syncStatus === 'synced' || mySelectedTileId ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>ซิงค์แสดงบน iPad แล้ว</span>
                    </span>
                  ) : (
                    <span>กดเลือกพิกัดหรือลูกศรเพื่อวางหมาก</span>
                  )}
                </div>
              </div>
            </div>

            {showSecret && secretTileId && (
              <div className="text-right shrink-0">
                <div className="text-[10px] font-bold text-rose-600 font-mono">
                  เฉลยสีจริง
                </div>
                <div className="font-mono text-sm font-black text-rose-700 px-2 py-0.5 bg-rose-50 border border-rose-300 rounded-lg tabular-nums">
                  {secretTileId}
                </div>
              </div>
            )}
          </div>

          {/* Coordinate Pickers: Column A-T & Row 1-24 */}
          <div className="p-4 bg-amber-50/70 border border-amber-200/90 rounded-2xl space-y-3">
            <div className="text-xs font-extrabold text-amber-950 flex items-center justify-between">
              <span>เลือกพิกัดโดยตรง (คอลัมน์ A–T / แถว 1–24):</span>
              <span className="text-[11px] font-mono text-amber-700">
                A1 — T24
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  คอลัมน์ (ตัวอักษร):
                </label>
                <select
                  aria-label="เลือกตัวอักษรคอลัมน์"
                  disabled={!canInteract}
                  value={
                    activePhoneTileObj
                      ? COL_LETTERS[activePhoneTileObj.col]
                      : 'K'
                  }
                  onChange={(e) =>
                    handleCoordChange(
                      e.target.value,
                      activePhoneTileObj ? activePhoneTileObj.row + 1 : 12
                    )
                  }
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
                >
                  {COL_LETTERS.map((letter) => (
                    <option key={letter} value={letter}>
                      คอลัมน์ {letter}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  แถว (ตัวเลข):
                </label>
                <select
                  aria-label="เลือกแถวตัวเลข"
                  disabled={!canInteract}
                  value={activePhoneTileObj ? activePhoneTileObj.row + 1 : 12}
                  onChange={(e) =>
                    handleCoordChange(
                      activePhoneTileObj
                        ? COL_LETTERS[activePhoneTileObj.col]
                        : 'K',
                      Number(e.target.value)
                    )
                  }
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
                >
                  {Array.from({ length: ROWS_COUNT }, (_, i) => i + 1).map(
                    (num) => (
                      <option key={num} value={num}>
                        แถว {num}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Directional Nudge Pad (Up / Down / Left / Right) */}
          <div className="p-4 bg-white border border-amber-200 rounded-2xl space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-800">
                ปุ่มเลื่อนหมากทีละช่อง (มองจอ iPad แล้วกดเลื่อนได้เลย):
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                ▲ ▼ ◄ ►
              </span>
            </div>

            <div className="flex flex-col items-center justify-center gap-1.5 py-1">
              <button
                type="button"
                disabled={!canInteract}
                onClick={() => handleNudge(0, -1)}
                className="w-16 h-11 bg-amber-100 hover:bg-amber-200 active:scale-95 disabled:opacity-40 border border-amber-300 rounded-xl text-amber-950 flex items-center justify-center font-bold shadow-2xs cursor-pointer transition-all"
                title="เลื่อนขึ้น 1 แถว"
              >
                <ArrowUp className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canInteract}
                  onClick={() => handleNudge(-1, 0)}
                  className="w-16 h-11 bg-amber-100 hover:bg-amber-200 active:scale-95 disabled:opacity-40 border border-amber-300 rounded-xl text-amber-950 flex items-center justify-center font-bold shadow-2xs cursor-pointer transition-all"
                  title="เลื่อนซ้าย 1 คอลัมน์"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                <div className="w-16 h-11 bg-slate-900 text-white rounded-xl flex items-center justify-center font-mono font-black text-xs shadow-2xs transition-all tabular-nums">
                  {localTileId || '—'}
                </div>

                <button
                  type="button"
                  disabled={!canInteract}
                  onClick={() => handleNudge(1, 0)}
                  className="w-16 h-11 bg-amber-100 hover:bg-amber-200 active:scale-95 disabled:opacity-40 border border-amber-300 rounded-xl text-amber-950 flex items-center justify-center font-bold shadow-2xs cursor-pointer transition-all"
                  title="เลื่อนขวา 1 คอลัมน์"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!canInteract}
                onClick={() => handleNudge(0, 1)}
                className="w-16 h-11 bg-amber-100 hover:bg-amber-200 active:scale-95 disabled:opacity-40 border border-amber-300 rounded-xl text-amber-950 flex items-center justify-center font-bold shadow-2xs cursor-pointer transition-all"
                title="เลื่อนลง 1 แถว"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
