// One Night Ultimate Werewolf (คืนหมาป่า) — Standard 10-Role Deck, Presets & State Types

export type WerewolfRoleId =
  | 'werewolf'
  | 'minion'
  | 'mason'
  | 'seer'
  | 'robber'
  | 'troublemaker'
  | 'drunk'
  | 'insomniac'
  | 'hunter'
  | 'tanner'
  | 'villager';

export type WerewolfNightStepRole =
  | 'werewolf'
  | 'minion'
  | 'mason'
  | 'seer'
  | 'robber'
  | 'troublemaker'
  | 'drunk'
  | 'insomniac';

export type WerewolfTeam = 'village' | 'werewolf' | 'tanner';

export type WerewolfDiscussionMinutes = 3 | 5 | 7;

export interface WerewolfRoleMeta {
  id: WerewolfRoleId;
  nameTh: string;
  nameEn: string;
  emoji: string;
  team: WerewolfTeam;
  teamLabelTh: string;
  maxCopies: number;
  nightOrder: number | null;
  shortAbilityTh: string;
  nightPromptTh: string;
  gmWakeScriptTh: string;
  gmSleepScriptTh: string;
  badgeClass: string;
  cardBorderClass: string;
  cardBgClass: string;
}

export const CANONICAL_NIGHT_ORDER: readonly WerewolfNightStepRole[] = [
  'werewolf',
  'minion',
  'mason',
  'seer',
  'robber',
  'troublemaker',
  'drunk',
  'insomniac',
] as const;

export const WEREWOLF_ROLE_ORDER: readonly WerewolfRoleId[] = [
  'werewolf',
  'minion',
  'mason',
  'seer',
  'robber',
  'troublemaker',
  'drunk',
  'insomniac',
  'hunter',
  'tanner',
  'villager',
] as const;

