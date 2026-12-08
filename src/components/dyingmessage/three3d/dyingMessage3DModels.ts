import * as THREE from 'three';
import { DyingMessageEvidenceCard } from '../../../data/dyingMessageCards';

export type Evidence3DPropArchetype =
  | 'crowbar'
  | 'necklace'
  | 'shirt'
  | 'glasses'
  | 'cap_hat'
  | 'watch_bracelet'
  | 'keys'
  | 'phone_tablet'
  | 'drink_cup'
  | 'earphones'
  | 'bag_wallet'
  | 'shoes'
  | 'mask_grooming'
  | 'ring_earring'
  | 'magnifying_glass'
  | 'gesture_hand'
  | 'avatar_badge'
  | 'crime_dagger';

export interface Evidence3DPropDescriptor {
  archetype: Evidence3DPropArchetype;
  labelTh: string;
  primaryColorHex: number;
  accentColorHex: number;
  metalness: number;
}

/**
 * Classifies any of the 200 Dying Message cards into a rich procedural 3D object archetype
 * with tailored material color palettes matching the card text (e.g. black/white/blue/red shirts,
 * gold/silver necklaces, crowbars, keys, phones, cups, hats, glasses).
 */
export function resolveCard3DPropDescriptor(
  card: DyingMessageEvidenceCard
): Evidence3DPropDescriptor {
  const text = `${card.id} ${card.titleTh} ${card.subtitleTh} ${card.hintPrompt}`.toLowerCase();

  // Detect color hints from card text
  let primaryHex = 0x38bdf8;
  let accentHex = 0xfbbf24;

  if (text.includes('ดำ') || text.includes('dark') || text.includes('black')) {
    primaryHex = 0x1e293b;
    accentHex = 0x94a3b8;
  } else if (text.includes('ขาว') || text.includes('white') || text.includes('light')) {
    primaryHex = 0xf8fafc;
    accentHex = 0x38bdf8;
  } else if (text.includes('แดง') || text.includes('ชมพู') || text.includes('ส้ม') || text.includes('warm') || text.includes('red')) {
    primaryHex = 0xe11d48;
    accentHex = 0xfda4af;
  } else if (text.includes('ฟ้า') || text.includes('น้ำเงิน') || text.includes('เขียว') || text.includes('cool') || text.includes('blue') || text.includes('ยีนส์') || text.includes('denim')) {
    primaryHex = 0x0284c7;
    accentHex = 0x7dd3fc;
  } else if (text.includes('พาสเทล') || text.includes('ม่วง') || text.includes('pastel')) {
    primaryHex = 0xa855f7;
    accentHex = 0xf0abfc;
  } else if (text.includes('ทอง') || text.includes('เหลือง') || text.includes('gold')) {
    primaryHex = 0xf59e0b;
    accentHex = 0xfef08a;
  }

  // 1. Crowbar / Tool / Weapon
  if (
    text.includes('ชแลง') ||
    text.includes('crowbar') ||
    text.includes('งัด') ||
    text.includes('เครื่องมือ')
  ) {
    return {
      archetype: 'crowbar',
      labelTh: 'ชแลงเหล็กงัดแงะ 3D',
      primaryColorHex: 0xdc2626,
      accentColorHex: 0x94a3b8,
      metalness: 0.85,
    };
  }

  // 2. Necklace / Lanyard / Pendant (สร้อยคอ / สายคล้อง)
  if (
    text.includes('necklace') ||
    text.includes('สร้อยคอ') ||
    text.includes('สายคล้อง') ||
    text.includes('จี้') ||
    text.includes('lanyard')
  ) {
    return {
      archetype: 'necklace',
      labelTh: 'สร้อยคอพร้อมจี้ 3D',
      primaryColorHex: 0xfbbf24,
      accentColorHex: 0x38bdf8,
      metalness: 0.92,
    };
  }

  // 3. Watch / Bracelet / Wristband (นาฬิกา / กำไล / สร้อยข้อมือ)
  if (
    text.includes('watch') ||
    text.includes('bracelet') ||
    text.includes('นาฬิกา') ||
    text.includes('กำไล') ||
    text.includes('สร้อยข้อมือ') ||
    text.includes('ข้อมือ')
  ) {
    return {
      archetype: 'watch_bracelet',
      labelTh: 'นาฬิกา & สร้อยข้อมือ 3D',
      primaryColorHex: 0xd97706,
      accentColorHex: 0xf8fafc,
      metalness: 0.85,
    };
  }

  // 4. Ring / Earring (แหวน / ต่างหู)
  if (
    text.includes('ring') ||
    text.includes('earring') ||
    text.includes('แหวน') ||
    text.includes('ต่างหู') ||
    text.includes('ตุ้มหู')
  ) {
    return {
      archetype: 'ring_earring',
      labelTh: 'แหวน & เครื่องประดับเพชร 3D',
      primaryColorHex: 0xfbbf24,
      accentColorHex: 0x67e8f9,
      metalness: 0.9,
    };
  }

  // 5. Glasses / Sunglasses / Glasses Case (แว่นตา / กล่องแว่น)
  if (
    text.includes('glasses') ||
    text.includes('แว่น') ||
    text.includes('สายตา')
  ) {
    return {
      archetype: 'glasses',
      labelTh: 'แว่นตากรอบโลหะ 3D',
      primaryColorHex: 0x1e293b,
      accentColorHex: 0x38bdf8,
      metalness: 0.78,
    };
  }

  // 6. Shirt / Jacket / Hoodie / Sweater / Collar / Sleeve (เสื้อ / เสื้อคลุม / แขนยาว)
  if (
    text.includes('shirt') ||
    text.includes('เสื้อ') ||
    text.includes('jacket') ||
    text.includes('hoodie') ||
    text.includes('ฮู้ด') ||
    text.includes('ปกคอ') ||
    text.includes('แขนสั้น') ||
    text.includes('แขนยาว') ||
    text.includes('ลายทาง') ||
    text.includes('ลายสก๊อต') ||
    text.includes('ยีนส์') ||
    text.includes('กระดุม') ||
    text.includes('คลุมโทน')
  ) {
    return {
      archetype: 'shirt',
      labelTh: 'เสื้อผ้าเครื่องแต่งกาย 3D',
      primaryColorHex: primaryHex,
      accentColorHex: accentHex,
      metalness: 0.15,
    };
  }

  // 7. Cap / Hat / Hair (หมวก / ทรงผม)
  if (
    text.includes('cap') ||
    text.includes('hat') ||
    text.includes('หมวก') ||
    text.includes('ผม') ||
    text.includes('hair') ||
    text.includes('หน้าม้า') ||
    text.includes('มัดผม')
  ) {
    return {
      archetype: 'cap_hat',
      labelTh: 'หมวกแก๊ป & ทรงผม 3D',
      primaryColorHex: primaryHex === 0x38bdf8 ? 0x1d4ed8 : primaryHex,
      accentColorHex: 0xfbbf24,
      metalness: 0.2,
    };
  }

  // 8. Keys / Keychain (พวงกุญแจรถ / กุญแจบ้าน)
  if (
    text.includes('key') ||
    text.includes('กุญแจ') ||
    text.includes('รีโมต')
  ) {
    return {
      archetype: 'keys',
      labelTh: 'พวงกุญแจและรีโมต 3D',
      primaryColorHex: 0xeab308,
      accentColorHex: 0x1e293b,
      metalness: 0.88,
    };
  }

  // 9. Phone / Tablet / iPad / Charger / Powerbank
  if (
    text.includes('phone') ||
    text.includes('ipad') ||
    text.includes('tablet') ||
    text.includes('มือถือ') ||
    text.includes('เคส') ||
    text.includes('สายชาร์จ') ||
    text.includes('พาวเวอร์แบงก์') ||
    text.includes('หน้าจอ') ||
    text.includes('แบต')
  ) {
    return {
      archetype: 'phone_tablet',
      labelTh: 'สมาร์ตโฟน & แท็บเล็ต 3D',
      primaryColorHex: 0x0f172a,
      accentColorHex: 0x38bdf8,
      metalness: 0.72,
    };
  }

  // 10. Drink / Cup / Glass / Straw / Snack (แก้วน้ำ / กาแฟ / ขวดน้ำ / ขนม)
  if (
    text.includes('drink') ||
    text.includes('cup') ||
    text.includes('glass') ||
    text.includes('แก้ว') ||
    text.includes('น้ำ') ||
    text.includes('กาแฟ') ||
    text.includes('ชา') ||
    text.includes('หลอด') ||
    text.includes('ขนม')
  ) {
    return {
      archetype: 'drink_cup',
      labelTh: 'แก้วเครื่องดื่มเย็น 3D',
      primaryColorHex: 0xf43f5e,
      accentColorHex: 0xfef3c7,
      metalness: 0.25,
    };
  }

  // 11. Earphones / AirPods / Audio (หูฟัง / ลำโพง)
  if (
    text.includes('ear') ||
    text.includes('airpod') ||
    text.includes('หูฟัง') ||
    text.includes('เพลง')
  ) {
    return {
      archetype: 'earphones',
      labelTh: 'หูฟังไร้สายและเคส 3D',
      primaryColorHex: 0xf8fafc,
      accentColorHex: 0x38bdf8,
      metalness: 0.35,
    };
  }

  // 12. Bag / Wallet / Purse / Cardholder (กระเป๋า / กระเป๋าสตางค์)
  if (
    text.includes('bag') ||
    text.includes('wallet') ||
    text.includes('กระเป๋า') ||
    text.includes('บัตร')
  ) {
    return {
      archetype: 'bag_wallet',
      labelTh: 'กระเป๋าพกพา 3D',
      primaryColorHex: 0x7c2d12,
      accentColorHex: 0xfbbf24,
      metalness: 0.3,
    };
  }

  // 13. Shoes / Socks / Pants (รองเท้า / ถุงเท้า / กางเกง)
  if (
    text.includes('shoe') ||
    text.includes('sock') ||
    text.includes('รองเท้า') ||
    text.includes('ถุงเท้า') ||
    text.includes('กางเกง')
  ) {
    return {
      archetype: 'shoes',
      labelTh: 'รองเท้าสนีกเกอร์ 3D',
      primaryColorHex: 0xe11d48,
      accentColorHex: 0xf8fafc,
      metalness: 0.2,
    };
  }

  // 14. Mask / Inhaler / Sanitizer / Tissue / Fan (ยาดม / สเปรย์ / แมสก์ / พัดลม)
  if (
    text.includes('ยาดม') ||
    text.includes('สเปรย์') ||
    text.includes('แอลกอฮอล์') ||
    text.includes('แมสก์') ||
    text.includes('ทิชชู่') ||
    text.includes('พัดลม') ||
    text.includes('ลิป')
  ) {
    return {
      archetype: 'mask_grooming',
      labelTh: 'ขวดสเปรย์ & ของพกพา 3D',
      primaryColorHex: 0x10b981,
      accentColorHex: 0xf8fafc,
      metalness: 0.35,
    };
  }

  // Category fallbacks
  if (card.category === 'appearance') {
    return {
      archetype: 'shirt',
      labelTh: 'เสื้อผ้า & การแต่งกาย 3D',
      primaryColorHex: primaryHex,
      accentColorHex: accentHex,
      metalness: 0.2,
    };
  }
  if (card.category === 'lifestyle') {
    return {
      archetype: 'magnifying_glass',
      labelTh: 'แว่นขยายตรวจของใช้ 3D',
      primaryColorHex: 0xd97706,
      accentColorHex: 0x38bdf8,
      metalness: 0.85,
    };
  }
  if (card.category === 'personality') {
    return {
      archetype: 'gesture_hand',
      labelTh: 'หุ่นจำลองภาษากาย 3D',
      primaryColorHex: 0xf59e0b,
      accentColorHex: 0xa855f7,
      metalness: 0.4,
    };
  }

  return {
    archetype: 'avatar_badge',
    labelTh: 'ตราสัญลักษณ์อวตาร 3D',
    primaryColorHex: 0x8b5cf6,
    accentColorHex: 0xfbbf24,
    metalness: 0.75,
  };
}

