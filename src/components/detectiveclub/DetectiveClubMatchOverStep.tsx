import React from 'react';
import { Trophy, RotateCcw, Award } from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import {
  CompactVerdictHeader,
  CompactVerdictRoster,
  ExpandableVerdictRow,
} from '../common/MinimalVerdict';

export interface DetectiveClubMatchOverStepProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  isLoading: boolean;
  onRestartMatch: () => Promise<void>;
}

export const DetectiveClubMatchOverStep: React.FC<
  DetectiveClubMatchOverStepProps
> = ({
  currentRoom,
  players,
  currentUid,
  isHost,
  isLoading,
  onRestartMatch,
}) => {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const scores = currentRoom.dcScores || {};
  const winnerIds = currentRoom.dcMatchWinnerIds || [];
  const winnerNames = currentRoom.dcMatchWinnerNames || [];
  const roundCount = currentRoom.dcRoundNumber || 1;

  const sortedPlayers = [...players].sort(
    (a, b) => (scores[b.id] ?? b.dcTotalScore ?? 0) - (scores[a.id] ?? a.dcTotalScore ?? 0)
  );

  const isMeChampion = winnerIds.includes(currentUid);
  const myVp = scores[currentUid] ?? 0;

  return (
    <div className="space-y-4">
      <CompactVerdictHeader
        theme="amber"
        kicker={`สรุปแชมป์ประจำโต๊ะ · เล่นครบ ${roundCount} รอบ`}
        emoji="🏆"
        title={
          winnerNames.length > 1
            ? `แชมป์ร่วม: ${winnerNames.join(' & ')}`
            : `แชมป์สมาคมนักสืบ: ${winnerNames[0] || sortedPlayers[0]?.name || '-'}`
        }
        subtitle="บันทึกคะแนนอันดับ ELO ประจำโต๊ะเข้าสู่ Leaderboard เรียบร้อยแล้ว"
        personalResult={{
          won: isMeChampion,
          label: isMeChampion ? '👑 คุณคือแชมป์ประจำโต๊ะ!' : '🏅 คะแนนรวมของคุณ',
          pointsText: `${myVp} VP`,
        }}
        facts={[
          {
            label: '🏆 คะแนนสูงสุด',
            value: `${
              scores[sortedPlayers[0]?.id || ''] ??
              sortedPlayers[0]?.dcTotalScore ??
              0
            } VP`,
            sub: `${winnerNames.length || 1} ผู้ชนะ`,
          },
          {
            label: '🎲 จำนวนรอบทั้งหมด',
            value: `${roundCount} รอบ`,
            sub: 'ครบสมบูรณ์ทั้งแมตช์',
          },
        ]}
      />

      <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-xs font-bold text-emerald-900">
        <Award className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          ระบบอัปเดตคะแนน ELO Leaderboard ประจำแมตช์เรียบร้อยแล้ว (1 ครั้งต่อ 1 แมตช์)
        </span>
      </div>

      <CompactVerdictRoster title={`ตารางอันดับแชมป์ (${sortedPlayers.length} คน)`}>
        {sortedPlayers.map((p, idx) => {
          const totalVp = scores[p.id] ?? p.dcTotalScore ?? 0;
          const isChampion = winnerIds.includes(p.id);
          return (
            <ExpandableVerdictRow
              key={p.id}
              isExpanded={expandedId === p.id}
              onToggle={() =>
                setExpandedId((prev) => (prev === p.id ? null : p.id))
              }
              name={`#${idx + 1} ${p.name}`}
              isMe={p.id === currentUid}
              avatarUrl={p.avatarUrl}
              roleEmoji={isChampion ? '🏆' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🕵️'}
              roleShort={isChampion ? 'แชมป์ประจำโต๊ะ' : `อันดับ ${idx + 1}`}
              rightValue={`${totalVp} VP`}
              rightTone={isChampion ? 'win' : 'neutral'}
              highlightTone={isChampion ? 'win' : 'none'}
              details={[
                { label: 'อันดับ', value: `#${idx + 1}` },
                { label: 'Victory Points รวม', value: `${totalVp} VP` },
                {
                  label: 'สถานะ ELO',
                  value: isChampion ? 'ผู้ชนะ (+ELO)' : 'ผู้ร่วมเล่น',
                },
              ]}
            />
          );
        })}
      </CompactVerdictRoster>

      {isHost ? (
        <button
          type="button"
          disabled={isLoading}
          onClick={onRestartMatch}
          className="w-full py-3.5 px-5 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-amber-950 font-black text-sm rounded-2xl transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2 min-h-[48px]"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>🔄 เริ่มแมตช์ใหม่ (รีเซ็ต 0 VP)</span>
        </button>
      ) : (
        <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-2xl text-center text-xs font-bold text-amber-900 flex items-center justify-center gap-2">
          <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
          <span>รอโฮสต์กดเริ่มแมตช์ใหม่ หรือออกจากห้องได้ตามต้องการ</span>
        </div>
      )}
    </div>
  );
};
