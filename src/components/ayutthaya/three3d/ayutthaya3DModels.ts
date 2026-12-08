import * as THREE from 'three';
import {
  AYUTTHAYA_RESOURCES,
  AyutthayaTerrainId,
  getNumberPipCount,
} from '../../../data/ayutthayaData';
import { HEX_RADIUS } from '../../../utils/ayutthayaMapTopology';

/**
 * Exact 1:1 world scale mapping from ayutthayaMapTopology.ts pixel coords (HEX_RADIUS = 56)
 * into Three.js world space (1 hex radius ≈ 1.232 units, 19-hex island ≈ 10.8 units wide).
 */
export const AYU_WORLD_SCALE = 0.022;
export const AYU_HEX_WORLD_RADIUS = HEX_RADIUS * AYU_WORLD_SCALE;

export type Ayutthaya3DShowcaseId =
  | 'village'
  | 'citadel'
  | 'canal'
  | 'junk_ship'
  | 'monsoon'
  | 'dice'
  | 'rice'
  | 'brick';

export const AYUTTHAYA_3D_SHOWCASE_ITEMS: {
  id: Ayutthaya3DShowcaseId;
  labelTh: string;
  subtitleTh: string;
  descTh: string;
  emoji: string;
}[] = [
  {
    id: 'village',
    labelTh: 'เรือนไทย / เรือนแพ 3D',
    subtitleTh: 'หมู่บ้านเริ่มต้น (+1 บารมี)',
    descTh:
      'เรือนไทยทรงจั่วช่อฟ้าทองคำ วางบนจุดตัดของหกเหลี่ยมเพื่อรับทรัพยากร 1 ใบทุกครั้งที่ทอยลูกเต๋าตรงเลขช่องรอบข้าง (ใช้ 1 ไม้สัก + 1 อิฐมอญ + 1 ข้าว + 1 ผ้าไหม)',
    emoji: '🏡',
  },
  {
    id: 'citadel',
    labelTh: 'เจดีย์ทองและเมืองท่า 3D',
    subtitleTh: 'ป้อมปราการอโยธยา (+2 บารมี)',
    descTh:
      'เจดีย์ทรงระฆังสีทองอร่ามคู่ป้อมกำแพงเมือง อัปเกรดทับเรือนไทยเดิมเพื่อเพิ่มผลผลิตทรัพยากรเป็น 2 เท่าทุกครั้งที่ทอยตรงเลข (ใช้ 2 ข้าว + 3 ดีบุก/เครื่องเทศ)',
    emoji: '🏯',
  },
  {
    id: 'canal',
    labelTh: 'คลองส่งน้ำและเรือหางยาว 3D',
    subtitleTh: 'เส้นทางคมนาคมเชื่อมต่ออาณาจักร',
    descTh:
      'คลองขุดและเรือค้าขายประจำตระกูลเจ้าสัว วางบนเส้นขอบหกเหลี่ยมเพื่อขยายพื้นที่สร้างเรือนไทย และชิงตำแหน่งเจ้าแห่งเส้นทางน้ำ (+2 บารมีเมื่อยาวตั้งแต่ 5 เส้นขึ้นไป)',
    emoji: '🛶',
  },
  {
    id: 'junk_ship',
    labelTh: 'เรือสำเภาค้าขายต่างชาติ 3D',
    subtitleTh: 'ท่าเรือการค้า 9 แห่งรอบเกาะ',
    descTh:
      'เรือสำเภาใบกางริมฝั่งแม่น้ำเจ้าพระยา หากสร้างเรือนไทยหรือเมืองท่าติดท่าเรือ จะได้สิทธิ์แลกเปลี่ยนสินค้าในอัตราพิเศษ 2:1 หรือ 3:1 กับพระคลังสินค้า',
    emoji: '⛵',
  },
  {
    id: 'monsoon',
    labelTh: 'พายุน้ำหลากเจ้าพระยา 3D',
    subtitleTh: 'มรสุมปิดกั้นผลผลิต',
    descTh:
      'เมื่อทอยได้แต้มรวม 7 หรือใช้สารตรากองเรือลาดตระเวน พายุน้ำหลากจะเคลื่อนตัวไปปกคลุมช่องเป้าหมาย ปิดกั้นไม่ให้ช่องนั้นผลิตทรัพยากรชั่วคราว',
    emoji: '🌊',
  },
  {
    id: 'dice',
    labelTh: 'ลูกเต๋าเสี่ยงทายอโยธยา 3D',
    subtitleTh: 'ลูกเต๋าไม้สักงาช้าง 2 ลูก',
    descTh:
      'ลูกเต๋าคู่สีงาช้างกรอบทองพร้อมแต้มสีชาดและคราม กลิ้งเด้งลงบนเกาะตามผลทอยจริงในแต่ละเทิร์นเพื่อกำหนดช่องที่เก็บเกี่ยวผลผลิต',
    emoji: '🎲',
  },
  {
    id: 'rice',
    labelTh: 'ทุ่งนาข้าวรวงทอง 3D',
    subtitleTh: 'แหล่งผลิตทรัพยากรข้าว (🌾)',
    descTh:
      'ทุ่งนาขั้นบันไดสีทองอร่ามและยุ้งฉางไม้ริมลุ่มน้ำเจ้าพระยา หัวใจสำคัญในการสร้างเรือนไทย เมืองท่า และจั่วการ์ดสารตรา',
    emoji: '🌾',
  },
  {
    id: 'brick',
    labelTh: 'เตาเผาอิฐมอญ 3D',
    subtitleTh: 'แหล่งผลิตอิฐมอญ (🧱)',
    descTh:
      'เตาเผาดินเหนียวทรงโดมและกองอิฐมอญสีดินเผา วัตถุดิบสำคัญในการขุดคลองและก่อสร้างฐานเรือนไทย',
    emoji: '🧱',
  },
];

