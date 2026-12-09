import { FirestorePlayer, FirestoreRoom } from '../../../firebase/tableService';

export interface FamilyInterrogationPrompt {
  id: string;
  emoji: string;
  titleTh: string;
  descTh: string;
}

export const FAMILY_INTERROGATION_PROMPTS: FamilyInterrogationPrompt[] = [
  {
    id: 'squeak_first',
    emoji: '🐭',
    titleTh: 'กฎเสียงหนูจี๊ดๆ ก่อนแก้ตัว!',
    descTh:
      'ใครถูกถามว่าตื่นกี่โมง ต้องทำเสียงหนูร้อง "จี๊ดๆ!" 2 ครั้งก่อนตอบ ถ้าลืมถือว่ามีพิรุธ!',
  },
  {
    id: 'no_smile_eye_contact',
    emoji: '👀',
    titleTh: 'ดวลจ้องตาห้ามยิ้ม 3 วินาที!',
    descTh:
      'เลือกผู้ต้องสงสัย 1 คนมาจ้องตากับคนถาม 3 วินาทีโดยห้ามยิ้ม ใครหลุดขำก่อนน่าสงสัยสุด!',
  },
  {
    id: 'youngest_detective',
    emoji: '🕵️',
    titleTh: 'สารวัตรหนูรุ่นจิ๋วเปิดคดี!',
    descTh:
      'ให้คนที่อายุน้อยที่สุดในวงเป็นสารวัตรใหญ่ ชี้ถามใครก็ได้ 2 คนว่าเมื่อคืนเห็นชีสยังอยู่ไหม!',
  },
  {
    id: 'cheese_pose',
    emoji: '🧀',
    titleTh: 'ท่าหนูอุ้มชีสต้องสงสัย!',
    descTh:
      'ให้ทุกคนทำท่าสองมือประกบหน้าอกเหมือนหนูถือชีสค้างไว้ระหว่างพูดแก้ตัว!',
  },
  {
    id: 'whisper_alibi',
    emoji: '🤫',
    titleTh: 'กระซิบคำให้การเสียงเบา!',
    descTh:
      'ตลอด 20 วินาทีนี้ ทุกคนต้องพูดคุยสืบสวนด้วยเสียงกระซิบเหมือนหนูแอบคุยกันในครัว!',
  },
  {
    id: 'oldest_judge',
    emoji: '👑',
    titleTh: 'ผู้พิพากษาอาวุโสชี้เป้า!',
    descTh:
      'ให้ผู้ใหญ่อาวุโสที่สุดในโต๊ะวิเคราะห์ 1 ประโยคว่าใครมีแววเป็นจอมโจรชีสมากที่สุด!',
  },
];

export interface FamilyCutePenalty {
  id: string;
  emoji: string;
  titleTh: string;
  descTh: string;
}

export const FAMILY_CUTE_PENALTIES: FamilyCutePenalty[] = [
  {
    id: 'cheese_photo_pose',
    emoji: '📸',
    titleTh: 'โพสท่าหนูแทะชีสให้ถ่ายรูป!',
    descTh:
      'ทีมที่แพ้ต้องทำแก้มป่องและทำท่าสองมือแทะชีสค้างไว้ 5 วินาทีให้ผู้ชนะถ่ายรูปเก็บไว้!',
  },
  {
    id: 'serve_drink',
    emoji: '🥤',
    titleTh: 'บริกรหนูเสิร์ฟน้ำผู้ชนะ!',
    descTh:
      'ทีมที่แพ้ช่วยรินน้ำหรือหยิบขนมเสิร์ฟให้ทีมผู้ชนะคนละ 1 อย่างด้วยรอยยิ้ม!',
  },
  {
    id: 'squeak_dance',
    emoji: '💃',
    titleTh: 'เต้นดุ๊กดิ๊กหนูอารมณ์ดี!',
    descTh:
      'ลุกขึ้นส่ายเอวดุ๊กดิ๊กเหมือนหนูได้กินชีสพร้อมร้อง "จี๊ดๆ ชีสอร่อยจัง!" 5 วินาที!',
  },
  {
    id: 'compliment_winner',
    emoji: '🌟',
    titleTh: 'กล่าวสดุดียอดนักสืบประจำบ้าน!',
    descTh:
      'พูดชมคนในครอบครัวที่ชนะรอบนี้คนละ 1 ประโยคแบบโอเว่อร์แอ็กติ้งสุดๆ!',
  },
  {
    id: 'whisker_mime',
    emoji: '🐾',
    titleTh: 'ทำท่าล้างหน้าหนู 3 จังหวะ!',
    descTh:
      'ใช้สองมือทำท่าปัดหนวดหนูข้างแก้มซ้าย-ขวา 3 ครั้งพร้อมทำตาโตน่ารักๆ!',
  },
];

export function getPlayerFamilyFunTitle(
  player: FirestorePlayer,
  room: FirestoreRoom
): string {
  const isAccused = room.accusedPlayerId === player.id;
  const isFollower =
    Boolean(player.isFollower) || Boolean(room.followerIds?.includes(player.id));

  if (player.role === 'cheese_thief') {
    return isAccused
      ? '🐭 จอมโจรชีสติดกับดัก'
      : '🕶️ ปรมาจารย์หนูย่องเบาไร้เงา';
  }
  if (player.role === 'fall_mouse') {
    return isAccused
      ? '🃏 เจ้าหนูจอมปั่นหลอกทั้งบ้านสำเร็จ!'
      : '🎭 หนูเนียนซ่อนตัว';
  }
  if (isFollower) {
    return '🤝 คู่หูสายลับสมุนจอมโจร';
  }
  if (player.peekedTargetName) {
    return '🔍 ยอดนักสืบหนูจมูกเรดาร์';
  }
  return '😴 หนูขี้เซาหลับปุ๋ยประจำบ้าน';
}
