import { FirestorePlayer } from '../../../firebase/tableService';
import { SabRoleId } from '../../../data/saboteurCards';

export interface DwarfFamilyMissionPrompt {
  id: string;
  badge: string;
  title: string;
  instruction: string;
}

export const SABOTEUR_DWARF_INTERROGATION_CARDS: DwarfFamilyMissionPrompt[] = [
  {
    id: 'dwarf_sound',
    badge: 'เสียงคนแคระขุดเหมือง',
    title: 'ซาวด์เอฟเฟกต์อีเต้อประจำตัว!',
    instruction:
      'ก่อนลงไพ่ในเทิร์นนี้ ต้องทำเสียงขุดหิน "แก๊ก! แก๊ก! ฮึบ!" 2 ครั้งให้คนทั้งโต๊ะได้ยิน!',
  },
  {
    id: 'saboteur_stare',
    badge: 'จับผิดซาโบทัวร์',
    title: 'สายตาจับพิรุธคนแคระ!',
    instruction:
      'ชี้ไปที่คนที่วางไพ่แปลกที่สุดในรอบนี้ แล้วพูดด้วยเสียงเข้มว่า "ข้ารู้ทันแผนระเบิดเหมืองของเจ้าหรอกนะ!"',
  },
  {
    id: 'tool_break_drama',
    badge: 'แอ็กติ้งอุปกรณ์พัง',
    title: 'คนแคระโวยวายสุดฮา!',
    instruction:
      'ถ้าจะปาไพ่พังอุปกรณ์เพื่อน (หรือโดนเพื่อนพังอุปกรณ์) ต้องแกล้งทำท่าถือจอบหักแล้วร้อง "โอ๊ย! อีเต้อคู่ใจของข้า!"',
  },
  {
    id: 'lantern_check',
    badge: 'ส่องตะเกียงตรวจใจ',
    title: 'ทำท่าส่องตะเกียงใส่หน้าเพื่อน!',
    instruction:
      'ทำมือเป็นวงกลมเหมือนถือตะเกียงส่องไปที่คนข้างซ้าย แล้วถามว่า "เจ้าอยู่ฝั่งขุดทองหรือฝั่งป่วนเหมืองกันแน่?!"',
  },
  {
    id: 'gold_whisper',
    badge: 'กระซิบลับขุมทอง',
    title: 'ใบ้พิกัดขุมทอง (จริงหรือหลอก?)',
    instruction:
      'ชี้นิ้วไปที่การ์ดปลายทางใบใดใบหนึ่งบนจอ iPad แล้วประกาศดังๆ ว่า "เชื่อใจข้า ใบนี้แหละทองคำแท้ 100%!"',
  },
  {
    id: 'repair_cheer',
    badge: 'ช่างซ่อมประจำตระกูล',
    title: 'ขอแรงช่างซ่อมในบ้าน!',
    instruction:
      'ถ้าคุณมีอุปกรณ์พังหรือติดกรง ให้ทำหน้าตาอ้อนคนในครอบครัว 1 คนแล้วพูดว่า "ซ่อมให้ข้าเถอะ เดี๋ยวแบ่งทองให้ก้อนนึง!"',
  },
  {
    id: 'cart_roll',
    badge: 'เข็นรถรางเหมือง',
    title: 'ท่าเข็นรถรางขนทอง!',
    instruction:
      'ทำท่าเข็นรถรางเหมืองทองคำพร้อมทำเสียง "ครืดดด... ปู๊นนน!" ก่อนวางไพ่อุโมงค์เชื่อมทาง!',
  },
  {
    id: 'boss_laugh',
    badge: 'หัวเราะแบบบอสใหญ่',
    title: 'เสียงหัวเราะเจ้าแห่งเหมือง!',
    instruction:
      'หัวเราะแบบคนแคระผู้มั่งคั่ง "ฮ่าๆๆ ทองในเหมืองนี้ต้องเป็นของข้า!" เพื่อปั่นประสาทคนทั้งวง!',
  },
];

export const SABOTEUR_FAMILY_CUTE_PENALTIES: string[] = [
  '⛏️ ทำท่าคนแคระแบกอีเต้อขุดทองเดินวนรอบโต๊ะ 1 รอบพร้อมทำเสียง "ฮึบ! ฮึบ!"',
  '🛒 บริการเสิร์ฟน้ำหรือขนมให้แชมป์คนแคระที่ขุดได้ทองเยอะที่สุดในรอบนี้ 1 แก้ว',
  '😂 ทำหน้าคนแคระตอนเปิดเจอ "ก้อนหินหลอก" ค้างไว้ 5 วินาทีให้ทุกคนถ่ายรูป',
  '🎶 ร้องเพลงหรือฮัมจังหวะคนแคระขุดเหมือง 1 ท่อนก่อนเริ่มรอบถัดไป',
  '👏 กล่าวคำสรรเสริญทีมผู้ชนะด้วยเสียงพากย์หนังฟอร์มยักษ์ 1 ประโยค',
  '💎 ทำท่าถือคริสตัลยักษ์แล้วโพสท่าสุดเท่กลางวง 1 ท่า',
];

export function getSaboteurDwarfFamilyTitle(
  player: FirestorePlayer,
  roundGoldGained: number,
  isTopChampion: boolean
): string {
  const role = player.role as SabRoleId | undefined;
  if (isTopChampion) {
    return '👑 มหาเศรษฐีเจ้าแห่งขุมทอง';
  }
  if (player.sabJailed) {
    return '🔒 คนแคระติดกรงผู้น่าเอ็นดู';
  }
  if (player.sabHasTheft) {
    return '🥷 จอมโจรปล้นถุงทอง';
  }
  if (role === 'sab_saboteur') {
    return roundGoldGained > 0
      ? '🧨 จอมวางระเบิดเนียนกริบ'
      : '💣 ซาโบทัวร์สายป่วนประจำบ้าน';
  }
  if (role === 'sab_boss') {
    return '🎩 บอสใหญ่คุมสัมปทานเหมือง';
  }
  if (role === 'sab_profiteer') {
    return '🪙 พ่อค้าเสือนอนกินรับจบทุกฝั่ง';
  }
  if (role === 'sab_geologist') {
    return '💎 นักธรณีวิทยาสายสะสมคริสตัล';
  }
  return roundGoldGained > 0
    ? '⛏️ ยอดคนแคระขุดทองมือโปร'
    : '🕯️ คนแคระถือตะเกียงผู้ทุ่มเท';
}
