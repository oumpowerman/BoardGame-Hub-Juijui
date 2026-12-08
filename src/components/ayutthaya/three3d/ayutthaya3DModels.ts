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

const terrainTexCache = new Map<AyutthayaTerrainId, THREE.CanvasTexture>();
let cachedRiverWaterTex: THREE.CanvasTexture | null = null;

/**
 * Procedural seamless Chao Phraya River water texture with golden-hour sun glints
 * (cached & marked sharedTexture so scene rebuilds never re-allocate).
 */
export function getRiverWaterTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  if (cachedRiverWaterTex) return cachedRiverWaterTex;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F2A4D';
  ctx.fillRect(0, 0, size, size);

  // Seamless sinusoidal wave bands & golden dusk reflections
  for (let row = 0; row < 36; row++) {
    const baseY = (row / 36) * size;
    const isGoldGlint = row % 5 === 0;
    ctx.strokeStyle = isGoldGlint
      ? 'rgba(251, 191, 36, 0.16)'
      : row % 2 === 0
      ? 'rgba(56, 189, 248, 0.14)'
      : 'rgba(15, 23, 42, 0.24)';
    ctx.lineWidth = isGoldGlint ? 2.2 : 3.5;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const t = (x / size) * Math.PI * 2;
      const wave =
        Math.sin(t * 2 + row * 0.9) * 5 + Math.cos(t * 4 - row * 0.6) * 2.2;
      if (x === 0) ctx.moveTo(x, baseY + wave);
      else ctx.lineTo(x, baseY + wave);
    }
    ctx.stroke();
  }

  // Subtle dappled specular ripples
  for (let i = 0; i < 90; i++) {
    const rx = ((i * 73) % size);
    const ry = ((i * 139) % size);
    const rw = 14 + (i % 5) * 8;
    ctx.fillStyle =
      i % 4 === 0 ? 'rgba(254, 240, 138, 0.14)' : 'rgba(125, 211, 252, 0.11)';
    ctx.beginPath();
    ctx.ellipse(rx, ry, rw, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.userData = { sharedTexture: true };
  cachedRiverWaterTex = tex;
  return tex;
}

function getTerrainTopTexture(
  terrain: AyutthayaTerrainId,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const cached = terrainTexCache.get(terrain);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (terrain === 'rice') {
    const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 145);
    g.addColorStop(0, '#E0B83E');
    g.addColorStop(1, '#9E7B1E');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Terraced paddy contour bunds & subtle crop rows
    ctx.strokeStyle = 'rgba(120, 82, 16, 0.34)';
    ctx.lineWidth = 3;
    for (let r = 34; r <= 122; r += 22) {
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.25)';
    ctx.lineWidth = 1.5;
    for (let y = 16; y < size; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + 6);
      ctx.stroke();
    }
  } else if (terrain === 'teak') {
    const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 145);
    g.addColorStop(0, '#227D4C');
    g.addColorStop(1, '#12462A');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Dappled forest moss & warm earth clearings
    for (let i = 0; i < 48; i++) {
      const x = (i * 53) % size;
      const y = (i * 89) % size;
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(74, 222, 128, 0.16)' : 'rgba(120, 74, 34, 0.14)';
      ctx.beginPath();
      ctx.arc(x, y, 8 + (i % 5) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'silk') {
    const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 145);
    g.addColorStop(0, '#5446C9');
    g.addColorStop(1, '#2E237B');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Royal Lai-Thai golden diamond weave motif
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.lineWidth = 1.6;
    for (let i = -size; i < size * 2; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, size);
      ctx.lineTo(i + size, 0);
      ctx.stroke();
    }
  } else if (terrain === 'brick') {
    const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 145);
    g.addColorStop(0, '#B94A32');
    g.addColorStop(1, '#7A2A1A');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Mon terracotta brickwork courtyard pattern
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.18)';
    ctx.lineWidth = 1.5;
    for (let row = 0; row < 12; row++) {
      const y = row * 22;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      const offset = (row % 2) * 18;
      for (let x = offset; x < size; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 22);
        ctx.stroke();
      }
    }
  } else if (terrain === 'spices') {
    const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 145);
    g.addColorStop(0, '#64748B');
    g.addColorStop(1, '#334155');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Craggy slate strata + silver tin mineral flecks
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = i * 20;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + ((i % 3) - 1) * 18);
      ctx.stroke();
    }
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(226, 232, 240, 0.36)' : 'rgba(217, 119, 6, 0.25)';
      ctx.fillRect((i * 67) % size, (i * 43) % size, 4, 4);
    }
  } else {
    // Floodplain alluvial delta silt with braided rivulets
    const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 145);
    g.addColorStop(0, '#64798F');
    g.addColorStop(1, '#3E5166');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(128, 128, 28 + i * 18, 0.2 * i, Math.PI * 1.4 + 0.2 * i);
      ctx.stroke();
    }
  }

  // Subtle gilded inner hex framing ring for premium boardgame tile craftsmanship
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.26)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.userData = { sharedTexture: true };
  terrainTexCache.set(terrain, tex);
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
      new THREE.MeshPhysicalMaterial({
        map: getDieFaceTexture(v, maxAnisotropy),
        roughness: 0.22,
        metalness: 0.06,
        clearcoat: 0.82,
        clearcoatRoughness: 0.12,
      })
  );

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    materials
  );
  cube.castShadow = true;
  cube.receiveShadow = true;
  group.add(cube);

  // Subtle golden corner trim studs
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.2,
    metalness: 0.92,
  });
  const cornerGeo = new THREE.SphereGeometry(size * 0.065, 10, 10);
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

  // 2. Elevated timber veranda deck, entry steps & house body
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.036, 0.28),
    deckWoodMat
  );
  deck.position.y = 0.17;
  deck.castShadow = true;
  group.add(deck);

  // Carved wooden entry stairs at front (+Z)
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.022, 0.038),
      deckWoodMat
    );
    step.position.set(0, 0.055 + s * 0.038, 0.2 - s * 0.028);
    group.add(step);
  }

  const houseBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.175, 0.2),
    wallWoodMat
  );
  houseBody.position.y = 0.275;
  houseBody.castShadow = true;
  group.add(houseBody);

  // Warm glowing window accents front & back + hanging veranda lantern
  const windowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.062, 0.212),
    windowGlowMat
  );
  windowStrip.position.y = 0.275;
  group.add(windowStrip);

  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.026, 0),
    windowGlowMat
  );
  lantern.position.set(0.12, 0.31, 0.145);
  group.add(lantern);

  // 3. Steep Ayutthaya Thai Gable Roof (3-sided extruded prism)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-0.19, 0);
  gableShape.lineTo(0.19, 0);
  gableShape.lineTo(0, 0.23);
  gableShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -0.175);
  roofGeo.rotateY(Math.PI / 2);

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.y = 0.355;
  roofMesh.castShadow = true;
  group.add(roofMesh);

  // 4. Golden Ridge Beam, Gable Panlom Bargeboards & Dual Curved Chofa Finials (ช่อฟ้า)
  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.03, 0.032),
    goldMat
  );
  ridge.position.y = 0.585;
  group.add(ridge);

  const panlomGeo = new THREE.BoxGeometry(0.022, 0.28, 0.022);
  for (const sideX of [-0.185, 0.185]) {
    const pL = new THREE.Mesh(panlomGeo, goldMat);
    pL.position.set(sideX, 0.47, -0.095);
    pL.rotation.x = 0.68;
    group.add(pL);

    const pR = new THREE.Mesh(panlomGeo, goldMat);
    pR.position.set(sideX, 0.47, 0.095);
    pR.rotation.x = -0.68;
    group.add(pR);
  }

  const chofaGeo = new THREE.ConeGeometry(0.024, 0.12, 8);
  const chofaL = new THREE.Mesh(chofaGeo, goldMat);
  chofaL.position.set(-0.195, 0.635, 0);
  chofaL.rotation.z = 0.36;
  group.add(chofaL);

  const chofaR = new THREE.Mesh(chofaGeo, goldMat);
  chofaR.position.set(0.195, 0.635, 0);
  chofaR.rotation.z = -0.36;
  group.add(chofaR);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Ayutthaya Golden Chedi & Fortress Citadel (เมืองท่า / ป้อมเจดีย์ทอง 3D):
 * Octagonal fortified stone walls in player color + gleaming 32-seg clearcoat golden bell Chedi spire
 * + corner watch battlements + Sema crenellations + warm palace glow.
 */
