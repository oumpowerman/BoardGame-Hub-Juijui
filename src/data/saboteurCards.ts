export type SabDirection = 'N' | 'E' | 'S' | 'W';

export type SabToolType = 'pickaxe' | 'lantern' | 'cart';

export type SabDoorTeam = 'blue' | 'green';

export type SabRoleId =
  | 'sab_digger_blue'
  | 'sab_digger_green'
  | 'sab_boss'
  | 'sab_profiteer'
  | 'sab_geologist'
  | 'sab_saboteur';

export type SabActionType =
  | 'break_tool'
  | 'fix_tool'
  | 'map'
  | 'rockfall'
  | 'jail'
  | 'free_jail'
  | 'inspect'
  | 'swap_hats'
  | 'swap_hands'
  | 'theft'
  | 'hands_off';

export interface SabRoleMeta {
  id: SabRoleId;
  nameTh: string;
  nameEn: string;
  teamLabel: string;
  faction: 'blue' | 'green' | 'neutral' | 'saboteur';
  shortGoal: string;
  goldNote: string;
  badgeColor: string;
  borderColor: string;
  bgGradient: string;
  emoji: string;
}

export const SABOTEUR_ROLES: Record<SabRoleId, SabRoleMeta> = {
  sab_digger_blue: {
    id: 'sab_digger_blue',
    nameTh: 'คนแคระขุดทอง ทีมน้ำเงิน',
    nameEn: 'Blue Gold-Digger',
    teamLabel: 'ทีมน้ำเงิน',
    faction: 'blue',
    shortGoal: 'ขุดอุโมงค์ให้ถึงขุมทอง โดยเส้นทางต้องไม่ถูกกั้นด้วยประตูเขียว',
    goldNote: 'แบ่งก้อนทองกับทีมผู้ชนะ (ไม่ถูกขังกรง)',
    badgeColor: 'bg-blue-600 text-white',
    borderColor: 'border-blue-500/60',
    bgGradient: 'from-blue-950 via-slate-900 to-blue-900/80',
    emoji: '🔵',
  },
  sab_digger_green: {
    id: 'sab_digger_green',
    nameTh: 'คนแคระขุดทอง ทีมเขียว',
    nameEn: 'Green Gold-Digger',
    teamLabel: 'ทีมเขียว',
    faction: 'green',
    shortGoal: 'ขุดอุโมงค์ให้ถึงขุมทอง โดยเส้นทางต้องไม่ถูกกั้นด้วยประตูน้ำเงิน',
    goldNote: 'แบ่งก้อนทองกับทีมผู้ชนะ (ไม่ถูกขังกรง)',
    badgeColor: 'bg-emerald-600 text-white',
    borderColor: 'border-emerald-500/60',
    bgGradient: 'from-emerald-950 via-slate-900 to-emerald-900/80',
    emoji: '🟢',
  },
  sab_boss: {
    id: 'sab_boss',
    nameTh: 'หัวหน้าคนงาน (The Boss)',
    nameEn: 'The Boss',
    teamLabel: 'ชนะร่วมทีมขุดทอง',
    faction: 'neutral',
    shortGoal: 'ชนะร่วมกับทีมน้ำเงิน หรือทีมเขียวก็ได้ ขอแค่ขุดถึงขุมทอง!',
    goldNote: 'ได้ก้อนทองน้อยกว่าผู้ชนะคนอื่น -1 ก้อน (ต่ำสุด 0)',
    badgeColor: 'bg-amber-600 text-amber-50',
    borderColor: 'border-amber-500/60',
    bgGradient: 'from-amber-950 via-stone-900 to-amber-900/70',
    emoji: '🎩',
  },
  sab_profiteer: {
    id: 'sab_profiteer',
    nameTh: 'นักฉวยโอกาส (Profiteer)',
    nameEn: 'The Profiteer',
    teamLabel: 'ชนะทุกฝ่าย',
    faction: 'neutral',
    shortGoal: 'ชนะเสมอไม่ว่าใครขุดถึงทอง หรือซาโบทัวจะกันทองสำเร็จ!',
    goldNote: 'ได้ก้อนทองน้อยกว่าผู้ชนะคนอื่น -2 ก้อน (ต่ำสุด 0)',
    badgeColor: 'bg-purple-600 text-white',
    borderColor: 'border-purple-500/60',
    bgGradient: 'from-purple-950 via-slate-900 to-purple-900/70',
    emoji: '💼',
  },
  sab_geologist: {
    id: 'sab_geologist',
    nameTh: 'นักธรณีวิทยา (Geologist)',
    nameEn: 'Geologist',
    teamLabel: 'สายเก็บคริสตัล',
    faction: 'neutral',
    shortGoal: 'ไม่สนว่าใครได้ทอง! พยายามวางการ์ดผลึกคริสตัลให้มากที่สุดบนกระดาน',
    goldNote: 'รับ 1 ทอง ต่อทุกคริสตัลบนกระดาน (หารเท่ากันหากมี 2 คน)',
    badgeColor: 'bg-cyan-600 text-white',
    borderColor: 'border-cyan-500/60',
    bgGradient: 'from-cyan-950 via-slate-900 to-cyan-900/70',
    emoji: '💎',
  },
  sab_saboteur: {
    id: 'sab_saboteur',
    nameTh: 'ผู้ก่อวินาศกรรม (Saboteur)',
    nameEn: 'Saboteur',
    teamLabel: 'ฝ่ายขัดขวาง',
    faction: 'saboteur',
    shortGoal: 'ขัดขวางไม่ให้ใครขุดถึงขุมทองจนกว่าไพ่กองจั่วและไพ่ในมือจะหมด!',
    goldNote: 'ชนะได้ทอง 2–4 ก้อนตามจำนวนซาโบทัว (1 คน=4, 2-3 คน=3, 4+=2)',
    badgeColor: 'bg-rose-600 text-white',
    borderColor: 'border-rose-500/60',
    bgGradient: 'from-rose-950 via-stone-950 to-red-900/70',
    emoji: '🧨',
  },
};

