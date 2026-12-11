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
     - ชีสหนูอยู่ไหน (Cheese Thief): Light Pastel Amber (`amber-50`, `amber-100`, `amber-400`)
     - จอมบงการคำใบ้ (Insider): Light Pastel Rose/Crimson (`rose-50`, `rose-100`, `rose-500`)
     - สายลับสลับคำ (Undercover): Light Pastel Lavender/Purple (`violet-50`, `violet-100`, `violet-500`)
   - Scrollbar ของเบราว์เซอร์ต้องเป็นแบบ Slim มินิมอลบางเฉียบ (`3px`) โทนน้ำตาลคาเฟ่ที่ปรากฏชัดเฉพาะตอนเลื่อน/ชี้ และต้องห่อกฎ `scrollbar-width`/`scrollbar-color` ไว้ใน `@supports not selector(::-webkit-scrollbar)` เพื่อไม่ให้ทับสไตล์บน Chrome/Edge

---

## 2. มาตรฐานการออกแบบ UI 6 ประการ (Enterprise UI & Anti-AI Slop Constitution)

ทุกหน้าจอที่สร้างใหม่หรือปรับปรุง (Super Admin Dashboard, Auth, Lobby, Game Board และหน้าตั้งค่าต่างๆ) ต้องผ่านเกณฑ์คุณภาพ UI ทั้ง 6 ข้อต่อไปนี้เพื่อให้ใช้งานจริงได้ระดับ Enterprise และปราศจากอาการ AI Slop:

1. **Zero Duplicate Copy, Metrics & Actions (ลดข้อความ ตัวเลข และปุ่มซ้ำซ้อนข้ามโซน)**
   - **ควรทำ**: 1 การกระทำมีจุดกดชัดเจนเพียง 1 จุดบนหน้าจอ (Single Source of Action) ตรวจสอบทั้ง Viewport ไม่ให้ตัวเลขสถิติชุดเดียวกัน (เช่น `0/4`) ปรากฏซ้ำ 2–3 ชั้น และให้ยึด Global Navbar เป็นจุดนำทางหลักเพียงแห่งเดียว
   - **ห้ามทำ**: วางปุ่มที่ทำหน้าที่ซ้ำกับ Global Navbar ในหัวหน้าจอย่อย (เช่น วางปุ่ม `← กลับคลังเกม` ทั้งที่ Navbar ด้านบนมีลิงก์ `คลังบอร์ดเกม` อยู่แล้ว), โชว์ชื่อบัญชีซ้ำติดกันทั้งบนปุ่มโปรไฟล์และปุ่ม Logout, หรือเขียนข้อความซ้ำความหมายเดิมทั้งในหัวข้อ คำโปรย และการ์ด
2. **Respect User Intelligence (ไม่เขียนสอนทุกอย่าง ใช้ไอคอนและ Pattern ที่คุ้นเคย)**
   - **ควรทำ**: ใช้ไอคอนและกลไกมาตรฐานที่ผู้ใช้คุ้นเคยอยู่แล้ว (เช่น แว่นขยายค้นหา, ไอคอนรีเฟรช, กากบาทล้างค่า/ปิด, สวิตช์เปิด-ปิด, ปุ่มย้อนกลับ) ให้ UI สื่อสารด้วยตัวมันเอง
   - **ห้ามทำ**: เขียนประโยคสอนวิธีใช้ยืดยาวใต้ทุกปุ่มและทุกช่องกรอก (เก็บข้อความช่วยอธิบายไว้เฉพาะเงื่อนไขธุรกิจสำคัญหรือจุดที่เสี่ยงต่อความผิดพลาดจริงเท่านั้น)
3. **Clear Reading Path & Zero AI Slop (ลำดับการอ่านชัดและไม่ปล่อยให้ข้อความล้นหน้าจอ)**
   - **ควรทำ**: จัดลำดับสายตาให้สแกนเข้าใจได้ใน 2–3 วินาทีตามแกน `หัวข้อหลัก → ค่าสำคัญ/สถานะ → การกระทำ` พร้อมตัดคำฟุ่มเฟือยทั้งหมดออก
   - **ห้ามทำ**: ยัด Context หรือคำอธิบายยาวจนไม่รู้จะเริ่มอ่านจากตรงไหน ใส่คำนำหน้าแบบโค้ด (`// 01_SECTION`, `>_ RUN`) หรือป้าย Telemetry/สถานะปลอม