export function create3DGoldenCitadel(
  colorHex: string,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const teamColor = new THREE.Color(colorHex);

  const fortressMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.32,
    metalness: 0.28,
  });
  const brickBaseMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.76,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.14,
    metalness: 0.94,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
  });
  const whiteStuccoMat = new THREE.MeshStandardMaterial({
    color: 0xf8f3e6,
    roughness: 0.46,
    metalness: 0.08,
  });

  // 1. Stepped octagonal Ayutthaya fortress terrace
  const lowerTerrace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.37, 0.12, 8),
    brickBaseMat
  );
  lowerTerrace.position.y = 0.06;
  lowerTerrace.castShadow = true;
  lowerTerrace.receiveShadow = true;
  group.add(lowerTerrace);

  const wallTier = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.305, 0.16, 8),
    fortressMat
  );
  wallTier.position.y = 0.2;
  wallTier.castShadow = true;
  group.add(wallTier);

  // 8 White-Stucco Ayutthaya Sema Battlements around the rampart perimeter
  const semaGeo = new THREE.ConeGeometry(0.034, 0.075, 4);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const sema = new THREE.Mesh(semaGeo, whiteStuccoMat);
    sema.position.set(Math.cos(ang) * 0.27, 0.31, Math.sin(ang) * 0.27);
    sema.rotation.y = -ang;
    group.add(sema);
  }

  // 4 White-Stucco Fortress Corner Turrets (ป้อมกำแพงเมือง)
  const turretGeo = new THREE.BoxGeometry(0.095, 0.22, 0.095);
  const turretCapGeo = new THREE.ConeGeometry(0.075, 0.095, 4);
  const offsets: [number, number][] = [
    [-0.21, -0.21],
    [0.21, -0.21],
    [-0.21, 0.21],
    [0.21, 0.21],
  ];
  for (const [tx, tz] of offsets) {
    const t = new THREE.Mesh(turretGeo, whiteStuccoMat);
    t.position.set(tx, 0.19, tz);
    t.castShadow = true;
    group.add(t);

    const cap = new THREE.Mesh(turretCapGeo, fortressMat);
    cap.position.set(tx, 0.345, tz);
    cap.rotation.y = Math.PI / 4;
    group.add(cap);

    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      goldMat
    );
    finial.position.set(tx, 0.4, tz);
    group.add(finial);
  }

  // 2. Central Golden Ayutthaya Bell-Shaped Chedi (32-segment LatheGeometry with lotus base & Chatra rings)
  const chediPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.21, 0.0),
    new THREE.Vector2(0.195, 0.05),
    new THREE.Vector2(0.16, 0.09), // Lotus base collar (ฐานบัว)
    new THREE.Vector2(0.18, 0.12),
    new THREE.Vector2(0.15, 0.145),
    new THREE.Vector2(0.175, 0.22), // Bell belly (องค์ระฆัง)
    new THREE.Vector2(0.14, 0.31),
    new THREE.Vector2(0.088, 0.36), // Harmika (บัลลังก์)
    new THREE.Vector2(0.094, 0.41),
    new THREE.Vector2(0.06, 0.48), // Ringed spire (ปล้องไฉน)
    new THREE.Vector2(0.038, 0.6),
    new THREE.Vector2(0.016, 0.72),
    new THREE.Vector2(0.0, 0.8), // Golden tip (ยอดฉัตร)
  ];
  const chediGeo = new THREE.LatheGeometry(chediPoints, 32);
  const chediMesh = new THREE.Mesh(chediGeo, goldMat);
  chediMesh.position.y = 0.275;
  chediMesh.castShadow = true;
  group.add(chediMesh);

  // Golden base halo band
  const haloBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.295, 0.022, 10, 32),
    goldMat
  );
  haloBand.rotation.x = Math.PI / 2;
  haloBand.position.y = 0.285;
  group.add(haloBand);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Canal / Causeway Road with sculpted Thai long-tail boat (คลองและเรือหางยาว 3D)
 */
