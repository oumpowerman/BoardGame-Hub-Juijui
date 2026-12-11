import {
  OutbreakCharacterDefinition,
  OutbreakCharacterId,
  OutbreakEventDefinition,
  OutbreakEventId,
  OutbreakInfectionCard,
  OutbreakItemId,
  OutbreakTileDefinition,
  OutbreakTileTypeId,
  shuffleArray,
} from './outbreakTypes';

export const OUTBREAK_TILES: Record<OutbreakTileTypeId, OutbreakTileDefinition> = {
  crossroads_start: {
    id: 'crossroads_start',
    nameTh: 'สี่แยกกลางเมือง',
    emoji: '🚦',
    defaultLoot: 2,
    shortRuleTh: 'จุดเริ่มต้น (ตั้งแต่วันที่ 2 ซอมบี้จะทะลักเข้ามาวันละ 2 ตัว ห้ามตั้งแคมป์!)',
    isStart: true,
  },
  rescue_parking: {
    id: 'rescue_parking',
    nameTh: 'ลานจอดรถกู้ภัย',
    emoji: '🚙',
    defaultLoot: 1,
    shortRuleTh: 'จุดหลบหนี (ช่วง Panic): ใช้ กุญแจรถ+น้ำมัน หรือ รถสปอร์ตแต่งซิ่ง เพื่อขับหนีทันที',
    isEscape: true,
    escapeKind: 'car',
  },
  mall_rooftop: {
    id: 'mall_rooftop',
    nameTh: 'ดาดฟ้าห้าง',
    emoji: '🚁',
    defaultLoot: 1,
    shortRuleTh: 'จุดหลบหนีทางอากาศ: ขึ้นเฮลิคอปเตอร์หนีได้ทันทีเมื่อกู้ภัยมาถึง (ตามจำนวนที่นั่ง)',
    isEscape: true,
    escapeKind: 'helicopter',
  },
  high_school: {
    id: 'high_school',
    nameTh: 'โรงเรียนมัธยม',
    emoji: '🏫',
    defaultLoot: 3,
    shortRuleTh: 'มีตู้ล็อกเกอร์เสบียงและอุปกรณ์กีฬาเยอะ แต่ซอมบี้มักเดินเพ่นพ่าน',
  },
  convenience_store: {
    id: 'convenience_store',
    nameTh: 'ร้านสะดวกซื้อ',
    emoji: '🏪',
    defaultLoot: 4,
    shortRuleTh: 'แหล่งอาหารกระป๋องและน้ำดื่มชั้นดี ค้นหาได้ถึง 4 ครั้ง',
  },
  clinic_pharmacy: {
    id: 'clinic_pharmacy',
    nameTh: 'คลินิก/ร้านขายยา',
    emoji: '💊',
    defaultLoot: 3,
    shortRuleTh: 'โอกาสสูงที่จะพบผ้าพันแผล ชุดปฐมพยาบาล และยาต้านไวรัส',
  },
  police_box: {
    id: 'police_box',
    nameTh: 'ป้อมตำรวจ',
    emoji: '🚔',
    defaultLoot: 3,
    shortRuleTh: 'แหล่งอาวุธปืนและกุญแจมือประจำเขต มีซอมบี้เฝ้า 1 ตัวเมื่อเปิดหมอก',
  },
  gas_station: {
    id: 'gas_station',
    nameTh: 'ปั๊มน้ำมัน',
    emoji: '⛽',
    defaultLoot: 3,
    shortRuleTh: 'ระวังระเบิด! หากใช้ปืนหรือไฟในช่องนี้ ปั๊มจะระเบิดกวาดซอมบี้และลดเลือดทุกคนในช่อง 1 HP',
    explodesOnFire: true,
  },
  general_hospital: {
    id: 'general_hospital',
    nameTh: 'โรงพยาบาลใหญ่',
    emoji: '🏥',
    defaultLoot: 4,
    shortRuleTh: 'ของดีมาก แต่ทางเดินซับซ้อน ต้องใช้ 2 AP ในการเดินออกจากช่องนี้',
    exitCostsTwoAp: true,
  },
  fresh_market: {
    id: 'fresh_market',
    nameTh: 'ตลาดสด',
    emoji: '🛒',
    defaultLoot: 3,
    shortRuleTh: 'มีดทำครัวและอาหารเพียบ แต่กลิ่นคาวดึงซอมบี้ 1 ตัวทันทีเมื่อเปิดหมอก',
  },
  arcade_shop: {
    id: 'arcade_shop',
    nameTh: 'ร้านเกม',
    emoji: '🕹️',
    defaultLoot: 2,
    shortRuleTh: 'ประตูเหล็กนิรภัย: ปลอดภัยจากซอมบี้ 1 รอบ (รองรับผู้เล่นหลบภัยสูงสุด 2 คน)',
    safeOneRoundMaxTwo: true,
  },
  hardware_store: {
    id: 'hardware_store',
    nameTh: 'ร้านวัสดุก่อสร้าง',
    emoji: '🛠️',
    defaultLoot: 3,
    shortRuleTh: 'แหล่งท่อเหล็ก ชะแลง และอุปกรณ์คราฟต์กับดักชั้นยอด',
  },
  subway_station: {
    id: 'subway_station',
    nameTh: 'สถานีรถไฟใต้ดิน',
    emoji: '🚇',
    defaultLoot: 2,
    shortRuleTh: 'อุโมงค์ลับ: ใช้ 1 AP วาร์ปไปยังช่องแผนที่ใดก็ได้ที่เปิดหมอกแล้ว',
    allowsWarp: true,
  },
  broadcast_tower: {
    id: 'broadcast_tower',
    nameTh: 'หอกระจายข่าว',
    emoji: '📡',
    defaultLoot: 2,
    shortRuleTh: 'เปิดลำโพงล่อฝูง: ใช้ 1 AP ย้ายซอมบี้สูงสุด 2 ตัวจากช่องอื่นมายังช่องเป้าหมาย',
    allowsBroadcastLure: true,
  },
  church: {
    id: 'church',
    nameTh: 'โบสถ์',
    emoji: '⛪',
    defaultLoot: 2,
    shortRuleTh: 'เขตอภัยทาน: ห้ามใช้ไอเทมหรือสกิล PvP ทำร้าย/ข่มขู่ผู้เล่นอื่นภายในช่องนี้',
    noPvp: true,
  },
  military_checkpoint: {
    id: 'military_checkpoint',
    nameTh: 'ด่านกักกันทหารร้าง',
    emoji: '🪖',
    defaultLoot: 3,
    shortRuleTh: 'กับระเบิดทหาร: คนแรกที่เปิดหมอกเหยียบกับระเบิด เสีย 1 HP (แต่ได้อาวุธหนัก)',
    mineTrap: true,
  },
  river_bridge: {
    id: 'river_bridge',
    nameTh: 'สะพานข้ามแม่น้ำ',
    emoji: '🌉',
    defaultLoot: 2,
    shortRuleTh: 'ทางคอขวด: ในช่วง Panic หากมีคนเฝ้าสะพาน ผู้เดินเข้ามาต้องจ่ายไอเทม 1 ชิ้นเป็นค่าผ่านทาง',
    bridgeTollInPanic: true,
  },
  abandoned_alley_house: {
    id: 'abandoned_alley_house',
    nameTh: 'บ้านร้างท้ายซอย',
    emoji: '🏚️',
    defaultLoot: 2,
    shortRuleTh: 'ซ่อนตัวเงียบเชียบ: หากอยู่คนเดียวในช่องนี้ เหตุการณ์ซอมบี้ซุ่มโจมตีจะมองไม่เห็นคุณ',
    stealthIfAlone: true,
  },
};

