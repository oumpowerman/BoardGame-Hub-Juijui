import React from 'react';
import { Check, Crown, History, Shield, X } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  AvalonTeamVoteRecord,
  FirestorePlayer,
} from '../../firebase/tableService';

export interface AvalonVoteHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: AvalonTeamVoteRecord[];
  players: FirestorePlayer[];
}

export const AvalonVoteHistoryModal: React.FC<AvalonVoteHistoryModalProps> = ({
  isOpen,
  onClose,
  history,
  players,
}) => {
  const playerNameById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of players) {
      map[p.id] = p.name;
    }
    return map;
  }, [players]);

  // Group records by questIndex (0..4) preserving chronological attempt order
  const groupedByQuest = React.useMemo(() => {
    const groups = new Map<number, AvalonTeamVoteRecord[]>();
    for (const entry of history) {
      const list = groups.get(entry.questIndex) || [];
      list.push(entry);
      groups.set(entry.questIndex, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [history]);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="ประวัติการโหวตทีมทั้งหมด"
      subtitle={`บันทึกการลงมติ ${history.length} ครั้ง · ใช้วิเคราะห์หาสายลับ`}
      icon={<History className="w-5 h-5 text-emerald-700" />}
      maxWidth="2xl"
    >
      {history.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <Shield className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-800">
            ยังไม่มีประวัติการโหวตทีมในรอบนี้
          </p>
          <p className="text-xs text-slate-500">
            เมื่อมีการลงมติรับรองทีมครั้งแรก ระบบจะบันทึกผลการโหวตของทุกคนไว้ที่นี่โดยอัตโนมัติ
          </p>
        </div>
      ) : (
        <div className="space-y-5 max-h-[68vh] overflow-y-auto pr-1">
          {groupedByQuest.map(([questIdx, attempts]) => (
            <div key={questIdx} className="space-y-3">
              <div className="flex items-center justify-between border-b border-emerald-100 pb-1.5">
                <h4 className="text-sm font-black text-slate-900">
                  ภารกิจที่ {questIdx + 1}
                </h4>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  เสนอทีม {attempts.length} ครั้ง
                </span>
              </div>

              <div className="space-y-3">
                {attempts.map((record) => {
                  const teamNames = record.proposedTeamIds.map(
                    (id) => playerNameById[id] || 'ผู้เล่น'
                  );

                  return (
                    <div
                      key={record.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                    >
                      {/* Attempt Header & Summary */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="font-bold text-slate-900 tabular-nums">
                            ครั้งที่ {record.attemptNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-900">
                            <Crown className="w-3.5 h-3.5 text-amber-600" />
                            หัวหน้า: {record.leaderName}
                          </span>
                        </div>

                        <div
                          className={`inline-flex items-center gap-1.5 text-xs font-extrabold tabular-nums ${
                            record.approved
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {record.approved ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <X className="w-4 h-4" />
                          )}
                          <span>
                            {record.approved ? 'ผ่านมติ' : 'ถูกคัดค้าน'} (
                            {record.approves} ต่อ {record.rejects})
                          </span>
                        </div>
                      </div>

                      {/* Proposed Team Members */}
                      <div className="text-xs text-slate-700">
                        <span className="font-bold text-slate-500">
                          ทีมที่เสนอ:{' '}
                        </span>
                        <span className="font-bold text-slate-900">
                          {teamNames.join(' · ')}
                        </span>
                      </div>

                      {/* Individual Player Votes Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 border-t border-slate-200/80">
                        {players.map((p) => {
                          const choice = record.votes[p.id];
                          const isApprove = choice === 'approve';
                          const isReject = choice === 'reject';

                          return (
                            <div
                              key={p.id}
                              className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                                isApprove
                                  ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                                  : isReject
                                  ? 'bg-rose-50/90 border-rose-200 text-rose-950'
                                  : 'bg-white border-slate-200 text-slate-400'
                              }`}
                            >
                              <span className="truncate font-semibold">
                                {p.name}
                              </span>
                              <span
                                className={`inline-flex items-center gap-0.5 font-extrabold shrink-0 whitespace-nowrap ${
                                  isApprove
                                    ? 'text-emerald-700'
                                    : isReject
                                    ? 'text-rose-700'
                                    : 'text-slate-400'
                                }`}
                              >
                                {isApprove ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    เห็นชอบ
                                  </>
                                ) : isReject ? (
                                  <>
                                    <X className="w-3.5 h-3.5" />
                                    ค้าน
                                  </>
                                ) : (
                                  '-'
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </BaseModal>
  );
};
