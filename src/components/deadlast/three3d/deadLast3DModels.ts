import * as THREE from 'three';
import { FirestorePlayer } from '../../../firebase/tableService';
import {
  DEAD_LAST_SHOWDOWN_CARDS,
  DeadLastShowdownChoice,
  getDeadLastColorMeta,
} from '../../../data/deadLastData';
import { disposeObjectTree } from '../../../utils/three3d/rendererCore';

export interface HeistVaultTableStageHandle {
  group: THREE.Group;
  vaultGearRing: THREE.Group;
  phaseHaloMat: THREE.MeshStandardMaterial;
  vaultSpotLight: THREE.PointLight;
  ambienceAccentLight: THREE.PointLight;
  vaultPlaqueMesh: THREE.Mesh;
  updateVaultPlaque: (
    headline: string,
    subline: string,
    accentHex: string,
    maxAnisotropy: number
  ) => void;
}

export interface GoldBullion3DHandle {
  root: THREE.Group;
  ingotPivot: THREE.Group;
  basePosition: THREE.Vector3;
  baseRotationY: number;
  revealDelay: number;
  isRevealed: boolean;
  disposeBar: () => void;
}

export interface ShowdownCard3DHandle {
  root: THREE.Group;
  cardPivot: THREE.Group;
  targetFlipZ: number;
  revealDelay: number;
  disposeCard: () => void;
}

export interface SeatPlinthBuildOptions {
  seatIndex: number;
  x: number;
  z: number;
  facingYaw: number;
  seatScale: number;
  score: number;
  targetScore: number;
  isAlive: boolean;
  hasLockedVote: boolean;
  isRevealingVotes: boolean;
  votedTargetPlayer: FirestorePlayer | null;
  votedAmbush: boolean;
  incomingVoteCount: number;
  isTopTarget: boolean;
  isAmbushSurvivor: boolean;
  eliminationLabelTh: string | null;
  roundGainPts: number;
  isGrandChampion: boolean;
  cardFlipDelay: number;
  impactBeatDelay: number;
  maxAnisotropy: number;
}

export interface PlayerSeat3DHandle {
  playerId: string;
  seatIndex: number;
  root: THREE.Group;
  cardPivot: THREE.Group;
  cardBaseZ: number;
  cardTargetZ: number;
  cardTargetFlipZ: number;
  cardFlipDelay: number;
  impactBeatDelay: number;
  isTopTarget: boolean;
  isEliminatedThisTurn: boolean;
  isAmbushSurvivor: boolean;
  isGrandChampion: boolean;
  basePos: THREE.Vector3;
  recoilDir: THREE.Vector2;
  cardOriginWorld: THREE.Vector3;
  plinthTargetWorld: THREE.Vector3;
  crosshairGroup: THREE.Group;
  statusRingMat: THREE.MeshStandardMaterial;
  disposeSeat: () => void;
}

export interface LaserBeam3DHandle {
  id: string;
  root: THREE.Group;
  beamExtendGroup: THREE.Group;
  impactRing: THREE.Mesh;
  impactRingMat: THREE.MeshBasicMaterial;
  delay: number;
  disposeBeam: () => void;
}

/**
 * Procedural emerald-obsidian velvet weave texture for the heist table surface
 */
function createVelvetFeltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.05,
      size * 0.5,
      size * 0.5,
      size * 0.5
    );
    grad.addColorStop(0, '#133028');
    grad.addColorStop(0.65, '#0c201b');
    grad.addColorStop(1, '#071310');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle concentric gold heist vault filigree lines
    ctx.strokeStyle = 'rgba(245, 184, 46, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.37, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(245, 184, 46, 0.22)';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Fine micro-weave grain
    for (let i = 0; i < 900; i += 1) {
      const rx = (i * 97) % size;
      const ry = (i * 151) % size;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(rx, ry, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a crisp CanvasTexture for the central vault status plaque
 */
function createVaultPlaqueTexture(
  headline: string,
  subline: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0e0b16';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = accentHex;
    ctx.font = '900 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headline.slice(0, 26), w * 0.5, h * 0.38);

    ctx.fillStyle = '#f4f4f5';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subline.slice(0, 36), w * 0.5, h * 0.72);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the 3D Luxury Gold Heist Vault Table Stage & Central Bullion Pedestal
 */
export function createHeistVaultTableStage(
  maxAnisotropy: number
): HeistVaultTableStageHandle {
  const group = new THREE.Group();

  // 1. Deep Obsidian Vault Floor with security grid ring
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x09080f,
    roughness: 0.85,
    metalness: 0.22,
  });
  const floorMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(11.5, 11.5, 0.12, 48),
    floorMat
  );
  floorMesh.position.y = -0.82;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Soft contact shadow disc under the table pedestal
  const shadowRingMat = new THREE.MeshBasicMaterial({
    color: 0x020204,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(5.6, 48),
    shadowRingMat
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = -0.74;
  group.add(shadowDisc);

  // 2. Heavy Armored Vault Pedestal Support under the table
  const columnMat = new THREE.MeshStandardMaterial({
    color: 0x1b1924,
    roughness: 0.42,
    metalness: 0.76,
  });
  const columnBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.65, 0.68, 12),
    columnMat
  );
  columnBase.position.y = -0.42;
  columnBase.castShadow = true;
  columnBase.receiveShadow = true;
  group.add(columnBase);

  // 3. Plush Emerald-Obsidian Velvet Circular Table Surface (Top at Y = 0.0)
  const feltTex = createVelvetFeltTexture(maxAnisotropy);
  const feltMat = new THREE.MeshStandardMaterial({
    map: feltTex,
    roughness: 0.88,
    metalness: 0.05,
  });
  const tableDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(4.85, 4.92, 0.16, 64),
    feltMat
  );
  tableDisc.position.y = -0.08;
  tableDisc.receiveShadow = true;
  group.add(tableDisc);

  // 4. Raised Gunmetal-Walnut Outer Rim + Brushed Brass Studs
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x221a16,
    roughness: 0.34,
    metalness: 0.58,
  });
  const outerRim = new THREE.Mesh(
    new THREE.TorusGeometry(4.86, 0.16, 16, 64),
    rimMat
  );
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.y = 0.01;
  outerRim.castShadow = true;
  outerRim.receiveShadow = true;
  group.add(outerRim);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf5b82e,
    roughness: 0.22,
    metalness: 0.92,
  });
  const brassInlayRing = new THREE.Mesh(
    new THREE.RingGeometry(4.56, 4.64, 64),
    new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      roughness: 0.24,
      metalness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  brassInlayRing.rotation.x = -Math.PI / 2;
  brassInlayRing.position.y = 0.006;
  group.add(brassInlayRing);

  // 12 Perimeter Brass Vault Rivets on the outer rim
  const studGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.06, 12);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const stud = new THREE.Mesh(studGeo, brassMat);
    stud.position.set(Math.cos(a) * 4.86, 0.15, Math.sin(a) * 4.86);
    group.add(stud);
  }

  // 5. Central Armored Bullion Vault Pedestal Assembly (Multi-part THREE.Group)
  const centerVaultGroup = new THREE.Group();
  const vaultSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c26,
    roughness: 0.32,
    metalness: 0.82,
  });

  const octagonalBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.68, 0.11, 8),
    vaultSteelMat
  );
  octagonalBase.position.y = 0.055;
  octagonalBase.castShadow = true;
  octagonalBase.receiveShadow = true;
  centerVaultGroup.add(octagonalBase);

  // Rotating Brushed-Brass Vault Gear Ring (12 gear teeth)
  const vaultGearRing = new THREE.Group();
  vaultGearRing.position.y = 0.12;
  const gearCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.28, 1.32, 0.06, 32),
    brassMat
  );
  vaultGearRing.add(gearCore);

  const toothGeo = new THREE.BoxGeometry(0.16, 0.065, 0.24);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const tooth = new THREE.Mesh(toothGeo, brassMat);
    tooth.position.set(Math.cos(a) * 1.32, 0, Math.sin(a) * 1.32);
    tooth.rotation.y = -a;
    vaultGearRing.add(tooth);
  }
  centerVaultGroup.add(vaultGearRing);

  // Recessed Dark Velvet Bullion Cushion Tray
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x160e1f,
    roughness: 0.92,
    metalness: 0.04,
  });
  const cushionTray = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.16, 0.05, 32),
    cushionMat
  );
  cushionTray.position.y = 0.165;
  cushionTray.receiveShadow = true;
  centerVaultGroup.add(cushionTray);

  // Glowing Phase-Status Halo Ring around the vault pedestal
  const phaseHaloMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.6,
  });
  const phaseHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.46, 0.032, 12, 48),
    phaseHaloMat
  );
  phaseHalo.rotation.x = Math.PI / 2;
  phaseHalo.position.y = 0.125;
  centerVaultGroup.add(phaseHalo);

  // Angled Front Vault Readout Plaque (Timer / Pot / Phase title)
  const initialPlaqueTex = createVaultPlaqueTexture(
    '💰 VAULT POT',
    'DEAD LAST HEIST',
    '#f59e0b',
    maxAnisotropy
  );
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: initialPlaqueTex,
    roughness: 0.28,
    metalness: 0.2,
    emissive: 0xffffff,
    emissiveMap: initialPlaqueTex,
    emissiveIntensity: 0.28,
  });
  const vaultPlaqueMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.48, 0.06),
    [
      vaultSteelMat,
      vaultSteelMat,
      vaultSteelMat,
      vaultSteelMat,
      plaqueMat,
      vaultSteelMat,
    ]
  );
  vaultPlaqueMesh.position.set(0, 0.26, 1.38);
  vaultPlaqueMesh.rotation.x = -0.48;
  centerVaultGroup.add(vaultPlaqueMesh);

  group.add(centerVaultGroup);

  // 6. Overhead Warm Gold Bullion Spotlight & Dynamic Phase Accent PointLight
  const vaultSpotLight = new THREE.PointLight(0xffcf70, 2.2, 9.5, 1.5);
  vaultSpotLight.position.set(0, 2.6, 0);
  group.add(vaultSpotLight);

  const ambienceAccentLight = new THREE.PointLight(0xf59e0b, 1.35, 12, 1.6);
  ambienceAccentLight.position.set(0, 1.85, 0);
  group.add(ambienceAccentLight);

  let lastPlaqueKey = '';
  const updateVaultPlaque = (
    headline: string,
    subline: string,
    accentHex: string,
    aniso: number
  ) => {
    const key = `${headline}__${subline}__${accentHex}`;
    if (key === lastPlaqueKey) return;
    lastPlaqueKey = key;

    const nextTex = createVaultPlaqueTexture(
      headline,
      subline,
      accentHex,
      aniso
    );
    const oldTex = plaqueMat.map;
    plaqueMat.map = nextTex;
    plaqueMat.emissiveMap = nextTex;
    plaqueMat.needsUpdate = true;
    if (oldTex) oldTex.dispose();
  };

  return {
    group,
    vaultGearRing,
    phaseHaloMat,
    vaultSpotLight,
    ambienceAccentLight,
    vaultPlaqueMesh,
    updateVaultPlaque,
  };
}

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

