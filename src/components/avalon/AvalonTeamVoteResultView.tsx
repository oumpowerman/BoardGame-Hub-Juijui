import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Crown, ShieldAlert, X } from 'lucide-react';
import {
  AvalonTeamVoteRecord,
  FirestorePlayer,
  FirestoreRoom,
} from '../../firebase/tableService';

export interface AvalonTeamVoteResultViewProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  isHost: boolean;
  isLoading: boolean;
  onAdvanceNow: () => Promise<void>;
}

export const AvalonTeamVoteResultView: React.FC<
  AvalonTeamVoteResultViewProps
> = ({ currentRoom, players, isHost, isLoading, onAdvanceNow }) => {
  const history = currentRoom.avalonVoteHistory || [];
  const latestRecord: AvalonTeamVoteRecord | undefined =
    history[history.length - 1];

  const votes = latestRecord?.votes || currentRoom.avalonTeamVotes || {};
  const approves =
    latestRecord?.approves ??
    Object.values(votes).filter((v) => v === 'approve').length;
  const rejects =
    latestRecord?.rejects ??
    Object.values(votes).filter((v) => v === 'reject').length;
  const isApproved = latestRecord?.approved ?? approves > rejects;
  const isFiveRejectsLoss =
    !isApproved && currentRoom.avalonPendingNextStatus === 'avalon_scoring';

  const proposedTeamIds =
    latestRecord?.proposedTeamIds || currentRoom.avalonProposedTeamIds || [];
  const teamNames = players
    .filter((p) => proposedTeamIds.includes(p.id))
    .map((p) => p.name);

  const nextStepLabel = isApproved
    ? 'กำลังเข้าสู่การส่งการ์ดภารกิจลับ...'
    : isFiveRejectsLoss
    ? 'ปฏิเสธทีมครบ 5 ครั้งติดต่อกัน — กำลังสรุปชัยชนะฝ่ายปีศาจ...'
    : 'กำลังส่งไม้ต่อหัวหน้าทีมคนถัดไป...';

  return (
    <div className="p-6 bg-white/95 border border-emerald-200 rounded-3xl space-y-5 shadow-sm">
      {/* Outcome Header */}
      <div className="text-center space-y-2 border-b border-slate-100 pb-4">
        <div
          className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${
            isApproved
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-rose-100 text-rose-700'
          }`}
        >
          {isApproved ? (
            <Check className="w-7 h-7" />
          ) : isFiveRejectsLoss ? (
            <ShieldAlert className="w-7 h-7" />
          ) : (
            <X className="w-7 h-7" />
          )}
        </div>

        <h3
          className={`text-lg sm:text-xl font-black ${
            isApproved ? 'text-emerald-900' : 'text-rose-900'
          }`}
        >
          {isApproved
            ? 'มติเห็นชอบ! ทีมได้รับอนุมัติออกทำภารกิจ'
            : isFiveRejectsLoss
            ? 'มติถูกคัดค้านครบ 5 ครั้ง! ฝ่ายปีศาจชนะทันที'
            : 'มติไม่ผ่าน! ทีมถูกคัดค้าน'}
        </h3>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 tabular-nums">
          <span className="font-extrabold text-emerald-700">
            เห็นชอบ {approves} เสียง
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-extrabold text-rose-700">
            คัดค้าน {rejects} เสียง
          </span>
          {latestRecord && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-amber-900">
                <Crown className="w-3.5 h-3.5 text-amber-600" />
                หัวหน้า: {latestRecord.leaderName}
              </span>
            </>
          )}
        </div>

        {teamNames.length > 0 && (
          <p className="text-xs text-slate-600 pt-1">
            สมาชิกทีมที่เสนอ:{' '}
            <strong className="text-slate-900">{teamNames.join(' · ')}</strong>
          </p>
        )}
      </div>

      {/* Player-by-Player Vote Breakdown */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-500">
          ผลโหวตรายบุคคล ({players.length} คน)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {players.map((p) => {
            const choice = votes[p.id];
            const approved = choice === 'approve';

            return (
              <div
                key={p.id}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                  approved
                    ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50/90 border-rose-200 text-rose-950'
                }`}
              >
                <span className="text-xs font-bold truncate">{p.name}</span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-extrabold shrink-0 whitespace-nowrap ${
                    approved ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {approved ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      เห็นชอบ
                    </>
                  ) : (
                    <>
                      <X className="w-3.5 h-3.5" />
                      คัดค้าน
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Auto-Advance Progress & Host Skip CTA */}
      <div className="space-y-3 pt-1">
        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <motion.div
            key={latestRecord?.id || 'vote-result-timer'}
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: 4.5, ease: 'linear' }}
            style={{ transformOrigin: 'left' }}
            className={`h-full w-full ${
              isApproved ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-500">
            {nextStepLabel}
          </span>

          {isHost && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void onAdvanceNow()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <span>ดำเนินการต่อทันที</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
