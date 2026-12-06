# AI Agent Guidelines & Architecture Constitution: TabletopNexus

คู่มือและมาตรฐานสถาปัตยกรรมระดับ Enterprise สำหรับ AI Agent และทีมพัฒนาในการสร้างเกมใหม่บนแพลตฟอร์ม **TabletopNexus** เพื่อให้โค้ดทุกส่วนเป็นระเบียบ สะอาด บำรุงรักษาง่าย และรองรับการสเกลอย่างยั่งยืน

---

## 1. กฎเหล็กระดับ Enterprise (Strict Enterprise Rules)

1. **Strict File Modularization (< 800 บรรทัด) & Anti-Compression Rule**:
   - **ห้าม**ให้ไฟล์ใดๆ ในโปรเจกต์ (ทั้ง UI Components, Custom Hooks, Services, Game Engines, Config และ Server) มีจำนวนบรรทัดเกิน **800 บรรทัด** โดยเด็ดขาด (เป้าหมายแนะนำคือ 150–450 บรรทัดต่อไฟล์)
   - **ห้ามแก้ปัญหาด้วยการย่อหรือบีบอัดโค้ดเด็ดขาด**: ห้ามรวบหลายคำสั่งให้อยู่ในบรรทัดเดียว, ห้ามลบเว้นวรรค/การเว้นบรรทัดเพื่อความอ่านง่าย, ห้ามตัด Type Annotation หรือ JSDoc ที่มีประโยชน์ออกเพียงเพื่อให้จำนวนบรรทัดลดลง
   - **ต้องแก้ด้วยการวางแผนแยก Sub-component / Sub-module ตามหน้าที่ความรับผิดชอบ (Domain Responsibility)**: สกัดส่วนย่อยออกเป็นไฟล์เฉพาะทางเพื่อให้รองรับการสเกล (Scale) และง่ายต่อการที่ทีมพัฒนาใหม่จะเข้ามาทำความเข้าใจและดูแลต่อ
   - **ใช้ Barrel / Facade Pattern**: เมื่อแตกไฟล์ Service หรือ Component ที่ถูกเรียกใช้จากหลายที่ ให้คงไฟล์เดิมหรือ `index.ts` เป็นจุด Re-export กลาง เพื่อไม่ให้กระทบผู้เรียกใช้งานเดิม (Zero Breaking Changes)
2. **Strict Portal Modal Rendering**:
   - Modal ทุกตัวต้องสร้างโดยสืบทอดจาก `src/components/common/BaseModal.tsx` หรือครอบด้วย `React.createPortal` เพื่อเรนเดอร์อยู่นอกสุดของ DOM Tree เสมอ แก้ปัญหา z-index ชนกับเลย์เอาต์หลัก 100%
   - จัดการแอนิเมชันเปิด/ปิดด้วย Framer Motion (`AnimatePresence`, `motion.div`)
3. **Host Disband Safeguard (ระบบป้องกันการทิ้งห้องของโฮสต์)**:
   - เมื่อผู้เล่นที่เป็นโฮสต์กดปุ่ม "กลับสู่คลังบอร์ดเกม" หรือกดปุ่มออกจากห้องในขณะที่ห้องยังทำงานอยู่ ระบบต้องแสดง `DisbandRoomConfirmModal` เพื่อถามยืนยันการยุบห้องเสมอ
   - หากเป็นผู้เล่นทั่วไป ให้ถอนชื่อออกจากห้องโดยอัตโนมัติแล้วกลับสู่คลังเกมทันที
4. **Light Pastel Design System**:
   - การออกแบบต้องอยู่ในโทน **"พาสเทลสีสว่าง" (Light Pastel)** ตามธีมของแต่ละเกม เช่น:
     - หนูขโมยชีส (Cheese Thief): Light Pastel Amber (`amber-50`, `amber-100`, `amber-400`)
     - จอมบงการคำใบ้ (Insider): Light Pastel Rose/Crimson (`rose-50`, `rose-100`, `rose-500`)
     - สายลับสลับคำ (Undercover): Light Pastel Lavender/Purple (`violet-50`, `violet-100`, `violet-500`)
   - Scrollbar ของเบราว์เซอร์ต้องเป็นแบบ Slim มินิมอล ไม่เกะกะสายตา

---

## 2. ระบบ Auto-Discover Game Plugin Architecture (การลงทะเบียนเกมใหม่)