/**
 * 1) Procedural 3D Crowbar (ชแลงเหล็กงัดแงะ 3D):
 * Built from a curved steel bar (TubeGeometry), flattened beveled chisel pry tip,
 * clawed fork head with nail-puller notch, and textured red grip sleeve.
 */
export function createProcedural3DCrowbar(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const redPaintMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.38,
    metalness: 0.72,
  });
  const rawSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.92,
  });
  const darkGripMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.25,
  });

  // Main curved steel shaft with J-hook gooseneck
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.04, 0),
    new THREE.Vector3(-0.2, 0.04, 0),
    new THREE.Vector3(0.32, 0.05, 0),
    new THREE.Vector3(0.52, 0.14, 0),
    new THREE.Vector3(0.56, 0.28, 0),
    new THREE.Vector3(0.42, 0.34, 0),
  ]);
  const shaftGeo = new THREE.TubeGeometry(path, 32, 0.045, 10, false);
  const shaftMesh = new THREE.Mesh(shaftGeo, redPaintMat);
  shaftMesh.castShadow = true;
  group.add(shaftMesh);

  // Ribbed black rubberized hand grip in middle
  const gripGeo = new THREE.CylinderGeometry(0.054, 0.054, 0.44, 12);
  gripGeo.rotateZ(Math.PI / 2);
  const gripMesh = new THREE.Mesh(gripGeo, darkGripMat);
  gripMesh.position.set(-0.08, 0.04, 0);
  gripMesh.castShadow = true;
  group.add(gripMesh);

  // Left end: Flat angled chisel wedge tip
  const chiselGeo = new THREE.BoxGeometry(0.18, 0.022, 0.11);
  const chiselMesh = new THREE.Mesh(chiselGeo, rawSteelMat);
  chiselMesh.position.set(-0.68, 0.035, 0);
  chiselMesh.rotation.z = 0.14;
  chiselMesh.castShadow = true;
  group.add(chiselMesh);

  // Right gooseneck end: Dual-prong pry claw with V-notch
  const leftProng = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.026, 0.042),
    rawSteelMat
  );
  leftProng.position.set(0.34, 0.34, 0.034);
  leftProng.rotation.z = -0.18;
  group.add(leftProng);

  const rightProng = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.026, 0.042),
    rawSteelMat
  );
  rightProng.position.set(0.34, 0.34, -0.034);
  rightProng.rotation.z = -0.18;
  group.add(rightProng);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 2) Procedural 3D Necklace & Gemstone Pendant (สร้อยคอพร้อมจี้เพชร 3D):
 * Multi-part chain links ring, golden bail clasp, faceted octahedron crystal gem,
 * and velvet display stand base.
 */
