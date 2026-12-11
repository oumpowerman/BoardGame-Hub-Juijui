import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  cacheKey?: string,
  repeat = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
  }
  tex.needsUpdate = true;
  if (cacheKey) {
    tex.userData.sharedTexture = true;
    textureCache.set(cacheKey, tex);
  }
  return tex;
}

export function getAsphaltGroundTexture(): THREE.CanvasTexture {
  const key = 'outbreak_asphalt_ground';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const { canvas, ctx } = createCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = '#1b2029';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle aggregate grit
    for (let i = 0; i < 900; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle concrete grid expansion joints
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 252, 252);
  }
  return finalizeTexture(canvas, key, 6);
}

export function getCrossroadsTexture(): THREE.CanvasTexture {
  const key = 'outbreak_crossroads_surface';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const { canvas, ctx } = createCanvas(256, 256);
  if (ctx) {
    // Sidewalk corners
    ctx.fillStyle = '#3b4350';
    ctx.fillRect(0, 0, 256, 256);

    // Intersecting asphalt avenues
    ctx.fillStyle = '#1e242d';
    ctx.fillRect(58, 0, 140, 256);
    ctx.fillRect(0, 58, 256, 140);

    // Yellow center double-dashes
    ctx.fillStyle = '#eab308';
    ctx.fillRect(124, 6, 3, 34);
    ctx.fillRect(129, 6, 3, 34);
    ctx.fillRect(124, 216, 3, 34);
    ctx.fillRect(129, 216, 3, 34);
    ctx.fillRect(6, 124, 34, 3);
    ctx.fillRect(6, 129, 34, 3);
    ctx.fillRect(216, 124, 34, 3);
    ctx.fillRect(216, 129, 34, 3);

    // White zebra crosswalk bars on all 4 approaches
    ctx.fillStyle = '#d8dee9';
    for (let i = 0; i < 5; i++) {
      const offset = 68 + i * 24;
      ctx.fillRect(offset, 44, 14, 16);
      ctx.fillRect(offset, 196, 14, 16);
      ctx.fillRect(44, offset, 16, 14);
      ctx.fillRect(196, offset, 16, 14);
    }
  }
  return finalizeTexture(canvas, key);
}

export function getHelipadDeckTexture(): THREE.CanvasTexture {
  const key = 'outbreak_helipad_deck';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const { canvas, ctx } = createCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = '#252d3a';
    ctx.fillRect(0, 0, 256, 256);

    // Outer dashed safety border
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 220, 220);

    // Landing circle
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 76, 0, Math.PI * 2);
    ctx.stroke();

    // Bold H glyph
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(88, 76, 20, 104);
    ctx.fillRect(148, 76, 20, 104);
    ctx.fillRect(88, 118, 80, 20);
  }
  return finalizeTexture(canvas, key);
}

export function getHazardStripeTexture(): THREE.CanvasTexture {
  const key = 'outbreak_hazard_stripes';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const { canvas, ctx } = createCanvas(128, 128);
  if (ctx) {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#18181b';
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i + 144, 128);
      ctx.lineTo(i + 128, 128);
      ctx.closePath();
      ctx.fill();
    }
  }
  return finalizeTexture(canvas, key);
}

export function getParkingLotTexture(): THREE.CanvasTexture {
  const key = 'outbreak_parking_lot';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const { canvas, ctx } = createCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = '#202731';
    ctx.fillRect(0, 0, 256, 256);

    // Parking bay dividers
    ctx.fillStyle = '#cbd5e1';
    for (let x = 36; x <= 220; x += 46) {
      ctx.fillRect(x, 18, 4, 72);
      ctx.fillRect(x, 166, 4, 72);
    }

    // Green evac arrow down the middle lane
    ctx.fillStyle = '#10b981';
    ctx.fillRect(58, 120, 106, 16);
    ctx.beginPath();
    ctx.moveTo(162, 102);
    ctx.lineTo(206, 128);
    ctx.lineTo(162, 154);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(canvas, key);
}

export function createTileCoordPlaqueTexture(
  coordLabel: string,
  shortTitle: string,
  accentHex: string,
  revealed: boolean
): THREE.CanvasTexture {
  const key = `plaque_${coordLabel}_${shortTitle}_${accentHex}_${revealed ? 1 : 0}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const { canvas, ctx } = createCanvas(256, 64);
  if (ctx) {
    ctx.fillStyle = revealed ? '#0f172a' : '#131d2c';
    ctx.fillRect(0, 0, 256, 64);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);

    // Coord block on left
    ctx.fillStyle = accentHex;
    ctx.fillRect(4, 4, 62, 56);

    ctx.fillStyle = '#090d12';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(coordLabel, 35, 34);

    // Location name on right
    ctx.fillStyle = revealed ? '#f8fafc' : '#94a3b8';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const trimmed = shortTitle.length > 12 ? `${shortTitle.slice(0, 11)}…` : shortTitle;
    ctx.fillText(trimmed, 76, 34);
  }
  return finalizeTexture(canvas, key);
}

export function createThreatBadgeTexture(count: number, hasTank: boolean): THREE.CanvasTexture {
  const key = `threat_${count}_${hasTank ? 1 : 0}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const { canvas, ctx } = createCanvas(128, 64);
  if (ctx) {
    ctx.fillStyle = hasTank ? '#991b1b' : '#be123c';
    ctx.beginPath();
    ctx.roundRect(4, 4, 120, 56, 14);
    ctx.fill();

    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hasTank ? `T+${count}` : `Z×${count}`, 64, 34);
  }
  return finalizeTexture(canvas, key);
}

export function createSurvivorBadgeTexture(opts: {
  displayName: string;
  roleShortTh: string;
  roleHex: string;
  isActiveTurn: boolean;
  bittenThisRound: boolean;
}): THREE.CanvasTexture {
  const cleanName = (opts.displayName || 'ผู้รอดชีวิต').trim();
  const shortName = cleanName.length > 7 ? `${cleanName.slice(0, 6)}…` : cleanName;
  const key = `surv_badge_${shortName}_${opts.roleShortTh}_${opts.roleHex}_${
    opts.isActiveTurn ? 1 : 0
  }_${opts.bittenThisRound ? 1 : 0}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const { canvas, ctx } = createCanvas(256, 76);
  if (ctx) {
    // High-contrast rounded pill backing
    ctx.fillStyle = opts.isActiveTurn ? 'rgba(24, 18, 6, 0.94)' : 'rgba(11, 18, 32, 0.92)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 64, 18);
    ctx.fill();

    // Border highlights active turn (amber) or public bitten alert (rose)
    ctx.strokeStyle = opts.isActiveTurn
      ? '#fbbf24'
      : opts.bittenThisRound
      ? '#fb7185'
      : 'rgba(148, 163, 184, 0.72)';
    ctx.lineWidth = opts.isActiveTurn ? 5 : 3.5;
    ctx.stroke();

    // Role color accent tab on left
    ctx.fillStyle = opts.roleHex;
    ctx.beginPath();
    ctx.roundRect(12, 12, 68, 52, 12);
    ctx.fill();

    ctx.fillStyle = '#090d12';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.roleShortTh, 46, 39);

    // Player short display name
    ctx.fillStyle = opts.isActiveTurn ? '#fef08a' : '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortName, 90, 39);
  }
  return finalizeTexture(canvas, key);
}

