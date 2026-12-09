# TabletopNexus 3D Boardgame & WebGL Architecture Constitution (`3d-guidelines.md`)

มาตรฐานการออกแบบและพัฒนาฉาก 3D (Three.js / WebGL) สำหรับบอร์ดเกมบนแพลตฟอร์ม **TabletopNexus** ที่ตกผลึกจากการพัฒนาและแก้ไขปัญหาจริงทั้ง 4 เกม (**Cheese Thief หนูขโมยชีส**, **Dying Message รหัสลับสั่งตาย**, **Saboteur 2 คนแคระขุดทอง**, และ **Ayutthaya บุกเบิกอโยธยา**) เพื่อให้ทุกฉาก 3D บน iPad และมือถือทำงานลื่นไหล ควบคุมได้ 360 องศา แตะติดแม่นยำ 100% และไม่เกิดปัญหา WebGL ค้างบน iOS

---

## 1. โครงสร้างโฟลเดอร์และการแยกไฟล์ 3D (`< 800` บรรทัดต่อไฟล์)

ห้ามรวมโค้ดสร้างฉาก 3D, โมเดล, การควบคุมกล้อง และ Raycaster ไว้ในไฟล์เดียวจนเกิน **800 บรรทัด** ให้แยกโครงสร้างใน `src/components/<game-id>/three3d/` ตามความรับผิดชอบดังนี้:

```text
src/components/<game-id>/three3d/
├── <GameName>3DBoard.tsx            (Main 3D Canvas + Raycaster + Animation Loop: ~350–650 บรรทัด)
├── <GameName>3DHud.tsx              (ปุ่มควบคุมกล้อง +/−/Reset + แถบคำแนะนำ: ~80–150 บรรทัด)
├── <GameName>3DInspectModal.tsx     (BaseModal Popup ส่องโมเดล 3D แบบ 360°: ~280–480 บรรทัด)
├── <GameName>3DCardPreview.tsx      (พรีวิวโมเดลการ์ด 3D บนมือถือ: ~180–260 บรรทัด, ถ้ามี)
├── use<GameName>OrbitGestures.ts    (Custom Hook ควบคุมกล้อง 360° + Pitch + Pinch Zoom + Pan + Tap Guard)
├── <gameName>Stage.ts               (สร้างโต๊ะ/เกาะ/ถ้ำ, ไฟ 3 จุด, และอุปกรณ์ตกแต่งรอบขอบโต๊ะ)
├── <gameName>Layers.ts              (อัปเดตเลเยอร์กระดาน ไทล์ อาคาร และเป้าวางแบบแยกส่วน)
├── <gameName>3DModels.ts            (Barrel Facade ส่งออกโมเดลและรายการ Showcase)
└── models/
    ├── <gameName>Props.ts           (โมเดลอุปกรณ์ 3D แบบ Composite 3–12 ชิ้นส่วน)
    ├── <gameName>TilesAndBeacons.ts (โมเดลช่องกระดานและเป้าวางเรืองแสงพร้อม Zero-Draw Hitbox)
    └── <gameName>TexturesAndMeta.ts (แคช Procedural CanvasTexture + ข้อมูล Showcase)
```

---

## 2. มาตรฐานการควบคุมกล้อง 3D (360° Orbit, Pitch, Pinch Zoom & High-Overhead Mode)

ทุกกระดาน 3D บน iPad และมือถือต้องมอบอิสระในการสำรวจมุมมองควบคู่กับความแม่นยำในการวางหมาก:

1. **Full 360° Spherical Orbit & Vertical Pitch (โหมดมุมเอียง 3D)**:
   - **ห้ามล็อกมุมหมุนซ้าย–ขวา (`azimuth`) ไว้แค่ ±60° หรือ ±180°**: ต้องปลดล็อก `targetAzimuth` ให้หมุนได้รอบโต๊ะ 360° แบบไร้รอยต่อ (`st.targetAzimuth -= dx * 0.0085`)
   - **ลากนิ้วขึ้น–ลงต้องเป็นการก้ม–เงยกล้อง (`polar` pitch)**: คลุมช่วงมุมก้ม–เงยที่ปลอดภัย (เช่น `minPolar = 0.35`, `maxPolar = 1.24`) ไม่ให้กล้องมุดใต้โต๊ะหรือพลิกกลับหัว