export function createProcedural3DNecklace(
  primaryHex = 0xfbbf24,
  gemHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.16,
    metalness: 0.94,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: gemHex,
    roughness: 0.08,
    metalness: 0.35,
    emissive: gemHex,
    emissiveIntensity: 0.25,
  });

  // Main draped chain torus
  const chainGeo = new THREE.TorusGeometry(0.38, 0.024, 14, 48);
  const chainMesh = new THREE.Mesh(chainGeo, goldMat);
  chainMesh.rotation.x = Math.PI * 0.36;
  chainMesh.position.y = 0.24;
  chainMesh.castShadow = true;
  group.add(chainMesh);

  // Decorative chain beads along the necklace loop
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 10, 10),
      goldMat
    );
    bead.position.set(
      Math.cos(angle) * 0.38,
      0.24 - Math.sin(angle) * 0.16,
      Math.sin(angle) * 0.34
    );
    bead.castShadow = true;
    group.add(bead);
  }

  // Golden pendant bail loop at the front bottom of the chain
  const bailMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.016, 10, 20),
    goldMat
  );
  bailMesh.position.set(0, 0.1, 0.36);
  group.add(bailMesh);

  // Faceted diamond/sapphire pendant (Octahedron + Bezel setting)
  const bezelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.09, 0.04, 8),
    goldMat
  );
  bezelMesh.position.set(0, 0.06, 0.42);
  bezelMesh.rotation.x = Math.PI * 0.25;
  group.add(bezelMesh);

  const gemMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    gemMat
  );
  gemMesh.position.set(0, 0.05, 0.45);
  gemMesh.scale.set(1, 1.35, 0.75);
  gemMesh.castShadow = true;
  group.add(gemMesh);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 3) Procedural 3D Shirt / Jacket / Collar Garment (เสื้อคอปก / เสื้อเชิ้ต / ฮู้ด 3D):
 * Extruded torso silhouette, left & right angled sleeves, folded collar flaps,
 * breast pocket, and vertical placket buttons.
 */
export function createProcedural3DShirt(
  primaryHex = 0x0284c7,
  accentHex = 0xf8fafc,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const fabricMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.68,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.45,
    metalness: 0.15,
  });

  // Extruded 3D Shirt Torso
  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-0.34, -0.38);
  torsoShape.lineTo(0.34, -0.38);
  torsoShape.lineTo(0.36, 0.26);
  torsoShape.lineTo(0.16, 0.38);
  torsoShape.quadraticCurveTo(0, 0.28, -0.16, 0.38);
  torsoShape.lineTo(-0.36, 0.26);
  torsoShape.closePath();

  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  torsoGeo.center();
  const torsoMesh = new THREE.Mesh(torsoGeo, fabricMat);
  torsoMesh.castShadow = true;
  group.add(torsoMesh);

  // Left and Right 3D Sleeves
  const sleeveGeo = new THREE.CylinderGeometry(0.11, 0.135, 0.36, 14);
  const leftSleeve = new THREE.Mesh(sleeveGeo, fabricMat);
  leftSleeve.position.set(-0.44, 0.11, 0);
  leftSleeve.rotation.z = -0.68;
  leftSleeve.castShadow = true;
  group.add(leftSleeve);

  const rightSleeve = new THREE.Mesh(sleeveGeo, fabricMat);
  rightSleeve.position.set(0.44, 0.11, 0);
  rightSleeve.rotation.z = 0.68;
  rightSleeve.castShadow = true;
  group.add(rightSleeve);

  // Folded Collar Wings
  const collarWingGeo = new THREE.BoxGeometry(0.17, 0.09, 0.18);
  const leftCollar = new THREE.Mesh(collarWingGeo, trimMat);
  leftCollar.position.set(-0.11, 0.34, 0.03);
  leftCollar.rotation.set(0.2, 0.2, -0.42);
  group.add(leftCollar);

  const rightCollar = new THREE.Mesh(collarWingGeo, trimMat);
  rightCollar.position.set(0.11, 0.34, 0.03);
  rightCollar.rotation.set(0.2, -0.2, 0.42);
  group.add(rightCollar);

  // Chest Pocket + 4 Front Buttons
  const pocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.16, 0.03),
    trimMat
  );
  pocket.position.set(0.16, 0.08, 0.095);
  group.add(pocket);

  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12),
      trimMat
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.18 - i * 0.14, 0.1);
    group.add(btn);
  }

  group.position.y = 0.28;
  group.scale.setScalar(scale);
  return group;
}

