import {
  SabDirection,
  SabDoorTeam,
  SabPathCardDef,
  SabRoleId,
  getSabCardDef,
} from '../data/saboteurCards';

export interface SabPlacedTile {
  x: number;
  y: number;
  cardId: string; // e.g. 'path_cross#1' or 'start_ladder' or 'goal_gold'
  rotated: boolean;
  isStart?: boolean;
  isGoal?: boolean;
  goalSlotIndex?: number; // 0 = top (8,0), 1 = mid (8,2), 2 = bot (8,4)
  revealed?: boolean; // Goals start unrevealed (false)
  placedBy?: string;
}

export type SabBoardMap = Record<string, SabPlacedTile>;

export const SAB_GRID_MIN_X = 0;
export const SAB_GRID_MAX_X = 8;
export const SAB_GRID_MIN_Y = 0;
export const SAB_GRID_MAX_Y = 4;

// Allow 1-tile overflow ring around classic 9x5 grid when tunnels curve around goals
export const SAB_PLAYABLE_MIN_X = -1;
export const SAB_PLAYABLE_MAX_X = 9;
export const SAB_PLAYABLE_MIN_Y = -1;
export const SAB_PLAYABLE_MAX_Y = 5;

export const SAB_START_COORD = { x: 0, y: 2 } as const;
export const SAB_GOAL_COORDS = [
  { x: 8, y: 0, slotIndex: 0, label: 'เป้าหมายบน' },
  { x: 8, y: 2, slotIndex: 1, label: 'เป้าหมายกลาง' },
  { x: 8, y: 4, slotIndex: 2, label: 'เป้าหมายล่าง' },
] as const;

export function coordKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function oppositeDir(dir: SabDirection): SabDirection {
  switch (dir) {
    case 'N':
      return 'S';
    case 'S':
      return 'N';
    case 'E':
      return 'W';
    case 'W':
      return 'E';
  }
}

export function rotateDir180(dir: SabDirection): SabDirection {
  return oppositeDir(dir);
}

export function stepCoord(
  x: number,
  y: number,
  dir: SabDirection
): { x: number; y: number } {
  switch (dir) {
    case 'N':
      return { x, y: y - 1 };
    case 'S':
      return { x, y: y + 1 };
    case 'E':
      return { x: x + 1, y };
    case 'W':
      return { x: x - 1, y };
  }
}

export function getOrientedPathGeometry(
  cardId: string,
  rotated: boolean
): {
  def: SabPathCardDef;
  openDirs: Set<SabDirection>;
  links: [SabDirection, SabDirection][];
} | null {
  const def = getSabCardDef(cardId);
  if (!def || def.kind !== 'path') return null;

  const mapDir = (d: SabDirection): SabDirection =>
    rotated ? rotateDir180(d) : d;

  const openDirs = new Set<SabDirection>(def.openDirs.map(mapDir));
  const links: [SabDirection, SabDirection][] = def.links.map(([a, b]) => [
    mapDir(a),
    mapDir(b),
  ]);

  return { def, openDirs, links };
}

/**
 * Returns all port nodes (`"x,y:DIR"`) reachable from the Start Ladder (and all connected Ladders).
 * When `teamFilter` is omitted, Blue and Green doors are BOTH passable (used for valid tile placement & flipping goals).
 * When `teamFilter` is `'blue'`, Green doors block passage; when `'green'`, Blue doors block passage.
 */
