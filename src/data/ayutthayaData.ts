// บุกเบิกอโยธยา (Ayutthaya: Golden Trade) — Resources, Terrains, Building Costs, Royal Decrees & State Types

export type AyutthayaResourceId =
  | 'rice'
  | 'teak'
  | 'silk'
  | 'brick'
  | 'spices';

export type AyutthayaTerrainId = AyutthayaResourceId | 'floodplain';

export type AyutthayaDecreeType =
  | 'patrol_fleet'
  | 'heritage_temple'
  | 'shortcut_canal'
  | 'krom_tha_minister'
  | 'royal_monopoly';

export type AyutthayaMatchSubPhase =
  | 'setup_village'
  | 'setup_canal'
  | 'roll_phase'
  | 'monsoon_discard'
  | 'monsoon_move'
  | 'action_phase'
  | 'finished';

export interface AyutthayaResourceMeta {
  id: AyutthayaResourceId;
  nameTh: string;
  nameEn: string;
  sourceLabelTh: string;
  emoji: string;
  tileCount: number;
  hexFillColor: string;
  hexStrokeColor: string;
  badgeClass: string;
  cardBgClass: string;
}

export const AYUTTHAYA_RESOURCE_IDS: readonly AyutthayaResourceId[] = [
  'rice',
  'teak',
  'silk',
  'brick',
  'spices',
] as const;

export const AYUTTHAYA_RESOURCES: Record<
  AyutthayaResourceId,
  AyutthayaResourceMeta
> = {
  rice: {
    id: 'rice',
    nameTh: 'ข้าว',
    nameEn: 'Rice',
    sourceLabelTh: 'ทุ่งนาลุ่มน้ำ',
    emoji: '🌾',
    tileCount: 4,
    hexFillColor: '#D4AF37',
    hexStrokeColor: '#FEF08A',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
    cardBgClass: 'bg-amber-950/70 border-amber-500/50 text-amber-100',
  },
  teak: {
    id: 'teak',
    nameTh: 'ไม้สัก',
    nameEn: 'Teak',
    sourceLabelTh: 'ป่าไม้สัก',
    emoji: '🪵',
    tileCount: 4,
    hexFillColor: '#155E38',
    hexStrokeColor: '#86EFAC',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    cardBgClass: 'bg-emerald-950/70 border-emerald-500/50 text-emerald-100',
  },
  silk: {
    id: 'silk',
    nameTh: 'ผ้าไหม',
    nameEn: 'Silk',
    sourceLabelTh: 'หมู่บ้านทอผ้า',
    emoji: '🧣',
    tileCount: 4,
    hexFillColor: '#4F46E5',
    hexStrokeColor: '#C4B5FD',
    badgeClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50',
    cardBgClass: 'bg-indigo-950/70 border-indigo-500/50 text-indigo-100',
  },
  brick: {
    id: 'brick',
    nameTh: 'อิฐมอญ',
    nameEn: 'Brick',
    sourceLabelTh: 'เตาเผาดินเหนียว',
    emoji: '🧱',
    tileCount: 3,
    hexFillColor: '#A63A2B',
    hexStrokeColor: '#FDBA74',
    badgeClass: 'bg-orange-500/20 text-orange-200 border-orange-400/50',
    cardBgClass: 'bg-orange-950/70 border-orange-500/50 text-orange-100',
  },
  spices: {
    id: 'spices',
    nameTh: 'ดีบุก & เครื่องเทศ',
    nameEn: 'Spices & Tin',
    sourceLabelTh: 'ภูเขาแร่ / ป่าเครื่องเทศ',
    emoji: '🏺',
    tileCount: 3,
    hexFillColor: '#475569',
    hexStrokeColor: '#CBD5E1',
    badgeClass: 'bg-slate-500/25 text-slate-200 border-slate-400/50',
    cardBgClass: 'bg-slate-900/90 border-slate-500/50 text-slate-100',
  },
};

export const FLOODPLAIN_META = {
  id: 'floodplain' as const,
  nameTh: 'พื้นที่น้ำหลาก',
  nameEn: 'Floodplain',
  emoji: '🌊',
  hexFillColor: '#64748B',
  hexStrokeColor: '#93C5FD',
};