export const WEREWOLF_ROLE_META: Record<WerewolfRoleId, WerewolfRoleMeta> = {
  werewolf: {
    id: 'werewolf',
    nameTh: 'มนุษย์หมาป่า',
    nameEn: 'Werewolf',
    emoji: '🐺',
    team: 'werewolf',
    teamLabelTh: 'ฝ่ายหมาป่า',
    maxCopies: 2,
    nightOrder: 1,
    shortAbilityTh:
      'เห็นหมาป่าตัวอื่น หากอยู่ตัวเดียวสามารถแอบดูการ์ดกองกลางได้ 1 ใบ',
    nightPromptTh:
      'ตรวจดูพวกพ้องหมาป่า หากคุณเป็นหมาป่าโดดเดี่ยว ให้เลือกแอบดูการ์ดกองกลาง 1 ใบ',
    gmWakeScriptTh:
      'มนุษย์หมาป่าลืมตาขึ้น มองหาพวกพ้องของคุณ หากอยู่ตัวเดียวให้แอบดูการ์ดกองกลาง 1 ใบ',
    gmSleepScriptTh: 'มนุษย์หมาป่าหลับตาลง',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
    cardBorderClass: 'border-rose-500/70',
    cardBgClass: 'from-rose-950/90 via-[#1f1020] to-slate-950',
  },
  minion: {
    id: 'minion',
    nameTh: 'ลูกสมุน',
    nameEn: 'Minion',
    emoji: '🦇',
    team: 'werewolf',
    teamLabelTh: 'ฝ่ายหมาป่า',
    maxCopies: 1,
    nightOrder: 2,
    shortAbilityTh:
      'รู้ว่าใครเป็นหมาป่า ช่วยเบี่ยงเบนความสนใจแทนหมาป่า (หมาป่าไม่รู้ว่าคุณคือลูกสมุน)',
    nightPromptTh:
      'ดูรายชื่อมนุษย์หมาป่าในวงนี้และจำไว้ให้ดี เพื่อปกป้องพวกเขาในตอนเช้า',
    gmWakeScriptTh: 'ลูกสมุนลืมตาขึ้น ตรวจดูว่าใครคือมนุษย์หมาป่าในค่ำคืนนี้',
    gmSleepScriptTh: 'ลูกสมุนหลับตาลง',
    badgeClass: 'bg-red-500/20 text-red-200 border-red-500/40',
    cardBorderClass: 'border-red-500/60',
    cardBgClass: 'from-red-950/85 via-[#1c1022] to-slate-950',
  },
  mason: {
    id: 'mason',
    nameTh: 'ช่างหิน',
    nameEn: 'Mason',
    emoji: '🧱',
    team: 'village',
    teamLabelTh: 'ฝ่ายชาวบ้าน',
    maxCopies: 2,
    nightOrder: 3,
    shortAbilityTh:
      'ตื่นมาพบช่างหินอีกคนเพื่อยืนยันความบริสุทธิ์ซึ่งกันและกัน',
    nightPromptTh: 'ตรวจดูคู่หูช่างหินของคุณ (หากไม่มี แปลว่าอีกใบอยู่กองกลาง)',
    gmWakeScriptTh: 'ช่างหินลืมตาขึ้น มองหาคู่หูช่างหินของคุณ',
    gmSleepScriptTh: 'ช่างหินหลับตาลง',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-500/40',
    cardBorderClass: 'border-sky-500/60',
    cardBgClass: 'from-sky-950/85 via-slate-900 to-slate-950',
  },
  seer: {
    id: 'seer',
    nameTh: 'นักพยากรณ์',
    nameEn: 'Seer',
    emoji: '🔮',
    team: 'village',
    teamLabelTh: 'ฝ่ายชาวบ้าน',
    maxCopies: 1,
    nightOrder: 4,
    shortAbilityTh: 'เลือกแอบดูการ์ดของผู้เล่น 1 คน หรือการ์ดกองกลาง 2 ใบ',
    nightPromptTh:
      'เลือกแอบดูการ์ดของผู้เล่น 1 คน หรือเลือกดูการ์ดกองกลาง 2 ใบ',
    gmWakeScriptTh:
      'นักพยากรณ์ลืมตาขึ้น เลือกแอบดูการ์ดของผู้เล่น 1 คน หรือการ์ดกองกลาง 2 ใบ',
    gmSleepScriptTh: 'นักพยากรณ์หลับตาลง',
    badgeClass: 'bg-violet-500/20 text-violet-200 border-violet-500/40',
    cardBorderClass: 'border-violet-500/70',
    cardBgClass: 'from-violet-950/90 via-indigo-950 to-slate-950',
  },
  robber: {
    id: 'robber',
    nameTh: 'โจร',
    nameEn: 'Robber',
    emoji: '🦹',
    team: 'village',
    teamLabelTh: 'ฝ่ายชาวบ้าน',
    maxCopies: 1,
    nightOrder: 5,
    shortAbilityTh:
      'สลับการ์ดของตัวเองกับผู้เล่น 1 คน แล้วแอบดูการ์ดใบใหม่ที่ได้มา (อยู่ฝั่งบทบาทใหม่)',
    nightPromptTh:
      'เลือกผู้เล่น 1 คนเพื่อสลับการ์ดและดูบทบาทใหม่ของคุณ หรือเลือกไม่สลับ',
    gmWakeScriptTh:
      'โจรลืมตาขึ้น คุณสามารถสลับการ์ดของตัวเองกับผู้เล่น 1 คน แล้วดูการ์ดใบใหม่ของคุณ',
    gmSleepScriptTh: 'โจรหลับตาลง',
    badgeClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/40',
    cardBorderClass: 'border-indigo-500/70',
    cardBgClass: 'from-indigo-950/90 via-slate-900 to-slate-950',
  },
  troublemaker: {
    id: 'troublemaker',
    nameTh: 'ตัวป่วน',
    nameEn: 'Troublemaker',
    emoji: '🃏',
    team: 'village',
    teamLabelTh: 'ฝ่ายชาวบ้าน',
    maxCopies: 1,
    nightOrder: 6,
    shortAbilityTh: 'แอบสลับการ์ดของผู้เล่นอื่น 2 คน โดยไม่ดูการ์ดของพวกเขา',
    nightPromptTh: 'เลือกผู้เล่นอื่น 2 คนเพื่อสลับการ์ดกันโดยไม่ดู หรือข้าม',
    gmWakeScriptTh:
      'ตัวป่วนลืมตาขึ้น คุณสามารถสลับการ์ดของผู้เล่นอื่น 2 คนโดยไม่ดูการ์ดได้',
    gmSleepScriptTh: 'ตัวป่วนหลับตาลง',
    badgeClass: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/40',
    cardBorderClass: 'border-fuchsia-500/70',
    cardBgClass: 'from-fuchsia-950/85 via-slate-900 to-slate-950',
  },
  drunk: {
    id: 'drunk',
    nameTh: 'ขี้เมา',
    nameEn: 'Drunk',
    emoji: '🍺',
    team: 'village',
    teamLabelTh: 'ฝ่ายชาวบ้าน',
    maxCopies: 1,
    nightOrder: 7,
    shortAbilityTh:
      'ต้องสลับการ์ดตัวเองกับกองกลาง 1 ใบโดยไม่ได้ดู (ตอนเช้าไม่รู้ว่าตัวเองกลายเป็นอะไร)',
    nightPromptTh:
      'เลือกการ์ดกองกลาง 1 ใบเพื่อสลับกับการ์ดของคุณโดยไม่ดูหน้าไพ่',
    gmWakeScriptTh:
      'ขี้เมาลืมตาขึ้น สลับการ์ดของคุณกับการ์ดกองกลาง 1 ใบโดยห้ามดู',
    gmSleepScriptTh: 'ขี้เมาหลับตาลง',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-500/40',
    cardBorderClass: 'border-amber-500/70',
    cardBgClass: 'from-amber-950/85 via-slate-900 to-slate-950',
  },
  insomniac: {
    id: 'insomniac',
    nameTh: 'คนนอนไม่หลับ',
    nameEn: 'Insomniac',
    emoji: '🦉',
    team: 'village',
    teamLabelTh: 'ฝ่ายชาวบ้าน',
    maxCopies: 1,
    nightOrder: 8,
    shortAbilityTh:
      'ตื่นคนสุดท้ายก่อนเช้าเพื่อเช็กการ์ดของตัวเองว่าโดนใครแอบสลับไปหรือเปล่า',
    nightPromptTh: 'ตรวจสอบการ์ดใบปัจจุบันที่อยู่ตรงหน้าคุณในตอนท้ายคืน',
    gmWakeScriptTh:
      'คนนอนไม่หลับลืมตาขึ้น เช็กการ์ดของคุณดูว่าตอนนี้ยังเป็นใบเดิมอยู่ไหม',
    gmSleepScriptTh: 'คนนอนไม่หลับหลับตาลง',
    badgeClass: 'bg-teal-500/20 text-teal-200 border-teal-500/40',
    cardBorderClass: 'border-teal-500/70',
    cardBgClass: 'from-teal-950/85 via-slate-900 to-slate-950',
  },
  hunter: {
    id: 'hunter',
    nameTh: 'นายพราน',
    nameEn: 'Hunter',
    emoji: '🏹',
    team: 'village',
    teamLabelTh: 'ฝ่ายชาวบ้าน',
    maxCopies: 1,
    nightOrder: null,
    shortAbilityTh:
      'ไม่ตื่นกลางคืน แต่หากถูกโหวตตาย คนที่คุณชี้โหวตจะตายตกตามไปด้วยทันที',
    nightPromptTh: 'หลับตลอดคืน ใช้ปืนนายพรานในตอนโหวตเช้า',
    gmWakeScriptTh: '',
    gmSleepScriptTh: '',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40',
    cardBorderClass: 'border-emerald-500/60',
    cardBgClass: 'from-emerald-950/85 via-slate-900 to-slate-950',
  },
  tanner: {
    id: 'tanner',
    nameTh: 'คนฟอกหนัง',
    nameEn: 'Tanner',
    emoji: '🎭',
    team: 'tanner',
    teamLabelTh: 'ฝ่ายอิสระ (Tanner)',
    maxCopies: 1,
    nightOrder: null,
    shortAbilityTh:
      'เกลียดชีวิตตัวเอง! ชนะทันทีหากทำให้ชาวบ้านโหวตกำจัดตัวเองได้สำเร็จ',
    nightPromptTh: 'หลับตลอดคืน ทำตัวให้น่าสงสัยที่สุดตอนเช้า',
    gmWakeScriptTh: '',
    gmSleepScriptTh: '',
    badgeClass: 'bg-orange-500/20 text-orange-200 border-orange-500/40',
    cardBorderClass: 'border-orange-500/70',
    cardBgClass: 'from-orange-950/85 via-slate-900 to-slate-950',
  },
  villager: {
    id: 'villager',
    nameTh: 'ชาวบ้าน',
    nameEn: 'Villager',
    emoji: '🏡',
    team: 'village',
    teamLabelTh: 'ฝ่ายชาวบ้าน',
    maxCopies: 3,
    nightOrder: null,
    shortAbilityTh: 'ไม่มีพลังพิเศษตอนกลางคืน ช่วยจับพิรุธและโหวตจับมนุษย์หมาป่า',
    nightPromptTh: 'หลับตลอดคืน',
    gmWakeScriptTh: '',
    gmSleepScriptTh: '',
    badgeClass: 'bg-slate-500/20 text-slate-200 border-slate-500/40',
    cardBorderClass: 'border-slate-500/60',
    cardBgClass: 'from-slate-800/90 via-slate-900 to-slate-950',
  },
};