export function create3DCanalRoad(
  colorHex: string,
  length: number
): THREE.Group {
  const group = new THREE.Group();
  const teamColor = new THREE.Color(colorHex);

  const bankMat = new THREE.MeshStandardMaterial({
    color: 0x452815,
    roughness: 0.7,
    metalness: 0.08,
  });
  const channelMat = new THREE.MeshPhysicalMaterial({
    color: teamColor,
    roughness: 0.16,
    metalness: 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    emissive: teamColor,
    emissiveIntensity: 0.22,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.88,
  });

  const usableLen = Math.max(length * 0.78, 0.55);

  // Outer timber-stone embankment
  const embankment = new THREE.Mesh(
    new THREE.BoxGeometry(usableLen, 0.08, 0.23),
    bankMat
  );
  embankment.position.y = 0.04;
  embankment.castShadow = true;
  embankment.receiveShadow = true;
  group.add(embankment);

  // Colored glossy merchant canal water strip seated cleanly above embankment
  const channel = new THREE.Mesh(
    new THREE.BoxGeometry(usableLen * 0.94, 0.022, 0.145),
    channelMat
  );
  channel.position.y = 0.086;
  group.add(channel);

  // Sculpted tapered wooden Thai Sampan / Long-tail boat sitting along the canal
  const boatShape = new THREE.Shape();
  boatShape.moveTo(-0.15, 0);
  boatShape.quadraticCurveTo(-0.08, 0.048, 0, 0.05);
  boatShape.quadraticCurveTo(0.08, 0.048, 0.16, 0);
  boatShape.quadraticCurveTo(0.08, -0.048, 0, -0.05);
  boatShape.quadraticCurveTo(-0.08, -0.048, -0.15, 0);
  boatShape.closePath();

  const boatHullGeo = new THREE.ExtrudeGeometry(boatShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  boatHullGeo.rotateX(-Math.PI / 2);
  const boatHull = new THREE.Mesh(boatHullGeo, bankMat);
  boatHull.position.y = 0.102;
  boatHull.castShadow = true;
  group.add(boatHull);

  const boatCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.045, 0.125, 12, 1, false, 0, Math.PI),
    goldTrimMat
  );
  boatCanopy.rotation.z = Math.PI / 2;
  boatCanopy.position.y = 0.145;
  group.add(boatCanopy);

  return group;
}