// 19 hex terrains: 4 rice, 4 teak, 4 silk, 3 brick, 3 spices, 1 floodplain
export const STANDARD_TERRAIN_POOL: readonly AyutthayaTerrainId[] = [
  'rice',
  'rice',
  'rice',
  'rice',
  'teak',
  'teak',
  'teak',
  'teak',
  'silk',
  'silk',
  'silk',
  'silk',
  'brick',
  'brick',
  'brick',
  'spices',
  'spices',
  'spices',
  'floodplain',
] as const;

// 18 number tokens (2..12 excluding 7)
export const STANDARD_NUMBER_TOKENS: readonly number[] = [
  5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11,
] as const;

export function getNumberPipCount(num: number | null): number {
  switch (num) {
    case 2:
    case 12:
      return 1;
    case 3:
    case 11:
      return 2;
    case 4:
    case 10:
      return 3;
    case 5:
    case 9:
      return 4;
    case 6:
    case 8:
      return 5;
    default:
      return 0;
  }
}

export type AyutthayaBuildActionId =
  | 'canal'
  | 'village'
  | 'citadel'
  | 'royal_decree';

export interface AyutthayaBuildingCostMeta {
  id: AyutthayaBuildActionId;
  nameTh: string;
  nameEn: string;
  emoji: string;
  prestigePoints: string;
  cost: Record<AyutthayaResourceId, number>;
  shortDescTh: string;
}

export const AYUTTHAYA_BUILDING_COSTS: Record<
  AyutthayaBuildActionId,
  AyutthayaBuildingCostMeta
> = {
  canal: {
    id: 'canal',
    nameTh: 'คลอง / ทางเกวียน',
    nameEn: 'Canal / Road',
    emoji: '🛶',
    prestigePoints: '0 บารมี',
    cost: { rice: 0, teak: 1, silk: 0, brick: 1, spices: 0 },
    shortDescTh: 'ใช้ 1 ไม้สัก + 1 อิฐมอญ · วางบนเส้นขอบเชื่อมไปยังจุดสร้างหมู่บ้านใหม่',
  },
  village: {
    id: 'village',
    nameTh: 'เรือนแพ / หมู่บ้าน',
    nameEn: 'Village',
    emoji: '🏡',
    prestigePoints: '+1 บารมี',
    cost: { rice: 1, teak: 1, silk: 1, brick: 1, spices: 0 },
    shortDescTh:
      'ใช้ 1 ไม้สัก + 1 อิฐมอญ + 1 ข้าว + 1 ผ้าไหม · รับทรัพยากร 1 ใบเมื่อทอยตรงเลข',
  },
  citadel: {
    id: 'citadel',
    nameTh: 'เมืองท่า / ป้อมปราการ',
    nameEn: 'Citadel',
    emoji: '🏯',
    prestigePoints: '+2 บารมี',
    cost: { rice: 2, teak: 0, silk: 0, brick: 0, spices: 3 },
    shortDescTh:
      'ใช้ 2 ข้าว + 3 ดีบุก/เครื่องเทศ · อัปเกรดทับหมู่บ้านเดิม เก็บทรัพยากรเพิ่มเป็น 2 ใบ',
  },
  royal_decree: {
    id: 'royal_decree',
    nameTh: 'จั่วการ์ดสารตรา',
    nameEn: 'Royal Decree',
    emoji: '📜',
    prestigePoints: 'ตามการ์ด',
    cost: { rice: 1, teak: 0, silk: 1, brick: 0, spices: 1 },
    shortDescTh:
      'ใช้ 1 ข้าว + 1 ผ้าไหม + 1 ดีบุก/เครื่องเทศ · จั่วการ์ดความสามารถพิเศษจากกองกลาง',
  },
};

export interface AyutthayaDecreeMeta {
  type: AyutthayaDecreeType;
  nameTh: string;
  nameEn: string;
  emoji: string;
  deckCopies: number;
  descTh: string;
  badgeClass: string;
}

export const AYUTTHAYA_DECREE_META: Record<
  AyutthayaDecreeType,
  AyutthayaDecreeMeta