export const OUTBREAK_NON_CORE_TILE_IDS: OutbreakTileTypeId[] = [
  'high_school',
  'convenience_store',
  'clinic_pharmacy',
  'police_box',
  'gas_station',
  'general_hospital',
  'fresh_market',
  'arcade_shop',
  'hardware_store',
  'subway_station',
  'broadcast_tower',
  'church',
  'military_checkpoint',
  'river_bridge',
  'abandoned_alley_house',
];

export const OUTBREAK_CHARACTERS: Record<
  OutbreakCharacterId,
  OutbreakCharacterDefinition
> = {
  local_student: {
    id: 'local_student',
    nameTh: 'เด็กนักเรียนเจ้าถิ่น',
    titleTh: 'ผู้เชี่ยวชาญตรอกซอกซอย',
    emoji: '🎒',
    maxHp: 3,
    startingExtraLoot: 0,
    skillNameTh: 'ทางลัดเจ้าถิ่น',
    skillDescTh: 'วันละ 1 ครั้ง (0 AP): เปิดดูช่องหมอกรอบตัว 1 ช่องได้โดยไม่ต้องเดินเข้าไป',
    hasActiveSkill: true,
  },
  night_guard: {
    id: 'night_guard',
    nameTh: 'รปภ. กะดึก',
    titleTh: 'ผู้ถือกุญแจเหล็กทั้งเขต',
    emoji: '🛡️',
    maxHp: 3,
    startingExtraLoot: 0,
    skillNameTh: 'ล็อกประตูตาย (Panic)',
    skillDescTh: 'ปลดล็อกช่วง Panic (1 AP): ล็อกช่องที่อยู่จนจบวัน ห้ามใครเข้า-ออก (วันละ 1 ครั้ง)',
    hasActiveSkill: true,
    activeSkillPanicOnly: true,
  },
  athlete: {
    id: 'athlete',
    nameTh: 'นักกรีฑา',
    titleTh: 'ฝีเท้าเร็วกว่าฝูงผีดิบ',
    emoji: '🏃',
    maxHp: 3,
    startingExtraLoot: 0,
    skillNameTh: 'สปรินต์หนีตาย',
    skillDescTh: 'ติดตัว: การเดินครั้งแรกของแต่ละวันไม่เสีย AP (ฟรีระยะเดิน +1 ช่อง/วัน)',
    hasActiveSkill: false,
  },
  nurse: {
    id: 'nurse',
    nameTh: 'พยาบาล',
    titleTh: 'ผู้ตรวจหาเชื้อระยะฟักตัว',
    emoji: '🩺',
    maxHp: 3,
    startingExtraLoot: 0,
    skillNameTh: 'ตรวจชีพจรลับ',
    skillDescTh: 'วันละ 1 ครั้ง (0 AP): แอบตรวจสถานะติดเชื้อของผู้เล่นที่เคยถูกกัด 1 คนแบบส่วนตัว',
    hasActiveSkill: true,
  },
  livestreamer: {
    id: 'livestreamer',
    nameTh: 'ยูทูบเบอร์สายไลฟ์สด',
    titleTh: 'เจ้าพ่อคอนเทนต์เรียกฝูง',
    emoji: '📱',
    maxHp: 3,
    startingExtraLoot: 0,
    skillNameTh: 'เปิดไลฟ์ล่อซอมบี้',
    skillDescTh: 'วันละ 1 ครั้ง (1 AP): ดึงซอมบี้ 1 ตัวจากช่องรอบข้างมายังช่องที่เลือก (ป่วนเพื่อนได้ช่วง Panic)',
    hasActiveSkill: true,
  },
  mechanic: {
    id: 'mechanic',
    nameTh: 'ช่างซ่อมบำรุง',
    titleTh: 'มือประดิษฐ์อาวุธไร้เทียมทาน',
    emoji: '🔧',
    maxHp: 3,
    startingExtraLoot: 0,
    skillNameTh: 'ช่างฝีมือขั้นเทพ',
    skillDescTh: 'ติดตัว: คราฟต์ของฟรี (0 AP) และอาวุธระยะประชิดทุกชิ้นได้พลังโจมตี +1',
    hasActiveSkill: false,
  },
  rich_kid: {
    id: 'rich_kid',
    nameTh: 'ลูกคนรวย',
    titleTh: 'เปย์ของเริ่มต้นพร้อมลุย',
    emoji: '💼',
    maxHp: 3,
    startingExtraLoot: 2,
    skillNameTh: 'กระเป๋าพร้อมเสบียง',
    skillDescTh: 'ติดตัว: เริ่มเกมพร้อมการ์ดไอเทมสุ่มเพิ่มทันที +2 ใบในมือ',
    hasActiveSkill: false,
  },
  veteran: {
    id: 'veteran',
    nameTh: 'อดีตทหารผ่านศึก',
    titleTh: 'ยอดฝีมือเลือดอึดยิงเก็บเสียง',
    emoji: '🎖️',
    maxHp: 4,
    startingExtraLoot: 0,
    skillNameTh: 'เก๋าเกมสงคราม',
    skillDescTh: 'ติดตัว: เริ่มเกมด้วย 4 HP และยิงปืนทุกชนิดไม่เกิดเสียงดังเรียกซอมบี้เพิ่ม',
    hasActiveSkill: false,
  },
};

