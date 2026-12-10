export type AuthCharacterId = 'mouse' | 'dwarf' | 'dice';

export type AuthCharacterPose =
  | 'walking'
  | 'typing_name'
  | 'covering_eyes'
  | 'turning_away'
  | 'startled'
  | 'celebrating';

export type AuthRimMood = 'pastel' | 'focus' | 'error' | 'success';

export interface AuthCharacterMeta {
  id: AuthCharacterId;
  thaiName: string;
  gameTitle: string;
  badgeTone: string;
  accentHex: string;
}

export const AUTH_CHARACTER_CATALOG: Record<
  AuthCharacterId,
  AuthCharacterMeta
> = {
  mouse: {
    id: 'mouse',
    thaiName: 'น้องหนูจอมโจรชีส',
    gameTitle: 'Cheese Thief',
    badgeTone: 'bg-[#FFF3E4] text-amber-900 border-[#F7D7B5]',
    accentHex: '#F59E0B',
  },
  dwarf: {
    id: 'dwarf',
    thaiName: 'คนแคระนักขุดทอง',
    gameTitle: 'Saboteur',
    badgeTone: 'bg-[#E6F9F1] text-emerald-900 border-[#B6E9D3]',
    accentHex: '#10B981',
  },
  dice: {
    id: 'dice',
    thaiName: 'ลูกเต๋าคู่หูพาสเทล',
    gameTitle: 'Tabletop Mascot',
    badgeTone: 'bg-[#F3EEFF] text-violet-900 border-[#D9C8FF]',
    accentHex: '#8B5CF6',
  },
};

export const AUTH_CHARACTER_ORDER: AuthCharacterId[] = [
  'mouse',
  'dwarf',
  'dice',
];