export interface SabPathCardDef {
  defId: string;
  kind: 'path';
  nameTh: string;
  nameEn: string;
  openDirs: SabDirection[];
  /** Pairs of directions connected internally through this tile */
  links: [SabDirection, SabDirection][];
  isDeadEnd?: boolean;
  isBridge?: boolean;
  isDoubleCurve?: boolean;
  hasLadder?: boolean;
  hasCrystal?: boolean;
  doorTeam?: SabDoorTeam;
  copies: number;
}

export interface SabActionCardDef {
  defId: string;
  kind: 'action';
  actionType: SabActionType;
  nameTh: string;
  nameEn: string;
  descriptionTh: string;
  tools?: SabToolType[];
  targetKind: 'other_player' | 'any_player' | 'self' | 'board_tile' | 'goal_card';
  copies: number;
}

export type SabCardDef = SabPathCardDef | SabActionCardDef;

/**
 * Saboteur 1 + Saboteur 2 Combined Deck Definitions
 * Designed for crisp gameplay pacing (66 total playable cards)
 */
export const SABOTEUR_PATH_DEFS: SabPathCardDef[] = [
  // Classic Open Tunnels
  {
    defId: 'path_cross',
    kind: 'path',
    nameTh: 'สี่แยกอุโมงค์',
    nameEn: 'Crossroad',
    openDirs: ['N', 'E', 'S', 'W'],
    links: [
      ['N', 'S'],
      ['E', 'W'],
      ['N', 'E'],
      ['S', 'W'],
    ],
    copies: 5,
  },
  {
    defId: 'path_straight_h',
    kind: 'path',
    nameTh: 'อุโมงค์ตรงแนวนอน',
    nameEn: 'Horizontal Tunnel',
    openDirs: ['E', 'W'],
    links: [['E', 'W']],
    copies: 4,
  },
  {
    defId: 'path_straight_v',
    kind: 'path',
    nameTh: 'อุโมงค์ตรงแนวตั้ง',
    nameEn: 'Vertical Tunnel',
    openDirs: ['N', 'S'],
    links: [['N', 'S']],
    copies: 3,
  },
  {
    defId: 'path_t_nes',
    kind: 'path',
    nameTh: 'ทางสามแยก (บน-ขวา-ล่าง)',
    nameEn: 'T-Junction',
    openDirs: ['N', 'E', 'S'],
    links: [
      ['N', 'S'],
      ['N', 'E'],
      ['E', 'S'],
    ],
    copies: 4,
  },
  {
    defId: 'path_t_ewn',
    kind: 'path',
    nameTh: 'ทางสามแยก (ซ้าย-บน-ขวา)',
    nameEn: 'T-Junction Horizontal',
    openDirs: ['W', 'N', 'E'],
    links: [
      ['W', 'E'],
      ['W', 'N'],
      ['N', 'E'],
    ],
    copies: 4,
  },
  {
    defId: 'path_curve_ne',
    kind: 'path',
    nameTh: 'ทางโค้ง (บน-ขวา)',
    nameEn: 'Corner Curve',
    openDirs: ['N', 'E'],
    links: [['N', 'E']],
    copies: 3,
  },
  {
    defId: 'path_curve_es',
    kind: 'path',
    nameTh: 'ทางโค้ง (ขวา-ล่าง)',
    nameEn: 'Corner Curve',
    openDirs: ['E', 'S'],
    links: [['E', 'S']],
    copies: 3,
  },
  // Dead-ends (Classic sabotage tiles)
  {
    defId: 'path_dead_cross',
    kind: 'path',
    nameTh: 'ทางตันสี่แยก',
    nameEn: 'Dead-End Cross',
    openDirs: ['N', 'E', 'S', 'W'],
    links: [],
    isDeadEnd: true,
    copies: 1,
  },
  {
    defId: 'path_dead_ew',
    kind: 'path',
    nameTh: 'ทางตันแนวนอน',
    nameEn: 'Dead-End Tunnel',
    openDirs: ['E', 'W'],
    links: [],
    isDeadEnd: true,
    copies: 2,
  },
  {
    defId: 'path_dead_t',
    kind: 'path',
    nameTh: 'ทางตันสามแยก',
    nameEn: 'Dead-End T',
    openDirs: ['W', 'N', 'E'],
    links: [],
    isDeadEnd: true,
    copies: 2,
  },
  {
    defId: 'path_dead_single',
    kind: 'path',
    nameTh: 'ผนังหินปิดตาย',
    nameEn: 'Blocked End',
    openDirs: ['W'],
    links: [],
    isDeadEnd: true,
    copies: 2,
  },
  // Saboteur 2 Special Path Cards: Bridges & Double Curves
  {
    defId: 'path_bridge',
    kind: 'path',
    nameTh: 'สะพานข้ามอุโมงค์',
    nameEn: 'Overpass Bridge',
    openDirs: ['N', 'E', 'S', 'W'],
    links: [
      ['N', 'S'],
      ['E', 'W'],
    ],
    isBridge: true,
    copies: 2,
  },
  {
    defId: 'path_double_curve',
    kind: 'path',
    nameTh: 'ทางโค้งคู่แยกเส้น',
    nameEn: 'Double Curve',
    openDirs: ['N', 'E', 'S', 'W'],
    links: [
      ['N', 'E'],
      ['S', 'W'],
    ],
    isDoubleCurve: true,
    copies: 2,
  },
  // Saboteur 2 Team Doors (Blue / Green)
  {
    defId: 'path_door_blue_h',
    kind: 'path',
    nameTh: 'ประตูทีมน้ำเงิน (ตรง)',
    nameEn: 'Blue Door Tunnel',
    openDirs: ['E', 'W'],
    links: [['E', 'W']],
    doorTeam: 'blue',
    copies: 2,
  },
  {
    defId: 'path_door_blue_t',
    kind: 'path',
    nameTh: 'ประตูทีมน้ำเงิน (สามแยก)',
    nameEn: 'Blue Door T',
    openDirs: ['W', 'N', 'E'],
    links: [
      ['W', 'E'],
      ['W', 'N'],
      ['N', 'E'],
    ],
    doorTeam: 'blue',
    copies: 1,
  },
  {
    defId: 'path_door_green_h',
    kind: 'path',
    nameTh: 'ประตูทีมเขียว (ตรง)',
    nameEn: 'Green Door Tunnel',
    openDirs: ['E', 'W'],
    links: [['E', 'W']],
    doorTeam: 'green',
    copies: 2,
  },
  {
    defId: 'path_door_green_t',
    kind: 'path',
    nameTh: 'ประตูทีมเขียว (สามแยก)',
    nameEn: 'Green Door T',
    openDirs: ['W', 'N', 'E'],
    links: [
      ['W', 'E'],
      ['W', 'N'],
      ['N', 'E'],
    ],
    doorTeam: 'green',
    copies: 1,
  },
  // Saboteur 2 Ladders (Connect directly to Start & all other Ladders)
  {
    defId: 'path_ladder_e',
    kind: 'path',
    nameTh: 'บันไดเหมือง (เปิดขวา-บน)',
    nameEn: 'Mine Ladder',
    openDirs: ['N', 'E'],
    links: [['N', 'E']],
    hasLadder: true,
    copies: 2,
  },
  {
    defId: 'path_ladder_t',
    kind: 'path',
    nameTh: 'บันไดเหมือง (สามแยก)',
    nameEn: 'Mine Ladder T',
    openDirs: ['W', 'N', 'E'],
    links: [
      ['W', 'E'],
      ['W', 'N'],
      ['N', 'E'],
    ],
    hasLadder: true,
    copies: 2,
  },
  // Saboteur 2 Crystal Tiles (Score gold for Geologists!)
  {
    defId: 'path_crystal_cross',
    kind: 'path',
    nameTh: 'อุโมงค์คริสตัล (สี่แยก)',
    nameEn: 'Crystal Crossroad',
    openDirs: ['N', 'E', 'S', 'W'],
    links: [
      ['N', 'S'],
      ['E', 'W'],
      ['N', 'E'],
      ['S', 'W'],
    ],
    hasCrystal: true,
    copies: 2,
  },
  {
    defId: 'path_crystal_t',
    kind: 'path',
    nameTh: 'อุโมงค์คริสตัล (สามแยก)',
    nameEn: 'Crystal T-Junction',
    openDirs: ['W', 'N', 'E'],
    links: [
      ['W', 'E'],
      ['W', 'N'],
      ['N', 'E'],
    ],
    hasCrystal: true,
    copies: 2,
  },
  {
    defId: 'path_crystal_dead',
    kind: 'path',
    nameTh: 'โถงคริสตัล (ทางตัน)',
    nameEn: 'Crystal Alcove',
    openDirs: ['W', 'E'],
    links: [],
    isDeadEnd: true,
    hasCrystal: true,
    copies: 2,
  },
];

