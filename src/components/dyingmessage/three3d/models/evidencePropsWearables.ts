import * as THREE from 'three';
import { Evidence3DSubVariant } from './propClassifier';

function createPatternFabricTexture(
  primaryHex: number,
  accentHex: number,
  patternType: 'solid' | 'striped' | 'plaid' | 'graphic' | 'dotted' | 'linen' = 'solid'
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

/**
 * Procedural 3D Necklace & Gemstone Pendant (สร้อยคอพร้อมจี้เพชร 3D)
 */
export function createProcedural3DNecklace(
  primaryHex = 0xfbbf24,
  gemHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.16,
    metalness: 0.94,
  });
  const gemMat = new THREE.MeshPhysicalMaterial({
    color: gemHex,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    emissive: gemHex,
    emissiveIntensity: 0.28,
  });

  const chainGroup = new THREE.Group();
  chainGroup.position.y = 0.24;
  chainGroup.rotation.x = Math.PI * 0.36;

  const chainGeo = new THREE.TorusGeometry(0.38, 0.022, 14, 48);
  const chainMesh = new THREE.Mesh(chainGeo, goldMat);
  chainMesh.castShadow = true;
  chainGroup.add(chainMesh);

  const beadGeo = new THREE.SphereGeometry(0.032, 10, 10);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, goldMat);
    bead.position.set(Math.cos(angle) * 0.38, Math.sin(angle) * 0.38, 0);
    bead.castShadow = true;
    chainGroup.add(bead);
  }

  const bailMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.015, 10, 20),
    goldMat
  );
  bailMesh.position.set(0, -0.4, 0.01);
  bailMesh.rotation.y = Math.PI / 2;
  chainGroup.add(bailMesh);

  const bezelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.095, 0.04, 8),
    goldMat
  );
  bezelMesh.rotation.x = Math.PI / 2;
  bezelMesh.position.set(0, -0.5, 0.01);
  chainGroup.add(bezelMesh);

  const gemMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    gemMat
  );
  gemMesh.position.set(0, -0.5, 0.045);
  gemMesh.scale.set(0.95, 1.3, 0.65);
  gemMesh.castShadow = true;
  chainGroup.add(gemMesh);

  group.add(chainGroup);
  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Shirt / Jacket / Collar / Blazer / Jersey Garment
 */
