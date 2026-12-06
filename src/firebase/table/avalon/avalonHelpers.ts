import { AVALON_QUEST_MATRIX, AVALON_ROLES_META } from '../../../data/avalonRules';
import { FirestorePlayer, FirestoreRoom, PlayerRoleCard } from '../types';

export type AvalonRoleId =
  | 'avalon_merlin'
  | 'avalon_percival'
  | 'avalon_loyal_servant'
  | 'avalon_assassin'
  | 'avalon_morgana'
  | 'avalon_mordred'
  | 'avalon_oberon'
  | 'avalon_minion';

export const ALL_AVALON_ROLES: AvalonRoleId[] = [
  'avalon_merlin',
  'avalon_percival',
  'avalon_loyal_servant',
  'avalon_assassin',
  'avalon_morgana',
  'avalon_mordred',
  'avalon_oberon',
  'avalon_minion',
];

export const AVALON_GOOD_ROLES: ReadonlySet<string> = new Set([
  'avalon_merlin',
  'avalon_percival',
  'avalon_loyal_servant',
]);

export const AVALON_EVIL_ROLES: ReadonlySet<string> = new Set([
  'avalon_assassin',
  'avalon_morgana',
  'avalon_mordred',
  'avalon_oberon',
  'avalon_minion',
]);

export function isAvalonEvilRole(role?: PlayerRoleCard | string): boolean {
  return Boolean(role && AVALON_EVIL_ROLES.has(role));
}

export function isAvalonGoodRole(role?: PlayerRoleCard | string): boolean {
  return Boolean(role && AVALON_GOOD_ROLES.has(role));
}

/**
 * Builds the exact ordered role deck for the given room configuration and player count.
 */
export function buildAvalonRoleDeck(
  room: Partial<FirestoreRoom>,
  playerCount: number
): AvalonRoleId[] {
  const safeCount = Math.min(10, Math.max(5, playerCount));
  const matrix = AVALON_QUEST_MATRIX[safeCount] || AVALON_QUEST_MATRIX[5];

  const enableMerlin = room.avalonEnableMerlin ?? true;
  const enableAssassin = room.avalonEnableAssassin ?? true;
  const enablePercival = room.avalonEnablePercival ?? true;
  const enableMorgana = room.avalonEnableMorgana ?? true;
  const enableMordred = room.avalonEnableMordred ?? false;
  const enableOberon = room.avalonEnableOberon ?? false;

  const goodPool: AvalonRoleId[] = [];
  if (enableMerlin && goodPool.length < matrix.goodCount) {
    goodPool.push('avalon_merlin');
  }
  if (enablePercival && goodPool.length < matrix.goodCount) {
    goodPool.push('avalon_percival');
  }
  while (goodPool.length < matrix.goodCount) {
    goodPool.push('avalon_loyal_servant');
  }

  const evilPool: AvalonRoleId[] = [];
  if (enableAssassin && evilPool.length < matrix.evilCount) {
    evilPool.push('avalon_assassin');
  }
  if (enableMorgana && evilPool.length < matrix.evilCount) {
    evilPool.push('avalon_morgana');
  }
  if (enableMordred && evilPool.length < matrix.evilCount) {
    evilPool.push('avalon_mordred');
  }
  if (enableOberon && evilPool.length < matrix.evilCount) {
    evilPool.push('avalon_oberon');
  }
  while (evilPool.length < matrix.evilCount) {
    evilPool.push('avalon_minion');
  }

  return [...goodPool, ...evilPool];
}

export interface AvalonManualRoleValidation {
  isValid: boolean;
  quotas: Record<AvalonRoleId, number>;
  counts: Record<AvalonRoleId, number>;
  overQuotaRoles: Array<{ roleId: AvalonRoleId; count: number; max: number; label: string }>;
  missingRoles: Array<{ roleId: AvalonRoleId; count: number; expected: number; label: string }>;
  unassignedCount: number;
}

/**
 * Validates all seated players' roles against the configured Avalon deck quota.
 * Prevents duplicate unique roles (e.g., two Merlins) or missing required roles in Manual Pick mode.
 */