export const OUTBREAK_CHARACTER_IDS: OutbreakCharacterId[] = [
  'local_student',
  'night_guard',
  'athlete',
  'nurse',
  'livestreamer',
  'mechanic',
  'rich_kid',
  'veteran',
];

export const OUTBREAK_EVENTS: Record<OutbreakEventId, OutbreakEventDefinition> = {
  event_noise_swarm: {
    id: 'event_noise_swarm',
    nameTh: 'ฝูงซอมบี้บุกพื้นที่เสียงดัง',
    emoji: '📢',
    severity: 'danger',
    descriptionTh: 'ซอมบี้ 3 ตัวกรูเข้าโจมตีช่องที่มีผู้เล่นรวมตัวกันหนาแน่นที่สุด!',
  },
  event_solo_ambush: {
    id: 'event_solo_ambush',
    nameTh: 'ซอมบี้ซุ่มโจมตี',
    emoji: '🩸',
    severity: 'danger',
    descriptionTh: 'ซอมบี้ 2 ตัวโผล่จู่โจมผู้เล่นที่แยกเดินอยู่คนเดียว (ยกเว้นผู้ซ่อนตัวในบ้านร้างท้ายซอย)',
  },
  event_city_horde: {
    id: 'event_city_horde',
    nameTh: 'ฝูงใหญ่ถล่มเมือง',
    emoji: '🧟',
    severity: 'critical',
    descriptionTh: 'ซอมบี้ 1 ตัวทะลักเข้าทุกช่องที่มีมนุษย์อาศัยอยู่ในขณะนี้!',
  },
  event_mutant_tank: {
    id: 'event_mutant_tank',
    nameTh: 'ซอมบี้กลายพันธุ์ Tank',
    emoji: '🦍',
    severity: 'critical',
    descriptionTh: 'ซอมบี้ยักษ์ Tank (พลังชีวิต 3 HP) ปรากฏตัวที่ช่องที่เพิ่งเปิดหมอกล่าสุด!',
  },
  event_city_blackout: {
    id: 'event_city_blackout',
    nameTh: 'ไฟดับทั้งเมือง',
    emoji: '🌑',
    severity: 'warning',
    descriptionTh: 'ไฟฟ้าดับทั่วเขต! วันถัดไปไม่สามารถใช้สกิลกดใช้งานหรือแลกเปลี่ยนไอเทมได้ชั่วคราว',
  },
  event_mysterious_scream: {
    id: 'event_mysterious_scream',
    nameTh: 'เสียงกรีดร้องปริศนา',
    emoji: '😱',
    severity: 'warning',
    descriptionTh: 'ซอมบี้บนแผนที่เคลื่อนตัวเข้าหาช่องของผู้เล่นที่ถือไอเทมมากที่สุด (+2 ซอมบี้)',
  },
  event_collapsed_door: {
    id: 'event_collapsed_door',
    nameTh: 'ประตูพัง/ทางตัน',
    emoji: '🚧',
    severity: 'warning',
    descriptionTh: 'ซากปรักหักพังถล่มขวาง 1 ช่องบนแผนที่ (ต้องใช้ 2 AP เดินผ่านหรือใช้ชะแลงเคลียร์ทาง)',
  },
  event_rescue_rumor: {
    id: 'event_rescue_rumor',
    nameTh: 'ข่าวลือกู้ภัย (เฮลิคอปเตอร์)',
    emoji: '🚁',
    severity: 'warning',
    descriptionTh: 'สัญญาณวิทยุแจ้งเฮลิคอปเตอร์กู้ภัยจะลงจอดที่ [ดาดฟ้าห้าง] ในวันถัดไป!',
  },
};