2. **2-Finger Pinch-to-Zoom, Mouse Wheel & Solid HUD Buttons**:
   - เก็บพิกัดนิ้วด้วย `Map<number, { x: number; y: number }>` บน `PointerEvent` เมื่อแตะ 2 นิ้วให้คำนวณระยะห่างด้วย `Math.hypot` เพื่อซูมเข้า–ออกอย่างนุ่มนวล
   - รองรับ `onWheel` สำหรับเดสก์ท็อป/แทร็กแพด และมีปุ่ม `ZoomIn (+)`, `ZoomOut (−)`, `Reset (รีเซ็ตมุมกล้อง)` มุมขวาล่าง/บนของกรอบ 3D
   - **กฎเหล็กปุ่ม HUD เหนือแคนวาส**: คอนเทนเนอร์ของปุ่มซูม/รีเซ็ตต้องใส่ `onPointerDown={(e) => e.stopPropagation()}` เสมอ เพื่อไม่ให้การกดปุ่มทะลุไปสั่ง Raycaster บนกระดาน 3D
3. **Dual Camera Mode (มุมเอียง 3D ↔ มุมสูงวางง่าย)**:
   - สำหรับเกมที่มีการวางไทล์หรือสิ่งปลูกสร้างบนตาราง (เช่น Saboteur 2, บุกเบิกอโยธยา) ต้องมีปุ่มสลับ **`มุมเอียง 3D`** (ลาก 1 นิ้วเพื่อหมุน 360° + ก้มเงย) กับ **`มุมสูงวางง่าย`** (ลาก 1 นิ้วเพื่อแพนเลื่อนแกน X/Z ตามทิศกล้อง) โดยใช้ `THREE.MathUtils.damp` เบลนด์มุมกล้องอย่างนุ่มนวล
4. **Temporary Event Auto-Focus (แพนโฟกัสจุดล่าสุดชั่วคราวแล้วหมุนอิสระได้ต่อ)**:
   - เมื่อมีแอ็กชันใหม่บนกระดาน (เช่น ขุดอุโมงค์ใหม่, ทิ้งหินถล่ม, สร้างเรือนไทย/เจดีย์, ย้ายพายุน้ำหลาก, หรือทอยลูกเต๋า) ให้กล้องแพนจุดมอง (`lookAt`) ไปยังพิกัดนั้นชั่วคราวประมาณ **2.2–2.6 วินาที** พร้อมไฟส่องหรือเอฟเฟกต์วงแสง แล้วค่อยคลายกลับ
   - **Immediate User Override**: ทันทีที่ผู้เล่นแตะลากหรือถ่างนิ้ว (`onUserInteract`) ต้องยกเลิก Auto-Focus ทันที ห้ามกล้องดึงสู้มือนิ้วผู้เล่นเด็ดขาด
   - **Clickable Event Ticker Replay**: แถบข้อความแจ้งเหตุการณ์ล่าสุดบนหน้าจอ iPad และมือถือควรเป็นปุ่มกดได้ (มีไอคอน `Crosshair`) เพื่อให้ผู้เล่นแตะแพนกล้องกลับไปดูจุดเกิดเหตุล่าสุดซ้ำได้ตลอดเวลา
5. **Touch-Action Guard (`touch-none`)**:
   - คอนเทนเนอร์ที่ครอบแคนวาส 3D ทุกจุด (ทั้งกระดานหลัก, หน้าต่างส่องโมเดล 3D และพรีวิวการ์ด 3D) ต้องใส่คลาส `touch-none select-none` เสมอ เพื่อป้องกัน Safari บน iPad/iPhone เลื่อนหน้าเว็บขณะผู้เล่นลากหมุนโมเดล

