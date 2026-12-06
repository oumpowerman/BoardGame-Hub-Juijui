import { useEffect, useRef } from 'react';
import { AVALON_QUEST_MATRIX } from '../../data/avalonRules';
import {
  FirestorePlayer,
  FirestoreRoom,
  isAutoControlledSeat,
} from '../../firebase/tableService';
import {
  advanceFromAvalonVoteResult,
  pickBotAssassinationTarget,
  pickBotProposedTeam,
  proposeAvalonTeam,
  resolveBotAvalonQuestVotes,
  resolveBotAvalonTeamVotes,
  submitAvalonAssassination,
} from '../../firebase/table/avalonService';

const VOTE_RESULT_DISPLAY_MS = 4500;

/**
 * Host-driven automation hook that eliminates every Avalon soft-lock:
 * 1. Bot Leader proposes a quest team automatically
 * 2. Remaining Bot voters resolve team votes automatically
 * 3. Synchronized Team Vote Result screen auto-advances after 4.5s
 * 4. All-Bot (or bot-remaining) Quest Teams submit quest cards automatically
 * 5. Bot Assassin selects a Good target automatically during Assassination phase
 */
export function useAvalonBotAutomation(
  room: FirestoreRoom | null,
  players: FirestorePlayer[],
  currentUid: string
): void {
  const isHost = Boolean(room && room.hostId === currentUid);
  const lastFiredActionKeyRef = useRef<string>('');

  // Reset guard whenever room changes
  useEffect(() => {
    lastFiredActionKeyRef.current = '';
  }, [room?.id]);

  // 1. Bot Leader Team Selection
  useEffect(() => {
    if (!isHost || !room || room.status !== 'avalon_team_selection') return;
    if (players.length === 0) return;

    const leader = players.find((p) => p.id === room.avalonLeaderId);
    if (!leader || !isAutoControlledSeat(leader, currentUid)) return;

    const actionKey = `leader_${room.id}_q${room.avalonCurrentQuestIndex || 0}_r${room.avalonRejectedTeamsCount || 0}_${leader.id}`;
    if (lastFiredActionKeyRef.current === actionKey) return;

    const timer = window.setTimeout(() => {
      lastFiredActionKeyRef.current = actionKey;
      const totalPlayers = Math.min(10, Math.max(5, players.length));
      const matrix = AVALON_QUEST_MATRIX[totalPlayers] || AVALON_QUEST_MATRIX[5];
      const questIdx = room.avalonCurrentQuestIndex || 0;
      const teamSize = matrix.quests[questIdx]?.teamSize || 2;
      const chosenIds = pickBotProposedTeam(leader, players, teamSize);
      void proposeAvalonTeam(room.id, chosenIds);
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [
    isHost,
    room?.id,
    room?.status,
    room?.avalonLeaderId,
    room?.avalonCurrentQuestIndex,
    room?.avalonRejectedTeamsCount,
    players,
    currentUid,
  ]);

  // 2. Remaining Bot Team Votes
  useEffect(() => {
    if (!isHost || !room || room.status !== 'avalon_team_vote') return;
    if (players.length === 0) return;

    const votes = room.avalonTeamVotes || {};
    const unvoted = players.filter((p) => !votes[p.id]);
    if (unvoted.length === 0) return;
    const onlyBotsLeft = unvoted.every((p) =>
      isAutoControlledSeat(p, currentUid)
    );
    if (!onlyBotsLeft) return;

    const actionKey = `teamvote_${room.id}_q${room.avalonCurrentQuestIndex || 0}_r${room.avalonRejectedTeamsCount || 0}_${Object.keys(votes).length}`;
    if (lastFiredActionKeyRef.current === actionKey) return;

    const timer = window.setTimeout(() => {
      lastFiredActionKeyRef.current = actionKey;
      void resolveBotAvalonTeamVotes(room.id);
    }, 900);

    return () => window.clearTimeout(timer);
  }, [
    isHost,
    room?.id,
    room?.status,
    room?.avalonTeamVotes,
    room?.avalonCurrentQuestIndex,
    room?.avalonRejectedTeamsCount,
    players,
    currentUid,
  ]);

  // 3. Synchronized Team Vote Result Auto-Advance (4.5s)
  useEffect(() => {
    if (!isHost || !room || room.status !== 'avalon_team_vote_result') return;

    const historyLen = room.avalonVoteHistory?.length || 0;
    const actionKey = `voteresult_${room.id}_h${historyLen}`;
    if (lastFiredActionKeyRef.current === actionKey) return;

    const timer = window.setTimeout(() => {
      lastFiredActionKeyRef.current = actionKey;
      void advanceFromAvalonVoteResult(room.id);
    }, VOTE_RESULT_DISPLAY_MS);

    return () => window.clearTimeout(timer);
  }, [
    isHost,
    room?.id,
    room?.status,
    room?.avalonVoteHistory?.length,
  ]);

  // 4. All-Bot (or Bot-Remaining) Quest Card Submission
  useEffect(() => {
    if (!isHost || !room || room.status !== 'avalon_quest_vote') return;
    const teamIds = room.avalonProposedTeamIds || [];
    if (teamIds.length === 0 || players.length === 0) return;

    const teamMembers = players.filter((p) => teamIds.includes(p.id));
    const questVotes = room.avalonQuestVotes || {};
    const unvotedMembers = teamMembers.filter((m) => !questVotes[m.id]);
    if (unvotedMembers.length === 0) return;

    const onlyBotsLeft = unvotedMembers.every((m) =>
      isAutoControlledSeat(m, currentUid)
    );
    if (!onlyBotsLeft) return;

    const actionKey = `questvote_${room.id}_q${room.avalonCurrentQuestIndex || 0}_${Object.keys(questVotes).length}`;
    if (lastFiredActionKeyRef.current === actionKey) return;

    const timer = window.setTimeout(() => {
      lastFiredActionKeyRef.current = actionKey;
      void resolveBotAvalonQuestVotes(room.id);
    }, 1250);

    return () => window.clearTimeout(timer);
  }, [
    isHost,
    room?.id,
    room?.status,
    room?.avalonProposedTeamIds,
    room?.avalonQuestVotes,
    room?.avalonCurrentQuestIndex,
    players,
    currentUid,
  ]);

  // 5. Bot Assassin Target Selection
  useEffect(() => {
    if (!isHost || !room || room.status !== 'avalon_assassination') return;
    if (players.length === 0) return;

    const assassin = players.find((p) => p.role === 'avalon_assassin');
    if (!assassin || !isAutoControlledSeat(assassin, currentUid)) return;

    const actionKey = `assassin_${room.id}_${assassin.id}`;
    if (lastFiredActionKeyRef.current === actionKey) return;

    const timer = window.setTimeout(() => {
      lastFiredActionKeyRef.current = actionKey;
      const targetId = pickBotAssassinationTarget(players);
      if (targetId) {
        void submitAvalonAssassination(room.id, targetId);
      }
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [isHost, room?.id, room?.status, players, currentUid]);
}
