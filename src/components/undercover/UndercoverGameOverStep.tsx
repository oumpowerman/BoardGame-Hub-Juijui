import React, { useState } from 'react';
import { motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import {
  CompactVerdictHeader,
  CompactVerdictRoster,
  ExpandableVerdictRow,
} from '../common/MinimalVerdict';

interface UndercoverGameOverStepProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  isLoading: boolean;
  onRematch: () => void;
}

export const UndercoverGameOverStep: React.FC<UndercoverGameOverStepProps> = ({
  currentRoom,
  players,
  currentUid,
  isHost,
  isLoading,
  onRematch,
}) => {
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const eliminatedIds = currentRoom.undercoverEliminatedIds || [];
  const winnerTeam = currentRoom.winnerTeam;

  const isPlayerWinner = (p: FirestorePlayer): boolean => {
    if (winnerTeam === 'civilians') return p.role === 'undercover_civilian';
    if (winnerTeam === 'undercover') return p.role === 'undercover_spy';
    if (winnerTeam === 'mr_white') return p.role === 'undercover_mrwhite';
    return false;
  };

  const myPlayer = players.find((p) => p.id === currentUid);
  const myWon = myPlayer ? isPlayerWinner(myPlayer) : false;

  const getRoleMeta = (role?: string) => {
    if (role === 'undercover_spy') {
      return { emoji: '🕶️', short: 'สายลับ', full: 'สายลับ (Undercover)' };
    }
    if (role === 'undercover_mrwhite') {
      return { emoji: '👑', short: 'Mr. White', full: 'มิสเตอร์ไวท์ (Mr. White)' };
    }
    return { emoji: '🧑‍🌾', short: 'พลเมือง', full: 'พลเมือง (Civilian)' };
  };

  const headerConfig =
    winnerTeam === 'civilians'
      ? {
          theme: 'emerald' as const,
          emoji: '🎉',
          title: 'ฝ่ายพลเมือง (Civilians) ชนะ!',
          subtitle: 'จับสายลับและ Mr. White ออกจากโต๊ะได้สำเร็จ',
        }
      : winnerTeam === 'undercover'
      ? {
          theme: 'rose' as const,
          emoji: '🕶️',
          title: 'ฝ่ายสายลับ (Undercover) ชนะ!',
          subtitle: 'สายลับแฝงตัวจนมีจำนวนไม่น้อยกว่าพลเมือง',
        }
      : {
          theme: 'amber' as const,
          emoji: '👑',
          title: 'มิสเตอร์ไวท์ (Mr. White) ชนะเดี่ยว!',
          subtitle: 'Mr. White ทายคำลับของพลเมืองถูกต้อง',
        };

  const sortedPlayers = [...players].sort((a, b) => {
    const aWin = isPlayerWinner(a) ? 1 : 0;
    const bWin = isPlayerWinner(b) ? 1 : 0;
    return bWin - aWin;
  });

  const myMeta = getRoleMeta(myPlayer?.role);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-3"
    >
      <CompactVerdictHeader
        theme={headerConfig.theme}
        kicker="ผลการตัดสิน Undercover"
        emoji={headerConfig.emoji}
        title={headerConfig.title}
        subtitle={headerConfig.subtitle}
        personalResult={
          myPlayer
            ? {
                won: myWon,
                label: `${myWon ? '🎉 คุณชนะ' : '😅 คุณแพ้'} · ${myMeta.emoji} ${myMeta.short}`,
                pointsText: myPlayer.undercoverWord || 'ไม่มีคำลับ',
              }
            : undefined
        }
        facts={[
          {
            label: '🧑‍🌾 คำของพลเมือง',
            value: currentRoom.undercoverCivilianWord || '-',
          },
          {
            label: '🕶️ คำของสายลับ',
            value: currentRoom.undercoverSpyWord || '-',
          },
        ]}
      />

      <CompactVerdictRoster title={`เฉลยบทบาท & คำศัพท์ (${players.length} คน)`}>
        {sortedPlayers.map((p) => {
          const meta = getRoleMeta(p.role);
          const won = isPlayerWinner(p);
          const isEliminated = eliminatedIds.includes(p.id);
          const targetPlayer = players.find((t) => t.id === p.voteTargetId);

          const statusNotes: string[] = [];
          if (won) statusNotes.push('ชนะ');
          statusNotes.push(isEliminated ? 'ถูกโหวตออก' : 'รอด');

          return (
            <ExpandableVerdictRow
              key={p.id}
              isExpanded={expandedPlayerId === p.id}
              onToggle={() =>
                setExpandedPlayerId((prev) => (prev === p.id ? null : p.id))
              }
              name={p.name}
              isMe={p.id === currentUid}
              avatarUrl={p.avatarUrl}
              roleEmoji={meta.emoji}
              roleShort={meta.short}
              statusNote={statusNotes.join(' · ')}
              rightValue={p.undercoverWord || 'ไม่มีคำ'}
              rightTone={won ? 'win' : isEliminated ? 'alert' : 'neutral'}
              highlightTone={won ? 'win' : isEliminated ? 'accused' : 'none'}
              details={[
                { label: 'บทบาท', value: meta.full },
                { label: 'คำศัพท์ที่ถือ', value: p.undercoverWord || 'ไม่มีคำ' },
                {
                  label: 'สถานะท้ายเกม',
                  value: isEliminated ? 'ถูกโหวตออกระหว่างเกม' : 'อยู่รอดจนจบเกม',
                },
                {
                  label: 'โหวตล่าสุด',
                  value: targetPlayer ? targetPlayer.name : '—',
                },
              ]}
            />
          );
        })}
      </CompactVerdictRoster>

      {isHost && (
        <button
          type="button"
          onClick={onRematch}
          disabled={isLoading}
          className="w-full py-3.5 px-6 rounded-2xl bg-violet-500 hover:bg-violet-600 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-all cursor-pointer min-h-[48px]"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>เล่นใหม่อีกตา (สับคำ & บทบาทใหม่)</span>
        </button>
      )}
    </motion.div>
  );
};