---

## 3. กฎเหล็ก Raycaster & Zero-Draw Touch Hitboxes

บั๊กอันดับ 1 บนจอสัมผัสคือการจิ้มโมเดล 3D หรือเป้าวางไม่ติด เพราะโมเดลมีซี่บางเกินไปหรือใช้ `visible: false`

1. **ห้ามใช้ `visible: false` กับ Hitbox เด็ดขาด**:
   - ค่าเริ่มต้นของ `THREE.Raycaster` จะข้าม (`skip`) ออบเจกต์ที่มี `visible: false` ทั้งหมด ทำให้ Hitbox ที่สร้างไว้ไม่ทำงาน
   - **ต้องใช้ Zero-Draw Material เท่านั้น**:
     ```ts
     const hitboxMat = new THREE.MeshBasicMaterial({
       colorWrite: false,
       depthWrite: false,
     });
     ```
2. **ขนาด Hitbox เผื่อนิ้วสัมผัส (Generous Proxy Volumes)**:
   - ทุกเป้าวาง (Vertex, Edge, Hex, Tile Pedestal) และทุกอุปกรณ์รอบโต๊ะ (เช่น ลูกเต๋า, ถ้วย, ชแลง, โคมไฟ, เรือสำเภา, พายุ) ต้องมีรูปทรง Hitbox พื้นฐาน (`SphereGeometry`, `CylinderGeometry`, หรือ `BoxGeometry`) ขนาดใหญ่กว่าโมเดลจริงเล็กน้อยครอบไว้เสมอ และติด `userData` ให้ครบ
3. **Tap-vs-Drag Euclidean Guard (`< 10px`)**:
   - คำนวณระยะลากด้วย `Math.hypot(clientX - startX, clientY - startY)` หากเลื่อนเกิน `10px` หรือมีการแตะตั้งแต่ 2 นิ้วขึ้นไป (`wasMultiTouch = true`) ให้ถือเป็นการหมุน/ซูมกล้อง และระงับการยิง Raycaster บน `pointerup` ทันที เพื่อไม่ให้การลากหมุนโต๊ะเผลอไปกดวางไพ่หรือเปิด Popup

---

## 4. การซิงก์ 2D ↔ 3D แบบสองทิศทาง และการจัดวางพื้นที่ (Spatial Cohesion)

ปุ่มควบคุม 2D และฉาก 3D ต้องไม่แยกขาดจากกัน แต่ต้องตอบสนองซึ่งกันและกันอย่างเป็นธรรมชาติ:

1. **Bidirectional 2D ↔ 3D Interaction**:
   - **2D → 3D**: เมื่อกดเลือกปุ่มหรือการ์ด 2D ด้านล่าง (เช่น เลือกหน้าเต๋าเวลาตื่นใน Cheese Thief, กดปุ่มส่องถ้วย/คว้าชีส, กดการ์ดหลักฐานใน Dying Message, เลือกการ์ดแผนที่ส่องทองใน Saboteur) ฉาก 3D ต้องไฮไลต์โมเดลที่ตรงกัน หันกล้องโฟกัส หรือแสดงแอนิเมชันตอบสนองทันที
   - **3D → 2D / Action**: เมื่อแตะโมเดลบนฉาก 3D โดยตรง:
     - หากอยู่ในช่วงที่โมเดลนั้นเป็นแอ็กชันหลัก (เช่น แตะลูกเต๋า 3D บนจานใน Cheese Thief เพื่อเลือกเวลาตื่น, หรือแตะถาดลูกเต๋า 3D ริมเกาะในอยุธยาช่วง `roll_phase` เพื่อทอยเต๋า) ให้ทำงานแอ็กชันนั้นทันทีพร้อมซิงก์สถานะบนปุ่ม 2D
     - หากอยู่ในช่วงสำรวจปกติ การแตะโมเดล อุปกรณ์ อาคาร หรือช่องภูมิประเทศบนโต๊ะ ต้องเปิด Popup ส่องโมเดล 360° (`*3DInspectModal`) ของชิ้นนั้นอย่างแม่นยำ (เช่น แตะช่องภูมิประเทศไหนในอยุธยา ต้องเปิดโมเดลภูมิประเทศนั้นครบทั้ง 6 แบบ ไม่ใช่เด้งไปช่องเดียว)
