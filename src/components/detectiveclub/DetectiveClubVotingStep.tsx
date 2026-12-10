import React, { useState, useEffect } from 'react';
import { Hand, Smartphone, CheckCircle2, Bot } from 'lucide-react';
import {
  FirestoreRoom,
  FirestorePlayer,
  isDetectiveBotPlayer,
} from '../../firebase/tableService';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

export interface DetectiveClubVotingStepProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  roundNumber: number;
  isMeActivePlayer: boolean;
  isConspirator: boolean;
  isLoading: boolean;
  onSubmitVote: (targetId: string) => Promise<void>;
}

export const DetectiveClubVotingStep: React.FC<
  DetectiveClubVotingStepProps
> = ({
  currentRoom,
  players,
  currentUid,
  roundNumber,
  isMeActivePlayer,
  isConspirator,
  isLoading,
  onSubmitVote,
}) => {
  const [selectedSuspectId, setSelectedSuspectId] = useState<string>('');

  useEffect(() => {
    setSelectedSuspectId('');
  }, [currentRoom.status, roundNumber]);

  const votes = currentRoom.dcVotes || {};
  const hasVoted = Boolean(votes[currentUid]);

  // Can suspect anyone except oneself and Active Player
  const eligibleSuspects = players.filter(
    (p) => p.id !== currentUid && p.id !== currentRoom.dcActivePlayerId
  );
  const requiredVoters = players.filter(
    (p) => p.id !== currentRoom.dcActivePlayerId
  );

  const handleVoteSubmit = async () => {
    if (!selectedSuspectId || hasVoted || isLoading) return;
    await onSubmitVote(selectedSuspectId);
  };

  return (
    <div className="space-y-5">
      <div className="p-4 bg-amber-500 text-amber-950 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider">
          <span className="px-2 py-1 bg-amber-700 text-white rounded-lg">
            STEP 4
          </span>
          <span>โหวตจับตัว Conspirator ในมือถือ (DIGITAL VOTING)</span>
        </div>
        <span className="text-xs font-bold bg-amber-600/30 px-2.5 py-1 rounded-lg">
          คำลับ: &ldquo;{currentRoom.dcSecretWord}&rdquo;
        </span>
      </div>

      {/* Hybrid Physical vs Digital Cue Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl flex items-start gap-3">
          <span className="p-2 bg-amber-400 text-amber-950 rounded-xl shrink-0">
            <Hand className="w-4 h-4" />
          </span>
          <div className="text-xs">
            <span className="font-black text-amber-950 block">
              🃏 ดูหลักฐานบนโต๊ะจริง
            </span>
            <span className="text-slate-700">
              เปรียบเทียบไพ่รูปภาพจริง 2 ใบหน้าผู้เล่นแต่ละคน
              ว่าของใครดูแถหรือหลุดธีมจากคำว่า{' '}
              <strong>&ldquo;{currentRoom.dcSecretWord}&rdquo;</strong> มากที่สุด
            </span>
          </div>
        </div>
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
          <span className="p-2 bg-emerald-600 text-white rounded-xl shrink-0">
            <Smartphone className="w-4 h-4" />
          </span>
          <div className="text-xs">
            <span className="font-black text-emerald-950 block">
              📱 กดโหวตในมือถือ (ไม่ต้องใช้แว่นขยายจริง)
            </span>
            <span className="text-slate-700">
              นักสืบและ Conspirator กดเลือกผู้ต้องสงสัย 1 คนในหน้าจอด้านล่าง
              (ผู้ตั้งโจทย์ไม่ต้องโหวต)
            </span>
          </div>
        </div>
      </div>

      {isMeActivePlayer ? (
        <div className="p-8 bg-white border border-amber-200 rounded-3xl text-center space-y-3 shadow-sm">
          <span className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 font-bold text-2xl flex items-center justify-center mx-auto">
            👑
          </span>
          <h3 className="text-base font-black text-slate-900">
            คุณคือผู้ตั้งโจทย์ (Informer)
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            ตามกติกา Detective Club ผู้ตั้งโจทย์จะไม่ลงคะแนนโหวต (คุณจะได้{' '}
            <strong>+4 VP</strong> ร่วมกับ Conspirator
            หากมีนักสืบจับตัว Conspirator ได้ไม่เกิน 1 คน!)
          </p>
          <div className="pt-2 text-xs font-mono font-bold text-amber-800">
            ลงคะแนนแล้ว {Object.keys(votes).length} / {requiredVoters.length} คน
          </div>
        </div>
      ) : (
        <div className="p-6 bg-white border border-amber-200 rounded-3xl space-y-5 shadow-sm">
          <div className="text-center space-y-1">
            <h3 className="text-base font-black text-slate-900">
              คุณคิดว่าใครคือ Conspirator ที่ไม่ได้รับคำศัพท์ลับ?
            </h3>
            <p className="text-xs text-slate-500">
              {isConspirator
                ? 'คุณคือ Conspirator! กดโหวตชี้ตัวคนอื่นเพื่อตีเนียนเป็นนักสืบได้เลย'
                : 'หากคุณโหวตถูกตัว Conspirator คุณจะได้รับ +3 VP ทันที!'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
            {eligibleSuspects.map((suspect) => {
              const isSelected =
                (hasVoted ? votes[currentUid] : selectedSuspectId) ===
                suspect.id;
              const isBot = isDetectiveBotPlayer(suspect);
              return (
                <button
                  key={suspect.id}
                  type="button"
                  disabled={hasVoted}
                  onClick={() => setSelectedSuspectId(suspect.id)}
                  className={`p-4 rounded-2xl border-2 text-left flex items-center justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-amber-100/80 border-amber-500 text-amber-950 font-black shadow-xs'
                      : 'bg-white hover:bg-amber-50/50 border-slate-200 text-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-sm font-extrabold flex items-center gap-1.5">
                      <span>{suspect.name}</span>
                      {isBot && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">
                          <Bot className="w-2.5 h-2.5" />
                          <span>บอท</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ผู้ต้องสงสัย (วางไพ่บนโต๊ะ 2 ใบ)
                    </div>
                  </div>
                  {isSelected && (
                    <CheckCircle2 className="w-5 h-5 text-amber-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="max-w-xs mx-auto pt-1">
            <button
              type="button"
              disabled={!selectedSuspectId || hasVoted || isLoading}
              onClick={handleVoteSubmit}
              className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-amber-950 font-black text-sm rounded-xl transition-all shadow-md cursor-pointer"
            >
              {hasVoted
                ? '✓ คุณยืนยันผลโหวตเรียบร้อยแล้ว'
                : 'ยืนยันการโหวตชี้ตัว Conspirator'}
            </button>
          </div>
        </div>
      )}

      {/* Live Voter Progress Strip */}
      <div className="p-4 bg-white border border-amber-200 rounded-2xl space-y-2.5">
        <WaitingPlayersNotice
          compact
          waitingPlayers={requiredVoters.filter((v) => !votes[v.id])}
          totalCount={requiredVoters.length}
          completedLabel="โหวตชี้ตัวแล้ว"
          waitingLabel="เหลือยังไม่กดโหวต"
          allReadyLabel="ทุกคนโหวตชี้ตัวครบแล้ว!"
        />
        <div className="text-xs font-bold text-slate-700 flex items-center justify-between">
          <span>สถานะการโหวตของผู้เล่นในโต๊ะ</span>
          <span className="font-mono text-amber-800">
            {Object.keys(votes).length}/{requiredVoters.length} คน
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {requiredVoters.map((voter) => {
            const voted = Boolean(votes[voter.id]);
            const isBot = isDetectiveBotPlayer(voter);
            return (
              <span
                key={voter.id}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                  voted
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-stone-50 border-slate-200 text-slate-500'
                }`}
              >
                {voter.name}
                {isBot ? ' (บอท)' : ''}:{' '}
                {voted ? '✓ โหวตแล้ว' : '⏳ กำลังตัดสินใจ'}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};