/**
 * Safely disposes geometries, materials, and non-shared textures inside a Three.js subtree.
 */
export function disposeAyutthayaThreeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.sharedGeometry) {
      mesh.geometry.dispose();
    }
    const disposeMat = (m: THREE.Material) => {
      if (m.userData?.sharedMaterial) return;
      const std = m as THREE.MeshStandardMaterial;
      if (std.map && !std.map.userData?.sharedTexture) {
        std.map.dispose();
      }
      m.dispose();
    };
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach(disposeMat);
    } else if (mesh.material) {
      disposeMat(mesh.material);
    }
  });
}

// Module-level caches for sharp procedural CanvasTextures (zero external URLs, zero recreation churn)
const numberTokenTexCache = new Map<string, THREE.CanvasTexture>();
const portBadgeTexCache = new Map<string, THREE.CanvasTexture>();
const dieFaceTexCache = new Map<number, THREE.CanvasTexture>();

export function getNumberTokenTexture(
  num: number,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `${num}`;
  const cached = numberTokenTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const isRedHot = num === 6 || num === 8;

  // Warm khoi-paper ivory circle
  const grad = ctx.createRadialGradient(cx - 22, cy - 22, 16, cx, cy, 122);
  grad.addColorStop(0, '#FFFDF5');
  grad.addColorStop(0.78, '#F4E8CE');
  grad.addColorStop(1, '#DFC89A');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.fill();

  // Outer Thai gold border + inner ring
  ctx.strokeStyle = isRedHot ? '#B91C1C' : '#B8860B';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 113, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 98, 0, Math.PI * 2);
  ctx.stroke();

  // Bold high-contrast numeral
  ctx.fillStyle = isRedHot ? '#A61C1C' : '#132743';
  ctx.font = '900 112px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), cx, cy - 12);

  // Probability pip dots below the number
  const pips = getNumberPipCount(num);
  const dotRadius = 8.5;
  const dotGap = 24;
  const startX = cx - ((pips - 1) * dotGap) / 2;
  for (let i = 0; i < pips; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * dotGap, cy + 62, dotRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.userData = { sharedTexture: true };
  numberTokenTexCache.set(key, tex);
  return tex;
}

export function getPortBadgeTexture(
  labelShort: string,
  ratio: 2 | 3,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `${ratio}_${labelShort}`;
  const cached = portBadgeTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09162B';
  ctx.beginPath();
  ctx.roundRect(6, 6, 244, 84, 20);
  ctx.fill();

  ctx.strokeStyle = ratio === 2 ? '#F59E0B' : '#7DD3FC';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 80, 18);
  ctx.stroke();

  ctx.fillStyle = '#FEF3C7';
  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelShort, 128, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.userData = { sharedTexture: true };
  portBadgeTexCache.set(key, tex);
  return tex;
}

const DIE_PIP_COORDS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  6: [
    [0.28, 0.23],
    [0.72, 0.23],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.77],
    [0.72, 0.77],
  ],
};