/**
 * 4) Procedural 3D Eyeglasses (แว่นตากรอบโลหะ/อะซิเตท 3D):
 * Left & right rims, translucent tinted lenses, nose bridge arch, and folded temple arms.
 */
export function createProcedural3DGlasses(
  frameHex = 0x1e293b,
  lensHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameHex,
    roughness: 0.24,
    metalness: 0.82,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: lensHex,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.48,
  });

  // Left & Right Lens Rims
  const rimGeo = new THREE.TorusGeometry(0.19, 0.026, 12, 32);
  const leftRim = new THREE.Mesh(rimGeo, frameMat);
  leftRim.position.set(-0.24, 0.2, 0.14);
  leftRim.castShadow = true;
  group.add(leftRim);

  const rightRim = new THREE.Mesh(rimGeo, frameMat);
  rightRim.position.set(0.24, 0.2, 0.14);
  rightRim.castShadow = true;
  group.add(rightRim);

  // Lenses
  const lensGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.015, 24);
  lensGeo.rotateX(Math.PI / 2);
  const leftLens = new THREE.Mesh(lensGeo, lensMat);
  leftLens.position.copy(leftRim.position);
  group.add(leftLens);

  const rightLens = new THREE.Mesh(lensGeo, lensMat);
  rightLens.position.copy(rightRim.position);
  group.add(rightLens);

  // Nose Bridge
  const bridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.12, 10),
    frameMat
  );
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.24, 0.15);
  group.add(bridge);

  // Temple Arms extending back
  const templeGeo = new THREE.BoxGeometry(0.025, 0.03, 0.52);
  const leftTemple = new THREE.Mesh(templeGeo, frameMat);
  leftTemple.position.set(-0.43, 0.22, -0.11);
  group.add(leftTemple);

  const rightTemple = new THREE.Mesh(templeGeo, frameMat);
  rightTemple.position.set(0.43, 0.22, -0.11);
  group.add(rightTemple);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 5) Procedural 3D Car & House Keys with Keyring & Fob (พวงกุญแจรถและกุญแจบ้าน 3D)
 */
export function createProcedural3DKeys(
  metalHex = 0xfbbf24,
  fobHex = 0x1e293b,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: metalHex,
    roughness: 0.18,
    metalness: 0.92,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.95,
  });
  const fobMat = new THREE.MeshStandardMaterial({
    color: fobHex,
    roughness: 0.4,
    metalness: 0.3,
  });
  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.3,
    emissive: 0xef4444,
    emissiveIntensity: 0.3,
  });

  // Split Keyring Torus
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.022, 12, 28),
    chromeMat
  );
  ring.rotation.x = Math.PI * 0.35;
  ring.position.set(0, 0.22, -0.18);
  group.add(ring);

  // Brass House Key (Bow + Blade + Notched Teeth)
  const keyGroup = new THREE.Group();
  const keyBow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16),
    brassMat
  );
  keyBow.position.set(0, 0, -0.05);
  keyGroup.add(keyBow);

  const keyBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.025, 0.38),
    brassMat
  );
  keyBlade.position.set(0, 0, 0.2);
  keyGroup.add(keyBlade);

  for (let i = 0; i < 3; i++) {
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.025, 0.045),
      brassMat
    );
    tooth.position.set(0.045, 0, 0.16 + i * 0.08);
    keyGroup.add(tooth);
  }
  keyGroup.position.set(-0.14, 0.14, 0.04);
  keyGroup.rotation.set(0.2, -0.35, 0.1);
  group.add(keyGroup);

  // Car Remote Fob
  const fobGroup = new THREE.Group();
  const fobBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.38),
    fobMat
  );
  fobGroup.add(fobBody);

  const lockBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.025, 14),
    buttonMat
  );
  lockBtn.position.set(0, 0.045, -0.04);
  fobGroup.add(lockBtn);

  fobGroup.position.set(0.16, 0.13, 0.08);
  fobGroup.rotation.set(0.18, 0.32, -0.08);
  group.add(fobGroup);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 6) Procedural 3D Smartphone / iPad Tablet (สมาร์ตโฟนและไอแพด 3D)
 */
export function createProcedural3DPhoneTablet(
  chassisHex = 0x1e293b,
  screenHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: chassisHex,
    roughness: 0.25,
    metalness: 0.82,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: screenHex,
    roughness: 0.12,
    metalness: 0.15,
    emissive: screenHex,
    emissiveIntensity: 0.35,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.2,
  });

  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.055, 0.78),
    bodyMat
  );
  chassis.castShadow = true;
  group.add(chassis);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.015, 0.72),
    bezelMat
  );
  bezel.position.y = 0.026;
  group.add(bezel);

  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.018, 0.66),
    screenMat
  );
  screen.position.y = 0.028;
  group.add(screen);

  // Camera island on back/corner
  const camBump = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.025, 14),
    bodyMat
  );
  camBump.position.set(0, 0.03, -0.31);
  group.add(camBump);

  group.position.y = 0.18;
  group.rotation.set(0.32, -0.25, 0.12);
  group.scale.setScalar(scale);
  return group;
}

/**
 * 7) Procedural 3D Cafe Drink Cup with Dome Lid & Straw (แก้วน้ำ/กาแฟพร้อมหลอดดูด 3D)
 */
export function createProcedural3DDrinkCup(
  cupHex = 0xf43f5e,
  sleeveHex = 0xd97706,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const cupMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.3,
    metalness: 0.1,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: sleeveHex,
    roughness: 0.75,
  });
  const strawMat = new THREE.MeshStandardMaterial({
    color: cupHex,
    roughness: 0.25,
  });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    transparent: true,
    opacity: 0.65,
  });

  // Tapered Cup Body
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.17, 0.56, 24),
    cupMat
  );
  body.position.y = 0.28;
  body.castShadow = true;
  group.add(body);

  // Cardboard grip sleeve
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225, 0.195, 0.22, 24),
    sleeveMat
  );
  sleeve.position.y = 0.28;
  group.add(sleeve);

  // Rim & Dome Lid
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.022, 10, 28),
    cupMat
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.56;
  group.add(rim);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.235, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
    domeMat
  );
  dome.position.y = 0.56;
  group.add(dome);

  // Angled Straw
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.45, 12),
    strawMat
  );
  straw.position.set(0.05, 0.68, 0);
  straw.rotation.z = -0.22;
  group.add(straw);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 8) Procedural 3D Baseball Cap / Hat (หมวกแก๊ป 3D)
 */