export function createProcedural3DShirt(
  primaryHex = 0x0284c7,
  accentHex = 0xf8fafc,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'tshirt_short',
  patternType: 'solid' | 'striped' | 'plaid' | 'graphic' | 'dotted' | 'linen' = 'solid'
): THREE.Group {
  const group = new THREE.Group();

  const patternTex = createPatternFabricTexture(
    primaryHex,
    accentHex,
    subVariant === 'striped_shirt'
      ? 'striped'
      : subVariant === 'graphic_shirt'
      ? 'graphic'
      : patternType
  );

  const isLeather = subVariant === 'leather_jacket';
  const fabricMat = new THREE.MeshStandardMaterial({
    color: patternTex ? 0xffffff : primaryHex,
    ...(patternTex ? { map: patternTex } : {}),
    roughness: isLeather ? 0.28 : 0.68,
    metalness: isLeather ? 0.45 : 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.35,
    metalness: isLeather ? 0.75 : 0.2,
  });

  const isOversized = subVariant === 'oversized_shirt';
  const halfW = isOversized ? 0.41 : 0.34;

  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-halfW, -0.38);
  torsoShape.lineTo(halfW, -0.38);
  torsoShape.lineTo(halfW + 0.02, 0.26);
  torsoShape.lineTo(0.16, 0.38);
  torsoShape.quadraticCurveTo(0, 0.28, -0.16, 0.38);
  torsoShape.lineTo(-(halfW + 0.02), 0.26);
  torsoShape.closePath();

  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  torsoGeo.center();
  const torsoMesh = new THREE.Mesh(torsoGeo, fabricMat);
  torsoMesh.castShadow = true;
  group.add(torsoMesh);

  const isLongSleeve =
    subVariant === 'long_sleeve_jacket' ||
    subVariant === 'zip_windbreaker' ||
    subVariant === 'formal_blazer' ||
    subVariant === 'leather_jacket';
  const sleeveLen = isLongSleeve ? 0.56 : isOversized ? 0.42 : 0.32;

  const sleeveGeo = new THREE.CylinderGeometry(0.105, 0.13, sleeveLen, 14);
  const leftSleeve = new THREE.Mesh(sleeveGeo, fabricMat);
  leftSleeve.position.set(
    -(halfW + 0.11),
    isLongSleeve ? 0.02 : 0.11,
    0
  );
  leftSleeve.rotation.z = isLongSleeve ? -0.45 : -0.68;
  leftSleeve.castShadow = true;
  group.add(leftSleeve);

  const rightSleeve = new THREE.Mesh(sleeveGeo, fabricMat);
  rightSleeve.position.set(halfW + 0.11, isLongSleeve ? 0.02 : 0.11, 0);
  rightSleeve.rotation.z = isLongSleeve ? 0.45 : 0.68;
  rightSleeve.castShadow = true;
  group.add(rightSleeve);

  const hasCollar =
    subVariant === 'collar_polo' ||
    subVariant === 'formal_blazer' ||
    subVariant === 'leather_jacket' ||
    subVariant === 'zip_windbreaker';

  if (hasCollar) {
    const collarWingGeo = new THREE.BoxGeometry(0.17, 0.09, 0.18);
    const leftCollar = new THREE.Mesh(collarWingGeo, trimMat);
    leftCollar.position.set(-0.11, 0.34, 0.03);
    leftCollar.rotation.set(0.2, 0.2, -0.42);
    group.add(leftCollar);

    const rightCollar = new THREE.Mesh(collarWingGeo, trimMat);
    rightCollar.position.set(0.11, 0.34, 0.03);
    rightCollar.rotation.set(0.2, -0.2, 0.42);
    group.add(rightCollar);
  }

  if (subVariant === 'zip_windbreaker' || subVariant === 'leather_jacket') {
    const zipperTrack = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.66, 0.025),
      trimMat
    );
    zipperTrack.position.set(0, -0.04, 0.095);
    group.add(zipperTrack);

    const zipperPull = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.07, 0.04),
      trimMat
    );
    zipperPull.position.set(0, 0.18, 0.11);
    group.add(zipperPull);
  } else if (subVariant === 'formal_blazer') {
    const tie = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.42, 4),
      trimMat
    );
    tie.rotation.z = Math.PI;
    tie.position.set(0, 0.05, 0.1);
    group.add(tie);
  } else if (subVariant === 'graphic_shirt' || subVariant === 'sport_jersey') {
    const emblem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.02, 6),
      trimMat
    );
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.06, 0.095);
    group.add(emblem);
  } else if (subVariant === 'collar_polo') {
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12),
        trimMat
      );
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, 0.2 - i * 0.1, 0.1);
      group.add(btn);
    }
  }

  group.position.y = 0.28;
  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Pants / Jeans / Shorts / Joggers (กางเกงยีนส์ / ขาสั้น / วอร์ม 3D)
 */