/**
 * Procedural 3D Foreign Trade Junk Ship (เรือสำเภาค้าขาย 3D) for the 9 Coastal Ports
 * Sculpted tapered ExtrudeGeometry hull, stern cabin with lanterns, curved billowing sail & dragon prow.
 */
export function create3DTradeJunkShip(
  ratio: 2 | 3,
  accentHex = '#F59E0B',
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x5c2e14,
    roughness: 0.58,
    metalness: 0.1,
  });
  const redLacquerMat = new THREE.MeshPhysicalMaterial({
    color: 0x991b1b,
    roughness: 0.3,
    metalness: 0.15,
    clearcoat: 0.6,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x8c562c,
    roughness: 0.68,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: ratio === 2 ? new THREE.Color(accentHex) : 0xfef3c7,
    roughness: 0.52,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.18,
    metalness: 0.92,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.2,
  });

  // 1. Sculpted tapered Junk Hull via beveled ExtrudeGeometry
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.34, -0.1);
  hullShape.quadraticCurveTo(0.04, -0.155, 0.38, -0.02);
  hullShape.lineTo(0.42, 0);
  hullShape.lineTo(0.38, 0.02);
  hullShape.quadraticCurveTo(0.04, 0.155, -0.34, 0.1);
  hullShape.quadraticCurveTo(-0.39, 0, -0.34, -0.1);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.01;
  hull.castShadow = true;
  group.add(hull);

  // Golden hull trim band
  const hullTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.024, 0.255),
    goldMat
  );
  hullTrim.position.set(-0.02, 0.15, 0);
  group.add(hullTrim);

  // Raised lacquer stern cabin gallery + glowing stern lanterns
  const stern = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.15, 0.22),
    redLacquerMat
  );
  stern.position.set(-0.22, 0.22, 0);
  stern.castShadow = true;
  group.add(stern);

  const sternRoof = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.03, 0.25),
    goldMat
  );
  sternRoof.position.set(-0.22, 0.305, 0);
  group.add(sternRoof);

  for (const lz of [-0.075, 0.075]) {
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 10, 10),
      lanternMat
    );
    lantern.position.set(-0.34, 0.24, lz);
    group.add(lantern);
  }

  // Swept gilded prow figurehead
  const prowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.12, 0),
    new THREE.Vector3(0.45, 0.2, 0),
    new THREE.Vector3(0.5, 0.28, 0),
  ]);
  const prowFinial = new THREE.Mesh(
    new THREE.TubeGeometry(prowCurve, 12, 0.022, 8, false),
    goldMat
  );
  group.add(prowFinial);

  // 2. Main Mast + Curved Billowing Ribbed Junk Sail
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.024, 0.74, 10),
    deckMat
  );
  mast.position.set(0.04, 0.48, 0);
  group.add(mast);

  // Billowing curved sail arc in XZ extruded vertically
  const sailArc = new THREE.Shape();
  sailArc.moveTo(-0.02, -0.19);
  sailArc.quadraticCurveTo(0.09, 0, -0.02, 0.19);
  sailArc.lineTo(-0.042, 0.185);
  sailArc.quadraticCurveTo(0.064, 0, -0.042, -0.185);
  sailArc.closePath();

  const sailGeo = new THREE.ExtrudeGeometry(sailArc, {
    depth: 0.44,
    bevelEnabled: false,
  });
  sailGeo.rotateX(-Math.PI / 2);
  const mainSail = new THREE.Mesh(sailGeo, sailMat);
  mainSail.position.set(0.07, 0.28, 0);
  mainSail.rotation.y = 0.22;
  mainSail.castShadow = true;
  group.add(mainSail);

  // Horizontal golden bamboo sail battens tracking sail billow
  for (const by of [0.35, 0.48, 0.61]) {
    const batten = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.4, 8),
      goldMat
    );
    batten.rotation.x = Math.PI / 2;
    batten.rotation.z = 0.22;
    batten.position.set(0.11, by, 0);
    group.add(batten);
  }

  // Golden mast pennant flag
  const flag = new THREE.Mesh(
    new THREE.ConeGeometry(0.042, 0.16, 4),
    goldMat
  );
  flag.rotation.z = Math.PI / 2;
  flag.position.set(-0.04, 0.83, 0);
  group.add(flag);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Swirling Monsoon Storm Vortex (พายุน้ำหลาก 3D)
 * Double-sided concentric counter-rotating vortex cones + lightning core + storm clouds.
 */
