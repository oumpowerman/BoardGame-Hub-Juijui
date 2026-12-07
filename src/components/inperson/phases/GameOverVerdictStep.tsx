import React, { useState } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, Trophy } from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../../firebase/tableService';
import { getCheeseThiefRoleDetails } from './phaseUtils';
import {
  CompactVerdictHeader,
  CompactVerdictRoster,
  ExpandableVerdictRow,
  VerdictTheme,
} from '../../common/MinimalVerdict';
import {
  CheeseThiefFamilyPenaltyCard,
  getPlayerFamilyFunTitle,
} from '../../cheesethief/CheeseThiefFamilyAndCutscenes';

interface GameOverVerdictStepProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  isLoading: boolean;
  onPlayAgain: () => void;
  onOpenScoreModal?: () => void;
}

function getShortRoleLabel(role?: string, isFollower?: boolean): string {
  if (role === 'cheese_thief') return 'จอมโจรชีส';
  if (role === 'fall_mouse') return 'Fall Mouse';
  if (isFollower) return 'ลูกน้องจอมโจร';
  return 'หนูขี้เซา';
}

export const GameOverVerdictStep: React.FC<GameOverVerdictStepProps> = ({
  currentRoom,
  players,
  currentUid,
  isLoading,
  onPlayAgain,
  onOpenScoreModal,
}) => {
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);

  const scoresMap = currentRoom.ctScores || {};
  const roundScoresMap = currentRoom.ctRoundScores || {};
  const roundNum = currentRoom.ctRoundNumber || 1;
  const winnerTeam = currentRoom.winnerTeam;

  const isPlayerWinner = (p: FirestorePlayer): boolean => {
    const isFollower =
      Boolean(p.isFollower) || Boolean(currentRoom.followerIds?.includes(p.id));
    if (winnerTeam === 'fall_mouse') return p.role === 'fall_mouse';
    if (winnerTeam === 'mice') return p.role === 'sleepy_mouse' && !isFollower;
    if (winnerTeam === 'thief') return p.role === 'cheese_thief' || isFollower;
    return (roundScoresMap[p.id] || 0) > 0;
  };

  const voteCounts: Record<string, number> = {};
  players.forEach((voter) => {
    if (voter.voteTargetId) {
      voteCounts[voter.voteTargetId] =
        (voteCounts[voter.voteTargetId] || 0) + 1;
    }
  });

  const playerNameById: Record<string, string> = {};
  players.forEach((p) => {
    playerNameById[p.id] = p.name;
  });

  const accusedPlayer = players.find(
    (p) => p.id === currentRoom.accusedPlayerId
  );
  const thiefPlayer = players.find((p) => p.role === 'cheese_thief');
  const myPlayer = players.find((p) => p.id === currentUid);
  const myWon = myPlayer ? isPlayerWinner(myPlayer) : false;
  const myRoundPts = myPlayer ? roundScoresMap[myPlayer.id] || 0 : 0;
  const myIsFollower =
    Boolean(myPlayer?.isFollower) ||
    Boolean(myPlayer && currentRoom.followerIds?.includes(myPlayer.id));
  const myRoleInfo = myPlayer
    ? getCheeseThiefRoleDetails(myPlayer.role, myIsFollower)
    : null;
  const myShortRole = myPlayer
    ? getShortRoleLabel(myPlayer.role, myIsFollower)
    : '';

  const sortedPlayers = [...players].sort((a, b) => {
    const aWin = isPlayerWinner(a) ? 1 : 0;
    const bWin = isPlayerWinner(b) ? 1 : 0;
    if (aWin !== bWin) return bWin - aWin;

    const aPts = roundScoresMap[a.id] || 0;
    const bPts = roundScoresMap[b.id] || 0;
    if (aPts !== bPts) return bPts - aPts;

    const aAcc = a.id === currentRoom.accusedPlayerId ? 1 : 0;
    const bAcc = b.id === currentRoom.accusedPlayerId ? 1 : 0;
    return bAcc - aAcc;
  });

  const headerConfig: {
    theme: VerdictTheme;
    emoji: string;
    title: string;
    subtitle: string;
  } =
    winnerTeam === 'fall_mouse'
      ? {
          theme: 'purple',
          emoji: '🃏',
          title: 'Fall Mouse ชนะเดี่ยว!',
          subtitle: 'ถูกโหวตมากที่สุด จึงพลิกเกมชนะเดี่ยวทันที',
        }
      : winnerTeam === 'mice'
      ? {
          theme: 'emerald',
          emoji: '🏆',
          title: 'ฝ่ายหนูขี้เซาชนะ!',
          subtitle: 'จับตัวจอมโจรชีสได้สำเร็จทั้งโต๊ะ',
        }
      : {
          theme: 'amber',
          emoji: '🧀',
          title: 'ฝ่ายจอมโจรชีสชนะ!',
          subtitle: 'จอมโจรไม่ถูกเปิดโปง ชนะร่วมกับลูกน้อง',
        };

  const accusedIsFollower =
    Boolean(accusedPlayer?.isFollower) ||
    Boolean(
      accusedPlayer && currentRoom.followerIds?.includes(accusedPlayer.id)
    );

  return (
    <motion.div
      key="phase-game-over"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="space-y-3.5"
    >
      {/* 1. Glanceable Top Summary */}
      <CompactVerdictHeader
        theme={headerConfig.theme}
        kicker={`STEP 6 · สรุปผลรอบที่ ${roundNum}`}
        emoji={headerConfig.emoji}
        title={headerConfig.title}
        subtitle={headerConfig.subtitle}
        personalResult={
          myPlayer && myRoleInfo
            ? {
                won: myWon,
                label: `${myWon ? '🎉 คุณชนะ' : '😅 คุณแพ้'} · ${
                  myRoleInfo.emoji
                } ${myShortRole} (${getPlayerFamilyFunTitle(
                  myPlayer,
                  currentRoom
                )})`,
                pointsText: myRoundPts > 0 ? `+${myRoundPts} แต้ม` : '0 แต้ม',
              }
            : undefined
        }
        facts={[
          {
            label: currentRoom.stolenHour
              ? `🧀 จอมโจร (ตี ${currentRoom.stolenHour}:00 น.)`
              : '🧀 จอมโจรชีส',
            value: thiefPlayer ? thiefPlayer.name : '-',
            sub: thiefPlayer
              ? `รวม ${scoresMap[thiefPlayer.id] || 0} แต้ม`
              : undefined,
          },
          {
            label: '🎯 ถูกโหวตมากที่สุด',
            value: accusedPlayer ? accusedPlayer.name : 'ไม่มี',
            sub: accusedPlayer
              ? `${
                  voteCounts[accusedPlayer.id] || 0
                } โหวต · ${getShortRoleLabel(
                  accusedPlayer.role,
                  accusedIsFollower
                )}`
              : undefined,
          },
        ]}
      />

      {/* 2. Interactive Family Cute Penalty Spinner Card */}
      <CheeseThiefFamilyPenaltyCard lightTheme />

      {/* 3. Minimal 1-Row-Per-Player Expandable Table with Family Fun Titles */}
      <CompactVerdictRoster title={`รายชื่อและฉายาประจำบ้าน (${players.length} คน)`}>
        {sortedPlayers.map((p) => {
          const isAccused = currentRoom.accusedPlayerId === p.id;
          const isFollower =
            Boolean(p.isFollower) ||
            Boolean(currentRoom.followerIds?.includes(p.id));
          const roleInfo = getCheeseThiefRoleDetails(p.role, isFollower);
          const roundPts = roundScoresMap[p.id] || 0;
          const totalPts = scoresMap[p.id] || 0;
          const won = isPlayerWinner(p);
          const votesReceived = voteCounts[p.id] || 0;
          const votedForName = p.voteTargetId
            ? playerNameById[p.voteTargetId]
            : undefined;
          const funTitle = getPlayerFamilyFunTitle(p, currentRoom);

          const statusNotes: string[] = [funTitle];
          if (isAccused) statusNotes.push(`โดนโหวต (${votesReceived})`);

          const details = [
            {
              label: 'ฉายาประจำรอบ',
              value: funTitle,
            },
            {
              label: 'เต๋าใต้ถ้วย',
              value: p.secondaryDiceHour
                ? `ตี ${p.diceHour || '?'}:00 / ตี ${p.secondaryDiceHour}:00`
                : `ตี ${p.diceHour || '?'}:00 น.`,
            },
            {
              label: 'โหวตให้',
              value: votedForName || 'ไม่ได้โหวต',
            },
            {
              label: 'คะแนนสะสม',
              value: `${totalPts} แต้ม`,
            },
          ];

          if (p.peekedTargetName) {
            details.push({
              label: 'แอบส่องถ้วย',
              value: `${p.peekedTargetName} (ตี ${p.peekedDiceValue}:00)`,
            });
          }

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
              roleEmoji={roleInfo.emoji}
              roleShort={getShortRoleLabel(p.role, isFollower)}
              statusNote={statusNotes.join(' · ') || undefined}
              rightValue={roundPts > 0 ? `+${roundPts}` : '0'}
              rightTone={roundPts > 0 ? 'win' : 'neutral'}
              highlightTone={won ? 'win' : isAccused ? 'accused' : 'none'}
              details={details}
            />
          );
        })}
      </CompactVerdictRoster>

      {/* 4. Action Buttons */}
      <div className="grid grid-cols-1 gap-2.5 pt-0.5 sm:grid-cols-2">
        <button
          type="button"
          disabled={isLoading}
          onClick={onPlayAgain}
          className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 px-4 py-3 text-sm font-extrabold text-amber-950 shadow-xs transition-all hover:bg-amber-300 active:scale-[0.98]"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          <span>เล่นรอบใหม่ทันที (สะสมแต้มต่อ)</span>
        </button>

        {onOpenScoreModal && (
          <button
            type="button"
            onClick={onOpenScoreModal}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-xs transition-all hover:bg-emerald-500 active:scale-[0.98]"
          >
            <Trophy className="h-4 w-4 shrink-0" />
            <span>จบเกม & สรุปคะแนนโต๊ะนี้</span>
          </button>
        )}
      </div>
    </motion.div>
  );
};
