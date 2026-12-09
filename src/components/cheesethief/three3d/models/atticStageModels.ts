import * as THREE from 'three';
import { createWoodGrainTexture } from '../../../../utils/three3d/rendererCore';
import { createPawPrintTexture } from './cheeseDiceModels';

export interface TabletopStageHandle {
  group: THREE.Group;
  plateGroup: THREE.Group;
  crumbsAndPawsGroup: THREE.Group;
}

/**
 * Warm honey-oak wooden round boardgame table + ceramic cheese plate + crumbs/paw trail
 */
export function createTabletopStage(): TabletopStageHandle {
  const group = new THREE.Group();

  const woodTex = createWoodGrainTexture('#BC8250', '#8A562C', 512);
  woodTex.repeat.set(2, 2);

  // Main wooden tabletop surface (top sits at y = 0)
  const tableMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.56,
    metalness: 0.04,
  });
  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(4.8, 4.95, 0.38, 56),
    tableMat
  );
  tableTop.position.y = -0.19;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  // Raised dark walnut outer rim
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x5c361c,
    roughness: 0.44,
    metalness: 0.08,
  });
  const outerRim = new THREE.Mesh(
    new THREE.TorusGeometry(4.82, 0.16, 14, 64),
    rimMat
  );
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.y = 0.02;
  outerRim.receiveShadow = true;
  group.add(outerRim);

  // Subtle decorative inlaid boardgame circle on the table
  const inlayMat = new THREE.MeshStandardMaterial({
    color: 0x8f5d32,
    roughness: 0.65,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const inlayRing = new THREE.Mesh(
    new THREE.RingGeometry(1.72, 1.8, 56),
    inlayMat
  );
  inlayRing.rotation.x = -Math.PI / 2;
  inlayRing.position.y = 0.004;
  inlayRing.receiveShadow = true;
  group.add(inlayRing);

  // Center cream ceramic cheese plate (bottom-to-top LatheGeometry winding so all normals face outward)
  const plateGroup = new THREE.Group();
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xfaf4e8,
    roughness: 0.24,
    metalness: 0.04,
  });
  const platePts = [
    new THREE.Vector2(0.0, 0.012),
    new THREE.Vector2(0.88, 0.012),
    new THREE.Vector2(0.96, 0.018),
    new THREE.Vector2(1.19, 0.075),
    new THREE.Vector2(1.24, 0.125),
    new THREE.Vector2(1.2, 0.135),
    new THREE.Vector2(1.13, 0.105),
    new THREE.Vector2(0.93, 0.052),
    new THREE.Vector2(0.0, 0.052),
  ];
  const plateMesh = new THREE.Mesh(
    new THREE.LatheGeometry(platePts, 48),
    ceramicMat
  );
  plateMesh.receiveShadow = true;
  plateMesh.castShadow = true;
  plateGroup.add(plateMesh);

  // Gold plate accent rim
  const goldRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.21, 0.018, 10, 48),
    new THREE.MeshStandardMaterial({
      color: 0xdcb152,
      roughness: 0.28,
      metalness: 0.82,
    })
  );
  goldRim.rotation.x = Math.PI / 2;
  goldRim.position.y = 0.132;
  plateGroup.add(goldRim);

  group.add(plateGroup);

  // Crumbs & Paw Prints Trail (shown when cheese is stolen)
  const crumbsAndPawsGroup = new THREE.Group();
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xf4bd3b,
    roughness: 0.55,
  });
  const crumbPositions: Array<[number, number, number, number]> = [
    [0.24, 0.078, 0.18, 0.055],
    [-0.31, 0.074, -0.14, 0.048],
    [0.08, 0.072, -0.26, 0.042],
    [-0.12, 0.076, 0.34, 0.05],
    [0.52, 0.072, 0.45, 0.04],
    [1.12, 0.032, 0.88, 0.038],
  ];
  for (const [cx, cy, cz, cr] of crumbPositions) {
    const crumb = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 0), crumbMat);
    crumb.position.set(cx, cy, cz);
    crumb.rotation.set(cx * 3, cy * 5, cz * 2);
    crumbsAndPawsGroup.add(crumb);
  }

  const pawTex = createPawPrintTexture();
  const pawMat = new THREE.MeshBasicMaterial({
    map: pawTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const pawSteps: Array<[number, number, number]> = [
    [0.45, 0.82, -0.55],
    [0.88, 1.18, -0.45],
    [1.36, 1.56, -0.52],
    [1.82, 1.98, -0.48],
  ];
  for (const [px, pz, rotY] of pawSteps) {
    const paw = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), pawMat);
    paw.rotation.x = -Math.PI / 2;
    paw.rotation.z = rotY;
    paw.position.set(px, 0.015, pz);
    crumbsAndPawsGroup.add(paw);
  }

  crumbsAndPawsGroup.visible = false;
  group.add(crumbsAndPawsGroup);

  return { group, plateGroup, crumbsAndPawsGroup };
}

export interface TabletopLanternHandle {
  group: THREE.Group;
  flameLight: THREE.PointLight;
  glassMat: THREE.MeshStandardMaterial;
}

/**
 * Miniature handcrafted brass & warm amber glass oil lantern prop for iPad table rim
 */