export function create3DMonsoonStorm(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.12,
  });
  const vortexMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.68,
    roughness: 0.2,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerVortexMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.25,
    roughness: 0.15,
  });

  // Swirling base flood ring
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.37, 0.032, 12, 32),
    vortexMat
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.05;
  baseRing.userData = { spinPart: true, speed: 2.2 };
  group.add(baseRing);

  // Outer & Inner Double-Sided Funnel Vortex Cones (visible cleanly from elevated top-down camera)
  const funnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.09, 0.56, 20, 1, true),
    vortexMat
  );
  funnel.position.y = 0.34;
  funnel.userData = { spinPart: true, speed: -3.2 };
  group.add(funnel);

  const innerFunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.05, 0.52, 16, 1, true),
    innerVortexMat
  );
  innerFunnel.position.y = 0.34;
  innerFunnel.userData = { spinPart: true, speed: 4.4 };
  group.add(innerFunnel);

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
    [0, 0.06, 0, 0.23],
    [-0.18, 0, 0.09, 0.18],
    [0.19, 0.02, -0.06, 0.19],
    [0.05, 0, 0.18, 0.16],
    [-0.1, 0.02, -0.17, 0.17],
  ];
  for (const [px, py, pz, r] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), cloudMat);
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
  // Top face of topSlab is strictly at y = 0.21
  const GROUND_Y = 0.21;

  if (terrain === 'rice') {
    // Terraced golden paddy bundles + miniature Thai rice barn seated cleanly on GROUND_Y
    const stalkMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.68,
      metalness: 0.08,
    });
    const barnWoodMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.7,
    });
    const barnRoofMat = new THREE.MeshStandardMaterial({
      color: 0xa16207,
      roughness: 0.58,
    });

    for (let i = 0; i < 6; i++) {
      const ang = seedAngle + (i / 6) * Math.PI * 2;
      const rad = 0.68 + (i % 2) * 0.11;
      const sheaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.22, 8),
        stalkMat
      );
      sheaf.position.set(Math.cos(ang) * rad, GROUND_Y + 0.11, Math.sin(ang) * rad);
      sheaf.castShadow = true;
      group.add(sheaf);
    }

    // Mini rice barn at one edge
    const bx = Math.cos(seedAngle + 0.5) * 0.68;
    const bz = Math.sin(seedAngle + 0.5) * 0.68;
    const barn = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.16), barnWoodMat);
    barn.position.set(bx, GROUND_Y + 0.07, bz);
    barn.rotation.y = seedAngle;
    barn.castShadow = true;
    group.add(barn);

    const bRoof = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 4), barnRoofMat);
    bRoof.position.set(bx, GROUND_Y + 0.195, bz);
    bRoof.rotation.y = seedAngle + Math.PI / 4;
    bRoof.castShadow = true;
    group.add(bRoof);
    return;
  }

  if (terrain === 'teak') {
    // 6 Multi-tiered procedural Thai Teak Trees cleanly grounded on GROUND_Y
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3415,
      roughness: 0.85,
    });
    const leafDarkMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.66,
    });
    const leafBrightMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.6,
    });

    for (let i = 0; i < 6; i++) {
      const ang = seedAngle + (i / 6) * Math.PI * 2;
      const rad = i % 2 === 0 ? 0.66 : 0.78;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      const hScale = 0.88 + ((hexId + i) % 3) * 0.14;

      const trunkH = 0.22 * hScale;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.048, trunkH, 8),
        trunkMat
      );
      trunk.position.set(tx, GROUND_Y + trunkH * 0.5, tz);
      group.add(trunk);

      const canopy1 = new THREE.Mesh(
        new THREE.ConeGeometry(0.175 * hScale, 0.28 * hScale, 8),
        i % 2 === 0 ? leafDarkMat : leafBrightMat
      );
      canopy1.position.set(tx, GROUND_Y + trunkH * 0.75 + 0.13 * hScale, tz);
      canopy1.castShadow = true;
      group.add(canopy1);

      const canopy2 = new THREE.Mesh(
        new THREE.ConeGeometry(0.125 * hScale, 0.22 * hScale, 8),
        leafBrightMat
      );
      canopy2.position.set(tx, GROUND_Y + trunkH * 0.75 + 0.28 * hScale, tz);
      group.add(canopy2);
    }
    return;
  }

  if (terrain === 'silk') {
    // Indigo & gold silk weaving pavilions + colorful silk banners seated cleanly on GROUND_Y
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.62,
    });
    const goldRodMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.85,
    });
    const silkMats = [
      new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        roughness: 0.34,
        metalness: 0.18,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xc026d3,
        roughness: 0.34,
        metalness: 0.18,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.3,
        metalness: 0.38,
      }),
    ];

    for (let i = 0; i < 4; i++) {
      const ang = seedAngle + (i / 4) * Math.PI * 2 + 0.2;
      const rad = 0.68;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;

      const frame = new THREE.Group();
      frame.position.set(sx, GROUND_Y, sz);
      frame.rotation.y = -ang;

      const p1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.29, 8),
        postMat
      );
      p1.position.set(-0.1, 0.145, 0);
      frame.add(p1);

      const p2 = p1.clone();
      p2.position.x = 0.1;
      frame.add(p2);

      const topBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8),
        goldRodMat
      );
      topBar.rotation.z = Math.PI / 2;
      topBar.position.y = 0.285;
      frame.add(topBar);

      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(0.185, 0.21, 0.032),
        silkMats[i % silkMats.length]
      );
      cloth.position.y = 0.175;
      cloth.castShadow = true;
      frame.add(cloth);

      group.add(frame);
    }
    return;
  }

  if (terrain === 'brick') {
    // Beehive Mon brick kilns (DoubleSide + flue cap) + glowing ember doorway + terracotta brick stacks
    const clayMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.76,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.1,
    });

    for (let i = 0; i < 3; i++) {
      const ang = seedAngle + (i / 3) * Math.PI * 2;
      const kx = Math.cos(ang) * 0.68;
      const kz = Math.sin(ang) * 0.68;

      const kiln = new THREE.Mesh(
        new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        clayMat
      );
      kiln.position.set(kx, GROUND_Y, kz);
      kiln.castShadow = true;
      group.add(kiln);

      const flue = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.055, 0.05, 10),
        clayMat
      );
      flue.position.set(kx, GROUND_Y + 0.17, kz);
      group.add(flue);

      const ember = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.06), emberMat);
      ember.position.set(
        kx - Math.cos(ang) * 0.125,
        GROUND_Y + 0.038,
        kz - Math.sin(ang) * 0.125
      );
      ember.rotation.y = -ang;
      group.add(ember);

      // Two-tier brick stack beside kiln
      const stack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.095, 0.12), brickMat);
      stack.position.set(
        Math.cos(ang + 0.52) * 0.72,
        GROUND_Y + 0.048,
        Math.sin(ang + 0.52) * 0.72
      );
      stack.rotation.y = ang;
      stack.castShadow = true;
      group.add(stack);
    }
    return;
  }

  if (terrain === 'spices') {
    // Craggy Tin Mountain Peaks + gleaming metallic veins & spice urns
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.82,
      metalness: 0.18,
    });
    const tinMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.94,
    });
    const spiceUrnMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.38,
      metalness: 0.34,
    });

    for (let i = 0; i < 4; i++) {
      const ang = seedAngle + (i / 4) * Math.PI * 2;
      const mx = Math.cos(ang) * 0.68;
      const mz = Math.sin(ang) * 0.68;
      const h = 0.36 + (i % 2) * 0.16;

      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.24, h, 6), rockMat);
      peak.position.set(mx, GROUND_Y + h * 0.48, mz);
      peak.rotation.y = ang;
      peak.castShadow = true;
      group.add(peak);

      const ore = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.075, 0),
        i % 2 === 0 ? tinMat : spiceUrnMat
      );
      ore.position.set(
        Math.cos(ang + 0.42) * 0.72,
        GROUND_Y + 0.06,
        Math.sin(ang + 0.42) * 0.72
      );
      group.add(ore);
    }
    return;
  }

  // Floodplain: glossy alluvial pool raised cleanly above GROUND_Y (zero Z-fighting!) + lotus pads & golden reeds
  const poolMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.1,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.6, 0.026, 24),
    poolMat
  );
  pool.position.y = GROUND_Y + 0.013;
  group.add(pool);

  const padMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.55,
  });
  const lotusMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xdb2777,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const reedMat = new THREE.MeshStandardMaterial({
    color: 0xca8a04,
    roughness: 0.75,
  });

  for (let i = 0; i < 4; i++) {
    const ang = seedAngle + (i / 4) * Math.PI * 2;
    const lx = Math.cos(ang) * 0.34;
    const lz = Math.sin(ang) * 0.34;
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.01, 12),
      padMat
    );
    pad.position.set(lx, GROUND_Y + 0.032, lz);
    group.add(pad);

    if (i % 2 === 0) {
      const lotus = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.036, 0),
        lotusMat
      );
      lotus.position.set(lx, GROUND_Y + 0.056, lz);
      group.add(lotus);
    }

    const reed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.018, 0.2, 6),
      reedMat
    );
    reed.position.set(Math.cos(ang + 0.4) * 0.64, GROUND_Y + 0.1, Math.sin(ang + 0.4) * 0.64);
    reed.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.12;
    group.add(reed);
  }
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

  // 1. Riverbank cliff skirt extending below y = 0 (-0.06 .. +0.16) so bottom never Z-fights with riverPlane at y = 0
  const bankMat = new THREE.MeshStandardMaterial({
    color: 0x5c422a,
    roughness: 0.86,
    metalness: 0.06,
  });
  const bankBase = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.035, 0.22, 6),
    bankMat
  );
  bankBase.position.y = 0.05;
  bankBase.receiveShadow = true;
  group.add(bankBase);

  // 2. Textured biome topsoil hex slab (y = 0.15 .. 0.21)
  const topTex = getTerrainTopTexture(options.terrain, options.maxAnisotropy ?? 4);
  const topSideMat = new THREE.MeshStandardMaterial({
    color: 0x735232,
    roughness: 0.78,
    metalness: 0.08,
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.72,
    metalness: 0.08,
    emissive: options.isRolledMatch
      ? 0xf59e0b
      : options.isSelectableMonsoon
      ? 0x0284c7
      : 0x000000,
    emissiveIntensity: options.isRolledMatch
      ? 0.3
      : options.isSelectableMonsoon
      ? 0.24
      : 0,
  });
  // CylinderGeometry groups: [0: side wall, 1: top cap, 2: bottom cap]
  const topSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.94, r * 0.97, 0.06, 6),
    [topSideMat, topMat, topSideMat]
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
