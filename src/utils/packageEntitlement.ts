import { PLAYABLE_GAME_SLUGS, PlayableGameSlug } from '../config/gameSlugs';
import {
  CENTRAL_PACKAGE_TIER_MAX_SEATS,
  CENTRAL_PACKAGE_TIER_NAMES,
  buildRoomCapacityReachedMessage,
  resolveNextHigherPackageTier,
} from '../config/packageTierLimits';
import {
  CommercialConfigDoc,
  DEFAULT_PRICING_TIERS,
  LicensePackageDoc,
  PricingTierCard,
  isSuperAdminUser,
  parsePricingTiers,
} from '../firebase/commercialService';
import { UserProfile } from '../firebase/userService';

export {
  CENTRAL_PACKAGE_TIER_MAX_SEATS,
  CENTRAL_PACKAGE_TIER_NAMES,
  buildRoomCapacityReachedMessage,
  resolveNextHigherPackageTier,
};

export type CorePackageTierId = 'plus' | 'pro' | 'ultra' | 'enterprise';

const TIER_RANK: Record<CorePackageTierId, number> = {
  plus: 1,
  pro: 2,
  ultra: 3,
  enterprise: 4,
};

// Runtime snapshot synced from App.tsx so service functions (createTableRoom, joinTableRoom, lobbies)
// always have immediate access to the live central commercial config & current user profile.
let runtimeCurrentUser: UserProfile | null = null;
let runtimeCommercialConfig: CommercialConfigDoc | null = null;
let runtimeUserLicenseDoc: LicensePackageDoc | null = null;

export function setRuntimeCommercialSnapshot(params: {
  user?: UserProfile | null;
  config?: CommercialConfigDoc | null;
  licenseDoc?: LicensePackageDoc | null;
}): void {
  if (params.user !== undefined) runtimeCurrentUser = params.user;
  if (params.config !== undefined) runtimeCommercialConfig = params.config;
  if (params.licenseDoc !== undefined)
    runtimeUserLicenseDoc = params.licenseDoc;
}

export function getRuntimeCommercialSnapshot(): {
  user: UserProfile | null;
  config: CommercialConfigDoc | null;
  licenseDoc: LicensePackageDoc | null;
} {
  return {
    user: runtimeCurrentUser,
    config: runtimeCommercialConfig,
    licenseDoc: runtimeUserLicenseDoc,
  };
}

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
  return CENTRAL_PACKAGE_TIER_NAMES[core];
}

export function getEffectivePackageTiers(
  config?: CommercialConfigDoc | null
): PricingTierCard[] {
  const effectiveConfig = config ?? runtimeCommercialConfig;
  const parsed = effectiveConfig?.packageTiers?.length
    ? effectiveConfig.packageTiers
    : parsePricingTiers(effectiveConfig?.pricingTiersJson);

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
  user?: UserProfile | null,
  config?: CommercialConfigDoc | null,
  isSuperAdmin?: boolean
): PricingTierCard & { isSuperAdminBypass: boolean } {
  const effectiveUser = user ?? runtimeCurrentUser;
  const effectiveConfig = config ?? runtimeCommercialConfig;
  const adminFlag =
    isSuperAdmin ?? isSuperAdminUser(effectiveUser, effectiveConfig);
  const tiers = getEffectivePackageTiers(effectiveConfig);

  if (
    adminFlag ||
    effectiveUser?.isSuperAdmin ||
    effectiveUser?.packageTier === 'super_admin'
  ) {
    const highest = tiers[tiers.length - 1] || DEFAULT_PRICING_TIERS[3];
    return {
      ...highest,
      allowAllGames: true,
      allowedGames: [...PLAYABLE_GAME_SLUGS],
      isSuperAdminBypass: true,
    };
  }

  const coreId = normalizeCoreTierId(effectiveUser?.packageTier);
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
  user?: UserProfile | null,
  config?: CommercialConfigDoc | null,
  isSuperAdmin?: boolean
): number {
  const tier = resolveUserPackageTier(user, config, isSuperAdmin);
  if (tier.isSuperAdminBypass) {
    return Math.max(CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise, tier.maxSeats);
  }
  return Math.max(2, tier.maxSeats || CENTRAL_PACKAGE_TIER_MAX_SEATS.plus);
}

export interface HostRoomCapacitySpec {
  effectiveMaxPlayers: number;
  gameRuleMaxPlayers: number;
  hostTierId: string;
  hostTierName: string;
  hostTierMaxSeats: number;
  isCappedByHostTier: boolean;
  nextTierName: string | null;
  nextTierMaxSeats: number | null;
}

/**
 * Computes the room capacity using `Math.min(gameRuleMaxPlayers, hostTierMaxSeats)`
 * from the central package tier configuration.
 */
export function resolveHostRoomCapacitySpec(
  gameRuleMaxPlayers: number,
  user?: UserProfile | null,
  config?: CommercialConfigDoc | null,
  isSuperAdmin?: boolean
): HostRoomCapacitySpec {
  const clampedGameRuleMax = Math.max(2, Math.min(20, gameRuleMaxPlayers || 8));
  const effectiveConfig = config ?? runtimeCommercialConfig;
  const tiers = getEffectivePackageTiers(effectiveConfig);
  const tier = resolveUserPackageTier(user, effectiveConfig, isSuperAdmin);

  const hostTierMaxSeats = tier.isSuperAdminBypass
    ? Math.max(CENTRAL_PACKAGE_TIER_MAX_SEATS.enterprise, tier.maxSeats)
    : Math.max(2, tier.maxSeats || CENTRAL_PACKAGE_TIER_MAX_SEATS.plus);

  const effectiveMaxPlayers = tier.isSuperAdminBypass
    ? clampedGameRuleMax
    : Math.min(clampedGameRuleMax, hostTierMaxSeats);

  const nextTier = resolveNextHigherPackageTier(hostTierMaxSeats, tiers);

  return {
    effectiveMaxPlayers,
    gameRuleMaxPlayers: clampedGameRuleMax,
    hostTierId: tier.isSuperAdminBypass ? 'super_admin' : tier.id,
    hostTierName: tier.isSuperAdminBypass ? 'Super Admin' : tier.name,
    hostTierMaxSeats,
    isCappedByHostTier:
      !tier.isSuperAdminBypass && hostTierMaxSeats < clampedGameRuleMax,
    nextTierName: nextTier ? nextTier.name : null,
    nextTierMaxSeats: nextTier ? nextTier.maxSeats : null,
  };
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
        requiredTierName: minTier
          ? minTier.name
          : CENTRAL_PACKAGE_TIER_NAMES.pro,
      };
    }
  }
  return map;
}
