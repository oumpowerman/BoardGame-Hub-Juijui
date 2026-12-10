import React from 'react';
import {
  Clock,
  FastForward,
  Hand,
  Play,
  QrCode,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';
import {
  CheeseThiefFamilyInterrogationBox,
  CheeseThiefFamilyPenaltyCard,
  CheeseThiefNightDecoyRhythmBar,
} from '../CheeseThiefFamilyAndCutscenes';
import {
  ProjectedHourLabel,
  ProjectedSeatLabel,
} from './cheeseThiefArenaHelpers';
import { WaitingPlayersNotice } from '../../common/WaitingPlayersNotice';

interface CheeseThiefIpad3DHudProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  roundNumber: number;
  currentHour: number;
  debateSecondsLeft: number;
  cheesePlateState: 'safe' | 'stealing_now' | 'stolen_gone';
  qrImageUrl: string;
  isLoading: boolean;
  hourLabels: ProjectedHourLabel[];
  seatLabels: ProjectedSeatLabel[];
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onGrabCheese: () => void;
  onPlayAgain: () => void;
  onOpenScoreModal: () => void;
  onForceAdvancePhase?: () => void;
}

export const CheeseThiefIpad3DHud: React.FC<CheeseThiefIpad3DHudProps> = ({
  room,
  players,
  roundNumber,
  currentHour,
  debateSecondsLeft,
  cheesePlateState,
  qrImageUrl,
  isLoading,
  hourLabels,
  seatLabels,
  onStartGame,
  onOpenShareModal,
  onGrabCheese,
  onPlayAgain,
  onOpenScoreModal,
  onForceAdvancePhase,
}) => {
  return (
    <>
      {/* Projected 1-6 AM Clock Peg Labels */}
      {hourLabels.map((h) =>
        h.visible ? (
          <div
            key={`ipad3d_hour_${h.hour}`}
            style={{ left: `${h.xPct}%`, top: `${h.yPct}%` }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10 rounded-lg px-1.5 py-0.5 font-mono text-[10px] font-black transition-transform ${
              h.active
                ? 'bg-amber-400 text-amber-950 scale-115 shadow-lg'
                : 'bg-stone-950/75 text-amber-200/90 border border-amber-400/35'
            }`}
          >
            ตี {h.hour}
          </div>
        ) : null
      )}

      {/* Projected Semantic DOM Seat Plates over each 3D Mouse Figurine */}
      {seatLabels.map((s) =>
        s.visible ? (
          <div
            key={`ipad3d_seat_${s.id}`}
            style={{ left: `${s.xPct}%`, top: `${s.yPct}%` }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-full z-10 max-w-[165px] rounded-xl border px-2.5 py-1.5 shadow-xl ${
              s.isAccused
                ? 'border-rose-400 bg-rose-950/92 text-rose-50 ring-2 ring-rose-400/60'
                : 'border-amber-400/45 bg-stone-950/88 text-white'
            }`}
          >
            {(room.status === 'voting' || room.status === 'game_over') &&
              s.votesOnMe > 0 && (
                <span className="absolute -top-2.5 -right-2 rounded-full border border-rose-200 bg-rose-600 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
                  {s.votesOnMe} โหวต
                </span>
              )}
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-black">{s.name}</span>
              <span className="font-mono text-[10px] font-black text-amber-300 shrink-0 tabular-nums">
                ★{s.score}
                {room.status === 'game_over' && s.roundPts > 0
                  ? ` (+${s.roundPts})`
                  : ''}
              </span>
            </div>
            {s.roleBadge ? (
              <div className="mt-0.5 text-[10px] font-black text-amber-200 truncate">
                {s.roleBadge}
              </div>
            ) : (
              <div className="mt-0.5 text-[10px] font-semibold text-amber-100/80 truncate">
                {s.statusText}
              </div>
            )}
          </div>
        ) : null
      )}

      {/* Compact Non-Blocking Bottom Action Dock (keeps 3D Table Centerpiece Unobstructed) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
        <div className="pointer-events-auto w-full max-w-2xl">
          {room.status === 'lobby' && (
            <div className="rounded-2xl border-2 border-amber-400/60 bg-[#120d1d]/92 p-3.5 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {qrImageUrl && (
                  <div className="shrink-0 rounded-xl bg-white p-1.5 shadow">
                    <img
                      src={qrImageUrl}
                      alt="QR เข้าโต๊ะชีสหนูอยู่ไหน"
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 object-contain"
                    />
                  </div>
                )}
                <div className="text-left space-y-0.5">
                  <div className="text-xs font-black text-amber-300">
                    โต๊ะไม้ 3D iPad · #{room.roomCode} ({players.length}/8 คน)
                  </div>
                  <div className="text-sm font-black text-white">
                    สแกน QR ด้วยมือถือเพื่อนร่วมโต๊ะ แล้วกดเริ่มเกมได้เลย
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onStartGame}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>เริ่มรอบที่ {roundNumber}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenShareModal}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/15"
                >
                  <QrCode className="h-4 w-4" />
                  <span>ขยาย QR</span>
                </button>
              </div>
            </div>
          )}

          {(room.status === 'role_deal' || room.status === 'dice_roll') && (
            <div className="rounded-2xl border-2 border-amber-400/55 bg-[#120d1d]/92 px-4 py-3 shadow-2xl space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-left">
                  <div className="text-[11px] font-black text-amber-300">
                    {room.status === 'role_deal'
                      ? 'STEP 2 · แอบดูการ์ดบทบาทในมือถือ'
                      : 'STEP 3 · เขย่าถ้วยเต๋าในมือถือแล้วเลื่อนเข้าหาจานชีส!'}
                  </div>
                  <div className="text-sm font-black text-white">
                    {room.status === 'role_deal'
                      ? `ยืนยันบทบาทแล้ว ${players.filter((p) => p.roleAcknowledged).length}/${players.length} คน`
                      : `เลื่อนถ้วยเต๋าเข้าโต๊ะแล้ว ${players.filter((p) => (p.diceHour || 0) > 0).length}/${players.length} คน`}
                  </div>
                </div>
                {onForceAdvancePhase && (
                  <button
                    type="button"
                    onClick={onForceAdvancePhase}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/20 px-3.5 py-2 text-xs font-black text-amber-200 hover:bg-amber-400/30"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    <span>บังคับข้ามคนที่ค้าง</span>
                  </button>
                )}
              </div>
              <WaitingPlayersNotice
                theme="dark"
                compact
                waitingPlayers={
                  room.status === 'role_deal'
                    ? players.filter((p) => !p.roleAcknowledged)
                    : players.filter((p) => !((p.diceHour || 0) > 0))
                }
                totalCount={players.length}
                completedLabel={
                  room.status === 'role_deal'
                    ? 'ยืนยันบทบาทแล้ว'
                    : 'ทอยเต๋าแล้ว'
                }
                waitingLabel={
                  room.status === 'role_deal'
                    ? 'เหลือยังไม่กดยืนยันบทบาท'
                    : 'เหลือยังไม่ทอยลูกเต๋า'
                }
              />
            </div>
          )}

          {room.status === 'night_phases' && (
            <div className="space-y-2">
              {cheesePlateState === 'stealing_now' && !room.cheeseStolen && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={onGrabCheese}
                    className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-amber-400 px-5 py-2.5 text-sm font-black text-amber-950 shadow-xl hover:bg-amber-300 active:scale-95"
                  >
                    <Hand className="h-4 w-4" />
                    <span>แตะก้อนชีส 3D บนโต๊ะ หรือกดปุ่มนี้เพื่อคว้าชีส!</span>
                  </button>
                </div>
              )}
              <CheeseThiefNightDecoyRhythmBar currentHour={currentHour} />
            </div>
          )}

          {(room.status === 'follower_phase' || room.status === 'voting') && (
            <div className="rounded-2xl border-2 border-amber-400/60 bg-[#120d1d]/92 p-3.5 shadow-2xl space-y-2.5">
              {room.status === 'follower_phase' ? (
                <div className="text-center py-1">
                  <div className="text-xs font-black text-rose-300">
                    ช่วงลูกสมุนจอมโจร (Follower Phase)
                  </div>
                  <div className="text-sm font-black text-white">
                    {(room.followerIds?.length || 0) > 0
                      ? 'จอมโจรชีสเลือกลูกสมุนเรียบร้อยแล้ว · กำลังหลับตาและเข้าสู่ตอนเช้า...'
                      : 'จอมโจรชีสกำลังลืมตาแตะเลือกลูกสมุนในมือถือ...'}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-black text-amber-300">
                      เช้าแล้ว! ชีสหายไปไหน?! ทุกคนร่วมกันสืบสวนเลย
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 font-mono text-xs font-black tabular-nums ${
                        debateSecondsLeft === 0
                          ? 'animate-pulse bg-rose-600 text-white'
                          : debateSecondsLeft <= 10
                          ? 'animate-pulse bg-rose-500 text-white'
                          : 'bg-amber-400 text-amber-950'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {debateSecondsLeft === 0
                          ? '⏰ หมดเวลาพูดคุย! โหวตเลย!'
                          : debateSecondsLeft <= 10
                          ? `⚠️ เหลือเวลาคุย ${debateSecondsLeft}s สุดท้าย!`
                          : `เวลาถกเถียง ${debateSecondsLeft}s`}
                      </span>
                    </span>
                  </div>
                  {debateSecondsLeft === 0 && (
                    <div className="rounded-xl border border-rose-400 bg-rose-600/95 px-3 py-2 text-center text-white shadow">
                      <div className="text-xs sm:text-sm font-black">
                        ⏰ หมดเวลาพูดคุยแล้ว! กรุณาแตะเลือกผู้ต้องสงสัยและกดยืนยันโหวตในมือถือทันที ({players.filter((p) => p.voteTargetId).length}/{players.length} คน)
                      </div>
                    </div>
                  )}
                  <WaitingPlayersNotice
                    theme="dark"
                    compact
                    waitingPlayers={players.filter((p) => !p.voteTargetId)}
                    totalCount={players.length}
                    completedLabel="โหวตชี้ตัวแล้ว"
                    waitingLabel="เหลือยังไม่กดโหวต"
                    allReadyLabel="ทุกคนโหวตครบแล้ว!"
                  />
                  <CheeseThiefFamilyInterrogationBox compact />
                </>
              )}
            </div>
          )}

          {room.status === 'game_over' && (
            <div className="rounded-2xl border-2 border-amber-400 bg-[#120d1d]/94 p-3.5 shadow-2xl space-y-2.5 text-center">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-left">
                  <span className="rounded-lg bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-amber-950">
                    สรุปรอบที่ {roundNumber} · ขโมยตอนตี {room.stolenHour}:00 น.
                  </span>
                  <h3 className="mt-1 text-base font-black text-white">
                    {room.winnerTeam === 'fall_mouse'
                      ? 'Fall Mouse หลอกสำเร็จ ชนะเดี่ยว (+3 แต้ม)!'
                      : room.winnerTeam === 'mice'
                      ? 'จับจอมโจรชีสสำเร็จ! ฝ่ายหนูขี้เซาชนะ!'
                      : 'จอมโจรชีสลอยนวล! ฝ่ายจอมโจรและลูกน้องชนะ!'}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onPlayAgain}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>เล่นรอบต่อไป</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenScoreModal}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow hover:bg-emerald-400"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>คะแนนรวม</span>
                  </button>
                </div>
              </div>
              <CheeseThiefFamilyPenaltyCard />
            </div>
          )}
        </div>
      </div>
    </>
  );
};
