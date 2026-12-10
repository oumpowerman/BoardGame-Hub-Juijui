import { DyingMessageEvidenceCard } from '../../../../data/dyingMessageCards';

export type Evidence3DPropArchetype =
  | 'crowbar'
  | 'necklace'
  | 'shirt'
  | 'pants_bottoms'
  | 'glasses'
  | 'cap_hat'
  | 'hair_style'
  | 'watch_bracelet'
  | 'ring_earring'
  | 'shoes'
  | 'belt_accessory'
  | 'physique_feature'
  | 'keys'
  | 'phone_tablet'
  | 'drink_cup'
  | 'earphones'
  | 'bag_wallet'
  | 'mask_grooming'
  | 'table_seating'
  | 'snack_stationery'
  | 'magnifying_glass'
  | 'posture_bust'
  | 'hand_action'
  | 'voice_timer'
  | 'expression_mask'
  | 'avatar_badge'
  | 'crime_dagger';

export type Evidence3DSubVariant =
  // Apparel & Wearables
  | 'tshirt_short'
  | 'long_sleeve_jacket'
  | 'zip_windbreaker'
  | 'collar_polo'
  | 'striped_shirt'
  | 'graphic_shirt'
  | 'oversized_shirt'
  | 'formal_blazer'
  | 'sport_jersey'
  | 'leather_jacket'
  | 'jeans_long'
  | 'shorts_skirt'
  | 'jogger_sweatpants'
  | 'sneakers_closed'
  | 'open_sandals'
  | 'patterned_socks'
  | 'glasses_thick'
  | 'glasses_wire'
  | 'clear_eyes'
  | 'baseball_cap'
  | 'hair_long'
  | 'hair_short'
  | 'hair_ponytail'
  | 'hair_curly'
  | 'hair_bangs'
  | 'hair_clip_bow'
  | 'wrist_watch_analog'
  | 'smart_fitness_band'
  | 'beaded_bracelet'
  | 'finger_ring_nail'
  | 'stud_hoop_earring'
  | 'pendant_necklace'
  | 'metal_belt_buckle'
  | 'face_mask_medical'
  | 'tattoo_arm'
  | 'stature_tall'
  | 'stature_petite'
  | 'skin_tone_ mannequin'
  | 'razor_clean'
  | 'beard_mustache'
  // Personality & Body Language
  | 'posture_crossed_arms'
  | 'posture_chin_rest'
  | 'posture_lean_back'
  | 'posture_lean_forward'
  | 'posture_cross_legged'
  | 'posture_feet_flat'
  | 'posture_sit_straight'
  | 'posture_shift_chair'
  | 'posture_stretch_yawn'
  | 'posture_hand_neck'
  | 'posture_rub_eyes'
  | 'hand_animated_talk'
  | 'hand_still_rest'
  | 'hand_finger_tap'
  | 'hand_hair_touch'
  | 'hand_interlocked'
  | 'hand_pointing'
  | 'hand_clapping'
  | 'hand_chair_grip'
  | 'expression_smile'
  | 'expression_poker'
  | 'expression_direct_gaze'
  | 'expression_shifty_gaze'
  | 'expression_look_down'
  | 'expression_blush'
  | 'expression_bite_lip'
  | 'expression_smirk'
  | 'expression_sigh_breath'
  | 'expression_zen_calm'
  | 'voice_megaphone_loud'
  | 'voice_soft_whisper'
  | 'voice_rapid_bolt'
  | 'voice_slow_pendulum'
  | 'voice_deflect_boomerang'
  | 'voice_clear_throat'
  | 'role_crown_leader'
  | 'role_scale_neutral'
  | 'role_shield_defense'
  | 'role_jester_tease'
  | 'role_chart_analytic'
  | 'timer_lightning_fast'
  | 'timer_hourglass_slow'
  | 'timer_stopwatch_check'
  // Lifestyle & Tabletop
  | 'seat_left'
  | 'seat_right'
  | 'seat_opposite'
  | 'seat_corner'
  | 'seat_center'
  | 'seat_near_door'
  | 'seat_near_host'
  | 'phone_clear_case'
  | 'phone_dark_case'
  | 'phone_pastel_case'
  | 'phone_face_down'
  | 'phone_in_hand'
  | 'phone_tilted_cup'
  | 'phone_stickers'
  | 'phone_griptok'
  | 'phone_powerbank'
  | 'phone_long_cable'
  | 'tablet_ipad'
  | 'cup_iced_coffee'
  | 'cup_boba_tea'
  | 'cup_hot_mug'
  | 'bottle_plastic_water'
  | 'flask_stainless_hydro'
  | 'bag_backpack'
  | 'bag_canvas_tote'
  | 'bag_crossbody_sling'
  | 'wallet_leather'
  | 'keys_car_fob'
  | 'keys_plush_mascot'
  | 'earphones_wired'
  | 'earbuds_wireless_case'
  | 'groom_yadom_lipbalm'
  | 'groom_sanitizer_spray'
  | 'groom_tissue_pack'
  | 'groom_handheld_fan'
  | 'groom_glasses_case'
  | 'groom_cleaning_cloth'
  | 'snack_mints_box'
  | 'snack_chips_bag'
  | 'stationery_notepad_pen'
  // Avatar & Player Vibe
  | 'avatar_anime_hero'
  | 'avatar_chibi_mascot'
  | 'avatar_pet_paw'
  | 'avatar_cat_ears'
  | 'avatar_meme_jester'
  | 'avatar_letter_monogram'
  | 'avatar_frame_glow'
  | 'avatar_nameplate_tag'
  | 'avatar_ready_buzzer'
  | 'avatar_trophy_elo'
  | 'avatar_sprout_newbie'
  | 'avatar_friend_dual'
  | 'avatar_crown_host'
  | 'avatar_moon_night'
  | 'avatar_detective_fedora'
  | 'avatar_pixel_arcade'
  | 'avatar_music_note'
  | 'avatar_gamepad_pro'
  | 'avatar_villain_horn'
  | 'avatar_sparkle_star'
  | 'avatar_heart_crystal'
  | 'avatar_flame_torch'
  | 'avatar_robot_cyborg'
  | 'avatar_nature_leaf'
  | 'avatar_spooky_ghost'
  | 'avatar_dice_cube'
  | 'avatar_drama_masks'
  | 'avatar_brain_master'
  | 'default_prop';

export interface Evidence3DPropDescriptor {
  cardId: string;
  archetype: Evidence3DPropArchetype;
  subVariant: Evidence3DSubVariant;
  labelTh: string;
  primaryColorHex: number;
  accentColorHex: number;
  metalness: number;
  emblemEmoji: string;
  patternType?: 'solid' | 'striped' | 'plaid' | 'graphic' | 'dotted' | 'linen';
}

interface Card3DOverrideConfig {
  archetype: Evidence3DPropArchetype;
  subVariant: Evidence3DSubVariant;
  labelTh: string;
  primaryColorHex: number;
  accentColorHex: number;
  metalness?: number;
  patternType?: 'solid' | 'striped' | 'plaid' | 'graphic' | 'dotted' | 'linen';
}

/**
 * Complete 1:1 Registry for all 200 Dying Message cards (50 Appearance, 50 Personality, 50 Lifestyle, 50 Avatar/Vibe)
 * Every card ID maps deterministically to an accurate 3D archetype, sub-variant, color palette, and Thai 3D label.
 */