export function createProcedural3DPantsBottoms(
  primaryHex = 0x1d4ed8,
  accentHex = 0xfbbf24,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'jeans_long'
): THREE.Group {
  const group = new THREE.Group();

  const fabricMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.35,
    metalness: 0.65,
  });

  const isShorts = subVariant === 'shorts_skirt';
  const isJogger = subVariant === 'jogger_sweatpants';
  const legLength = isShorts ? 0.28 : 0.56;

  const waistband = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.12, 0.22),
    fabricMat
  );
  waistband.position.y = isShorts ? 0.38 : 0.54;
  waistband.castShadow = true;
  group.add(waistband);

  const beltButton = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12),
    trimMat
  );
  beltButton.rotation.x = Math.PI / 2;
  beltButton.position.set(0, waistband.position.y, 0.115);
  group.add(beltButton);

  const legGeo = new THREE.CylinderGeometry(
    0.115,
    isJogger ? 0.085 : 0.105,
    legLength,
    16
  );

  const leftLeg = new THREE.Mesh(legGeo, fabricMat);
  leftLeg.position.set(-0.12, waistband.position.y - legLength / 2 - 0.02, 0);
  leftLeg.rotation.z = -0.06;
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, fabricMat);
  rightLeg.position.set(0.12, waistband.position.y - legLength / 2 - 0.02, 0);
  rightLeg.rotation.z = 0.06;
  rightLeg.castShadow = true;
  group.add(rightLeg);

  if (isJogger) {
    const cuffGeo = new THREE.CylinderGeometry(0.088, 0.085, 0.06, 16);
    const leftCuff = new THREE.Mesh(cuffGeo, trimMat);
    leftCuff.position.set(-0.14, 0.04, 0);
    group.add(leftCuff);

    const rightCuff = new THREE.Mesh(cuffGeo, trimMat);
    rightCuff.position.set(0.14, 0.04, 0);
    group.add(rightCuff);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Eyeglasses (แว่นตากรอบหนา / กรอบลวดบาง 3D)
 */
export function createProcedural3DGlasses(
  frameHex = 0x1e293b,
  lensHex = 0x38bdf8,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'glasses_thick'
): THREE.Group {
  const group = new THREE.Group();

  const isWire = subVariant === 'glasses_wire';
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameHex,
    roughness: isWire ? 0.15 : 0.25,
    metalness: isWire ? 0.94 : 0.72,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: lensHex,
    roughness: 0.06,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });

  const tubeRadius = isWire ? 0.013 : 0.028;
  const rimGeo = new THREE.TorusGeometry(0.19, tubeRadius, 12, 32);
  const leftRim = new THREE.Mesh(rimGeo, frameMat);
  leftRim.position.set(-0.24, 0.2, 0.14);
  leftRim.castShadow = true;
  group.add(leftRim);

  const rightRim = new THREE.Mesh(rimGeo, frameMat);
  rightRim.position.set(0.24, 0.2, 0.14);
  rightRim.castShadow = true;
  group.add(rightRim);

  const lensGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.015, 24);
  lensGeo.rotateX(Math.PI / 2);
  const leftLens = new THREE.Mesh(lensGeo, lensMat);
  leftLens.position.copy(leftRim.position);
  group.add(leftLens);

  const rightLens = new THREE.Mesh(lensGeo, lensMat);
  rightLens.position.copy(rightRim.position);
  group.add(rightLens);

  const bridge = new THREE.Mesh(
    new THREE.CylinderGeometry(tubeRadius * 0.75, tubeRadius * 0.75, 0.12, 10),
    frameMat
  );
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.24, 0.15);
  group.add(bridge);

  const templeGeo = new THREE.BoxGeometry(
    isWire ? 0.014 : 0.026,
    isWire ? 0.016 : 0.032,
    0.52
  );
  const leftTemple = new THREE.Mesh(templeGeo, frameMat);
  leftTemple.position.set(-0.43, 0.22, -0.11);
  group.add(leftTemple);

  const rightTemple = new THREE.Mesh(templeGeo, frameMat);
  rightTemple.position.set(0.43, 0.22, -0.11);
  group.add(rightTemple);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Baseball Cap / Hat (หมวกแก๊ป 3D)
 */