4. **Single Focal Anchor, Card-as-Tab Consolidation & Flat Restraint (รวมการ์ดเป็นแท็บ + รวมเมนูบัญชี + ไม่ซ้อนกล่องและ Pill รกตา)**
   - **ควรทำ**:
     - **Interactive KPI Card-Tabs**: เมื่อหน้า Dashboard มีการ์ดสรุปตัวเลขรายหมวด ให้ทำให้การ์ดเหล่านั้นเป็น **ปุ่มแท็บสีพาสเทลแบบคลิกเปลี่ยนหน้าได้โดยตรง** พร้อมเอฟเฟกต์ Active (ยกตัวเล็กน้อย ขอบสีพาสเทลชัด และแถบเน้นสถานะ) แทนการวางแถบแท็บชื่อและตัวเลขซ้ำอีกแถวด้านล่าง
     - **Unified Account Dropdown**: รวมแอ็กชันประจำบัญชี (เพื่อน, สิทธิ์แพ็กเกจ, ออกจากระบบ) ไว้ในเมนูดรอปดาวน์เมื่อคลิกโปรไฟล์เพียงจุดเดียวบน Navbar เพื่อลดกรอบ Pill หลายก้อนติดกัน
     - **Progressive Disclosure & Flat Restraint**: แต่ละหน้าจอมี Primary CTA เด่นชัดเพียง 1 จุด ซ่อนรายละเอียดเสริมใน Modal/Drawer/Row Expand ใช้ความลึกการ์ดระดับเดียว และแสดง Metadata เป็นข้อความเรียบคั่นด้วย `·`
   - **ห้ามทำ**: วางการ์ด KPI ไว้ด้านบนแล้ววางแถบ Tab Bar ชื่อซ้ำด้านล่างอีกชั้น, ซ้อนการ์ดขอบโค้งในกล่องใหญ่หลายชั้น, ใส่แถบสีหนาข้างซ้าย (`border-l-4`), หรือห่อทุกปุ่มบน Navbar ด้วยกรอบ Pill จนลายตา
5. **Complete States, Instant Feedback & Safe Actions (ครบทุกสถานะจริง ล็อกปุ่มกันกดเบิ้ล และยืนยันก่อนลบ)**
   - **ควรทำ**: ทุกส่วนที่โหลดข้อมูลต้องมีครบ 4 สถานะ (Populated, Loading Skeleton ทรงเดียวกับข้อมูลจริง, Empty State ที่มีทางไปต่อ, Error State พร้อมปุ่มลองใหม่) ล็อกปุ่มระหว่างบันทึกกันกดเบิ้ล ใช้การยืนยัน 2 ขั้นตอนก่อนลบหรือรีเซ็ตข้อมูลสำคัญ และใช้แอนิเมชันตอบสนองไว (`≤ 200ms`, รองรับ `prefers-reduced-motion`)
   - **ห้ามทำ**: ปล่อยปุ่มกดซ้ำได้ระหว่างยิง API ซ่อน Error แบบเงียบๆ หรือให้การลบ/ล้างข้อมูลสำคัญทำงานทันทีจากการคลิกครั้งเดียว
6. **Enterprise Data Density & Single-Line Cross-Device Controls (จัดระเบียบข้อมูลหลักหมื่น + ปุ่ม/แท็บจบใน 1 บรรทัดทุกหน้าจอ)**
   - **ควรทำ**: ตัวเลข สถิติ วันที่ และคอลัมน์ตารางต้องใช้ `tabular-nums` จัดแนวตรงกัน รายการที่ขยายได้ถึงหลักพัน–หลักหมื่นต้องมี Search + Server-side Pagination เสมอ ส่วนปุ่ม แท็บ และลิงก์เมนูต้องแสดงผลจบใน 1 บรรทัด (`whitespace-nowrap shrink-0`) และใช้งานได้สมบูรณ์ทั้งมือถือ iPad และเดสก์ท็อป
   - **ห้ามทำ**: โหลดรายการทั้งหมดลง DOM ทีเดียวโดยไม่แบ่งหน้า ปล่อยให้ข้อความบนปุ่มตัดขึ้นบรรทัดที่สอง หรือปล่อยให้เลย์เอาต์ล้นขอบจนกดปุ่มสำคัญไม่ได้

---

## 3. มาตรฐานแอนิเมชันและ Micro-Transitions (Motion & Micro-Transition Constitution)

**กฎพื้นฐาน**: ทุกการเปลี่ยนสถานะบนหน้าจอ (สลับแท็บ, เปลี่ยนโหมดฟอร์ม, กาง/พับ Accordion, เปิด/ปิด Modal และเปลี่ยนหน้าจอหลัก) ต้องมีแอนิเมชันที่นุ่มนวลและตอบสนองทันที **เป็นค่าเริ่มต้นเสมอโดยไม่ต้องให้ผู้ใช้สั่งซ้ำ**