export function createTabletopOilLantern(scale = 1): TabletopLanternHandle {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9963e,
    roughness: 0.32,
    metalness: 0.82,
  });

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.3, 0.14, 24),
    brassMat
  );
  base.position.y = 0.07;
  base.castShadow = true;
  group.add(base);

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffa834,
    emissiveIntensity: 1.3,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.86,
  });
  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.19, 0.42, 20),
    glassMat
  );
  chimney.position.y = 0.34;
  group.add(chimney);

  // Brass cap + handle ring
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.18, 24),
    brassMat
  );
  cap.position.y = 0.62;
  cap.castShadow = true;
  group.add(cap);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.018, 8, 20),
    brassMat
  );
  handle.position.y = 0.75;
  group.add(handle);

  // 3 thin protective cage struts
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.46, 6),
      brassMat
    );
    rib.position.set(Math.cos(a) * 0.21, 0.35, Math.sin(a) * 0.21);
    group.add(rib);
  }

  const flameLight = new THREE.PointLight(0xffb44c, 1.4, 8.5, 1.8);
  flameLight.position.set(0, 0.38, 0);
  group.add(flameLight);

  group.scale.setScalar(scale);
  return { group, flameLight, glassMat };
}

export interface GoldenMotesHandle {
  points: THREE.Points;
  update: (elapsed: number, nightMode?: boolean) => void;
}

/**
 * Soft glowing 3D golden dust motes / fireflies floating above the tabletop
 */
export function createGoldenDustMotes(
  count = 64,
  radius = 4.6,
  height = 3.2
): GoldenMotesHandle {
  const spriteSize = 64;
  const canvas = document.createElement('canvas');
  canvas.width = spriteSize;
  canvas.height = spriteSize;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(
      spriteSize / 2,
      spriteSize / 2,
      2,
      spriteSize / 2,
      spriteSize / 2,
      spriteSize / 2
    );
    g.addColorStop(0, 'rgba(255, 248, 210, 1)');
    g.addColorStop(0.4, 'rgba(253, 210, 96, 0.72)');
    g.addColorStop(1, 'rgba(253, 186, 48, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, spriteSize, spriteSize);
  }
  const spriteTex = new THREE.CanvasTexture(canvas);
  spriteTex.colorSpace = THREE.SRGBColorSpace;

  const positions = new Float32Array(count * 3);
  const baseCoords = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(((i * 37) % 100) / 100) * radius;
    const theta = ((i * 137.5) * Math.PI) / 180;
    const x = Math.cos(theta) * r;
    const y = 0.25 + (((i * 29) % 100) / 100) * height;
    const z = Math.sin(theta) * r;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    baseCoords[i * 3] = x;
    baseCoords[i * 3 + 1] = y;
    baseCoords[i * 3 + 2] = z;

    seeds[i * 2] = theta;
    seeds[i * 2 + 1] = 0.4 + ((i * 19) % 10) * 0.08;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    map: spriteTex,
    size: 0.22,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffe08a,
  });

  const points = new THREE.Points(geo, mat);

  const update = (elapsed: number, nightMode = false) => {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const baseX = baseCoords[i * 3];
      const baseY = baseCoords[i * 3 + 1];
      const baseZ = baseCoords[i * 3 + 2];
      const basePhase = seeds[i * 2];
      const speed = seeds[i * 2 + 1];
      posAttr.setXYZ(
        i,
        baseX + Math.sin(elapsed * speed * 0.65 + basePhase) * 0.26,
        baseY + Math.sin(elapsed * speed * 0.9 + basePhase) * 0.24,
        baseZ + Math.cos(elapsed * speed * 0.65 + basePhase) * 0.26
      );
    }
    posAttr.needsUpdate = true;
    mat.color.setHex(nightMode ? 0xffe999 : 0xffd275);
    mat.opacity = (nightMode ? 0.8 : 0.62) + Math.sin(elapsed * 2.1) * 0.1;
  };

  return { points, update };
}

/**
 * Volumetric translucent sunrise / spotlight cone shaft (pure procedural gradient)
 */
export function createVolumetricBeamCone(options?: {
  topRadius?: number;
  bottomRadius?: number;
  height?: number;
  colorHex?: number;
  opacity?: number;
}): { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial } {
  const topR = options?.topRadius ?? 0.65;
  const botR = options?.bottomRadius ?? 2.35;
  const h = options?.height ?? 6.2;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  const beamTex = new THREE.CanvasTexture(canvas);
  beamTex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.CylinderGeometry(topR, botR, h, 32, 1, true);
  const material = new THREE.MeshBasicMaterial({
    color: options?.colorHex ?? 0xffdf88,
    alphaMap: beamTex,
    transparent: true,
    opacity: options?.opacity ?? 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = h * 0.5;
  return { mesh, material };
}

export interface ClockHourPegHandle {
  hour: number;
  group: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
}

/**
 * 6 brass-and-enamel 1:00..6:00 AM tabletop hour markers around the central cheese plate
 */
export function createClockHourPegs(radius = 1.62): {
  group: THREE.Group;
  pegs: ClockHourPegHandle[];
} {
  const group = new THREE.Group();
  const pegs: ClockHourPegHandle[] = [];

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    roughness: 0.34,
    metalness: 0.78,
  });

  for (let h = 1; h <= 6; h++) {
    const deg = (h - 1) * 60 - 60;
    const rad = (deg * Math.PI) / 180;
    const x = Math.cos(rad) * radius;
    const z = Math.sin(rad) * radius;

    const pegGroup = new THREE.Group();
    pegGroup.position.set(x, 0, z);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.2, 0.06, 20),
      brassMat
    );
    ring.position.y = 0.03;
    ring.receiveShadow = true;
    pegGroup.add(ring);

    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x3b2d47,
      emissive: 0xffc83d,
      emissiveIntensity: 0.12,
      roughness: 0.32,
      metalness: 0.12,
    });
    const gem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.07, 18),
      glowMat
    );
    gem.position.y = 0.04;
    pegGroup.add(gem);

    group.add(pegGroup);
    pegs.push({ hour: h, group: pegGroup, glowMat });
  }

  return { group, pegs };
}