function getDieFaceTexture(value: number, maxAnisotropy = 4): THREE.CanvasTexture {
  const cached = dieFaceTexCache.get(value);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#FFFDF7');
  grad.addColorStop(0.55, '#F5ECD8');
  grad.addColorStop(1, '#DECAA3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle gilded gold border
  ctx.strokeStyle = '#C89B2B';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  const isRed = value === 1 || value === 4;
  const pipColor = isRed ? '#B91C1C' : '#162C4E';
  const radius = value === 1 ? 34 : 22;

  for (const [nx, ny] of DIE_PIP_COORDS[value] ?? DIE_PIP_COORDS[1]) {
    const px = nx * size;
    const py = ny * size;
    if (value === 1) {
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath();
      ctx.arc(px, py, radius + 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = pipColor;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.userData = { sharedTexture: true };
  dieFaceTexCache.set(value, tex);
  return tex;
}

/**
 * Procedural 3D Ivory & Gold Ayutthaya Die.
 * BoxGeometry face order: [+X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5] (opposite faces sum to 7).
 */
export function create3DAyutthayaDie(
  size = 0.56,
  maxAnisotropy = 4
): THREE.Group {
  const group = new THREE.Group();
  const faceValues = [3, 4, 1, 6, 2, 5];
  const materials = faceValues.map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: getDieFaceTexture(v, maxAnisotropy),
        roughness: 0.28,
        metalness: 0.08,
      })
  );

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    materials
  );
  cube.castShadow = true;
  cube.receiveShadow = true;
  group.add(cube);

  // Subtle golden corner trim wire frame via bevel strips
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.22,
    metalness: 0.9,
  });
  const cornerGeo = new THREE.SphereGeometry(size * 0.065, 8, 8);
  const h = size * 0.49;
  for (const sx of [-h, h]) {
    for (const sy of [-h, h]) {
      for (const sz of [-h, h]) {
        const stud = new THREE.Mesh(cornerGeo, goldTrimMat);
        stud.position.set(sx, sy, sz);
        group.add(stud);
      }
    }
  }

  return group;
}

/**
 * Exact Euler rotation (rx, rz) that places the given pip face (1..6) straight UP (+Y).
 */
export function getDieTargetEulerForValue(value: number): {
  rx: number;
  rz: number;
} {
  switch (value) {
    case 1:
      return { rx: 0, rz: 0 };
    case 6:
      return { rx: Math.PI, rz: 0 };
    case 2:
      return { rx: -Math.PI / 2, rz: 0 };
    case 5:
      return { rx: Math.PI / 2, rz: 0 };
    case 3:
      return { rx: 0, rz: Math.PI / 2 };
    case 4:
      return { rx: 0, rz: -Math.PI / 2 };
    default:
      return { rx: 0, rz: 0 };
  }
}

/**
 * Procedural 3D Thai Stilt House / Village (เรือนไทยทรงจั่วช่อฟ้า 3D):
 * Teak stilt deck, dark timber walls, steeped Thai gable roof in player merchant color,
 * golden Chofa roof peaks, and warm lantern glow.
 */
export function create3DThaiVillage(
  colorHex: string,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const teamColor = new THREE.Color(colorHex);

  const deckWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e1e,
    roughness: 0.72,
    metalness: 0.06,
  });
  const wallWoodMat = new THREE.MeshStandardMaterial({
    color: 0x452310,
    roughness: 0.65,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.34,
    metalness: 0.22,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.92,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  // 1. Stone/teak base plinth & stilts
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.27, 0.06, 8),
    deckWoodMat
  );
  plinth.position.y = 0.03;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const stiltGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.14, 6);
  for (const [sx, sz] of [
    [-0.12, -0.09],
    [0.12, -0.09],
    [-0.12, 0.09],
    [0.12, 0.09],
  ]) {
    const stilt = new THREE.Mesh(stiltGeo, deckWoodMat);
    stilt.position.set(sx, 0.1, sz);
    group.add(stilt);
  }

  // 2. Elevated timber veranda deck & house body
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.035, 0.26),
    deckWoodMat
  );
  deck.position.y = 0.17;
  deck.castShadow = true;
  group.add(deck);

  const houseBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.17, 0.2),
    wallWoodMat
  );
  houseBody.position.y = 0.27;
  houseBody.castShadow = true;
  group.add(houseBody);

  // Warm glowing window accents front & back
  const windowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.06, 0.21),
    windowGlowMat
  );
  windowStrip.position.y = 0.27;
  group.add(windowStrip);

  // 3. Steep Ayutthaya Thai Gable Roof (3-sided extruded prism)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-0.18, 0);
  gableShape.lineTo(0.18, 0);
  gableShape.lineTo(0, 0.22);
  gableShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -0.17);
  roofGeo.rotateY(Math.PI / 2);

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.y = 0.35;
  roofMesh.castShadow = true;
  group.add(roofMesh);

  // 4. Golden Ridge Beam & Dual Curved Chofa Finials (ช่อฟ้า)
  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.37, 0.03, 0.032),
    goldMat
  );
  ridge.position.y = 0.57;
  group.add(ridge);

  const chofaGeo = new THREE.ConeGeometry(0.024, 0.11, 6);
  const chofaL = new THREE.Mesh(chofaGeo, goldMat);
  chofaL.position.set(-0.19, 0.62, 0);
  chofaL.rotation.z = 0.35;
  group.add(chofaL);

  const chofaR = new THREE.Mesh(chofaGeo, goldMat);
  chofaR.position.set(0.19, 0.62, 0);
  chofaR.rotation.z = -0.35;
  group.add(chofaR);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Ayutthaya Golden Chedi & Fortress Citadel (เมืองท่า / ป้อมเจดีย์ทอง 3D):
 * Octagonal fortified stone walls in player color + gleaming LatheGeometry golden bell Chedi spire
 * + corner watch battlements + warm palace glow.
 */