export function computeReachablePorts(
  board: SabBoardMap,
  teamFilter?: SabDoorTeam
): Set<string> {
  const visited = new Set<string>();
  const queue: { x: number; y: number; dir: SabDirection }[] = [];

  const enqueue = (x: number, y: number, dir: SabDirection) => {
    const key = `${x},${y}:${dir}`;
    if (!visited.has(key)) {
      visited.add(key);
      queue.push({ x, y, dir });
    }
  };

  // Seed BFS from Start tile and ALL ladder tiles on the board (Saboteur 2 official Ladder rule:
  // every Ladder connects directly to Start and every other Ladder)
  const ladderTiles = Object.values(board).filter((tile) => {
    if (tile.isGoal && !tile.revealed) return false;
    const def = getSabCardDef(tile.cardId);
    return def?.kind === 'path' && (tile.isStart || def.hasLadder);
  });

  for (const tile of ladderTiles) {
    const geo = getOrientedPathGeometry(tile.cardId, tile.rotated);
    if (!geo) continue;
    // Check door block on ladder tile if any
    if (teamFilter && geo.def.doorTeam && geo.def.doorTeam !== teamFilter) {
      continue;
    }
    for (const d of geo.openDirs) {
      enqueue(tile.x, tile.y, d);
    }
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const tile = board[coordKey(curr.x, curr.y)];
    if (!tile) continue;
    if (tile.isGoal && !tile.revealed) continue;

    const geo = getOrientedPathGeometry(tile.cardId, tile.rotated);
    if (!geo) continue;

    const doorBlocked =
      Boolean(teamFilter) &&
      Boolean(geo.def.doorTeam) &&
      geo.def.doorTeam !== teamFilter;

    // 1. Traverse internal links inside this tile (unless blocked by opponent's door)
    if (!doorBlocked) {
      for (const [a, b] of geo.links) {
        if (a === curr.dir) {
          enqueue(curr.x, curr.y, b);
        } else if (b === curr.dir) {
          enqueue(curr.x, curr.y, a);
        }
      }
      // If tile has ladder, all open ports on this ladder tile are reachable from the ladder hub
      if (geo.def.hasLadder || tile.isStart) {
        for (const d of geo.openDirs) {
          enqueue(curr.x, curr.y, d);
        }
      }
    }

    // 2. Step across the open edge to the neighboring tile
    if (geo.openDirs.has(curr.dir)) {
      const next = stepCoord(curr.x, curr.y, curr.dir);
      const neighbor = board[coordKey(next.x, next.y)];
      if (neighbor && (!neighbor.isGoal || neighbor.revealed)) {
        const nGeo = getOrientedPathGeometry(neighbor.cardId, neighbor.rotated);
        const opp = oppositeDir(curr.dir);
        if (nGeo && nGeo.openDirs.has(opp)) {
          enqueue(next.x, next.y, opp);
        }
      }
    }
  }

  return visited;
}

/**
 * Validates whether a path card can be legally placed at (x, y) with given rotation.
 * Rules enforced:
 * 1. Target cell is empty & inside playable mine bounds.
 * 2. Must be adjacent to at least one existing revealed tile.
 * 3. Every touching revealed tile MUST match open/closed edge strictly (no tunnel-into-rock wall).
 * 4. Must connect to the Start/Ladder network (either via an adjacent reachable open port, OR because this card itself is a Ladder).
 */
export function canPlacePathCard(
  board: SabBoardMap,
  cardId: string,
  x: number,
  y: number,
  rotated: boolean,
  cachedReachable?: Set<string>
): boolean {
  if (
    x < SAB_PLAYABLE_MIN_X ||
    x > SAB_PLAYABLE_MAX_X ||
    y < SAB_PLAYABLE_MIN_Y ||
    y > SAB_PLAYABLE_MAX_Y
  ) {
    return false;
  }

  if (board[coordKey(x, y)]) return false;

  const geo = getOrientedPathGeometry(cardId, rotated);
  if (!geo) return false;

  const reachable = cachedReachable ?? computeReachablePorts(board);
  const dirs: SabDirection[] = ['N', 'E', 'S', 'W'];

  let hasAdjacentRevealed = false;
  let connectsToNetwork = Boolean(geo.def.hasLadder);

  for (const dir of dirs) {
    const nb = stepCoord(x, y, dir);
    const neighbor = board[coordKey(nb.x, nb.y)];
    if (!neighbor) continue;

    // Unrevealed goal cards do not enforce edge-matching before they are flipped
    if (neighbor.isGoal && !neighbor.revealed) {
      continue;
    }

    hasAdjacentRevealed = true;
    const nGeo = getOrientedPathGeometry(neighbor.cardId, neighbor.rotated);
    if (!nGeo) return false;

    const myOpen = geo.openDirs.has(dir);
    const opp = oppositeDir(dir);
    const neighborOpen = nGeo.openDirs.has(opp);

    // Strict edge-matching rule
    if (myOpen !== neighborOpen) {
      return false;
    }

    if (myOpen && reachable.has(`${nb.x},${nb.y}:${opp}`)) {
      connectsToNetwork = true;
    }
  }

  return hasAdjacentRevealed && connectsToNetwork;
}

