import { InsiderWordCategoryId } from '../../data/insiderWords';
import { PlayableGameSlug } from '../../config/gameSlugs';

export type GamePhase =
  | 'lobby'
  | 'role_deal'
  | 'dice_roll'
  | 'night_phases'
  | 'follower_phase'
  | 'voting'
  | 'word_reveal'
  | 'question_phase'
  | 'discussion_guesser_vote'
  | 'general_vote'
  | 'game_over'
  // Undercover phases
  | 'undercover_deal'
  | 'undercover_clue'
  | 'undercover_vote'
  | 'undercover_mrwhite_guess'
  | 'undercover_game_over'
  // Detective Club phases
  | 'dc_word_entry'
  | 'dc_card_rounds'
  | 'dc_discussion'
  | 'dc_voting'
  | 'dc_scoring'
  | 'dc_match_over'
  // Avalon phases
  | 'avalon_role_reveal'
  | 'avalon_team_selection'
  | 'avalon_team_vote'
  | 'avalon_team_vote_result'
  | 'avalon_quest_vote'
  | 'avalon_quest_result'
  | 'avalon_assassination'
  | 'avalon_scoring'
  | 'avalon_game_over'
  // Hues and Cues phases
  | 'hc_clue_1'
  | 'hc_guess_1'
  | 'hc_clue_2'
  | 'hc_guess_2'
  | 'hc_scoring'
  | 'hc_game_over'
  // Dying Message phases
  | 'dm_role_deal'
  | 'dm_night_kill'
  | 'dm_victim_clue'
  | 'dm_special_roles'
  | 'dm_day_discussion'
  | 'dm_voting'
  | 'dm_round_verdict'
  | 'dm_game_over'
  // Doraemon Party Card phases
  | 'doraemon_setup'
  | 'doraemon_playing'
  | 'doraemon_game_over'
  // Saboteur 2 phases
  | 'saboteur_role_deal'
  | 'saboteur_playing'
  | 'saboteur_round_end'
  | 'saboteur_game_over'
  // Dead Last phases
  | 'dl_collusion'
  | 'dl_vote_reveal'
  | 'dl_ambush_revenge'
  | 'dl_showdown'
  | 'dl_round_end'
  | 'dl_game_over'
  // One Night Ultimate Werewolf phases
  | 'ww_deal_roles'
  | 'ww_night'
  | 'ww_discussion'
  | 'ww_voting'
  | 'ww_finished'
  // Ayutthaya: Golden Trade phases
  | 'ayu_setup'
  | 'ayu_playing'
  | 'ayu_finished'
  // Outbreak District phases
  | 'ob_action'
  | 'ob_horde_event'
  | 'ob_alpha_turn'
  | 'ob_blind_defense'
  | 'ob_defense_reveal'
  | 'ob_scapegoat_vote'
  | 'ob_infection_check'
  | 'ob_end_of_day'
  | 'ob_game_over';

export type PlayerRoleCard =
  | 'cheese_thief'
  | 'sleepy_mouse'
  | 'fall_mouse'
  | 'insider_master'
  | 'insider_traitor'
  | 'insider_common'
  // Undercover roles
  | 'undercover_civilian'
  | 'undercover_spy'
  | 'undercover_mrwhite'
  // Detective Club roles
  | 'dc_active_player'
  | 'dc_detective'
  | 'dc_conspirator'
  // Avalon roles
  | 'avalon_merlin'
  | 'avalon_percival'
  | 'avalon_loyal_servant'
  | 'avalon_assassin'
  | 'avalon_morgana'
  | 'avalon_mordred'
  | 'avalon_oberon'
  | 'avalon_minion'
  // Hues and Cues roles
  | 'hc_clue_giver'
  | 'hc_guesser'
  // Dying Message roles
  | 'dm_killer'
  | 'dm_accomplice'
  | 'dm_detective'
  | 'dm_doctor'
  | 'dm_civilian'
  // Saboteur 2 roles
  | 'sab_digger_blue'
  | 'sab_digger_green'
  | 'sab_boss'
  | 'sab_profiteer'
  | 'sab_geologist'
  | 'sab_saboteur';

export interface DyingMessageEvidenceRound {
  roundNumber: number;
  victimId: string;
  victimName: string;
  victimAvatar?: string;
  cardIds: string[]; // 3 shuffled cards (1 real + 2 fake)
  realCardId: string; // Secret until game over
  fakeCardIds: string[];
  eliminatedFakeCardId?: string; // If Forensic Doctor used skill on this round
}

