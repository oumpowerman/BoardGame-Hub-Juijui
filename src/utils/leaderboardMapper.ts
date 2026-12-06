import {
  CatalogGameSlug,
  buildDefaultGameEloStats,
} from '../config/gameSlugs';
import { PlayerRankingEntry } from '../types/boardgame';

export interface LeaderboardRecordInput {
  id: string;
  playerName: string;
  overallElo: number;
  matchesPlayed: number;
  wins: number;
  winRate: number;
  favoriteGame?: string;
}

const ACTIVE_RANKED_SLUGS: readonly CatalogGameSlug[] = [
  'cheese-thief',
  'insider',
  'undercover',
  'detective-club',
  'dying-message',
];

export function resolveRankTitleFromElo(elo: number): string {
  if (elo >= 1800) return 'Grandmaster';
  if (elo >= 1650) return 'Master';
  if (elo >= 1500) return 'Diamond';
  return 'Gold';
}

export function mapLeaderboardEntryToRanking(
  entry: LeaderboardRecordInput
): PlayerRankingEntry {
  return {
    id: entry.id,
    playerName: entry.playerName,
    overallElo: entry.overallElo,
    totalMatches: entry.matchesPlayed,
    wins: entry.wins,
    winRate: entry.winRate,
    rankTitle: resolveRankTitleFromElo(entry.overallElo),
    signatureGameId: 'cheese-thief',
    signatureGameTitle: entry.favoriteGame || 'หนูขโมยชีส (Cheese Thief)',
    signatureRole: 'หนูขโมยชีส',
    streak: Math.min(entry.wins, 5),
    gameStats: buildDefaultGameEloStats(entry.overallElo, ACTIVE_RANKED_SLUGS, {
      matches: entry.matchesPlayed,
      wins: entry.wins,
      winRate: entry.winRate,
    }),
  };
}

export function buildDefaultUserRankingEntry(
  uid: string,
  accountName: string
): PlayerRankingEntry {
  return {
    id: uid,
    playerName: accountName,
    overallElo: 1500,
    totalMatches: 0,
    wins: 0,
    winRate: 0,
    rankTitle: 'Diamond',
    signatureGameId: 'cheese-thief',
    signatureGameTitle: 'หนูขโมยชีส (Cheese Thief)',
    signatureRole: 'หนูขโมยชีส',
    streak: 0,
    gameStats: buildDefaultGameEloStats(1500),
  };
}