export const SABOTEUR_ACTION_DEFS: SabActionCardDef[] = [
  // Break Tools
  {
    defId: 'act_break_pickaxe',
    kind: 'action',
    actionType: 'break_tool',
    nameTh: 'พังอีเต้อ',
    nameEn: 'Break Pickaxe',
    descriptionTh: 'พังอีเต้อผู้เล่นอื่น 1 คน (วางอุโมงค์ไม่ได้จนกว่าจะซ่อม)',
    tools: ['pickaxe'],
    targetKind: 'other_player',
    copies: 3,
  },
  {
    defId: 'act_break_lantern',
    kind: 'action',
    actionType: 'break_tool',
    nameTh: 'พังตะเกียง',
    nameEn: 'Break Lantern',
    descriptionTh: 'ดับตะเกียงผู้เล่นอื่น 1 คน (วางอุโมงค์ไม่ได้จนกว่าจะซ่อม)',
    tools: ['lantern'],
    targetKind: 'other_player',
    copies: 3,
  },
  {
    defId: 'act_break_cart',
    kind: 'action',
    actionType: 'break_tool',
    nameTh: 'พังรถเข็น',
    nameEn: 'Break Cart',
    descriptionTh: 'พังรถเข็นผู้เล่นอื่น 1 คน (วางอุโมงค์ไม่ได้จนกว่าจะซ่อม)',
    tools: ['cart'],
    targetKind: 'other_player',
    copies: 3,
  },
  // Fix Tools (Single + Dual)
  {
    defId: 'act_fix_pickaxe',
    kind: 'action',
    actionType: 'fix_tool',
    nameTh: 'ซ่อมอีเต้อ',
    nameEn: 'Fix Pickaxe',
    descriptionTh: 'ซ่อมอีเต้อให้ตัวเองหรือเพื่อน 1 คน',
    tools: ['pickaxe'],
    targetKind: 'any_player',
    copies: 2,
  },
  {
    defId: 'act_fix_lantern',
    kind: 'action',
    actionType: 'fix_tool',
    nameTh: 'ซ่อมตะเกียง',
    nameEn: 'Fix Lantern',
    descriptionTh: 'ซ่อมตะเกียงให้ตัวเองหรือเพื่อน 1 คน',
    tools: ['lantern'],
    targetKind: 'any_player',
    copies: 2,
  },
  {
    defId: 'act_fix_cart',
    kind: 'action',
    actionType: 'fix_tool',
    nameTh: 'ซ่อมรถเข็น',
    nameEn: 'Fix Cart',
    descriptionTh: 'ซ่อมรถเข็นให้ตัวเองหรือเพื่อน 1 คน',
    tools: ['cart'],
    targetKind: 'any_player',
    copies: 2,
  },
  {
    defId: 'act_fix_pickaxe_lantern',
    kind: 'action',
    actionType: 'fix_tool',
    nameTh: 'ซ่อมอีเต้อ/ตะเกียง',
    nameEn: 'Fix Pickaxe or Lantern',
    descriptionTh: 'เลือกซ่อมอีเต้อหรือตะเกียงให้ใครก็ได้ 1 ชิ้น',
    tools: ['pickaxe', 'lantern'],
    targetKind: 'any_player',
    copies: 1,
  },
  {
    defId: 'act_fix_pickaxe_cart',
    kind: 'action',
    actionType: 'fix_tool',
    nameTh: 'ซ่อมอีเต้อ/รถเข็น',
    nameEn: 'Fix Pickaxe or Cart',
    descriptionTh: 'เลือกซ่อมอีเต้อหรือรถเข็นให้ใครก็ได้ 1 ชิ้น',
    tools: ['pickaxe', 'cart'],
    targetKind: 'any_player',
    copies: 1,
  },
  {
    defId: 'act_fix_lantern_cart',
    kind: 'action',
    actionType: 'fix_tool',
    nameTh: 'ซ่อมตะเกียง/รถเข็น',
    nameEn: 'Fix Lantern or Cart',
    descriptionTh: 'เลือกซ่อมตะเกียงหรือรถเข็นให้ใครก็ได้ 1 ชิ้น',
    tools: ['lantern', 'cart'],
    targetKind: 'any_player',
    copies: 1,
  },
  // Map & Rockfall
  {
    defId: 'act_map',
    kind: 'action',
    actionType: 'map',
    nameTh: 'แผนที่ลับ',
    nameEn: 'Secret Map',
    descriptionTh: 'แอบส่องการ์ดเป้าหมาย 1 ใน 3 ใบบนมือถือตัวเองเท่านั้น',
    targetKind: 'goal_card',
    copies: 4,
  },
  {
    defId: 'act_rockfall',
    kind: 'action',
    actionType: 'rockfall',
    nameTh: 'หินถล่ม!',
    nameEn: 'Rockfall',
    descriptionTh: 'ทำลายการ์ดอุโมงค์ 1 ใบบนกระดาน (ยกเว้นจุดเริ่มและเป้าหมาย)',
    targetKind: 'board_tile',
    copies: 3,
  },
  // Saboteur 2 Special Actions
  {
    defId: 'act_jail',
    kind: 'action',
    actionType: 'jail',
    nameTh: 'ขังกรง!',
    nameEn: 'Trapped!',
    descriptionTh: 'ขังผู้เล่น 1 คน: ห้ามวางอุโมงค์และไม่ได้ทองตอนจบรอบจนกว่าจะถูกปล่อย',
    targetKind: 'other_player',
    copies: 3,
  },
  {
    defId: 'act_free_jail',
    kind: 'action',
    actionType: 'free_jail',
    nameTh: 'ปลดปล่อยจากกรง',
    nameEn: 'Free at Last!',
    descriptionTh: 'ปลดปล่อยตัวเองหรือเพื่อนออกจากกรงขัง',
    targetKind: 'any_player',
    copies: 4,
  },
  {
    defId: 'act_inspect',
    kind: 'action',
    actionType: 'inspect',
    nameTh: 'ส่องบทบาทลับ',
    nameEn: 'Inspection',
    descriptionTh: 'แอบดูบทบาทลับของผู้เล่นอื่น 1 คนบนหน้าจอมือถือตัวเอง',
    targetKind: 'other_player',
    copies: 2,
  },
  {
    defId: 'act_swap_hats',
    kind: 'action',
    actionType: 'swap_hats',
    nameTh: 'สลับหมวกเปลี่ยนบท',
    nameEn: 'Swap Hats',
    descriptionTh: 'บังคับเปลี่ยนบทบาทลับของใครก็ได้ (รวมตัวเอง) กับไพ่บทบาทสำรองในกอง',
    targetKind: 'any_player',
    copies: 2,
  },
  {
    defId: 'act_swap_hands',
    kind: 'action',
    actionType: 'swap_hands',
    nameTh: 'สลับไพ่บนมือ',
    nameEn: 'Swap Hands',
    descriptionTh: 'สลับไพ่บนมือทั้งหมดกับผู้เล่นอื่น 1 คน (ฝ่ายนั้นได้จั่วเพิ่ม 1 ใบ)',
    targetKind: 'other_player',
    copies: 2,
  },
  {
    defId: 'act_theft',
    kind: 'action',
    actionType: 'theft',
    nameTh: 'ลอบขโมยทอง',
    nameEn: 'Theft',
    descriptionTh: 'วางไว้หน้าตัวเอง: ตอนจบรอบขโมยทอง 1 ก้อนจากผู้เล่นคนอื่น (หากไม่ติดกรง)',
    targetKind: 'self',
    copies: 3,
  },
  {
    defId: 'act_hands_off',
    kind: 'action',
    actionType: 'hands_off',
    nameTh: 'มือห่างๆ ทองข้า!',
    nameEn: 'Hands Off!',
    descriptionTh: 'ทำลายการ์ดลอบขโมยทองที่วางอยู่หน้าผู้เล่น 1 คน',
    targetKind: 'other_player',
    copies: 3,
  },
];

