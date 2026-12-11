export type DeadLastColorId =
  | 'red'
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'purple'
  | 'orange'
  | 'pink'
  | 'cyan'
  | 'lime'
  | 'rose'
  | 'indigo'
  | 'slate';

export type DeadLastShowdownChoice = 'share' | 'steal' | 'grab';

export type DeadLastCollusionDuration = 0 | 60 | 90 | 120;

export interface DeadLastColorMeta {
  id: DeadLastColorId;
  nameTh: string;
  nameEn: string;
  symbol: string;
  hex: string;
  bgClass: string;
  softBgClass: string;
  borderClass: string;
  textClass: string;
  badgeTextClass: string;
}

export const DEAD_LAST_COLORS: DeadLastColorMeta[] = [
  {
    id: 'red',
    nameTh: 'สีแดง',
    nameEn: 'Crimson',
    symbol: '▲',
    hex: '#DC2626',
    bgClass: 'bg-red-600',
    softBgClass: 'bg-red-950/70',
    borderClass: 'border-red-500',
    textClass: 'text-red-300',
    badgeTextClass: 'text-white',
  },
  {
    id: 'blue',
    nameTh: 'สีน้ำเงิน',
    nameEn: 'Cobalt',
    symbol: '◆',
    hex: '#2563EB',
    bgClass: 'bg-blue-600',
    softBgClass: 'bg-blue-950/70',
    borderClass: 'border-blue-500',
    textClass: 'text-blue-300',
    badgeTextClass: 'text-white',
  },
  {
    id: 'emerald',
    nameTh: 'สีเขียว',
    nameEn: 'Emerald',
    symbol: '♣',
    hex: '#059669',
    bgClass: 'bg-emerald-600',
    softBgClass: 'bg-emerald-950/70',
    borderClass: 'border-emerald-500',
    textClass: 'text-emerald-300',
    badgeTextClass: 'text-white',
  },
  {
    id: 'amber',
    nameTh: 'สีเหลือง',
    nameEn: 'Gold',
    symbol: '★',
    hex: '#D97706',
    bgClass: 'bg-amber-500',
    softBgClass: 'bg-amber-950/70',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-300',
    badgeTextClass: 'text-stone-950',
  },
  {
    id: 'purple',
    nameTh: 'สีม่วง',
    nameEn: 'Violet',
    symbol: '♛',
    hex: '#9333EA',
    bgClass: 'bg-purple-600',
    softBgClass: 'bg-purple-950/70',
    borderClass: 'border-purple-500',
    textClass: 'text-purple-300',
    badgeTextClass: 'text-white',
  },
  {
    id: 'orange',
    nameTh: 'สีส้ม',
    nameEn: 'Tangerine',
    symbol: '⬣',
    hex: '#EA580C',
    bgClass: 'bg-orange-600',
    softBgClass: 'bg-orange-950/70',
    borderClass: 'border-orange-500',
    textClass: 'text-orange-300',
    badgeTextClass: 'text-white',
  },
  {
    id: 'pink',
    nameTh: 'สีชมพู',
    nameEn: 'Magenta',
    symbol: '♥',
    hex: '#DB2777',
    bgClass: 'bg-pink-600',
    softBgClass: 'bg-pink-950/70',
    borderClass: 'border-pink-500',
    textClass: 'text-pink-300',
    badgeTextClass: 'text-white',
  },
  {
    id: 'cyan',
    nameTh: 'สีฟ้า',
    nameEn: 'Cyan',
    symbol: '◉',
    hex: '#0891B2',
    bgClass: 'bg-cyan-600',
    softBgClass: 'bg-cyan-950/70',
    borderClass: 'border-cyan-400',
    textClass: 'text-cyan-300',
    badgeTextClass: 'text-stone-950',
  },
  {
    id: 'lime',
    nameTh: 'สีเขียวมะนาว',
    nameEn: 'Lime',
    symbol: '✦',
    hex: '#65A30D',
    bgClass: 'bg-lime-500',
    softBgClass: 'bg-lime-950/70',
    borderClass: 'border-lime-400',
    textClass: 'text-lime-300',
    badgeTextClass: 'text-stone-950',
  },
  {
    id: 'rose',
    nameTh: 'สีกุหลาบ',
    nameEn: 'Coral',
    symbol: '✚',
    hex: '#E11D48',
    bgClass: 'bg-rose-500',
    softBgClass: 'bg-rose-950/70',
    borderClass: 'border-rose-400',
    textClass: 'text-rose-300',
    badgeTextClass: 'text-white',
  },
  {
    id: 'indigo',
    nameTh: 'สีคราม',
    nameEn: 'Indigo',
    symbol: '❖',
    hex: '#4F46E5',
    bgClass: 'bg-indigo-600',
    softBgClass: 'bg-indigo-950/70',
    borderClass: 'border-indigo-400',
    textClass: 'text-indigo-300',
    badgeTextClass: 'text-white',
  },
  {
    id: 'slate',
    nameTh: 'สีเงินเข้ม',
    nameEn: 'Steel',
    symbol: '■',
    hex: '#64748B',
    bgClass: 'bg-slate-500',
    softBgClass: 'bg-slate-900/90',
    borderClass: 'border-slate-400',
    textClass: 'text-slate-200',
    badgeTextClass: 'text-white',
  },
];

