import * as THREE from 'three';
import {
  AYUTTHAYA_RESOURCES,
  AyutthayaTerrainId,
  getNumberPipCount,
} from '../../../../data/ayutthayaData';
import { HEX_RADIUS } from '../../../../utils/ayutthayaMapTopology';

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
  | 'teak'
  | 'silk'
  | 'brick'
  | 'spices'
  | 'floodplain';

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
    id: 'teak',
    labelTh: 'ป่าไม้สักทอง 3D',
    subtitleTh: 'แหล่งผลิตทรัพยากรไม้สัก (🪵)',
    descTh:
      'ผืนป่าไม้สักหนาทึบแหล่งแปรรูปซุงและไม้ต่อเรือ วัตถุดิบหลักในการขุดคลองส่งน้ำและก่อสร้างเรือนไทยทรงจั่ว',
    emoji: '🪵',
  },
  {
    id: 'silk',
    labelTh: 'หมู่บ้านทอผ้าไหม 3D',
    subtitleTh: 'แหล่งผลิตทรัพยากรผ้าไหม (🧣)',
    descTh:
      'กี่ทอผ้าไหมและซุ้มผ้าแพรพรรณหลากสีริมฝั่งน้ำ ใช้สำหรับสร้างเรือนไทยและการจั่วการ์ดสารตราราชสำนัก',
    emoji: '🧣',
  },
  {
    id: 'brick',
    labelTh: 'เตาเผาอิฐมอญ 3D',
    subtitleTh: 'แหล่งผลิตอิฐมอญ (🧱)',
    descTh:
      'เตาเผาดินเหนียวทรงโดมและกองอิฐมอญสีดินเผา วัตถุดิบสำคัญในการขุดคลองและก่อสร้างฐานเรือนไทย',
    emoji: '🧱',
  },
  {
    id: 'spices',
    labelTh: 'ภูเขาแร่ดีบุกและเครื่องเทศ 3D',
    subtitleTh: 'แหล่งผลิตดีบุก & เครื่องเทศ (🏺)',
    descTh:
      'เทือกเขาแร่ดีบุกและคลังเครื่องเทศล้ำค่า สินค้าส่งออกสำคัญสำหรับอัปเกรดเจดีย์ทองเมืองท่าและจั่วการ์ดสารตรา',
    emoji: '🏺',
  },
  {
    id: 'floodplain',
    labelTh: 'พื้นที่น้ำหลากเจ้าพระยา 3D',
    subtitleTh: 'เขตน้ำท่วมถึง · จุดเริ่มต้นพายุน้ำหลาก (🌊)',
    descTh:
      'ที่ราบลุ่มน้ำท่วมถึงกลางเกาะซึ่งไม่ผลิตทรัพยากร และเป็นจุดตั้งต้นของพายุน้ำหลากก่อนเคลื่อนย้ายไปปิดกั้นช่องอื่น',
    emoji: '🌊',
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
const terrainTexCache = new Map<AyutthayaTerrainId, THREE.CanvasTexture>();
let cachedRiverWaterTex: THREE.CanvasTexture | null = null;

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

  const grad = ctx.createRadialGradient(cx - 22, cy - 22, 16, cx, cy, 122);
  grad.addColorStop(0, '#FFFDF5');
  grad.addColorStop(0.78, '#F4E8CE');
  grad.addColorStop(1, '#DFC89A');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.fill();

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

  ctx.fillStyle = isRedHot ? '#A61C1C' : '#132743';
  ctx.font = '900 112px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), cx, cy - 12);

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

export function getDieFaceTexture(
  value: number,
  maxAnisotropy = 4
): THREE.CanvasTexture {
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

  for (let i = 0; i < 90; i++) {
    const rx = (i * 73) % size;
    const ry = (i * 139) % size;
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

export function getTerrainTopTexture(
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

export function getPortAccentColor(resource: string): string {
  if (resource === 'any') return '#FEF3C7';
  const meta =
    AYUTTHAYA_RESOURCES[resource as keyof typeof AYUTTHAYA_RESOURCES];
  return meta?.hexFillColor ?? '#F59E0B';
}