2. **Interactive Perimeter Props & Halos**:
   - อุปกรณ์ประกอบฉากรอบขอบโต๊ะ/ขอบเหมือง (เช่น ชแลง สร้อยคอ นาฬิกาใน Dying Message หรืออีเตอร์ ตะเกียง รถราง กรงขัง หีบทองใน Saboteur) ต้องมีวงแหวนเรืองแสงจางๆ (Interactive Halo) และ Zero-Draw Hitbox เพื่อให้ผู้เล่นรู้ว่าแตะส่องดูรายละเอียด 360° ได้
3. **Spatial Layout Discipline (ห้ามโมเดลซ้อนทับกันผิดธรรมชาติ)**:
   - ตัวละครหรืออวาตาร์ผู้เล่น (เช่น หนูที่กำลังหลับใน Cheese Thief) ต้องจัดวางไว้ที่ **ขอบโต๊ะด้านนอกรัศมีจานหรือกระดานหลัก** อย่างชัดเจน ห้ามวางซ้อนทับบนจานชีสหรือทับช่องเดินหมาก

---

## 5. มาตรฐานหน้าต่างส่องโมเดล 3D (`BaseModal` 360° Turntable) และพรีวิวการ์ด 3D

หน้าต่าง Popup ส่องโมเดล 3D ทุกเกม (`*3DInspectModal.tsx`) และกรอบพรีวิวการ์ด 3D (`*3DCardPreview.tsx`) ต้องใช้มาตรฐานเดียวกัน:

1. **ครอบด้วย `src/components/ui/BaseModal.tsx` เสมอ**:
   - ใช้ `BaseModal` เพื่อให้แสดงผลเป็น Bottom Sheet บนมือถือ และ Centered Dialog บน iPad/Desktop พร้อมปุ่มปิดและคอนทราสต์ตัวอักษรที่ผ่านเกณฑ์ WCAG AA 100%
   - ใน `footer` ของ `BaseModal` ให้มีปุ่ม **`ก่อนหน้า` (`ChevronLeft`)** และ **`ถัดไป` (`ChevronRight`)** สำหรับสลับดูโมเดลชิ้นถัดไปได้ในคลิกเดียว พร้อมแถบปุ่มเลือกโมเดลด้านบน
2. **In-Place Mesh Swapping (ห้ามสร้าง WebGL Context ใหม่เมื่อเปลี่ยนแท็บโมเดล)**:
   - สร้าง `WebGLRenderer` และแท่นวาง (Pedestal) เพียงครั้งเดียวตอนเปิด Modal เมื่อผู้เล่นกดสลับแท็บโมเดล ให้ล้างเฉพาะลูกใน `subjectHolder` (`disposeThreeObject`) แล้วใส่ Mesh ชิ้นใหม่เข้าไปแทนทันที
3. **Pause Auto-Rotation While Dragging (ห้ามหมุนฝืนนิ้วผู้เล่น)**:
   - **ห้ามเขียน** `holder.rotation.y = elapsed * speed + userYaw` เพราะโมเดลจะหมุนหนีนิ้วตลอดเวลาที่ลาก
   - **วิธีที่ถูกต้อง**: เมื่อผู้เล่นกดลาก (`isDragging = true`) ให้หยุดการบวกมุมอัตโนมัติทันที และเมื่อปล่อยนิ้วให้หน่วงเวลา `resumeAutoAt = performance.now() + 1200` (1.2 วินาที) ก่อนค่อยกลับมาหมุนโชว์ช้าๆ ต่อ:
     ```ts
     if (!st.isDragging && performance.now() >= st.resumeAutoAt) {
       st.targetYaw += dt * 0.48;
     }
     const dampAlpha = 1 - Math.exp(-10 * dt);
     st.currentYaw += (st.targetYaw - st.currentYaw) * dampAlpha;
     st.currentPitch += (st.targetPitch - st.currentPitch) * dampAlpha;
     st.currentDist += (st.targetDist - st.currentDist) * dampAlpha;
     ```
