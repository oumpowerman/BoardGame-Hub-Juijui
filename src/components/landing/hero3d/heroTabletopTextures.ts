import * as THREE from 'three';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function createGameBoxArtTexture(options: {
  title: string;
  subtitle: string;
  baseHex: string;
  deepHex: string;
  accentHex: string;
  emblem: 'crown' | 'magnifying' | 'biohazard';
  maxAnisotropy: number;
}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, options.baseHex);
    grad.addColorStop(1, options.deepHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle tabletop radial highlight
    const glow = ctx.createRadialGradient(256, 200, 20, 256, 210, 240);
    glow.addColorStop(0, 'rgba(255, 251, 242, 0.22)');
    glow.addColorStop(1, 'rgba(255, 251, 242, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 512);

    // Decorative diagonal banner stripe
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = options.accentHex;
    ctx.beginPath();
    ctx.moveTo(0, 350);
    ctx.lineTo(512, 175);
    ctx.lineTo(512, 305);
    ctx.lineTo(0, 480);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Ornate double framing
    ctx.strokeStyle = options.accentHex;
    ctx.lineWidth = 10;
    drawRoundedRectPath(ctx, 24, 24, 464, 464, 26);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 251, 242, 0.38)';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, 42, 42, 428, 428, 18);
    ctx.stroke();

    // Central emblem medallion
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.arc(256, 202, 92, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = options.accentHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 202, 82, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFBF2';
    ctx.strokeStyle = '#FFFBF2';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (options.emblem === 'crown') {
      ctx.beginPath();
      ctx.moveTo(202, 230);
      ctx.lineTo(212, 170);
      ctx.lineTo(238, 198);
      ctx.lineTo(256, 158);
      ctx.lineTo(274, 198);
      ctx.lineTo(300, 170);
      ctx.lineTo(310, 230);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = options.accentHex;
      ctx.fillRect(206, 236, 100, 12);
    } else if (options.emblem === 'magnifying') {
      ctx.beginPath();
      ctx.arc(244, 190, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(270, 216);
      ctx.lineTo(304, 250);
      ctx.stroke();
    } else {
      // Tactical radar cross + pulse rings
      ctx.beginPath();
      ctx.arc(256, 202, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(256, 202, 16, 0, Math.PI * 2);
      ctx.fillStyle = options.accentHex;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(256, 146);
      ctx.lineTo(256, 258);
      ctx.moveTo(200, 202);
      ctx.lineTo(312, 202);
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    // Crisp box title & subtitle
    ctx.fillStyle = '#FFFBF2';
    ctx.textAlign = 'center';
    ctx.font = '800 54px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(options.title, 256, 372);

    ctx.fillStyle = options.accentHex;
    ctx.font = '700 24px "Noto Sans Thai", system-ui, sans-serif';
    ctx.fillText(options.subtitle, 256, 420);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, options.maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createDiePipTexture(
  value: 1 | 2 | 3 | 4 | 5 | 6,
  bgHex: string,
  pipHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(120, 80, 40, 0.16)';
    ctx.lineWidth = 7;
    drawRoundedRectPath(ctx, 14, 14, 228, 228, 34);
    ctx.stroke();

    const coords: Record<number, Array<[number, number]>> = {
      1: [[128, 128]],
      2: [
        [74, 74],
        [182, 182],
      ],
      3: [
        [72, 72],
        [128, 128],
        [184, 184],
      ],
      4: [
        [74, 74],
        [182, 74],
        [74, 182],
        [182, 182],
      ],
      5: [
        [72, 72],
        [184, 72],
        [128, 128],
        [72, 184],
        [184, 184],
      ],
      6: [
        [74, 66],
        [182, 66],
        [74, 128],
        [182, 128],
        [74, 190],
        [182, 190],
      ],
    };

    const pipRadius = value === 1 ? 28 : 20;
    for (const [cx, cy] of coords[value]) {
      // Soft recessed pip rim
      ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, pipRadius + 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = value === 1 ? '#B91C1C' : pipHex;
      ctx.beginPath();
      ctx.arc(cx, cy, pipRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createPlayingCardFaceTexture(options: {
  suit: 'spade' | 'heart' | 'diamond' | 'club';
  rank: string;
  accentHex: string;
  maxAnisotropy: number;
}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(0, 0, 256, 384);

    ctx.strokeStyle = '#E7E5E4';
    ctx.lineWidth = 8;
    drawRoundedRectPath(ctx, 10, 10, 236, 364, 20);
    ctx.stroke();

    ctx.strokeStyle = options.accentHex;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.26;
    drawRoundedRectPath(ctx, 26, 26, 204, 332, 12);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const suitSymbol =
      options.suit === 'spade'
        ? '♠'
        : options.suit === 'heart'
        ? '♥'
        : options.suit === 'diamond'
        ? '♦'
        : '♣';

    ctx.fillStyle = options.accentHex;
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(options.rank, 34, 68);
    ctx.font = '700 32px system-ui, sans-serif';
    ctx.fillText(suitSymbol, 36, 102);

    ctx.textAlign = 'center';
    ctx.font = '700 116px system-ui, sans-serif';
    ctx.fillText(suitSymbol, 128, 228);

    ctx.save();
    ctx.translate(222, 318);
    ctx.rotate(Math.PI);
    ctx.textAlign = 'left';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText(options.rank, 0, 0);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, options.maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createCardBackTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(0, 0, 256, 384);

    ctx.fillStyle = '#7C2D12';
    drawRoundedRectPath(ctx, 18, 18, 220, 348, 16);
    ctx.fill();

    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 4;
    drawRoundedRectPath(ctx, 30, 30, 196, 324, 10);
    ctx.stroke();

    // Diamond lattice center
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    for (let y = 58; y <= 326; y += 34) {
      ctx.beginPath();
      ctx.moveTo(128, y - 16);
      ctx.lineTo(156, y);
      ctx.lineTo(128, y + 16);
      ctx.lineTo(100, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createPlaymatSurfaceTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Warm luxury cafe felt playmat
    const rad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    rad.addColorStop(0, '#5A3724');
    rad.addColorStop(0.65, '#3E2518');
    rad.addColorStop(1, '#26150D');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 512, 512);

    // Outer stitched amber ring
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.48)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(256, 256, 230, 0, Math.PI * 2);
    ctx.stroke();

    // Inner tactical boardgame guide rings & compass ticks
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 251, 242, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 256, 162, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(256, 256, 84, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 84, 256 + Math.sin(a) * 84);
      ctx.lineTo(256 + Math.cos(a) * 162, 256 + Math.sin(a) * 162);
      ctx.stroke();
    }

    // Center golden star emblem
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.beginPath();
    ctx.arc(256, 256, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createPhoneBrandScreenTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Bright luminous warm-cream app screen
    const bg = ctx.createLinearGradient(0, 0, 0, 1280);
    bg.addColorStop(0, '#FFFDF9');
    bg.addColorStop(0.55, '#FFF8EB');
    bg.addColorStop(1, '#FDECD2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 1280);

    // Subtle warm sun glow behind logo
    const logoGlow = ctx.createRadialGradient(320, 340, 30, 320, 340, 290);
    logoGlow.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    logoGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = logoGlow;
    ctx.fillRect(0, 0, 640, 720);

    // Status bar & Dynamic Island
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('9:41', 52, 74);

    // Mini signal & battery glyphs
    ctx.fillRect(536, 56, 38, 18);
    ctx.fillRect(576, 61, 5, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(540, 60, 28, 10);

    ctx.fillStyle = '#0F172A';
    drawRoundedRectPath(ctx, 224, 42, 192, 42, 21);
    ctx.fill();

    // Central Amber-Gold Dice Emblem Badge
    const badgeGrad = ctx.createLinearGradient(236, 178, 404, 346);
    badgeGrad.addColorStop(0, '#B45309');
    badgeGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = badgeGrad;
    drawRoundedRectPath(ctx, 236, 178, 168, 168, 42);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.7)';
    ctx.lineWidth = 4;
    drawRoundedRectPath(ctx, 242, 184, 156, 156, 36);
    ctx.stroke();

    // Crisp tilted 5-pip die icon
    ctx.save();
    ctx.translate(320, 262);
    ctx.rotate(-0.16);
    ctx.strokeStyle = '#FFFBF2';
    ctx.lineWidth = 9;
    drawRoundedRectPath(ctx, -46, -46, 92, 92, 22);
    ctx.stroke();
    ctx.fillStyle = '#FFFBF2';
    for (const [px, py] of [
      [-20, -20],
      [20, -20],
      [0, 0],
      [-20, 20],
      [20, 20],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // High-contrast Brand Title: "Boardgame ฮับ"
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 80px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Boardgame', 320, 456);

    ctx.fillStyle = '#B45309';
    ctx.font = '900 108px "Noto Sans Thai", system-ui, sans-serif';
    ctx.fillText('ฮับ', 320, 566);

    // Subtitle line
    ctx.fillStyle = '#57534E';
    ctx.font = '700 28px "Noto Sans Thai", system-ui, sans-serif';
    ctx.fillText('รวมโต๊ะบอร์ดเกมคาเฟ่ในเครื่องเดียว', 320, 628);

    // Mini game cover shelf
    const miniCards = [
      { title: 'AVALON', tag: 'บลัฟ', bg: '#1E3A8A', accent: '#FBBF24', x: 52 },
      { title: 'OUTBREAK', tag: 'ซอมบี้', bg: '#065F46', accent: '#34D399', x: 236 },
      { title: 'MYSTERY', tag: 'สืบสวน', bg: '#92400E', accent: '#FDE68A', x: 420 },
    ];
    for (const c of miniCards) {
      ctx.fillStyle = c.bg;
      drawRoundedRectPath(ctx, c.x, 690, 168, 220, 24);
      ctx.fill();

      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 4;
      drawRoundedRectPath(ctx, c.x + 10, 700, 148, 200, 16);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.arc(c.x + 84, 770, 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c.accent;
      ctx.font = '700 20px "Noto Sans Thai", system-ui, sans-serif';
      ctx.fillText(c.tag, c.x + 84, 778);

      ctx.fillStyle = '#FFFBF2';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText(c.title, c.x + 84, 868);
    }

    // Room Code CTA bar
    const ctaGrad = ctx.createLinearGradient(64, 972, 576, 1084);
    ctaGrad.addColorStop(0, '#92400E');
    ctaGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = ctaGrad;
    drawRoundedRectPath(ctx, 64, 972, 512, 108, 28);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 36px "Noto Sans Thai", system-ui, sans-serif';
    ctx.fillText('เปิดห้องรหัส 4 หลัก · เล่นเลย', 320, 1038);

    // Home indicator bar
    ctx.fillStyle = '#94A3B8';
    drawRoundedRectPath(ctx, 224, 1222, 192, 10, 5);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}
