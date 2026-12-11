import React from 'react';
import {
  Crown,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  getDeadLastColorMeta,
  getDeadLastTargetScore,
} from '../../data/deadLastData';

interface DeadLastRuleGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeadLastRuleGuideModal: React.FC<DeadLastRuleGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="กติกา Dead Last (แผนปล้นหักหลัง)"
      maxWidth="xl"
    >
      <div className="p-4 sm:p-5 space-y-4 text-xs text-zinc-700 leading-relaxed">
        <section className="space-y-1.5">
          <h4 className="text-sm font-black text-zinc-900">
            1. เป้าหมายและแท่งทองคำ (Gold Bars)
          </h4>
          <p>
            แต่ละรอบจะวางแท่งทองคำคว่ำหน้าไว้กลางโต๊ะเพิ่ม{' '}
            <strong>3 แท่ง</strong> (แต้มลับใบละ 1, 2 หรือ 3 แต้ม — หากมีทองค้างจากรอบก่อนจะทบเพิ่มได้!) ผู้เล่นที่สะสมทองครบ{' '}
            <strong>15 แต้ม</strong> (สำหรับ 4–9 คน) หรือ <strong>12 แต้ม</strong>{' '}
            (สำหรับ 10–12 คน) เป็นคนแรกจะชนะเกม! หากคะแนนนำเสมอกัน 2 คนจะตัดสินด้วย Final Showdown หรือหากเสมอ 3 คนขึ้นไปจะดวลคัดออกเฉพาะกลุ่มผู้นำที่เสมอกัน
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-sm font-black text-zinc-900">
            2. ช่วงสมคบคิด & กฎคัดออก 2 ชั้น
          </h4>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              ทุกคนมีสีประจำตัว และสามารถพูดคุย ชี้หน้า ขยิบตา หรือส่งสัญญาณมือเพื่อรวมหัวโหวตเพื่อนคนหนึ่งได้เต็มที่
            </li>
            <li>
              เมื่อหมดเวลา ทุกคนเปิดการ์ดสีพร้อมกัน: <strong>คนที่ได้คะแนนโหวตสูงสุด (Target)</strong> จะถูกกำจัด!
            </li>
            <li>
              <strong>คนโหวตเสียงข้างน้อยก็โดนด้วย!</strong> ใครก็ตามที่ไม่ได้โหวตให้ Target (คนที่มีคะแนนโหวตสูงสุด) จะถูกกำจัดออกจากรอบนี้ทันที!
            </li>
          </ul>
        </section>

        <section className="space-y-1.5 p-3 rounded-2xl bg-rose-50 border border-rose-200">
          <h4 className="text-sm font-black text-rose-900 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            3. การ์ดซุ่มโจมตี (AMBUSH) — พลิกเกมหักหลัง!
          </h4>
          <p className="text-rose-950">
            ถ้าคุณรู้สึกว่าเพื่อนทั้งโต๊ะกำลังรวมหัวโหวตคุณ ให้ลงการ์ด <strong>AMBUSH (สีตัวเอง)</strong> แทนการโหวตคนอื่น:
          </p>
          <ul className="list-disc pl-4 space-y-1 text-rose-900">
            <li>
              <strong>หากคุณตกเป็น Target จริง:</strong> คุณรอดตาย! และได้สิทธิ์เลือกกำจัดคนที่โหวตคุณออกไปทันที 1 คน!
            </li>
            <li>
              <strong>หากคุณไม่ใช่ Target:</strong> แผนซุ่มโจมตีล้มเหลว คุณจะตกรอบนี้ทันที!
            </li>
          </ul>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-sm font-black text-zinc-900">
            4. ศึกวัดใจ 2 คนสุดท้าย (Final Showdown)
          </h4>
          <p>
            เมื่อเหลือผู้รอดชีวิต 2 คน ทั้งคู่จะคุยกันแล้วแอบเลือกการ์ดวัดใจ 1 ใน 3 ใบพร้อมกัน:
          </p>
          <div className="grid grid-cols-1 gap-1.5 text-[11px] bg-zinc-50 border border-zinc-200 rounded-xl p-2.5">
            <div>
              <strong>🤝 แบ่งทอง + 🤝 แบ่งทอง:</strong> แบ่งแท่งทองกลางโต๊ะคนละครึ่ง
            </div>
            <div>
              <strong>🗡️ หักหลังขโมย + 🤝 แบ่งทอง:</strong> คนขโมยกวาดทองทั้งหมด! คนแบ่งมือเปล่า
            </div>
            <div>
              <strong>🗡️ หักหลังขโมย + 🗡️ หักหลังขโมย:</strong> โลภมากลาภหาย! ทองค้างโต๊ะ คนที่ตกรอบไปแล้วทุกคนได้ทองปลอบใจคนละ 1 แท่ง!
            </div>
            <div>
              <strong>🏃 คว้า 1 แท่งแล้วชิ่ง:</strong> การันตี 1 แท่งทันที! หากอีกฝ่ายเลือกแบ่ง/ขโมย อีกฝ่ายเอาที่เหลือไปทั้งหมด (ถ้าชิ่งคู่ คนละ 1 แท่ง ที่เหลือค้างโต๊ะ)
            </div>
          </div>
        </section>

        <div className="pt-2 flex justify-end border-t border-zinc-200">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black cursor-pointer"
          >
            เข้าใจกติกาแล้ว
          </button>
        </div>
      </div>
    </BaseModal>
  );
};

