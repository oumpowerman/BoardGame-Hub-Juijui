import { FirestorePlayer, FirestoreRoom } from '../types';

/**
 * Return alive players ordered by randomized undercoverTurnOrderIds
 */
export function getOrderedAlivePlayers(
  allPlayers: FirestorePlayer[],
  turnOrderIds?: string[],
  eliminatedIds: string[] = []
): FirestorePlayer[] {
  const aliveMap = new Map<string, FirestorePlayer>();
  allPlayers.forEach((p) => {
    if (!eliminatedIds.includes(p.id)) {
      aliveMap.set(p.id, p);
    }
  });

  const ordered: FirestorePlayer[] = [];
  if (turnOrderIds && turnOrderIds.length > 0) {
    turnOrderIds.forEach((id) => {
      const found = aliveMap.get(id);
      if (found) {
        ordered.push(found);
        aliveMap.delete(id);
      }
    });
  }

  // Append any remaining alive players not in turnOrderIds
  aliveMap.forEach((p) => ordered.push(p));
  return ordered;
}

/**
 * Generate realistic Thai bot clue based on the secret word or Mr. White bluffing
 */
export function generateBotClueText(word: string, isMrWhite: boolean): string {
  if (isMrWhite) {
    const neutralClues = [
      'เป็นสิ่งที่เราทุกคนต้องเคยพบเจอในชีวิต',
      'มีประโยชน์และคนชอบใช้กันเยอะ',
      'สามารถหาซื้อหรือสัมผัสได้ทั่วไป',
      'มีความสำคัญและสร้างความสุขให้เรา',
      'เกี่ยวข้องกับกิจวัตรประจำวันของหลายๆ คน',
    ];
    return neutralClues[Math.floor(Math.random() * neutralClues.length)];
  }

  const cluesMap: Record<string, string[]> = {
    ชานมไข่มุก: ['เคี้ยวหนุบหนับ สั่งหวานน้อยได้', 'ใส่แก้วพลาสติก มีหลอดขนาดใหญ่'],
    กาแฟเย็น: ['ดื่มตอนเช้าช่วยให้ตื่นสดชื่น', 'มีกลิ่นหอมคั่วบด รสชาติเข้มข้น'],
    หมูกระทะ: ['กลิ่นหอมฟุ้งตอนเย็น ล้อมวงกับเพื่อนๆ', 'มีช่องใส่น้ำซุปและที่ย่างหมู'],
    ชาบู: ['จุ่มเนื้อสไลซ์บางๆ ในน้ำซุปเดือดๆ', 'กินคู่กับน้ำจิ้มพอนสึและงาขาว'],
    ข้าวมันไก่: ['มีไก่ต้มเนื้อนุ่มและน้ำจิ้มเต้าเจี้ยว', 'ข้าวมันหอมกระเทียม มีแตงกวาเคียง'],
    ข้าวหมูกรอบ: ['หนังกรอบฟู ราดน้ำซอสสีแดงเข้มข้น', 'อาหารจานด่วนร้านอาหารตามสั่ง'],
    ส้มตำ: ['ตำในครกดินเผา มีมะละกอสับกรอบๆ', 'รสชาติเปรี้ยวหวานเค็มเผ็ดแซ่บ'],
    ยำวุ้นเส้น: ['เส้นใสนุ่ม คลุกเคล้าหมูสับและกุ้ง', 'รสแซ่บจัดจ้าน โรยขึ้นฉ่ายและถั่ว'],
    พิซซ่า: ['ถาดกลมแบ่งเป็นชิ้นสามเหลี่ยม ชีสเยิ้ม', 'มีขอบกรอบ แป้งหนานุ่มหรือบางกรอบ'],
    แฮมเบอร์เกอร์: ['ประกบด้วยขนมปังสองชิ้น ตรงกลางมีไส้', 'กินคู่กับเฟรนช์ฟรายส์และซอสมะเขือเทศ'],
    แว่นตา: ['มีเลนส์ใสช่วยให้มองภาพชัดเจนขึ้น', 'พับเก็บใส่กล่อง วางไว้ข้างเตียงตอนนอน'],
    แว่นกันแดด: ['เลนส์สีเข้ม ใส่ไปเที่ยวทะเลหรือขับรถ', 'ป้องกันแสงแดดจ้าเข้าตา'],
    แปรงสีฟัน: ['มีขนแปรงเรียวเล็ก ด้ามจับกระชับมือ', 'เปลี่ยนใหม่ทุก 3 เดือน'],
    ยาสีฟัน: ['บีบออกจากหลอด ให้ความรู้สึกเย็นสดชื่น', 'มีฟลูออไรด์ป้องกันฟันผุ'],
    หูฟังบลูทูธ: ['ใส่กระชับกับหู ไม่มีสายเกะกะ', 'มีเคสชาร์จขนาดพกพาได้'],
    ลำโพงพกพา: ['เปิดเสียงดังฟังได้หลายคนพร้อมกัน', 'เชื่อมต่อไร้สาย แบตเตอรี่อึด'],
    พัดลม: ['มีใบพัดหมุนส่ายไปมา ปรับเบอร์ได้', 'เสียบปลั๊กกดสวิตช์ มีลมเย็นเป่าใส่'],
    'เครื่องปรับอากาศ (แอร์)': ['ติดไว้บนผนังห้อง มีรีโมตควบคุม', 'ปล่อยลมเย็นฉ่ำ สบายตัวในวันที่อากาศร้อน'],
    มอเตอร์ไซค์: ['บิดคันเร่ง ซอกแซกบนถนนตอนรถติด', 'ต้องสวมหมวกกันน็อกเพื่อความปลอดภัย'],
    จักรยาน: ['ใช้เท้าออกแรงปั่น มีโซ่และบันได', 'ปั่นออกกำลังกายรับลมตอนเย็น'],
    สุนัข: ['ส่งเสียงเห่า กระดิกหางต้อนรับเจ้าของ', 'เพื่อนผู้ซื่อสัตย์ ชอบวิ่งคาบลูกบอล'],
    แมว: ['ส่งเสียงร้องเหมียวๆ ชอบนอนคลอเคลีย', 'มีขนปุยอุ้งเท้านุ่ม ชอบนอนทั้งวัน'],
    เสือ: ['ลายพาดกลอนสง่างาม คำรามเสียงกึกก้อง', 'นักล่าแห่งป่าดงดิบ ว่องไวและปราดเปรียว'],
    สิงโต: ['เจ้าป่าตัวผู้มีแผงคอสีน้ำตาลหนา', 'อยู่รวมกันเป็นฝูงบนทุ่งหญ้าสะวันนา'],
    โลมา: ['ฉลาดแสนรู้ กระโดดหมุนตัวเหนือน้ำ', 'ใช้คลื่นโซนาร์สื่อสาร เป็นมิตรกับมนุษย์'],
    วาฬ: ['ยักษ์ใหญ่ใจดี พ่นน้ำขึ้นมาจากหลัง', 'ว่ายน้ำอย่างสง่างามในมหาสมุทรลึก'],
    ห้างสรรพสินค้า: ['ติดแอร์เย็นฉ่ำ มีหลายชั้นและบันไดเลื่อน', 'มีโซนร้านอาหาร โรงหนัง และแบรนด์เนม'],
    ตลาดนัดกลางคืน: ['เปิดไฟสว่างตอนค่ำ มีของกินสตรีทฟู้ดเพียบ', 'เดินเบียดคนเยอะ ซื้อของกินเล่นริมทาง'],
    สนามบิน: ['มีรันเวย์ยาว ผู้โดยสารลากกระเป๋าเดินทาง', 'ขึ้นเครื่องบินไปต่างประเทศหรือต่างจังหวัด'],
    โรงภาพยนตร์: ['จอขนาดยักษ์ แอร์หนาว มีป๊อปคอร์นถังใหญ่', 'ก่อนเริ่มหนังต้องปิดเสียงโทรศัพท์'],
    TikTok: ['เลื่อนฟีดดูคลิปสั้นเพลินจนลืมเวลา', 'มีเพลงฮิตและฟิลเตอร์ชาเลนจ์สนุกๆ'],
    YouTube: ['มีคลิปวิดีโอรายการยาวๆ ให้ดูฟรีย้อนหลัง', 'มีปุ่มกด Subscribe และกระดิ่งแจ้งเตือน'],
  };

  const pool = cluesMap[word];
  if (pool && pool.length > 0) {
    return pool[Math.floor(Math.random() * pool.length)];
  }

  return `มีเอกลักษณ์เฉพาะตัวและมักพบในหมวดนี้ (${word.slice(0, 2)}...)`;
}

