import React, { useState } from 'react';
import { RotateCcw, ChevronDown, Trophy, Users } from 'lucide-react';
import {
  FirestoreRoom,
  FirestorePlayer,
  isDetectiveBotPlayer,
} from '../../firebase/tableService';
import {
  CompactVerdictHeader,
  CompactVerdictRoster,
  ExpandableVerdictRow,
} from '../common/MinimalVerdict';

interface DetectiveClubScoringStepProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  isLoading: boolean;
  roundNumber: number;
  onRematch: () => void;
  onFinishMatch: () => void;
}

export const DetectiveClubScoringStep: React.FC<
  DetectiveClubScoringStepProps
> = ({
  currentRoom,
  players,
  currentUid,
  isHost,
  isLoading,
  roundNumber,
  onRematch,
  onFinishMatch,
}) => {
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [showRulesHelp, setShowRulesHelp] = useState<boolean>(false);

  const summary = currentRoom.dcRoundSummary;
  const scores = currentRoom.dcScores || {};
  const votes = currentRoom.dcVotes || {};
  const conspiratorId = currentRoom.dcConspiratorId || '';
  const detectiveVoters = players.filter(
    (p) => p.id !== currentRoom.dcActivePlayerId && p.id !== conspiratorId
  );
  const votesForConspirator = detectiveVoters.filter(
    (p) => votes[p.id] === conspiratorId
  ).length;

  const sortedPlayers = [...players].sort(
    (a, b) => (scores[b.id] || 0) - (scores[a.id] || 0)
  );

  // Active Player rotation progress across non-bot human players
  const humanPlayers = players.filter((p) => !isDetectiveBotPlayer(p));
  const rotationPool = humanPlayers.length > 0 ? humanPlayers : players;
  const activeHistorySet = new Set(currentRoom.dcActiveHistoryIds || []);
  if (currentRoom.dcActivePlayerId) {
    activeHistorySet.add(currentRoom.dcActivePlayerId);
  }
  const rotatedCount = rotationPool.filter((p) =>
    activeHistorySet.has(p.id)
  ).length;

  const myRoundGain = summary?.pointsAwarded?.[currentUid] || 0;
  const myTotalVp = scores[currentUid] || 0;
  const isMeActive = currentUid === currentRoom.dcActivePlayerId;
  const isMeConspirator = currentUid === currentRoom.dcConspiratorId;
  const myRoleShort = isMeActive
    ? 'ผู้ตั้งโจทย์'
    : isMeConspirator
    ? 'Conspirator'
    : 'นักสืบ';
  const myEmoji = isMeActive ? '👑' : isMeConspirator ? '🎭' : '🕵️';

  return (
    <div className="space-y-3">
      <CompactVerdictHeader
        theme={summary?.caught ? 'emerald' : 'rose'}
        kicker={`รอบที่ ${roundNumber} · ${
          summary?.caught
            ? `จับตัวได้ (${votesForConspirator} เสียง)`
            : `รอดตัวไปได้ (${votesForConspirator} เสียง)`
        }`}
        emoji={summary?.caught ? '🎉' : '🕵️‍♂️'}
        title={
          summary?.caught
            ? 'จับตัว Conspirator สำเร็จ!'
            : 'Conspirator เนียนรอดสำเร็จ!'
        }
        subtitle={`เตรียมเก็บไพ่หน้าตัวเอง 2 ใบทิ้ง แล้วจั่วใหม่ให้ครบ 6 ใบก่อนเริ่มรอบหน้า`}
        personalResult={{
          won: myRoundGain > 0,
          label: `ผลของคุณ · ${myEmoji} ${myRoleShort}`,
          pointsText: `+${myRoundGain} VP (รวม ${myTotalVp})`,
        }}
        facts={[
          {
            label: '🎭 Conspirator ตัวจริง',
            value: summary?.conspiratorName || '-',
            sub: summary?.caught ? 'โดนชี้ตัว ≥ 2 เสียง' : 'โดนชี้ตัว ≤ 1 เสียง',
          },
          {
            label: '🔑 คำศัพท์ลับรอบนี้',
            value: summary?.secretWord || '-',
          },
        ]}
      />

      {/* Active Player Rotation Progress & Cumulative VP Note */}
      <div className="px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-amber-950">
          <Users className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>
            หมุนเวียนผู้ตั้งโจทย์แล้ว {rotatedCount}/{rotationPool.length} คน
          </span>
        </div>
        <span className="text-[11px] font-semibold text-amber-800">
          คะแนนสะสมต่อเนื่อง · คิด ELO เมื่อโฮสต์กดจบแมตช์
        </span>
      </div>

      <CompactVerdictRoster title={`อันดับคะแนนสะสม (${players.length} คน)`}>
        {sortedPlayers.map((p, index) => {
          const roundGain = summary?.pointsAwarded?.[p.id] || 0;
          const totalVp = scores[p.id] || 0;
          const isPActive = p.id === currentRoom.dcActivePlayerId;
          const isPConspirator = p.id === currentRoom.dcConspiratorId;
          const votedTarget = players.find((t) => t.id === votes[p.id]);

          const roleEmoji = isPActive ? '👑' : isPConspirator ? '🎭' : '🕵️';
          const roleShort = isPActive
            ? 'ผู้ตั้งโจทย์'
            : isPConspirator
            ? 'Conspirator'
            : 'นักสืบ';

          return (
            <ExpandableVerdictRow
              key={p.id}
              isExpanded={expandedPlayerId === p.id}
              onToggle={() =>
                setExpandedPlayerId((prev) => (prev === p.id ? null : p.id))
              }
              name={`#${index + 1} ${p.name}`}
              isMe={p.id === currentUid}
              avatarUrl={p.avatarUrl}
              roleEmoji={roleEmoji}
              roleShort={roleShort}
              statusNote={roundGain > 0 ? `+${roundGain} VP รอบนี้` : undefined}
              rightValue={`${totalVp} VP`}
              rightTone={roundGain > 0 ? 'win' : 'neutral'}
              highlightTone={
                roundGain > 0
                  ? 'win'
                  : isPConspirator
                  ? 'accused'
                  : 'none'
              }
              details={[
                { label: 'บทบาท', value: roleShort },
                { label: 'คะแนนรอบนี้', value: `+${roundGain} VP` },
                { label: 'คะแนนรวม', value: `${totalVp} VP` },
                {
                  label: 'โหวตชี้ตัว',
                  value: isPActive
                    ? 'ผู้ตั้งโจทย์ไม่ได้โหวต'
                    : votedTarget
                    ? votedTarget.name
                    : '—',
                },
              ]}
            />
          );
        })}
      </CompactVerdictRoster>

      {/* Collapsible Scoring Rule & Card Refill Reminder */}
      <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRulesHelp((prev) => !prev)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-amber-950 cursor-pointer"
        >
          <span>🃏 เกณฑ์คะแนน VP &amp; วิธีเก็บไพ่จั่วใหม่</span>
          <ChevronDown
            className={`w-4 h-4 text-amber-700 transition-transform duration-150 ${
              showRulesHelp ? 'rotate-180' : ''
            }`}
          />
        </button>
        {showRulesHelp && (
          <div className="px-3.5 pb-3 pt-1 border-t border-amber-200/60 text-[11px] text-slate-700 space-y-1">
            <div>· นักสืบที่ทายถูกได้คนละ +3 VP เสมอ</div>
            <div>
              · ถ้าคนทายถูก 0–1 คน: Conspirator +5 VP · ผู้ตั้งโจทย์ +4 VP
              (ถ้า ≥ 2 คนได้ 0 VP)
            </div>
            <div className="font-semibold text-amber-950 pt-0.5">
              เก็บไพ่รูปภาพ 2 ใบหน้าตัวเองลงกองทิ้ง แล้วจั่วใหม่คนละ 2 ใบให้ครบ 6 ใบ
            </div>
          </div>
        )}
      </div>

      {isHost && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={isLoading}
            onClick={onRematch}
            className="w-full py-3.5 px-4 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-amber-950 font-black text-xs sm:text-sm rounded-2xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2 min-h-[48px]"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>เริ่มรอบที่ {roundNumber + 1} (สลับผู้ตั้งโจทย์)</span>
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={onFinishMatch}
            className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black text-xs sm:text-sm rounded-2xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2 min-h-[48px]"
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>🏆 จบแมตช์ &amp; สรุปแชมป์ประจำโต๊ะ</span>
          </button>
        </div>
      )}
    </div>
  );
};
