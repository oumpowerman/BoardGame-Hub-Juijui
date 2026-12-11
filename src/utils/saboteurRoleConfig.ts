import {
  SABOTEUR_ACTION_DEFS,
  SABOTEUR_PATH_DEFS,
  SabRoleId,
} from '../data/saboteurCards';

export interface SabRoleToggleConfig {
  enableBoss: boolean;
  enableProfiteer: boolean;
  enableGeologist: boolean;
}

export const DEFAULT_SAB_ROLE_CONFIG: SabRoleToggleConfig = {
  enableBoss: true,
  enableProfiteer: true,
  enableGeologist: true,
};

export interface SabRolePoolBreakdown {
  counts: Record<SabRoleId, number>;
  pool: SabRoleId[];
  totalCards: number;
  spareCount: number;
  activeRoles: SabRoleId[];
}

export const SAB_SPECIAL_ROLE_OPTIONS: Array<{
  roleId: 'sab_boss' | 'sab_profiteer' | 'sab_geologist';
  configKey: keyof SabRoleToggleConfig;
  shortRuleTh: string;
}> = [
  {
    roleId: 'sab_boss',
    configKey: 'enableBoss',
    shortRuleTh: 'ชนะร่วมทีมน้ำเงินหรือเขียวก็ได้ แต่รับก้อนทองน้อยกว่า -1',
  },
  {
    roleId: 'sab_profiteer',
    configKey: 'enableProfiteer',
    shortRuleTh: 'ชนะทุกฝ่ายเสมอไม่ว่าใครขุดถึงทอง แต่รับก้อนทองน้อยกว่า -2',
  },
  {
    roleId: 'sab_geologist',
    configKey: 'enableGeologist',
    shortRuleTh: 'เก็บคะแนนจากผลึกคริสตัลบนกระดาน (ปิด = ซ่อนไพ่คริสตัล)',
  },
];

export function resolveSabRoleConfig(
  room?: {
    sabEnableBoss?: boolean;
    sabEnableProfiteer?: boolean;
    sabEnableGeologist?: boolean;
  } | null
): SabRoleToggleConfig {
  return {
    enableBoss: room?.sabEnableBoss ?? true,
    enableProfiteer: room?.sabEnableProfiteer ?? true,
    enableGeologist: room?.sabEnableGeologist ?? true,
  };
}

/**
 * Computes a balanced, deterministic Saboteur 2 role pool breakdown for 3–10 players
 * honoring the host's Boss / Profiteer / Geologist toggles while always preserving:
 * - Equal Blue and Green Gold-Digger counts
 * - Scaled Saboteur count (1 for 3–4p, 2 for 5–7p, 3 for 8–10p)
 * - At least 1–3 spare role cards for the Swap Hats action card
 */
export function computeSaboteurRolePoolBreakdown(
  rawPlayerCount: number,
  config: SabRoleToggleConfig
): SabRolePoolBreakdown {
  const playerCount = Math.max(3, Math.min(10, rawPlayerCount));

  const sabCount = playerCount <= 4 ? 1 : playerCount <= 7 ? 2 : 3;
  const bossCount = config.enableBoss ? 1 : 0;
  const profiteerCount = config.enableProfiteer ? 1 : 0;
  const geologistCount = config.enableGeologist
    ? playerCount >= 8
      ? 2
      : 1
    : 0;

  const specialAndSab = sabCount + bossCount + profiteerCount + geologistCount;
  const minDiggersPerTeam =
    playerCount >= 8 ? 4 : playerCount >= 5 ? 2 : 1;

  const desiredTotal =
    playerCount <= 7
      ? playerCount + 2
      : Math.max(playerCount + 2, 11);

  let diggerTotal = Math.max(
    minDiggersPerTeam * 2,
    desiredTotal - specialAndSab
  );
  // Keep Blue & Green teams strictly symmetric
  if (diggerTotal % 2 !== 0) {
    diggerTotal += 1;
  }
  const diggersPerTeam = diggerTotal / 2;

  const counts: Record<SabRoleId, number> = {
    sab_digger_blue: diggersPerTeam,
    sab_digger_green: diggersPerTeam,
    sab_saboteur: sabCount,
    sab_boss: bossCount,
    sab_profiteer: profiteerCount,
    sab_geologist: geologistCount,
  };

  const pool: SabRoleId[] = [];
  const roleOrder: SabRoleId[] = [
    'sab_digger_blue',
    'sab_digger_green',
    'sab_boss',
    'sab_profiteer',
    'sab_geologist',
    'sab_saboteur',
  ];

  for (const rId of roleOrder) {
    for (let i = 0; i < counts[rId]; i += 1) {
      pool.push(rId);
    }
  }

  const activeRoles = roleOrder.filter((rId) => counts[rId] > 0);

  return {
    counts,
    pool,
    totalCards: pool.length,
    spareCount: Math.max(0, pool.length - playerCount),
    activeRoles,
  };
}

