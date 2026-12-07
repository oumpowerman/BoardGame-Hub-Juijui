import type { Unsubscribe } from 'firebase/firestore';
import { FirestoreLeaderboardEntry, FirestorePlayer } from './types';
import { enterpriseFetch } from '../../services/enterpriseAuthSession';
import { enterpriseWsClient } from '../../services/enterpriseWsClient';

/**
 * Shared ELO updater across all 12 games.
 * Persists player ELO, matchesPlayed, wins, and favoriteGame on Supabase PostgreSQL
 * via the Express Enterprise API (with automatic server fallback if unconfigured).
 */
export async function recordGameEloUpdates(
  players: FirestorePlayer[],
  favoriteGameTitle: string,
  didPlayerWinFn: (player: FirestorePlayer) => boolean
): Promise<void> {
  const entries = players
    .filter((p) => p.id && !p.id.startsWith('bot_'))
    .map((p) => ({
      uid: p.id,
      name: p.name,
      won: didPlayerWinFn(p),
    }));

  if (entries.length === 0) return;

  await enterpriseFetch('/api/enterprise/leaderboard/record', {
    method: 'POST',
    body: JSON.stringify({
      entries,
      favoriteGameTitle,
    }),
  });
}

/**
 * Real-time ELO Leaderboard listener backed by Supabase + WebSocket push updates.
 */
export function listenToLeaderboard(
  onUpdate: (entries: FirestoreLeaderboardEntry[]) => void
): Unsubscribe {
  let active = true;

  const fetchBoard = async () => {
    try {
      const res = await enterpriseFetch<{ items: FirestoreLeaderboardEntry[] }>(
        '/api/enterprise/leaderboard?limit=100'
      );
      if (active) {
        onUpdate(res.items || []);
      }
    } catch {
      // Keep last displayed leaderboard on transient error
    }
  };

  void fetchBoard();
  const unsubWs = enterpriseWsClient.subscribe('leaderboard:updates', () => {
    void fetchBoard();
  });

  return () => {
    active = false;
    unsubWs();
  };
}
