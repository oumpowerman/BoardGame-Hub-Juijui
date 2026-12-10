import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Eye,
  EyeOff,
  Gem,
  Lock,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { SABOTEUR_ROLES, SabRoleId } from '../../data/saboteurCards';
import {
  SaboteurGoldSplitAndPenaltyCard,
  getSaboteurDwarfFamilyTitle,
} from './SaboteurFamilyAndCutscenes';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

interface SaboteurRoleDealViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  myPlayer: FirestorePlayer | undefined;
  isHost: boolean;
  onAcknowledgeRole: () => void;
  onForceStartPlaying: () => void;
}

export const SaboteurRoleDealView: React.FC<SaboteurRoleDealViewProps> = ({
  room,
  players,
  myPlayer,
  isHost,
  onAcknowledgeRole,
  onForceStartPlaying,
}) => {
  const [isPeeking, setIsPeeking] = useState(false);
  const roleMeta = myPlayer?.role
    ? SABOTEUR_ROLES[myPlayer.role as SabRoleId]
    : null;
  const readyCount = players.filter((p) => p.roleAcknowledged).length;

  return (
    <div className="max-w-lg mx-auto py-4 px-2 space-y-5">
      <div className="text-center space-y-1">
        <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-black">
          รอบที่ {room.sabRoundNumber || 1} / {room.sabTotalRounds || 3}
        </span>
        <h2 className="text-xl font-black text-white">แอบดูบทบาทลับของคุณ</h2>
        <p className="text-xs text-stone-400">
          กดค้างที่การ์ดด้านล่างเพื่อดูฝ่ายของคุณ อย่าให้เพื่อนข้างๆ เห็น!
        </p>
      </div>

      {/* Hold-to-Peek Secret Role Card */}
      <motion.button
        type="button"
        onPointerDown={() => setIsPeeking(true)}
        onPointerUp={() => setIsPeeking(false)}
        onPointerLeave={() => setIsPeeking(false)}
        onPointerCancel={() => setIsPeeking(false)}
        whileTap={{ scale: 0.98 }}
        className={`w-full rounded-3xl p-6 border-2 text-center select-none cursor-pointer min-h-[250px] flex flex-col items-center justify-center gap-3 shadow-2xl ${
          isPeeking && roleMeta
            ? `bg-gradient-to-b ${roleMeta.bgGradient} ${roleMeta.borderColor}`
            : 'bg-gradient-to-b from-stone-900 to-[#161210] border-amber-700/60'
        }`}
      >
        {isPeeking && roleMeta ? (
          <>
            <span className="text-5xl">{roleMeta.emoji}</span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-black ${roleMeta.badgeColor}`}
            >
              {roleMeta.teamLabel}
            </span>
            <h3 className="text-2xl font-black text-white">{roleMeta.nameTh}</h3>
            <p className="text-sm text-stone-200 max-w-sm leading-relaxed">
              {roleMeta.shortGoal}
            </p>
            <p className="text-xs text-amber-300/90 font-semibold">
              {roleMeta.goldNote}
            </p>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              {isPeeking ? (
                <Eye className="w-8 h-8" />
              ) : (
                <EyeOff className="w-8 h-8" />
              )}
            </div>
            <p className="text-base font-black text-amber-200">
              กดค้างเพื่อเปิดดูบทบาทลับ
            </p>
            <p className="text-xs text-stone-400">
              ปล่อยนิ้วเมื่อดูเสร็จ การ์ดจะคว่ำซ่อนทันที
            </p>
          </>
        )}
      </motion.button>

      {/* Acknowledge Button */}
      <div className="space-y-3">
        {myPlayer && !myPlayer.roleAcknowledged ? (
          <button
            type="button"
            onClick={onAcknowledgeRole}
            className="w-full min-h-[48px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          >
            <CheckCircle2 className="w-5 h-5" />
            จำบทบาทแล้ว พร้อมลงเหมือง!
          </button>
        ) : (
          <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-600/50 text-center text-xs font-bold text-emerald-300">
            คุณยืนยันพร้อมแล้ว รอเพื่อนคนอื่น ({readyCount}/{players.length} คน)
          </div>
        )}

        <WaitingPlayersNotice
          theme="dark"
          waitingPlayers={players.filter((p) => !p.roleAcknowledged)}
          totalCount={players.length}
          completedLabel="กดพร้อมแล้ว"
          waitingLabel="เหลือยังไม่กดพร้อม"
          allReadyLabel="ทุกคนพร้อมครบแล้ว กำลังเข้าเหมือง..."
        />

        {isHost && (
          <button
            type="button"
            onClick={onForceStartPlaying}
            className="w-full min-h-[44px] rounded-2xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs font-bold cursor-pointer"
          >
            โฮสต์สั่งเริ่มขุดเหมืองทันที ({readyCount}/{players.length})
          </button>
        )}
      </div>
    </div>
  );
};

interface SaboteurRoundEndViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  onExecuteTheft: (victimId: string | null) => void;
  onAdvanceNextRound: () => void;
}

export const SaboteurRoundEndView: React.FC<SaboteurRoundEndViewProps> = ({
  room,
  players,
  currentUid,
  isHost,
  onExecuteTheft,
  onAdvanceNextRound,
}) => {
  const summary = room.sabRoundSummary;
  const goldScores = room.sabGoldScores || {};
  const pendingTheftIds = room.sabPendingTheftIds || [];
  const activeThiefId = pendingTheftIds[0];
  const isMyTheftTurn = activeThiefId === currentUid;
  const activeThief = players.find((p) => p.id === activeThiefId);
  const stealableVictims = players.filter(
    (p) => p.id !== currentUid && (goldScores[p.id] ?? 0) > 0
  );

  const currentRound = room.sabRoundNumber || 1;
  const totalRounds = room.sabTotalRounds || 3;

  const sortedPlayers = [...players].sort(
    (a, b) => (goldScores[b.id] ?? 0) - (goldScores[a.id] ?? 0)
  );

  return (
    <div className="max-w-2xl mx-auto py-4 px-2 space-y-5">
      {/* Winner Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-900/60 via-stone-900 to-[#161210] border border-amber-500/50 text-center space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-black">
          <Sparkles className="w-3.5 h-3.5" />
          สรุปผลรอบที่ {currentRound}/{totalRounds}
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-white">
          {summary?.winnerSummaryTh || 'จบรอบการขุดเหมือง!'}
        </h2>
        {summary && summary.crystalsOnBoard > 0 && (
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300">
            <Gem className="w-4 h-4" />
            คริสตัลบนกระดาน {summary.crystalsOnBoard} ชิ้น (นับคะแนนให้นักธรณีวิทยา)
          </p>
        )}
      </div>

      {/* Family Activity 3: 3D Gold Nugget Ceremony & Cute Family Penalty Spinner */}
      <SaboteurGoldSplitAndPenaltyCard
        winnerSummaryTh={summary?.winnerSummaryTh || 'พิธีแบ่งก้อนทองคำประจำรอบ'}
        totalGoldAwarded={Object.values(summary?.roundGoldAwards || {}).reduce(
          (acc, v) => acc + v,
          0
        )}
      />

      {/* Pending Theft Resolution Step */}
      {pendingTheftIds.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-950/70 border-2 border-amber-400 space-y-3">
          <div className="flex items-center gap-2 text-amber-300 font-black text-sm">
            <ShoppingBag className="w-5 h-5" />
            ช่วงใช้สิทธิ์การ์ด &ldquo;ลอบขโมยทอง (Theft)&rdquo;
          </div>
          {isMyTheftTurn ? (
            <div className="space-y-2.5">
              <p className="text-xs text-stone-200">
                เลือกผู้เล่นที่มีก้อนทอง 1 คนเพื่อขโมยทอง 1 ก้อนทันที!
              </p>
              {stealableVictims.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {stealableVictims.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onExecuteTheft(v.id)}
                      className="p-3 min-h-[44px] rounded-xl bg-stone-900 hover:bg-amber-500 hover:text-stone-950 border border-amber-500/50 text-left flex items-center justify-between font-bold text-xs cursor-pointer"
                    >
                      <span className="truncate">{v.name}</span>
                      <span className="flex items-center gap-1 font-black tabular-nums shrink-0">
                        <Coins className="w-3.5 h-3.5" />
                        {goldScores[v.id] ?? 0} ทอง
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onExecuteTheft(null)}
                  className="w-full min-h-[44px] rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold cursor-pointer"
                >
                  ไม่มีผู้เล่นอื่นที่มีทอง — กดข้าม
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-amber-100">
              กำลังรอให้ <strong>{activeThief?.name || 'ผู้เล่น'}</strong>{' '}
              เลือกขโมยทอง 1 ก้อน...
            </p>
          )}
        </div>
      )}

      {/* Theft Logs */}
      {summary && summary.theftLogs.length > 0 && (
        <div className="p-3 rounded-2xl bg-stone-900 border border-stone-800 space-y-1">
          {summary.theftLogs.map((log, i) => (
            <p key={i} className="text-xs text-amber-300 font-semibold">
              • {log}
            </p>
          ))}
        </div>
      )}

      {/* Revealed Roles & Gold Breakdown */}
      <div className="space-y-2">
        <h3 className="text-xs font-black text-stone-400 uppercase tracking-wider px-1">
          เปิดเผยบทบาท & ก้อนทองสะสม
        </h3>
        {sortedPlayers.map((p) => {
          const roleMeta = p.role
            ? SABOTEUR_ROLES[p.role as SabRoleId]
            : SABOTEUR_ROLES.sab_digger_blue;
          const totalGold = goldScores[p.id] ?? p.sabGold ?? 0;
          const gained = summary?.roundGoldAwards[p.id] ?? p.sabLastRoundGold ?? 0;

          return (
            <div
              key={p.id}
              className="p-3 rounded-2xl bg-stone-900/90 border border-stone-800 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white truncate">
                    {p.name}
                  </span>
                  {p.sabJailed && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-900 text-rose-100 text-[10px] font-bold">
                      <Lock className="w-3 h-3" /> ติดกรง (อดทอง)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-black ${roleMeta.badgeColor}`}
                  >
                    {roleMeta.emoji} {roleMeta.nameTh}
                  </span>
                  <span className="text-[11px] font-bold text-amber-300">
                    {getSaboteurDwarfFamilyTitle(p, gained, false)}
                  </span>
                </div>
              </div>

              <div className="text-right tabular-nums shrink-0">
                <div className="flex items-center justify-end gap-1 text-base font-black text-amber-400">
                  <Coins className="w-4 h-4" />
                  {totalGold}
                </div>
                <div
                  className={`text-[11px] font-bold ${
                    gained > 0 ? 'text-emerald-400' : 'text-stone-500'
                  }`}
                >
                  {gained > 0 ? `+${gained} รอบนี้` : '+0 รอบนี้'}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Advance CTA */}
      {pendingTheftIds.length === 0 && (
        <div className="pt-2">
          {isHost ? (
            <button
              type="button"
              onClick={onAdvanceNextRound}
              className="w-full min-h-[48px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer shadow-lg"
            >
              {currentRound < totalRounds
                ? `เริ่มรอบที่ ${currentRound + 1}/${totalRounds} ต่อเลย!`
                : 'สรุปผลและประกาศแชมป์เจ้าแห่งเหมือง!'}
            </button>
          ) : (
            <p className="text-center text-xs text-stone-400 font-semibold">
              รอโฮสต์กดไปต่อ...
            </p>
          )}
        </div>
      )}
    </div>
  );
};

