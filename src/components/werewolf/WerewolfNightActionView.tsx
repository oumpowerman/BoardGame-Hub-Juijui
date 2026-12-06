import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, FastForward, Moon, Sparkles } from 'lucide-react';
import {
  FirestorePlayer,
  FirestoreRoom,
  getWerewolfStateFromRoom,
} from '../../firebase/tableService';
import {
  WEREWOLF_ROLE_META,
  WerewolfNightActionPayload,
} from '../../data/werewolfData';
import {
  computePassiveRoleIntel,
  getActiveNightStepRole,
} from '../../utils/werewolfEngine';

interface WerewolfNightActionViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  isBusy: boolean;
  onSubmitNightAction: (action: WerewolfNightActionPayload) => void;
  onForceSkipNightStep: () => void;
}

export const WerewolfNightActionView: React.FC<
  WerewolfNightActionViewProps
> = ({
  room,
  players,
  currentUid,
  isHost,
  isBusy,
  onSubmitNightAction,
  onForceSkipNightStep,
}) => {
  const ww = getWerewolfStateFromRoom(room, players.length);
  const mySeat = ww.seatRoles[currentUid];
  const activeRole = getActiveNightStepRole(ww);
  const activeMeta = activeRole ? WEREWOLF_ROLE_META[activeRole] : null;
  const isMyTurn = Boolean(
    activeRole && mySeat && mySeat.initialRole === activeRole
  );
  const intel = mySeat ? computePassiveRoleIntel(ww, currentUid) : null;
  const otherSeats = Object.values(ww.seatRoles).filter(
    (s) => s.playerId !== currentUid
  );

  const [seerMode, setSeerMode] = useState<'player' | 'centers'>('player');
  const [selectedCenterIndices, setSelectedCenterIndices] = useState<
    Array<0 | 1 | 2>
  >([]);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedCenterIndices([]);
    setSelectedPlayerIds([]);
    setSeerMode('player');
  }, [ww.nightStepIndex]);

  const toggleCenterPick = (slot: 0 | 1 | 2, maxPick: 1 | 2) => {
    setSelectedCenterIndices((prev) => {
      if (prev.includes(slot)) return prev.filter((x) => x !== slot);
      if (prev.length >= maxPick) return [...prev.slice(1), slot];
      return [...prev, slot];
    });
  };

  const togglePlayerPick = (uid: string, maxPick: 1 | 2) => {
    setSelectedPlayerIds((prev) => {
      if (prev.includes(uid)) return prev.filter((x) => x !== uid);
      if (prev.length >= maxPick) return [...prev.slice(1), uid];
      return [...prev, uid];
    });
  };

  return (
    <div className="max-w-lg mx-auto space-y-4">
      {/* Night Wake-Up Queue Strip */}
      <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-black text-indigo-300 inline-flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5" />
            <span>
              ค่ำคืนที่ 1 · ขั้นตอน{' '}
              {Math.min(ww.nightStepIndex + 1, ww.nightQueue.length)}/
              {ww.nightQueue.length}
            </span>
          </span>
          {isHost && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onForceSkipNightStep}
              className="text-amber-300 hover:text-amber-200 font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>ข้ามคิวนี้</span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {ww.nightQueue.map((roleId, idx) => {
            const meta = WEREWOLF_ROLE_META[roleId];
            const isCurrent = idx === ww.nightStepIndex;
            const isDone = idx < ww.nightStepIndex;
            return (
              <div
                key={roleId}
                className={`px-2 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'bg-indigo-500/25 border-indigo-400 text-white'
                    : isDone
                    ? 'bg-slate-800/70 border-slate-700 text-slate-400 line-through'
                    : 'bg-slate-950/70 border-slate-800 text-slate-500'
                }`}
              >
                <span>{meta.emoji}</span>
                <span>{meta.nameTh}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Role Action Console vs Anti-Peeking Sleep Screen */}
      {isMyTurn && activeRole && activeMeta && mySeat && intel ? (
        <motion.div
          key={`turn_${activeRole}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-5 rounded-3xl border-2 bg-gradient-to-br ${activeMeta.cardBgClass} ${activeMeta.cardBorderClass} space-y-4`}
        >
          <div className="flex items-center gap-3">
            <span className="text-3xl shrink-0">{activeMeta.emoji}</span>
            <div className="min-w-0">
              <p className="text-[11px] font-black text-indigo-300">
                ตาของคุณแล้ว! ลืมตาขึ้น
              </p>
              <h3 className="text-lg font-black text-white">
                {activeMeta.nameTh} ({activeMeta.nameEn})
              </h3>
            </div>
          </div>

          {mySeat.hasActedNight ? (
            <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/50 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 text-xs font-black">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>บันทึกภารกิจกลางคืนแล้ว</span>
              </div>
              <p className="text-sm font-bold text-white leading-relaxed">
                {mySeat.nightResultTh}
              </p>
              <p className="text-[11px] text-slate-300">
                จำข้อมูลนี้ไว้แล้วหลับตาลง ระบบกำลังขยับไปคิวถัดไป...
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-slate-200 leading-relaxed">
                {activeMeta.nightPromptTh}
              </p>

              {/* WEREWOLF */}
              {activeRole === 'werewolf' && (
                <div className="space-y-3">
                  {intel.fellowWerewolves.length > 0 ? (
                    <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/50 space-y-1.5">
                      <p className="text-xs font-bold text-rose-200">
                        พวกพ้องมนุษย์หมาป่าของคุณ:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {intel.fellowWerewolves.map((w) => (
                          <span
                            key={w.playerId}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/30 border border-rose-400/50 text-xs font-black text-white"
                          >
                            🐺 {w.playerName}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold text-amber-200">
                        คุณคือหมาป่าโดดเดี่ยว! เลือกแอบดูกองกลาง 1 ใบ:
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {ww.centerCards.map((c) => {
                          const picked = selectedCenterIndices.includes(c.slotIndex);
                          return (
                            <button
                              key={c.slotIndex}
                              type="button"
                              onClick={() => toggleCenterPick(c.slotIndex, 1)}
                              className={`min-h-[68px] p-2 rounded-xl border text-center cursor-pointer ${
                                picked
                                  ? 'bg-rose-500/30 border-rose-400 text-white'
                                  : 'bg-slate-950/70 border-slate-700 text-slate-300'
                              }`}
                            >
                              <div className="text-lg">🃏</div>
                              <div className="text-[11px] font-bold mt-0.5">
                                {c.labelTh}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={
                      isBusy ||
                      (intel.isLoneWolf && selectedCenterIndices.length !== 1)
                    }
                    onClick={() =>
                      intel.isLoneWolf
                        ? onSubmitNightAction({
                            type: 'werewolf_peek_center',
                            centerIndex: selectedCenterIndices[0],
                          })
                        : onSubmitNightAction({ type: 'acknowledge' })
                    }
                    className="w-full min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-black cursor-pointer disabled:opacity-40"
                  >
                    {intel.isLoneWolf
                      ? 'แอบดูการ์ดกองกลางที่เลือก'
                      : 'รับทราบ · หลับตาลง'}
                  </button>
                </div>
              )}

              {/* MINION */}
              {activeRole === 'minion' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-red-950/60 border border-red-500/50 space-y-1.5">
                    <p className="text-xs font-bold text-red-200">
                      {intel.allWerewolvesForMinion.length > 0
                        ? 'มนุษย์หมาป่าที่คุณต้องปกป้อง:'
                        : 'ไม่มีมนุษย์หมาป่าในวงเลย! (อยู่กองกลางทั้งหมด)'}
                    </p>
                    {intel.allWerewolvesForMinion.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {intel.allWerewolvesForMinion.map((w) => (
                          <span
                            key={w.playerId}
                            className="px-2.5 py-1 rounded-lg bg-red-500/30 border border-red-400/50 text-xs font-black text-white"
                          >
                            🐺 {w.playerName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onSubmitNightAction({ type: 'acknowledge' })}
                    className="w-full min-h-[46px] rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-black cursor-pointer disabled:opacity-40"
                  >
                    รับทราบ · หลับตาลง
                  </button>
                </div>
              )}

              {/* MASON */}
              {activeRole === 'mason' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-sky-950/60 border border-sky-500/50 space-y-1.5">
                    <p className="text-xs font-bold text-sky-200">
                      {intel.fellowMasons.length > 0
                        ? 'คู่หูช่างหินของคุณ:'
                        : 'ไม่พบช่างหินคนอื่น (ช่างหินอีกใบอยู่กองกลาง)'}
                    </p>
                    {intel.fellowMasons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {intel.fellowMasons.map((m) => (
                          <span
                            key={m.playerId}
                            className="px-2.5 py-1 rounded-lg bg-sky-500/30 border border-sky-400/50 text-xs font-black text-white"
                          >
                            🧱 {m.playerName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onSubmitNightAction({ type: 'acknowledge' })}
                    className="w-full min-h-[46px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-black cursor-pointer disabled:opacity-40"
                  >
                    รับทราบ · หลับตาลง
                  </button>
                </div>
              )}

              {/* SEER */}
              {activeRole === 'seer' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setSeerMode('player');
                        setSelectedCenterIndices([]);
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-black cursor-pointer ${
                        seerMode === 'player'
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-400'
                      }`}
                    >
                      ส่องผู้เล่น 1 คน
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSeerMode('centers');
                        setSelectedPlayerIds([]);
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-black cursor-pointer ${
                        seerMode === 'centers'
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-400'
                      }`}
                    >
                      ส่องกองกลาง 2 ใบ
                    </button>
                  </div>

                  {seerMode === 'player' ? (
                    <div className="grid grid-cols-2 gap-2">
                      {otherSeats.map((s) => {
                        const picked = selectedPlayerIds.includes(s.playerId);
                        return (
                          <button
                            key={s.playerId}
                            type="button"
                            onClick={() => togglePlayerPick(s.playerId, 1)}
                            className={`min-h-[48px] px-3 py-2 rounded-xl border text-left text-xs font-bold truncate cursor-pointer ${
                              picked
                                ? 'bg-violet-500/30 border-violet-400 text-white'
                                : 'bg-slate-950/70 border-slate-700 text-slate-300'
                            }`}
                          >
                            {s.playerName}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {ww.centerCards.map((c) => {
                        const picked = selectedCenterIndices.includes(c.slotIndex);
                        return (
                          <button
                            key={c.slotIndex}
                            type="button"
                            onClick={() => toggleCenterPick(c.slotIndex, 2)}
                            className={`min-h-[68px] p-2 rounded-xl border text-center cursor-pointer ${
                              picked
                                ? 'bg-violet-500/30 border-violet-400 text-white'
                                : 'bg-slate-950/70 border-slate-700 text-slate-300'
                            }`}
                          >
                            <div className="text-lg">🃏</div>
                            <div className="text-[11px] font-bold mt-0.5">
                              {c.labelTh}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={
                      isBusy ||
                      (seerMode === 'player'
                        ? selectedPlayerIds.length !== 1
                        : selectedCenterIndices.length !== 2)
                    }
                    onClick={() => {
                      if (seerMode === 'player') {
                        onSubmitNightAction({
                          type: 'seer_peek_player',
                          targetPlayerId: selectedPlayerIds[0],
                        });
                      } else {
                        const sorted = [...selectedCenterIndices].sort() as [
                          0 | 1 | 2,
                          0 | 1 | 2,
                        ];
                        onSubmitNightAction({
                          type: 'seer_peek_centers',
                          centerIndices: sorted,
                        });
                      }
                    }}
                    className="w-full min-h-[46px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-black cursor-pointer disabled:opacity-40"
                  >
                    ยืนยันการส่องการ์ด
                  </button>
                </div>
              )}

              {/* ROBBER */}
              {activeRole === 'robber' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {otherSeats.map((s) => {
                      const picked = selectedPlayerIds.includes(s.playerId);
                      return (
                        <button
                          key={s.playerId}
                          type="button"
                          onClick={() => togglePlayerPick(s.playerId, 1)}
                          className={`min-h-[48px] px-3 py-2 rounded-xl border text-left text-xs font-bold truncate cursor-pointer ${
                            picked
                              ? 'bg-indigo-500/30 border-indigo-400 text-white'
                              : 'bg-slate-950/70 border-slate-700 text-slate-300'
                          }`}
                        >
                          {s.playerName}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onSubmitNightAction({ type: 'robber_skip' })}
                      className="min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      ไม่สลับการ์ด
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || selectedPlayerIds.length !== 1}
                      onClick={() =>
                        onSubmitNightAction({
                          type: 'robber_swap',
                          targetPlayerId: selectedPlayerIds[0],
                        })
                      }
                      className="min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black cursor-pointer disabled:opacity-40"
                    >
                      ขโมย & ดูการ์ดใหม่
                    </button>
                  </div>
                </div>
              )}

              {/* TROUBLEMAKER */}
              {activeRole === 'troublemaker' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {otherSeats.map((s) => {
                      const picked = selectedPlayerIds.includes(s.playerId);
                      return (
                        <button
                          key={s.playerId}
                          type="button"
                          onClick={() => togglePlayerPick(s.playerId, 2)}
                          className={`min-h-[48px] px-3 py-2 rounded-xl border text-left text-xs font-bold truncate cursor-pointer ${
                            picked
                              ? 'bg-fuchsia-500/30 border-fuchsia-400 text-white'
                              : 'bg-slate-950/70 border-slate-700 text-slate-300'
                          }`}
                        >
                          {s.playerName}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onSubmitNightAction({ type: 'troublemaker_skip' })
                      }
                      className="min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      ไม่สลับใคร
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || selectedPlayerIds.length !== 2}
                      onClick={() =>
                        onSubmitNightAction({
                          type: 'troublemaker_swap',
                          targetAId: selectedPlayerIds[0],
                          targetBId: selectedPlayerIds[1],
                        })
                      }
                      className="min-h-[46px] rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs sm:text-sm font-black cursor-pointer disabled:opacity-40"
                    >
                      สลับ 2 คนนี้ ({selectedPlayerIds.length}/2)
                    </button>
                  </div>
                </div>
              )}

              {/* DRUNK */}
              {activeRole === 'drunk' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {ww.centerCards.map((c) => {
                      const picked = selectedCenterIndices.includes(c.slotIndex);
                      return (
                        <button
                          key={c.slotIndex}
                          type="button"
                          onClick={() => toggleCenterPick(c.slotIndex, 1)}
                          className={`min-h-[72px] p-2 rounded-xl border text-center cursor-pointer ${
                            picked
                              ? 'bg-amber-500/30 border-amber-400 text-white'
                              : 'bg-slate-950/70 border-slate-700 text-slate-300'
                          }`}
                        >
                          <div className="text-lg">🍺</div>
                          <div className="text-[11px] font-bold mt-0.5">
                            {c.labelTh}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={isBusy || selectedCenterIndices.length !== 1}
                    onClick={() =>
                      onSubmitNightAction({
                        type: 'drunk_swap_center',
                        centerIndex: selectedCenterIndices[0],
                      })
                    }
                    className="w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black cursor-pointer disabled:opacity-40"
                  >
                    สลับกับกองกลางใบนี้ (ไม่ดูหน้าไพ่)
                  </button>
                </div>
              )}

              {/* INSOMNIAC */}
              {activeRole === 'insomniac' && intel.insomniacCurrentRole && (
                <div className="space-y-3">
                  {(() => {
                    const finalMeta =
                      WEREWOLF_ROLE_META[intel.insomniacCurrentRole];
                    const changed =
                      intel.insomniacCurrentRole !== mySeat.initialRole;
                    return (
                      <div className="p-4 rounded-2xl bg-teal-950/60 border border-teal-400/50 space-y-2">
                        <p className="text-xs font-bold text-teal-200">
                          {changed
                            ? 'การ์ดของคุณถูกแอบสลับเมื่อคืนนี้!'
                            : 'การ์ดของคุณยังอยู่ครบไม่โดนสลับ:'}
                        </p>
                        <div className="flex items-center gap-3">
                          <span className="text-3xl">{finalMeta.emoji}</span>
                          <div>
                            <div className="text-base font-black text-white">
                              {finalMeta.nameTh}
                            </div>
                            <div className="text-[11px] text-teal-200/80">
                              {finalMeta.teamLabelTh}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onSubmitNightAction({ type: 'acknowledge' })}
                    className="w-full min-h-[46px] rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-black cursor-pointer disabled:opacity-40"
                  >
                    รับทราบ · รอรุ่งเช้า
                  </button>
                </div>
              )}
            </div>
          )}
        </motion.div>
      ) : (
        <div className="p-8 rounded-3xl bg-gradient-to-b from-[#0f1328] via-[#0b0e1e] to-[#080a16] border border-indigo-900/60 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-3xl">
            {activeMeta?.emoji || '🌙'}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-indigo-300">
              กรุณาหลับตาและคว่ำหน้าจอไว้
            </p>
            <h3 className="text-lg font-black text-white">
              {activeMeta
                ? `กำลังเรียก: ${activeMeta.nameTh}`
                : 'กำลังเข้าสู่รุ่งเช้า...'}
            </h3>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>ซ่อนข้อมูลส่วนตัวไว้เพื่อกันคนข้างๆ แอบมอง</span>
          </div>
        </div>
      )}
    </div>
  );
};
