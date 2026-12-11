/**
 * OUTBREAK DISTRICT — Core Domain Types & Mode Scaling Helpers.
 * Strictly pure TypeScript (Layer 0) — no React or Firebase imports.
 */

export type OutbreakGameMode = 'quick' | 'intense';
export type OutbreakStage = 'coop' | 'panic';

export type OutbreakSubPhase =
  | 'lobby'
  | 'action'
  | 'horde_event'
  | 'alpha_turn'
  | 'blind_defense'
  | 'defense_reveal'
  | 'scapegoat_vote'
  | 'infection_check'
  | 'end_of_day'
  | 'game_over';

export type OutbreakTileTypeId =
  | 'crossroads_start'
  | 'rescue_parking'
  | 'mall_rooftop'
  | 'high_school'
  | 'convenience_store'
  | 'clinic_pharmacy'
  | 'police_box'
  | 'gas_station'
  | 'general_hospital'
  | 'fresh_market'
  | 'arcade_shop'
  | 'hardware_store'
  | 'subway_station'
  | 'broadcast_tower'
  | 'church'
  | 'military_checkpoint'
  | 'river_bridge'
  | 'abandoned_alley_house';

export type OutbreakCharacterId =
  | 'local_student'
  | 'night_guard'
  | 'athlete'
  | 'nurse'
  | 'livestreamer'
  | 'mechanic'
  | 'rich_kid'
  | 'veteran';

export type OutbreakItemId =
  // 17 Base Loot Deck Items
  | 'baseball_bat'
  | 'steel_pipe'
  | 'kitchen_knife'
  | 'crowbar'
  | 'pistol_9mm'
  | 'shotgun'
  | 'molotov'
  | 'canned_food'
  | 'clean_water'
  | 'first_aid_kit'
  | 'bandage'
  | 'antivirus'
  | 'car_keys'
  | 'fuel_can'
  | 'handcuffs'
  | 'whistle_flare'
  | 'cash_briefcase'
  // 8 Smart Crafted Items
  | 'diy_molotov'
  | 'spiked_bat'
  | 'emergency_ration'
  | 'silenced_pistol'
  | 'door_barricade_trap'
  | 'lure_bomb_trap'
  | 'immunity_serum'
  | 'tuned_sports_car';

export type OutbreakRecipeId =
  | 'recipe_diy_molotov'
  | 'recipe_spiked_bat'
  | 'recipe_emergency_ration'
  | 'recipe_silenced_pistol'
  | 'recipe_door_barricade'
  | 'recipe_lure_bomb'
  | 'recipe_immunity_serum'
  | 'recipe_tuned_sports_car';

export type OutbreakEventId =
  | 'event_noise_swarm'
  | 'event_solo_ambush'
  | 'event_city_horde'
  | 'event_mutant_tank'
  | 'event_city_blackout'
  | 'event_mysterious_scream'
  | 'event_collapsed_door'
  | 'event_rescue_rumor';

export type OutbreakInfectionCard = 'safe' | 'infected' | 'carrier';
export type OutbreakInfectionStatus =
  | 'none'
  | 'safe'
  | 'infected'
  | 'carrier'
  | 'immune';

export interface OutbreakTileDefinition {
  id: OutbreakTileTypeId;
  nameTh: string;
  emoji: string;
  defaultLoot: number;
  shortRuleTh: string;
  isStart?: boolean;
  isEscape?: boolean;
  escapeKind?: 'car' | 'helicopter';
  explodesOnFire?: boolean;
  exitCostsTwoAp?: boolean;
  safeOneRoundMaxTwo?: boolean;
  allowsWarp?: boolean;
  allowsBroadcastLure?: boolean;
  noPvp?: boolean;
  mineTrap?: boolean;
  bridgeTollInPanic?: boolean;
  stealthIfAlone?: boolean;
}