/**
 * Returns all valid (x, y) placements for a path card at a specific rotation.
 */
export function getValidPlacementsForCard(
  board: SabBoardMap,
  cardId: string,
  rotated: boolean
): { x: number; y: number }[] {
  const def = getSabCardDef(cardId);
  if (!def || def.kind !== 'path') return [];

  const reachable = computeReachablePorts(board);
  const candidateKeys = new Set<string>();
  const dirs: SabDirection[] = ['N', 'E', 'S', 'W'];

  for (const tile of Object.values(board)) {
    if (tile.isGoal && !tile.revealed) continue;
    for (const dir of dirs) {
      const nb = stepCoord(tile.x, tile.y, dir);
      const key = coordKey(nb.x, nb.y);
      if (!board[key]) {
        candidateKeys.add(key);
      }
    }
  }

  const valid: { x: number; y: number }[] = [];
  for (const key of candidateKeys) {
    const [xs, ys] = key.split(',').map(Number);
    if (canPlacePathCard(board, cardId, xs, ys, rotated, reachable)) {
      valid.push({ x: xs, y: ys });
    }
  }
  return valid;
}

/**
 * Checks if any unrevealed Goal card is now adjacent to a reachable open port.
 * Automatically flips it and picks a rotation that fits its touching open ports cleanly.
 */
export function revealReachedGoals(board: SabBoardMap): {
  updatedBoard: SabBoardMap;
  revealedGoals: {
    x: number;
    y: number;
    slotIndex: number;
    isGold: boolean;
  }[];
} {
  const updatedBoard: SabBoardMap = { ...board };
  const reachable = computeReachablePorts(updatedBoard);
  const revealedGoals: {
    x: number;
    y: number;
    slotIndex: number;
    isGold: boolean;
  }[] = [];

  const dirs: SabDirection[] = ['N', 'E', 'S', 'W'];

  for (const tile of Object.values(updatedBoard)) {
    if (!tile.isGoal || tile.revealed) continue;

    // Check if any adjacent tile has a reachable open port pointing INTO this goal
    let triggeredDir: SabDirection | null = null;
    for (const dir of dirs) {
      const nb = stepCoord(tile.x, tile.y, dir);
      const opp = oppositeDir(dir);
      if (reachable.has(`${nb.x},${nb.y}:${opp}`)) {
        triggeredDir = dir;
        break;
      }
    }

    if (!triggeredDir) continue;

    // Choose rotation (false vs true) that opens toward triggeredDir (official rule)
    let bestRotated = false;
    const geoNormal = getOrientedPathGeometry(tile.cardId, false);
    const geoFlipped = getOrientedPathGeometry(tile.cardId, true);
    if (
      geoNormal &&
      !geoNormal.openDirs.has(triggeredDir) &&
      geoFlipped &&
      geoFlipped.openDirs.has(triggeredDir)
    ) {
      bestRotated = true;
    }

    const key = coordKey(tile.x, tile.y);
    updatedBoard[key] = {
      ...tile,
      rotated: bestRotated,
      revealed: true,
    };

    revealedGoals.push({
      x: tile.x,
      y: tile.y,
      slotIndex: tile.goalSlotIndex ?? 0,
      isGold: tile.cardId === 'goal_gold',
    });
  }

  return { updatedBoard, revealedGoals };
}

/**
 * Determines which gold-digger team(s) actually have a door-unblocked route to the revealed Gold tile.
 * Official Saboteur 2 rule:
 * - If Blue can reach Gold without crossing a Green door -> Blue wins.
 * - If Green can reach Gold without crossing a Blue door -> Green wins.
 * - If both can reach (e.g. no blocking door on path) -> Both teams win!
 * - If the ONLY path to Gold crosses BOTH a Blue and Green door -> Saboteurs win instead!
 */