export function createProcedural3DCapHat(
  crownHex = 0x1d4ed8,
  visorHex = 0xfbbf24,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const crownMat = new THREE.MeshStandardMaterial({
    color: crownHex,
    roughness: 0.65,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorHex,
    roughness: 0.48,
    metalness: 0.14,
  });
  const sweatbandMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
  });

  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
    crownMat
  );
  crown.position.y = 0.08;
  crown.castShadow = true;
  group.add(crown);

  const sweatband = new THREE.Mesh(
    new THREE.TorusGeometry(0.314, 0.022, 10, 32),
    sweatbandMat
  );
  sweatband.rotation.x = Math.PI / 2;
  sweatband.position.y = 0.075;
  group.add(sweatband);

  const topBtn = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 12, 12),
    visorMat
  );
  topBtn.position.set(0, 0.405, 0);
  group.add(topBtn);

  const visorGeo = new THREE.CylinderGeometry(
    0.33,
    0.35,
    0.032,
    24,
    1,
    false,
    -Math.PI * 0.35,
    Math.PI * 0.7
  );
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.09, 0.14);
  visor.rotation.x = 0.12;
  visor.castShadow = true;
  group.add(visor);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Hairstyle Mannequin Head (ทรงผมยาว / สั้น / หางม้า / ดัดลอน / หน้าม้า 3D)
 */
export function createProcedural3DHairStyle(
  hairHex = 0x3f271e,
  accentHex = 0xf43f5e,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'hair_short'
): THREE.Group {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfde2d2,
    roughness: 0.45,
    metalness: 0.08,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairHex,
    roughness: 0.38,
    metalness: 0.18,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.3,
    metalness: 0.4,
  });

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.22, 16),
    skinMat
  );
  neck.position.y = 0.11;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 24), skinMat);
  head.position.y = 0.36;
  head.castShadow = true;
  group.add(head);

  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.235,
      24,
      18,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.58
    ),
    hairMat
  );
  hairCrown.position.y = 0.375;
  hairCrown.castShadow = true;
  group.add(hairCrown);

  if (subVariant === 'hair_long') {
    const leftLocks = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.085, 0.34, 8, 12),
      hairMat
    );
    leftLocks.position.set(-0.18, 0.22, -0.04);
    group.add(leftLocks);

    const rightLocks = leftLocks.clone();
    rightLocks.position.x = 0.18;
    group.add(rightLocks);

    const backCape = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.42, 0.12),
      hairMat
    );
    backCape.position.set(0, 0.24, -0.16);
    group.add(backCape);
  } else if (subVariant === 'hair_ponytail') {
    const scrunchie = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.025, 10, 20),
      tieMat
    );
    scrunchie.position.set(0, 0.42, -0.22);
    group.add(scrunchie);

    const ponytail = new THREE.Mesh(
      new THREE.ConeGeometry(0.095, 0.36, 16),
      hairMat
    );
    ponytail.position.set(0, 0.28, -0.32);
    ponytail.rotation.x = -0.45;
    group.add(ponytail);
  } else if (subVariant === 'hair_curly') {
    const puffGeo = new THREE.SphereGeometry(0.09, 12, 12);
    const offsets: [number, number, number][] = [
      [-0.18, 0.45, 0.06],
      [0.18, 0.45, 0.06],
      [-0.21, 0.32, -0.05],
      [0.21, 0.32, -0.05],
      [0, 0.54, -0.04],
      [-0.12, 0.48, -0.16],
      [0.12, 0.48, -0.16],
    ];
    for (const [ox, oy, oz] of offsets) {
      const puff = new THREE.Mesh(puffGeo, hairMat);
      puff.position.set(ox, oy, oz);
      group.add(puff);
    }
  } else if (subVariant === 'hair_bangs') {
    const fringe = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 0.08),
      hairMat
    );
    fringe.position.set(0, 0.44, 0.21);
    fringe.rotation.x = 0.2;
    group.add(fringe);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Wristwatch, Smartwatch & Beaded Bracelet (นาฬิกาข้อมือ / สมาร์ตวอทช์ / กำไลหิน 3D)
 */