export interface UndercoverClueEntry {
  round: number;
  playerId: string;
  playerName: string;
  clue: string;
  timestamp: string;
}

export interface AvalonQuestResult {
  questIndex: number;
  teamSize: number;
  successCount: number;
  failCount: number;
  passed: boolean;
}

export interface AvalonTeamVoteRecord {
  id: string;
  questIndex: number;
  attemptNumber: number;
  leaderId: string;
  leaderName: string;
  proposedTeamIds: string[];
  votes: Record<string, 'approve' | 'reject'>;
  approves: number;
  rejects: number;
  approved: boolean;
  timestamp: string;
}

export interface HuesCuesGuessEntry {
  uid: string;
  playerName: string;
  avatarUrl?: string;
  tileId: string;
  roundStep: 1 | 2;
  updatedBy?: 'phone' | 'ipad';
  updatedAt: string;
}

export interface DoraemonPlayerEntry {
  id: string;
  name: string;
  avatarUrl?: string;
  avatarEmoji?: string;
  order: number;
  cardsDrawnCount?: number;
}

export interface DoraemonDrawHistoryItem {
  cardId: string;
  playerId: string;
  playerName: string;
  timestamp: string;
}

export interface SabDraftSelection {
  playerId: string;
  roundNumber: number;
  turnIndex: number;
  cardId: string;
  rotated: boolean;
  previewCoord?: { x: number; y: number } | null;
  updatedAt: string;
}

