/**
 * Single Source of Truth for Package Tier Seat Limits & Dynamic Room Capacity Messages.
 * Changing any seat number here automatically updates all pricing cards, default configs,
 * room creation caps, join gates, and upgrade alert messages across client and server.
 */

export type CoreTierKey = 'plus' | 'pro' | 'ultra' | 'enterprise';

export const CENTRAL_PACKAGE_TIER_MAX_SEATS: Record<CoreTierKey, number> = {
  plus: 4,
  pro: 6,
  ultra: 10,
  enterprise: 20,
};

export const CENTRAL_PACKAGE_TIER_NAMES: Record<CoreTierKey, string> = {
  plus: 'Plus',
  pro: 'Pro',
  ultra: 'Ultra',
  enterprise: 'Enterprise',
};

export const CENTRAL_TIER_ORDER: CoreTierKey[] = [
  'plus',
  'pro',
  'ultra',
  'enterprise',
];

export interface MinimalTierSeatSpec {
  id: string;
  name: string;
  maxSeats: number;
}

export function getDefaultTierSeatSpecs(): MinimalTierSeatSpec[] {
  return CENTRAL_TIER_ORDER.map((id) => ({
    id,
    name: CENTRAL_PACKAGE_TIER_NAMES[id],
    maxSeats: CENTRAL_PACKAGE_TIER_MAX_SEATS[id],
  }));
}

export function normalizeTierKey(raw?: string | null): CoreTierKey {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'enterprise') return 'enterprise';
  if (val === 'ultra' || val === 'vip_12' || val === 'cafe_12') return 'ultra';
  if (val === 'pro' || val === 'party_8') return 'pro';
  return 'plus';
}

export function resolveNextHigherPackageTier(
  currentMaxSeats: number,
  tiers?: MinimalTierSeatSpec[] | null
): MinimalTierSeatSpec | null {
  const effectiveTiers =
    tiers && tiers.length > 0 ? tiers : getDefaultTierSeatSpecs();
  const sorted = [...effectiveTiers].sort((a, b) => a.maxSeats - b.maxSeats);
  for (const t of sorted) {
    if (t.maxSeats > currentMaxSeats) {
      return t;
    }
  }
  return null;
}

export function resolveTierSpecByMaxSeatsOrId(
  hostTierId?: string | null,
  currentMaxSeats?: number,
  tiers?: MinimalTierSeatSpec[] | null
): MinimalTierSeatSpec {
  const effectiveTiers =
    tiers && tiers.length > 0 ? tiers : getDefaultTierSeatSpecs();
  if (hostTierId) {
    const core = normalizeTierKey(hostTierId);
    const byId = effectiveTiers.find((t) => t.id === core);
    if (byId) return byId;
  }
  if (typeof currentMaxSeats === 'number' && currentMaxSeats > 0) {
    const bySeats = effectiveTiers.find((t) => t.maxSeats === currentMaxSeats);
    if (bySeats) return bySeats;
  }
  return effectiveTiers[0] || getDefaultTierSeatSpecs()[0];
}

/**
 * Generates the dynamic Thai room-full message using the central tier seat limits.
 * Example when Pro (6 seats) hosts a 10-player game and player #7 tries to join:
 * "โต๊ะนี้ใช้แพ็กเกจ Pro รองรับสูงสุด 6 คน หากต้องการเล่น 7–10 คน โฮสต์ต้องอัปเกรดเป็น Ultra"
 */
export function buildRoomCapacityReachedMessage(params: {
  currentMaxPlayers: number;
  gameRuleMaxPlayers?: number;
  hostTierId?: string | null;
  hostTierName?: string | null;
  hostTierMaxSeats?: number;
  tiers?: MinimalTierSeatSpec[] | null;
}): string {
  const effectiveTiers =
    params.tiers && params.tiers.length > 0
      ? params.tiers
      : getDefaultTierSeatSpecs();

  const currentTierSpec = resolveTierSpecByMaxSeatsOrId(
    params.hostTierId,
    params.hostTierMaxSeats ?? params.currentMaxPlayers,
    effectiveTiers
  );

  const tierName =
    (params.hostTierName && params.hostTierName.trim()) || currentTierSpec.name;
  const currentCap = Math.max(
    2,
    Number(params.currentMaxPlayers) || currentTierSpec.maxSeats
  );
  const gameRuleMax = Number(params.gameRuleMaxPlayers) || 0;

  const nextTier = resolveNextHigherPackageTier(currentCap, effectiveTiers);

  // If the game rule allows more players than the current cap (or if gameRuleMax wasn't stored and a higher tier exists)
  const canExpandWithUpgrade =
    nextTier !== null && (gameRuleMax === 0 || gameRuleMax > currentCap);

  if (canExpandWithUpgrade && nextTier) {
    const nextMinSeat = currentCap + 1;
    const nextMaxSeat =
      gameRuleMax > currentCap
        ? Math.min(gameRuleMax, nextTier.maxSeats)
        : nextTier.maxSeats;
    const rangeLabel =
      nextMinSeat >= nextMaxSeat
        ? `${nextMaxSeat}`
        : `${nextMinSeat}–${nextMaxSeat}`;

    return `โต๊ะนี้ใช้แพ็กเกจ ${tierName} รองรับสูงสุด ${currentCap} คน หากต้องการเล่น ${rangeLabel} คน โฮสต์ต้องอัปเกรดเป็น ${nextTier.name}`;
  }

  return `โต๊ะนี้มีผู้เล่นครบตามจำนวนสูงสุดของเกม (${currentCap} คน) แล้ว`;
}