export function createProcedural3DWatchBracelet(
  bandHex = 0xd97706,
  dialHex = 0x0f172a,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'wrist_watch_analog'
): THREE.Group {
  const group = new THREE.Group();

  const metalMat = new THREE.MeshStandardMaterial({
    color: bandHex,
    roughness: subVariant === 'smart_fitness_band' ? 0.55 : 0.18,
    metalness: subVariant === 'smart_fitness_band' ? 0.25 : 0.92,
  });
  const dialMat = new THREE.MeshStandardMaterial({
    color: dialHex,
    roughness: 0.2,
    metalness: 0.35,
  });
  const handMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.85,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.35,
  });

  if (subVariant === 'beaded_bracelet') {
    const beadGeo = new THREE.SphereGeometry(0.068, 16, 16);
    const numBeads = 12;
    for (let i = 0; i < numBeads; i++) {
      const angle = (i / numBeads) * Math.PI * 2;
      const bead = new THREE.Mesh(
        beadGeo,
        i % 4 === 0 ? handMat : metalMat
      );
      bead.position.set(
        Math.cos(angle) * 0.26,
        0.28 + Math.sin(angle) * 0.12,
        Math.sin(angle) * 0.22
      );
      bead.castShadow = true;
      group.add(bead);
    }
    group.scale.setScalar(scale);
    return group;
  }

  const strap = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.055, 14, 36),
    metalMat
  );
  strap.rotation.y = Math.PI / 2;
  strap.position.y = 0.28;
  strap.castShadow = true;
  group.add(strap);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.46, 0.14);
  headGroup.rotation.x = Math.PI * 0.28;

  if (subVariant === 'smart_fitness_band') {
    const smartBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.075, 0.34),
      metalMat
    );
    headGroup.add(smartBody);

    const smartScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.015, 0.29),
      new THREE.MeshStandardMaterial({
        color: dialHex,
        emissive: dialHex,
        emissiveIntensity: 0.45,
        roughness: 0.1,
      })
    );
    smartScreen.position.y = 0.04;
    headGroup.add(smartScreen);
  } else {
    const watchCase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.185, 0.068, 28),
      metalMat
    );
    watchCase.castShadow = true;
    headGroup.add(watchCase);

    const bezelRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.168, 0.018, 12, 32),
      metalMat
    );
    bezelRing.rotation.x = Math.PI / 2;
    bezelRing.position.y = 0.036;
    headGroup.add(bezelRing);

    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.156, 0.156, 0.006, 28),
      dialMat
    );
    dial.position.y = 0.036;
    headGroup.add(dial);

    const hourHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.005, 0.08),
      handMat
    );
    hourHand.position.set(0.018, 0.042, -0.022);
    hourHand.rotation.y = -0.6;
    headGroup.add(hourHand);

    const minuteHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.005, 0.115),
      handMat
    );
    minuteHand.position.set(-0.02, 0.045, 0.032);
    minuteHand.rotation.y = 0.45;
    headGroup.add(minuteHand);
  }

  group.add(headGroup);
  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Diamond Ring & Earrings Set (แหวนเพชรและต่างหู 3D)
 */
export function createProcedural3DRingEarring(
  bandHex = 0xfbbf24,
  gemHex = 0x67e8f9,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'finger_ring_nail'
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: bandHex,
    roughness: 0.15,
    metalness: 0.95,
  });
  const diamondMat = new THREE.MeshStandardMaterial({
    color: gemHex,
    roughness: 0.05,
    metalness: 0.3,
    emissive: gemHex,
    emissiveIntensity: 0.3,
  });

  if (subVariant === 'stud_hoop_earring') {
    const leftHoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.025, 12, 28),
      goldMat
    );
    leftHoop.position.set(-0.18, 0.28, 0);
    group.add(leftHoop);

    const leftDropGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      diamondMat
    );
    leftDropGem.position.set(-0.18, 0.05, 0);
    group.add(leftDropGem);

    const rightHoop = leftHoop.clone();
    rightHoop.position.x = 0.18;
    group.add(rightHoop);

    const rightDropGem = leftDropGem.clone();
    rightDropGem.position.x = 0.18;
    group.add(rightDropGem);
  } else {
    const ringBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.035, 14, 32),
      goldMat
    );
    ringBand.position.y = 0.24;
    ringBand.castShadow = true;
    group.add(ringBand);

    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.13, 0),
      diamondMat
    );
    diamond.position.set(0, 0.51, 0);
    diamond.castShadow = true;
    group.add(diamond);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Sneaker Shoe, Open Sandals & Patterned Socks (รองเท้าผ้าใบ / รองเท้าแตะ / ถุงเท้ายาว 3D)
 */