1. **Tab & Segmented Control Transitions (ห้ามสลับแบบแข็งทื่อ)**:
   - แถบแท็บหรือปุ่มสลับโหมดทุกจุด (เช่น เข้าสู่ระบบ ↔ สมัครบัญชีใหม่, แท็บตั้งค่า, แท็บใน Dashboard) ต้องใช้แถบ Active ที่สไลด์ตามด้วย shared-layout (`layoutId` + spring นุ่มนวล)
   - เนื้อหาหรือฟอร์มภายในแท็บต้องสลับด้วย `AnimatePresence mode="wait"` พร้อมเอฟเฟกต์เลื่อนตามทิศทาง (Directional Slide `±16–24px` + Fade, `180–240ms`, ease `[0.22, 1, 0.36, 1]`)
   - เมื่อแท็บแต่ละหน้ามีความสูงต่างกันหรือมีกล่อง Error โผล่ขึ้น ต้องครอบด้วยคอนเทนเนอร์ที่ปรับความสูงอย่างนุ่มนวล (`ResizeObserver` หรือ height transition) เพื่อไม่ให้การ์ดกระตุก
2. **Accordion, Dropdown & Alert Disclosure**:
   - กล่องพับเก็บ (วิธีใช้งาน, FAQ, รายละเอียดเสริม), เมนูดรอปดาวน์ และกล่องแจ้งเตือน Error/Success ต้องเปิด–ปิดด้วย `AnimatePresence` และหมุนไอคอนลูกศร (`ChevronDown`) นุ่มนวล (`180–220ms`)
3. **Route & Scene Transitions (ม่านเปลี่ยนฉากกลางของระบบ)**:
   - การเปลี่ยนหน้าหลัก (Landing ↔ Auth ↔ Catalog/Admin และ Sign-Out) ใช้ม่านคาเฟ่อบอุ่น `CafeRouteCurtain`
   - การเข้าสู่ห้องเกมแต่ละเกมใช้ `GameSceneTransition` ผ่าน `useRoomTransition`
4. **Performance & Accessibility Discipline**:
   - ใช้เฉพาะคุณสมบัติที่เป็นมิตรกับ GPU (`transform`, `opacity`) หลีกเลี่ยงแอนิเมชันยืดเยื้อที่ขัดจังหวะการทำงานของผู้ใช้ และห้ามใส่ `autoFocus` ที่ทำให้คีย์บอร์ดมือถือเด้งขัดจังหวะระหว่างสไลด์แท็บ
   - ทุกคอมโพเนนต์ที่มีแอนิเมชันต้องเช็ก `useReducedMotion()` (หรือ `@media (prefers-reduced-motion: reduce)`) เพื่อเปลี่ยนเป็นการสลับทันทีเมื่อผู้ใช้เปิดโหมดลดการเคลื่อนไหว

---

## 4. ระบบ Auto-Discover Game Plugin Architecture (การลงทะเบียนเกมใหม่)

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

### มาตรฐานการตั้งชื่อเกมและการแสดงผลบนการ์ดหน้าหลัก (Game Naming & Catalog Card Rule)
1. **มาตรฐานชื่อเกมเดียวทั้งแพลตฟอร์ม (`ชื่อไทย (English Name)`)**:
   - ชื่อเกมใน `seedData.ts` (`titleTh`), ไฟล์ Plugin (`navTitle`, `mobileTitle`, `shortLabel`, `transitionPalette.gameNameTh`), คำนำหน้าห้อง (`GAME_DEFAULT_ROOM_PREFIXES` ใน `gameSlugs.ts`) และหัวข้อหน้าจอเล่นเกม (`gameDisplayTitle`) **ต้องใช้รูปแบบ `ชื่อไทย (English Name)` เพียงรูปแบบเดียวทั้งหมด**
   - **ห้าม**ใช้ขีดคั่น (`—`), ทวิภาค (`:`), จุดคั่น (`·`), ตัวพิมพ์ใหญ่ทั้งหมด (`ALL-CAPS`), การสลับภาษาอังกฤษขึ้นก่อน หรือการใส่คำสร้อยซ้ำซ้อนต่อท้ายชื่อไทย ส่วน `titleEn` ใน `seedData.ts` ให้เก็บเฉพาะชื่อภาษาอังกฤษตรงๆ (เช่น `'Cheese Thief'`, `'Outbreak District'`)