export function create3DGoldenCitadel(
  colorHex: string,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const teamColor = new THREE.Color(colorHex);

  const fortressMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.36,
    metalness: 0.25,
  });
  const brickBaseMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.78,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.16,
    metalness: 0.94,
    emissive: 0xd97706,
    emissiveIntensity: 0.38,
  });
  const whiteStuccoMat = new THREE.MeshStandardMaterial({
    color: 0xf5efe0,
    roughness: 0.52,
    metalness: 0.08,
  });

  // 1. Stepped octagonal Ayutthaya fortress terrace
  const lowerTerrace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.36, 0.12, 8),
    brickBaseMat
  );
  lowerTerrace.position.y = 0.06;
  lowerTerrace.castShadow = true;
  lowerTerrace.receiveShadow = true;
  group.add(lowerTerrace);

  const wallTier = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.3, 0.16, 8),
    fortressMat
  );
  wallTier.position.y = 0.2;
  wallTier.castShadow = true;
  group.add(wallTier);

  // 4 White-Stucco Fortress Corner Turrets (ป้อมกำแพงเมือง)
  const turretGeo = new THREE.BoxGeometry(0.095, 0.22, 0.095);
  const turretCapGeo = new THREE.ConeGeometry(0.075, 0.09, 4);
  const offsets: [number, number][] = [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2],
  ];
  for (const [tx, tz] of offsets) {
    const t = new THREE.Mesh(turretGeo, whiteStuccoMat);
    t.position.set(tx, 0.19, tz);
    t.castShadow = true;
    group.add(t);

    const cap = new THREE.Mesh(turretCapGeo, fortressMat);
    cap.position.set(tx, 0.34, tz);
    cap.rotation.y = Math.PI / 4;
    group.add(cap);
  }

  // 2. Central Golden Ayutthaya Bell-Shaped Chedi (เจดีย์ทรงระฆังสีทอง LatheGeometry)
  const chediPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.2, 0.0),
    new THREE.Vector2(0.18, 0.07),
    new THREE.Vector2(0.14, 0.11),
    new THREE.Vector2(0.165, 0.19), // Bell belly (องค์ระฆัง)
    new THREE.Vector2(0.13, 0.29),
    new THREE.Vector2(0.08, 0.34), // Harmika (บัลลังก์)
    new THREE.Vector2(0.085, 0.39),
    new THREE.Vector2(0.055, 0.45), // Ringed spire (ปล้องไฉน)
    new THREE.Vector2(0.035, 0.56),
    new THREE.Vector2(0.015, 0.67),
    new THREE.Vector2(0.0, 0.74), // Golden tip (ยอดฉัตร)
  ];
  const chediGeo = new THREE.LatheGeometry(chediPoints, 18);
  const chediMesh = new THREE.Mesh(chediGeo, goldMat);
  chediMesh.position.y = 0.27;
  chediMesh.castShadow = true;
  group.add(chediMesh);

  // Golden base halo band
  const haloBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.29, 0.022, 8, 24),
    goldMat
  );
  haloBand.rotation.x = Math.PI / 2;
  haloBand.position.y = 0.28;
  group.add(haloBand);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Canal / Causeway Road with miniature Thai boat (คลองและเรือหางยาว 3D)
 */