export const WEREWOLF_DISCUSSION_OPTIONS: ReadonlyArray<{
  minutes: WerewolfDiscussionMinutes;
  labelTh: string;
  descTh: string;
}> = [
  { minutes: 3, labelTh: '3 นาที', descTh: 'เกมไว กดดันสูง' },
  { minutes: 5, labelTh: '5 นาที', descTh: 'มาตรฐานแนะนำ' },
  { minutes: 7, labelTh: '7 นาที', descTh: 'ถกเถียงเจาะลึก' },
];

/**
 * Curated official-balance presets yielding exact `playerCount + 3` cards
 * for every table size from 3 to 10 players.
 */
export function getRecommendedDeckForPlayerCount(
  playerCount: number
): WerewolfRoleId[] {
  const clamped = Math.max(3, Math.min(10, Math.round(playerCount)));
  switch (clamped) {
    case 3:
      return [
        'werewolf',
        'werewolf',
        'seer',
        'robber',
        'troublemaker',
        'villager',
      ];
    case 4:
      return [
        'werewolf',
        'werewolf',
        'seer',
        'robber',
        'troublemaker',
        'drunk',
        'insomniac',
      ];
    case 5:
      return [
        'werewolf',
        'werewolf',
        'minion',
        'seer',
        'robber',
        'troublemaker',
        'drunk',
        'insomniac',
      ];
    case 6:
      return [
        'werewolf',
        'werewolf',
        'minion',
        'seer',
        'robber',
        'troublemaker',
        'drunk',
        'insomniac',
        'tanner',
      ];
    case 7:
      return [
        'werewolf',
        'werewolf',
        'minion',
        'mason',
        'mason',
        'seer',
        'robber',
        'troublemaker',
        'drunk',
        'insomniac',
      ];
    case 8:
      return [
        'werewolf',
        'werewolf',
        'minion',
        'mason',
        'mason',
        'seer',
        'robber',
        'troublemaker',
        'drunk',
        'insomniac',
        'hunter',
      ];
    case 9:
      return [
        'werewolf',
        'werewolf',
        'minion',
        'mason',
        'mason',
        'seer',
        'robber',
        'troublemaker',
        'drunk',
        'insomniac',
        'hunter',
        'tanner',
      ];
    default:
      return [
        'werewolf',
        'werewolf',
        'minion',
        'mason',
        'mason',
        'seer',
        'robber',
        'troublemaker',
        'drunk',
        'insomniac',
        'hunter',
        'tanner',
        'villager',
      ];
  }
}