2. **การจัดวางบนการ์ดเกมหน้าหลัก (`GameCatalogCard.tsx`)**:
   - บนการ์ดเกมในคลังหน้าหลัก ให้แยกบรรทัดแสดง **เฉพาะชื่อภาษาไทยบนบรรทัดแรกแบบบรรทัดเดียวเสมอ** (`whitespace-nowrap truncate`, ปรับขนาดอักษรลงเล็กน้อยอัตโนมัติบนมือถือหากฐานพยัญชนะไทยยาว เพื่อไม่ให้คำภาษาไทยตัดขาดกลางคำในกริด 2 คอลัมน์)
   - วาง **`(English Name)` ไว้บรรทัดล่างถัดลงมา** ด้วยขนาดตัวอักษรที่เล็กลงและสีอ่อนลงเล็กน้อย มีวงเล็บ `(...)` ครอบชัดเจนเพื่อให้การ์ดทุกใบสูงเท่ากันและสแกนอ่านง่าย

---

## 5. โครงสร้างโฟลเดอร์สำหรับเกมใหม่ (New Game Architecture)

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

## 6. หน้าที่และความรับผิดชอบของแต่ละโมดูล (Module Contracts)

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

## 7. โครงสร้างการแตกโมดูลสำหรับ Backend Services และ Business Logic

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

## 8. มาตรฐานการสร้างบอร์ดเกมและฉาก 3D (3D Boardgame & WebGL Constitution)

เมื่อสร้างบอร์ดเกม 3D ใหม่ หรือปรับปรุงฉาก Three.js / WebGL เดิมบน iPad และมือถือ (เช่น Cheese Thief, Dying Message, Saboteur 2, บุกเบิกอโยธยา) **ต้องอ่านและปฏิบัติตามกฎในไฟล์ [`/3d-guidelines.md`](./3d-guidelines.md) อย่างเคร่งครัดทุกข้อ** โดยสรุปหัวใจสำคัญดังนี้:

1. **กล้อง 360° Orbit + Pitch + 2-Finger Pinch Zoom + โหมดมุมสูงวางง่าย**: ห้ามล็อกมุมหมุนแค่ 180° ต้องหมุนได้รอบทิศ 360° ก้มเงยได้ ถ่าง 2 นิ้วซูมได้ พร้อมปุ่ม `+` / `−` / `รีเซ็ต` ที่กัน Event ทะลุ (`stopPropagation`) และมีระบบแพนโฟกัสจุดล่าสุดชั่วคราว (~2.6s) ที่ยกเลิกทันทีเมื่อผู้เล่นแตะลาก
2. **Zero-Draw Raycaster Hitboxes (ห้ามใช้ `visible: false`)**: Hitbox สำหรับแตะเลือกช่อง เป้าวาง ลูกเต๋า และอุปกรณ์รอบโต๊ะทุกชิ้นต้องใช้ `MeshBasicMaterial({ colorWrite: false, depthWrite: false })` คู่กับตัวกันลาก `< 10px` เสมอ
3. **Bidirectional 2D ↔ 3D Sync & Clean Spatial Layout**: ปุ่ม 2D กับโมเดล 3D ต้องซิงก์โต้ตอบกันสองทิศทาง (เช่น กดปุ่มแล้วไฮไลต์/หันกล้องหา 3D หรือแตะถาดลูกเต๋า 3D เพื่อทอยได้โดยตรง) และจัดวางตัวละคร/อุปกรณ์ไว้รอบขอบโต๊ะไม่ให้ซ้อนทับบนจานหรือกระดานหลัก
4. **Standardized `BaseModal` 360° Turntable & Single-Active WebGL (`isPaused`)**: หน้าต่างส่องโมเดล 3D ทุกเกมต้องครอบด้วย `BaseModal` หยุดหมุนอัตโนมัติขณะผู้เล่นลากนิ้ว (รอ 1.2s หลังปล่อยค่อยหมุนต่อ) และต้องส่ง `isPaused={true}` เพื่อหยุดลูป WebGL ของกระดานหลักทุกครั้งที่เปิด Popup ซ้อนทับ รวมถึงห้ามใช้ `backdrop-blur` ทับแคนวาส 3D

> 📌 ดูรายละเอียดสถาปัตยกรรมไฟล์ `three3d/`, โค้ดตัวอย่าง และ **10-Point 3D Pre-Flight Audit** ทั้งหมดได้ที่ **[`/3d-guidelines.md`](./3d-guidelines.md)**

---

## 9. Checklist ก่อนส่งมอบงานของ Agent (Pre-flight Checklist)