export interface FirestoreRoom {
  id: string;
  roomCode: string;
  roomName?: string;
  gameId: PlayableGameSlug;
  hostId: string;
  hostName: string;
  status: GamePhase;
  nightHour: number; // 0 = not started, 1..6 = active night hour, 7 = morning
  stolenHour: number; // Hour cheese was stolen (1..6)
  cheeseStolen?: boolean; // Whether the thief has grabbed the cheese in their hour
  enableFallMouse?: boolean; // Special mode for 6-8 players
  followerIds?: string[]; // UIDs of players who became Followers (ลูกน้อง)
  cheeseNightDuration?: number; // Duration in seconds per night hour (default 10)
  cheeseNightPaused?: boolean; // Whether night countdown is paused by host
  // Cheese Thief iPad Table & Multi-Round Cumulative Scoreboard Fields
  ctIpadConnected?: boolean;
  ctIpadUid?: string;
  ctIpadLastSeen?: string;
  ctRoundNumber?: number;
  ctScores?: Record<string, number>;
  ctRoundScores?: Record<string, number>;
  ctWinsCount?: Record<string, number>;
  ctThiefCount?: Record<string, number>;
  ctSessionSummaryOpen?: boolean;
  // Insider Specific Fields
  wordCategory?: InsiderWordCategoryId;
  wordCategoryLabel?: string;
  secretWord?: string;
  insiderEyesOpen?: boolean;
  quizDurationSeconds?: number;
  elapsedQuizSeconds?: number;
  guesserPlayerId?: string;
  guesserPlayerName?: string;
  masterLastSignal?: 'yes' | 'no' | 'unsure' | '';
  masterSignalCount?: number;
  guesserVoteResult?: 'accused_guesser' | 'spared_guesser' | 'timeout_loss' | '';
  guesserYesVotes?: number;
  guesserNoVotes?: number;
  insiderTurnOrderIds?: string[];
  // Undercover Specific Fields
  undercoverCategory?: string;
  undercoverCategoryLabel?: string;
  undercoverCivilianWord?: string;
  undercoverSpyWord?: string;
  enableMrWhite?: boolean;
  undercoverTurnOrderIds?: string[];
  undercoverTurnIndex?: number;
  undercoverRoundNumber?: number;
  undercoverTurnPlayerId?: string;
  undercoverTurnDeadline?: string;
  clueDurationSeconds?: number;
  undercoverEliminatedIds?: string[];
  undercoverRoundVerdictPending?: boolean;
  undercoverLastEliminatedId?: string;
  undercoverLastEliminatedName?: string;
  undercoverLastEliminatedRole?: PlayerRoleCard;
  mrWhitePlayerId?: string;
  mrWhiteGuessedWord?: string;
  mrWhiteGuessSuccess?: boolean;
  undercoverHistory?: UndercoverClueEntry[];
  // Detective Club Specific Fields
  dcSecretWord?: string;
  dcActivePlayerId?: string;
  dcConspiratorId?: string;
  dcRoundNumber?: number;
  dcCardRound?: number;
  dcTurnOrderIds?: string[];
  dcTurnIndex?: number;
  dcCardPlacedPlayerIds?: string[];
  dcSpeakerIndex?: number;
  dcDiscussionDurationSeconds?: number;
  dcDiscussionDeadline?: string;
  dcActiveHistoryIds?: string[];
  dcMatchWinnerIds?: string[];
  dcMatchWinnerNames?: string[];
  dcVotes?: Record<string, string>;
  dcScores?: Record<string, number>;
  dcRoundSummary?: {
    caught: boolean;
    conspiratorName: string;
    secretWord: string;
    pointsAwarded: Record<string, number>;
  };
  // Avalon Specific Fields
  avalonTargetPlayers?: number;
  avalonRoleMode?: 'auto' | 'manual';
  avalonEnableMerlin?: boolean;
  avalonEnableAssassin?: boolean;
  avalonEnablePercival?: boolean;
  avalonEnableMorgana?: boolean;
  avalonEnableMordred?: boolean;
  avalonEnableOberon?: boolean;
  avalonLeaderId?: string;
  avalonCurrentQuestIndex?: number;
  avalonProposedTeamIds?: string[];
  avalonTeamVotes?: Record<string, 'approve' | 'reject'>;
  avalonRejectedTeamsCount?: number;
  avalonQuestVotes?: Record<string, 'success' | 'fail'>;
  avalonQuestResults?: AvalonQuestResult[];
  avalonGoodWinsCount?: number;
  avalonEvilWinsCount?: number;
  avalonAssassinationTargetId?: string;
  avalonAssassinationSuccess?: boolean;
  avalonRoleReadyIds?: string[];
  avalonVoteHistory?: AvalonTeamVoteRecord[];
  avalonPendingNextStatus?:
    | 'avalon_quest_vote'
    | 'avalon_team_selection'
    | 'avalon_scoring'
    | '';
  avalonPendingNextLeaderId?: string;
  avalonWinReason?: string;
  avalonEloRecorded?: boolean;
  // Hues and Cues Specific Fields
  hcIpadConnected?: boolean;
  hcIpadLastSeen?: string;
  hcRoundNumber?: number;
  hcClueGiverId?: string;
  hcClueGiverName?: string;
  hcSecretTileId?: string;
  hcCandidateTileIds?: string[];
  hcUsedTileIds?: string[];
  hcClue1?: string;
  hcClue2?: string;
  hcGuesses?: Record<string, HuesCuesGuessEntry>;
  hcScores?: Record<string, number>;
  hcRoundScores?: Record<string, number>;
  // Dying Message Specific Fields
  dmIpadConnected?: boolean;
  dmIpadLastSeen?: string;
  dmSpeakerMode?: 'ipad' | 'host';
  dmRoundNumber?: number;
  dmCategory?: 'all' | 'appearance' | 'personality' | 'lifestyle' | 'avatar_vibe';
  dmEnableDetective?: boolean;
  dmEnableDoctor?: boolean;
  dmEnableAccomplice?: boolean;
  dmDebateDurationSeconds?: number;
  dmKillerId?: string;
  dmKillerName?: string;
  dmAccompliceId?: string;
  dmAccompliceName?: string;
  dmDetectiveId?: string;
  dmDoctorId?: string;
  dmVictimId?: string;
  dmVictimName?: string;
  dmEvidenceRounds?: DyingMessageEvidenceRound[];
  dmDoctorSkillUsed?: boolean;
  dmDetectiveSkillDoneRound?: number;
  dmLastEliminatedId?: string;
  dmLastEliminatedName?: string;
  dmLastEliminatedRole?: PlayerRoleCard;
  dmScores?: Record<string, number>;
  winnerTeam:
    | 'mice'
    | 'thief'
    | 'fall_mouse'
    | 'commons'
    | 'insider'
    | 'civilians'
    | 'undercover'
    | 'mr_white'
    | 'detectives'
    | 'conspirator'
    | 'good'
    | 'evil'
    | 'dm_civilians'
    | 'dm_killer'
    | 'sab_blue'
    | 'sab_green'
    | 'sab_diggers'
    | 'sab_saboteurs'
    | 'dl_winner'
    | 'ww_village'
    | 'ww_werewolf'
    | 'ww_tanner'
    | 'ww_tanner_village'
    | 'ayu_winner'
    | 'ob_escape'
    | 'ob_survival'
    | 'ob_zombie'
    | 'ob_carrier'
    | 'nobody'
    | 'in_progress'
    | 'none';
  // Saboteur 2 Specific Fields
  sabIpadConnected?: boolean;
  sabIpadLastSeen?: string;
  sabSpeakerMode?: 'ipad' | 'host';
  sabTotalRounds?: 1 | 3;
  sabEnableBoss?: boolean;
  sabEnableProfiteer?: boolean;
  sabEnableGeologist?: boolean;
  sabRoundNumber?: number;
  sabTurnOrderIds?: string[];
  sabTurnIndex?: number;
  sabCurrentPlayerId?: string;
  sabDeck?: string[];
  sabDiscardCount?: number;
  sabUnusedRoles?: string[];
  sabBoard?: Record<
    string,
    {
      x: number;
      y: number;
      cardId: string;
      rotated: boolean;
      isStart?: boolean;
      isGoal?: boolean;
      goalSlotIndex?: number;
      revealed?: boolean;
      placedBy?: string;
    }
  >;
  sabLastEvent?: {
    id: string;
    type:
      | 'round_start'
      | 'place_path'
      | 'goal_stone'
      | 'goal_gold'
      | 'break_tool'
      | 'fix_tool'
      | 'map'
      | 'rockfall'
      | 'jail'
      | 'free_jail'
      | 'inspect'
      | 'swap_hats'
      | 'swap_hands'
      | 'theft'
      | 'hands_off'
      | 'discard'
      | 'discard_repair'
      | 'theft_steal'
      | 'round_end';
    actorId: string;
    actorName: string;
    targetId?: string;
    targetName?: string;
    summaryTh: string;
    highlightCoord?: string;
    timestamp: string;
  };
  sabDraftSelection?: SabDraftSelection | null;
  sabGoldScores?: Record<string, number>;
  sabPendingTheftIds?: string[];
  sabRoundSummary?: {
    roundNumber: number;
    winnerFaction: 'blue' | 'green' | 'both_diggers' | 'saboteur';
    winnerSummaryTh: string;
    crystalsOnBoard: number;
    roundGoldAwards: Record<string, number>;
    winnerPlayerIds: string[];
    theftLogs: string[];
  };
  accusedPlayerId?: string;
  // Dead Last Specific Fields
  dlIpadConnected?: boolean;
  dlIpadLastSeen?: string;
  dlSpeakerMode?: 'ipad' | 'host';
  dlCollusionDurationSeconds?: 0 | 60 | 90 | 120;
  dlTargetScore?: number;
  dlRoundNumber?: number;
  dlVoteTurnNumber?: number;
  dlGoldDeck?: number[];
  dlCenterPot?: number[];
  dlPhaseDeadline?: string | null;
  dlAliveIds?: string[];
  dlTurnStartAliveIds?: string[];
  dlPendingAmbushers?: Array<{ ambusherId: string; voterIds: string[] }>;
  dlLastVoteResult?: {
    turnNumber: number;
    votes: Record<string, string>;
    tally: Record<string, number>;
    topVoteCount: number;
    targetIds: string[];
    eliminated: Array<{
      playerId: string;
      reason:
        | 'majority_target'
        | 'minority_vote'
        | 'failed_ambush'
        | 'ambush_revenge'
        | 'no_vote';
    }>;
    summaryTh: string;
  } | null;
  dlShowdownResult?: {
    finalistAId: string;
    choiceA: 'share' | 'steal' | 'grab';
    finalistBId: string;
    choiceB: 'share' | 'steal' | 'grab';
    payouts: Record<string, number[]>;
    consolationPayouts: Record<string, number[]>;
    isDoubleSteal: boolean;
    summaryTh: string;
  } | null;
  dlRoundSummary?: {
    roundNumber: number;
    outcomeType: 'sole_survivor' | 'showdown' | 'no_survivors';
    payouts: Record<string, number[]>;
    carryoverPotCount: number;
    summaryTh: string;
  } | null;
  dlIsTiebreakerShowdown?: boolean;
  dlScores?: Record<string, number>;
  dlWinnerId?: string;
  dlWinnerName?: string;
  dlLastEvent?: {
    id: string;
    type:
      | 'round_start'
      | 'vote_reveal'
      | 'ambush_success'
      | 'ambush_revenge'
      | 'showdown_start'
      | 'showdown_reveal'
      | 'double_steal'
      | 'no_survivors'
      | 'round_end'
      | 'game_over';
    summaryTh: string;
    timestamp: string;
  } | null;
  // Doraemon (King's Cup Thai) Specific Fields
  doraemonPlayers?: DoraemonPlayerEntry[];
  doraemonTurnIndex?: number;
  doraemonCurrentPlayerId?: string;
  doraemonCurrentPlayerName?: string;
  doraemonDeck?: string[];
  doraemonCurrentCardId?: string;
  doraemonDrawHistory?: DoraemonDrawHistoryItem[];
  doraemonInitialKingCommand?: string;
  doraemonPinnedKing?: {
    playerId: string;
    playerName: string;
    command: string;
    timestamp: string;
  } | null;
  doraemonPinnedQueen?: {
    playerId: string;
    playerName: string;
    timestamp: string;
  } | null;
  doraemonPinnedJack?: {
    playerId: string;
    playerName: string;
    ruleText?: string;
    timestamp: string;
  } | null;
  doraemonCustomRules?: Record<string, string>;
  doraemonTotalDrawnCount?: number;
  // Standard Enterprise Room Envelope Fields (Dual-Read Compatible)
  ipadConnected?: boolean;
  ipadLastSeen?: string;
  speakerMode?: 'ipad' | 'host';
  gameState?: Record<string, unknown>;
  playerCount?: number;
  maxPlayers?: number;
  gameRuleMaxPlayers?: number;
  hostTierId?: string;
  hostTierName?: string;
  hostTierMaxSeats?: number;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
  ttlExpireAt?: unknown;
}