export function create3DCanalRoad(
  colorHex: string,
  length: number
): THREE.Group {
  const group = new THREE.Group();
  const teamColor = new THREE.Color(colorHex);

  const bankMat = new THREE.MeshStandardMaterial({
    color: 0x3b2313,
    roughness: 0.72,
    metalness: 0.08,
  });
  const channelMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.28,
    metalness: 0.35,
    emissive: teamColor,
    emissiveIntensity: 0.2,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.85,
  });

  const usableLen = Math.max(length * 0.78, 0.55);

  // Outer timber-stone embankment
  const embankment = new THREE.Mesh(
    new THREE.BoxGeometry(usableLen, 0.08, 0.22),
    bankMat
  );
  embankment.position.y = 0.04;
  embankment.castShadow = true;
  embankment.receiveShadow = true;
  group.add(embankment);

  // Colored merchant route channel
  const channel = new THREE.Mesh(
    new THREE.BoxGeometry(usableLen * 0.94, 0.095, 0.14),
    channelMat
  );
  channel.position.y = 0.05;
  group.add(channel);

  // Miniature wooden Thai Sampan boat sitting along the canal
  const boatHull = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.055, 0.085),
    bankMat
  );
  boatHull.position.y = 0.125;
  boatHull.castShadow = true;
  group.add(boatHull);

  const boatCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.045, 0.12, 8, 1, false, 0, Math.PI),
    goldTrimMat
  );
  boatCanopy.rotation.z = Math.PI / 2;
  boatCanopy.position.y = 0.15;
  group.add(boatCanopy);

  return group;
}

/**
 * Procedural 3D Foreign Trade Junk Ship (เรือสำเภาค้าขาย 3D) for the 9 Coastal Ports
 */
export function create3DTradeJunkShip(
  ratio: 2 | 3,
  accentHex = '#F59E0B',
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x5c2e14,
    roughness: 0.65,
    metalness: 0.1,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x8c562c,
    roughness: 0.72,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: ratio === 2 ? new THREE.Color(accentHex) : 0xfef3c7,
    roughness: 0.55,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.9,
  });

  // Curved Junk Hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.24), hullMat);
  hull.position.y = 0.08;
  hull.castShadow = true;
  group.add(hull);

  // Raised stern poop deck & bow prow
  const stern = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.14, 0.25),
    deckMat
  );
  stern.position.set(-0.22, 0.18, 0);
  group.add(stern);

  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), hullMat);
  prow.rotation.z = -Math.PI / 2;
  prow.rotation.x = Math.PI / 4;
  prow.position.set(0.39, 0.11, 0);
  group.add(prow);

  // Main Mast + Ribbed Junk Sail
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.022, 0.68, 8),
    deckMat
  );
  mast.position.set(0.03, 0.44, 0);
  group.add(mast);

  const mainSail = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.42, 0.34),
    sailMat
  );
  mainSail.position.set(0.06, 0.46, 0);
  mainSail.rotation.y = 0.22;
  mainSail.castShadow = true;
  group.add(mainSail);

  // Horizontal bamboo sail battens
  for (const by of [0.34, 0.46, 0.58]) {
    const batten = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.36, 6),
      goldMat
    );
    batten.rotation.x = Math.PI / 2;
    batten.rotation.z = 0.22;
    batten.position.set(0.07, by, 0);
    group.add(batten);
  }

  // Golden mast finial flag
  const flag = new THREE.Mesh(
    new THREE.ConeGeometry(0.04, 0.14, 4),
    goldMat
  );
  flag.rotation.z = Math.PI / 2;
  flag.position.set(-0.04, 0.77, 0);
  group.add(flag);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Swirling Monsoon Storm Vortex (พายุน้ำหลาก 3D)
 */
export function create3DMonsoonStorm(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.1,
  });
  const vortexMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    transparent: true,
    opacity: 0.75,
  });
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.1,
    roughness: 0.15,
  });

  // Swirling base flood ring
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.032, 10, 28),
    vortexMat
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.05;
  baseRing.userData = { spinPart: true, speed: 2.2 };
  group.add(baseRing);

  // Funnel tornado cone
  const funnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.08, 0.56, 14, 1, true),
    vortexMat
  );
  funnel.position.y = 0.34;
  funnel.userData = { spinPart: true, speed: -3.2 };
  group.add(funnel);

  // Glowing lightning crystal core
  const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), boltMat);
  bolt.scale.set(0.65, 1.8, 0.65);
  bolt.position.y = 0.36;
  group.add(bolt);

  // Dark storm cloud cluster hovering above
  const cloudGroup = new THREE.Group();
  cloudGroup.position.y = 0.68;
  cloudGroup.userData = { spinPart: true, speed: 0.8 };
  const puffs: [number, number, number, number][] = [
    [0, 0.06, 0, 0.22],
    [-0.18, 0, 0.09, 0.17],
    [0.19, 0.02, -0.06, 0.18],
    [0.05, 0, 0.18, 0.15],
    [-0.1, 0.02, -0.17, 0.16],
  ];
  for (const [px, py, pz, r] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    cloudGroup.add(puff);
  }
  group.add(cloudGroup);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Adds biome-specific procedural 3D props around the perimeter of a hex tile
 * while leaving the central radius (r < 0.42) completely clear for the raised Number Token!
 */