export function createProcedural3DShoes(
  upperHex = 0xe11d48,
  soleHex = 0xf8fafc,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'sneakers_closed'
): THREE.Group {
  const group = new THREE.Group();

  const upperMat = new THREE.MeshStandardMaterial({
    color: upperHex,
    roughness: 0.55,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: soleHex,
    roughness: 0.4,
  });

  if (subVariant === 'open_sandals') {
    const footbed = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.055, 0.62),
      soleMat
    );
    footbed.position.y = 0.03;
    group.add(footbed);

    const strap1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.03, 10, 24, Math.PI),
      upperMat
    );
    strap1.position.set(0, 0.05, 0.12);
    group.add(strap1);

    const strap2 = strap1.clone();
    strap2.position.z = -0.06;
    group.add(strap2);
  } else if (subVariant === 'patterned_socks') {
    const sockTex = createPatternFabricTexture(upperHex, soleHex, 'striped');
    const sockMat = new THREE.MeshStandardMaterial({
      color: sockTex ? 0xffffff : upperHex,
      ...(sockTex ? { map: sockTex } : {}),
      roughness: 0.72,
    });
    const legTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.1, 0.46, 18),
      sockMat
    );
    legTube.position.set(0, 0.3, -0.08);
    group.add(legTube);

    const footPart = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.095, 0.28, 8, 14),
      sockMat
    );
    footPart.rotation.x = Math.PI / 2;
    footPart.position.set(0, 0.1, 0.08);
    group.add(footPart);
  } else {
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.08, 0.64),
      soleMat
    );
    sole.position.y = 0.04;
    sole.castShadow = true;
    group.add(sole);

    const vamp = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.125, 0.32, 8, 16),
      upperMat
    );
    vamp.rotation.x = Math.PI / 2;
    vamp.position.set(0, 0.14, 0.04);
    vamp.castShadow = true;
    group.add(vamp);

    const ankleCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.13, 0.22, 16),
      upperMat
    );
    ankleCollar.position.set(0, 0.24, -0.14);
    group.add(ankleCollar);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Belt Buckle, Face Mask & Hair Bow Clip (เข็มขัดหัวโลหะ / หน้ากากอนามัย / โบว์กิ๊บติดผม 3D)
 */
export function createProcedural3DBeltAccessory(
  primaryHex = 0x451a03,
  accentHex = 0xfbbf24,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'metal_belt_buckle'
): THREE.Group {
  const group = new THREE.Group();

  const mainMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.45,
    metalness: 0.2,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.18,
    metalness: 0.88,
  });

  if (subVariant === 'face_mask_medical') {
    const maskShield = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.28, 0.06),
      mainMat
    );
    maskShield.position.y = 0.26;
    group.add(maskShield);

    for (let i = -1; i <= 1; i++) {
      const pleat = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.025, 0.075),
        metalMat
      );
      pleat.position.set(0, 0.26 + i * 0.07, 0);
      group.add(pleat);
    }

    const earLoopGeo = new THREE.TorusGeometry(0.11, 0.014, 8, 20);
    const leftLoop = new THREE.Mesh(earLoopGeo, metalMat);
    leftLoop.position.set(-0.28, 0.26, 0);
    group.add(leftLoop);

    const rightLoop = leftLoop.clone();
    rightLoop.position.x = 0.28;
    group.add(rightLoop);
  } else if (subVariant === 'hair_clip_bow') {
    const knot = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 16),
      metalMat
    );
    knot.position.y = 0.28;
    group.add(knot);

    const wingGeo = new THREE.ConeGeometry(0.18, 0.28, 16);
    const leftWing = new THREE.Mesh(wingGeo, mainMat);
    leftWing.rotation.z = -Math.PI / 2;
    leftWing.position.set(-0.16, 0.28, 0);
    group.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, mainMat);
    rightWing.rotation.z = Math.PI / 2;
    rightWing.position.set(0.16, 0.28, 0);
    group.add(rightWing);
  } else {
    const beltRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.12, 28, 1, true),
      mainMat
    );
    beltRing.position.y = 0.22;
    group.add(beltRing);

    const buckleFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.16, 0.05),
      metalMat
    );
    buckleFrame.position.set(0, 0.22, 0.32);
    group.add(buckleFrame);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Physique & Facial Feature Props (ส่วนสูง / สีผิว / รอยสัก / มีดโกนหนวด / เครา / ตาเปล่า 3D)
 */