> = {
  patrol_fleet: {
    type: 'patrol_fleet',
    nameTh: 'กองเรือลาดตระเวน',
    nameEn: 'Patrol Fleet',
    emoji: '⛵',
    deckCopies: 14,
    descTh:
      'ย้ายหมากพายุน้ำหลากไปช่องอื่นและขโมยทรัพยากร 1 ใบ (สะสมครบ 3 ใบชิงตำแหน่ง แม่ทัพใหญ่กรุงศรีฯ +2 บารมี)',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
  },
  heritage_temple: {
    type: 'heritage_temple',
    nameTh: 'โบราณสถาน / วัดวาอาราม',
    nameEn: 'Heritage Temple',
    emoji: '🛕',
    deckCopies: 5,
    descTh: 'รับทันที +1 คะแนนบารมีถาวร (นับรวมเข้าสู่เป้าหมาย 10 คะแนนบารมีทันที)',
    badgeClass: 'bg-amber-500/25 text-amber-200 border-amber-400/60',
  },
  shortcut_canal: {
    type: 'shortcut_canal',
    nameTh: 'ขุดคลองลัด',
    nameEn: 'Shortcut Canal',
    emoji: '⛏️',
    deckCopies: 2,
    descTh: 'วางคลอง / ทางเกวียนบนเส้นขอบที่เชื่อมต่อได้ฟรีทันที 2 เส้น',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
  },
  krom_tha_minister: {
    type: 'krom_tha_minister',
    nameTh: 'เจ้ากรมท่า',
    nameEn: 'Port Minister',
    emoji: '💰',
    deckCopies: 2,
    descTh: 'เลือกรับทรัพยากรชนิดใดก็ได้จากพระคลังสินค้าฟรีทันที 2 ใบ',
    badgeClass: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50',
  },
  royal_monopoly: {
    type: 'royal_monopoly',
    nameTh: 'ผูกขาดพระคลังสินค้า',
    nameEn: 'Royal Monopoly',
    emoji: '👑',
    deckCopies: 2,
    descTh:
      'ประกาศชื่อทรัพยากร 1 ชนิด ผู้เล่นอื่นทุกคนต้องส่งมอบทรัพยากรชนิดนั้นทั้งหมดที่มีให้คุณทันที',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
  },
};

export interface AyutthayaMerchantColor {
  id: string;
  titleTh: string;
  hexFill: string;
  hexStroke: string;
  badgeClass: string;
  dotClass: string;
}

export const AYUTTHAYA_MERCHANT_COLORS: readonly AyutthayaMerchantColor[] = [
  {
    id: 'gold',
    titleTh: 'เจ้าสัวทองคำเปลว',
    hexFill: '#F59E0B',
    hexStroke: '#FEF3C7',
    badgeClass: 'bg-amber-500/25 text-amber-200 border-amber-400/60',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'crimson',
    titleTh: 'เจ้าสัวชาดดินเผา',
    hexFill: '#E11D48',
    hexStroke: '#FFE4E6',
    badgeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/60',
    dotClass: 'bg-rose-500',
  },
  {
    id: 'emerald',
    titleTh: 'เจ้าสัวหยกมรกต',
    hexFill: '#10B981',
    hexStroke: '#D1FAE5',
    badgeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60',
    dotClass: 'bg-emerald-400',
  },
  {
    id: 'cyan',
    titleTh: 'เจ้าสัวครามสมุทร',
    hexFill: '#06B6D4',
    hexStroke: '#CFFAFE',
    badgeClass: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/60',
    dotClass: 'bg-cyan-400',
  },
] as const;

export interface AyutthayaPortConfig {
  id: string;
  nameTh: string;
  ratio: 2 | 3;
  resource: AyutthayaResourceId | 'any';
  emoji: string;
  labelShort: string;
}

