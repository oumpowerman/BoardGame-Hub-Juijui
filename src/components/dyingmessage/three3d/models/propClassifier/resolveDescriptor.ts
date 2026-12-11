import { DyingMessageEvidenceCard } from '../../../../../data/dyingMessageCards';
import { Card3DOverrideConfig, Evidence3DPropDescriptor } from './types';

/**
 * Resolves any Dying Message card into a deterministic 3D Prop Descriptor.
 * Priority 1: Direct lookup in `registry` (covers all 200 cards 1:1).
 * Priority 2: Safe keyword classification fallback (without loose substring false-positives like "งัด").
 */
export function resolveCard3DPropDescriptorWithRegistry(
  card: DyingMessageEvidenceCard,
  registry: Record<string, Card3DOverrideConfig>
): Evidence3DPropDescriptor {
  const direct = registry[card.id];
  if (direct) {
    return {
      cardId: card.id,
      archetype: direct.archetype,
      subVariant: direct.subVariant,
      labelTh: direct.labelTh,
      primaryColorHex: direct.primaryColorHex,
      accentColorHex: direct.accentColorHex,
      metalness: direct.metalness ?? 0.35,
      emblemEmoji: card.emoji || '🔍',
      patternType: direct.patternType ?? 'solid',
    };
  }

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

  // Safe explicit check for crowbar (no bare "งัด" substring that false-matches "หงุดหงิด")
  if (
    text.includes('ชแลง') ||
    text.includes('ชะแลง') ||
    text.includes('crowbar') ||
    text.includes('งัดแงะ')
  ) {
    return {
      cardId: card.id,
      archetype: 'crowbar',
      subVariant: 'default_prop',
      labelTh: 'ชะแลงเหล็กงัดแงะ 3D',
      primaryColorHex: 0xdc2626,
      accentColorHex: 0x94a3b8,
      metalness: 0.85,
      emblemEmoji: card.emoji || '🔧',
    };
  }

  if (text.includes('necklace') || text.includes('สร้อยคอ') || text.includes('สายคล้อง')) {
    return {
      cardId: card.id,
      archetype: 'necklace',
      subVariant: 'pendant_necklace',
      labelTh: 'สร้อยคอพร้อมจี้ 3D',
      primaryColorHex: 0xfbbf24,
      accentColorHex: 0x38bdf8,
      metalness: 0.92,
      emblemEmoji: card.emoji,
    };
  }

  if (text.includes('watch') || text.includes('นาฬิกา') || text.includes('กำไล')) {
    return {
      cardId: card.id,
      archetype: 'watch_bracelet',
      subVariant: 'wrist_watch_analog',
      labelTh: 'นาฬิกาและกำไลข้อมือ 3D',
      primaryColorHex: 0xd97706,
      accentColorHex: 0xf8fafc,
      metalness: 0.85,
      emblemEmoji: card.emoji,
    };
  }

  if (text.includes('glasses') || text.includes('แว่น')) {
    return {
      cardId: card.id,
      archetype: 'glasses',
      subVariant: 'glasses_thick',
      labelTh: 'แว่นตากรอบโลหะ 3D',
      primaryColorHex: 0x1e293b,
      accentColorHex: 0x38bdf8,
      metalness: 0.78,
      emblemEmoji: card.emoji,
    };
  }

  if (text.includes('phone') || text.includes('มือถือ') || text.includes('เคส')) {
    return {
      cardId: card.id,
      archetype: 'phone_tablet',
      subVariant: 'phone_clear_case',
      labelTh: 'สมาร์ตโฟนพกพา 3D',
      primaryColorHex: 0x0f172a,
      accentColorHex: 0x38bdf8,
      metalness: 0.72,
      emblemEmoji: card.emoji,
    };
  }

  if (text.includes('แก้ว') || text.includes('กาแฟ') || text.includes('ชา') || text.includes('น้ำ')) {
    return {
      cardId: card.id,
      archetype: 'drink_cup',
      subVariant: 'cup_iced_coffee',
      labelTh: 'แก้วเครื่องดื่ม 3D',
      primaryColorHex: 0xf43f5e,
      accentColorHex: 0xfef3c7,
      metalness: 0.25,
      emblemEmoji: card.emoji,
    };
  }

  if (card.category === 'appearance') {
    return {
      cardId: card.id,
      archetype: 'shirt',
      subVariant: 'tshirt_short',
      labelTh: `${card.titleTh} 3D`,
      primaryColorHex: primaryHex,
      accentColorHex: accentHex,
      metalness: 0.2,
      emblemEmoji: card.emoji,
    };
  }

  if (card.category === 'personality') {
    return {
      cardId: card.id,
      archetype: 'posture_bust',
      subVariant: 'posture_crossed_arms',
      labelTh: `${card.titleTh} 3D`,
      primaryColorHex: primaryHex,
      accentColorHex: accentHex,
      metalness: 0.35,
      emblemEmoji: card.emoji,
    };
  }

  if (card.category === 'lifestyle') {
    return {
      cardId: card.id,
      archetype: 'magnifying_glass',
      subVariant: 'default_prop',
      labelTh: `${card.titleTh} 3D`,
      primaryColorHex: 0xd97706,
      accentColorHex: 0x38bdf8,
      metalness: 0.85,
      emblemEmoji: card.emoji,
    };
  }

  return {
    cardId: card.id,
    archetype: 'avatar_badge',
    subVariant: 'avatar_frame_glow',
    labelTh: `${card.titleTh} 3D`,
    primaryColorHex: 0x8b5cf6,
    accentColorHex: 0xfbbf24,
    metalness: 0.75,
    emblemEmoji: card.emoji,
  };
}