export function createProcedural3DCapHat(
  crownHex = 0x1d4ed8,
  visorHex = 0xfbbf24,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const crownMat = new THREE.MeshStandardMaterial({
    color: crownHex,
    roughness: 0.65,
    metalness: 0.1,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorHex,
    roughness: 0.5,
    metalness: 0.15,
  });

  // Hemisphere Crown
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    crownMat
  );
  crown.position.y = 0.08;
  crown.castShadow = true;
  group.add(crown);

  // Top Button
  const topBtn = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 12, 12),
    visorMat
  );
  topBtn.position.set(0, 0.4, 0);
  group.add(topBtn);

  // Curved Front Visor Bill
  const visorGeo = new THREE.CylinderGeometry(
    0.33,
    0.35,
    0.032,
    24,
    1,
    false,
    -Math.PI * 0.35,
    Math.PI * 0.7
  );
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.09, 0.14);
  visor.rotation.x = 0.12;
  visor.castShadow = true;
  group.add(visor);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 9) Procedural 3D Wristwatch & Bracelet (นาฬิกาข้อมือและกำไล 3D)
 */
export function createProcedural3DWatchBracelet(
  bandHex = 0xd97706,
  dialHex = 0x0f172a,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const metalMat = new THREE.MeshStandardMaterial({
    color: bandHex,
    roughness: 0.2,
    metalness: 0.9,
  });
  const dialMat = new THREE.MeshStandardMaterial({
    color: dialHex,
    roughness: 0.18,
    metalness: 0.4,
  });
  const handMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.3,
  });

  // Strap Torus
  const strap = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.055, 12, 32),
    metalMat
  );
  strap.rotation.y = Math.PI / 2;
  strap.position.y = 0.28;
  strap.castShadow = true;
  group.add(strap);

  // Watch Case & Bezel
  const watchCase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.07, 24),
    metalMat
  );
  watchCase.position.set(0, 0.46, 0.14);
  watchCase.rotation.x = Math.PI * 0.28;
  group.add(watchCase);

  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.076, 24),
    dialMat
  );
  dial.position.copy(watchCase.position);
  dial.rotation.copy(watchCase.rotation);
  group.add(dial);

  // Watch Hands
  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.085, 0.09),
    handMat
  );
  hourHand.position.set(0, 0.49, 0.17);
  hourHand.rotation.x = Math.PI * 0.28;
  group.add(hourHand);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 10) Procedural 3D Detective Magnifying Glass (แว่นขยายสืบสวนทองเหลือง 3D)
 */
export function createProcedural3DMagnifyingGlass(
  rimHex = 0xd97706,
  glassHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: rimHex,
    roughness: 0.2,
    metalness: 0.9,
  });
  const woodHandleMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.55,
    metalness: 0.15,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: glassHex,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.45,
  });

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.032, 14, 32),
    brassMat
  );
  rim.rotation.x = Math.PI * 0.32;
  rim.position.set(0, 0.26, -0.08);
  rim.castShadow = true;
  group.add(rim);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.02, 24),
    lensMat
  );
  lens.rotation.x = Math.PI * 0.82;
  lens.position.copy(rim.position);
  group.add(lens);

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.048, 0.42, 16),
    woodHandleMat
  );
  handle.rotation.x = Math.PI * 0.32;
  handle.position.set(0, 0.09, 0.28);
  handle.castShadow = true;
  group.add(handle);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 11) Procedural 3D Diamond Ring & Earrings Set (แหวนเพชรและต่างหู 3D)
 */
export function createProcedural3DRingEarring(
  bandHex = 0xfbbf24,
  gemHex = 0x67e8f9,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: bandHex,
    roughness: 0.15,
    metalness: 0.95,
  });
  const diamondMat = new THREE.MeshStandardMaterial({
    color: gemHex,
    roughness: 0.05,
    metalness: 0.3,
    emissive: gemHex,
    emissiveIntensity: 0.3,
  });

  const ringBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.035, 14, 32),
    goldMat
  );
  ringBand.position.y = 0.24;
  ringBand.castShadow = true;
  group.add(ringBand);

  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    diamondMat
  );
  diamond.position.set(0, 0.51, 0);
  diamond.castShadow = true;
  group.add(diamond);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 12) Procedural 3D Sneaker Shoe (รองเท้าสนีกเกอร์ 3D)
 */
export function createProcedural3DShoes(
  upperHex = 0xe11d48,
  soleHex = 0xf8fafc,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const upperMat = new THREE.MeshStandardMaterial({
    color: upperHex,
    roughness: 0.55,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: soleHex,
    roughness: 0.4,
  });

  const sole = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.08, 0.64),
    soleMat
  );
  sole.position.y = 0.04;
  sole.castShadow = true;
  group.add(sole);

  const vamp = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.125, 0.32, 8, 16),
    upperMat
  );
  vamp.rotation.x = Math.PI / 2;
  vamp.position.set(0, 0.14, 0.04);
  vamp.castShadow = true;
  group.add(vamp);

  const ankleCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.13, 0.22, 16),
    upperMat
  );
  ankleCollar.position.set(0, 0.24, -0.14);
  group.add(ankleCollar);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 13) Procedural 3D Bag / Briefcase / Wallet (กระเป๋าพกพา 3D)
 */
export function createProcedural3DBagWallet(
  leatherHex = 0x7c2d12,
  claspHex = 0xfbbf24,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const leatherMat = new THREE.MeshStandardMaterial({
    color: leatherHex,
    roughness: 0.58,
    metalness: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: claspHex,
    roughness: 0.2,
    metalness: 0.9,
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.38, 0.18),
    leatherMat
  );
  body.position.y = 0.19;
  body.castShadow = true;
  group.add(body);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.025, 10, 24, Math.PI),
    leatherMat
  );
  handle.position.set(0, 0.38, 0);
  group.add(handle);

  const clasp1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.08, 0.04),
    goldMat
  );
  clasp1.position.set(-0.14, 0.25, 0.095);
  group.add(clasp1);

  const clasp2 = clasp1.clone();
  clasp2.position.x = 0.14;
  group.add(clasp2);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 14) Procedural 3D Wireless Earphones & Charging Case (หูฟังไร้สาย 3D)
 */