/**
 * Creates a razor-sharp CanvasTexture for each player's 3D angled Nameplate
 */
function createSeatNameplateTexture(options: {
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
function createVoteCardTextures(options: {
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

/**
 * Builds a complete composite 3D Player Seat Plinth around the perimeter of the heist table
 */
export function create3DPlayerSeatPlinth(
  player: FirestorePlayer,
  options: SeatPlinthBuildOptions
): PlayerSeat3DHandle {
  const {
    seatIndex,
    x,
    z,
    facingYaw,
    seatScale,
    score,
    targetScore,
    isAlive,
    hasLockedVote,
    isRevealingVotes,
    votedTargetPlayer,
    votedAmbush,
    incomingVoteCount,
    isTopTarget,
    isAmbushSurvivor,
    eliminationLabelTh,
    roundGainPts,
    isGrandChampion,
    cardFlipDelay,
    impactBeatDelay,
    maxAnisotropy,
  } = options;

  const col = getDeadLastColorMeta(player.dlColorId);
  const root = new THREE.Group();
  const basePos = new THREE.Vector3(x, 0, z);
  root.position.copy(basePos);
  root.rotation.y = facingYaw;
  root.scale.setScalar(seatScale);

  // Outward radial unit vector for subtle Beat-3 impact recoil when targeted
  const radialLen = Math.max(Math.hypot(x, z), 0.001);
  const recoilDir = new THREE.Vector2(x / radialLen, z / radialLen);

  // 1. Heavy Beveled Slate-Gunmetal Seat Plinth Base
  const plinthMat = new THREE.MeshStandardMaterial({
    color: isAlive ? 0x1d1b29 : 0x111017,
    roughness: 0.38,
    metalness: 0.72,
  });
  const baseCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.66, 0.1, 24),
    plinthMat
  );
  baseCylinder.position.y = 0.05;
  baseCylinder.castShadow = true;
  baseCylinder.receiveShadow = true;
  root.add(baseCylinder);

  // 2. Player Color Emblem Ring + Dynamic Status Halo
  const colorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(col.hex),
    roughness: 0.26,
    metalness: 0.65,
    emissive: new THREE.Color(col.hex),
    emissiveIntensity: isAlive ? 0.35 : 0.06,
  });
  const colorCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.54, 0.04, 24),
    colorMat
  );
  colorCap.position.y = 0.11;
  root.add(colorCap);

  const statusColorHex = isGrandChampion
    ? 0xfbbf24
    : isAmbushSurvivor
    ? 0xc084fc
    : isTopTarget || Boolean(eliminationLabelTh)
    ? 0xf43f5e
    : hasLockedVote
    ? 0x34d399
    : isAlive
    ? 0xf59e0b
    : 0x3f3f46;

  const statusRingMat = new THREE.MeshStandardMaterial({
    color: statusColorHex,
    emissive: statusColorHex,
    emissiveIntensity:
      isGrandChampion || isAmbushSurvivor || isTopTarget
        ? 1.35
        : hasLockedVote
        ? 0.9
        : 0.35,
    roughness: 0.25,
    metalness: 0.7,
  });
  const statusHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.64, 0.028, 12, 32),
    statusRingMat
  );
  statusHalo.rotation.x = Math.PI / 2;
  statusHalo.position.y = 0.03;
  root.add(statusHalo);

  // 3. Raised Angled 3D Nameplate Stand facing the center / camera
  let statusText = '⏳ กำลังเจรจา...';
  let statusHex = '#fcd34d';
  if (isGrandChampion) {
    statusText = '👑 แชมป์ปล้นทองคำ!';
    statusHex = '#fde047';
  } else if (roundGainPts > 0) {
    statusText = `✨ รับทอง +${roundGainPts}★`;
    statusHex = '#34d399';
  } else if (isAmbushSurvivor) {
    statusText = '⚡ ซุ่มโจมตีสวนกลับ!';
    statusHex = '#d8b4fe';
  } else if (eliminationLabelTh) {
    statusText = `💀 ${eliminationLabelTh}`;
    statusHex = '#fb7185';
  } else if (isRevealingVotes && incomingVoteCount > 0) {
    statusText = `🎯 ถูกเล็ง ${incomingVoteCount} โหวต`;
    statusHex = isTopTarget ? '#fb7185' : '#fcd34d';
  } else if (!isAlive) {
    statusText = '💀 ตกรอบนี้แล้ว';
    statusHex = '#a1a1aa';
  } else if (hasLockedVote) {
    statusText = '✓ ล็อกไพ่โหวตแล้ว';
    statusHex = '#6ee7b7';
  }

  const nameplateTex = createSeatNameplateTexture({
    playerName: player.name,
    colorNameTh: col.nameTh,
    colorSymbol: col.symbol,
    colorHex: col.hex,
    score,
    targetScore,
    statusText,
    statusHex,
    isAlive,
    maxAnisotropy,
  });

  const plateFrameMat = new THREE.MeshStandardMaterial({
    color: 0x201d2b,
    roughness: 0.36,
    metalness: 0.76,
  });
  const plateFaceMat = new THREE.MeshStandardMaterial({
    map: nameplateTex,
    roughness: 0.26,
    metalness: 0.15,
    emissive: 0xffffff,
    emissiveMap: nameplateTex,
    emissiveIntensity: isAlive ? 0.34 : 0.15,
  });
  const nameplateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.5, 0.06),
    [
      plateFrameMat,
      plateFrameMat,
      plateFrameMat,
      plateFrameMat,
      plateFaceMat,
      plateFaceMat,
    ]
  );
  nameplateMesh.position.set(0, 0.36, -0.08);
  nameplateMesh.rotation.x = -0.34;
  nameplateMesh.castShadow = true;
  root.add(nameplateMesh);

  // 4. Mini 3D Gold Bullion Trophy Stack on the right side of the seat plinth
  const barStackCount =
    score > 0 ? Math.min(Math.max(Math.ceil(score / 4), 1), 6) : 0;
  if (barStackCount > 0) {
    const miniGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      roughness: 0.18,
      metalness: 0.94,
    });
    const miniBarGeo = new THREE.BoxGeometry(0.24, 0.045, 0.14);
    for (let b = 0; b < barStackCount; b += 1) {
      const miniBar = new THREE.Mesh(miniBarGeo, miniGoldMat);
      miniBar.position.set(0.46, 0.14 + b * 0.048, 0.22);
      miniBar.rotation.y = (b % 2 === 0 ? 1 : -1) * 0.15;
      miniBar.castShadow = true;
      root.add(miniBar);
    }
  }

  // 5. Hinged 3D Vote Card resting on the table in front of the seat (+Z in local space points toward center (0,0,0))
  const cardPivot = new THREE.Group();
  const cardBaseZ = 0.78;
  const cardTargetZ =
    hasLockedVote || isRevealingVotes ? 0.94 : cardBaseZ;
  cardPivot.position.set(0, 0.04, cardBaseZ);

  const { frontTex, backTex } = createVoteCardTextures({
    voterColorHex: col.hex,
    voterSymbol: col.symbol,
    hasLockedVote,
    votedTargetPlayer,
    votedAmbush,
    maxAnisotropy,
  });

  const cardEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xf5b82e,
    roughness: 0.28,
    metalness: 0.85,
  });
  const voteCardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.026, 0.64),
    [
      cardEdgeMat,
      cardEdgeMat,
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
      cardEdgeMat,
      cardEdgeMat,
    ]
  );
  voteCardMesh.castShadow = true;
  voteCardMesh.receiveShadow = true;
  cardPivot.add(voteCardMesh);

  // Hide card if player was already dead before this vote turn
  const showVoteCard =
    isAlive || Boolean(votedTargetPlayer) || votedAmbush || Boolean(eliminationLabelTh);
  cardPivot.visible = showVoteCard;

  // Start face-down (Math.PI) so Beat 1 flips it smoothly to 0
  const shouldFlipUp =
    isRevealingVotes && (Boolean(votedTargetPlayer) || votedAmbush);
  cardPivot.rotation.z = Math.PI;
  root.add(cardPivot);

  // 6. Floating 3D Target Crosshair Ring above the seat (activates on Beat 3 when targeted)
  const crosshairGroup = new THREE.Group();
  crosshairGroup.position.set(0, 0.74, 0);
  crosshairGroup.visible = false;

  const crosshairMat = new THREE.MeshBasicMaterial({
    color: isAmbushSurvivor ? 0xc084fc : 0xf43f5e,
  });
  const outerTargetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.025, 10, 32),
    crosshairMat
  );
  outerTargetRing.rotation.x = Math.PI / 2;
  crosshairGroup.add(outerTargetRing);

  const tickGeo = new THREE.BoxGeometry(0.04, 0.03, 0.16);
  for (let t = 0; t < 4; t += 1) {
    const a = (t / 4) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, crosshairMat);
    tick.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
    tick.rotation.y = -a;
    crosshairGroup.add(tick);
  }
  root.add(crosshairGroup);

  // 7. Invisible Raycast Hit Proxy for effortless tap-to-inspect on tablet/mobile
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.9, 1.55),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 0.4, 0.25);
  hitProxy.userData = {
    interactiveType: 'dl_seat_plinth',
    playerId: player.id,
  };
  root.add(hitProxy);

  // Pre-compute world coordinates for laser beam origin & target impact
  const dirToCenterX = -Math.sin(facingYaw);
  const dirToCenterZ = -Math.cos(facingYaw);
  const cardWorldDist = 0.92 * seatScale;
  const cardOriginWorld = new THREE.Vector3(
    x - dirToCenterX * cardWorldDist,
    0.11,
    z - dirToCenterZ * cardWorldDist
  );
  const plinthTargetWorld = new THREE.Vector3(x, 0.16, z);

  return {
    playerId: player.id,
    seatIndex,
    root,
    cardPivot,
    cardBaseZ,
    cardTargetZ,
    cardTargetFlipZ: shouldFlipUp ? 0 : Math.PI,
    cardFlipDelay,
    impactBeatDelay,
    isTopTarget,
    isEliminatedThisTurn: Boolean(eliminationLabelTh),
    isAmbushSurvivor,
    isGrandChampion,
    basePos,
    recoilDir,
    cardOriginWorld,
    plinthTargetWorld,
    crosshairGroup,
    statusRingMat,
    disposeSeat: () => disposeObjectTree(root),
  };
}