export const OUTBREAK_EVENT_IDS: OutbreakEventId[] = [
  'event_noise_swarm',
  'event_solo_ambush',
  'event_city_horde',
  'event_mutant_tank',
  'event_city_blackout',
  'event_mysterious_scream',
  'event_collapsed_door',
  'event_rescue_rumor',
];

export function buildShuffledLootDeck(rng: () => number = Math.random): OutbreakItemId[] {
  const counts: Record<
    Exclude<
      OutbreakItemId,
      | 'diy_molotov'
      | 'spiked_bat'
      | 'emergency_ration'
      | 'silenced_pistol'
      | 'door_barricade_trap'
      | 'lure_bomb_trap'
      | 'immunity_serum'
      | 'tuned_sports_car'
    >,
    number
  > = {
    baseball_bat: 4,
    steel_pipe: 4,
    kitchen_knife: 4,
    crowbar: 2,
    pistol_9mm: 3,
    shotgun: 2,
    molotov: 2,
    canned_food: 7,
    clean_water: 6,
    first_aid_kit: 3,
    bandage: 4,
    antivirus: 3,
    car_keys: 2,
    fuel_can: 3,
    handcuffs: 2,
    whistle_flare: 2,
    cash_briefcase: 2,
  };

  const deck: OutbreakItemId[] = [];
  (Object.keys(counts) as Array<keyof typeof counts>).forEach((itemId) => {
    for (let i = 0; i < counts[itemId]; i++) {
      deck.push(itemId);
    }
  });
  return shuffleArray(deck, rng);
}

/**
 * Dynamic Secret Infection Deck scaling (4–8 players):
 * ~30% Infected, 1 Carrier (พาหะไร้พ่าย), remainder Safe Scratch (แค่แผลถลอก).
 */
export function buildShuffledInfectionDeck(
  playerCount: number,
  rng: () => number = Math.random
): OutbreakInfectionCard[] {
  const totalCards = Math.max(8, playerCount * 2);
  const infectedCount = Math.max(2, Math.round(totalCards * 0.3));
  const carrierCount = 1;
  const safeCount = Math.max(2, totalCards - infectedCount - carrierCount);

  const deck: OutbreakInfectionCard[] = [];
  for (let i = 0; i < infectedCount; i++) deck.push('infected');
  for (let i = 0; i < carrierCount; i++) deck.push('carrier');
  for (let i = 0; i < safeCount; i++) deck.push('safe');
  return shuffleArray(deck, rng);
}

export function buildShuffledEventDeck(rng: () => number = Math.random): OutbreakEventId[] {
  return shuffleArray(OUTBREAK_EVENT_IDS, rng);
}
