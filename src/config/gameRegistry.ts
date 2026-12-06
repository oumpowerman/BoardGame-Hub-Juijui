import { PlayableGameSlug } from './gameSlugs';
import {
  GamePluginManifest,
  GameScreenSectionId,
} from './games/pluginTypes';

export type {
  CatalogGameSlug,
  ComingSoonGameSlug,
  GameEloStatEntry,
  PlayableGameSlug,
} from './gameSlugs';
export {
  ALL_CATALOG_GAME_SLUGS,
  COMING_SOON_GAME_SLUGS,
  GAME_DEFAULT_ROOM_PREFIXES,
  PLAYABLE_GAME_SLUGS,
  buildDefaultGameEloStats,
  buildDefaultTableRoomName,
} from './gameSlugs';

export type {
  GameHubTheme,
  GamePluginManifest,
  GameScreenHostProps,
  GameScreenSectionId,
  GameTransitionPalette,
} from './games/pluginTypes';
export { mapStandardScreenProps } from './games/pluginTypes';

interface GamePluginModule {
  default?: GamePluginManifest;
}

/**
 * Auto-discover every `*.plugin.ts` manifest inside `src/config/games/`.
 * Adding a new game only requires dropping a new plugin file with an `order`
 * number — no manual edits to this registry are needed.
 */
const discoveredPluginModules = import.meta.glob<GamePluginModule>(
  './games/*.plugin.ts',
  { eager: true }
);

export const GAME_REGISTRY: GamePluginManifest[] = Object.values(
  discoveredPluginModules
)
  .map((mod) => mod.default)
  .filter((plugin): plugin is GamePluginManifest => Boolean(plugin))
  .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

export const GAME_REGISTRY_BY_SLUG: Record<PlayableGameSlug, GamePluginManifest> =
  GAME_REGISTRY.reduce((acc, plugin) => {
    acc[plugin.slug] = plugin;
    return acc;
  }, {} as Record<PlayableGameSlug, GamePluginManifest>);

export const GAME_REGISTRY_BY_SECTION: Record<
  GameScreenSectionId,
  GamePluginManifest
> = GAME_REGISTRY.reduce((acc, plugin) => {
  acc[plugin.sectionId] = plugin;
  return acc;
}, {} as Record<GameScreenSectionId, GamePluginManifest>);

export const isPlayableGameSlug = (
  value: string | null | undefined
): value is PlayableGameSlug => Boolean(value && value in GAME_REGISTRY_BY_SLUG);

export const getPluginBySlug = (
  slug: string | null | undefined
): GamePluginManifest | undefined =>
  isPlayableGameSlug(slug) ? GAME_REGISTRY_BY_SLUG[slug] : undefined;

export const getPluginBySection = (
  section: string
): GamePluginManifest | undefined =>
  section in GAME_REGISTRY_BY_SECTION
    ? GAME_REGISTRY_BY_SECTION[section as GameScreenSectionId]
    : undefined;
