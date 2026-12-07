import { PLAYABLE_GAME_SLUGS, PlayableGameSlug } from '../config/gameSlugs';
import {
  CommercialConfigDoc,
  DEFAULT_PRICING_TIERS,
  PricingTierCard,
  parsePricingTiers,
} from '../firebase/commercialService';
import { UserProfile } from '../firebase/userService';

export type CorePackageTierId = 'plus' | 'pro' | 'ultra' | 'enterprise';

const TIER_RANK: Record<CorePackageTierId, number> = {
  plus: 1,
  pro: 2,
  ultra: 3,
  enterprise: 4,
};

export function normalizeCoreTierId(raw?: string | null): CorePackageTierId {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'enterprise') return 'enterprise';
  if (val === 'ultra' || val === 'vip_12' || val === 'cafe_12') return 'ultra';
  if (val === 'pro' || val === 'party_8') return 'pro';
  return 'plus';
}

export function getTierDisplayLabel(raw?: string | null): string {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'super_admin') return 'Super Admin';
  if (val === 'custom') return 'Custom';
  const core = normalizeCoreTierId(val);
  switch (core) {
    case 'enterprise':
      return 'Enterprise';
    case 'ultra':
      return 'Ultra';
    case 'pro':
      return 'Pro';
    default:
      return 'Plus';
  }
}

export function getEffectivePackageTiers(
  config?: CommercialConfigDoc | null
): PricingTierCard[] {
  const parsed = config?.packageTiers?.length
    ? config.packageTiers
    : parsePricingTiers(config?.pricingTiersJson);

  const validIds = new Set<string>(['plus', 'pro', 'ultra', 'enterprise']);
  const byId = new Map<string, PricingTierCard>();
  for (const t of parsed) {
    if (validIds.has(t.id)) {
      byId.set(t.id, t);
    }
  }

  return DEFAULT_PRICING_TIERS.map((def) => {
    const found = byId.get(def.id);
    if (!found) return def;
    const allowAllGames = Boolean(found.allowAllGames);
    return {
      ...def,
      ...found,
      allowedGames: allowAllGames
        ? [...PLAYABLE_GAME_SLUGS]
        : Array.isArray(found.allowedGames)
        ? found.allowedGames
        : def.allowedGames,
      allowAllGames,
    };
  });
}

export function resolveUserPackageTier(
  user: UserProfile | null | undefined,
  config: CommercialConfigDoc | null | undefined,
  isSuperAdmin: boolean
): PricingTierCard & { isSuperAdminBypass: boolean } {
  const tiers = getEffectivePackageTiers(config);
  if (isSuperAdmin || user?.isSuperAdmin || user?.packageTier === 'super_admin') {
    const highest = tiers[tiers.length - 1] || DEFAULT_PRICING_TIERS[3];
    return {
      ...highest,
      allowAllGames: true,
      allowedGames: [...PLAYABLE_GAME_SLUGS],
      isSuperAdminBypass: true,
    };
  }

  const coreId = normalizeCoreTierId(user?.packageTier);
  const matched = tiers.find((t) => t.id === coreId) || tiers[0];
  return {
    ...matched,
    isSuperAdminBypass: false,
  };
}

export function isGameUnlockedForUser(
  gameSlug: PlayableGameSlug,
  user: UserProfile | null | undefined,
  config: CommercialConfigDoc | null | undefined,
  isSuperAdmin: boolean
): boolean {
  const tier = resolveUserPackageTier(user, config, isSuperAdmin);
  if (tier.isSuperAdminBypass || tier.allowAllGames) return true;
  return tier.allowedGames.includes(gameSlug);
}

export function getMinimumUnlockTierForGame(
  gameSlug: PlayableGameSlug,
  config: CommercialConfigDoc | null | undefined
): PricingTierCard | null {
  const tiers = [...getEffectivePackageTiers(config)].sort(
    (a, b) =>
      (TIER_RANK[normalizeCoreTierId(a.id)] || 99) -
      (TIER_RANK[normalizeCoreTierId(b.id)] || 99)
  );
  for (const tier of tiers) {
    if (tier.allowAllGames || tier.allowedGames.includes(gameSlug)) {
      return tier;
    }
  }
  return null;
}

export function getHostMaxPlayersForUser(
  user: UserProfile | null | undefined,
  config: CommercialConfigDoc | null | undefined,
  isSuperAdmin: boolean
): number {
  const tier = resolveUserPackageTier(user, config, isSuperAdmin);
  if (tier.isSuperAdminBypass) return Math.max(20, tier.maxSeats);
  return Math.max(2, tier.maxSeats || 4);
}

export interface LockedGameInfo {
  requiredTierId: CorePackageTierId;
  requiredTierName: string;
}

export function buildLockedGamesMap(
  user: UserProfile | null | undefined,
  config: CommercialConfigDoc | null | undefined,
  isSuperAdmin: boolean
): Partial<Record<PlayableGameSlug, LockedGameInfo>> {
  const map: Partial<Record<PlayableGameSlug, LockedGameInfo>> = {};
  for (const slug of PLAYABLE_GAME_SLUGS) {
    if (!isGameUnlockedForUser(slug, user, config, isSuperAdmin)) {
      const minTier = getMinimumUnlockTierForGame(slug, config);
      map[slug] = {
        requiredTierId: minTier ? normalizeCoreTierId(minTier.id) : 'pro',
        requiredTierName: minTier ? minTier.name : 'Pro',
      };
    }
  }
  return map;
}