ระบบลงทะเบียนเกมทั้งหมดใช้รูปแบบ **Auto-Discover Plugin** ผ่าน `import.meta.glob('./games/*.plugin.ts', { eager: true })` ใน `src/config/gameRegistry.ts` เพื่อให้เพิ่มเกมใหม่ได้โดยไม่ต้องแก้ไขไฟล์กลาง (`gameRegistry.ts`, `Navbar`, `GameCatalogGrid`, `LeaderboardSection`, `MinimalFooter`, `GameSceneTransition`)

### โครงสร้างไฟล์ Config กลางของเกม
```text
src/config/
├── gameSlugs.ts               (Layer 0 — Zero React: PLAYABLE_GAME_SLUGS, ชื่อโต๊ะเริ่มต้น, ตัวสร้าง ELO stats)
├── gameRegistry.ts            (Auto-Discover Loader + Barrel Facade เรียงตาม `order` จากน้อยไปมาก)
└── games/
    ├── pluginTypes.ts         (Interface `GamePluginManifest`, `GameHubTheme`, `mapStandardScreenProps`)
    ├── cheeseThief.plugin.ts  (order: 10)
    ├── insider.plugin.ts      (order: 20)
    └── <newGame>.plugin.ts    (order: 110 — วางไฟล์เพิ่มแล้วระบบค้นพบอัตโนมัติทันที!)
```

### ขั้นตอนลงทะเบียนเกมใหม่แบบ Zero-Boilerplate
1. เพิ่ม slug เกมใหม่และคำนำหน้าชื่อโต๊ะเริ่มต้นลงใน `src/config/gameSlugs.ts` (`PLAYABLE_GAME_SLUGS` + `GAME_DEFAULT_ROOM_PREFIXES`) ซึ่งจะซิงค์ Type ไปยัง `BoardGame`, `FirestoreRoom`, `createTableRoom`, `TabletopGameShell`, และแผนผัง ELO โดยอัตโนมัติ
2. สร้างไฟล์ `src/config/games/<camelName>.plugin.ts` ที่ `export default` ออบเจกต์ `GamePluginManifest` พร้อมระบุ:
   - `order`: ลำดับการแสดงผลใน Navbar / Catalog / Leaderboard (แนะนำเว้นระยะทีละ 10 เช่น `110`, `120`)
   - `LazyScreen`: โหลดคอมโพเนนต์หน้าจอเกมแบบ Lazy (`React.lazy`)
   - `transitionPalette` & `hubTheme`: ธีมสีหน้าเปลี่ยนฉากและหน้า Game Hub
   - `shellTheme` & `lobbyTheme` *(Optional)*: หากเกมใช้ `TabletopGameShell` + `TabletopLobbyTemplate` สามารถกำหนดสีเฉพาะของเกมไว้ในไฟล์ Plugin ได้ทันทีโดยไม่ต้องแก้ `TabletopShellThemes.ts` (หากไม่ระบุ ระบบจะใช้ธีม Light Pastel มาตรฐานให้อัตโนมัติ)
3. เพิ่มข้อมูลการ์ดแสดงผลใน `src/data/seedData.ts` (ชื่อ, กติกาย่อ, บทบาท, ภาพปก)

---

## 3. โครงสร้างโฟลเดอร์สำหรับเกมใหม่ (New Game Architecture)

เมื่อเพิ่มเกมใหม่ (เช่น `avalon`, `couptable`, `codenames`) ให้สร้างโฟลเดอร์ไว้ที่ `src/components/<game-id>/` โดยแนะนำให้ใช้ **`TabletopGameShell`** + **`TabletopLobbyTemplate`** เป็นโครงกลาง (สำหรับเกมที่มี iPad Central Board และเสียงพากย์ GM) และแยก Sub-components ตามแพทเทิร์นมาตรฐานต่อไปนี้:

```
src/components/<game-id>/
├── <GameName>Screen.tsx             (Core Orchestrator: ~250-450 บรรทัด)
├── <GameName>Lobby.tsx              (หน้าห้องรอผู้เล่น: ครอบ TabletopLobbyTemplate + ช่องตั้งค่ากติกา)
├── <GameName>PlayViews.tsx          (หน้าจอเล่นหลักบนมือถือแยกตาม Phase)
├── <GameName>CentralBoard.tsx       (กระดานกลาง iPad สำหรับวางกลางโต๊ะ — แยก Sub-view ย่อยหากซับซ้อน)
├── <GameName>RuleGuideModal.tsx     (Modal คู่มือกติกาผ่าน BaseModal Portal)
└── use<GameName>GameMaster.ts       (Custom Hook: เสียงบรรยาย Game Master TTS, ตัวจับเวลานับถอยหลัง)
```