export interface OutbreakCharacterDefinition {
  id: OutbreakCharacterId;
  nameTh: string;
  titleTh: string;
  emoji: string;
  maxHp: number;
  startingExtraLoot: number;
  skillNameTh: string;
  skillDescTh: string;
  hasActiveSkill: boolean;
  activeSkillPanicOnly?: boolean;
}

export interface OutbreakItemDefinition {
  id: OutbreakItemId;
  nameTh: string;
  emoji: string;
  category: 'weapon' | 'food' | 'medical' | 'utility' | 'escape' | 'crafted';
  attackPower: number;
  loud: boolean;
  singleUse: boolean;
  isFireOrGun?: boolean;
  isMelee?: boolean;
  isFood?: boolean;
  healHp?: number;
  panicOnlyPvp?: boolean;
  shortDescTh: string;
}

export interface OutbreakRecipeDefinition {
  id: OutbreakRecipeId;
  ingredients: [OutbreakItemId, OutbreakItemId];
  resultItemId: OutbreakItemId;
  nameTh: string;
  effectTh: string;
}

export interface OutbreakEventDefinition {
  id: OutbreakEventId;
  nameTh: string;
  emoji: string;
  severity: 'warning' | 'danger' | 'critical';
  descriptionTh: string;
}

export interface OutbreakHandItem {
  instanceId: string;
  itemId: OutbreakItemId;
  usedThisRound: boolean;
}

export interface OutbreakBoardTile {
  index: number;
  row: number;
  col: number;
  typeId: OutbreakTileTypeId;
  revealed: boolean;
  zombies: number;
  tankHp: number;
  lootRemaining: number;
  lockedUntilDay: number;
  trapCharges: number;
  lureBombArmed: boolean;
  mineTriggered: boolean;
  safeUsedOnDay: number;
  rubbleBlocked: boolean;
  exploded: boolean;
}

export interface OutbreakPlayerState {
  id: string;
  name: string;
  characterId: OutbreakCharacterId;
  hp: number;
  maxHp: number;
  ap: number;
  tileIndex: number;
  isAlphaZombie: boolean;
  zombieAp: number;
  escaped: boolean;
  escapeMethod?: 'car' | 'sports_car' | 'helicopter';
  hand: OutbreakHandItem[];
  infectionStatus: OutbreakInfectionStatus;
  infectionCountdown: number | null;
  carrierInfectedIds: string[];
  bittenThisRound: boolean;
  needsInfectionDraw: boolean;
  lastDrawnInfectionCard: OutbreakInfectionCard | null;
  handcuffedUntilDay: number;
  skillUsedOnDay: number;
  freeAthleteMoveUsedOnDay: number;
  nursePeekedMap: Record<string, OutbreakInfectionStatus>;
  foodConsumedOnDay: number;
}

export interface OutbreakTradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerInstanceId: string;
  offerItemId: OutbreakItemId;
  requestInstanceId: string;
  requestItemId: OutbreakItemId;
  tileIndex: number;
  createdAt: string;
}

export interface OutbreakDefenseContribution {
  playerId: string;
  passed: boolean;
  weaponInstanceIds: string[];
  attackPower: number;
  usedLoudWeapon: boolean;
  usedFireOrGun: boolean;
  usedMolotov: boolean;
  submittedAt: string;
}

export interface OutbreakDefenseTileState {
  tileIndex: number;
  playerIds: string[];
  initialZombies: number;
  initialTankHp: number;
  submissions: Record<string, OutbreakDefenseContribution>;
  resolved: boolean;
  totalAttack: number;
  totalThreat: number;
  succeeded: boolean;
  loudTriggered: boolean;
  gasExploded: boolean;
  summaryTh: string;
}

export interface OutbreakScapegoatVoteState {
  tileIndex: number;
  voterIds: string[];
  votes: Record<string, string>;
  resolved: boolean;
  victimIds: string[];
  wasTieOrTimeout: boolean;
  summaryTh: string;
}

export interface OutbreakActivityEntry {
  id: string;
  day: number;
  tone: 'info' | 'warn' | 'danger' | 'success' | 'zombie';
  textTh: string;
  timestamp: string;
}