4. **Full Turntable Controls**:
   - รองรับลาก 1 นิ้วหมุน 360° + ก้มเงย, ถ่าง 2 นิ้วซูมเข้า–ออก, ล้อเมาส์ซูม และมีปุ่ม `ZoomIn`, `ZoomOut`, `RotateCcw (รีเซ็ตมุมมอง)` มุมขวาบนของกรอบ 3D (พร้อม `onPointerDown={(e) => e.stopPropagation()}`)
5. **Smooth 180° Card Flip in 3D Previews**:
   - สำหรับพรีวิวไพ่ที่หมุนกลับด้าน 180° ได้ (เช่น ไพ่ขุดอุโมงค์ใน Saboteur) ให้ใช้ `THREE.MathUtils.damp` หมุน `targetRotYOffset` ไปที่ `Math.PI` อย่างนุ่มนวล แทนการลบและสร้าง Geometry ใหม่ทุกครั้งที่กดหมุน

---

## 6. การจัดการ WebGL Lifecycle, Performance & Single-Active Context (`isPaused`)

เพื่อป้องกัน Safari บน iPad และมือถือเกิดอาการเครื่องร้อน เฟรมเรตตก หรือ `webglcontextlost`:

1. **Strict Single-Active WebGL Context (`isPaused`)**:
   - ทุกคอมโพเนนต์กระดาน 3D หลักต้องรับ prop `isPaused?: boolean` และเชื่อมกับ `bundleRef.current?.setPaused(isPaused)` จาก `createBoardgameRenderer` (`src/utils/three3d/rendererCore.ts`)
   - เมื่อใดก็ตามที่มีการเปิด `*3DInspectModal`, หน้าต่างขยายแผนที่ 3D เต็มจอ, หน้าต่างส่องไพ่ 3D แบบกดค้าง, หรือ Modal หลักทับกระดาน ต้องส่ง `isPaused={true}` ให้กระดาน 3D ด้านหลังหยุดรัน `requestAnimationFrame` ทันที เพื่อให้มี WebGL Loop ที่ทำงานอยู่เพียงตัวเดียวเสมอ
2. **ห้ามใช้ `backdrop-blur` ทับบนแคนวาส WebGL**:
   - แถบ HUD, ป้ายชื่อผู้เล่น, หรือปุ่มลอยที่วางซ้อนอยู่เหนือแคนวาส 3D ต้องใช้พื้นหลังทึบหรือโปร่งแสงธรรมดา (เช่น `bg-[#091526]/95`, `bg-stone-900/95`) **ห้ามใส่ `backdrop-blur-*` เด็ดขาด** เพราะทำให้ GPU ต้องคำนวณ Gaussian Blur ทับเฟรม 3D ทุกเฟรมจนกระตุกหนักบน iPad และ Software WebGL
3. **Zero Per-Frame GC Allocations & Procedural Texture Caching**:
   - ประกาศตัวแปรคำนวณ (`const _lookTarget = new THREE.Vector3()`) ไว้นอกลูป `animate()` เสมอ ห้าม `new THREE.Vector3()` หรือสร้าง Material/Geometry ใหม่ในลูปต่อเฟรม
   - พื้นผิวที่วาดด้วย HTML5 2D Canvas (`CanvasTexture`) ต้องแคชไว้ในระดับโมดูล (`Map`), ตั้งค่า `texture.colorSpace = THREE.SRGBColorSpace`, ตั้ง `anisotropy` สูงสุดของเครื่อง และติด flag `userData: { sharedTexture: true }` เพื่อไม่ให้ถูก dispose ซ้ำโดยไม่ตั้งใจ