export const DEAD_LAST_COLOR_MAP: Record<DeadLastColorId, DeadLastColorMeta> =
  DEAD_LAST_COLORS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<DeadLastColorId, DeadLastColorMeta>
  );

export function getDeadLastColorMeta(colorId?: string): DeadLastColorMeta {
  if (colorId && colorId in DEAD_LAST_COLOR_MAP) {
    return DEAD_LAST_COLOR_MAP[colorId as DeadLastColorId];
  }
  return DEAD_LAST_COLORS[0];
}

export const DEAD_LAST_COLLUSION_OPTIONS: Array<{
  seconds: DeadLastCollusionDuration;
  labelTh: string;
  descTh: string;
}> = [
  { seconds: 60, labelTh: '60 วินาที', descTh: 'เกมไว กดดันสูง' },
  { seconds: 90, labelTh: '90 วินาที', descTh: 'มาตรฐานตามกติกาจริง' },
  { seconds: 120, labelTh: '120 วินาที', descTh: 'คุยซุบซิบวางแผนเต็มที่' },
  { seconds: 0, labelTh: 'ไม่จำกัดเวลา', descTh: 'โฮสต์สั่งเปิดการ์ดเมื่อพร้อม' },
];

export const DEAD_LAST_SHOWDOWN_CARDS: Record<
  DeadLastShowdownChoice,
  {
    id: DeadLastShowdownChoice;
    nameTh: string;
    nameEn: string;
    shortRuleTh: string;
    detailTh: string;
    accentClass: string;
    borderClass: string;
    emoji: string;
  }
> = {
  share: {
    id: 'share',
    nameTh: 'แบ่งทอง (Share)',
    nameEn: 'SHARE',
    shortRuleTh: 'ถ้าทั้งคู่แบ่ง = แบ่งทองคนละครึ่ง (เศษค้างกองทบรอบหน้า)',
    detailTh:
      'เลือกไว้ใจอีกฝ่าย หากเขาเลือกแบ่งเหมือนกันจะแบ่งทองในกองคนละครึ่ง แต่ถ้าเขาเลือกชิงคนเดียว คุณจะไม่ได้อะไรเลย!',
    accentClass: 'from-emerald-950 to-teal-900/80 text-emerald-200',
    borderClass: 'border-emerald-500/70',
    emoji: '🤝',
  },
  steal: {
    id: 'steal',
    nameTh: 'ชิงคนเดียว (Steal)',
    nameEn: 'STEAL',
    shortRuleTh: 'หักหลังกินรวบหมดกอง! แต่ถ้าชิงชนกัน = อดทั้งคู่',
    detailTh:
      'ถ้าอีกฝ่ายเลือกแบ่ง คุณกวาดทองทั้งหมดในกองคนเดียว! แต่ถ้าทั้งคู่เลือกชิงชนกัน จะอดทั้งคู่ ทองค้างกอง และคนที่ตกรอบไปแล้วได้คนละ 1 แท่ง!',
    accentClass: 'from-rose-950 to-red-900/80 text-rose-200',
    borderClass: 'border-rose-500/70',
    emoji: '🗡️',
  },
  grab: {
    id: 'grab',
    nameTh: 'คว้า 1 แท่งหนี (Grab 1)',
    nameEn: 'GRAB ONE & GO',
    shortRuleTh: 'การันตีทอง 1 แท่งทันที ไม่ว่าอีกฝ่ายจะเลือกอะไร',
    detailTh:
      'ปลอดภัยไว้ก่อน! คว้าทอง 1 แท่งหนีกลับบ้านแน่นอน ส่วนทองที่เหลืออีกฝ่ายรับไป (หากคว้า 1 ชนกัน ทองที่เหลือค้างไว้รอบหน้า)',
    accentClass: 'from-amber-950 to-yellow-900/80 text-amber-200',
    borderClass: 'border-amber-400/70',
    emoji: '🏃',
  },
};

export const DEAD_LAST_GOLD_BARS_PER_ROUND = 3;
export const DEAD_LAST_DEFAULT_TARGET_SCORE = 15;

export function getDeadLastTargetScore(playerCount: number): number {
  return playerCount >= 10 ? 12 : DEAD_LAST_DEFAULT_TARGET_SCORE;
}

/**
 * Balanced 80-card Gold Bar Deck for 4–6 round pacing (avg ~1.85 pts/bar, ~5.55 pts/round):
 * 26 cards worth 1 pt · 40 cards worth 2 pts · 14 cards worth 3 pts
 */
export function buildShuffledGoldDeck(): number[] {
  const deck: number[] = [];
  for (let i = 0; i < 26; i += 1) deck.push(1);
  for (let i = 0; i < 40; i += 1) deck.push(2);
  for (let i = 0; i < 14; i += 1) deck.push(3);

  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function drawGoldBars(
  currentDeck: number[],
  count: number
): { drawn: number[]; remainingDeck: number[] } {
  let pool = [...currentDeck];
  const drawn: number[] = [];
  for (let i = 0; i < count; i += 1) {
    if (pool.length === 0) {
      pool = buildShuffledGoldDeck();
    }
    const bar = pool.shift();
    if (typeof bar === 'number') {
      drawn.push(bar);
    }
  }
  return { drawn, remainingDeck: pool };
}