export const SABOTEUR_SPECIAL_TILES: Record<
  'start_ladder' | 'goal_gold' | 'goal_stone_a' | 'goal_stone_b',
  SabPathCardDef
> = {
  start_ladder: {
    defId: 'start_ladder',
    kind: 'path',
    nameTh: 'จุดเริ่มบันไดเหมือง',
    nameEn: 'Start Ladder',
    openDirs: ['N', 'E', 'S', 'W'],
    links: [
      ['N', 'S'],
      ['E', 'W'],
      ['N', 'E'],
      ['S', 'W'],
    ],
    hasLadder: true,
    copies: 1,
  },
  goal_gold: {
    defId: 'goal_gold',
    kind: 'path',
    nameTh: 'ขุมทองคำ!',
    nameEn: 'Gold Treasure',
    openDirs: ['N', 'E', 'S', 'W'],
    links: [
      ['N', 'S'],
      ['E', 'W'],
      ['N', 'E'],
      ['S', 'W'],
    ],
    copies: 1,
  },
  goal_stone_a: {
    defId: 'goal_stone_a',
    kind: 'path',
    nameTh: 'ก้อนหินเปล่า',
    nameEn: 'Coal / Stone',
    openDirs: ['N', 'W'],
    links: [['N', 'W']],
    copies: 1,
  },
  goal_stone_b: {
    defId: 'goal_stone_b',
    kind: 'path',
    nameTh: 'ก้อนหินเปล่า',
    nameEn: 'Coal / Stone',
    openDirs: ['S', 'W'],
    links: [['S', 'W']],
    copies: 1,
  },
};