export const AYUTTHAYA_TRADE_PORTS: readonly AyutthayaPortConfig[] = [
  {
    id: 'port_china_silk',
    nameTh: 'ท่าเรือสำเภาจีน (ผ้าไหม 2:1)',
    ratio: 2,
    resource: 'silk',
    emoji: '🧣',
    labelShort: '2:1 ผ้าไหม',
  },
  {
    id: 'port_holland_spices',
    nameTh: 'ท่าเรือฮอลันดา (ดีบุก/เครื่องเทศ 2:1)',
    ratio: 2,
    resource: 'spices',
    emoji: '🏺',
    labelShort: '2:1 เครื่องเทศ',
  },
  {
    id: 'port_portugal_brick',
    nameTh: 'ท่าเรือโปรตุเกส (อิฐมอญ 2:1)',
    ratio: 2,
    resource: 'brick',
    emoji: '🧱',
    labelShort: '2:1 อิฐมอญ',
  },
  {
    id: 'port_japan_teak',
    nameTh: 'ท่าเรือสำเภาญี่ปุ่น (ไม้สัก 2:1)',
    ratio: 2,
    resource: 'teak',
    emoji: '🪵',
    labelShort: '2:1 ไม้สัก',
  },
  {
    id: 'port_south_rice',
    nameTh: 'ท่าเรือหัวเมืองใต้ (ข้าว 2:1)',
    ratio: 2,
    resource: 'rice',
    emoji: '🌾',
    labelShort: '2:1 ข้าว',
  },
  {
    id: 'port_royal_1',
    nameTh: 'ท่าเรือสำเภาหลวง (3:1 ทุกชนิด)',
    ratio: 3,
    resource: 'any',
    emoji: '⚓',
    labelShort: '3:1 ทั่วไป',
  },
  {
    id: 'port_royal_2',
    nameTh: 'ท่าเรือปากน้ำ (3:1 ทุกชนิด)',
    ratio: 3,
    resource: 'any',
    emoji: '⚓',
    labelShort: '3:1 ทั่วไป',
  },
  {
    id: 'port_royal_3',
    nameTh: 'ท่าเรือบางกอก (3:1 ทุกชนิด)',
    ratio: 3,
    resource: 'any',
    emoji: '⚓',
    labelShort: '3:1 ทั่วไป',
  },
  {
    id: 'port_royal_4',
    nameTh: 'ท่าเรือป้อมเพชร (3:1 ทุกชนิด)',
    ratio: 3,
    resource: 'any',
    emoji: '⚓',
    labelShort: '3:1 ทั่วไป',
  },
] as const;

export interface AyutthayaHexTile {
  id: number;
  q: number;
  r: number;
  cx: number;
  cy: number;
  terrain: AyutthayaTerrainId;
  numberToken: number | null;
  hasMonsoon: boolean;
  vertexIds: number[];
}

export interface AyutthayaVertex {
  id: number;
  x: number;
  y: number;
  adjacentHexIds: number[];
  neighborVertexIds: number[];
  incidentEdgeIds: number[];
  ownerId: string | null;
  building: 'village' | 'citadel' | null;
  portId: string | null;
}

export interface AyutthayaEdge {
  id: number;
  v1: number;
  v2: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mx: number;
  my: number;
  ownerId: string | null;
}

export interface AyutthayaDecreeCardInstance {
  id: string;
  type: AyutthayaDecreeType;
  boughtTurnNumber: number;
  played: boolean;
}

export interface AyutthayaMerchantState {
  playerId: string;
  playerName: string;
  colorIndex: number;
  resources: Record<AyutthayaResourceId, number>;
  decreeHand: AyutthayaDecreeCardInstance[];
  playedPatrolCount: number;
  longestCanalLength: number;
  villageCount: number;
  citadelCount: number;
  publicPrestige: number;
  totalPrestige: number;
  pendingDiscardCount: number;
}

export interface AyutthayaTradeOffer {
  id: string;
  fromPlayerId: string;
  fromPlayerName: string;
  giveResource: AyutthayaResourceId;
  giveAmount: number;
  wantResource: AyutthayaResourceId;
  wantAmount: number;
  declinedByIds: string[];
}

export interface AyutthayaGameState {
  roundNumber: number;
  targetPrestige: number;
  mapSeed: number;
  subPhase: AyutthayaMatchSubPhase;
  turnNumber: number;
  turnOrderIds: string[];
  activePlayerId: string;
  setupSequencePlayerIds: string[];
  setupStepIndex: number;
  setupLastVillageVertexId: number | null;
  lastDice: [number, number] | null;
  decreePlayedThisTurn: boolean;
  freeCanalsRemaining: number;
  hexes: AyutthayaHexTile[];
  vertices: AyutthayaVertex[];
  edges: AyutthayaEdge[];
  decreeDeck: AyutthayaDecreeType[];
  merchants: Record<string, AyutthayaMerchantState>;
  longestCanalOwnerId: string | null;
  largestPatrolOwnerId: string | null;
  pendingTradeOffer: AyutthayaTradeOffer | null;
  winnerId: string | null;
  winnerName: string | null;
  eloRecorded: boolean;
  actionLog: string[];
  lastEventId: string;
  lastEventSummaryTh: string;
}

export function isAyutthayaGameState(
  raw: unknown
): raw is AyutthayaGameState {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<AyutthayaGameState>;
  return (
    typeof candidate.subPhase === 'string' &&
    Array.isArray(candidate.hexes) &&
    Array.isArray(candidate.vertices) &&
    Array.isArray(candidate.edges) &&
    typeof candidate.merchants === 'object' &&
    candidate.merchants !== null
  );
}
