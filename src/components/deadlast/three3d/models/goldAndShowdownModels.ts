import * as THREE from 'three';
import { FirestorePlayer } from '../../../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  DeadLastShowdownChoice,
  getDeadLastColorMeta,
} from '../../../../data/deadLastData';
import { disposeObjectTree } from '../../../../utils/three3d/rendererCore';
import { GoldBullion3DHandle, ShowdownCard3DHandle } from './types';

/**
 * Procedural stamped gold bullion face texture (either hidden '?' or revealed '3★'/'4★'/'5★')
 */
function createGoldBarStampTexture(
  label: string,
  subLabel: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 144;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#451a03';
    ctx.font = '900 54px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w * 0.5, h * 0.45);

    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subLabel, w * 0.5, h * 0.8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a composite 3D Gold Bullion Bar that sits in the central vault tray
 * and physically flips 180° around its longitudinal axis when values are revealed.
 */
export function create3DGoldBullionBar(options: {
  value: number | null;
  index: number;
  totalBars: number;
  isRevealed: boolean;
  maxAnisotropy: number;
}): GoldBullion3DHandle {
  const { value, index, totalBars, isRevealed, maxAnisotropy } = options;
  const root = new THREE.Group();
  const ingotPivot = new THREE.Group();
  root.add(ingotPivot);

  // Arrange bars neatly in 1 or 2 rows on the central velvet cushion (Y = 0.22)
  const cols = Math.min(totalBars, 4);
  const row = Math.floor(index / 4);
  const col = index % 4;
  const rowCount = Math.ceil(totalBars / 4);
  const colsInThisRow =
    row === rowCount - 1 ? totalBars - row * 4 || cols : cols;

  const xSpacing = 0.46;
  const zSpacing = 0.34;
  const xPos = (col - (colsInThisRow - 1) * 0.5) * xSpacing;
  const zPos = (row - (rowCount - 1) * 0.5) * zSpacing - 0.08;
  const basePosition = new THREE.Vector3(xPos, 0.23, zPos);
  const baseRotationY = (col - (colsInThisRow - 1) * 0.5) * -0.08;

  root.position.copy(basePosition);
  root.rotation.y = baseRotationY;

  // Composite 4-part Gold Ingot
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5b82e,
    roughness: 0.18,
    metalness: 0.94,
  });
  const highlightGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    roughness: 0.14,
    metalness: 0.96,
  });

  // Main trapezoidal ingot body
  const baseSlab = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.075, 0.24),
    goldMat
  );
  baseSlab.castShadow = true;
  baseSlab.receiveShadow = true;
  ingotPivot.add(baseSlab);

  // Beveled upper crown
  const topCrown = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.035, 0.19),
    highlightGoldMat
  );
  topCrown.position.y = 0.048;
  ingotPivot.add(topCrown);

  // Top face plaque (Revealed value: e.g. '4★')
  const frontLabel =
    value !== null && isRevealed ? `${value}★` : value !== null ? `${value}★` : '?★';
  const topTex = createGoldBarStampTexture(
    frontLabel,
    '999.9 FINE GOLD',
    maxAnisotropy
  );
  const topPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.29, 0.16),
    new THREE.MeshStandardMaterial({
      map: topTex,
      roughness: 0.22,
      metalness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  topPlaque.rotation.x = -Math.PI / 2;
  topPlaque.position.y = 0.067;
  ingotPivot.add(topPlaque);

  // Bottom face plaque (Hidden '?' stamp when face-down before reveal)
  const backTex = createGoldBarStampTexture('? ★', 'DEAD LAST VAULT', maxAnisotropy);
  const bottomPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.29, 0.16),
    new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.24,
      metalness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  bottomPlaque.rotation.x = Math.PI / 2;
  bottomPlaque.position.y = -0.039;
  ingotPivot.add(bottomPlaque);

  // Start flipped face-down (Math.PI) so when revealed, it flips to 0
  ingotPivot.rotation.z = isRevealed ? Math.PI : Math.PI;

  return {
    root,
    ingotPivot,
    basePosition,
    baseRotationY,
    revealDelay: 0.12 + index * 0.11,
    isRevealed,
    disposeBar: () => disposeObjectTree(root),
  };
}

/**
 * Procedural texture for Final 2 Showdown Clash 3D Cards
 */