function populateTerrainBiomeProps(
  group: THREE.Group,
  terrain: AyutthayaTerrainId,
  hexId: number
): void {
  const seedAngle = (hexId * 1.618) % (Math.PI * 2);

  if (terrain === 'rice') {
    // Terraced golden paddy bundles + miniature Thai rice barn
    const stalkMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.72,
      metalness: 0.08,
    });
    const barnWoodMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.7,
    });
    const barnRoofMat = new THREE.MeshStandardMaterial({
      color: 0xa16207,
      roughness: 0.6,
    });

    for (let i = 0; i < 6; i++) {
      const ang = seedAngle + (i / 6) * Math.PI * 2;
      const rad = 0.68 + (i % 2) * 0.11;
      const sheaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.22, 6),
        stalkMat
      );
      sheaf.position.set(Math.cos(ang) * rad, 0.28, Math.sin(ang) * rad);
      sheaf.castShadow = true;
      group.add(sheaf);
    }

    // Mini rice barn at one edge
    const bx = Math.cos(seedAngle + 0.5) * 0.68;
    const bz = Math.sin(seedAngle + 0.5) * 0.68;
    const barn = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.16), barnWoodMat);
    barn.position.set(bx, 0.25, bz);
    barn.rotation.y = seedAngle;
    group.add(barn);

    const bRoof = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 4), barnRoofMat);
    bRoof.position.set(bx, 0.37, bz);
    bRoof.rotation.y = seedAngle + Math.PI / 4;
    group.add(bRoof);
    return;
  }

  if (terrain === 'teak') {
    // 6 Multi-tiered procedural Thai Teak Trees around perimeter
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3415,
      roughness: 0.85,
    });
    const leafDarkMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.68,
    });
    const leafBrightMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.62,
    });

    for (let i = 0; i < 6; i++) {
      const ang = seedAngle + (i / 6) * Math.PI * 2;
      const rad = i % 2 === 0 ? 0.66 : 0.78;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      const hScale = 0.88 + ((hexId + i) % 3) * 0.14;

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.048, 0.22 * hScale, 6),
        trunkMat
      );
      trunk.position.set(tx, 0.18 + 0.11 * hScale, tz);
      group.add(trunk);

      const canopy1 = new THREE.Mesh(
        new THREE.ConeGeometry(0.17 * hScale, 0.28 * hScale, 7),
        i % 2 === 0 ? leafDarkMat : leafBrightMat
      );
      canopy1.position.set(tx, 0.34 + 0.14 * hScale, tz);
      canopy1.castShadow = true;
      group.add(canopy1);

      const canopy2 = new THREE.Mesh(
        new THREE.ConeGeometry(0.12 * hScale, 0.22 * hScale, 7),
        leafBrightMat
      );
      canopy2.position.set(tx, 0.46 + 0.18 * hScale, tz);
      group.add(canopy2);
    }
    return;
  }

  if (terrain === 'silk') {
    // Indigo & gold silk weaving pavilions + colorful silk banners
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.65,
    });
    const silkMats = [
      new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        roughness: 0.35,
        metalness: 0.15,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xc026d3,
        roughness: 0.35,
        metalness: 0.15,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.32,
        metalness: 0.35,
      }),
    ];

    for (let i = 0; i < 4; i++) {
      const ang = seedAngle + (i / 4) * Math.PI * 2 + 0.2;
      const rad = 0.68;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;

      const frame = new THREE.Group();
      frame.position.set(sx, 0.18, sz);
      frame.rotation.y = -ang;

      const p1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6),
        postMat
      );
      p1.position.set(-0.1, 0.14, 0);
      frame.add(p1);

      const p2 = p1.clone();
      p2.position.x = 0.1;
      frame.add(p2);

      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(0.19, 0.2, 0.035),
        silkMats[i % silkMats.length]
      );
      cloth.position.y = 0.16;
      cloth.castShadow = true;
      frame.add(cloth);

      group.add(frame);
    }
    return;
  }

  if (terrain === 'brick') {
    // Beehive Mon brick kilns + glowing ember doorway + terracotta brick stacks
    const clayMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.82,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.78,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.0,
    });

    for (let i = 0; i < 3; i++) {
      const ang = seedAngle + (i / 3) * Math.PI * 2;
      const kx = Math.cos(ang) * 0.68;
      const kz = Math.sin(ang) * 0.68;

      const kiln = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
        clayMat
      );
      kiln.position.set(kx, 0.18, kz);
      kiln.castShadow = true;
      group.add(kiln);

      const ember = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.06), emberMat);
      ember.position.set(
        kx - Math.cos(ang) * 0.13,
        0.22,
        kz - Math.sin(ang) * 0.13
      );
      group.add(ember);

      // Brick stack beside kiln
      const stack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), brickMat);
      stack.position.set(
        Math.cos(ang + 0.52) * 0.72,
        0.23,
        Math.sin(ang + 0.52) * 0.72
      );
      stack.rotation.y = ang;
      group.add(stack);
    }
    return;
  }

  if (terrain === 'spices') {
    // Craggy Tin Mountain Peaks + gleaming metallic veins & spice urns
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.84,
      metalness: 0.15,
    });
    const tinMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.24,
      metalness: 0.92,
    });
    const spiceUrnMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.42,
      metalness: 0.3,
    });

    for (let i = 0; i < 4; i++) {
      const ang = seedAngle + (i / 4) * Math.PI * 2;
      const mx = Math.cos(ang) * 0.68;
      const mz = Math.sin(ang) * 0.68;
      const h = 0.36 + (i % 2) * 0.16;

      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.24, h, 5), rockMat);
      peak.position.set(mx, 0.18 + h * 0.46, mz);
      peak.rotation.y = ang;
      peak.castShadow = true;
      group.add(peak);

      const ore = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.075, 0),
        i % 2 === 0 ? tinMat : spiceUrnMat
      );
      ore.position.set(
        Math.cos(ang + 0.42) * 0.72,
        0.24,
        Math.sin(ang + 0.42) * 0.72
      );
      group.add(ore);
    }
    return;
  }

  // Floodplain: river silt pools & reeds
  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x1e40af,
    roughness: 0.18,
    metalness: 0.35,
  });
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.04, 16), poolMat);
  pool.position.y = 0.19;
  group.add(pool);
}

