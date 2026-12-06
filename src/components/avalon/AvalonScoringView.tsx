import React, { useState } from 'react';
import { History, RotateCcw, Sparkles } from 'lucide-react';
import { AVALON_ROLES_META } from '../../data/avalonRules';
import {
  AvalonQuestResult,
  FirestorePlayer,
  FirestoreRoom,
} from '../../firebase/tableService';
import {
  CompactVerdictHeader,
  CompactVerdictRoster,
  ExpandableVerdictRow,
} from '../common/MinimalVerdict';
import { AvalonQuestTracker } from './AvalonQuestTracker';

export interface AvalonScoringViewProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isHost: boolean;
  isLoading: boolean;
  onRematch: () => Promise<void>;
  onOpenVoteHistory: () => void;
  onOpenQuestReveal: (result: AvalonQuestResult, index: number) => void;
  onOpenSecretPeek: () => void;
}

export const AvalonScoringView: React.FC<AvalonScoringViewProps> = ({
  currentRoom,
  players,
  currentUid,
  isHost,
  isLoading,
  onRematch,
  onOpenVoteHistory,
  onOpenQuestReveal,
  onOpenSecretPeek,
}) => {
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);

  const isGoodWin = currentRoom.winnerTeam === 'good';
  const myPlayer = players.find((p) => p.id === currentUid);
  const myMeta = AVALON_ROLES_META[myPlayer?.role || 'avalon_loyal_servant'];
  const myWon =
    (isGoodWin && myMeta?.faction === 'good') ||
    (!isGoodWin && myMeta?.faction === 'evil');

  const sortedPlayers = [...players].sort((a, b) => {
    const aMeta = AVALON_ROLES_META[a.role || 'avalon_loyal_servant'];
    const bMeta = AVALON_ROLES_META[b.role || 'avalon_loyal_servant'];
    const aWin =
      (isGoodWin && aMeta?.faction === 'good') ||
      (!isGoodWin && aMeta?.faction === 'evil')
        ? 1
        : 0;
    const bWin =
      (isGoodWin && bMeta?.faction === 'good') ||
      (!isGoodWin && bMeta?.faction === 'evil')
        ? 1
        : 0;
    return bWin - aWin;
  });

  const merlinPlayer = players.find((p) => p.role === 'avalon_merlin');
  const assassinTarget = players.find(
    (p) => p.id === currentRoom.avalonAssassinationTargetId
  );

  const questResults = currentRoom.avalonQuestResults || [];
  const latestQuestResult =
    questResults.length > 0 ? questResults[questResults.length - 1] : null;

  const fallbackSubtitle = currentRoom.avalonAssassinationTargetId
    ? currentRoom.avalonAssassinationSuccess
      ? 'Assassin สังหาร Merlin ได้สำเร็จ!'
      : 'Assassin ทายผิด — Merlin รอดปลอดภัย!'
    : undefined;

  return (
    <div className="space-y-4">
      <AvalonQuestTracker
        currentRoom={currentRoom}
        totalPlayers={players.length}
        onOpenQuestReveal={onOpenQuestReveal}
        onOpenVoteHistory={onOpenVoteHistory}
        onOpenSecretPeek={onOpenSecretPeek}
      />

      <CompactVerdictHeader
        theme={isGoodWin ? 'emerald' : 'rose'}
        kicker={
          isGoodWin
            ? 'VICTORY FOR ARTHUR · ฝ่ายอัศวินชนะ'
            : 'EVIL TRIUMPHS · ฝ่ายปีศาจชนะ'
        }
        emoji={isGoodWin ? '👑' : '🔥'}
        title={
          isGoodWin
            ? 'ฝ่ายอัศวินแห่งอาเธอร์ ชนะ!'
            : 'ฝ่ายปีศาจแห่งมอร์ดเร็ด ชนะ!'
        }
        subtitle={currentRoom.avalonWinReason || fallbackSubtitle}
        personalResult={
          myPlayer
            ? {
                won: myWon,
                label: `${myWon ? '🎉 คุณชนะ' : '😅 คุณแพ้'} · ${
                  myMeta?.faction === 'good' ? '🛡️' : '🔥'
                } ${myMeta?.nameTh || ''}`,
                pointsText: myWon ? '+25 ELO' : '-15 ELO',
              }
            : undefined
        }
        facts={[
          {
            label: '🧙‍♂️ Merlin ตัวจริง',
            value: merlinPlayer?.name || 'ไม่ได้เปิดใช้งาน',
          },
          {
            label: '🗡️ ผลลอบสังหาร',
            value: currentRoom.avalonAssassinationTargetId
              ? currentRoom.avalonAssassinationSuccess
                ? 'สังหาร Merlin สำเร็จ'
                : 'Merlin รอดปลอดภัย'
              : (currentRoom.avalonRejectedTeamsCount || 0) >= 5
              ? 'ปัดตกทีมครบ 5 ครั้ง'
              : 'จบตามภารกิจ',
            sub: assassinTarget ? `เป้าหมาย: ${assassinTarget.name}` : undefined,
          },
        ]}
      />

      <CompactVerdictRoster title={`เฉลยบทบาท & ELO (${players.length} คน)`}>
        {sortedPlayers.map((p) => {
          const pMeta = AVALON_ROLES_META[p.role || 'avalon_loyal_servant'];
          const isWinner =
            (isGoodWin && pMeta?.faction === 'good') ||
            (!isGoodWin && pMeta?.faction === 'evil');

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
              roleEmoji={pMeta?.faction === 'good' ? '🛡️' : '🔥'}
              roleShort={pMeta?.nameTh || 'อัศวิน'}
              statusNote={isWinner ? 'ชนะ' : 'แพ้'}
              rightValue={isWinner ? '+25 ELO' : '-15 ELO'}
              rightTone={isWinner ? 'win' : 'neutral'}
              highlightTone={isWinner ? 'win' : 'none'}
              details={[
                {
                  label: 'ฝ่าย',
                  value:
                    pMeta?.faction === 'good'
                      ? 'ฝ่ายดี (อัศวิน)'
                      : 'ฝ่ายร้าย (ปีศาจ)',
                },
                { label: 'บทบาท', value: pMeta?.nameTh || '-' },
                {
                  label: 'ผล ELO',
                  value: isWinner ? '+25 ELO' : '-15 ELO',
                },
              ]}
            />
          );
        })}
      </CompactVerdictRoster>

      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        {latestQuestResult && (
          <button
            type="button"
            onClick={() =>
              onOpenQuestReveal(
                latestQuestResult,
                latestQuestResult.questIndex
              )
            }
            className="flex-1 min-h-[48px] py-3 px-4 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold text-sm rounded-2xl transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              เปิดการ์ดภารกิจรอบตัดสิน (รอบที่ {latestQuestResult.questIndex + 1})
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenVoteHistory}
          className="flex-1 min-h-[48px] py-3 px-5 bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-950 font-bold text-sm rounded-2xl transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <History className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>ดูประวัติการโหวตทั้งเกม</span>
        </button>

        {isHost && (
          <button
            type="button"
            onClick={() => void onRematch()}
            disabled={isLoading}
            className="flex-1 min-h-[48px] py-3 px-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-black text-sm rounded-2xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>เปิดศึกรอบถัดไป (สลับหัวหน้าทีม) →</span>
          </button>
        )}
      </div>
    </div>
  );
};