export function createProcedural3DPhysiqueFeature(
  primaryHex = 0x0d9488,
  accentHex = 0xfbbf24,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'stature_tall'
): THREE.Group {
  const group = new THREE.Group();

  const mainMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.35,
    metalness: 0.25,
  });
  const subMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.3,
    metalness: 0.55,
  });

  if (subVariant === 'stature_tall' || subVariant === 'stature_petite') {
    const isTall = subVariant === 'stature_tall';
    const tallMannequin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, isTall ? 0.52 : 0.22, 10, 16),
      mainMat
    );
    tallMannequin.position.set(-0.14, isTall ? 0.38 : 0.22, 0);
    group.add(tallMannequin);

    const refMannequin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, isTall ? 0.24 : 0.48, 10, 16),
      subMat
    );
    refMannequin.position.set(0.16, isTall ? 0.22 : 0.36, 0);
    group.add(refMannequin);
  } else if (subVariant === 'razor_clean') {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.045, 0.48, 16),
      mainMat
    );
    handle.position.y = 0.24;
    group.add(handle);

    const razorHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.09, 0.12),
      subMat
    );
    razorHead.position.set(0, 0.5, 0.04);
    razorHead.rotation.x = 0.25;
    group.add(razorHead);
  } else if (subVariant === 'beard_mustache') {
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0xfde2d2, roughness: 0.45 })
    );
    head.position.y = 0.34;
    group.add(head);

    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 20, 16, 0, Math.PI, Math.PI * 0.45, Math.PI * 0.55),
      mainMat
    );
    beard.position.set(0, 0.32, 0.02);
    group.add(beard);
  } else if (subVariant === 'tattoo_arm') {
    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.42, 10, 16),
      mainMat
    );
    forearm.position.y = 0.3;
    forearm.rotation.z = 0.25;
    group.add(forearm);

    const tattooRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.115, 0.018, 10, 24),
      subMat
    );
    tattooRing1.rotation.x = Math.PI / 2;
    tattooRing1.position.set(-0.02, 0.34, 0);
    tattooRing1.rotation.y = 0.25;
    group.add(tattooRing1);

    const tattooRing2 = tattooRing1.clone();
    tattooRing2.position.set(0.02, 0.22, 0);
    group.add(tattooRing2);
  } else if (subVariant === 'clear_eyes') {
    const leftEye = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 20, 20),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 })
    );
    leftEye.position.set(-0.17, 0.28, 0);
    group.add(leftEye);

    const leftIris = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 16, 16),
      mainMat
    );
    leftIris.position.set(-0.17, 0.28, 0.1);
    group.add(leftIris);

    const rightEye = leftEye.clone();
    rightEye.position.x = 0.17;
    group.add(rightEye);

    const rightIris = leftIris.clone();
    rightIris.position.x = 0.17;
    group.add(rightIris);
  } else {
    const bust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, 0.28, 20),
      mainMat
    );
    bust.position.y = 0.14;
    group.add(bust);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 20, 20),
      mainMat
    );
    head.position.y = 0.44;
    group.add(head);
  }

  group.scale.setScalar(scale);
  return group;
}