---

## 4. หน้าที่และความรับผิดชอบของแต่ละโมดูล (Module Contracts)

### A. `<GameName>Screen.tsx` (Orchestrator)
- ทำหน้าที่เป็นศูนย์กลางเชื่อมโยง State และ Firestore Subscription:
  - `listenToRoom(roomId, callback)`
  - `listenToRoomPlayers(roomId, callback)`
  - `useRoomTransition('<game-id>')` ร่วมกับ `<GameSceneTransition />`
- เรียกใช้ `<GameHubScreen />` เมื่อยังไม่มีห้องที่กำลังเล่น (`!activeRoom`)
- ประกอบ Sub-components ต่างๆ เข้าด้วยกันเมื่ออยู่ในห้องเล่นสด

### B. `<GameName>TopBar.tsx`
- แถบเมนูด้านบนแบบ Sticky:
  - ปุ่ม `กลับสู่คลังบอร์ดเกม` (ผูกกับฟังก์ชัน Intercept ตรวจสอบโฮสต์)
  - ไอคอน Emoji ประจำเกมและชื่อเกมพร้อมคำบรรยายสั้น
  - ปุ่ม `ชวนเพื่อน / QR` (แสดงเมื่อมีห้องเล่น)
  - ปุ่มเปิด Modal เพื่อนออนไลน์พร้อม Badge แสดงจำนวนคำขอค้าง
  - ป้ายข้อมูลบัญชีและ Friend Code ของผู้ใช้

### C. `<GameName>ActiveRoomHeader.tsx`
- ส่วนหัวของห้องเล่นสดในกระดาน:
  - รหัสห้อง 4 หลัก (เช่น `#5821`) และชื่อห้อง
  - ปุ่ม `แชร์ห้อง / QR Code`
  - ปุ่ม `ยุบห้อง / ออก` (สำหรับโฮสต์) หรือ `ออกจากห้อง` (สำหรับผู้เล่นทั่วไป)

### D. `<GameName>InvitesBanner.tsx`
- แถบแจ้งเตือนเมื่อมีเพื่อนส่งคำเชิญเข้าห้องเกมนี้:
  - แสดงชื่อผู้ชวนและรหัสห้อง
  - ปุ่ม `เข้าร่วมห้องทันที`
  - ปุ่มปิด (`X`) การแจ้งเตือน

### E. `<GameName>SpeakerBar.tsx` (สำหรับเกมที่ใช้เสียงนำเล่น)
- แถบควบคุมลำโพง Game Master ภาษาไทย:
  - สัญญาณไฟกะพริบ Pulse แสดงสถานะลำโพง
  - ปุ่ม `🔊 ทดสอบเสียงพากย์` (เรียกใช้ `thaiGameMaster`)
  - ปุ่มเปิด/ปิดเสียงบรรยาย Game Master

### F. `<GameName>Lobby.tsx`
- หน้าจอห้องรอผู้เล่นและตั้งค่ากติกาก่อนเริ่มเกม:
  - ป้ายประกาศรหัสห้องขนาดใหญ่
  - แถบดึงเพื่อนที่นั่งโต๊ะเดียวกันเข้าร่วมห้องทันที
  - การ์ดตั้งค่ากติกาและโหมดพิเศษของเกม (เช่น โหมด AI, หมวดหมู่คำ, ตัวจับเวลา)
  - ตารางที่นั่งผู้เล่น (แสดงสถานะความพร้อม, มงกุฎโฮสต์, ปุ่มลบผู้เล่น)
  - ปุ่ม `+ เพิ่มบอทซ้อมมือ` สำหรับทดสอบ
  - ปุ่มกดยืนยันความพร้อม และปุ่ม `เริ่มเกม` ของโฮสต์

### G. `<GameName>Phases.tsx`
- หน้ากระดานเกมตาม Step ต่างๆ (แจกบทบาท, แอ็กชันกลางคืน/กลางวัน, ถกเถียง, โหวต, สรุปผลชัยชนะ)
- แยก UI แต่ละช่วงให้กระชับและตอบสนองได้ทั้ง Desktop และ Mobile

