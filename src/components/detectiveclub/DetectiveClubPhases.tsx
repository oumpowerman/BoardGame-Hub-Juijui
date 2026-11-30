import React from 'react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { DetectiveClubWordEntryStep } from './DetectiveClubWordEntryStep';
import { DetectiveClubCardRoundsStep } from './DetectiveClubCardRoundsStep';
import { DetectiveClubDiscussionStep } from './DetectiveClubDiscussionStep';
import { DetectiveClubVotingStep } from './DetectiveClubVotingStep';
import { DetectiveClubScoringStep } from './DetectiveClubScoringStep';
import { DetectiveClubMatchOverStep } from './DetectiveClubMatchOverStep';

export interface DetectiveClubPhasesProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  discussionSecondsLeft: number;
  isDiscussionTimeUp: boolean;
  isLoading: boolean;
  onSubmitSecretWord: (word: string) => Promise<void>;
  onReassignActivePlayer: () => Promise<void>;
  onConfirmCardPlaced: (playerId: string) => Promise<void>;
  onAdvanceCardRound: (target: 2 | 'discussion') => Promise<void>;
  onAdvanceSpeaker: (nextSpeakerIndex: number) => Promise<void>;
  onStartVoting: () => Promise<void>;
  onSubmitVote: (targetId: string) => Promise<void>;
  onRematch: () => Promise<void>;
  onFinishMatch: () => Promise<void>;
  onRestartMatch: () => Promise<void>;
}

export const DetectiveClubPhases: React.FC<DetectiveClubPhasesProps> = ({
  currentRoom,
  players,
  currentUid,
  discussionSecondsLeft,
  isDiscussionTimeUp,
  isLoading,
  onSubmitSecretWord,
  onReassignActivePlayer,
  onConfirmCardPlaced,
  onAdvanceCardRound,
  onAdvanceSpeaker,
  onStartVoting,
  onSubmitVote,
  onRematch,
  onFinishMatch,
  onRestartMatch,
}) => {
  const myPlayer = players.find((p) => p.id === currentUid);
  const activePlayer = players.find(
    (p) => p.id === currentRoom.dcActivePlayerId
  );
  const isMeActivePlayer = currentRoom.dcActivePlayerId === currentUid;
  const isConspirator = myPlayer?.role === 'dc_conspirator';
  const isHost = currentRoom.hostId === currentUid;
  const roundNumber = currentRoom.dcRoundNumber || 1;

  // Ordered players list starting with Active Player (Informer), filtering disconnected seats
  const turnOrderIds =
    currentRoom.dcTurnOrderIds && currentRoom.dcTurnOrderIds.length > 0
      ? currentRoom.dcTurnOrderIds
      : [
          currentRoom.dcActivePlayerId || '',
          ...players
            .filter((p) => p.id !== currentRoom.dcActivePlayerId)
            .map((p) => p.id),
        ].filter(Boolean);

  const orderedPlayers = turnOrderIds
    .map((id) => players.find((p) => p.id === id))
    .filter((p): p is FirestorePlayer => Boolean(p));

  const roleBadgeLabel = isMeActivePlayer
    ? '👑 ผู้ตั้งโจทย์ (Informer)'
    : isConspirator
    ? '🎭 ผู้สมรู้ร่วมคิด (Conspirator)'
    : '🕵️ นักสืบ (Detective)';

  const secretWordDisplay =
    currentRoom.status === 'dc_word_entry'
      ? isMeActivePlayer
        ? 'กำลังตั้งคำศัพท์ลับ...'
        : 'รอรับสมุดโน้ตดิจิทัล...'
      : isConspirator
      ? '❌ หน้ากระดาษว่างเปล่า (ไม่รู้คำลับ!)'
      : `คำศัพท์ลับ: "${myPlayer?.dcNotebookWord || currentRoom.dcSecretWord}"`;

  if (currentRoom.status === 'dc_word_entry') {
    return (
      <DetectiveClubWordEntryStep
        currentRoom={currentRoom}
        activePlayer={activePlayer}
        isMeActivePlayer={isMeActivePlayer}
        isHost={isHost}
        roundNumber={roundNumber}
        isLoading={isLoading}
        onSubmitSecretWord={onSubmitSecretWord}
        onReassignActivePlayer={onReassignActivePlayer}
      />
    );
  }

  if (currentRoom.status === 'dc_card_rounds') {
    return (
      <DetectiveClubCardRoundsStep
        currentRoom={currentRoom}
        players={players}
        orderedPlayers={orderedPlayers}
        myPlayer={myPlayer}
        currentUid={currentUid}
        roundNumber={roundNumber}
        isMeActivePlayer={isMeActivePlayer}
        isConspirator={isConspirator}
        isHost={isHost}
        isLoading={isLoading}
        roleBadgeLabel={roleBadgeLabel}
        secretWordDisplay={secretWordDisplay}
        onConfirmCardPlaced={onConfirmCardPlaced}
        onAdvanceCardRound={onAdvanceCardRound}
      />
    );
  }

  if (currentRoom.status === 'dc_discussion') {
    return (
      <DetectiveClubDiscussionStep
        currentRoom={currentRoom}
        orderedPlayers={orderedPlayers}
        activePlayer={activePlayer}
        currentUid={currentUid}
        discussionSecondsLeft={discussionSecondsLeft}
        isDiscussionTimeUp={isDiscussionTimeUp}
        isMeActivePlayer={isMeActivePlayer}
        isConspirator={isConspirator}
        isHost={isHost}
        isLoading={isLoading}
        roleBadgeLabel={roleBadgeLabel}
        secretWordDisplay={secretWordDisplay}
        onAdvanceSpeaker={onAdvanceSpeaker}
        onStartVoting={onStartVoting}
      />
    );
  }

  if (currentRoom.status === 'dc_voting') {
    return (
      <DetectiveClubVotingStep
        currentRoom={currentRoom}
        players={players}
        currentUid={currentUid}
        roundNumber={roundNumber}
        isMeActivePlayer={isMeActivePlayer}
        isConspirator={isConspirator}
        isLoading={isLoading}
        onSubmitVote={onSubmitVote}
      />
    );
  }

  if (currentRoom.status === 'dc_scoring') {
    return (
      <DetectiveClubScoringStep
        currentRoom={currentRoom}
        players={players}
        currentUid={currentUid}
        isHost={isHost}
        isLoading={isLoading}
        roundNumber={roundNumber}
        onRematch={onRematch}
        onFinishMatch={onFinishMatch}
      />
    );
  }

  if (currentRoom.status === 'dc_match_over') {
    return (
      <DetectiveClubMatchOverStep
        currentRoom={currentRoom}
        players={players}
        currentUid={currentUid}
        isHost={isHost}
        isLoading={isLoading}
        onRestartMatch={onRestartMatch}
      />
    );
  }

  return null;
};