export function createProcedural3DEarphones(
  caseHex = 0xf8fafc,
  accentHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const whiteMat = new THREE.MeshStandardMaterial({
    color: caseHex,
    roughness: 0.2,
    metalness: 0.15,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.6,
  });

  const chargingCase = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.18, 0.16, 10, 20),
    whiteMat
  );
  chargingCase.position.set(-0.14, 0.24, 0);
  chargingCase.castShadow = true;
  group.add(chargingCase);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), ledMat);
  led.position.set(-0.14, 0.24, 0.18);
  group.add(led);

  // Floating earbud
  const budHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 14, 14),
    whiteMat
  );
  budHead.position.set(0.2, 0.34, 0.06);
  group.add(budHead);

  const budStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.22, 12),
    whiteMat
  );
  budStem.position.set(0.2, 0.22, 0.06);
  group.add(budStem);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 15) Procedural 3D Sanitizer Spray / Inhaler Tube (ขวดสเปรย์ & ยาดม 3D)
 */
export function createProcedural3DMaskGrooming(
  bottleHex = 0x10b981,
  capHex = 0xf8fafc,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const bottleMat = new THREE.MeshStandardMaterial({
    color: bottleHex,
    roughness: 0.25,
    metalness: 0.2,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: capHex,
    roughness: 0.3,
  });

  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.44, 20),
    bottleMat
  );
  cylinder.position.y = 0.22;
  cylinder.castShadow = true;
  group.add(cylinder);

  const nozzleNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 0.1, 16),
    capMat
  );
  nozzleNeck.position.y = 0.48;
  group.add(nozzleNeck);

  const sprayHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.09, 0.16),
    capMat
  );
  sprayHead.position.set(0, 0.56, 0.03);
  group.add(sprayHead);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 16) Procedural 3D Suspect Gesture Bust / Pointing Figurine (หุ่นจำลองภาษากาย 3D)
 */
export function createProcedural3DGestureBust(
  bodyHex = 0xf59e0b,
  accentHex = 0xa855f7,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const mainMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.35,
    metalness: 0.4,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.2,
    emissive: accentHex,
    emissiveIntensity: 0.25,
  });

  const shoulders = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, 0.32, 20),
    mainMat
  );
  shoulders.position.y = 0.16;
  shoulders.castShadow = true;
  group.add(shoulders);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 20), mainMat);
  head.position.y = 0.47;
  head.castShadow = true;
  group.add(head);

  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.02, 10, 28),
    glowMat
  );
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.y = 0.48;
  group.add(haloRing);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 17) Procedural 3D Avatar Star Emblem Badge (ตราสัญลักษณ์อวตาร 3D)
 */
export function createProcedural3DAvatarBadge(
  primaryHex = 0x8b5cf6,
  goldHex = 0xfbbf24,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const shieldMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.25,
    metalness: 0.65,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: goldHex,
    roughness: 0.18,
    metalness: 0.92,
  });

  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.22, 0.08, 6),
    shieldMat
  );
  shield.rotation.x = Math.PI * 0.35;
  shield.position.y = 0.26;
  shield.castShadow = true;
  group.add(shield);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.028, 10, 6),
    goldMat
  );
  rim.rotation.x = Math.PI * 0.35;
  rim.position.y = 0.26;
  group.add(rim);

  const coreGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    goldMat
  );
  coreGem.position.set(0, 0.28, 0.05);
  group.add(coreGem);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Master Factory: Builds the 3D prop model corresponding to any Dying Message card!
 */