export function validateAvalonManualRoles(
  room: Partial<FirestoreRoom>,
  players: FirestorePlayer[]
): AvalonManualRoleValidation {
  const deck = buildAvalonRoleDeck(room, players.length);
  const quotas = ALL_AVALON_ROLES.reduce((acc, role) => {
    acc[role] = 0;
    return acc;
  }, {} as Record<AvalonRoleId, number>);

  for (const role of deck) {
    quotas[role] += 1;
  }

  const counts = ALL_AVALON_ROLES.reduce((acc, role) => {
    acc[role] = 0;
    return acc;
  }, {} as Record<AvalonRoleId, number>);

  let unassignedCount = 0;
  for (const player of players) {
    if (player.role && player.role in counts) {
      counts[player.role as AvalonRoleId] += 1;
    } else {
      unassignedCount += 1;
    }
  }

  const overQuotaRoles: AvalonManualRoleValidation['overQuotaRoles'] = [];
  const missingRoles: AvalonManualRoleValidation['missingRoles'] = [];

  for (const roleId of ALL_AVALON_ROLES) {
    const expected = quotas[roleId];
    const actual = counts[roleId];
    const label = AVALON_ROLES_META[roleId]?.nameTh || roleId;

    if (actual > expected) {
      overQuotaRoles.push({ roleId, count: actual, max: expected, label });
    } else if (actual < expected) {
      missingRoles.push({ roleId, count: actual, expected, label });
    }
  }

  return {
    isValid:
      unassignedCount === 0 &&
      overQuotaRoles.length === 0 &&
      missingRoles.length === 0,
    quotas,
    counts,
    overQuotaRoles,
    missingRoles,
    unassignedCount,
  };
}

/**
 * Computes the list of players revealed to `myPlayer` by official Avalon night-vision rules.
 */
export function getAvalonRoleVisionList(
  myPlayer: FirestorePlayer | undefined,
  players: FirestorePlayer[]
): FirestorePlayer[] {
  if (!myPlayer?.role) return [];
  const role = myPlayer.role;

  if (role === 'avalon_merlin') {
    return players.filter(
      (p) =>
        p.id !== myPlayer.id &&
        (p.role === 'avalon_assassin' ||
          p.role === 'avalon_morgana' ||
          p.role === 'avalon_oberon' ||
          p.role === 'avalon_minion')
    );
  }

  if (role === 'avalon_percival') {
    return players.filter(
      (p) =>
        p.id !== myPlayer.id &&
        (p.role === 'avalon_merlin' || p.role === 'avalon_morgana')
    );
  }

  if (
    role === 'avalon_assassin' ||
    role === 'avalon_morgana' ||
    role === 'avalon_mordred' ||
    role === 'avalon_minion'
  ) {
    return players.filter(
      (p) =>
        p.id !== myPlayer.id &&
        (p.role === 'avalon_assassin' ||
          p.role === 'avalon_morgana' ||
          p.role === 'avalon_mordred' ||
          p.role === 'avalon_minion')
    );
  }

  return [];
}

/**
 * Checks whether both Merlin and Assassin are present in the active match.
 * If either is absent, Good wins immediately after 3 successful quests without Assassination phase.
 */
export function hasActiveMerlinAndAssassin(players: FirestorePlayer[]): boolean {
  const hasMerlin = players.some((p) => p.role === 'avalon_merlin');
  const hasAssassin = players.some((p) => p.role === 'avalon_assassin');
  return hasMerlin && hasAssassin;
}

/**
 * Role-aware AI team proposal when a practice bot becomes Leader.
 */
export function pickBotProposedTeam(
  leader: FirestorePlayer,
  players: FirestorePlayer[],
  teamSize: number
): string[] {
  const safeSize = Math.min(players.length, Math.max(1, teamSize));
  const selected = new Set<string>([leader.id]);
  const others = players.filter((p) => p.id !== leader.id);

  // Shuffle others via Fisher-Yates
  const shuffled = [...others];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // If leader is Evil (non-Oberon) and teamSize >= 3, prefer mostly Good teammates to blend in
  if (isAvalonEvilRole(leader.role) && leader.role !== 'avalon_oberon') {
    const goodCandidates = shuffled.filter((p) => isAvalonGoodRole(p.role));
    const evilCandidates = shuffled.filter((p) => isAvalonEvilRole(p.role));
    for (const candidate of [...goodCandidates, ...evilCandidates]) {
      if (selected.size >= safeSize) break;
      selected.add(candidate.id);
    }
  } else {
    for (const candidate of shuffled) {
      if (selected.size >= safeSize) break;
      selected.add(candidate.id);
    }
  }

  return Array.from(selected);
}

/**
 * Smart AI Assassin target picker: always targets a Good player (never an Evil teammate).
 */
export function pickBotAssassinationTarget(
  players: FirestorePlayer[]
): string | null {
  const goodTargets = players.filter((p) => isAvalonGoodRole(p.role));
  const pool = goodTargets.length > 0 ? goodTargets : players;
  if (pool.length === 0) return null;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return chosen.id;
}

export function getAvalonWinningPlayerIds(
  players: FirestorePlayer[],
  winnerTeam: 'good' | 'evil'
): string[] {
  return players
    .filter((p) =>
      winnerTeam === 'good'
        ? isAvalonGoodRole(p.role)
        : isAvalonEvilRole(p.role)
    )
    .map((p) => p.id);
}