export interface WerewolfCenterCard {
  slotIndex: 0 | 1 | 2;
  labelTh: string;
  initialRole: WerewolfRoleId;
  currentRole: WerewolfRoleId;
}

export interface WerewolfSeatRoleState {
  playerId: string;
  playerName: string;
  initialRole: WerewolfRoleId;
  currentRole: WerewolfRoleId;
  hasPeekedDeal: boolean;
  hasActedNight: boolean;
  nightResultTh: string;
}

export interface WerewolfNightLogEntry {
  id: string;
  roleId: WerewolfNightStepRole;
  actorId: string | null;
  actorName: string;
  summaryTh: string;
  timestamp: string;
}

export type WerewolfNightActionPayload =
  | { type: 'acknowledge' }
  | { type: 'werewolf_peek_center'; centerIndex: 0 | 1 | 2 }
  | { type: 'seer_peek_player'; targetPlayerId: string }
  | { type: 'seer_peek_centers'; centerIndices: [0 | 1 | 2, 0 | 1 | 2] }
  | { type: 'robber_swap'; targetPlayerId: string }
  | { type: 'robber_skip' }
  | {
      type: 'troublemaker_swap';
      targetAId: string;
      targetBId: string;
    }
  | { type: 'troublemaker_skip' }
  | { type: 'drunk_swap_center'; centerIndex: 0 | 1 | 2 };

export interface WerewolfResolution {
  voteTally: Record<string, number>;
  maxVotes: number;
  isCircleVote: boolean;
  eliminatedIds: string[];
  hunterChainFromId: string | null;
  hunterChainTargetId: string | null;
  winningTeams: WerewolfTeam[];
  winnerPlayerIds: string[];
  headlineTh: string;
  summaryTh: string;
}

export interface WerewolfGameState {
  roundNumber: number;
  selectedDeck: WerewolfRoleId[];
  discussionMinutes: WerewolfDiscussionMinutes;
  discussionEndsAt: string | null;
  centerCards: WerewolfCenterCard[];
  seatRoles: Record<string, WerewolfSeatRoleState>;
  nightQueue: WerewolfNightStepRole[];
  nightStepIndex: number;
  nightStepStartedAt: string | null;
  nightLog: WerewolfNightLogEntry[];
  votes: Record<string, string>;
  resolution: WerewolfResolution | null;
  eloRecorded: boolean;
  lastEventId: string;
  lastEventSummaryTh: string;
}

export function isWerewolfGameState(
  raw: unknown
): raw is WerewolfGameState {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<WerewolfGameState>;
  return (
    typeof candidate.roundNumber === 'number' &&
    Array.isArray(candidate.selectedDeck) &&
    Array.isArray(candidate.centerCards) &&
    typeof candidate.seatRoles === 'object' &&
    candidate.seatRoles !== null
  );
}