export function create3DPropForEvidenceCard(
  card: DyingMessageEvidenceCard,
  scale = 1
): { group: THREE.Group; descriptor: Evidence3DPropDescriptor } {
  const descriptor = resolveCard3DPropDescriptor(card);
  let group: THREE.Group;

  switch (descriptor.archetype) {
    case 'crowbar':
      group = createProcedural3DCrowbar(scale);
      break;
    case 'necklace':
      group = createProcedural3DNecklace(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'shirt':
      group = createProcedural3DShirt(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'glasses':
      group = createProcedural3DGlasses(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'keys':
      group = createProcedural3DKeys(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'phone_tablet':
      group = createProcedural3DPhoneTablet(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'drink_cup':
      group = createProcedural3DDrinkCup(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'cap_hat':
      group = createProcedural3DCapHat(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'watch_bracelet':
      group = createProcedural3DWatchBracelet(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'ring_earring':
      group = createProcedural3DRingEarring(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'shoes':
      group = createProcedural3DShoes(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'bag_wallet':
      group = createProcedural3DBagWallet(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'earphones':
      group = createProcedural3DEarphones(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'mask_grooming':
      group = createProcedural3DMaskGrooming(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'magnifying_glass':
      group = createProcedural3DMagnifyingGlass(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'gesture_hand':
      group = createProcedural3DGestureBust(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    default:
      group = createProcedural3DAvatarBadge(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
  }

  return { group, descriptor };
}

/**
 * Creates a High-DPI CanvasTexture for the 3D Evidence Card face so the Thai title,
 * English subtitle, category badge, and deduction status (Real/Fake/Eliminated) render crisply on the 3D beveled card mesh.
 */
export function createEvidenceCardCanvasTexture(
  card: DyingMessageEvidenceCard,
  options: {
    indexNumber: number;
    roundNumber: number;
    isEliminatedFake?: boolean;
    isRealTruthRevealed?: boolean;
    tag?: 'likely_real' | 'likely_fake' | null;
    propLabelTh?: string;
  }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;

  // Card background paper tone
  let bgFill = '#FFFDF7';
  let borderStroke = '#CBD5E1';
  let headerFill = '#0F172A';
  let statusBannerText = '';
  let statusBannerBg = '#475569';

  if (options.isEliminatedFake) {
    bgFill = '#E2E8F0';
    borderStroke = '#F43F5E';
    headerFill = '#881337';
    statusBannerText = '✗ หมอชันสูตรตัดออก: ใบนี้ปลอม!';
    statusBannerBg = '#E11D48';
  } else if (options.isRealTruthRevealed) {
    bgFill = '#FFFBEB';
    borderStroke = '#F59E0B';
    headerFill = '#78350F';
    statusBannerText = '★ เฉลย: เบาะแสจริงจากผู้ตาย! ★';
    statusBannerBg = '#D97706';
  } else if (options.tag === 'likely_real') {
    bgFill = '#ECFDF5';
    borderStroke = '#10B981';
    headerFill = '#065F46';
    statusBannerText = '✓ นักสืบมาร์ก: น่าจะจริง';
    statusBannerBg = '#059669';
  } else if (options.tag === 'likely_fake') {
    bgFill = '#FFF1F2';
    borderStroke = '#FB7185';
    headerFill = '#9F1239';
    statusBannerText = '✗ นักสืบมาร์ก: น่าจะปลอม';
    statusBannerBg = '#E11D48';
  }

  // Outer card surface
  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle forensic grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 32; x < canvas.width; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 32; y < canvas.height; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Outer border frame
  ctx.strokeStyle = borderStroke;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  // Top Forensic Case Header Ribbon
  ctx.fillStyle = headerFill;
  ctx.fillRect(24, 24, canvas.width - 48, 66);

  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `EVIDENCE #${options.indexNumber} · คืนที่ ${options.roundNumber}`,
    42,
    65
  );

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(card.categoryLabel, canvas.width - 42, 65);

  // 3D Prop Stage Pedestal Ring Drawn on Card Center-Top (where the 3D prop sits!)
  const cx = canvas.width / 2;
  const cy = 225;
  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 118);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.18)');
  grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.12)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Small emoji + 3D model tag beside pedestal
  ctx.font = '40px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(card.emoji, 42, 152);

  if (options.propLabelTh) {
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`🧊 ${options.propLabelTh}`, canvas.width - 42, 145);
  }

  // Divider line below 3D prop pedestal
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, 350);
  ctx.lineTo(canvas.width - 40, 350);
  ctx.stroke();

  // Main Thai Card Title (word-wrapped cleanly)
  ctx.fillStyle = options.isEliminatedFake ? '#64748B' : '#0F172A';
  ctx.font = '900 36px sans-serif';
  ctx.textAlign = 'center';
  wrapCanvasText(ctx, card.titleTh, cx, 405, canvas.width - 84, 44);

  // English / Secondary Subtitle
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 23px sans-serif';
  wrapCanvasText(ctx, card.subtitleTh, cx, 505, canvas.width - 90, 30);

  // Bottom Status or Forensic Footer Banner
  if (statusBannerText) {
    ctx.fillStyle = statusBannerBg;
    ctx.fillRect(32, canvas.height - 92, canvas.width - 64, 58);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(statusBannerText, cx, canvas.height - 54);
  } else {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(32, canvas.height - 86, canvas.width - 64, 52);
    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔍 แตะที่การ์ดหรือโมเดล 3D เพื่อส่องหมุนดู 360°', cx, canvas.height - 52);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let y = startY;

  for (let n = 0; n < words.length; n++) {
    const testLine = line ? `${line} ${words[n]}` : words[n];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line, x, y);
      line = words[n];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, y);
}

/**
 * Builds a complete 3D Extruded Evidence Card slab with beveled edges,
 * printed forensic CanvasTexture face, glowing status rim, floating 3D evidence prop
 * (e.g. necklace, crowbar, shirt, glasses, keys), and floating 3D Blood Finger Pointer Token!
 */
export interface EvidenceCard3DHandle {
  root: THREE.Group;
  cardSlab: THREE.Mesh;
  propHolder: THREE.Group;
  bloodTokenGroup: THREE.Group;
  glowRingMat: THREE.MeshStandardMaterial;
  cardId: string;
  roundNumber: number;
  disposeCard: () => void;
}

export function create3DEvidenceCardAssembly(
  card: DyingMessageEvidenceCard,
  options: {
    indexNumber: number;
    roundNumber: number;
    isEliminatedFake?: boolean;
    isRealTruthRevealed?: boolean;
    tag?: 'likely_real' | 'likely_fake' | null;
    maxAnisotropy?: number;
  }
): EvidenceCard3DHandle {
  const root = new THREE.Group();

  const { group: propModel, descriptor } = create3DPropForEvidenceCard(
    card,
    0.85
  );

  const faceTexture = createEvidenceCardCanvasTexture(card, {
    ...options,
    propLabelTh: descriptor.labelTh,
  });
  if (options.maxAnisotropy) {
    faceTexture.anisotropy = options.maxAnisotropy;
  }

  // 1. Beveled 3D Card Slab Base
  const cardWidth = 1.62;
  const cardHeight = 2.16;
  const cardThickness = 0.075;

  const sideMat = new THREE.MeshStandardMaterial({
    color: options.isRealTruthRevealed
      ? 0xf59e0b
      : options.isEliminatedFake
      ? 0xf43f5e
      : options.tag === 'likely_real'
      ? 0x10b981
      : 0x475569,
    roughness: 0.35,
    metalness: 0.4,
  });

  const topFaceMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    roughness: 0.42,
    metalness: 0.06,
  });

  const backMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b4b,
    roughness: 0.5,
    metalness: 0.2,
  });

  const slabGeo = new THREE.BoxGeometry(cardWidth, cardThickness, cardHeight);
  // BoxGeometry material order: [+x, -x, +y (top), -y (bottom), +z, -z]
  const cardSlab = new THREE.Mesh(slabGeo, [
    sideMat,
    sideMat,
    topFaceMat,
    backMat,
    sideMat,
    sideMat,
  ]);
  cardSlab.position.y = cardThickness / 2;
  cardSlab.castShadow = true;
  cardSlab.receiveShadow = true;
  root.add(cardSlab);

  // 2. Holographic Pedestal Ring on upper half of the 3D card where the 3D object stands
  const glowColor = options.isRealTruthRevealed
    ? 0xfbbf24
    : options.isEliminatedFake
    ? 0xf43f5e
    : options.tag === 'likely_real'
    ? 0x10b981
    : 0x38bdf8;

  const glowRingMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.8,
  });

  const pedestalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.018, 12, 36),
    glowRingMat
  );
  pedestalRing.rotation.x = Math.PI / 2;
  pedestalRing.position.set(0, cardThickness + 0.012, -0.34);
  root.add(pedestalRing);

  // 3. 3D Procedural Object Prop (Necklace, Crowbar, Shirt, Glasses, etc.) elevated above the pedestal
  const propHolder = new THREE.Group();
  propHolder.position.set(0, cardThickness + 0.08, -0.34);
  propHolder.add(propModel);
  root.add(propHolder);

  // 4. Floating 3D Ghostly Blood-Drop Finger Token on top-right corner of the card
  const bloodTokenGroup = new THREE.Group();
  bloodTokenGroup.position.set(0.58, cardThickness + 0.14, -0.82);

  const tokenDiscMat = new THREE.MeshStandardMaterial({
    color: 0x581c87,
    roughness: 0.25,
    metalness: 0.7,
    emissive: 0x9333ea,
    emissiveIntensity: 0.45,
  });
  const bloodDropMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.15,
    metalness: 0.3,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.55,
  });

  const tokenBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 0.05, 20),
    tokenDiscMat
  );
  bloodTokenGroup.add(tokenBase);

  const bloodDrop = new THREE.Mesh(
    new THREE.ConeGeometry(0.085, 0.22, 16),
    bloodDropMat
  );
  bloodDrop.position.y = 0.13;
  bloodTokenGroup.add(bloodDrop);

  bloodTokenGroup.visible = !options.isEliminatedFake;
  root.add(bloodTokenGroup);

  // Tag all meshes with cardId so tapping anywhere on the 3D card or 3D prop selects it
  root.traverse((obj) => {
    obj.userData = {
      interactiveType: 'dm_evidence_card',
      cardId: card.id,
      roundNumber: options.roundNumber,
    };
  });

  const disposeCard = () => {
    faceTexture.dispose();
    slabGeo.dispose();
    sideMat.dispose();
    topFaceMat.dispose();
    backMat.dispose();
    glowRingMat.dispose();
  };

  return {
    root,
    cardSlab,
    propHolder,
    bloodTokenGroup,
    glowRingMat,
    cardId: card.id,
    roundNumber: options.roundNumber,
    disposeCard,
  };
}