export function evaluateGoldReachByTeam(board: SabBoardMap): {
  goldRevealed: boolean;
  blueReachesGold: boolean;
  greenReachesGold: boolean;
} {
  const goldTile = Object.values(board).find(
    (t) => t.isGoal && t.cardId === 'goal_gold' && t.revealed
  );
  if (!goldTile) {
    return {
      goldRevealed: false,
      blueReachesGold: false,
      greenReachesGold: false,
    };
  }

  const dirs: SabDirection[] = ['N', 'E', 'S', 'W'];
  const bluePorts = computeReachablePorts(board, 'blue');
  const greenPorts = computeReachablePorts(board, 'green');

  const blueReachesGold = dirs.some((d) =>
    bluePorts.has(`${goldTile.x},${goldTile.y}:${d}`)
  );
  const greenReachesGold = dirs.some((d) =>
    greenPorts.has(`${goldTile.x},${goldTile.y}:${d}`)
  );

  return {
    goldRevealed: true,
    blueReachesGold,
    greenReachesGold,
  };
}

/**
 * Counts how many Crystal tiles are currently visible on the mine board (for Geologists).
 */
export function countVisibleCrystals(board: SabBoardMap): number {
  let count = 0;
  for (const tile of Object.values(board)) {
    if (tile.isGoal && !tile.revealed) continue;
    const def = getSabCardDef(tile.cardId);
    if (def?.kind === 'path' && def.hasCrystal) {
      count += 1;
    }
  }
  return count;
}

/**
 * Builds a fresh initial Saboteur mine board: Start Ladder at (0,2) and 3 shuffled Goals at (8,0), (8,2), (8,4).
 */
export function createInitialSaboteurBoard(): SabBoardMap {
  const goalCards = ['goal_gold', 'goal_stone_a', 'goal_stone_b'];
  for (let i = goalCards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [goalCards[i], goalCards[j]] = [goalCards[j], goalCards[i]];
  }

  const board: SabBoardMap = {
    [coordKey(SAB_START_COORD.x, SAB_START_COORD.y)]: {
      x: SAB_START_COORD.x,
      y: SAB_START_COORD.y,
      cardId: 'start_ladder',
      rotated: false,
      isStart: true,
      revealed: true,
    },
  };

  SAB_GOAL_COORDS.forEach((g, idx) => {
    board[coordKey(g.x, g.y)] = {
      x: g.x,
      y: g.y,
      cardId: goalCards[idx],
      rotated: false,
      isGoal: true,
      goalSlotIndex: g.slotIndex,
      revealed: false,
    };
  });

  return board;
}

export interface SabPlayerScoreInput {
  id: string;
  name: string;
  role: SabRoleId;
  jailed: boolean;
  hasTheft: boolean;
}

export interface SabRoundScoreOutput {
  winnerFaction: 'blue' | 'green' | 'both_diggers' | 'saboteur';
  winnerSummaryTh: string;
  crystalsOnBoard: number;
  roundGoldAwards: Record<string, number>;
  winnerPlayerIds: string[];
}

/**
 * Official Saboteur 2 Gold Nugget Scoring Formula:
 * - Gold Diggers (unjailed winners): 1 winner=5, 2=4, 3=3, 4=2, 5+=1
 * - Boss: wins if Blue or Green wins, gets base - 1 (min 0)
 * - Profiteer: ALWAYS wins, gets base - 2 (min 0)
 * - Saboteurs (if Gold not reached or blocked by both doors): 1 saboteur=4, 2-3=3, 4+=2
 * - Geologists (unjailed): 1 gold per visible crystal on board (floor-split if multiple geologists)
 */