/**
 * Procedural 3D Hex Island Tile (1 of 19 Chao Phraya Hexes)
 * Matches pointy-top topology 1:1 (CylinderGeometry 6-sided at rotation.y = 0).
 */
export function create3DAyutthayaHexTile(options: {
  hexId: number;
  terrain: AyutthayaTerrainId;
  numberToken: number | null;
  isRolledMatch: boolean;
  isSelectableMonsoon: boolean;
  maxAnisotropy?: number;
}): THREE.Group {
  const group = new THREE.Group();
  const r = AYU_HEX_WORLD_RADIUS * 0.965;

  const terrainColors: Record<AyutthayaTerrainId, number> = {
    rice: 0xc99a2e,
    teak: 0x1b6840,
    silk: 0x4338a8,
    brick: 0x9e3c29,
    spices: 0x475569,
    floodplain: 0x52657a,
  };

  // 1. Riverbank cliff skirt
  const bankMat = new THREE.MeshStandardMaterial({
    color: 0x5c422a,
    roughness: 0.88,
    metalness: 0.05,
  });
  const bankBase = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.03, 0.16, 6),
    bankMat
  );
  bankBase.position.y = 0.08;
  bankBase.receiveShadow = true;
  group.add(bankBase);

  // 2. Biome topsoil hex slab
  const topMat = new THREE.MeshStandardMaterial({
    color: terrainColors[options.terrain],
    roughness: 0.76,
    metalness: 0.06,
    emissive: options.isRolledMatch
      ? 0xf59e0b
      : options.isSelectableMonsoon
      ? 0x0284c7
      : 0x000000,
    emissiveIntensity: options.isRolledMatch
      ? 0.28
      : options.isSelectableMonsoon
      ? 0.22
      : 0,
  });
  const topSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.94, r * 0.97, 0.06, 6),
    topMat
  );
  topSlab.position.y = 0.18;
  topSlab.receiveShadow = true;
  group.add(topSlab);

  // 3. Populate 3D biome landmarks around the outer perimeter
  populateTerrainBiomeProps(group, options.terrain, options.hexId);

  // 4. Raised Ivory Khoi-Paper Number Token Medallion right in the clear center
  if (options.numberToken !== null) {
    const rimMat = new THREE.MeshStandardMaterial({
      color: options.isRolledMatch ? 0xfde047 : 0xd4af37,
      roughness: 0.25,
      metalness: 0.82,
      emissive: options.isRolledMatch ? 0xf59e0b : 0x000000,
      emissiveIntensity: options.isRolledMatch ? 0.55 : 0,
    });
    const tokenFaceMat = new THREE.MeshStandardMaterial({
      map: getNumberTokenTexture(options.numberToken, options.maxAnisotropy ?? 4),
      roughness: 0.42,
      metalness: 0.06,
    });

    const medallion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.39, 0.08, 24),
      [rimMat, tokenFaceMat, rimMat]
    );
    medallion.position.y = 0.24;
    medallion.rotation.y = -Math.PI / 2; // Orient numeral upright facing +Z camera!
    medallion.castShadow = true;
    medallion.receiveShadow = true;
    group.add(medallion);
  }

  // 5. Golden Harvest Shockwave Ring when this hex matches the rolled dice
  if (options.isRolledMatch) {
    const harvestRing = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.82, 0.045, 8, 6),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.05,
        roughness: 0.2,
      })
    );
    harvestRing.rotation.x = Math.PI / 2;
    harvestRing.rotation.z = Math.PI / 6;
    harvestRing.position.y = 0.26;
    harvestRing.userData = { pulseRing: true };
    group.add(harvestRing);
  }

  return group;
}