/**
 * Creates the 3D Detective Noir Evidence Tabletop Stage:
 * - Rich dark walnut desk surface with brass trim
 * - Forensic evidence cutting mat with red string investigation pins
 * - Vintage Green-Shade Brass Banker's Desk Lamp casting a warm spotlight
 * - Crime Scene 3D Props resting on the table edges:
 *   1) 3D Steel Crowbar (ชแลงเหล็กงัดแงะข้างแฟ้มคดี)
 *   2) 3D Brass Magnifying Glass (แว่นขยายข้างโคมไฟ)
 *   3) 3D Gold Necklace Evidence Sample & Police Caution Tape Posts
 */
export function createDetectiveNoirTableStage(): {
  group: THREE.Group;
  lampLight: THREE.SpotLight;
  lampShadeMat: THREE.MeshStandardMaterial;
  tableCrowbar: THREE.Group;
} {
  const group = new THREE.Group();

  // 1. Dark Walnut Investigation Table
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x261710,
    roughness: 0.52,
    metalness: 0.12,
  });
  const brassRimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.86,
  });
  const feltMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.82,
    metalness: 0.05,
  });

  const tableBase = new THREE.Mesh(
    new THREE.CylinderGeometry(5.1, 5.3, 0.34, 48),
    woodMat
  );
  tableBase.position.y = -0.17;
  tableBase.receiveShadow = true;
  group.add(tableBase);

  const brassBorder = new THREE.Mesh(
    new THREE.TorusGeometry(5.08, 0.06, 12, 64),
    brassRimMat
  );
  brassBorder.rotation.x = Math.PI / 2;
  brassBorder.position.y = -0.02;
  group.add(brassBorder);

  // Central Forensic Case Mat
  const evidenceMat = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.025, 3.6),
    feltMat
  );
  evidenceMat.position.y = 0.012;
  evidenceMat.receiveShadow = true;
  group.add(evidenceMat);

  // Red Investigation Strings connecting brass pins across the board
  const pinGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.12, 12);
  const redPinMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.3,
  });
  const pinCoords: [number, number][] = [
    [-2.85, -1.55],
    [0, -1.62],
    [2.85, -1.55],
    [-2.9, 1.55],
    [2.9, 1.55],
  ];
  for (const [px, pz] of pinCoords) {
    const pin = new THREE.Mesh(pinGeo, redPinMat);
    pin.position.set(px, 0.07, pz);
    group.add(pin);
  }

  const stringCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.85, 0.06, -1.55),
    new THREE.Vector3(0, 0.06, -1.62),
    new THREE.Vector3(2.85, 0.06, -1.55),
    new THREE.Vector3(2.9, 0.06, 1.55),
  ]);
  const redString = new THREE.Mesh(
    new THREE.TubeGeometry(stringCurve, 32, 0.012, 6, false),
    redPinMat
  );
  group.add(redString);

  // 2. Vintage Emerald-Glass Brass Detective Desk Lamp (Upper Left Corner)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-3.45, 0.02, -1.75);
  lampGroup.rotation.y = 0.55;

  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.12, 24),
    brassRimMat
  );
  lampBase.position.y = 0.06;
  lampGroup.add(lampBase);

  const lampStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.055, 1.45, 16),
    brassRimMat
  );
  lampStem.position.set(0, 0.78, -0.08);
  lampStem.rotation.x = 0.14;
  lampGroup.add(lampStem);

  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    roughness: 0.18,
    metalness: 0.25,
    emissive: 0x10b981,
    emissiveIntensity: 0.45,
  });
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.44, 0.32, 24, 1, false),
    lampShadeMat
  );
  lampShade.position.set(0, 1.48, 0.16);
  lampShade.rotation.x = 0.42;
  lampGroup.add(lampShade);

  group.add(lampGroup);

  const lampLight = new THREE.SpotLight(
    0xffe4b5,
    2.4,
    15,
    Math.PI * 0.34,
    0.45,
    1.5
  );
  lampLight.position.set(-3.1, 3.6, -1.35);
  lampLight.target.position.set(0, 0, 0);
  group.add(lampLight);
  group.add(lampLight.target);

  // 3. Procedural 3D Crime Scene Props placed on the tabletop perimeter:
  // A) 3D Steel Crowbar (ชแลงเหล็ก 3D วางอยู่ริมขวาบนของโต๊ะ)
  const tableCrowbar = createProcedural3DCrowbar(1.18);
  tableCrowbar.position.set(3.25, 0.06, -1.62);
  tableCrowbar.rotation.set(0.12, -0.52, 0.05);
  group.add(tableCrowbar);

  // B) 3D Detective Magnifying Glass resting near lower-left corner
  const tableMagnifier = createProcedural3DMagnifyingGlass(
    0xd97706,
    0x38bdf8,
    0.95
  );
  tableMagnifier.position.set(-3.2, 0.04, 1.45);
  tableMagnifier.rotation.y = 0.65;
  group.add(tableMagnifier);

  // C) 3D Crime Evidence Tag Markers (#1, #2, #3 yellow tents)
  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
  });
  [-2.6, 0, 2.6].forEach((mx) => {
    const tent = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.22, 4),
      markerMat
    );
    tent.position.set(mx, 0.12, -1.52);
    tent.rotation.y = Math.PI / 4;
    group.add(tent);
  });

  return {
    group,
    lampLight,
    lampShadeMat,
    tableCrowbar,
  };
}
