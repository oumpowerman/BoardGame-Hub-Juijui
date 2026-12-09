import * as THREE from 'three';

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
 * Procedural 3D Shirt / Jacket / Collar Garment (เสื้อคอปก / เสื้อเชิ้ต / ฮู้ด 3D)
 */
export function createProcedural3DShirt(
  primaryHex = 0x0284c7,
  accentHex = 0xf8fafc,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const fabricMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.68,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.45,
    metalness: 0.15,
  });

  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-0.34, -0.38);
  torsoShape.lineTo(0.34, -0.38);
  torsoShape.lineTo(0.36, 0.26);
  torsoShape.lineTo(0.16, 0.38);
  torsoShape.quadraticCurveTo(0, 0.28, -0.16, 0.38);
  torsoShape.lineTo(-0.36, 0.26);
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

  const sleeveGeo = new THREE.CylinderGeometry(0.11, 0.135, 0.36, 14);
  const leftSleeve = new THREE.Mesh(sleeveGeo, fabricMat);
  leftSleeve.position.set(-0.44, 0.11, 0);
  leftSleeve.rotation.z = -0.68;
  leftSleeve.castShadow = true;
  group.add(leftSleeve);

  const rightSleeve = new THREE.Mesh(sleeveGeo, fabricMat);
  rightSleeve.position.set(0.44, 0.11, 0);
  rightSleeve.rotation.z = 0.68;
  rightSleeve.castShadow = true;
  group.add(rightSleeve);

  const collarWingGeo = new THREE.BoxGeometry(0.17, 0.09, 0.18);
  const leftCollar = new THREE.Mesh(collarWingGeo, trimMat);
  leftCollar.position.set(-0.11, 0.34, 0.03);
  leftCollar.rotation.set(0.2, 0.2, -0.42);
  group.add(leftCollar);

  const rightCollar = new THREE.Mesh(collarWingGeo, trimMat);
  rightCollar.position.set(0.11, 0.34, 0.03);
  rightCollar.rotation.set(0.2, -0.2, 0.42);
  group.add(rightCollar);

  const pocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.16, 0.03),
    trimMat
  );
  pocket.position.set(0.16, 0.08, 0.095);
  group.add(pocket);

  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12),
      trimMat
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.18 - i * 0.14, 0.1);
    group.add(btn);
  }

  group.position.y = 0.28;
  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Eyeglasses (แว่นตากรอบโลหะ/อะซิเตท 3D)
 */
export function createProcedural3DGlasses(
  frameHex = 0x1e293b,
  lensHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameHex,
    roughness: 0.22,
    metalness: 0.85,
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

  const rimGeo = new THREE.TorusGeometry(0.19, 0.026, 12, 32);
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
    new THREE.CylinderGeometry(0.02, 0.02, 0.12, 10),
    frameMat
  );
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.24, 0.15);
  group.add(bridge);

  const templeGeo = new THREE.BoxGeometry(0.025, 0.03, 0.52);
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
 * Procedural 3D Wristwatch & Bracelet (นาฬิกาข้อมือและกำไล 3D)
 */
export function createProcedural3DWatchBracelet(
  bandHex = 0xd97706,
  dialHex = 0x0f172a,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const metalMat = new THREE.MeshStandardMaterial({
    color: bandHex,
    roughness: 0.18,
    metalness: 0.92,
  });
  const dialMat = new THREE.MeshStandardMaterial({
    color: dialHex,
    roughness: 0.24,
    metalness: 0.35,
  });
  const handMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.85,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.35,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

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

  const centerPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12),
    handMat
  );
  centerPin.position.y = 0.044;
  headGroup.add(centerPin);

  const crownKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.042, 14),
    metalMat
  );
  crownKnob.rotation.z = Math.PI / 2;
  crownKnob.position.set(0.2, 0, 0);
  headGroup.add(crownKnob);

  const crystal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.158, 0.158, 0.008, 28),
    crystalMat
  );
  crystal.position.y = 0.05;
  headGroup.add(crystal);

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
  scale = 1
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

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Sneaker Shoe (รองเท้าสนีกเกอร์ 3D)
 */
export function createProcedural3DShoes(
  upperHex = 0xe11d48,
  soleHex = 0xf8fafc,
  scale = 1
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

  group.scale.setScalar(scale);
  return group;
}