/**
 * Builds a volumetric 3D Laser Targeting Beam from a voter's card to their target's seat plinth
 */
export function create3DLaserBeamAssembly(options: {
  id: string;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  colorHex: string;
  isTargetHit: boolean;
  delay: number;
}): LaserBeam3DHandle {
  const { id, fromPos, toPos, colorHex, isTargetHit, delay } = options;
  const root = new THREE.Group();

  const delta = new THREE.Vector3().subVectors(toPos, fromPos);
  const distance = Math.max(delta.length(), 0.01);

  const beamExtendGroup = new THREE.Group();
  beamExtendGroup.position.copy(fromPos);
  beamExtendGroup.lookAt(toPos);
  beamExtendGroup.scale.set(1, 1, 0.001);

  const beamColor = new THREE.Color(isTargetHit ? '#f43f5e' : colorHex);

  // Inner high-intensity laser core
  const coreGeo = new THREE.CylinderGeometry(
    isTargetHit ? 0.022 : 0.015,
    isTargetHit ? 0.022 : 0.015,
    distance,
    10
  );
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, distance * 0.5);
  const coreMesh = new THREE.Mesh(
    coreGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    })
  );
  beamExtendGroup.add(coreMesh);

  // Outer volumetric laser glow sheath
  const glowGeo = new THREE.CylinderGeometry(
    isTargetHit ? 0.055 : 0.036,
    isTargetHit ? 0.055 : 0.036,
    distance,
    12
  );
  glowGeo.rotateX(Math.PI / 2);
  glowGeo.translate(0, 0, distance * 0.5);
  const glowMesh = new THREE.Mesh(
    glowGeo,
    new THREE.MeshBasicMaterial({
      color: beamColor,
      transparent: true,
      opacity: isTargetHit ? 0.65 : 0.45,
      depthWrite: false,
    })
  );
  beamExtendGroup.add(glowMesh);
  root.add(beamExtendGroup);

  // Target impact pulse ring at toPos
  const impactRingMat = new THREE.MeshBasicMaterial({
    color: beamColor,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const impactRing = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.28, 24),
    impactRingMat
  );
  impactRing.rotation.x = -Math.PI / 2;
  impactRing.position.set(toPos.x, 0.08, toPos.z);
  root.add(impactRing);

  return {
    id,
    root,
    beamExtendGroup,
    impactRing,
    impactRingMat,
    delay,
    disposeBeam: () => disposeObjectTree(root),
  };
}
