import { DyingMessageEvidenceCard } from '../../../data/dyingMessageCards';

export type ShowcasePropId = 'crowbar' | 'necklace' | 'shirt' | 'magnifier';

export interface ShowcasePropEntry {
  id: ShowcasePropId;
  titleTh: string;
  subtitleTh: string;
  categoryLabel: string;
  emoji: string;
  detailTh: string;
  pastelBg: string;
  pastelBorder: string;
  pastelText: string;
  /** Synthetic card shape so Evidence3DPropTurntable can reuse the standard prop builder */
  virtualCard: DyingMessageEvidenceCard;
}

export const SHOWCASE_PROP_LIST: ShowcasePropEntry[] = [
  {
    id: 'crowbar',
    titleTh: 'ชแลงเหล็กหลักฐาน (Crime Crowbar)',
    subtitleTh: 'อาวุธต้องสงสัยที่พบร่องรอยการงัดแงะในห้องเกิดเหตุ',
    categoryLabel: 'วัตถุพยานกลางโต๊ะ',
    emoji: '🔧',
    detailTh:
      'อาวุธเหล็กกล้าสีเทาเข้มพร้อมปลายงัดสีแดงเพลิง ใช้จำลองบรรยากาศคดีก่อนเริ่มแจกเบาะแสมรณะจริง เมื่อเข้าสู่ช่วงกลางวัน บนการ์ดแต่ละใบจะมีโมเดล 3D สิ่งของเฉพาะใบวางแสดงให้ส่องรอบทิศทาง',
    pastelBg: 'bg-rose-50',
    pastelBorder: 'border-rose-300',
    pastelText: 'text-rose-900',
    virtualCard: {
      id: '__showcase_crowbar__',
      category: 'lifestyle',
      categoryLabel: 'วัตถุพยาน',
      titleTh: 'ชแลงเหล็กหลักฐาน',
      subtitleTh: 'อาวุธต้องสงสัยในที่เกิดเหตุ',
      emoji: '🔧',
      pastelBg: 'bg-rose-50',
      pastelBorder: 'border-rose-300',
      pastelText: 'text-rose-900',
      hintPrompt: 'อาวุธต้องสงสัยในห้องเกิดเหตุ',
    },
  },
  {
    id: 'necklace',
    titleTh: 'สร้อยคอทองจี้ไพลิน (Golden Necklace)',
    subtitleTh: 'เครื่องประดับตกหล่นใกล้ร่างเหยื่อก่อนหมดสติ',
    categoryLabel: 'เครื่องประดับผู้ต้องสงสัย',
    emoji: '📿',
    detailTh:
      'ตัวอย่างโมเดลหมวดเครื่องประดับ — ในช่วงสืบสวนกลางวัน วิญญาณผู้ตายอาจชี้การ์ดเครื่องประดับ เช่น สร้อยคอ นาฬิกา แหวน หรือแว่นตา เพื่อบอกใบ้ลักษณะเด่นของฆาตกรตัวจริงในวง',
    pastelBg: 'bg-amber-50',
    pastelBorder: 'border-amber-300',
    pastelText: 'text-amber-900',
    virtualCard: {
      id: '__showcase_necklace__',
      category: 'appearance',
      categoryLabel: 'เครื่องประดับ',
      titleTh: 'สร้อยคอทองจี้ไพลิน',
      subtitleTh: 'เครื่องประดับตกหล่นใกล้ที่เกิดเหตุ',
      emoji: '📿',
      pastelBg: 'bg-amber-50',
      pastelBorder: 'border-amber-300',
      pastelText: 'text-amber-900',
      hintPrompt: 'เครื่องประดับตกหล่นใกล้ร่างเหยื่อ',
    },
  },
  {
    id: 'shirt',
    titleTh: 'เสื้อเชิ้ตพยาน (Suspect Shirt)',
    subtitleTh: 'เส้นใยและสีเสื้อที่ผู้ตายจำได้เป็นภาพสุดท้าย',
    categoryLabel: 'เครื่องแต่งกายผู้ต้องสงสัย',
    emoji: '👕',
    detailTh:
      'ตัวอย่างโมเดลหมวดเสื้อผ้า — ลองสังเกตสีเสื้อหรือเครื่องแต่งกายจริงของเพื่อนร่วมโต๊ะทุกคนไว้ให้ดี เพราะการ์ดเบาะแสมรณะหลายใบชี้ตรงไปยังสีเสื้อและสไตล์การแต่งตัวของฆาตกร!',
    pastelBg: 'bg-sky-50',
    pastelBorder: 'border-sky-300',
    pastelText: 'text-sky-900',
    virtualCard: {
      id: '__showcase_shirt__',
      category: 'appearance',
      categoryLabel: 'เสื้อผ้า',
      titleTh: 'เสื้อเชิ้ตสีฟ้าพยาน',
      subtitleTh: 'เครื่องแต่งกายต้องสงสัย',
      emoji: '👕',
      pastelBg: 'bg-sky-50',
      pastelBorder: 'border-sky-300',
      pastelText: 'text-sky-900',
      hintPrompt: 'สังเกตสีเสื้อและสไตล์การแต่งตัวของเพื่อนร่วมโต๊ะ',
    },
  },
  {
    id: 'magnifier',
    titleTh: 'แว่นขยายนิติเวช (Forensic Magnifier)',
    subtitleTh: 'อุปกรณ์ตรวจสอบหลักฐานจริงและจับผิดหลักฐานเท็จ',
    categoryLabel: 'อุปกรณ์นักสืบ',
    emoji: '🔍',
    detailTh:
      'ระหว่างช่วงสืบสวนกลางวัน ทุกคนสามารถลากนิ้วหมุนโต๊ะ 3D ได้รอบทิศทาง 360° ก้มเงย ซูมเข้า-ออก และแตะที่การ์ดหลักฐานแต่ละใบเพื่อส่องดูโมเดล 3D พร้อมมาร์กว่า "จริง" หรือ "ปลอม"',
    pastelBg: 'bg-indigo-50',
    pastelBorder: 'border-indigo-300',
    pastelText: 'text-indigo-900',
    virtualCard: {
      id: '__showcase_magnifier__',
      category: 'lifestyle',
      categoryLabel: 'อุปกรณ์นักสืบ',
      titleTh: 'แว่นขยายนิติเวช',
      subtitleTh: 'เครื่องมือส่องจับผิดหลักฐาน',
      emoji: '🔍',
      pastelBg: 'bg-indigo-50',
      pastelBorder: 'border-indigo-300',
      pastelText: 'text-indigo-900',
      hintPrompt: 'ใช้แว่นขยายตรวจสอบและคัดแยกเบาะแสจริงกับเบาะแสปลอม',
    },
  },
];

export function getShowcasePropById(
  id: ShowcasePropId | null
): ShowcasePropEntry | null {
  if (!id) return null;
  return SHOWCASE_PROP_LIST.find((item) => item.id === id) || null;
}
