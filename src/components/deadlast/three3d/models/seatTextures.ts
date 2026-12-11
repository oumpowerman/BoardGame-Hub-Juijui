import * as THREE from 'three';
import { FirestorePlayer } from '../../../../firebase/tableService';
import { getDeadLastColorMeta } from '../../../../data/deadLastData';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  if (typeof ctx.quadraticCurveTo === 'function') {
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
  } else {
    ctx.fillRect(x, y, w, h);
  }
}

function resolveNameFontSize(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number
): number {
  const baseSizes = [58, 52, 46, 40, 34];
  if (typeof ctx.measureText !== 'function') {
    if (name.length <= 8) return 58;
    if (name.length <= 12) return 48;
    return 40;
  }
  for (const size of baseSizes) {
    ctx.font = `900 ${size}px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif`;
    if (ctx.measureText(name).width <= maxWidth) {
      return size;
    }
  }
  return 34;
}

/**
 * Creates a high-DPI CanvasTexture for each player's camera-facing 3D Billboard Nameplate.
 * - Living players: deep obsidian backing, crisp faction-color border, oversized legible name, gold score pill.
 * - Eliminated players: powered-down dark charcoal, muted gray border/emblem, unmistakable OUT stamp badge.
 */
export function createSeatNameplateTexture(options: {
  playerName: string;
  colorNameTh: string;
  colorSymbol: string;
  colorHex: string;
  score: number;
  targetScore: number;
  statusText: string;
  statusHex: string;
  isAlive: boolean;
  isGrandChampion?: boolean;
  maxAnisotropy: number;
}): THREE.CanvasTexture {
  const w = 768;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const isPoweredDown = !options.isAlive && !options.isGrandChampion;

  if (ctx) {
    if (typeof ctx.clearRect === 'function') {
      ctx.clearRect(0, 0, w, h);
    }

    // 1. Outer Dark Card Shell + Thick Faction Border
    drawRoundedRectPath(ctx, 10, 10, w - 20, h - 20, 32);
    ctx.fillStyle = isPoweredDown
      ? 'rgba(15, 15, 20, 0.94)'
      : 'rgba(11, 9, 20, 0.97)';
    ctx.fill();

    ctx.strokeStyle = options.isGrandChampion
      ? '#fbbf24'
      : isPoweredDown
      ? '#3f3f46'
      : options.colorHex;
    ctx.lineWidth = isPoweredDown ? 10 : 14;
    ctx.stroke();

    // Subtle top accent bar for living players
    if (!isPoweredDown) {
      ctx.fillStyle = options.isGrandChampion ? '#fbbf24' : options.colorHex;
      ctx.fillRect(42, 16, w - 84, 7);
    }

    // 2. Left Faction Symbol Emblem Box
    drawRoundedRectPath(ctx, 32, 40, 114, 114, 22);
    ctx.fillStyle = isPoweredDown ? '#27272a' : options.colorHex;
    ctx.fill();
    if (isPoweredDown) {
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    ctx.fillStyle = isPoweredDown ? '#71717a' : '#ffffff';
    ctx.font = '900 66px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options.colorSymbol, 89, 98);

    // 3. Top-Right Badge: OUT Stamp (when eliminated) OR Gold Score Pill (when alive)
    if (isPoweredDown) {
      drawRoundedRectPath(ctx, w - 168, 38, 134, 62, 16);
      ctx.fillStyle = '#3b101b';
      ctx.fill();
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#fda4af';
      ctx.font = '900 38px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OUT', w - 101, 70);
    } else {
      drawRoundedRectPath(ctx, w - 190, 38, 156, 56, 16);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.font = '900 32px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`★ ${options.score}/${options.targetScore}`, w - 112, 67);
    }

    // 4. Large High-Contrast Player Name (Auto-fitted to prevent harsh clipping)
    const displayName = options.playerName.trim().slice(0, 16) || 'ผู้เล่น';
    const nameMaxW = isPoweredDown ? w - 352 : w - 374;
    const nameFontSize = resolveNameFontSize(ctx, displayName, nameMaxW);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isPoweredDown ? '#a1a1aa' : '#ffffff';
    ctx.font = `900 ${nameFontSize}px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif`;
    ctx.fillText(displayName, 166, 76);

    // 5. Subtitle: Faction Color Name (+ muted score when eliminated)
    ctx.fillStyle = isPoweredDown ? '#71717a' : '#e4e4e7';
    ctx.font = '800 28px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
    const subtitleText = isPoweredDown
      ? `${options.colorNameTh} · ★ ${options.score}/${options.targetScore}`
      : options.colorNameTh;
    ctx.fillText(subtitleText, 166, 132);

    // 6. Bottom Status Strip
    drawRoundedRectPath(ctx, 32, 182, w - 64, 98, 20);
    ctx.fillStyle = isPoweredDown
      ? 'rgba(39, 39, 42, 0.72)'
      : 'rgba(255, 255, 255, 0.08)';
    ctx.fill();

    ctx.fillStyle = isPoweredDown ? '#d4d4d8' : options.statusHex;
    ctx.font = '900 36px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options.statusText.slice(0, 30), w * 0.5, 232);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = options.maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates the 2-sided Vote Card textures (Back: Heist Emblem, Front: Target Color/Name or AMBUSH)
 */
export function createVoteCardTextures(options: {
  voterColorHex: string;
  voterSymbol: string;
  hasLockedVote: boolean;
  votedTargetPlayer: FirestorePlayer | null;
  votedAmbush: boolean;
  maxAnisotropy: number;
}): { frontTex: THREE.CanvasTexture; backTex: THREE.CanvasTexture } {
  const w = 256;
  const h = 352;

  // 1. Back Face (Face-down during Collusion)
  const backCanvas = document.createElement('canvas');
  backCanvas.width = w;
  backCanvas.height = h;
  const bCtx = backCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#151120';
    bCtx.fillRect(0, 0, w, h);
    bCtx.strokeStyle = options.hasLockedVote ? '#34d399' : '#f59e0b';
    bCtx.lineWidth = 10;
    bCtx.strokeRect(10, 10, w - 20, h - 20);

    bCtx.fillStyle = options.voterColorHex;
    bCtx.beginPath();
    bCtx.arc(w * 0.5, h * 0.42, 48, 0, Math.PI * 2);
    bCtx.fill();

    bCtx.fillStyle = '#ffffff';
    bCtx.font = '900 48px "Plus Jakarta Sans", sans-serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillText(options.voterSymbol, w * 0.5, h * 0.42);

    bCtx.fillStyle = options.hasLockedVote ? '#6ee7b7' : '#fcd34d';
    bCtx.font = '900 24px "Plus Jakarta Sans", sans-serif';
    bCtx.fillText(
      options.hasLockedVote ? '🔒 LOCKED' : 'DEAD LAST',
      w * 0.5,
      h * 0.78
    );
  }
  const backTex = new THREE.CanvasTexture(backCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = options.maxAnisotropy;
  backTex.needsUpdate = true;

  // 2. Front Face (Face-up during Vote Reveal / Ambush Revenge)
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = w;
  frontCanvas.height = h;
  const fCtx = frontCanvas.getContext('2d');
  if (fCtx) {
    if (options.votedAmbush) {
      fCtx.fillStyle = '#2e1065';
      fCtx.fillRect(0, 0, w, h);
      fCtx.strokeStyle = '#c084fc';
      fCtx.lineWidth = 12;
      fCtx.strokeRect(10, 10, w - 20, h - 20);

      fCtx.fillStyle = '#f3e8ff';
      fCtx.font = '900 72px "Plus Jakarta Sans", sans-serif';
      fCtx.textAlign = 'center';
      fCtx.textBaseline = 'middle';
      fCtx.fillText('⚡', w * 0.5, h * 0.36);

      fCtx.fillStyle = '#e9d5ff';
      fCtx.font = '900 34px "Plus Jakarta Sans", sans-serif';
      fCtx.fillText('AMBUSH', w * 0.5, h * 0.64);

      fCtx.fillStyle = '#ffffff';
      fCtx.font = '800 24px "Plus Jakarta Sans", sans-serif';
      fCtx.fillText('ซุ่มโจมตี!', w * 0.5, h * 0.8);
    } else if (options.votedTargetPlayer) {
      const tCol = getDeadLastColorMeta(options.votedTargetPlayer.dlColorId);
      fCtx.fillStyle = '#181326';
      fCtx.fillRect(0, 0, w, h);
      fCtx.strokeStyle = tCol.hex;
      fCtx.lineWidth = 14;
      fCtx.strokeRect(10, 10, w - 20, h - 20);

      fCtx.fillStyle = tCol.hex;
      fCtx.fillRect(28, 32, w - 56, 148);

      fCtx.fillStyle = '#ffffff';
      fCtx.font = '900 74px "Plus Jakarta Sans", sans-serif';
      fCtx.textAlign = 'center';
      fCtx.textBaseline = 'middle';
      fCtx.fillText(tCol.symbol, w * 0.5, 106);

      fCtx.fillStyle = '#fda4af';
      fCtx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      fCtx.fillText('🎯 เล็งเป้าโหวต', w * 0.5, 218);

      fCtx.fillStyle = '#ffffff';
      fCtx.font = '900 30px "Plus Jakarta Sans", sans-serif';
      fCtx.fillText(
        options.votedTargetPlayer.name.slice(0, 11),
        w * 0.5,
        266
      );

      fCtx.fillStyle = '#fcd34d';
      fCtx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      fCtx.fillText(tCol.nameTh, w * 0.5, 308);
    } else {
      fCtx.fillStyle = '#18181b';
      fCtx.fillRect(0, 0, w, h);
      fCtx.strokeStyle = '#52525b';
      fCtx.lineWidth = 10;
      fCtx.strokeRect(10, 10, w - 20, h - 20);
      fCtx.fillStyle = '#a1a1aa';
      fCtx.font = '800 28px "Plus Jakarta Sans", sans-serif';
      fCtx.textAlign = 'center';
      fCtx.textBaseline = 'middle';
      fCtx.fillText('ไม่ได้ลงโหวต', w * 0.5, h * 0.5);
    }
  }

  const frontTex = new THREE.CanvasTexture(frontCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = options.maxAnisotropy;
  frontTex.needsUpdate = true;

  return { frontTex, backTex };
}
