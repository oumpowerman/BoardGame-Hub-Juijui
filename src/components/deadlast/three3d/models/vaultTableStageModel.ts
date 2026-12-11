import * as THREE from 'three';
import { HeistVaultTableStageHandle } from './types';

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