export function buildConfiguredSaboteurRolePool(
  playerCount: number,
  config: SabRoleToggleConfig
): SabRoleId[] {
  const { pool } = computeSaboteurRolePoolBreakdown(playerCount, config);
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Builds the shuffled Saboteur 2 deck adapted to the active role toggles.
 * When Geologist is disabled, the 6 crystal tiles are swapped out for 6 equivalent
 * standard non-crystal tunnel tiles so deck size (66 cards) and pacing stay healthy
 * even at 10 players while zero crystal icons appear on the board.
 */
export function buildAdaptedSaboteurDeck(
  config: SabRoleToggleConfig
): string[] {
  const deck: string[] = [];

  for (const def of SABOTEUR_PATH_DEFS) {
    if (!config.enableGeologist && def.hasCrystal) {
      continue;
    }
    for (let i = 0; i < def.copies; i += 1) {
      deck.push(`${def.defId}#${i + 1}`);
    }
  }

  if (!config.enableGeologist) {
    const replacements: Array<{ defId: string; copies: number }> = [
      { defId: 'path_cross', copies: 2 },
      { defId: 'path_t_ewn', copies: 2 },
      { defId: 'path_dead_ew', copies: 2 },
    ];
    for (const rep of replacements) {
      for (let i = 0; i < rep.copies; i += 1) {
        deck.push(`${rep.defId}#sub${i + 1}`);
      }
    }
  }

  for (const def of SABOTEUR_ACTION_DEFS) {
    for (let i = 0; i < def.copies; i += 1) {
      deck.push(`${def.defId}#${i + 1}`);
    }
  }

  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const DEFAULT_FALLBACK_SWAP_ROLES: SabRoleId[] = [
  'sab_digger_blue',
  'sab_digger_green',
  'sab_saboteur',
  'sab_boss',
  'sab_profiteer',
  'sab_geologist',
];

/**
 * Randomly draws a replacement role for the Swap Hats action card while
 * guaranteeing the target strictly receives a role different from `oldRole`.
 * Returns the new role and the updated unused role pool (with `oldRole` returned).
 */
export function pickDistinctSwapRole(
  oldRole: SabRoleId,
  unusedRoles: SabRoleId[],
  activeRolesFallback: SabRoleId[] = DEFAULT_FALLBACK_SWAP_ROLES,
  rng: () => number = Math.random
): { newRole: SabRoleId; nextUnusedRoles: SabRoleId[] } {
  const nextUnusedRoles = [...unusedRoles];
  const distinctIndices: number[] = [];

  for (let i = 0; i < nextUnusedRoles.length; i += 1) {
    if (nextUnusedRoles[i] !== oldRole) {
      distinctIndices.push(i);
    }
  }

  if (distinctIndices.length > 0) {
    const pickPos = Math.min(
      distinctIndices.length - 1,
      Math.floor(rng() * distinctIndices.length)
    );
    const chosenIdx = distinctIndices[pickPos];
    const [newRole] = nextUnusedRoles.splice(chosenIdx, 1);
    nextUnusedRoles.push(oldRole);
    return { newRole, nextUnusedRoles };
  }

  // Defensive fallback when every remaining spare role happens to match `oldRole`
  // (e.g., an older in-progress room with only 1 spare card equal to `oldRole`).
  const candidates = activeRolesFallback.filter((role) => role !== oldRole);
  const safePool =
    candidates.length > 0
      ? candidates
      : DEFAULT_FALLBACK_SWAP_ROLES.filter((role) => role !== oldRole);
  const fallbackIdx = Math.min(
    safePool.length - 1,
    Math.floor(rng() * safePool.length)
  );
  const newRole = safePool[fallbackIdx];

  if (nextUnusedRoles.length > 0) {
    nextUnusedRoles.shift();
  }
  nextUnusedRoles.push(oldRole);

  return { newRole, nextUnusedRoles };
}

/**
 * Returns true when a Saboteur hand card is a Path tile that must be locked
 * from normal tap-to-place interaction due to broken tools or jail status.
 * Automatically unlocks while the player is in Discard / 2-Card Repair mode.
 */
export function isSaboteurPathCardLocked(
  cardKind: 'path' | 'action' | undefined,
  isBlockedFromPath: boolean,
  discardMode: boolean
): boolean {
  return cardKind === 'path' && isBlockedFromPath && !discardMode;
}

