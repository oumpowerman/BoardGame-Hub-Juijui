import * as THREE from 'three';
import { FirestorePlayer } from '../../../../firebase/tableService';
import { getDeadLastColorMeta } from '../../../../data/deadLastData';

/**
 * Creates a razor-sharp CanvasTexture for each player's 3D angled Nameplate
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
  maxAnisotropy: number;
}): THREE.CanvasTexture {
  const w = 512;
  const h = 216;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = options.isAlive ? '#12101b' : '#0b0a10';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = options.isAlive ? options.colorHex : '#3f3f46';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Left Color Badge Square
    ctx.fillStyle = options.colorHex;
    ctx.fillRect(24, 26, 86, 86);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 50px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options.colorSymbol, 67, 69);

    // Player Name
    ctx.textAlign = 'left';
    ctx.fillStyle = options.isAlive ? '#ffffff' : '#a1a1aa';
    ctx.font = '900 38px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(options.playerName.slice(0, 13), 126, 52);

    // Color Name + Gold Score on Right
    ctx.fillStyle = '#fcd34d';
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${options.colorNameTh} · 💰 ${options.score}/${options.targetScore}★`,
      126,
      94
    );

    // Bottom Status Bar
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(20, 128, w - 40, 64);

    ctx.fillStyle = options.statusHex;
    ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(options.statusText.slice(0, 28), w * 0.5, 160);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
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