/**
 * Evaluate Undercover win condition among remaining alive players
 */
export function evaluateUndercoverWinCondition(
  remainingAlive: FirestorePlayer[]
): FirestoreRoom['winnerTeam'] {
  const aliveCivilians = remainingAlive.filter(
    (p) => p.role === 'undercover_civilian'
  );
  const aliveSpies = remainingAlive.filter(
    (p) => p.role === 'undercover_spy'
  );
  const aliveMrWhite = remainingAlive.filter(
    (p) => p.role === 'undercover_mrwhite'
  );

  // Condition A: All Undercovers and Mr. White eliminated -> Civilians win
  if (aliveSpies.length === 0 && aliveMrWhite.length === 0) {
    return 'civilians';
  }

  // Condition B: Undercovers outnumber or equal Civilians (and Mr. White eliminated) -> Undercover wins
  if (aliveSpies.length >= aliveCivilians.length && aliveMrWhite.length === 0) {
    return 'undercover';
  }

  // Condition C: Only 2 players remaining -> Mr. White or Undercover wins if alive
  if (remainingAlive.length <= 2) {
    if (aliveMrWhite.length > 0) {
      return 'mr_white';
    }
    if (aliveSpies.length > 0) {
      return 'undercover';
    }
    return 'civilians';
  }

  return 'in_progress';
}