- [ ] **ทุกไฟล์ในโปรเจกต์** (Components, Hooks, Services, Engines, Config, Server, `three3d/*`) มีจำนวนบรรทัดต่ำกว่า **800 บรรทัด** โดยไม่ได้เกิดจากการย่อหรือบีบอัดโค้ด
- [ ] มีการแยก Sub-components / Sub-modules ตามหน้าที่และมี Barrel Re-export ครบถ้วนพร้อมใช้งานต่อทันที
- [ ] Modal ทุกตัวใช้ Portal (`BaseModal`) และแอนิเมชันของ Framer Motion ไม่ถูก z-index หน้าหลักบัง
- [ ] มีระบบป้องกันโฮสต์เผลอกดออกจนห้องค้าง (`DisbandRoomConfirmModal`)
- [ ] **ผ่านมาตรฐาน UI ทั้ง 6 ประการ (หมวด 2)**:
  - [ ] ไม่มีข้อความ ตัวเลข หรือปุ่มนำทางที่ซ้ำกับ Global Navbar ในหัวหน้าจอย่อย และไม่โชว์ชื่อบัญชีซ้ำใน Navbar
  - [ ] ใช้ไอคอนและ Pattern มาตรฐานแทนข้อความอธิบายยืดยาวที่ไม่จำเป็น
  - [ ] ลำดับการอ่านชัดเจน ข้อความไม่ล้นหน้าจอ ไม่มีป้ายหรือคำโปรยแบบ AI Slop
  - [ ] หน้า Dashboard ใช้ Interactive KPI Card-Tabs แทนการวาง Tab Bar ซ้ำ, รวมเมนูบัญชี/Logout ใน Account Dropdown, ไม่ซ้อนกล่องในกล่อง และไม่ใส่กรอบ Pill รกตา
  - [ ] ครบทุกสถานะ (Loading/Empty/Error) ล็อกปุ่มกันกดเบิ้ล และมียืนยันก่อนลบ/รีเซ็ตข้อมูลสำคัญ
  - [ ] ตัวเลข/ตารางใช้ `tabular-nums`, ข้อมูลจำนวนมากแบ่งหน้าจากเซิร์ฟเวอร์ และปุ่ม/แท็บจบใน 1 บรรทัดทุกขนาดหน้าจอ
- [ ] **ผ่านมาตรฐาน Motion & Micro-Transitions (หมวด 3)**:
  - [ ] แท็บ/ปุ่มสลับโหมดใช้ `layoutId` สไลด์ตาม และสลับเนื้อหาด้วย `AnimatePresence` + ปรับความสูงนุ่มนวล
  - [ ] กล่องพับเก็บ (Accordion), Alert และ Popover มีแอนิเมชันเปิด–ปิดชัดเจน และทุกแอนิเมชันรองรับ `useReducedMotion()`
- [ ] **ผ่านมาตรฐานบอร์ดเกม 3D ทั้ง 10 ข้อใน [`/3d-guidelines.md`](./3d-guidelines.md) (หมวด 8)** *(สำหรับงานที่เกี่ยวข้องกับฉาก 3D / WebGL)*:
  - [ ] กล้อง 360° Orbit + Pitch + Pinch Zoom + Auto-Focus ชั่วคราว, ใช้ Zero-Draw Hitbox (`colorWrite: false, depthWrite: false`), ซิงก์ 2D↔3D ครบ, ใช้ `BaseModal` ที่ไม่หมุนฝืนนิ้ว และหยุดเรนเดอร์ฉากหลัง (`isPaused`) เมื่อเปิด Popup
- [ ] รันการตรวจสอบแบบคู่ขนาน:
  ```bash
  npm run build  # หรือ compile_applet
  npm run lint   # หรือ lint_applet (tsc --noEmit)
  ```
  โดยต้องผ่าน 100% ไม่มีข้อผิดพลาด (Zero Errors / Zero Warnings)
- [ ] **ผ่านมาตรฐานตั้งชื่อเกมและการ์ดหน้าหลัก (หมวด 4)**: ชื่อเกมทุกจุดใช้รูปแบบ `ชื่อไทย (English Name)` ตรงกันทั้งระบบ และบน `GameCatalogCard` แยกชื่อไทยบรรทัดเดียวด้านบน + `(English Name)` ตัวเล็กลงสีอ่อนด้านล่าง
- [ ] โทนสีและสไตล์ของเกมเป็น Light Pastel สว่างตา และ Scrollbar เป็นแบบ Slim `3px` โทนน้ำตาลคาเฟ่ไม่เกะกะ