/**
 * Interactive 3D Glowing Placement Pedestal for valid Village / Citadel Vertices
 */
export function create3DVertexTargetBeacon(isUpgrade: boolean): THREE.Group {
  const group = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color: isUpgrade ? 0xfef08a : 0xfbbf24,
    emissive: isUpgrade ? 0xf59e0b : 0xd97706,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(isUpgrade ? 0.34 : 0.25, 0.036, 10, 24),
    mat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = isUpgrade ? 0.32 : 0.24;
  ring.userData = { pulseRing: true };
  group.add(ring);

  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mat);
  diamond.position.y = isUpgrade ? 0.82 : 0.56;
  diamond.userData = { floatMarker: true, baseY: isUpgrade ? 0.82 : 0.56 };
  group.add(diamond);

  // Forgiving invisible touch sphere hitbox for effortless tapping on iPad & phones
  const hitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.42;
  group.add(hitbox);

  return group;
}

/**
 * Interactive 3D Glowing Target Strip for valid Canal Edges
 */
export function create3DEdgeTargetBeacon(length: number): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });

  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(length * 0.72, 0.5), 0.08, 0.16),
    mat
  );
  bar.position.y = 0.25;
  group.add(bar);

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), mat);
  orb.position.y = 0.46;
  orb.userData = { floatMarker: true, baseY: 0.46 };
  group.add(orb);

  // Forgiving invisible touch box hitbox along edge
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(length * 0.88, 0.65), 0.55, 0.42),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.32;
  group.add(hitbox);

  return group;
}

/**
 * Interactive 3D Target Halo for moving the Monsoon Storm onto a hex
 */
export function create3DMonsoonHexTarget(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.042, 10, 28),
    mat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.34;
  ring.userData = { pulseRing: true };
  group.add(ring);

  const hitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(AYU_HEX_WORLD_RADIUS * 0.9, AYU_HEX_WORLD_RADIUS * 0.9, 0.65, 6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.35;
  group.add(hitbox);

  return group;
}

/**
 * Factory for the 360° Ayutthaya Landmark Inspector Modal
 */
export function create3DAyutthayaShowcaseModel(
  id: Ayutthaya3DShowcaseId,
  maxAnisotropy = 4
): THREE.Group {
  switch (id) {
    case 'village':
      return create3DThaiVillage('#F59E0B', 1.85);
    case 'citadel':
      return create3DGoldenCitadel('#E11D48', 1.55);
    case 'canal':
      return create3DCanalRoad('#10B981', 1.5);
    case 'junk_ship':
      return create3DTradeJunkShip(2, '#F59E0B', 1.55);
    case 'monsoon':
      return create3DMonsoonStorm(1.45);
    case 'dice': {
      const pair = new THREE.Group();
      const d1 = create3DAyutthayaDie(0.56, maxAnisotropy);
      d1.position.set(-0.38, 0.3, 0.06);
      d1.rotation.set(0, 0.35, 0);
      pair.add(d1);

      const d2 = create3DAyutthayaDie(0.56, maxAnisotropy);
      const rot = getDieTargetEulerForValue(6);
      d2.position.set(0.38, 0.3, -0.06);
      d2.rotation.set(rot.rx, -0.4, rot.rz);
      pair.add(d2);
      return pair;
    }
    case 'rice': {
      const tile = create3DAyutthayaHexTile({
        hexId: 1,
        terrain: 'rice',
        numberToken: 6,
        isRolledMatch: false,
        isSelectableMonsoon: false,
        maxAnisotropy,
      });
      tile.scale.setScalar(0.88);
      return tile;
    }
    case 'brick': {
      const tile = create3DAyutthayaHexTile({
        hexId: 4,
        terrain: 'brick',
        numberToken: 8,
        isRolledMatch: false,
        isSelectableMonsoon: false,
        maxAnisotropy,
      });
      tile.scale.setScalar(0.88);
      return tile;
    }
  }
}

export function getPortAccentColor(resource: string): string {
  if (resource === 'any') return '#FEF3C7';
  const meta =
    AYUTTHAYA_RESOURCES[resource as keyof typeof AYUTTHAYA_RESOURCES];
  return meta?.hexFillColor ?? '#F59E0B';
}