interface SaboteurGameOverViewProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  isHost: boolean;
  onPlayAgain: () => void;
}

export const SaboteurGameOverView: React.FC<SaboteurGameOverViewProps> = ({
  room,
  players,
  isHost,
  onPlayAgain,
}) => {
  const goldScores = room.sabGoldScores || {};
  const ranked = [...players].sort(
    (a, b) => (goldScores[b.id] ?? 0) - (goldScores[a.id] ?? 0)
  );
  const topGold = goldScores[ranked[0]?.id] ?? 0;
  const champions = ranked.filter((p) => (goldScores[p.id] ?? 0) === topGold);

  return (
    <div className="max-w-xl mx-auto py-6 px-2 space-y-6">
      <div className="p-6 rounded-3xl bg-gradient-to-b from-amber-500/25 via-stone-900 to-[#161210] border-2 border-amber-400 text-center space-y-3">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400 text-stone-950 flex items-center justify-center shadow-lg">
          <Trophy className="w-9 h-9" />
        </div>
        <div className="text-xs font-black text-amber-300 uppercase tracking-widest">
          เจ้าแห่งเหมืองทองคำ ({room.sabTotalRounds || 3} รอบ)
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-white">
          {champions.map((c) => c.name).join(' & ')}
        </h2>
        <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-400 text-stone-950 font-black text-base tabular-nums">
          <Coins className="w-5 h-5" />
          {topGold} ก้อนทองคำ
        </div>
      </div>

      <div className="space-y-2">
        {ranked.map((p, idx) => {
          const gold = goldScores[p.id] ?? 0;
          const isChamp = gold === topGold;
          return (
            <div
              key={p.id}
              className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                isChamp
                  ? 'bg-amber-500/15 border-amber-400/70'
                  : 'bg-stone-900 border-stone-800'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-xl bg-stone-800 flex items-center justify-center text-xs font-black text-amber-300 tabular-nums shrink-0">
                  {idx === 0 ? <Crown className="w-4 h-4 text-amber-400" /> : `#${idx + 1}`}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {p.name}
                  </div>
                  <div className="text-[11px] font-bold text-amber-300 truncate">
                    {getSaboteurDwarfFamilyTitle(
                      p,
                      p.sabLastRoundGold ?? 0,
                      isChamp && topGold > 0
                    )}
                  </div>
                </div>
              </div>
              <span className="flex items-center gap-1 text-base font-black text-amber-400 tabular-nums shrink-0">
                <Coins className="w-4 h-4" />
                {gold}
              </span>
            </div>
          );
        })}
      </div>

      <SaboteurGoldSplitAndPenaltyCard
        winnerSummaryTh={`แชมป์เหมืองทองคำ: ${champions.map((c) => c.name).join(' & ')} (${topGold} ทอง)`}
        totalGoldAwarded={topGold}
      />

      {isHost ? (
        <button
          type="button"
          onClick={onPlayAgain}
          className="w-full min-h-[48px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-sm cursor-pointer shadow-lg"
        >
          เล่นใหม่อีกครั้ง (กลับหน้าล็อบบี้)
        </button>
      ) : (
        <p className="text-center text-xs text-stone-400">
          รอโฮสต์กดเริ่มเกมใหม่...
        </p>
      )}
    </div>
  );
};

