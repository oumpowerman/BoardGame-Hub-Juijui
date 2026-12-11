/**
 * Single Source of Truth for all game slugs, default room names, and ELO stat maps.
 *
 * Kept strictly React-free and Firebase-free (Layer 0) so shared types,
 * Firestore services, shell themes, and UI components can all import from here
 * without introducing circular dependencies.
 */

export const PLAYABLE_GAME_SLUGS = [
  'cheese-thief',
  'insider',
  'undercover',
  'detective-club',
  'avalon',
  'hues-cues',
  'dying-message',
  'doraemon',
  'saboteur',
  'dead-last',
  'werewolf-night',
  'catan-frontier',
  'outbreak-district',
] as const;

export type PlayableGameSlug = (typeof PLAYABLE_GAME_SLUGS)[number];

export const COMING_SOON_GAME_SLUGS = [] as const;

export type ComingSoonGameSlug = (typeof COMING_SOON_GAME_SLUGS)[number];

export const ALL_CATALOG_GAME_SLUGS = [
  ...PLAYABLE_GAME_SLUGS,
  ...COMING_SOON_GAME_SLUGS,
] as const;

export type CatalogGameSlug = PlayableGameSlug | ComingSoonGameSlug;

/**
 * Default Thai table room name prefixes keyed by playable game slug.
 * Used when a host creates a room without providing a custom room name.
 */
export const GAME_DEFAULT_ROOM_PREFIXES: Record<PlayableGameSlug, string> = {
  'cheese-thief': 'โต๊ะชีสหนูอยู่ไหน (Cheese Thief) ของ',
  insider: 'โต๊ะจอมบงการคำใบ้ (Insider) ของ',
  undercover: 'โต๊ะสายลับสลับคำ (Undercover) ของ',
  'detective-club': 'โต๊ะสมาคมนักสืบ (Detective Club) ของ',
  avalon: 'โต๊ะศึกอัศวินโต๊ะกลม (Avalon) ของ',
  'hues-cues': 'โต๊ะทายสีจากคำใบ้ (Hues and Cues) ของ',
  'dying-message': 'โต๊ะเบาะแสมรณะ (Dying Message) ของ',
  doraemon: "วงไพ่โดเรม่อน (King's Cup) ของ",
  saboteur: 'โต๊ะซาโบทัว 2 (Saboteur 2) ของ',
  'dead-last': 'โต๊ะแผนปล้นหักหลัง (Dead Last) ของ',
  'werewolf-night': 'โต๊ะคืนหมาป่า (One Night Werewolf) ของ',
  'catan-frontier': 'โต๊ะบุกเบิกอโยธยา (Ayutthaya) ของ',
  'outbreak-district': 'โต๊ะเขตกักกันซอมบี้ (Outbreak District) ของ',
};

export function buildDefaultTableRoomName(
  gameId: PlayableGameSlug,
  hostName: string
): string {
  const cleanHost = hostName.trim() || 'โฮสต์โต๊ะ';
  const prefix =
    GAME_DEFAULT_ROOM_PREFIXES[gameId] ?? 'โต๊ะบอร์ดเกมออนไลน์ ของ';
  return `${prefix} ${cleanHost}`;
}

export interface GameEloStatEntry {
  elo: number;
  matches: number;
  wins: number;
  winRate: number;
}

/**
 * Builds a complete `Record<CatalogGameSlug, GameEloStatEntry>` so new games
 * registered in `ALL_CATALOG_GAME_SLUGS` automatically receive initialized ELO
 * entries without hand-editing multiple maps across the app.
 */
export function buildDefaultGameEloStats(
  baseElo: number,
  activeSlugs: readonly CatalogGameSlug[] = [],
  activeStats?: Omit<GameEloStatEntry, 'elo'>
): Record<CatalogGameSlug, GameEloStatEntry> {
  const activeSet = new Set<CatalogGameSlug>(activeSlugs);
  const result = {} as Record<CatalogGameSlug, GameEloStatEntry>;

  for (const slug of ALL_CATALOG_GAME_SLUGS) {
    if (activeStats && activeSet.has(slug)) {
      result[slug] = {
        elo: baseElo,
        matches: activeStats.matches,
        wins: activeStats.wins,
        winRate: activeStats.winRate,
      };
    } else {
      result[slug] = {
        elo: baseElo,
        matches: 0,
        wins: 0,
        winRate: 0,
      };
    }
  }

  return result;
}