export function calculateSaboteur2RoundScores(
  players: SabPlayerScoreInput[],
  board: SabBoardMap,
  goldReachedBy: {
    goldRevealed: boolean;
    blueReachesGold: boolean;
    greenReachesGold: boolean;
  }
): SabRoundScoreOutput {
  const awards: Record<string, number> = {};
  for (const p of players) {
    awards[p.id] = 0;
  }

  const crystalsOnBoard = countVisibleCrystals(board);
  const { goldRevealed, blueReachesGold, greenReachesGold } = goldReachedBy;
  const diggersWon = goldRevealed && (blueReachesGold || greenReachesGold);

  let winnerFaction: SabRoundScoreOutput['winnerFaction'] = 'saboteur';
  let winnerSummaryTh = '';
  const winnerPlayerIds: string[] = [];

  if (diggersWon) {
    if (blueReachesGold && greenReachesGold) {
      winnerFaction = 'both_diggers';
      winnerSummaryTh = 'ขุดถึงขุมทอง! ทั้งทีมน้ำเงินและทีมเขียวชนะร่วมกัน';
    } else if (blueReachesGold) {
      winnerFaction = 'blue';
      winnerSummaryTh = 'ขุดถึงขุมทองผ่านเส้นทางทีมน้ำเงิน! ทีมน้ำเงินชนะ';
    } else {
      winnerFaction = 'green';
      winnerSummaryTh = 'ขุดถึงขุมทองผ่านเส้นทางทีมเขียว! ทีมเขียวชนะ';
    }

    const eligibleWinners = players.filter((p) => {
      if (p.jailed) return false;
      if (p.role === 'sab_digger_blue' && blueReachesGold) return true;
      if (p.role === 'sab_digger_green' && greenReachesGold) return true;
      if (p.role === 'sab_boss') return true;
      if (p.role === 'sab_profiteer') return true;
      return false;
    });

    const n = eligibleWinners.length;
    const baseGold =
      n <= 1 ? 5 : n === 2 ? 4 : n === 3 ? 3 : n === 4 ? 2 : 1;

    for (const w of eligibleWinners) {
      winnerPlayerIds.push(w.id);
      if (w.role === 'sab_boss') {
        awards[w.id] += Math.max(0, baseGold - 1);
      } else if (w.role === 'sab_profiteer') {
        awards[w.id] += Math.max(0, baseGold - 2);
      } else {
        awards[w.id] += baseGold;
      }
    }
  } else {
    winnerFaction = 'saboteur';
    winnerSummaryTh = goldRevealed
      ? 'เส้นทางถูกประตูสองสีบล็อกทั้งคู่! ฝ่ายผู้ก่อวินาศกรรม (Saboteur) ชนะ!'
      : 'ไพ่หมดก่อนขุดถึงขุมทอง! ฝ่ายผู้ก่อวินาศกรรม (Saboteur) ชนะ!';

    const unjailedSaboteurs = players.filter(
      (p) => !p.jailed && p.role === 'sab_saboteur'
    );
    const sabCount = unjailedSaboteurs.length;
    const baseSabGold = sabCount <= 1 ? 4 : sabCount <= 3 ? 3 : 2;

    for (const s of unjailedSaboteurs) {
      winnerPlayerIds.push(s.id);
      awards[s.id] += baseSabGold;
    }

    // Profiteer also wins when Saboteurs win (base - 2)
    const profiteers = players.filter(
      (p) => !p.jailed && p.role === 'sab_profiteer'
    );
    for (const pr of profiteers) {
      winnerPlayerIds.push(pr.id);
      awards[pr.id] += Math.max(0, baseSabGold - 2);
    }
  }

  // Geologists independently score visible crystals (if not jailed)
  const unjailedGeologists = players.filter(
    (p) => !p.jailed && p.role === 'sab_geologist'
  );
  if (unjailedGeologists.length > 0 && crystalsOnBoard > 0) {
    const share = Math.floor(crystalsOnBoard / unjailedGeologists.length);
    for (const geo of unjailedGeologists) {
      awards[geo.id] += share;
      if (share > 0 && !winnerPlayerIds.includes(geo.id)) {
        winnerPlayerIds.push(geo.id);
      }
    }
  }

  return {
    winnerFaction,
    winnerSummaryTh,
    crystalsOnBoard,
    roundGoldAwards: awards,
    winnerPlayerIds,
  };
}
