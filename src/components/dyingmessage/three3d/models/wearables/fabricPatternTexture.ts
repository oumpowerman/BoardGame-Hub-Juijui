import * as THREE from 'three';

export type FabricPatternType =
  | 'solid'
  | 'striped'
  | 'plaid'
  | 'graphic'
  | 'dotted'
  | 'linen';

/**
 * Procedural Canvas2D fabric pattern texture generator shared by garments and patterned socks
 */
export function createPatternFabricTexture(
  primaryHex: number,
  accentHex: number,
  patternType: FabricPatternType = 'solid'
): THREE.CanvasTexture | null {
  if (patternType === 'solid' || typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const pColor = `#${primaryHex.toString(16).padStart(6, '0')}`;
  const aColor = `#${accentHex.toString(16).padStart(6, '0')}`;

  ctx.fillStyle = pColor;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = aColor;
  ctx.strokeStyle = aColor;

  if (patternType === 'striped') {
    for (let y = 0; y < 128; y += 20) {
      ctx.fillRect(0, y, 128, 8);
    }
  } else if (patternType === 'plaid') {
    ctx.globalAlpha = 0.65;
    for (let i = 0; i < 128; i += 24) {
      ctx.fillRect(0, i, 128, 6);
      ctx.fillRect(i, 0, 6, 128);
    }
  } else if (patternType === 'graphic') {
    ctx.beginPath();
    ctx.arc(64, 64, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pColor;
    ctx.beginPath();
    ctx.moveTo(64, 38);
    ctx.lineTo(84, 82);
    ctx.lineTo(44, 82);
    ctx.closePath();
    ctx.fill();
  } else if (patternType === 'linen') {
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 128; i += 6) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