export const ALL_SABOTEUR_CARDS: Record<string, SabCardDef> = {};
for (const c of SABOTEUR_PATH_DEFS) {
  ALL_SABOTEUR_CARDS[c.defId] = c;
}
for (const c of SABOTEUR_ACTION_DEFS) {
  ALL_SABOTEUR_CARDS[c.defId] = c;
}
for (const [k, c] of Object.entries(SABOTEUR_SPECIAL_TILES)) {
  ALL_SABOTEUR_CARDS[k] = c;
}

export function getSabCardDef(cardInstanceOrDefId: string): SabCardDef | null {
  const baseDefId = cardInstanceOrDefId.includes('#')
    ? cardInstanceOrDefId.split('#')[0]
    : cardInstanceOrDefId;
  return ALL_SABOTEUR_CARDS[baseDefId] ?? null;
}

export function getSabToolLabel(tool: SabToolType): string {
  if (tool === 'pickaxe') return 'อีเต้อ';
  if (tool === 'lantern') return 'ตะเกียง';
  return 'รถเข็น';
}

export function buildShuffledSaboteurDeck(): string[] {
  const deck: string[] = [];
  for (const def of [...SABOTEUR_PATH_DEFS, ...SABOTEUR_ACTION_DEFS]) {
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

export function buildSaboteur2RolePool(playerCount: number): SabRoleId[] {
  let pool: SabRoleId[];
  if (playerCount <= 3) {
    pool = ['sab_digger_blue', 'sab_digger_green', 'sab_saboteur', 'sab_boss'];
  } else if (playerCount === 4) {
    pool = [
      'sab_digger_blue',
      'sab_digger_green',
      'sab_boss',
      'sab_geologist',
      'sab_saboteur',
    ];
  } else if (playerCount === 5) {
    pool = [
      'sab_digger_blue',
      'sab_digger_blue',
      'sab_digger_green',
      'sab_digger_green',
      'sab_geologist',
      'sab_saboteur',
      'sab_saboteur',
    ];
  } else if (playerCount === 6) {
    pool = [
      'sab_digger_blue',
      'sab_digger_blue',
      'sab_digger_green',
      'sab_digger_green',
      'sab_boss',
      'sab_geologist',
      'sab_saboteur',
      'sab_saboteur',
    ];
  } else if (playerCount === 7) {
    pool = [
      'sab_digger_blue',
      'sab_digger_blue',
      'sab_digger_green',
      'sab_digger_green',
      'sab_boss',
      'sab_profiteer',
      'sab_geologist',
      'sab_saboteur',
      'sab_saboteur',
    ];
  } else {
    // 8-10 players: full 15-card Saboteur 2 expansion pool
    pool = [
      'sab_digger_blue',
      'sab_digger_blue',
      'sab_digger_blue',
      'sab_digger_blue',
      'sab_digger_green',
      'sab_digger_green',
      'sab_digger_green',
      'sab_digger_green',
      'sab_boss',
      'sab_profiteer',
      'sab_geologist',
      'sab_geologist',
      'sab_saboteur',
      'sab_saboteur',
      'sab_saboteur',
    ];
  }

  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