---

## 7. Checklist ตรวจรับงาน 3D ก่อนส่งมอบ (10-Point 3D Pre-Flight Audit)

ก่อนจบงานสร้างหรือแก้ไขฟีเจอร์ 3D ทุกครั้ง ต้องตรวจสอบครบทั้ง 10 ข้อนี้:

- [ ] **1. 360° Camera Freedom**: โหมดมุมเอียงหมุนซ้าย–ขวาได้ครบ 360° โดยไม่ติดล็อก 180°, ลากขึ้น–ลงเป็นการก้มเงย (pitch), ถ่าง 2 นิ้วซูมได้ และมีโหมดมุมสูงวางง่าย (ถ้าเป็นเกมวางไทล์/หมาก)
- [ ] **2. Protected HUD Buttons**: ปุ่ม `+`, `−`, `รีเซ็ตมุมกล้อง` บนกรอบ 3D มีขนาดสัมผัส `≥ 36–40px` และครอบด้วย `onPointerDown={(e) => e.stopPropagation()}` ไม่ทะลุไปกดกระดาน
- [ ] **3. Temporary Auto-Focus & Replay**: กล้องแพนโฟกัสจุดแอ็กชันล่าสุดชั่วคราว (~2.6s) ยกเลิกทันทีเมื่อผู้เล่นลากนิ้ว และแตะแถบเหตุการณ์ล่าสุดเพื่อแพนซ้ำได้
- [ ] **4. Zero-Draw Hitboxes**: ไม่มี `visible: false` บน Hitbox แม้แต่จุดเดียว (ใช้ `colorWrite: false, depthWrite: false` ทั้งหมด) และมี `< 10px` tap guard ป้องกันลากกล้องแล้วเผลอกด
- [ ] **5. Bidirectional 2D ↔ 3D Sync**: กดปุ่ม/การ์ด 2D แล้วฉาก 3D ไฮไลต์/ขยับตอบสนอง และแตะโมเดล 3D บนโต๊ะเพื่อทำแอ็กชัน (เช่น ทอยเต๋า/เลือกเต๋า) หรือเปิดส่อง 360° ได้ครบทุกชิ้นและทุกภูมิประเทศ
- [ ] **6. Clean Spatial Perimeter**: โมเดลตัวละคร/อวาตาร์และอุปกรณ์รอบโต๊ะจัดวางอย่างเหมาะสมนอกรัศมีจานหรือกระดานหลัก ไม่ซ้อนทับกันผิดธรรมชาติ
- [ ] **7. Standardized `BaseModal` Inspector**: หน้าต่างส่องโมเดล 3D ใช้ `BaseModal` มีปุ่มก่อนหน้า/ถัดไป, ซูม 2 นิ้ว/ปุ่มซูม/รีเซ็ต และหยุดหมุนอัตโนมัติทันทีที่ผู้เล่นลากนิ้ว (รอ 1.2s หลังปล่อยนิ้วค่อยหมุนต่อ)
- [ ] **8. Single-Active WebGL (`isPaused`)**: กระดาน 3D หลักหยุดเรนเดอร์ (`isPaused={true}`) ทันทีเมื่อเปิด Popup ส่องโมเดล 3D หรือ Modal ที่ซ้อนทับ
- [ ] **9. Zero `backdrop-blur` Over WebGL & `touch-none`**: ไม่มี `backdrop-blur` ซ้อนทับแคนวาส 3D และกรอบ 3D ทุกจุดใส่ `touch-none select-none`
- [ ] **10. Strict `< 800` Lines & Zero Lint/Build Errors**: ทุกไฟล์ในโฟลเดอร์ `three3d/` และคอมโพเนนต์ที่เกี่ยวข้องมีขนาดต่ำกว่า 800 บรรทัด และผ่าน `compile_applet` + `lint_applet` 100%
