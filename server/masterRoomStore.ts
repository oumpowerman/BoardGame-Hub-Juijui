import fs from 'node:fs';
import {
  INITIAL_FORUM_THREADS,
  INITIAL_LEADERBOARD,
  INITIAL_MASTER_ROOMS,
} from '../src/data/seedData';
import {
  ForumThread,
  MasterServerRoom,
  PlayerRankingEntry,
} from '../src/types/boardgame';

export interface ServerStore {
  rooms: MasterServerRoom[];
  threads: ForumThread[];
  leaderboard: PlayerRankingEntry[];
}

export function saveMasterStore(dataFile: string, store: ServerStore) {
  try {
    fs.writeFileSync(dataFile, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Ignore write errors in read-only environments
  }
}

export function loadMasterStore(dataFile: string): ServerStore {
  try {
    if (fs.existsSync(dataFile)) {
      const raw = fs.readFileSync(dataFile, 'utf-8');
      const parsed = JSON.parse(raw) as ServerStore;
      // Ignore legacy store files that contained initial seed rooms/threads
      const hasLegacySeed =
        parsed.rooms?.some((r) => r.id === 'room-ct-101') ||
        parsed.threads?.some((t) => t.id === 'thread-ct-1') ||
        parsed.leaderboard?.some((l) => l.id === 'rank-1');
      if (!hasLegacySeed && parsed.rooms && parsed.threads && parsed.leaderboard) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean empty store
  }
  const cleanStore: ServerStore = {
    rooms: structuredClone(INITIAL_MASTER_ROOMS),
    threads: structuredClone(INITIAL_FORUM_THREADS),
    leaderboard: structuredClone(INITIAL_LEADERBOARD),
  };
  saveMasterStore(dataFile, cleanStore);
  return cleanStore;
}