interface DeadLastRoundEndViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  isHost: boolean;
  isBusy?: boolean;
  onAdvanceNextRound: () => void;
}

export const DeadLastRoundEndView: React.FC<DeadLastRoundEndViewProps> = ({
  room,
  players,
  isHost,
  isBusy = false,
  onAdvanceNextRound,
}) => {
  const summary = room.dlRoundSummary;
  const showdown = room.dlShowdownResult;
  const scores = room.dlScores || {};
  const targetScore = room.dlTargetScore || getDeadLastTargetScore(players.length);

  const sortedPlayers = [...players].sort(
    (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
  );

  const playerA = showdown
    ? players.find((p) => p.id === showdown.finalistAId)
    : undefined;
  const playerB = showdown
    ? players.find((p) => p.id === showdown.finalistBId)
    : undefined;

  return (
    <div className="space-y-4 pb-8">
      <div className="rounded-3xl bg-gradient-to-br from-[#1d1724] via-[#141118] to-[#0c0b0f] border border-amber-500/50 p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black text-amber-400">
            สรุปผลรอบที่ {room.dlRoundNumber || 1}
          </span>
          <span className="text-xs font-bold text-zinc-400 tabular-nums">
            เป้าหมายชนะ: {targetScore} แต้ม
          </span>
        </div>

        <h2 className="text-base sm:text-lg font-black text-white leading-snug">
          {summary?.summaryTh || 'สรุปการแบ่งทองคำประจำรอบ'}
        </h2>

        {/* Showdown Reveal Cards if this round ended in Final Showdown */}
        {showdown && playerA && playerB && (
          <div className="grid grid-cols-2 gap-3">
            {[
              { p: playerA, choice: showdown.choiceA },
              { p: playerB, choice: showdown.choiceB },
            ].map(({ p, choice }) => {
              const card = DEAD_LAST_SHOWDOWN_CARDS[choice];
              const col = getDeadLastColorMeta(p.dlColorId);
              const bars = showdown.payouts[p.id] || [];
              const gain = bars.reduce((s, v) => s + v, 0);
              return (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-zinc-900/90 border border-zinc-700 space-y-2 text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span
                      className={`w-5 h-5 rounded-md text-[11px] font-black inline-flex items-center justify-center ${col.bgClass} ${col.badgeTextClass}`}
                    >
                      {col.symbol}
                    </span>
                    <span className="text-xs font-black text-white truncate">
                      {p.name}
                    </span>
                  </div>
                  <div className="text-2xl">{card.emoji}</div>
                  <div className="text-xs font-black text-amber-300">
                    {card.nameTh}
                  </div>
                  <div className="text-xs font-bold tabular-nums text-emerald-300">
                    {bars.length > 0
                      ? `+${gain} แต้ม (${bars.join(' + ')})`
                      : 'ไม่ได้ทอง'}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {(summary?.carryoverPotCount ?? 0) > 0 && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs font-bold text-amber-200 tabular-nums">
            💰 มีทองคำค้างกองกลาง {summary?.carryoverPotCount} แท่ง สะสมต่อไปรอบหน้า!
          </div>
        )}
      </div>

      {/* Live Gold Scoreboard */}
      <div className="rounded-3xl bg-[#151319] border border-zinc-800 p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            ตารางคะแนนทองคำรวม
          </h3>
          <span className="text-[11px] text-zinc-400 tabular-nums">
            เป้า {targetScore} แต้ม
          </span>
        </div>

        <div className="space-y-2">
          {sortedPlayers.map((p, idx) => {
            const score = scores[p.id] ?? 0;
            const gainedBars = summary?.payouts?.[p.id] || [];
            const gain = gainedBars.reduce((s, v) => s + v, 0);
            const col = getDeadLastColorMeta(p.dlColorId);
            const pct = Math.min(100, Math.round((score / targetScore) * 100));
            return (
              <div
                key={p.id}
                className="p-3 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-mono font-black text-zinc-500 w-5 tabular-nums">
                      #{idx + 1}
                    </span>
                    <span
                      className={`w-6 h-6 rounded-lg text-xs font-black inline-flex items-center justify-center shrink-0 ${col.bgClass} ${col.badgeTextClass}`}
                    >
                      {col.symbol}
                    </span>
                    <span className="text-sm font-bold text-white truncate">
                      {p.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    {gain > 0 && (
                      <span className="text-xs font-black text-emerald-400">
                        +{gain}
                      </span>
                    )}
                    <span className="text-sm font-black text-amber-300">
                      {score}/{targetScore}
                    </span>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={isBusy}
          onClick={onAdvanceNextRound}
          className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer shadow-xl"
        >
          {isBusy ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Sparkles className="w-5 h-5" />
          )}
          {isBusy
            ? 'กำลังประมวลผลรอบถัดไป...'
            : 'ดำเนินการต่อ (ตรวจผลแชมป์ / เริ่มรอบถัดไป)'}
        </button>
      ) : (
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 text-center text-xs font-bold text-zinc-400">
          รอโฮสต์ ({room.hostName}) กดเริ่มรอบถัดไป...
        </div>
      )}
    </div>
  );
};

interface DeadLastGameOverViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  isHost: boolean;
  isBusy?: boolean;
  onPlayAgain: () => void;
}

export const DeadLastGameOverView: React.FC<DeadLastGameOverViewProps> = ({
  room,
  players,
  isHost,
  isBusy = false,
  onPlayAgain,
}) => {
  const scores = room.dlScores || {};
  const sorted = [...players].sort(
    (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
  );
  const champion =
    (room.dlWinnerId
      ? players.find((p) => p.id === room.dlWinnerId)
      : undefined) ?? sorted[0];
  const champCol = getDeadLastColorMeta(champion?.dlColorId);

  return (
    <div className="space-y-4 pb-8">
      <div className="rounded-3xl bg-gradient-to-b from-amber-500/25 via-[#18131d] to-[#0c0b0f] border border-amber-400/60 p-6 text-center space-y-3 shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/20 border border-amber-400 flex items-center justify-center text-amber-300">
          <Crown className="w-9 h-9" />
        </div>
        <div className="text-xs font-black text-amber-300 tracking-widest uppercase">
          DEAD LAST CHAMPION
        </div>
        <h2 className="text-2xl font-black text-white">
          {room.dlWinnerName || champion?.name || 'จอมโจรผู้ชนะ'}
        </h2>
        {champion && (
          <div className="inline-flex items-center gap-2 text-sm font-black text-amber-200 tabular-nums">
            <span
              className={`w-6 h-6 rounded-lg inline-flex items-center justify-center text-xs ${champCol.bgClass} ${champCol.badgeTextClass}`}
            >
              {champCol.symbol}
            </span>
            สะสมทองคำรวม {scores[champion.id] ?? 0} แต้ม!
          </div>
        )}
      </div>

      <div className="rounded-3xl bg-[#151319] border border-zinc-800 p-4 space-y-2">
        {sorted.map((p, idx) => {
          const col = getDeadLastColorMeta(p.dlColorId);
          return (
            <div
              key={p.id}
              className="p-3 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-mono font-black text-zinc-500 w-5 tabular-nums">
                  #{idx + 1}
                </span>
                <span
                  className={`w-7 h-7 rounded-lg text-xs font-black inline-flex items-center justify-center shrink-0 ${col.bgClass} ${col.badgeTextClass}`}
                >
                  {col.symbol}
                </span>
                <span className="text-sm font-bold text-white truncate">
                  {p.name}
                </span>
              </div>
              <span className="text-sm font-black text-amber-300 tabular-nums shrink-0">
                {scores[p.id] ?? 0} แต้ม
              </span>
            </div>
          );
        })}
      </div>

      {isHost && (
        <button
          type="button"
          disabled={isBusy}
          onClick={onPlayAgain}
          className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-black text-base flex items-center justify-center gap-2 cursor-pointer"
        >
          {isBusy ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <RotateCcw className="w-5 h-5" />
          )}
          {isBusy ? 'กำลังรีเซ็ตโต๊ะ...' : 'กลับล็อบบี้ เล่นใหม่อีกรอบ'}
        </button>
      )}
    </div>
  );
};