export interface FirestorePlayer {
  id: string;
  name: string;
  avatarUrl?: string;
  isHost: boolean;
  isReady: boolean;
  isFriendSeat?: boolean;
  role?: PlayerRoleCard;
  isFollower?: boolean; // True if converted/chosen as Follower (ลูกน้อง) during Night Phase
  roleAcknowledged?: boolean;
  diceHour?: number; // Chosen wake-up hour (1 to 6)
  secondaryDiceHour?: number; // 2nd die in 4-player mode (Thief wakes on both hours)
  rolledDicePair?: number[]; // Raw rolled dice in cup (1 die for 5-8p, 2 dice for 4p)
  hasGrabbedCheese?: boolean;
  peekedTargetId?: string; // Sleepyhead solo wake action: peeked 1 player's cup
  peekedTargetName?: string;
  peekedDiceValue?: number;
  guesserJudgmentVote?: 'yes_insider' | 'no_innocent' | ''; // Stage 1 vote in Insider
  voteTargetId?: string; // Accused player UID
  // Undercover Specific Fields
  undercoverWord?: string;
  isUndercoverEliminated?: boolean;
  currentRoundClue?: string;
  cluesSubmitted?: string[];
  // Detective Club Specific Fields
  dcNotebookWord?: string;
  dcVoteTargetId?: string;
  dcTotalScore?: number;
  // Avalon Specific Fields
  avalonTeamVoteChoice?: 'approve' | 'reject' | '';
  avalonQuestVoteChoice?: 'success' | 'fail' | '';
  // Hues and Cues Specific Fields
  hcSelectedTileId?: string;
  hcTotalScore?: number;
  // Dying Message Specific Fields
  dmIsAlive?: boolean;
  dmCandidateCards?: string[];
  dmSelectedCardIds?: string[];
  dmInspectedTargetId?: string;
  dmInspectedTargetName?: string;
  dmInspectedIsKiller?: boolean;
  // Saboteur 2 Specific Fields
  sabHand?: string[];
  sabBrokenTools?: ('pickaxe' | 'lantern' | 'cart')[];
  sabJailed?: boolean;
  sabHasTheft?: boolean;
  sabGold?: number;
  sabLastRoundGold?: number;
  sabPeekedGoals?: Record<string, 'gold' | 'stone'>;
  sabInspectedRoles?: Record<string, string>;
  sabRoleSwapNotice?: {
    eventId: string;
    byPlayerId: string;
    byPlayerName: string;
    previousRole: PlayerRoleCard;
    newRole: PlayerRoleCard;
    timestamp: string;
  } | null;
  // Dead Last Specific Fields
  dlColorId?: string;
  dlAlive?: boolean;
  dlVoteTargetId?: string | null;
  dlShowdownChoice?: 'share' | 'steal' | 'grab' | null;
  dlGoldCards?: number[];
  dlScore?: number;
  dlLastRoundGain?: number;
  // Standard Enterprise Player State Envelope (for future games)
  playerState?: Record<string, unknown>;
  joinedAt: string;
}

export interface FirestoreLeaderboardEntry {
  id: string;
  playerName: string;
  overallElo: number;
  matchesPlayed: number;
  wins: number;
  winRate: number;
  favoriteGame: string;
  updatedAt: string;
}