function createShowdownCardFaceTexture(options: {
  playerName: string;
  colorHex: string;
  colorSymbol: string;
  choice: DeadLastShowdownChoice | null;
  isFront: boolean;
  isSubmitted: boolean;
  payoutPts: number;
  maxAnisotropy: number;
}): THREE.CanvasTexture {
  const w = 320;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (!options.isFront) {
      // Back of Showdown Card
      ctx.fillStyle = '#14101e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = options.isSubmitted ? '#34d399' : '#f59e0b';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, w - 24, h - 24);

      ctx.fillStyle = options.colorHex;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.28, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(options.colorSymbol, w * 0.5, h * 0.28);

      ctx.fillStyle = '#fde047';
      ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(options.playerName.slice(0, 14), w * 0.5, h * 0.52);

      ctx.fillStyle = options.isSubmitted ? '#6ee7b7' : '#fbbf24';
      ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        options.isSubmitted ? '✓ ล็อกไพ่ดวลแล้ว' : '⏳ กำลังตัดสินใจ...',
        w * 0.5,
        h * 0.72
      );
    } else {
      // Front of Showdown Card (Revealed SHARE / STEAL / GRAB 1)
      const choiceKey: DeadLastShowdownChoice = options.choice || 'share';
      const meta = DEAD_LAST_SHOWDOWN_CARDS[choiceKey];
      const bgHex =
        choiceKey === 'share'
          ? '#064e3b'
          : choiceKey === 'steal'
          ? '#7f1d1d'
          : '#78350f';
      const borderHex =
        choiceKey === 'share'
          ? '#34d399'
          : choiceKey === 'steal'
          ? '#fb7185'
          : '#fbbf24';

      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 12;
      ctx.strokeRect(12, 12, w - 24, h - 24);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 26px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${options.colorSymbol} ${options.playerName.slice(0, 12)}`,
        w * 0.5,
        h * 0.16
      );

      ctx.font = '900 76px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(meta.emoji, w * 0.5, h * 0.42);

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(meta.nameEn, w * 0.5, h * 0.64);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(meta.nameTh, w * 0.5, h * 0.75);

      ctx.fillStyle = options.payoutPts > 0 ? '#34d399' : '#fda4af';
      ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        options.payoutPts > 0 ? `รับทอง +${options.payoutPts}★` : 'มือเปล่า 0★',
        w * 0.5,
        h * 0.88
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = options.maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a 3D Showdown Clash Card near the central vault for the 2 finalists
 */
export function create3DShowdownClashCard(options: {
  player: FirestorePlayer;
  choice: DeadLastShowdownChoice | null;
  isRevealed: boolean;
  isSubmitted: boolean;
  side: 'left' | 'right';
  payoutPts: number;
  maxAnisotropy: number;
}): ShowdownCard3DHandle {
  const {
    player,
    choice,
    isRevealed,
    isSubmitted,
    side,
    payoutPts,
    maxAnisotropy,
  } = options;
  const col = getDeadLastColorMeta(player.dlColorId);

  const root = new THREE.Group();
  const xPos = side === 'left' ? -1.15 : 1.15;
  root.position.set(xPos, 0.34, 0.35);
  root.rotation.y = side === 'left' ? 0.18 : -0.18;
  root.rotation.x = -0.35;

  const cardPivot = new THREE.Group();
  root.add(cardPivot);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xf5b82e,
    roughness: 0.24,
    metalness: 0.88,
  });
  const frontTex = createShowdownCardFaceTexture({
    playerName: player.name,
    colorHex: col.hex,
    colorSymbol: col.symbol,
    choice,
    isFront: true,
    isSubmitted,
    payoutPts,
    maxAnisotropy,
  });
  const backTex = createShowdownCardFaceTexture({
    playerName: player.name,
    colorHex: col.hex,
    colorSymbol: col.symbol,
    choice,
    isFront: false,
    isSubmitted,
    payoutPts,
    maxAnisotropy,
  });

  const slabMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.036, 1.18),
    [
      frameMat,
      frameMat,
      new THREE.MeshStandardMaterial({
        map: frontTex,
        roughness: 0.28,
        metalness: 0.15,
      }),
      new THREE.MeshStandardMaterial({
        map: backTex,
        roughness: 0.28,
        metalness: 0.15,
      }),
      frameMat,
      frameMat,
    ]
  );
  slabMesh.castShadow = true;
  cardPivot.add(slabMesh);

  // Start face-down (Math.PI), flip to 0 when revealed
  cardPivot.rotation.z = Math.PI;

  return {
    root,
    cardPivot,
    targetFlipZ: isRevealed ? 0 : Math.PI,
    revealDelay: side === 'left' ? 0.1 : 0.24,
    disposeCard: () => disposeObjectTree(root),
  };
}