### H. `use<GameName>GameMaster.ts` (Custom Hook)
- สกัด Logic การจับเวลาและเสียงบรรยายทั้งหมดออกจากคอมโพเนนต์ UI:
  - ตัวนับเวลาถอยหลัง (Intervals) เช่น ช่วงกลางคืน 10 วินาที, เวลาถามคำถาม 3 นาที
  - การสั่งการ Web Speech API ของ `thaiGameMaster`
  - เสียงซาวด์เอฟเฟกต์ `tableAudio` (กระดิ่ง, ฆ้อง, ทอยเต๋า)
  - เอฟเฟกต์เปิดการ์ดและ Confetti เฉลองชัยชนะ
  - ล้างเสียงพากย์และ Timer ในฟังก์ชัน Cleanup (`return () => ...`) เมื่อ Unmount เสมอ

---

## 5. โครงสร้างการแตกโมดูลสำหรับ Backend Services และ Business Logic

เพื่อให้ทีมพัฒนาใหม่ดูแลต่อได้ง่ายและไม่เกิดไฟล์ขนาดใหญ่เกิน 800 บรรทัดในชั้นบริการข้อมูล (`src/firebase/table/`, `src/utils/`, `server.ts`) ให้ยึดรูปแบบ **Domain Sub-Modules + Barrel Facade**:

```text
src/firebase/table/
├── <gameName>Service.ts                (Barrel Facade: ส่งออกรวมทุกฟังก์ชัน/Type ~25–50 บรรทัด)
└── <gameName>/
    ├── <gameName>Helpers.ts            (ค่าคงที่, Types, ฟังก์ชันคำนวณ/จัดข้อมูลที่ใช้ร่วมกัน)
    ├── <gameName>SetupService.ts       (การตั้งค่าห้อง, iPad, โหมดลำโพง, แจกบทบาท, เริ่มรอบ)
    ├── <gameName>GameplayService.ts    (การเล่นเทิร์นหลัก เช่น ลงไพ่, โหวต, ทิ้งไพ่)
    ├── <gameName>ActionCardService.ts  (ตัวจัดการแอ็กชันพิเศษ แยก Sub-handler ตามหมวด)
    └── <gameName>EndgameService.ts     (คิดคะแนน, จบรอบ, ขึ้นรอบถัดไป, บันทึก ELO, รีเซ็ตห้อง)
```

### หลักการแบ่งหน้าที่เพื่อให้ทีมใหม่ Onboarding ได้เร็ว
1. **1 ไฟล์ = 1 ช่วงวงจรหรือกลุ่มความรับผิดชอบชัดเจน** อ่านจบได้ภายใน 1–2 นาที (ประมาณ 120–400 บรรทัด)
2. **Switch/Branch ขนาดใหญ่ให้แยกเป็น Pure Typed Sub-Handlers**: เช่น การ์ดแอ็กชันหลายชนิด หรือกฎจบเกมหลายแบบ ให้สกัดเป็นฟังก์ชันย่อยที่มี Input/Output ชัดเจนแทนการซ้อนอยู่ในฟังก์ชันยาวหลายร้อยบรรทัด
3. **ห้ามแก้ไขซ้ำซ้อนข้ามไฟล์**: ค่าคงที่หรือการคำนวณที่ใช้หลายจุดต้องอยู่ใน `*Helpers.ts` ของโดเมนนั้นๆ เสมอ

---

## 6. Checklist ก่อนส่งมอบงานของ Agent (Pre-flight Checklist)

- [ ] **ทุกไฟล์ในโปรเจกต์** (Components, Hooks, Services, Engines, Config, Server) มีจำนวนบรรทัดต่ำกว่า **800 บรรทัด** โดยไม่ได้เกิดจากการย่อหรือบีบอัดโค้ด
- [ ] มีการแยก Sub-components / Sub-modules ตามหน้าที่และมี Barrel Re-export ครบถ้วนพร้อมใช้งานต่อทันที
- [ ] Modal ทุกตัวใช้ Portal และแอนิเมชันของ Framer Motion ไม่ถูก z-index หน้าหลักบัง
- [ ] มีระบบป้องกันโฮสต์เผลอกดออกจนห้องค้าง (`DisbandRoomConfirmModal`)
- [ ] รันการตรวจสอบแบบคู่ขนาน:
  ```bash
  npm run build  # หรือ compile_applet
  npm run lint   # หรือ lint_applet (tsc --noEmit)
  ```
  โดยต้องผ่าน 100% ไม่มีข้อผิดพลาด (Zero Errors / Zero Warnings)
- [ ] โทนสีและสไตล์ของเกมเป็น Light Pastel สว่างตา และ Scrollbar เป็นแบบ Slim ไม่เกะกะ
