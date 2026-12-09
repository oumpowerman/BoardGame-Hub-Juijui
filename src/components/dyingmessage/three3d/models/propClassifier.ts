import { DyingMessageEvidenceCard } from '../../../../data/dyingMessageCards';

export type Evidence3DPropArchetype =
  | 'crowbar'
  | 'necklace'
  | 'shirt'
  | 'glasses'
  | 'cap_hat'
  | 'watch_bracelet'
  | 'keys'
  | 'phone_tablet'
  | 'drink_cup'
  | 'earphones'
  | 'bag_wallet'
  | 'shoes'
  | 'mask_grooming'
  | 'ring_earring'
  | 'magnifying_glass'
  | 'gesture_hand'
  | 'avatar_badge'
  | 'crime_dagger';

export interface Evidence3DPropDescriptor {
  archetype: Evidence3DPropArchetype;
  labelTh: string;
  primaryColorHex: number;
  accentColorHex: number;
  metalness: number;
}

/**
 * Classifies any of the 200 Dying Message cards into a rich procedural 3D object archetype
 * with tailored material color palettes matching the card text (e.g. black/white/blue/red shirts,
 * gold/silver necklaces, crowbars, keys, phones, cups, hats, glasses).
 */
export function resolveCard3DPropDescriptor(
  card: DyingMessageEvidenceCard
): Evidence3DPropDescriptor {
  const text = `${card.id} ${card.titleTh} ${card.subtitleTh} ${card.hintPrompt}`.toLowerCase();

  let primaryHex = 0x38bdf8;
  let accentHex = 0xfbbf24;

  if (text.includes('ดำ') || text.includes('dark') || text.includes('black')) {
    primaryHex = 0x1e293b;
    accentHex = 0x94a3b8;
  } else if (text.includes('ขาว') || text.includes('white') || text.includes('light')) {
    primaryHex = 0xf8fafc;
    accentHex = 0x38bdf8;
  } else if (
    text.includes('แดง') ||
    text.includes('ชมพู') ||
    text.includes('ส้ม') ||
    text.includes('warm') ||
    text.includes('red')
  ) {
    primaryHex = 0xe11d48;
    accentHex = 0xfda4af;
  } else if (
    text.includes('ฟ้า') ||
    text.includes('น้ำเงิน') ||
    text.includes('เขียว') ||
    text.includes('cool') ||
    text.includes('blue') ||
    text.includes('ยีนส์') ||
    text.includes('denim')
  ) {
    primaryHex = 0x0284c7;
    accentHex = 0x7dd3fc;
  } else if (text.includes('พาสเทล') || text.includes('ม่วง') || text.includes('pastel')) {
    primaryHex = 0xa855f7;
    accentHex = 0xf0abfc;
  } else if (text.includes('ทอง') || text.includes('เหลือง') || text.includes('gold')) {
    primaryHex = 0xf59e0b;
    accentHex = 0xfef08a;
  }

  // 1. Crowbar / Tool / Weapon
  if (
    text.includes('ชแลง') ||
    text.includes('crowbar') ||
    text.includes('งัด') ||
    text.includes('เครื่องมือ')
  ) {
    return {
      archetype: 'crowbar',
      labelTh: 'ชแลงเหล็กงัดแงะ 3D',
      primaryColorHex: 0xdc2626,
      accentColorHex: 0x94a3b8,
      metalness: 0.85,
    };
  }

  // 2. Necklace / Lanyard / Pendant
  if (
    text.includes('necklace') ||
    text.includes('สร้อยคอ') ||
    text.includes('สายคล้อง') ||
    text.includes('จี้') ||
    text.includes('lanyard')
  ) {
    return {
      archetype: 'necklace',
      labelTh: 'สร้อยคอพร้อมจี้ 3D',
      primaryColorHex: 0xfbbf24,
      accentColorHex: 0x38bdf8,
      metalness: 0.92,
    };
  }

  // 3. Watch / Bracelet / Wristband
  if (
    text.includes('watch') ||
    text.includes('bracelet') ||
    text.includes('นาฬิกา') ||
    text.includes('กำไล') ||
    text.includes('สร้อยข้อมือ') ||
    text.includes('ข้อมือ')
  ) {
    return {
      archetype: 'watch_bracelet',
      labelTh: 'นาฬิกา & สร้อยข้อมือ 3D',
      primaryColorHex: 0xd97706,
      accentColorHex: 0xf8fafc,
      metalness: 0.85,
    };
  }

  // 4. Ring / Earring
  if (
    text.includes('ring') ||
    text.includes('earring') ||
    text.includes('แหวน') ||
    text.includes('ต่างหู') ||
    text.includes('ตุ้มหู')
  ) {
    return {
      archetype: 'ring_earring',
      labelTh: 'แหวน & เครื่องประดับเพชร 3D',
      primaryColorHex: 0xfbbf24,
      accentColorHex: 0x67e8f9,
      metalness: 0.9,
    };
  }

  // 5. Glasses / Sunglasses / Glasses Case
  if (
    text.includes('glasses') ||
    text.includes('แว่น') ||
    text.includes('สายตา')
  ) {
    return {
      archetype: 'glasses',
      labelTh: 'แว่นตากรอบโลหะ 3D',
      primaryColorHex: 0x1e293b,
      accentColorHex: 0x38bdf8,
      metalness: 0.78,
    };
  }

  // 6. Shirt / Jacket / Hoodie / Sweater / Collar / Sleeve
  if (
    text.includes('shirt') ||
    text.includes('เสื้อ') ||
    text.includes('jacket') ||
    text.includes('hoodie') ||
    text.includes('ฮู้ด') ||
    text.includes('ปกคอ') ||
    text.includes('แขนสั้น') ||
    text.includes('แขนยาว') ||
    text.includes('ลายทาง') ||
    text.includes('ลายสก๊อต') ||
    text.includes('ยีนส์') ||
    text.includes('กระดุม') ||
    text.includes('คลุมโทน')
  ) {
    return {
      archetype: 'shirt',
      labelTh: 'เสื้อผ้าเครื่องแต่งกาย 3D',
      primaryColorHex: primaryHex,
      accentColorHex: accentHex,
      metalness: 0.15,
    };
  }

  // 7. Cap / Hat / Hair
  if (
    text.includes('cap') ||
    text.includes('hat') ||
    text.includes('หมวก') ||
    text.includes('ผม') ||
    text.includes('hair') ||
    text.includes('หน้าม้า') ||
    text.includes('มัดผม')
  ) {
    return {
      archetype: 'cap_hat',
      labelTh: 'หมวกแก๊ป & ทรงผม 3D',
      primaryColorHex: primaryHex === 0x38bdf8 ? 0x1d4ed8 : primaryHex,
      accentColorHex: 0xfbbf24,
      metalness: 0.2,
    };
  }

  // 8. Keys / Keychain
  if (
    text.includes('key') ||
    text.includes('กุญแจ') ||
    text.includes('รีโมต')
  ) {
    return {
      archetype: 'keys',
      labelTh: 'พวงกุญแจและรีโมต 3D',
      primaryColorHex: 0xeab308,
      accentColorHex: 0x1e293b,
      metalness: 0.88,
    };
  }

  // 9. Phone / Tablet / iPad / Charger / Powerbank
  if (
    text.includes('phone') ||
    text.includes('ipad') ||
    text.includes('tablet') ||
    text.includes('มือถือ') ||
    text.includes('เคส') ||
    text.includes('สายชาร์จ') ||
    text.includes('พาวเวอร์แบงก์') ||
    text.includes('หน้าจอ') ||
    text.includes('แบต')
  ) {
    return {
      archetype: 'phone_tablet',
      labelTh: 'สมาร์ตโฟน & แท็บเล็ต 3D',
      primaryColorHex: 0x0f172a,
      accentColorHex: 0x38bdf8,
      metalness: 0.72,
    };
  }

  // 10. Drink / Cup / Glass / Straw / Snack
  if (
    text.includes('drink') ||
    text.includes('cup') ||
    text.includes('glass') ||
    text.includes('แก้ว') ||
    text.includes('น้ำ') ||
    text.includes('กาแฟ') ||
    text.includes('ชา') ||
    text.includes('หลอด') ||
    text.includes('ขนม')
  ) {
    return {
      archetype: 'drink_cup',
      labelTh: 'แก้วเครื่องดื่มเย็น 3D',
      primaryColorHex: 0xf43f5e,
      accentColorHex: 0xfef3c7,
      metalness: 0.25,
    };
  }

  // 11. Earphones / AirPods / Audio
  if (
    text.includes('ear') ||
    text.includes('airpod') ||
    text.includes('หูฟัง') ||
    text.includes('เพลง')
  ) {
    return {
      archetype: 'earphones',
      labelTh: 'หูฟังไร้สายและเคส 3D',
      primaryColorHex: 0xf8fafc,
      accentColorHex: 0x38bdf8,
      metalness: 0.35,
    };
  }

  // 12. Bag / Wallet / Purse / Cardholder
  if (
    text.includes('bag') ||
    text.includes('wallet') ||
    text.includes('กระเป๋า') ||
    text.includes('บัตร')
  ) {
    return {
      archetype: 'bag_wallet',
      labelTh: 'กระเป๋าพกพา 3D',
      primaryColorHex: 0x7c2d12,
      accentColorHex: 0xfbbf24,
      metalness: 0.3,
    };
  }

  // 13. Shoes / Socks / Pants
  if (
    text.includes('shoe') ||
    text.includes('sock') ||
    text.includes('รองเท้า') ||
    text.includes('ถุงเท้า') ||
    text.includes('กางเกง')
  ) {
    return {
      archetype: 'shoes',
      labelTh: 'รองเท้าสนีกเกอร์ 3D',
      primaryColorHex: 0xe11d48,
      accentColorHex: 0xf8fafc,
      metalness: 0.2,
    };
  }

  // 14. Mask / Inhaler / Sanitizer / Tissue / Fan
  if (
    text.includes('ยาดม') ||
    text.includes('สเปรย์') ||
    text.includes('แอลกอฮอล์') ||
    text.includes('แมสก์') ||
    text.includes('ทิชชู่') ||
    text.includes('พัดลม') ||
    text.includes('ลิป')
  ) {
    return {
      archetype: 'mask_grooming',
      labelTh: 'ขวดสเปรย์ & ของพกพา 3D',
      primaryColorHex: 0x10b981,
      accentColorHex: 0xf8fafc,
      metalness: 0.35,
    };
  }

  // Category fallbacks
  if (card.category === 'appearance') {
    return {
      archetype: 'shirt',
      labelTh: 'เสื้อผ้า & การแต่งกาย 3D',
      primaryColorHex: primaryHex,
      accentColorHex: accentHex,
      metalness: 0.2,
    };
  }
  if (card.category === 'lifestyle') {
    return {
      archetype: 'magnifying_glass',
      labelTh: 'แว่นขยายตรวจของใช้ 3D',
      primaryColorHex: 0xd97706,
      accentColorHex: 0x38bdf8,
      metalness: 0.85,
    };
  }
  if (card.category === 'personality') {
    return {
      archetype: 'gesture_hand',
      labelTh: 'หุ่นจำลองภาษากาย 3D',
      primaryColorHex: 0xf59e0b,
      accentColorHex: 0xa855f7,
      metalness: 0.4,
    };
  }

  return {
    archetype: 'avatar_badge',
    labelTh: 'ตราสัญลักษณ์อวตาร 3D',
    primaryColorHex: 0x8b5cf6,
    accentColorHex: 0xfbbf24,
    metalness: 0.75,
  };
}