export interface OutbreakVictoryResult {
  winType: 'escape' | 'survival' | 'zombie' | 'carrier';
  winnerIds: string[];
  winnerNames: string[];
  headlineTh: string;
  detailTh: string;
}

export interface OutbreakGameState {
  engine: 'outbreak-district';
  version: 1;
  roundMatchNumber: number;
  mode: OutbreakGameMode;
  gridRows: number;
  gridCols: number;
  day: number;
  maxDays: number;
  stage: OutbreakStage;
  panicStartDay: number;
  actionTimerSeconds: number;
  voteTimerSeconds: number;
  escapeSeats: number;
  escapeSeatsRemaining: number;
  subPhase: OutbreakSubPhase;
  phaseDeadlineIso: string | null;
  helicopterArrivesDay: number | null;
  blackoutActive: boolean;
  pendingLoudSpawns: number;
  turnOrderIds: string[];
  activeTurnIndex: number;
  activePlayerId: string | null;
  alphaTurnIndex: number;
  activeAlphaId: string | null;
  tiles: OutbreakBoardTile[];
  players: Record<string, OutbreakPlayerState>;
  lootDeck: OutbreakItemId[];
  infectionDeck: OutbreakInfectionCard[];
  eventDeck: OutbreakEventId[];
  activeEventId: OutbreakEventId | null;
  activeEventSummaryTh: string;
  pendingTrade: OutbreakTradeOffer | null;
  defenseTiles: OutbreakDefenseTileState[];
  scapegoatQueue: OutbreakScapegoatVoteState[];
  activeScapegoatIndex: number;
  foodPendingIds: string[];
  panicAlertTriggered: boolean;
  activityFeed: OutbreakActivityEntry[];
  lastEventId: string;
  lastEventType:
    | 'lobby'
    | 'match_start'
    | 'panic_trigger'
    | 'horde_event'
    | 'alpha_turn'
    | 'blind_defense'
    | 'defense_reveal'
    | 'scapegoat_vote'
    | 'infection_check'
    | 'end_of_day'
    | 'escape'
    | 'gunshot'
    | 'explosion'
    | 'game_over';
  lastEventSummaryTh: string;
  victory: OutbreakVictoryResult | null;
  eloRecorded: boolean;
}

export interface OutbreakModeConfig {
  mode: OutbreakGameMode;
  labelTh: string;
  durationTh: string;
  gridRows: number;
  gridCols: number;
  maxDays: number;
  panicStartDay: number;
  actionTimerSeconds: number;
  voteTimerSeconds: number;
  escapeSeats: number;
}

export function getOutbreakModeConfig(
  mode: OutbreakGameMode,
  playerCount: number
): OutbreakModeConfig {
  const clampedPlayers = Math.max(4, Math.min(8, playerCount));
  const escapeSeats = Math.max(1, Math.floor(clampedPlayers / 2));

  if (mode === 'quick') {
    return {
      mode: 'quick',
      labelTh: 'โหมดจบไว (Quick Mode)',
      durationTh: '10–15 นาที',
      gridRows: 3,
      gridCols: 4,
      maxDays: 4,
      panicStartDay: 2,
      actionTimerSeconds: 25,
      voteTimerSeconds: 30,
      escapeSeats,
    };
  }

  const isLargeMap = clampedPlayers >= 7;
  return {
    mode: 'intense',
    labelTh: 'โหมดเข้มข้น (Intense Mode)',
    durationTh: '25–30 นาที',
    gridRows: isLargeMap ? 5 : 4,
    gridCols: isLargeMap ? 5 : 4,
    maxDays: clampedPlayers >= 8 ? 6 : 5,
    panicStartDay: 3,
    actionTimerSeconds: 40,
    voteTimerSeconds: 45,
    escapeSeats,
  };
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function isOutbreakGameState(value: unknown): value is OutbreakGameState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<OutbreakGameState>;
  return candidate.engine === 'outbreak-district' && Array.isArray(candidate.tiles);
}