interface SaboteurRoleGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SaboteurRoleGuideModal: React.FC<SaboteurRoleGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="คู่มือกติกา & บทบาท Saboteur 2"
      subtitle="EXPANSION RULESET"
      maxWidth="2xl"
    >
      <div className="space-y-4 text-sm text-slate-700">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {Object.values(SABOTEUR_ROLES).map((role) => (
            <div
              key={role.id}
              className="p-3 rounded-2xl bg-white border border-amber-200/80 space-y-1"
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">{role.emoji}</span>
                <span className="font-extrabold text-slate-900 text-sm">
                  {role.nameTh}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {role.shortGoal}
              </p>
              <p className="text-[11px] font-bold text-amber-800">
                💰 {role.goldNote}
              </p>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-100/70 border border-amber-300/70 space-y-1.5 text-xs text-slate-800">
          <p className="font-extrabold text-amber-950">
            กติกาพิเศษภาคเสริม Saboteur 2 ที่รองรับครบ:
          </p>
          <p>• <strong>ประตูน้ำเงิน / ประตูเขียว:</strong> วางต่ออุโมงค์ได้ แต่หากเส้นทางถึงทองผ่านประตูสีใด เฉพาะทีมสีนั้น (+ Boss/Profiteer) จะได้ทอง</p>
          <p>• <strong>สะพาน & ทางโค้งคู่:</strong> เส้นทางสองสายบนใบเดียวไม่เชื่อมถึงกัน</p>
          <p>• <strong>บันไดเหมือง:</strong> เชื่อมถึงจุดเริ่มต้นและบันไดทุกใบอัตโนมัติ</p>
          <p>• <strong>ซ่อมอุปกรณ์ด้วยไพ่ 2 ใบ:</strong> หากอุปกรณ์พัง สามารถเลือกโหมดทิ้งไพ่ 2 ใบเพื่อซ่อมอุปกรณ์ 1 ชิ้นได้ทันที</p>
          <p>• <strong>ขังกรง (Jail) & ขโมยทอง (Theft):</strong> คนติดกรงอดทองตอนจบรอบ ส่วนคนที่มีการ์ด Theft (และไม่ติดกรง) จะขโมยทอง 1 ก้อนตอนจบรอบได้</p>
        </div>
      </div>
    </BaseModal>
  );
};
