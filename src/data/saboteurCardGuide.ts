import {
  SabActionCardDef,
  SabCardDef,
  SabDirection,
  SabPathCardDef,
  getSabCardDef,
  getSabToolLabel,
} from './saboteurCards';

export interface SabCardGuideInfo {
  cardId: string;
  def: SabCardDef;
  categoryLabel: string;
  targetSummary: string;
  accentBorder: string;
  accentTitle: string;
  howToUseTh: string;
  targetConditionTh: string;
  caveatTh: string;
}

const DIR_TH_LABELS: Record<SabDirection, string> = {
  N: 'บน',
  E: 'ขวา',
  S: 'ล่าง',
  W: 'ซ้าย',
};

function formatOpenDirs(dirs: SabDirection[]): string {
  if (dirs.length === 4) return 'เปิดครบ 4 ทิศ (บน·ขวา·ล่าง·ซ้าย)';
  return `เปิด ${dirs.length} ทิศ (${dirs.map((d) => DIR_TH_LABELS[d]).join('·')})`;
}

function buildActionGuide(
  cardId: string,
  def: SabActionCardDef
): SabCardGuideInfo {
  const toolNames = (def.tools || []).map(getSabToolLabel);

  switch (def.actionType) {
    case 'break_tool': {
      const toolLabel = toolNames[0] || 'อุปกรณ์';
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน',
        targetSummary: `เป้าหมาย: ผู้เล่นอื่น · พัง${toolLabel}`,
        accentBorder: 'border-rose-500/60',
        accentTitle: 'text-rose-300',
        howToUseTh: `เลือกผู้เล่นอื่น 1 คนเพื่อทำลาย${toolLabel}ของเขา เป้าหมายจะไม่สามารถวางการ์ดอุโมงค์ใดๆ ได้จนกว่าจะซ่อมเสร็จ`,
        targetConditionTh: `ใช้ได้เฉพาะผู้เล่นอื่นที่${toolLabel}ยังไม่พังอยู่ก่อนหน้า (ไม่สามารถซ้อนอุปกรณ์พังชนิดเดิมซ้ำได้)`,
        caveatTh: `ผู้ที่อุปกรณ์พังยังสามารถใช้การ์ดแอ็กชันหรือทิ้งไพ่ได้ตามปกติ และใน Saboteur 2 สามารถยอมทิ้งไพ่ 2 ใบในเทิร์นเพื่อซ่อมอุปกรณ์ตัวเองได้ 1 ชิ้น`,
      };
    }

    case 'fix_tool': {
      const isDual = toolNames.length > 1;
      const joined = toolNames.join(' หรือ ');
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน',
        targetSummary: isDual
          ? `เป้าหมาย: ใครก็ได้ · ซ่อมได้ 2 แบบ`
          : `เป้าหมาย: ใครก็ได้ · ซ่อม${joined}`,
        accentBorder: 'border-emerald-500/60',
        accentTitle: 'text-emerald-300',
        howToUseTh: isDual
          ? `เลือกซ่อม${joined}ให้ตัวเองหรือเพื่อนร่วมโต๊ะ 1 ชิ้น เพื่อให้กลับมาวางอุโมงค์ได้ตามปกติ`
          : `ซ่อม${joined}ที่พังอยู่ให้ตัวเองหรือเพื่อนร่วมโต๊ะ 1 คนทันที`,
        targetConditionTh: `เป้าหมายต้องมี${joined}ที่กำลังพังอยู่จึงจะใช้การ์ดนี้ได้ หากมีการ์ดซ่อมคู่และเป้าหมายพังทั้ง 2 ชิ้น ให้เลือกซ่อมได้เพียง 1 ชิ้น`,
        caveatTh: `การ์ดซ่อมอุปกรณ์ไม่สามารถใช้ปลดกรงขังได้ หากเป้าหมายติดกรงขังอยู่ต้องใช้การ์ด "ปลดปล่อยจากกรง" แยกต่างหาก`,
      };
    }

    case 'map':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน',
        targetSummary: 'เป้าหมาย: การ์ดเป้าหมาย (?) · เห็นเฉพาะคุณ',
        accentBorder: 'border-amber-400/70',
        accentTitle: 'text-amber-300',
        howToUseTh:
          'แตะเลือกการ์ดเป้าหมายที่ยังคว่ำอยู่ 1 ใน 3 ใบ (บน·กลาง·ล่าง) เพื่อแอบดูว่าเป็นขุมทองคำหรือก้อนหินเปล่า',
        targetConditionTh:
          'ใช้ได้เฉพาะการ์ดเป้าหมายที่ยังไม่ถูกขุดเปิดเผยบนกระดาน ผลลัพธ์จะแสดงบนจอมือถือของคุณเท่านั้น (ไม่โชว์บนจอกลาง iPad)',
        caveatTh:
          'ระบบจะจดจำสัญลักษณ์ที่แอบส่องไว้บนแผนที่มือถือของคุณตลอดทั้งรอบ คุณสามารถเลือกบอกความจริงหรือบลัฟเพื่อนบนโต๊ะได้ตามบทบาท',
      };

    case 'rockfall':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน',
        targetSummary: 'เป้าหมาย: ช่องอุโมงค์บนกระดาน',
        accentBorder: 'border-orange-500/70',
        accentTitle: 'text-orange-300',
        howToUseTh:
          'แตะเลือกการ์ดอุโมงค์ที่วางอยู่บนกระดาน 1 ใบเพื่อระเบิดทิ้งออกจากเหมือง เปิดช่องว่างให้วางอุโมงค์ใหม่แทนที่ได้',
        targetConditionTh:
          'ทำลายได้ทุกช่องอุโมงค์ที่วางไปแล้ว ยกเว้นจุดเริ่มบันไดเหมือง (0,2) และการ์ดเป้าหมายทั้ง 3 ใบ',
        caveatTh:
          'ใช้แก้ทางตัน ประตูสีของฝ่ายตรงข้าม หรือทำลายอุโมงค์คริสตัลเพื่อตัดคะแนนนักธรณีวิทยา (Geologist) ได้ด้วย',
      };

    case 'jail':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน Saboteur 2',
        targetSummary: 'เป้าหมาย: ผู้เล่นอื่น · ตัดสิทธิ์รับทอง',
        accentBorder: 'border-rose-500/70',
        accentTitle: 'text-rose-300',
        howToUseTh:
          'จับผู้เล่นอื่น 1 คนขังกรงทันที ผู้ติดกรงจะไม่สามารถวางการ์ดอุโมงค์ได้จนกว่าจะถูกปลดปล่อย',
        targetConditionTh:
          'ใช้ได้กับผู้เล่นอื่นที่ยังไม่ได้ติดกรงขังอยู่ ณ ขณะนั้น',
        caveatTh:
          'ข้อควรระวังสำคัญ: หากจบรอบแล้วยังติดกรงอยู่ จะไม่ได้รับก้อนทองเลยแม้ทีมตัวเองจะชนะ และไม่สามารถใช้สิทธิ์การ์ดลอบขโมยทองได้ด้วย!',
      };

    case 'free_jail':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน Saboteur 2',
        targetSummary: 'เป้าหมาย: ใครก็ได้ที่ติดกรง',
        accentBorder: 'border-cyan-400/70',
        accentTitle: 'text-cyan-300',
        howToUseTh:
          'ปลดปล่อยตัวเองหรือผู้เล่นคนอื่นที่กำลังติดกรงขังอยู่ออกเป็นอิสระทันที',
        targetConditionTh:
          'ใช้ได้เฉพาะกับผู้เล่นที่มีสถานะติดกรงขังอยู่ในขณะนั้นเท่านั้น',
        caveatTh:
          'การปลดกรงจะไม่ซ่อมอุปกรณ์ที่พังอยู่ หากผู้เล่นคนนั้นอุปกรณ์พังร่วมด้วย ต้องซ่อมอุปกรณ์ก่อนจึงจะวางอุโมงค์ได้',
      };

    case 'inspect':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน Saboteur 2',
        targetSummary: 'เป้าหมาย: ผู้เล่นอื่น · เห็นเฉพาะคุณ',
        accentBorder: 'border-indigo-400/70',
        accentTitle: 'text-indigo-300',
        howToUseTh:
          'เลือกผู้เล่นอื่น 1 คนเพื่อแอบดูบทบาทลับของเขาแบบส่วนตัวบนหน้าจอมือถือของคุณ',
        targetConditionTh:
          'เลือกผู้เล่นอื่นในโต๊ะคนใดก็ได้ บันทึกการส่องจะถูกเก็บไว้ให้ดูซ้ำเมื่อคุณกดค้างปุ่มแอบดูบทบาทลับ',
        caveatTh:
          'ระวังการ์ด "สลับหมวกเปลี่ยนบท"! หากเป้าหมายถูกสลับหมวกภายหลัง บทบาทจริงของเขาจะเปลี่ยนไปจากที่เคยส่องไว้',
      };

    case 'swap_hats':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน Saboteur 2',
        targetSummary: 'เป้าหมาย: ใครก็ได้ (รวมตัวเอง)',
        accentBorder: 'border-fuchsia-400/70',
        accentTitle: 'text-fuchsia-300',
        howToUseTh:
          'บังคับเปลี่ยนบทบาทลับของเป้าหมาย 1 คน (เลือกตัวเองหรือคนอื่นก็ได้) โดยสุ่มสลับกับกองบทบาทสำรองที่ยังไม่ได้แจก',
        targetConditionTh:
          'ต้องมีไพ่บทบาทสำรองเหลือในกอง (ระบบจัดเผื่อไว้ทุกเกม) หากเปลี่ยนให้ตัวเองระบบจะเปิดเผยบทใหม่ให้เห็นทันที',
        caveatTh:
          'หากใช้กับผู้เล่นอื่น คุณจะไม่รู้ว่าเขาได้บทใหม่เป็นอะไร ส่วนเป้าหมายสามารถกดค้างดูบทบาทลับของตัวเองเพื่อเช็กฝ่ายใหม่ได้ทันที',
      };

    case 'swap_hands':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน Saboteur 2',
        targetSummary: 'เป้าหมาย: ผู้เล่นอื่น · แลกไพ่ทั้งมือ',
        accentBorder: 'border-violet-400/70',
        accentTitle: 'text-violet-300',
        howToUseTh:
          'แลกไพ่บนมือทั้งหมดที่เหลืออยู่ของคุณกับไพ่บนมือทั้งหมดของผู้เล่นอื่น 1 คนทันที',
        targetConditionTh:
          'เลือกผู้เล่นอื่น 1 คนในโต๊ะ ใช้สลับมือได้แม้จำนวนไพ่ของทั้งสองฝ่ายไม่เท่ากัน',
        caveatTh:
          'ตามกติกา Saboteur 2 หลังใช้การ์ดนี้ คุณจะไม่ได้จั่วเพิ่มจากกอง แต่ผู้เล่นเป้าหมายที่ถูกสลับมือจะได้จั่วชดเชยจากกอง 1 ใบ (หากยังมีไพ่ในกอง)',
      };

    case 'theft':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน Saboteur 2',
        targetSummary: 'เป้าหมาย: วางไว้หน้าตัวเอง',
        accentBorder: 'border-amber-500/80',
        accentTitle: 'text-amber-300',
        howToUseTh:
          'วางการ์ดนี้หงายไว้หน้าตัวเอง เมื่อจบรอบและแบ่งทองเสร็จ คุณจะได้สิทธิ์เลือกขโมยก้อนทอง 1 ก้อนจากผู้เล่นคนอื่นที่มีทอง',
        targetConditionTh:
          'วางได้คนละ 1 ใบ (ไม่สามารถวางซ้อนถ้ามีอยู่หน้าตัวเองแล้ว)',
        caveatTh:
          'สามารถถูกทำลายทิ้งได้ด้วยการ์ด "มือห่างๆ ทองข้า!" และหากคุณติดกรงขังตอนจบรอบ สิทธิ์ขโมยทองจะถูกยกเลิกทันที',
      };

    case 'hands_off':
      return {
        cardId,
        def,
        categoryLabel: 'การ์ดแอ็กชัน Saboteur 2',
        targetSummary: 'เป้าหมาย: ผู้เล่นอื่นที่มีการ์ดขโมย',
        accentBorder: 'border-cyan-500/70',
        accentTitle: 'text-cyan-300',
        howToUseTh:
          'ทำลายการ์ด "ลอบขโมยทอง" ที่วางเปิดอยู่หน้าผู้เล่นอื่น 1 คนทิ้งทันที เพื่อปกป้องก้อนทองของทุกคนตอนจบรอบ',
        targetConditionTh:
          'ใช้ได้เฉพาะกับผู้เล่นอื่นที่มีการ์ดลอบขโมยทองวางอยู่หน้าตัวเองเท่านั้น',
        caveatTh:
          'หากยังไม่มีใครวางการ์ดลอบขโมยทอง คุณสามารถเก็บไว้แก้ทางช่วงท้ายรอบ หรือทิ้งเพื่อจั่วไพ่ใหม่ได้',
      };
  }
}

