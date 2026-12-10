import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FastForward,
  Moon,
  Users,
} from 'lucide-react';
import {
  FirestorePlayer,
  FirestoreRoom,
  getWerewolfStateFromRoom,
} from '../../firebase/tableService';
import { WEREWOLF_ROLE_META } from '../../data/werewolfData';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

interface WerewolfDealRolesViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  isBusy: boolean;
  onConfirmPeek: () => void;
  onForceStartNight: () => void;
}

export const WerewolfDealRolesView: React.FC<WerewolfDealRolesViewProps> = ({
  room,
  players,
  currentUid,
  isHost,
  isBusy,
  onConfirmPeek,
  onForceStartNight,
}) => {
  const ww = getWerewolfStateFromRoom(room, players.length);
  const mySeat = ww.seatRoles[currentUid];
  const seats = Object.values(ww.seatRoles);
  const readyCount = seats.filter((s) => s.hasPeekedDeal).length;
  const myMeta = mySeat ? WEREWOLF_ROLE_META[mySeat.initialRole] : null;

  const [isHoldingCard, setIsHoldingCard] = useState(false);
  const [toggleReveal, setToggleReveal] = useState(false);
  const isPeeking = isHoldingCard || toggleReveal;

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div className="p-4 sm:p-5 rounded-3xl bg-slate-900/95 border border-indigo-500/40 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-indigo-300 uppercase tracking-wide">
              รอบที่ {ww.roundNumber} · แจกการ์ดบทบาทลับ
            </p>
            <h2 className="text-lg font-black text-white mt-0.5">
              แอบดูบทบาทเริ่มต้นของคุณ
            </h2>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-xs font-black font-mono tabular-nums text-indigo-200 shrink-0">
            พร้อม {readyCount}/{seats.length}
          </span>
        </div>

        {mySeat && myMeta ? (
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              onPointerDown={() => setIsHoldingCard(true)}
              onPointerUp={() => setIsHoldingCard(false)}
              onPointerLeave={() => setIsHoldingCard(false)}
              onPointerCancel={() => setIsHoldingCard(false)}
              className={`w-full min-h-[210px] p-5 rounded-2xl border-2 text-left select-none cursor-pointer bg-gradient-to-br ${
                isPeeking
                  ? `${myMeta.cardBgClass} ${myMeta.cardBorderClass}`
                  : 'from-slate-900 via-indigo-950/90 to-slate-950 border-indigo-500/40'
              }`}
            >
              {isPeeking ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-black ${myMeta.badgeClass}`}
                    >
                      {myMeta.teamLabelTh}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {myMeta.nightOrder !== null
                        ? `คิวตื่น #${myMeta.nightOrder}`
                        : 'หลับตลอดคืน'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-4xl shrink-0" aria-hidden="true">
                      {myMeta.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xl font-black text-white">
                        {myMeta.nameTh}
                      </div>
                      <div className="text-xs font-semibold text-indigo-200/80">
                        {myMeta.nameEn}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {myMeta.shortAbilityTh}
                  </p>
                </div>
              ) : (
                <div className="h-full min-h-[168px] flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-300">
                    <Eye className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-black text-white">
                    กดค้างไว้เพื่อแอบดูการ์ดของคุณ
                  </div>
                  <p className="text-[11px] text-slate-400">
                    ปล่อยมือเพื่อซ่อนการ์ดทันที กันคนข้างๆ แอบมอง
                  </p>
                </div>
              )}
            </motion.button>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setToggleReveal((v) => !v)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {toggleReveal ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>ซ่อนการ์ด</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>เปิดค้างไว้</span>
                  </>
                )}
              </button>

              {mySeat.hasPeekedDeal ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>พร้อมหลับตาแล้ว รอเพื่อน...</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setToggleReveal(false);
                    onConfirmPeek();
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Moon className="w-4 h-4" />
                  <span>พร้อมเข้าสู่ค่ำคืน</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-400 text-center py-6">
            กำลังรับชมรอบนี้ในฐานะผู้สังเกตการณ์...
          </p>
        )}

        <div className="pt-3 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>สถานะผู้เล่นในหมู่บ้าน</span>
            </span>
            {isHost && readyCount < seats.length && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onForceStartNight}
                className="text-[11px] font-bold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>เริ่มกลางคืนเลย</span>
              </button>
            )}
          </div>
          <WaitingPlayersNotice
            theme="dark"
            waitingPlayers={seats
              .filter((s) => !s.hasPeekedDeal)
              .map((s) => ({ id: s.playerId, name: s.playerName }))}
            totalCount={seats.length}
            completedCount={readyCount}
            completedLabel="พร้อมหลับตาแล้ว"
            waitingLabel="เหลือยังไม่กดพร้อม"
            allReadyLabel="ทุกคนพร้อมหลับตาครบแล้ว กำลังเข้าสู่ค่ำคืน..."
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {seats.map((s) => (
              <div
                key={s.playerId}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-1.5 min-w-0 ${
                  s.hasPeekedDeal
                    ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400'
                }`}
              >
                <span className="truncate">{s.playerName}</span>
                <span className="shrink-0">{s.hasPeekedDeal ? '✓' : '…'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
