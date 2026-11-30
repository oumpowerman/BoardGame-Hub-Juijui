export type GmVoiceGameId =
  | 'dying-message'
  | 'cheese-thief'
  | 'insider'
  | 'avalon'
  | 'undercover'
  | 'detective-club';

export interface GmVoiceClipDefinition {
  clipId: string;
  gameId: GmVoiceGameId;
  text: string;
  stylePrompt?: string;
}

export const GM_VOICE_NAME = 'Kore';

export const GM_VOICE_STYLE_DEFAULT =
  'Warm, clear, engaging, natural Thai female board game master narrator with crisp pronunciation and pleasant tabletop pacing';

export const GM_VOICE_MANIFEST: GmVoiceClipDefinition[] = [
  // ============================================================================
  // 1. DYING MESSAGE (เบาะแสมรณะ) — 11 Clips
  // ============================================================================
  {
    clipId: 'dm_test',
    gameId: 'dying-message',
    text: 'ทดสอบเสียง Game Master เกมเบาะแสมรณะ... ทุกคนหลับตา เตรียมเข้าสู่ค่ำคืนแห่งการสืบสวน',
  },
  {
    clipId: 'dm_role_deal',
    gameId: 'dying-message',
    text: 'แจกบทบาทลับเรียบร้อย กดค้างที่การ์ดในมือถือเพื่อดูบทบาทของตัวเอง แล้ววางมือถือลงเพื่อเตรียมเข้าสู่ยามค่ำคืน',
  },
  {
    clipId: 'dm_night_kill',
    gameId: 'dying-message',
    text: 'ค่ำคืนแห่งคดีฆาตกรรมเริ่มต้นขึ้น ขอให้ทุกคนหลับตา ฆาตกรเงามืดโปรดเลือกเหยื่อหนึ่งคนบนหน้าจอ',
  },
  {
    clipId: 'dm_victim_clue',
    gameId: 'dying-message',
    text: 'ผู้ตายโปรดเลือกการ์ดเบาะแสมรณะจริงหนึ่งใบที่สื่อถึงตัวฆาตกร และฆาตกรโปรดเลือกการ์ดเบาะแสปลอมสองใบเพื่อตบตาชาวบ้าน',
  },
  {
    clipId: 'dm_special_roles',
    gameId: 'dying-message',
    text: 'ถึงเวลาของตำรวจสายสืบ โปรดเลือกส่องผู้ต้องสงสัยหนึ่งคนบนหน้าจอมือถือ',
  },
  {
    clipId: 'dm_day_doctor_skill',
    gameId: 'dying-message',
    text: 'หมอชันสูตรได้ใช้ความสามารถพิเศษ ตัดการ์ดเบาะแสปลอมบนกระดานออกไปหนึ่งใบแล้ว!',
  },
  {
    clipId: 'dm_day_discussion',
    gameId: 'dying-message',
    text: 'เช้าวันใหม่มาถึงแล้ว ทุกคนลืมตาและเงยหน้าดูการ์ดเบาะแสมรณะทั้งสามใบบนกระดานกลาง ห้ามผู้ตายพูดใบ้เพิ่มเติม เริ่มการสืบสวนได้!',
  },
  {
    clipId: 'dm_voting',
    gameId: 'dying-message',
    text: 'หมดเวลาสืบสวน ถึงเวลาชี้ตัวฆาตกร! นับสาม สอง หนึ่ง ชี้ตัวผู้ต้องสงสัยพร้อมกัน หรือกดโหวตยืนยันได้เลย',
  },
  {
    clipId: 'dm_round_verdict',
    gameId: 'dying-message',
    text: 'แต่น่าเสียดายที่ผู้ถูกโหวตไม่ใช่ฆาตกรตัวจริง! คดีจึงต้องดำเนินต่อไปในคืนถัดไป',
  },
  {
    clipId: 'dm_gameover_good',
    gameId: 'dying-message',
    text: 'ขอแสดงความยินดีด้วย! ชาวบ้านและสายสืบจับตัวฆาตกรได้สำเร็จ ฝ่ายคนดีเป็นฝ่ายชนะ!',
  },
  {
    clipId: 'dm_gameover_evil',
    gameId: 'dying-message',
    text: 'คดีปิดไม่ลง! ฆาตกรสามารถตบตาชาวบ้านได้สำเร็จ ฝ่ายฆาตกรเป็นฝ่ายชนะ!',
  },

  // ============================================================================
  // 2. CHEESE THIEF (หนูขโมยชีส) — 17 Clips
  // ============================================================================
  {
    clipId: 'ct_test',
    gameId: 'cheese-thief',
    text: 'ทดสอบเสียง Game Master... หนูตีหนึ่ง ลืมตา... หนูตีหนึ่ง หลับตา',
  },
  {
    clipId: 'ct_night_begins',
    gameId: 'cheese-thief',
    text: 'ทุกคนหลับตา และเอามือวางบนโต๊ะ... คืนนี้ชีสจะถูกขโมยหรือไม่',
  },
  {
    clipId: 'ct_wake_1',
    gameId: 'cheese-thief',
    text: 'หนูตีหนึ่ง ลืมตา... ตรวจดูรอบตัวหรือส่องถ้วยเต๋า',
  },
  {
    clipId: 'ct_wake_2',
    gameId: 'cheese-thief',
    text: 'หนูตีสอง ลืมตา... ตรวจดูรอบตัวหรือส่องถ้วยเต๋า',
  },
  {
    clipId: 'ct_wake_3',
    gameId: 'cheese-thief',
    text: 'หนูตีสาม ลืมตา... ตรวจดูรอบตัวหรือส่องถ้วยเต๋า',
  },
  {
    clipId: 'ct_wake_4',
    gameId: 'cheese-thief',
    text: 'หนูตีสี่ ลืมตา... ตรวจดูรอบตัวหรือส่องถ้วยเต๋า',
  },
  {
    clipId: 'ct_wake_5',
    gameId: 'cheese-thief',
    text: 'หนูตีห้า ลืมตา... ตรวจดูรอบตัวหรือส่องถ้วยเต๋า',
  },
  {
    clipId: 'ct_wake_6',
    gameId: 'cheese-thief',
    text: 'หนูตีหก ลืมตา... ตรวจดูรอบตัวหรือส่องถ้วยเต๋า',
  },
  {
    clipId: 'ct_sleep_1',
    gameId: 'cheese-thief',
    text: 'หนูตีหนึ่ง หลับตา',
  },
  {
    clipId: 'ct_sleep_2',
    gameId: 'cheese-thief',
    text: 'หนูตีสอง หลับตา',
  },
  {
    clipId: 'ct_sleep_3',
    gameId: 'cheese-thief',
    text: 'หนูตีสาม หลับตา',
  },
  {
    clipId: 'ct_sleep_4',
    gameId: 'cheese-thief',
    text: 'หนูตีสี่ หลับตา',
  },
  {
    clipId: 'ct_sleep_5',
    gameId: 'cheese-thief',
    text: 'หนูตีห้า หลับตา',
  },
  {
    clipId: 'ct_sleep_6',
    gameId: 'cheese-thief',
    text: 'หนูตีหก หลับตา',
  },
  {
    clipId: 'ct_follower_select',
    gameId: 'cheese-thief',
    text: 'จอมโจรชีส ลืมตาขึ้นมาแตะเลือกลูกน้อง... จอมโจรชีส หลับตา',
  },
  {
    clipId: 'ct_followers_meet',
    gameId: 'cheese-thief',
    text: 'ลูกน้องทั้งสองคน ลืมตาขึ้นมารู้จักกัน... ลูกน้อง หลับตา',
  },
  {
    clipId: 'ct_morning_wake',
    gameId: 'cheese-thief',
    text: 'ทุกคนลืมตา ตอนนี้เช้าแล้ว! ชีสก้อนทองกลางโต๊ะหายไปแล้ว! เริ่มการถกเถียงและจับตัวคนร้ายได้',
  },

  // ============================================================================
  // 3. INSIDER (จอมบงการคำใบ้) — 9 Clips
  // ============================================================================
  {
    clipId: 'ins_test',
    gameId: 'insider',
    text: 'ทดสอบเสียง Game Master เกมอินไซเดอร์... จอมบงการ อินไซเดอร์ ลืมตาดูคำศัพท์ลับ... อินไซเดอร์ หลับตา',
  },
  {
    clipId: 'ins_master_check',
    gameId: 'insider',
    text: 'ทุกคนหลับตา... มาสเตอร์ลืมตาตรวจสอบคำศัพท์ลับบนหน้าจอ แล้วกดยืนยันเมื่อพร้อม',
  },
  {
    clipId: 'ins_master_close',
    gameId: 'insider',
    text: 'มาสเตอร์ หลับตา',
  },
  {
    clipId: 'ins_insider_wake',
    gameId: 'insider',
    text: 'จอมบงการ อินไซเดอร์ ลืมตาขึ้นมาดูคำศัพท์ลับบนหน้าจอ',
  },
  {
    clipId: 'ins_insider_close',
    gameId: 'insider',
    text: 'อินไซเดอร์ หลับตา',
  },
  {
    clipId: 'ins_quiz_start',
    gameId: 'insider',
    text: 'ทุกคนลืมตา! เริ่มตั้งคำถาม ใช่ หรือ ไม่ใช่ กับมาสเตอร์ เพื่อทายคำศัพท์ลับให้ทันเวลาได้เลย',
  },
  {
    clipId: 'ins_word_guessed',
    gameId: 'insider',
    text: 'มีผู้เล่นทายคำศัพท์ถูกต้องแล้ว! พลิกกลับนาฬิกาทราย เริ่มถกเถียงและโหวตขั้นที่หนึ่งว่า ผู้ที่ทายคำถูก ใช่ อินไซเดอร์ หรือไม่',
  },
  {
    clipId: 'ins_general_vote',
    gameId: 'insider',
    text: 'เสียงข้างมากเชื่อว่าคนทายถูกเป็นพลเมืองดี! เข้าสู่การโหวตขั้นที่สอง ชี้ตัวผู้เล่นที่คุณสงสัยว่าเป็น อินไซเดอร์ ตัวจริง',
  },
  {
    clipId: 'ins_timeout_loss',
    gameId: 'insider',
    text: 'หมดเวลาทายคำศัพท์! ไม่มีใครทายคำลับทันเวลา ทุกคนพ่ายแพ้ร่วมกันในรอบนี้',
  },

  // ============================================================================
  // 4. AVALON (ศึกอัศวินโต๊ะกลม) — 12 Clips
  // ============================================================================
  {
    clipId: 'av_test',
    gameId: 'avalon',
    text: 'ทดสอบเสียงผู้ดำเนินเกม ศึกอัศวินโต๊ะกลม อวาลอน... เมอร์ลิน ลืมตาดูคนร้าย... เมอร์ลิน หลับตา',
  },
  {
    clipId: 'av_role_deal',
    gameId: 'avalon',
    text: 'แจกการ์ดบทบาทอัศวินโต๊ะกลมเรียบร้อยแล้ว... กรุณาแตะเปิดดูการ์ดบทบาทและนิมิตความลับบนหน้าจอของท่าน',
  },
  {
    clipId: 'av_night_script',
    gameId: 'avalon',
    text: 'ทุกคนหลับตา และกำมือวางไว้ข้างหน้า... สมุนของมอร์เดรด ลืมตาขึ้นมามองหน้าพวกเดียวกัน... สมุนมอร์เดรด หลับตา และชูนิ้วโป้งขึ้น... เมอร์ลิน ลืมตาดูคนร้ายที่ชูนิ้วโป้งอยู่... เมอร์ลิน หลับตา และทุกคนเก็บนิ้วโป้งลง... เพอร์ซิวาล ลืมตาดูเมอร์ลินและมอร์กาน่า... เพอร์ซิวาล หลับตา... ทุกคนลืมตาได้ เริ่มภารกิจอัศวินโต๊ะกลม!',
  },
  {
    clipId: 'av_team_select',
    gameId: 'avalon',
    text: 'เข้าสู่ขั้นตอนจัดทีมภารกิจ ขอให้หัวหน้าทีมเลือกอัศวินเพื่อออกทำภารกิจ',
  },
  {
    clipId: 'av_team_vote',
    gameId: 'avalon',
    text: 'หัวหน้าทีมเสนอรายชื่อครบแล้ว... ขอให้อัศวินทุกคนลงมติว่า อนุมัติ หรือ คัดค้าน ทีมภารกิจนี้',
  },
  {
    clipId: 'av_quest_vote',
    gameId: 'avalon',
    text: 'เสียงข้างมากอนุมัติทีม! ขอให้อัศวินในทีมภารกิจ กดเลือกส่งผลภารกิจ สำเร็จ หรือ ล้มเหลว อย่างเป็นความลับ',
  },
  {
    clipId: 'av_quest_pass',
    gameId: 'avalon',
    text: 'ผลการตัดสินภารกิจ... ภารกิจสำเร็จ! ฝ่ายความดีได้คะแนนภารกิจนี้',
  },
  {
    clipId: 'av_quest_fail',
    gameId: 'avalon',
    text: 'ผลการตัดสินภารกิจ... ภารกิจล้มเหลว! ฝ่ายความชั่วได้คะแนนภารกิจนี้',
  },
  {
    clipId: 'av_assassination',
    gameId: 'avalon',
    text: 'ฝ่ายอัศวินทำภารกิจสำเร็จครบสามครั้ง! แต่มือสังหารได้รับโอกาสสุดท้ายในการเปิดเผยตัวและชี้เป้าสังหาร เมอร์ลิน',
  },
  {
    clipId: 'av_gameover_good',
    gameId: 'avalon',
    text: 'จบเกม! มือสังหารทายตัวเมอร์ลินผิด ฝ่ายอัศวินแห่งความดีได้รับชัยชนะอย่างสมบูรณ์!',
  },
  {
    clipId: 'av_gameover_evil_assassin',
    gameId: 'avalon',
    text: 'จบเกม! มือสังหารลอบสังหารเมอร์ลินได้ถูกต้อง ฝ่ายสมุนมอร์เดรดพลิกกลับมาชนะ!',
  },
  {
    clipId: 'av_gameover_evil_quests',
    gameId: 'avalon',
    text: 'จบเกม! ภารกิจล้มเหลวครบสามครั้ง ฝ่ายสมุนมอร์เดรดแห่งความมืดเป็นฝ่ายชนะ!',
  },

  // ============================================================================
  // 5. UNDERCOVER (สายลับสลับคำ) — 9 Clips
  // ============================================================================
  {
    clipId: 'uc_test',
    gameId: 'undercover',
    text: 'ทดสอบเสียง Game Master เกมสายลับสลับคำ... ถึงตาคุณพูดบอกคำใบ้หนึ่งประโยค แล้วร่วมกันโหวตหาตัวสายลับ',
  },
  {
    clipId: 'uc_deal',
    gameId: 'undercover',
    text: 'เริ่มเกมสายลับสลับคำ... กรุณาแตะเปิดดูคำลับของตัวเอง แล้วกดซ่อนการ์ดเมื่อจำได้แล้ว',
  },
  {
    clipId: 'uc_speaker_turn',
    gameId: 'undercover',
    text: 'ถึงตาผู้เล่นคนต่อไป พูดบอกคำใบ้หนึ่งประโยค',
  },
  {
    clipId: 'uc_vote_phase',
    gameId: 'undercover',
    text: 'ทุกคนบอกคำใบ้ครบรอบแล้ว! เริ่มถกเถียงและกดโหวตผู้เล่นที่คุณสงสัยว่าเป็นสายลับ หรือ มิสเตอร์ไวท์',
  },
  {
    clipId: 'uc_round_verdict',
    gameId: 'undercover',
    text: 'ประกาศผลการโหวตประจำรอบ... แต่เกมยังไม่จบ เตรียมเข้าสู่การใบ้คำรอบถัดไป',
  },
  {
    clipId: 'uc_mrwhite_chance',
    gameId: 'undercover',
    text: 'ผู้ที่ถูกโหวตออกคือ มิสเตอร์ไวท์! มิสเตอร์ไวท์ได้รับโอกาสสุดท้ายในการพิมพ์ทายคำลับของพลเมืองเพื่อขโมยชัยชนะ',
  },
  {
    clipId: 'uc_gameover_civilians',
    gameId: 'undercover',
    text: 'จบเกม! ฝ่ายพลเมืองดีเป็นฝ่ายชนะ!',
  },
  {
    clipId: 'uc_gameover_mrwhite',
    gameId: 'undercover',
    text: 'จบเกม! มิสเตอร์ไวท์ทายคำลับถูกต้อง และขโมยชัยชนะไปครอง!',
  },
  {
    clipId: 'uc_gameover_spy',
    gameId: 'undercover',
    text: 'จบเกม! ฝ่ายสายลับแฝงตัวสำเร็จและเป็นฝ่ายชนะ!',
  },

  // ============================================================================
  // 6. DETECTIVE CLUB (ชมรมนักสืบ) — 10 Clips
  // ============================================================================
  {
    clipId: 'dc_test',
    gameId: 'detective-club',
    text: 'ทดสอบเสียง Game Master ชมรมนักสืบ... แอบดูสมุดโน้ตในมือถือ แล้ววางไพ่รูปภาพจริงหงายบนโต๊ะหน้าตัวเอง',
  },
  {
    clipId: 'dc_word_entry',
    gameId: 'detective-club',
    text: 'เริ่มรอบสืบสวน... ขอให้ผู้ตั้งโจทย์ดูไพ่รูปภาพจริงในมือ วางไพ่ใบแรกหงายไว้กลางโต๊ะ แล้วพิมพ์คำศัพท์ลับลงในสมุดโน้ตบนหน้าจอ',
  },
  {
    clipId: 'dc_card_round_1',
    gameId: 'detective-club',
    text: 'แจกสมุดโน้ตดิจิทัลเรียบร้อย! กรุณาแอบเปิดดูสมุดโน้ตบนมือถือของตัวเอง แล้วเริ่มวางไพ่รูปภาพจริงใบที่หนึ่งหงายบนโต๊ะหน้าตัวเอง',
  },
  {
    clipId: 'dc_card_round_2',
    gameId: 'detective-club',
    text: 'เข้าสู่รอบวางไพ่รูปภาพจริงใบที่สองบนโต๊ะ... เริ่มจากผู้ตั้งโจทย์ เลือกวางไพ่ใบที่สองหงายไว้คู่กับใบแรกบนโต๊ะ',
  },
  {
    clipId: 'dc_player_card_turn',
    gameId: 'detective-club',
    text: 'ตาต่อไป เชิญวางไพ่รูปภาพจริงหงายบนโต๊ะหน้าตัวเอง แล้วกดยืนยันในมือถือ',
  },
  {
    clipId: 'dc_discussion',
    gameId: 'detective-club',
    text: 'ทุกคนวางไพ่บนโต๊ะครบสองใบแล้ว! ขอเชิญผู้ตั้งโจทย์ชี้ไพ่จริงสองใบบนโต๊ะแล้วเล่าเหตุผลเป็นคนแรก',
  },
  {
    clipId: 'dc_speaker_turn',
    gameId: 'detective-club',
    text: 'เชิญผู้เล่นคนถัดไป ชี้ไพ่รูปภาพจริงสองใบหน้าตัวเอง แล้วอธิบายว่าเชื่อมโยงกับคำศัพท์ลับอย่างไร',
  },
  {
    clipId: 'dc_voting',
    gameId: 'detective-club',
    text: 'ครบทุกคนแล้ว! ดูไพ่จริงบนโต๊ะประกอบการตัดสินใจ แล้วกดโหวตในมือถือของคุณว่า ใครคือผู้สมรู้ร่วมคิดที่แอบเนียนวางไพ่โดยไม่รู้คำลับ',
  },
  {
    clipId: 'dc_scoring_caught',
    gameId: 'detective-club',
    text: 'สรุปผลการโหวต! เหล่านักสืบจับตัวผู้สมรู้ร่วมคิดได้สำเร็จ! ก่อนเริ่มรอบต่อไป อย่าลืมเก็บไพ่สองใบบนโต๊ะทิ้ง และจั่วไพ่จริงเพิ่มให้ครบหกใบในมือ',
  },
  {
    clipId: 'dc_scoring_escaped',
    gameId: 'detective-club',
    text: 'สรุปผลการโหวต! ผู้สมรู้ร่วมคิดตบตาเหล่านักสืบและรอดพ้นไปได้! ก่อนเริ่มรอบต่อไป อย่าลืมเก็บไพ่สองใบบนโต๊ะทิ้ง และจั่วไพ่จริงเพิ่มให้ครบหกใบในมือ',
  },
];

export const GM_VOICE_BY_CLIP_ID: Record<string, GmVoiceClipDefinition> =
  Object.fromEntries(GM_VOICE_MANIFEST.map((c) => [c.clipId, c]));

export const GM_VOICE_BY_EXACT_TEXT: Record<string, GmVoiceClipDefinition> =
  Object.fromEntries(GM_VOICE_MANIFEST.map((c) => [c.text.trim(), c]));

export function getGmVoiceAudioUrl(clipId: string): string {
  return `/audio/gm/${clipId}.wav`;
}