function buildPathGuide(cardId: string, def: SabPathCardDef): SabCardGuideInfo {
  const dirsSummary = formatOpenDirs(def.openDirs);

  if (def.doorTeam === 'blue' || def.doorTeam === 'green') {
    const isBlue = def.doorTeam === 'blue';
    const teamName = isBlue ? 'ทีมน้ำเงิน' : 'ทีมเขียว';
    const blockedTeam = isBlue ? 'ทีมเขียว' : 'ทีมน้ำเงิน';
    return {
      cardId,
      def,
      categoryLabel: 'การ์ดอุโมงค์พิเศษ Saboteur 2',
      targetSummary: `${dirsSummary} · ประตู${teamName}`,
      accentBorder: isBlue ? 'border-blue-500/70' : 'border-emerald-500/70',
      accentTitle: isBlue ? 'text-blue-300' : 'text-emerald-300',
      howToUseTh: `วางเชื่อมต่ออุโมงค์บนกระดาน (หมุน 180° ได้) เพื่อเปิดเส้นทางให้${teamName}ผ่านได้ แต่ปิดกั้นไม่ให้${blockedTeam}เดินผ่านประตูนี้ไปถึงขุมทอง`,
      targetConditionTh:
        'ต้องวางต่อจากเส้นทางที่เชื่อมถึงจุดเริ่มและทิศทางขอบทั้ง 4 ด้านต้องเข้ากับช่องรอบข้าง ไม่สามารถวางได้หากติดกรงหรืออุปกรณ์พัง',
      caveatTh: `เมื่อขุดถึงขุมทอง ระบบจะตรวจเส้นทางแยกตามสีประตู หากเส้นทางบังคับผ่านประตู${teamName} ทีมผู้ชนะจะเป็น${teamName} (Boss และ Profiteer ยังผ่านได้ตามปกติ) และประตูนี้สามารถถูกหินถล่มทำลายได้`,
    };
  }

  if (def.hasLadder) {
    return {
      cardId,
      def,
      categoryLabel: 'การ์ดอุโมงค์พิเศษ Saboteur 2',
      targetSummary: `${dirsSummary} · บันไดวาร์ปเชื่อมจุดเริ่ม`,
      accentBorder: 'border-amber-400/70',
      accentTitle: 'text-amber-300',
      howToUseTh:
        'วางอุโมงค์ที่มีบันไดลงบนกระดาน (หมุน 180° ได้) บันไดนี้จะเชื่อมตรงกับจุดเริ่มเหมืองและบันไดทุกอันบนกระดานโดยอัตโนมัติ',
      targetConditionTh:
        'ต้องวางติดกับช่องที่มีอุโมงค์อยู่แล้วและขอบต้องเข้ากัน แต่ไม่จำเป็นต้องมีเส้นทางต่อเนื่องมาจากจุดเริ่มก่อนหน้า',
      caveatTh:
        'ใช้สร้างเส้นทางลัดอ้อมทางตันหรือหลบประตูสีของอีกทีมได้ดีมาก เพราะถือเป็นจุดเชื่อมต่อจากจุดเริ่มโดยตรง!',
    };
  }

  if (def.isBridge) {
    return {
      cardId,
      def,
      categoryLabel: 'การ์ดอุโมงค์พิเศษ Saboteur 2',
      targetSummary: 'เปิด 4 ทิศ · สะพานข้ามไม่เชื่อมกัน',
      accentBorder: 'border-amber-500/60',
      accentTitle: 'text-amber-200',
      howToUseTh:
        'วางสะพานข้ามอุโมงค์ที่แยกทางเดินออกเป็น 2 ระดับ: เส้นแนวตั้ง (บน↔ล่าง) และเส้นแนวนอน (ซ้าย↔ขวา) ข้ามกันโดยไม่ตัดเชื่อมถึงกัน',
      targetConditionTh:
        'ต้องวางในช่องที่เชื่อมถึงเส้นทางจากจุดเริ่มและขอบทั้ง 4 ด้านเปิดตรงกับช่องรอบข้าง',
      caveatTh:
        'ระวังอย่าสับสนกับสี่แยกธรรมดา! เดินเข้าจากซ้ายจะทะลุออกขวาเท่านั้น ไม่สามารถเลี้ยวขึ้นบนหรือลงล่างผ่านสะพานนี้ได้',
    };
  }

  if (def.isDoubleCurve) {
    return {
      cardId,
      def,
      categoryLabel: 'การ์ดอุโมงค์พิเศษ Saboteur 2',
      targetSummary: 'เปิด 4 ทิศ · ทางโค้ง 2 เส้นแยกกัน',
      accentBorder: 'border-amber-500/60',
      accentTitle: 'text-amber-200',
      howToUseTh:
        'วางทางโค้งคู่ที่แยกเป็น 2 เส้นขนานกันโดยไม่เชื่อมต่อตรงกลาง สามารถกดหมุน 180° เพื่อเปลี่ยนมุมเลี้ยวของคู่โค้งได้',
      targetConditionTh:
        'ต้องวางต่อจากเส้นทางที่เชื่อมถึงจุดเริ่มและขอบทั้ง 4 ด้านเข้ากับช่องรอบข้าง',
      caveatTh:
        'เส้นทางสองฝั่งบนการ์ดนี้ถูกกั้นด้วยสันหินตรงกลาง ใช้เบี่ยงเส้นทางของฝ่ายตรงข้ามหรือแยกทางไม่ให้เชื่อมกับประตูสีได้',
    };
  }

  if (def.hasCrystal && def.isDeadEnd) {
    return {
      cardId,
      def,
      categoryLabel: 'การ์ดอุโมงค์พิเศษ Saboteur 2',
      targetSummary: `${dirsSummary} · ทางตัน + คริสตัล`,
      accentBorder: 'border-cyan-400/70',
      accentTitle: 'text-cyan-300',
      howToUseTh:
        'วางโถงคริสตัลแบบทางตันลงบนกระดาน ทั้งช่วยเพิ่มจำนวนผลึกคริสตัลบนบอร์ดและปิดทางเดินไม่ให้เชื่อมทะลุผ่านช่องนี้',
      targetConditionTh:
        'วางเชื่อมต่อกับขอบอุโมงค์ที่เข้ากันได้ (หมุน 180° ได้) ใช้ไม่ได้หากติดกรงหรืออุปกรณ์พัง',
      caveatTh:
        'ทุกผลึกคริสตัลที่อยู่บนกระดานตอนจบรอบจะให้ 1 ก้อนทองแก่นักธรณีวิทยา (Geologist) โดยไม่สนว่าใครชนะรอบนั้น (แต่หากถูกหินถล่มทิ้งจะไม่นับ)',
    };
  }

  if (def.hasCrystal) {
    return {
      cardId,
      def,
      categoryLabel: 'การ์ดอุโมงค์พิเศษ Saboteur 2',
      targetSummary: `${dirsSummary} · มีผลึกคริสตัล`,
      accentBorder: 'border-cyan-400/70',
      accentTitle: 'text-cyan-300',
      howToUseTh:
        'วางต่ออุโมงค์เปิดทางไปสู่ขุมทองตามปกติ พร้อมวางผลึกคริสตัลสีฟ้าลงบนกระดาน (หมุน 180° ได้)',
      targetConditionTh:
        'ต้องเชื่อมถึงเส้นทางจากจุดเริ่มและทิศทางขอบทั้ง 4 ด้านต้องสอดคล้องกับช่องข้างเคียง',
      caveatTh:
        'ผลึกคริสตัล 1 อันบนกระดาน = 1 ก้อนทองสำหรับนักธรณีวิทยาตอนจบรอบ (หารเท่ากันหากมี 2 คน) ถ้าคุณไม่ใช่นักธรณีวิทยา ระวังอย่าแจกคะแนนฟรีให้เขา!',
    };
  }

  if (def.isDeadEnd) {
    return {
      cardId,
      def,
      categoryLabel: 'การ์ดทางตัน',
      targetSummary: `${dirsSummary} · ปิดเส้นทาง`,
      accentBorder: 'border-rose-500/60',
      accentTitle: 'text-rose-300',
      howToUseTh:
        'วางบล็อกเส้นทางอุโมงค์ด้วยก้อนหินตัน (หมุน 180° ได้) เพื่อสกัดไม่ให้คนแคระขุดทะลุผ่านช่องนี้ไปยังขุมทอง',
      targetConditionTh:
        'วางต่อจากเส้นทางที่เชื่อมถึงจุดเริ่มโดยขอบด้านเปิดต้องตรงกับช่องรอบข้าง ไม่สามารถวางได้หากติดกรงหรืออุปกรณ์พัง',
      caveatTh:
        'ช่องทางตันจะไม่เชื่อมต่อไปยังทิศอื่นและไม่เปิดการ์ดเป้าหมาย ฝ่ายขุดทองสามารถใช้การ์ด "หินถล่ม!" เพื่อระเบิดทางตันนี้ออกได้',
    };
  }

  return {
    cardId,
    def,
    categoryLabel: 'การ์ดอุโมงค์',
    targetSummary: `${dirsSummary} · เชื่อมต่อผ่านได้`,
    accentBorder: 'border-stone-500/70',
    accentTitle: 'text-amber-200',
    howToUseTh:
      'แตะเลือกการ์ดแล้วแตะช่องสีทองบนแผนที่เพื่อขุดขยายเส้นทางอุโมงค์ไปสู่การ์ดเป้าหมาย สามารถกดปุ่ม "หมุน 180°" เพื่อกลับทิศก่อนวางได้',
    targetConditionTh:
      'ต้องวางต่อจากเส้นทางที่เชื่อมถึงจุดเริ่มและทิศทางเปิด·ปิดทุกด้านต้องเข้ากันได้กับช่องรอบข้าง',
    caveatTh:
      'หากคุณติดกรงขังหรือมีอุปกรณ์พังแม้แต่ 1 ชิ้น จะวางอุโมงค์ไม่ได้จนกว่าจะซ่อมหรือปลดกรง (สามารถยอมทิ้งไพ่ 2 ใบเพื่อซ่อมอุปกรณ์ 1 ชิ้นแทนได้)',
  };
}

export function getSabCardGuideInfo(cardId: string): SabCardGuideInfo | null {
  const def = getSabCardDef(cardId);
  if (!def) return null;
  if (def.kind === 'action') {
    return buildActionGuide(cardId, def);
  }
  return buildPathGuide(cardId, def);
}