export const CARD_ID_3D_PROP_REGISTRY: Record<string, Card3DOverrideConfig> = {
  // ============================================================================
  // 1. APPEARANCE CARDS (50 Cards: app_*)
  // ============================================================================
  app_dark_clothes: {
    archetype: 'shirt',
    subVariant: 'tshirt_short',
    labelTh: 'เสื้อผ้าโทนดำเข้ม 3D',
    primaryColorHex: 0x1e293b,
    accentColorHex: 0x64748b,
    metalness: 0.12,
  },
  app_light_clothes: {
    archetype: 'shirt',
    subVariant: 'tshirt_short',
    labelTh: 'เสื้อผ้าโทนขาวสว่าง 3D',
    primaryColorHex: 0xf8fafc,
    accentColorHex: 0xe2e8f0,
    metalness: 0.1,
  },
  app_glasses: {
    archetype: 'glasses',
    subVariant: 'glasses_thick',
    labelTh: 'แว่นตาสายตา 3D',
    primaryColorHex: 0x1e293b,
    accentColorHex: 0x38bdf8,
    metalness: 0.65,
  },
  app_no_glasses: {
    archetype: 'physique_feature',
    subVariant: 'clear_eyes',
    labelTh: 'ดวงตาเปล่าไร้แว่น 3D',
    primaryColorHex: 0x0ea5e9,
    accentColorHex: 0xf8fafc,
    metalness: 0.25,
  },
  app_long_hair: {
    archetype: 'hair_style',
    subVariant: 'hair_long',
    labelTh: 'หุ่นทรงผมยาวประบ่า 3D',
    primaryColorHex: 0x3f271e,
    accentColorHex: 0xf43f5e,
    metalness: 0.18,
  },
  app_short_hair: {
    archetype: 'hair_style',
    subVariant: 'hair_short',
    labelTh: 'หุ่นทรงผมสั้นเปิดหู 3D',
    primaryColorHex: 0x1e293b,
    accentColorHex: 0x14b8a6,
    metalness: 0.18,
  },
  app_wrist_watch: {
    archetype: 'watch_bracelet',
    subVariant: 'wrist_watch_analog',
    labelTh: 'นาฬิกาข้อมือเข็ม 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0x0f172a,
    metalness: 0.88,
  },
  app_footwear_sneakers: {
    archetype: 'shoes',
    subVariant: 'sneakers_closed',
    labelTh: 'รองเท้าผ้าใบหุ้มส้น 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0xf8fafc,
    metalness: 0.2,
  },
  app_sandals: {
    archetype: 'shoes',
    subVariant: 'open_sandals',
    labelTh: 'รองเท้าแตะเปิดนิ้ว 3D',
    primaryColorHex: 0x65a30d,
    accentColorHex: 0x1e293b,
    metalness: 0.15,
  },
  app_hat_cap: {
    archetype: 'cap_hat',
    subVariant: 'baseball_cap',
    labelTh: 'หมวกแก๊ปแฟชั่น 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0x1e293b,
    metalness: 0.18,
  },
  app_striped_pattern: {
    archetype: 'shirt',
    subVariant: 'striped_shirt',
    labelTh: 'เสื้อลายทางตาราง 3D',
    primaryColorHex: 0x1e293b,
    accentColorHex: 0xf8fafc,
    patternType: 'striped',
  },
  app_graphic_print: {
    archetype: 'shirt',
    subVariant: 'graphic_shirt',
    labelTh: 'เสื้อสกรีนลายกราฟิก 3D',
    primaryColorHex: 0xc026d3,
    accentColorHex: 0xfde047,
    patternType: 'graphic',
  },
  app_solid_plain: {
    archetype: 'shirt',
    subVariant: 'tshirt_short',
    labelTh: 'เสื้อสีพื้นเรียบ 3D',
    primaryColorHex: 0x57534e,
    accentColorHex: 0xd6d3d1,
    patternType: 'solid',
  },
  app_long_sleeves: {
    archetype: 'shirt',
    subVariant: 'long_sleeve_jacket',
    labelTh: 'เสื้อคลุมแขนยาว 3D',
    primaryColorHex: 0xea580c,
    accentColorHex: 0xfed7aa,
  },
  app_short_sleeves: {
    archetype: 'shirt',
    subVariant: 'tshirt_short',
    labelTh: 'เสื้อยืดแขนสั้น 3D',
    primaryColorHex: 0xeab308,
    accentColorHex: 0xfef9c3,
  },
  app_rings_nails: {
    archetype: 'ring_earring',
    subVariant: 'finger_ring_nail',
    labelTh: 'แหวนนิ้วและสีเล็บ 3D',
    primaryColorHex: 0xfbbf24,
    accentColorHex: 0xec4899,
    metalness: 0.9,
  },
  app_necklace: {
    archetype: 'necklace',
    subVariant: 'pendant_necklace',
    labelTh: 'สร้อยคอพร้อมจี้ 3D',
    primaryColorHex: 0xfbbf24,
    accentColorHex: 0x10b981,
    metalness: 0.92,
  },
  app_earrings: {
    archetype: 'ring_earring',
    subVariant: 'stud_hoop_earring',
    labelTh: 'ต่างหูห่วงและจิวเพชร 3D',
    primaryColorHex: 0xe2e8f0,
    accentColorHex: 0xa855f7,
    metalness: 0.92,
  },
  app_tied_hair: {
    archetype: 'hair_style',
    subVariant: 'hair_ponytail',
    labelTh: 'ทรงผมมัดรวบหางม้า 3D',
    primaryColorHex: 0x451a03,
    accentColorHex: 0xf43f5e,
  },
  app_dyed_hair: {
    archetype: 'hair_style',
    subVariant: 'hair_long',
    labelTh: 'ทรงผมทำสีแฟชั่น 3D',
    primaryColorHex: 0x9333ea,
    accentColorHex: 0xf472b6,
  },
  app_dark_hair: {
    archetype: 'hair_style',
    subVariant: 'hair_short',
    labelTh: 'ทรงผมสีดำธรรมชาติ 3D',
    primaryColorHex: 0x090d16,
    accentColorHex: 0x475569,
  },
  app_face_mask: {
    archetype: 'belt_accessory',
    subVariant: 'face_mask_medical',
    labelTh: 'หน้ากากอนามัย 3D',
    primaryColorHex: 0x38bdf8,
    accentColorHex: 0xf8fafc,
  },
  app_jeans_denim: {
    archetype: 'pants_bottoms',
    subVariant: 'jeans_long',
    labelTh: 'กางเกงยีนส์เดนิม 3D',
    primaryColorHex: 0x1d4ed8,
    accentColorHex: 0xfbbf24,
  },
  app_shorts: {
    archetype: 'pants_bottoms',
    subVariant: 'shorts_skirt',
    labelTh: 'กางเกงขาสั้นลำลอง 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0xfef3c7,
  },
  app_tattoos: {
    archetype: 'physique_feature',
    subVariant: 'tattoo_arm',
    labelTh: 'แขนจำลองลายสัก 3D',
    primaryColorHex: 0xe2c2a2,
    accentColorHex: 0x0f172a,
  },
  app_bracelet: {
    archetype: 'watch_bracelet',
    subVariant: 'beaded_bracelet',
    labelTh: 'กำไลลูกปัดหินมงคล 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0xfbbf24,
    metalness: 0.55,
  },
  app_glasses_wire_frame: {
    archetype: 'glasses',
    subVariant: 'glasses_wire',
    labelTh: 'แว่นตากรอบลวดบาง 3D',
    primaryColorHex: 0xe2e8f0,
    accentColorHex: 0x7dd3fc,
    metalness: 0.92,
  },
  app_curly_wavy_hair: {
    archetype: 'hair_style',
    subVariant: 'hair_curly',
    labelTh: 'ทรงผมดัดลอนมีวอลลุ่ม 3D',
    primaryColorHex: 0x78350f,
    accentColorHex: 0xf59e0b,
  },
  app_bangs_fringe: {
    archetype: 'hair_style',
    subVariant: 'hair_bangs',
    labelTh: 'ทรงผมไว้หน้าม้า 3D',
    primaryColorHex: 0x27272a,
    accentColorHex: 0xfb7185,
  },
  app_jacket_zip: {
    archetype: 'shirt',
    subVariant: 'zip_windbreaker',
    labelTh: 'เสื้อแจ็คเก็ตรูดซิปหน้า 3D',
    primaryColorHex: 0x0891b2,
    accentColorHex: 0xe2e8f0,
  },
  app_oversized: {
    archetype: 'shirt',
    subVariant: 'oversized_shirt',
    labelTh: 'เสื้อทรงโอเวอร์ไซส์ไหล่ตก 3D',
    primaryColorHex: 0x334155,
    accentColorHex: 0x38bdf8,
  },
  app_collar_shirt: {
    archetype: 'shirt',
    subVariant: 'collar_polo',
    labelTh: 'เสื้อเชิ้ตคอปกโปโล 3D',
    primaryColorHex: 0x2563eb,
    accentColorHex: 0xf8fafc,
  },
  app_smart_formal: {
    archetype: 'shirt',
    subVariant: 'formal_blazer',
    labelTh: 'ชุดสูททำงานสุภาพ 3D',
    primaryColorHex: 0x1e1b4b,
    accentColorHex: 0xe11d48,
  },
  app_warm_bright_color: {
    archetype: 'shirt',
    subVariant: 'tshirt_short',
    labelTh: 'เสื้อโทนสีร้อนสดใส 3D',
    primaryColorHex: 0xef4444,
    accentColorHex: 0xfacc15,
  },
  app_cool_tone: {
    archetype: 'shirt',
    subVariant: 'tshirt_short',
    labelTh: 'เสื้อโทนสีเย็นสบายตา 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0x2dd4bf,
  },
  app_earth_tone: {
    archetype: 'shirt',
    subVariant: 'collar_polo',
    labelTh: 'เสื้อเอิร์ธโทนธรรมชาติ 3D',
    primaryColorHex: 0x92400e,
    accentColorHex: 0xd6d3d1,
  },
  app_pastel_clothes: {
    archetype: 'shirt',
    subVariant: 'tshirt_short',
    labelTh: 'เสื้อโทนสีพาสเทลละมุน 3D',
    primaryColorHex: 0xf472b6,
    accentColorHex: 0xc084fc,
  },
  app_sweatpants_jogger: {
    archetype: 'pants_bottoms',
    subVariant: 'jogger_sweatpants',
    labelTh: 'กางเกงวอร์มจ็อกเกอร์ 3D',
    primaryColorHex: 0x52525b,
    accentColorHex: 0xf8fafc,
  },
  app_belt_buckle: {
    archetype: 'belt_accessory',
    subVariant: 'metal_belt_buckle',
    labelTh: 'เข็มขัดหนังหัวโลหะ 3D',
    primaryColorHex: 0x451a03,
    accentColorHex: 0xfbbf24,
    metalness: 0.78,
  },
  app_tall_slender: {
    archetype: 'physique_feature',
    subVariant: 'stature_tall',
    labelTh: 'หุ่นเปรียบเทียบส่วนสูงโปร่ง 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0x94a3b8,
  },
  app_petite_compact: {
    archetype: 'physique_feature',
    subVariant: 'stature_petite',
    labelTh: 'หุ่นเปรียบเทียบไซส์มินิ 3D',
    primaryColorHex: 0xf59e0b,
    accentColorHex: 0x94a3b8,
  },
  app_fair_light_skin: {
    archetype: 'physique_feature',
    subVariant: 'skin_tone_ mannequin',
    labelTh: 'หุ่นจำลองผิวโทนขาวสว่าง 3D',
    primaryColorHex: 0xffe4d6,
    accentColorHex: 0x38bdf8,
  },
  app_tan_warm_skin: {
    archetype: 'physique_feature',
    subVariant: 'skin_tone_ mannequin',
    labelTh: 'หุ่นจำลองผิวแทนสีน้ำผึ้ง 3D',
    primaryColorHex: 0xc68642,
    accentColorHex: 0xfbbf24,
  },
  app_clean_shaven: {
    archetype: 'physique_feature',
    subVariant: 'razor_clean',
    labelTh: 'มีดโกนหนวดใบหน้าเกลี้ยงเกลา 3D',
    primaryColorHex: 0x06b6d4,
    accentColorHex: 0xe2e8f0,
    metalness: 0.85,
  },
  app_beard_stubble: {
    archetype: 'physique_feature',
    subVariant: 'beard_mustache',
    labelTh: 'หุ่นใบหน้ามีหนวดเครา 3D',
    primaryColorHex: 0x451a03,
    accentColorHex: 0xf59e0b,
  },
  app_hair_accessory: {
    archetype: 'belt_accessory',
    subVariant: 'hair_clip_bow',
    labelTh: 'โบว์และกิ๊บติดผม 3D',
    primaryColorHex: 0xec4899,
    accentColorHex: 0xfbbf24,
  },
  app_high_socks: {
    archetype: 'shoes',
    subVariant: 'patterned_socks',
    labelTh: 'ถุงเท้าข้อยาวมีลวดลาย 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0xfacc15,
    patternType: 'striped',
  },
  app_sporty_active: {
    archetype: 'shirt',
    subVariant: 'sport_jersey',
    labelTh: 'ชุดกีฬาออกกำลังกาย 3D',
    primaryColorHex: 0x84cc16,
    accentColorHex: 0x0f172a,
  },
  app_linen_texture: {
    archetype: 'shirt',
    subVariant: 'collar_polo',
    labelTh: 'เสื้อผ้าลินินทอธรรมชาติ 3D',
    primaryColorHex: 0xe7e5e4,
    accentColorHex: 0xa8a29e,
    patternType: 'linen',
  },
  app_leather_accent: {
    archetype: 'shirt',
    subVariant: 'leather_jacket',
    labelTh: 'แจ็คเก็ตเครื่องหนัง 3D',
    primaryColorHex: 0x451a03,
    accentColorHex: 0xd97706,
    metalness: 0.45,
  },

  // ============================================================================
  // 2. PERSONALITY CARDS (50 Cards: per_*)
  // ============================================================================
  per_arms_crossed: {
    archetype: 'posture_bust',
    subVariant: 'posture_crossed_arms',
    labelTh: 'หุ่นภาษากายนั่งกอดอก 3D',
    primaryColorHex: 0x4f46e5,
    accentColorHex: 0x818cf8,
  },
  per_chin_rest: {
    archetype: 'posture_bust',
    subVariant: 'posture_chin_rest',
    labelTh: 'หุ่นภาษากายเอามือเท้าคาง 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0xfde68a,
  },
  per_smile_laugh: {
    archetype: 'expression_mask',
    subVariant: 'expression_smile',
    labelTh: 'หน้ากากอารมณ์ยิ้มหัวเราะ 3D',
    primaryColorHex: 0xfacc15,
    accentColorHex: 0xef4444,
  },
  per_poker_face: {
    archetype: 'expression_mask',
    subVariant: 'expression_poker',
    labelTh: 'หน้ากากสีหน้านิ่งสงบ 3D',
    primaryColorHex: 0x64748b,
    accentColorHex: 0xe2e8f0,
  },
  per_eye_contact: {
    archetype: 'expression_mask',
    subVariant: 'expression_direct_gaze',
    labelTh: 'ดวงตามองสบตาตรง 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0xf8fafc,
  },
  per_eye_wander: {
    archetype: 'expression_mask',
    subVariant: 'expression_shifty_gaze',
    labelTh: 'ดวงตาหลบสายตาล่อกแล่ก 3D',
    primaryColorHex: 0xe11d48,
    accentColorHex: 0xfecdd3,
  },
  per_talkative: {
    archetype: 'voice_timer',
    subVariant: 'voice_megaphone_loud',
    labelTh: 'โทรโข่งคนช่างคุย 3D',
    primaryColorHex: 0xf97316,
    accentColorHex: 0xfef08a,
  },
  per_quiet_listener: {
    archetype: 'voice_timer',
    subVariant: 'voice_soft_whisper',
    labelTh: 'สัญลักษณ์เงียบตั้งใจฟัง 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0x99f6e4,
  },
  per_hand_gestures: {
    archetype: 'hand_action',
    subVariant: 'hand_animated_talk',
    labelTh: 'มือประกอบคำพูดเคลื่อนไหว 3D',
    primaryColorHex: 0x06b6d4,
    accentColorHex: 0xfbbf24,
  },
  per_still_hands: {
    archetype: 'hand_action',
    subVariant: 'hand_still_rest',
    labelTh: 'มือวางนิ่งสนิทบนตัก 3D',
    primaryColorHex: 0x71717a,
    accentColorHex: 0xe4e4e7,
  },
  per_lean_back: {
    archetype: 'posture_bust',
    subVariant: 'posture_lean_back',
    labelTh: 'เก้าอี้ท่านั่งเอนหลังสบาย 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0x1e293b,
  },
  per_lean_forward: {
    archetype: 'posture_bust',
    subVariant: 'posture_lean_forward',
    labelTh: 'หุ่นโน้มตัวเข้าหาโต๊ะ 3D',
    primaryColorHex: 0xf59e0b,
    accentColorHex: 0x1e293b,
  },
  per_cross_legged: {
    archetype: 'posture_bust',
    subVariant: 'posture_cross_legged',
    labelTh: 'หุ่นท่านั่งไขว่ห้างพาดขา 3D',
    primaryColorHex: 0x8b5cf6,
    accentColorHex: 0xddd6fe,
  },
  per_feet_flat: {
    archetype: 'posture_bust',
    subVariant: 'posture_feet_flat',
    labelTh: 'ฐานวางเท้าคู่ราบติดพื้น 3D',
    primaryColorHex: 0x78716c,
    accentColorHex: 0xf5f5f4,
  },
  per_finger_tap: {
    archetype: 'hand_action',
    subVariant: 'hand_finger_tap',
    labelTh: 'มือเคาะนิ้วเป็นจังหวะ 3D',
    primaryColorHex: 0xec4899,
    accentColorHex: 0x38bdf8,
  },
  per_hair_touch: {
    archetype: 'hand_action',
    subVariant: 'hand_hair_touch',
    labelTh: 'หุ่นยกมือเสยจัดทรงผม 3D',
    primaryColorHex: 0xf43f5e,
    accentColorHex: 0x3f271e,
  },
  per_drink_sips: {
    archetype: 'drink_cup',
    subVariant: 'cup_iced_coffee',
    labelTh: 'แก้วน้ำยกจิบบ่อย 3D',
    primaryColorHex: 0x3b82f6,
    accentColorHex: 0xe0f2fe,
  },
  per_deep_sigh: {
    archetype: 'expression_mask',
    subVariant: 'expression_sigh_breath',
    labelTh: 'หุ่นพ่นลมถอนหายใจยาว 3D',
    primaryColorHex: 0xa855f7,
    accentColorHex: 0xe9d5ff,
  },
  per_quick_decision: {
    archetype: 'voice_timer',
    subVariant: 'timer_lightning_fast',
    labelTh: 'สายฟ้าตัดสินใจไว 3D',
    primaryColorHex: 0xf59e0b,
    accentColorHex: 0xfef08a,
  },
  per_hesitant: {
    archetype: 'voice_timer',
    subVariant: 'timer_hourglass_slow',
    labelTh: 'นาฬิกาทรายคิดนานชั่งใจ 3D',
    primaryColorHex: 0x84cc16,
    accentColorHex: 0x38bdf8,
  },
  per_leader_vibe: {
    archetype: 'voice_timer',
    subVariant: 'role_crown_leader',
    labelTh: 'มงกุฎผู้นำเปิดประเด็น 3D',
    primaryColorHex: 0xfbbf24,
    accentColorHex: 0xd946ef,
    metalness: 0.9,
  },
  per_neutral_vibe: {
    archetype: 'voice_timer',
    subVariant: 'role_scale_neutral',
    labelTh: 'ตาชั่งวางตัวเป็นกลาง 3D',
    primaryColorHex: 0x38bdf8,
    accentColorHex: 0xfbbf24,
    metalness: 0.85,
  },
  per_detective_inquisitor: {
    archetype: 'magnifying_glass',
    subVariant: 'default_prop',
    labelTh: 'แว่นขยายซักไซ้จับผิด 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0xfbbf24,
    metalness: 0.88,
  },
  per_self_defense: {
    archetype: 'voice_timer',
    subVariant: 'role_shield_defense',
    labelTh: 'โล่ป้องกันตัวรีบแก้ต่าง 3D',
    primaryColorHex: 0xe11d48,
    accentColorHex: 0xfbbf24,
    metalness: 0.8,
  },
  per_yawn_stretch: {
    archetype: 'posture_bust',
    subVariant: 'posture_stretch_yawn',
    labelTh: 'หุ่นชูแขนบิดขี้เกียจ 3D',
    primaryColorHex: 0xf97316,
    accentColorHex: 0xfed7aa,
  },
  per_whisper_tone: {
    archetype: 'voice_timer',
    subVariant: 'voice_soft_whisper',
    labelTh: 'คลื่นเสียงพูดเบานุ่มนวล 3D',
    primaryColorHex: 0x14b8a6,
    accentColorHex: 0xccfbf1,
  },
  per_loud_projection: {
    archetype: 'voice_timer',
    subVariant: 'voice_megaphone_loud',
    labelTh: 'โทรโข่งเสียงกังวาน 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0xfef3c7,
  },
  per_fast_talker: {
    archetype: 'voice_timer',
    subVariant: 'voice_rapid_bolt',
    labelTh: 'เข็มความเร็วพูดรัวคล่องแคล่ว 3D',
    primaryColorHex: 0x06b6d4,
    accentColorHex: 0xf43f5e,
  },
  per_slow_measured: {
    archetype: 'voice_timer',
    subVariant: 'voice_slow_pendulum',
    labelTh: 'ลูกตุ้มจังหวะพูดช้าชัดถ้อย 3D',
    primaryColorHex: 0x78716c,
    accentColorHex: 0xfbbf24,
  },
  per_nods_agreement: {
    archetype: 'posture_bust',
    subVariant: 'posture_lean_forward',
    labelTh: 'หุ่นพยักหน้ารับฟัง 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0xa7f3d0,
  },
  per_head_tilt: {
    archetype: 'posture_bust',
    subVariant: 'posture_chin_rest',
    labelTh: 'หุ่นเอียงคอครุ่นคิดสงสัย 3D',
    primaryColorHex: 0x8b5cf6,
    accentColorHex: 0xfbbf24,
  },
  per_hand_on_neck: {
    archetype: 'posture_bust',
    subVariant: 'posture_hand_neck',
    labelTh: 'หุ่นยกมือลูบท้ายทอย 3D',
    primaryColorHex: 0xf43f5e,
    accentColorHex: 0xfda4af,
  },
  per_adjusts_posture: {
    archetype: 'posture_bust',
    subVariant: 'posture_shift_chair',
    labelTh: 'เก้าอี้หมุนขยับเปลี่ยนท่านั่ง 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0x38bdf8,
  },
  per_blushes_cheeks: {
    archetype: 'expression_mask',
    subVariant: 'expression_blush',
    labelTh: 'ใบหน้ายิ้มเขินแก้มแดง 3D',
    primaryColorHex: 0xf472b6,
    accentColorHex: 0xf43f5e,
  },
  per_clears_throat: {
    archetype: 'voice_timer',
    subVariant: 'voice_clear_throat',
    labelTh: 'ไมโครโฟนกระแอมเคลียร์คอ 3D',
    primaryColorHex: 0x52525b,
    accentColorHex: 0x38bdf8,
  },
  per_bites_lip: {
    archetype: 'expression_mask',
    subVariant: 'expression_bite_lip',
    labelTh: 'ริมฝีปากเม้มแน่นใช้ความคิด 3D',
    primaryColorHex: 0xe11d48,
    accentColorHex: 0xfda4af,
  },
  per_interlocks_fingers: {
    archetype: 'hand_action',
    subVariant: 'hand_interlocked',
    labelTh: 'มือประสานสิบนิ้วบนโต๊ะ 3D',
    primaryColorHex: 0x2563eb,
    accentColorHex: 0x93c5fd,
  },
  per_points_finger: {
    archetype: 'hand_action',
    subVariant: 'hand_pointing',
    labelTh: 'มือชี้นิ้วระบุเป้าหมาย 3D',
    primaryColorHex: 0xf97316,
    accentColorHex: 0xfbbf24,
  },
  per_playful_tease: {
    archetype: 'voice_timer',
    subVariant: 'role_jester_tease',
    labelTh: 'หมวกตัวตลกสายแซวเพื่อน 3D',
    primaryColorHex: 0xeab308,
    accentColorHex: 0xec4899,
  },
  per_serious_analytic: {
    archetype: 'voice_timer',
    subVariant: 'role_chart_analytic',
    labelTh: 'แท่นกราฟวิเคราะห์สถิติ 3D',
    primaryColorHex: 0x4f46e5,
    accentColorHex: 0x38bdf8,
  },
  per_calm_breathing: {
    archetype: 'expression_mask',
    subVariant: 'expression_zen_calm',
    labelTh: 'หุ่นสมาธิหายใจนิ่งสุขุม 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0x5eead4,
  },
  per_looks_at_timer: {
    archetype: 'voice_timer',
    subVariant: 'timer_stopwatch_check',
    labelTh: 'นาฬิกาจับเวลานับถอยหลัง 3D',
    primaryColorHex: 0xc026d3,
    accentColorHex: 0xfbbf24,
    metalness: 0.82,
  },
  per_avoids_accusation: {
    archetype: 'voice_timer',
    subVariant: 'role_shield_defense',
    labelTh: 'โล่สงวนท่าทีไม่ปรักปรำก่อน 3D',
    primaryColorHex: 0x64748b,
    accentColorHex: 0x94a3b8,
  },
  per_deflects_question: {
    archetype: 'voice_timer',
    subVariant: 'voice_deflect_boomerang',
    labelTh: 'ลูกศรสะท้อนย้อนคำถามกลับ 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0x38bdf8,
  },
  per_enthusiastic_clap: {
    archetype: 'hand_action',
    subVariant: 'hand_clapping',
    labelTh: 'มือคู่ปรบมือตบโต๊ะ 3D',
    primaryColorHex: 0x65a30d,
    accentColorHex: 0xfacc15,
  },
  per_rubs_eyes: {
    archetype: 'posture_bust',
    subVariant: 'posture_rub_eyes',
    labelTh: 'หุ่นยกมือขยี้ตาคลายล้า 3D',
    primaryColorHex: 0x78716c,
    accentColorHex: 0xd6d3d1,
  },
  per_confident_smirk: {
    archetype: 'expression_mask',
    subVariant: 'expression_smirk',
    labelTh: 'หน้ากากยกยิ้มมุมปากมั่นใจ 3D',
    primaryColorHex: 0x9333ea,
    accentColorHex: 0xfbbf24,
  },
  per_looks_at_floor: {
    archetype: 'expression_mask',
    subVariant: 'expression_look_down',
    labelTh: 'หุ่นก้มมองพื้นใช้ความคิด 3D',
    primaryColorHex: 0x52525b,
    accentColorHex: 0x38bdf8,
  },
  per_sits_straight: {
    archetype: 'posture_bust',
    subVariant: 'posture_sit_straight',
    labelTh: 'หุ่นนั่งหลังตรงแน่วเป็นสง่า 3D',
    primaryColorHex: 0x059669,
    accentColorHex: 0xfbbf24,
  },
  per_taps_chair: {
    archetype: 'hand_action',
    subVariant: 'hand_chair_grip',
    labelTh: 'มือจับขอบเบาะเก้าอี้แน่น 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0x1e293b,
  },

  // ============================================================================
  // 3. LIFESTYLE CARDS (50 Cards: life_*)
  // ============================================================================
  life_seat_left: {
    archetype: 'table_seating',
    subVariant: 'seat_left',
    labelTh: 'ผังโต๊ะที่นั่งฝั่งซ้ายผู้ตาย 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0xfbbf24,
  },
  life_seat_right: {
    archetype: 'table_seating',
    subVariant: 'seat_right',
    labelTh: 'ผังโต๊ะที่นั่งฝั่งขวาผู้ตาย 3D',
    primaryColorHex: 0x06b6d4,
    accentColorHex: 0xfbbf24,
  },
  life_seat_opposite: {
    archetype: 'table_seating',
    subVariant: 'seat_opposite',
    labelTh: 'ผังโต๊ะที่นั่งตรงข้ามผู้ตาย 3D',
    primaryColorHex: 0x6366f1,
    accentColorHex: 0xfbbf24,
  },
  life_seat_corner: {
    archetype: 'table_seating',
    subVariant: 'seat_corner',
    labelTh: 'ผังโต๊ะที่นั่งหัวโต๊ะริมขอบ 3D',
    primaryColorHex: 0xf59e0b,
    accentColorHex: 0x38bdf8,
  },
  life_seat_center: {
    archetype: 'table_seating',
    subVariant: 'seat_center',
    labelTh: 'ผังโต๊ะที่นั่งกึ่งกลางวง 3D',
    primaryColorHex: 0x8b5cf6,
    accentColorHex: 0xfbbf24,
  },
  life_clear_phone_case: {
    archetype: 'phone_tablet',
    subVariant: 'phone_clear_case',
    labelTh: 'สมาร์ตโฟนใส่เคสใส 3D',
    primaryColorHex: 0xe2e8f0,
    accentColorHex: 0x38bdf8,
    metalness: 0.4,
  },
  life_dark_phone_case: {
    archetype: 'phone_tablet',
    subVariant: 'phone_dark_case',
    labelTh: 'สมาร์ตโฟนใส่เคสสีดำทึบ 3D',
    primaryColorHex: 0x090d16,
    accentColorHex: 0x64748b,
    metalness: 0.5,
  },
  life_colorful_case: {
    archetype: 'phone_tablet',
    subVariant: 'phone_pastel_case',
    labelTh: 'สมาร์ตโฟนเคสพาสเทลสดใส 3D',
    primaryColorHex: 0xf472b6,
    accentColorHex: 0xfde047,
  },
  life_phone_face_down: {
    archetype: 'phone_tablet',
    subVariant: 'phone_face_down',
    labelTh: 'สมาร์ตโฟนวางคว่ำหน้าจอ 3D',
    primaryColorHex: 0x1e293b,
    accentColorHex: 0xf43f5e,
  },
  life_phone_in_hand: {
    archetype: 'phone_tablet',
    subVariant: 'phone_in_hand',
    labelTh: 'มือถือกำแนบฝ่ามือตลอด 3D',
    primaryColorHex: 0x1e293b,
    accentColorHex: 0xf59e0b,
  },
  life_drink_iced_cup: {
    archetype: 'drink_cup',
    subVariant: 'cup_iced_coffee',
    labelTh: 'แก้วกาแฟเย็นใส่น้ำแข็ง 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0xd97706,
  },
  life_drink_hot_mug: {
    archetype: 'drink_cup',
    subVariant: 'cup_hot_mug',
    labelTh: 'แก้วมัคเซรามิกเครื่องดื่มร้อน 3D',
    primaryColorHex: 0xea580c,
    accentColorHex: 0xfef3c7,
  },
  life_water_bottle: {
    archetype: 'drink_cup',
    subVariant: 'bottle_plastic_water',
    labelTh: 'ขวดน้ำดื่มพลาสติกใส 3D',
    primaryColorHex: 0x38bdf8,
    accentColorHex: 0x1d4ed8,
  },
  life_car_keys_table: {
    archetype: 'keys',
    subVariant: 'keys_car_fob',
    labelTh: 'พวงกุญแจรถและรีโมต 3D',
    primaryColorHex: 0xeab308,
    accentColorHex: 0x1e293b,
    metalness: 0.9,
  },
  life_backpack_shoulder: {
    archetype: 'bag_wallet',
    subVariant: 'bag_backpack',
    labelTh: 'กระเป๋าเป้สะพายหลัง 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0xfbbf24,
  },
  life_tote_bag_cloth: {
    archetype: 'bag_wallet',
    subVariant: 'bag_canvas_tote',
    labelTh: 'กระเป๋าถุงผ้าแคนวาส 3D',
    primaryColorHex: 0xf5f5f4,
    accentColorHex: 0x65a30d,
  },
  life_mints_gum: {
    archetype: 'snack_stationery',
    subVariant: 'snack_mints_box',
    labelTh: 'ตลับลูกอมและหมากฝรั่ง 3D',
    primaryColorHex: 0xec4899,
    accentColorHex: 0xf8fafc,
  },
  life_smart_watch_tracker: {
    archetype: 'watch_bracelet',
    subVariant: 'smart_fitness_band',
    labelTh: 'สมาร์ตวอทช์สายซิลิโคน 3D',
    primaryColorHex: 0x1e293b,
    accentColorHex: 0xd946ef,
  },
  life_wired_earphones: {
    archetype: 'earphones',
    subVariant: 'earphones_wired',
    labelTh: 'หูฟังมีสายคล้องคอ 3D',
    primaryColorHex: 0xf8fafc,
    accentColorHex: 0x9333ea,
  },
  life_tablet_ipad_beside: {
    archetype: 'phone_tablet',
    subVariant: 'tablet_ipad',
    labelTh: 'แท็บเล็ตไอแพดส่วนตัว 3D',
    primaryColorHex: 0x334155,
    accentColorHex: 0x38bdf8,
    metalness: 0.8,
  },
  life_tissues_wipes: {
    archetype: 'mask_grooming',
    subVariant: 'groom_tissue_pack',
    labelTh: 'ห่อกระดาษทิชชู่พกพา 3D',
    primaryColorHex: 0xf8fafc,
    accentColorHex: 0x38bdf8,
  },
  life_glasses_case_table: {
    archetype: 'mask_grooming',
    subVariant: 'groom_glasses_case',
    labelTh: 'กล่องใส่แว่นตาวางบนโต๊ะ 3D',
    primaryColorHex: 0x78350f,
    accentColorHex: 0xfbbf24,
  },
  life_powerbank_plugged: {
    archetype: 'phone_tablet',
    subVariant: 'phone_powerbank',
    labelTh: 'มือถือเสียบพาวเวอร์แบงค์ 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0x1e293b,
  },
  life_ring_accessory_table: {
    archetype: 'ring_earring',
    subVariant: 'finger_ring_nail',
    labelTh: 'แหวนและกำไลถอดวางบนโต๊ะ 3D',
    primaryColorHex: 0xfbbf24,
    accentColorHex: 0xf43f5e,
    metalness: 0.92,
  },
  life_jacket_hanging: {
    archetype: 'shirt',
    subVariant: 'long_sleeve_jacket',
    labelTh: 'เสื้อกันหนาวพาดพนักเก้าอี้ 3D',
    primaryColorHex: 0xea580c,
    accentColorHex: 0x1e293b,
  },
  life_phone_tilted: {
    archetype: 'phone_tablet',
    subVariant: 'phone_tilted_cup',
    labelTh: 'มือถือตั้งพิงแก้วน้ำเอียงข้าง 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0xf8fafc,
  },
  life_caffeine_lover: {
    archetype: 'drink_cup',
    subVariant: 'cup_boba_tea',
    labelTh: 'แก้วชานมไข่มุกและกาแฟสด 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0x3b1f10,
  },
  life_energy_snack: {
    archetype: 'snack_stationery',
    subVariant: 'snack_chips_bag',
    labelTh: 'ซองขนมขบเคี้ยวบนโต๊ะ 3D',
    primaryColorHex: 0xeab308,
    accentColorHex: 0xef4444,
  },
  life_lip_balm: {
    archetype: 'mask_grooming',
    subVariant: 'groom_yadom_lipbalm',
    labelTh: 'หลอดยาดมและลิปมันพกพา 3D',
    primaryColorHex: 0xec4899,
    accentColorHex: 0x10b981,
  },
  life_hand_sanitizer: {
    archetype: 'mask_grooming',
    subVariant: 'groom_sanitizer_spray',
    labelTh: 'ขวดสเปรย์แอลกอฮอล์พกพา 3D',
    primaryColorHex: 0x14b8a6,
    accentColorHex: 0xf8fafc,
  },
  life_carries_jacket: {
    archetype: 'shirt',
    subVariant: 'long_sleeve_jacket',
    labelTh: 'เสื้อคลุมพับวางพาดหน้าตัก 3D',
    primaryColorHex: 0xe11d48,
    accentColorHex: 0xfecdd3,
  },
  life_leather_wallet: {
    archetype: 'bag_wallet',
    subVariant: 'wallet_leather',
    labelTh: 'กระเป๋าสตางค์หนังพับบนโต๊ะ 3D',
    primaryColorHex: 0x451a03,
    accentColorHex: 0xfbbf24,
  },
  life_scratch_paper: {
    archetype: 'snack_stationery',
    subVariant: 'stationery_notepad_pen',
    labelTh: 'สมุดจดโน้ตและปากกาลูกลื่น 3D',
    primaryColorHex: 0x06b6d4,
    accentColorHex: 0xfef9c3,
  },
  life_wireless_earbuds_case: {
    archetype: 'earphones',
    subVariant: 'earbuds_wireless_case',
    labelTh: 'ตลับเคสชาร์จหูฟังไร้สาย 3D',
    primaryColorHex: 0xf8fafc,
    accentColorHex: 0x10b981,
  },
  life_keychain_plush: {
    archetype: 'keys',
    subVariant: 'keys_plush_mascot',
    labelTh: 'พวงกุญแจตุ๊กตาห้อยกระเป๋า 3D',
    primaryColorHex: 0xa855f7,
    accentColorHex: 0xfbbf24,
  },
  life_seated_near_door: {
    archetype: 'table_seating',
    subVariant: 'seat_near_door',
    labelTh: 'ผังที่นั่งใกล้ประตูทางออก 3D',
    primaryColorHex: 0xef4444,
    accentColorHex: 0xfbbf24,
  },
  life_seated_near_host: {
    archetype: 'table_seating',
    subVariant: 'seat_near_host',
    labelTh: 'ผังที่นั่งติดข้างโฮสต์โต๊ะ 3D',
    primaryColorHex: 0xf59e0b,
    accentColorHex: 0x38bdf8,
  },
  life_sticker_phone: {
    archetype: 'phone_tablet',
    subVariant: 'phone_stickers',
    labelTh: 'เคสมือถือติดสติกเกอร์หลายชิ้น 3D',
    primaryColorHex: 0x65a30d,
    accentColorHex: 0xf43f5e,
  },
  life_hydro_flask: {
    archetype: 'drink_cup',
    subVariant: 'flask_stainless_hydro',
    labelTh: 'กระบอกน้ำสแตนเลสเก็บความเย็น 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0xe2e8f0,
    metalness: 0.78,
  },
  life_handheld_fan: {
    archetype: 'mask_grooming',
    subVariant: 'groom_handheld_fan',
    labelTh: 'พัดลมพกพาตั้งโต๊ะ 3D',
    primaryColorHex: 0x06b6d4,
    accentColorHex: 0xf8fafc,
  },
  life_crossbody_bag: {
    archetype: 'bag_wallet',
    subVariant: 'bag_crossbody_sling',
    labelTh: 'กระเป๋าคาดอกสายสะพายเฉียง 3D',
    primaryColorHex: 0x312e81,
    accentColorHex: 0xfbbf24,
  },
  life_charging_cable: {
    archetype: 'phone_tablet',
    subVariant: 'phone_long_cable',
    labelTh: 'มือถือเสียบสายชาร์จยาว 3D',
    primaryColorHex: 0x2563eb,
    accentColorHex: 0xf8fafc,
  },
  life_glasses_cleaning_cloth: {
    archetype: 'mask_grooming',
    subVariant: 'groom_cleaning_cloth',
    labelTh: 'ผ้าเช็ดเลนส์แว่นไมโครไฟเบอร์ 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0x1e293b,
  },
  life_cap_on_table: {
    archetype: 'cap_hat',
    subVariant: 'baseball_cap',
    labelTh: 'หมวกแก๊ปถอดวางบนโต๊ะ 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0xfef3c7,
  },
  life_ring_pop_holder: {
    archetype: 'phone_tablet',
    subVariant: 'phone_griptok',
    labelTh: 'มือถือติดกริปท็อกห่วงจับ 3D',
    primaryColorHex: 0xc026d3,
    accentColorHex: 0xfbbf24,
  },
  life_boba_straw: {
    archetype: 'drink_cup',
    subVariant: 'cup_boba_tea',
    labelTh: 'แก้วน้ำพร้อมหลอดชานมขนาดใหญ่ 3D',
    primaryColorHex: 0x7c3aed,
    accentColorHex: 0xfde047,
  },
  life_left_handed_use: {
    archetype: 'hand_action',
    subVariant: 'phone_in_hand',
    labelTh: 'มือซ้ายถือมือถือและหยิบของ 3D',
    primaryColorHex: 0xec4899,
    accentColorHex: 0x1e293b,
  },
  life_right_handed_use: {
    archetype: 'hand_action',
    subVariant: 'phone_in_hand',
    labelTh: 'มือขวาถือมือถือและหยิบของ 3D',
    primaryColorHex: 0x78716c,
    accentColorHex: 0x1e293b,
  },
  life_watch_left_wrist: {
    archetype: 'watch_bracelet',
    subVariant: 'wrist_watch_analog',
    labelTh: 'นาฬิกาสวมข้อมือข้างซ้าย 3D',
    primaryColorHex: 0x334155,
    accentColorHex: 0x38bdf8,
    metalness: 0.85,
  },
  life_watch_right_wrist: {
    archetype: 'watch_bracelet',
    subVariant: 'wrist_watch_analog',
    labelTh: 'นาฬิกาสวมข้อมือข้างขวา 3D',
    primaryColorHex: 0xea580c,
    accentColorHex: 0xfbbf24,
    metalness: 0.85,
  },

  // ============================================================================
  // 4. AVATAR & VIBE CARDS (50 Cards: ava_*)
  // ============================================================================
  ava_cool_anime: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_anime_hero',
    labelTh: 'โทเคนอวตารลายเส้นอนิเมะ 3D',
    primaryColorHex: 0x9333ea,
    accentColorHex: 0x38bdf8,
  },
  ava_cute_cartoon: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_chibi_mascot',
    labelTh: 'โทเคนอวตารการ์ตูนจิบิน่ารัก 3D',
    primaryColorHex: 0xf472b6,
    accentColorHex: 0xfef08a,
  },
  ava_animal_pet: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_pet_paw',
    labelTh: 'โทเคนอุ้งเท้าสัตว์เลี้ยง 3D',
    primaryColorHex: 0xf59e0b,
    accentColorHex: 0x78350f,
  },
  ava_meme_funny: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_meme_jester',
    labelTh: 'โทเคนอวตารสายมีมขำขัน 3D',
    primaryColorHex: 0xeab308,
    accentColorHex: 0xef4444,
  },
  ava_minimalist_initial: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_letter_monogram',
    labelTh: 'โทเคนตัวอักษรย่อมินิมอล 3D',
    primaryColorHex: 0x334155,
    accentColorHex: 0xf8fafc,
  },
  ava_warm_pastel_bg: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_frame_glow',
    labelTh: 'กรอบอวตารพื้นหลังโทนอุ่น 3D',
    primaryColorHex: 0xf97316,
    accentColorHex: 0xfda4af,
  },
  ava_cool_dark_bg: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_frame_glow',
    labelTh: 'กรอบอวตารพื้นหลังโทนเย็นเข้ม 3D',
    primaryColorHex: 0x312e81,
    accentColorHex: 0x38bdf8,
  },
  ava_playful_neon_bg: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_frame_glow',
    labelTh: 'กรอบอวตารแสงนีออนสะท้อนแสง 3D',
    primaryColorHex: 0x84cc16,
    accentColorHex: 0xec4899,
  },
  ava_earth_natural_bg: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nature_leaf',
    labelTh: 'กรอบอวตารโทนเขียวธรรมชาติ 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0xa7f3d0,
  },
  ava_emoji_decorated_name: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nameplate_tag',
    labelTh: 'ป้ายชื่อผู้เล่นประดับอีโมจิ 3D',
    primaryColorHex: 0xd946ef,
    accentColorHex: 0xfacc15,
  },
  ava_english_formal_name: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nameplate_tag',
    labelTh: 'ป้ายชื่อภาษาอังกฤษล้วน 3D',
    primaryColorHex: 0x2563eb,
    accentColorHex: 0xf8fafc,
  },
  ava_thai_pun_name: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nameplate_tag',
    labelTh: 'ป้ายชื่อภาษาไทยสายมุกฮา 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0xfef08a,
  },
  ava_short_compact_name: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nameplate_tag',
    labelTh: 'ป้ายชื่อสั้นกระชับ 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0x99f6e4,
  },
  ava_long_creative_name: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nameplate_tag',
    labelTh: 'ป้ายชื่อยาวสร้างสรรค์ 3D',
    primaryColorHex: 0xe11d48,
    accentColorHex: 0xfde047,
  },
  ava_instant_ready_tap: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_ready_buzzer',
    labelTh: 'ปุ่มกด Ready สายฟ้าแลบ 3D',
    primaryColorHex: 0x06b6d4,
    accentColorHex: 0xfacc15,
  },
  ava_slow_thoughtful_ready: {
    archetype: 'avatar_badge',
    subVariant: 'timer_hourglass_slow',
    labelTh: 'ปุ่มกด Ready รอจังหวะท้าย 3D',
    primaryColorHex: 0x78716c,
    accentColorHex: 0xfbbf24,
  },
  ava_high_win_rate_elo: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_trophy_elo',
    labelTh: 'ถ้วยรางวัลคะแนน ELO สูง 3D',
    primaryColorHex: 0xfbbf24,
    accentColorHex: 0xef4444,
    metalness: 0.92,
  },
  ava_newcomer_fresh_elo: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_sprout_newbie',
    labelTh: 'ต้นอ่อนผู้เล่นแต้มเริ่มต้น 3D',
    primaryColorHex: 0x84cc16,
    accentColorHex: 0xfef08a,
  },
  ava_active_table_chatter: {
    archetype: 'avatar_badge',
    subVariant: 'voice_megaphone_loud',
    labelTh: 'โทเคนนักพากย์โต้ตอบ GM 3D',
    primaryColorHex: 0x8b5cf6,
    accentColorHex: 0xfbbf24,
  },
  ava_silent_focused_gamer: {
    archetype: 'avatar_badge',
    subVariant: 'expression_zen_calm',
    labelTh: 'โทเคนสายเงียบโฟกัสเกม 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0x7dd3fc,
  },
  ava_friend_badge_seated: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_friend_dual',
    labelTh: 'ตราสัญลักษณ์รายชื่อเพื่อนโฮสต์ 3D',
    primaryColorHex: 0x10b981,
    accentColorHex: 0xfbbf24,
  },
  ava_host_right_hand: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_crown_host',
    labelTh: 'ตรามงกุฎที่นั่งติดโฮสต์ 3D',
    primaryColorHex: 0xf59e0b,
    accentColorHex: 0xef4444,
    metalness: 0.9,
  },
  ava_cat_lover_vibe: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_cat_ears',
    labelTh: 'โทเคนอวตารหูแมวทาสแมว 3D',
    primaryColorHex: 0xf472b6,
    accentColorHex: 0xfbbf24,
  },
  ava_night_owl_gamer: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_moon_night',
    labelTh: 'โทเคนจันทร์เสี้ยวสายเล่นดึก 3D',
    primaryColorHex: 0x312e81,
    accentColorHex: 0xfacc15,
  },
  ava_detective_enthusiast: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_detective_fedora',
    labelTh: 'โทเคนหมวกนักสืบสายลับ 3D',
    primaryColorHex: 0x27272a,
    accentColorHex: 0xd97706,
  },
  ava_coffee_symbol: {
    archetype: 'drink_cup',
    subVariant: 'cup_hot_mug',
    labelTh: 'โทเคนอวตารสายคาเฟ่ของกิน 3D',
    primaryColorHex: 0xd97706,
    accentColorHex: 0xfef3c7,
  },
  ava_pixel_art: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_pixel_arcade',
    labelTh: 'โทเคนพิกเซลอาร์ต 8-บิต 3D',
    primaryColorHex: 0x9333ea,
    accentColorHex: 0x22d3ee,
  },
  ava_gradient_glow: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_frame_glow',
    labelTh: 'วงแหวนอวตารแสงไล่เฉดสี 3D',
    primaryColorHex: 0xd946ef,
    accentColorHex: 0x38bdf8,
  },
  ava_all_caps_name: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nameplate_tag',
    labelTh: 'ป้ายชื่อตัวพิมพ์ใหญ่ ALL CAPS 3D',
    primaryColorHex: 0x1d4ed8,
    accentColorHex: 0xfbbf24,
  },
  ava_lowercase_chill: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nameplate_tag',
    labelTh: 'ป้ายชื่อตัวพิมพ์เล็กมินิมอล 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0xe2e8f0,
  },
  ava_number_suffix: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nameplate_tag',
    labelTh: 'ป้ายชื่อพ่วงตัวเลขท้าย 3D',
    primaryColorHex: 0x0891b2,
    accentColorHex: 0xfacc15,
  },
  ava_music_symbol: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_music_note',
    labelTh: 'โทเคนตัวโน้ตดนตรีเสียงเพลง 3D',
    primaryColorHex: 0x7c3aed,
    accentColorHex: 0xf472b6,
  },
  ava_gamer_tag: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_gamepad_pro',
    labelTh: 'จอยเกมโปรเพลเยอร์อีสปอร์ต 3D',
    primaryColorHex: 0xdc2626,
    accentColorHex: 0x1e293b,
  },
  ava_anime_hero: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_anime_hero',
    labelTh: 'โทเคนฮีโร่สายบู๊โชเน็น 3D',
    primaryColorHex: 0xf97316,
    accentColorHex: 0xfacc15,
  },
  ava_villain_dark: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_villain_horn',
    labelTh: 'โทเคนตัวร้ายสายดาร์กมาดนิ่ง 3D',
    primaryColorHex: 0x1c1917,
    accentColorHex: 0xe11d48,
  },
  ava_sparkle_status: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_sparkle_star',
    labelTh: 'ผลึกดาวประกายวิบวับในชื่อ 3D',
    primaryColorHex: 0xfacc15,
    accentColorHex: 0xfef08a,
    metalness: 0.88,
  },
  ava_heart_symbol: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_heart_crystal',
    labelTh: 'คริสตัลหัวใจประดับชื่อโปรไฟล์ 3D',
    primaryColorHex: 0xec4899,
    accentColorHex: 0xfda4af,
  },
  ava_fire_streak: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_flame_torch',
    labelTh: 'คบเพลิงไฟลุกผู้ชนะต่อเนื่อง 3D',
    primaryColorHex: 0xf43f5e,
    accentColorHex: 0xf59e0b,
  },
  ava_robot_cyborg: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_robot_cyborg',
    labelTh: 'ศีรษะหุ่นยนต์ไซบอร์กไฮเทค 3D',
    primaryColorHex: 0x0284c7,
    accentColorHex: 0x22d3ee,
    metalness: 0.86,
  },
  ava_nature_leaf: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_nature_leaf',
    labelTh: 'โทเคนใบไม้รักษ์ธรรมชาติ 3D',
    primaryColorHex: 0x059669,
    accentColorHex: 0x86efac,
  },
  ava_ghost_spooky: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_spooky_ghost',
    labelTh: 'หุ่นผีน้อยขี้เล่นประจำโปรไฟล์ 3D',
    primaryColorHex: 0xf8fafc,
    accentColorHex: 0x6366f1,
  },
  ava_fast_clicker: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_ready_buzzer',
    labelTh: 'สายฟ้ากดโหวตไวอันดับหนึ่ง 3D',
    primaryColorHex: 0xf59e0b,
    accentColorHex: 0x38bdf8,
  },
  ava_last_second_pick: {
    archetype: 'avatar_badge',
    subVariant: 'timer_hourglass_slow',
    labelTh: 'นาฬิกาทรายกดส่งวินาทีสุดท้าย 3D',
    primaryColorHex: 0x65a30d,
    accentColorHex: 0xfbbf24,
  },
  ava_consistent_avatar: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_letter_monogram',
    labelTh: 'ตราประทับอวตารประจำตัวถาวร 3D',
    primaryColorHex: 0x3f3f46,
    accentColorHex: 0xfbbf24,
  },
  ava_dice_gambler: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_dice_cube',
    labelTh: 'ลูกเต๋าทองคำเซียนบอร์ดเกม 3D',
    primaryColorHex: 0x7c3aed,
    accentColorHex: 0xfbbf24,
  },
  ava_sherlock_hat: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_detective_fedora',
    labelTh: 'หมวกนักสืบและแว่นขยาย 3D',
    primaryColorHex: 0xb45309,
    accentColorHex: 0xfde68a,
  },
  ava_charming_smile: {
    archetype: 'expression_mask',
    subVariant: 'expression_smile',
    labelTh: 'โทเคนรอยยิ้มกว้างเป็นมิตร 3D',
    primaryColorHex: 0xfacc15,
    accentColorHex: 0xf97316,
  },
  ava_zen_meditation: {
    archetype: 'expression_mask',
    subVariant: 'expression_zen_calm',
    labelTh: 'โทเคนสมาธิลุคสงบเซน 3D',
    primaryColorHex: 0x0d9488,
    accentColorHex: 0x99f6e4,
  },
  ava_dramatic_flair: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_drama_masks',
    labelTh: 'หน้ากากโรงละครสร้างจังหวะลุ้น 3D',
    primaryColorHex: 0xc026d3,
    accentColorHex: 0xfbbf24,
  },
  ava_table_veteran: {
    archetype: 'avatar_badge',
    subVariant: 'avatar_brain_master',
    labelTh: 'มงกุฎปราชญ์ผู้เล่นเก๋าเกม 3D',
    primaryColorHex: 0x4338ca,
    accentColorHex: 0xfbbf24,
    metalness: 0.85,
  },
};

/**
 * Resolves any Dying Message card into a deterministic 3D Prop Descriptor.
 * Priority 1: Direct lookup in `CARD_ID_3D_PROP_REGISTRY` (covers all 200 cards 1:1).
 * Priority 2: Safe keyword classification fallback (without loose substring false-positives like "งัด").
 */
export function resolveCard3DPropDescriptor(
  card: DyingMessageEvidenceCard
): Evidence3DPropDescriptor {
  const direct = CARD_ID_3D_PROP_REGISTRY[card.id];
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
