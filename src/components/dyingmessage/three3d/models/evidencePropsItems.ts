import * as THREE from 'three';

/**
 * Procedural 3D Crowbar (ชแลงเหล็กงัดแงะ 3D)
 */
export function createProcedural3DCrowbar(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const redPaintMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.38,
    metalness: 0.72,
  });
  const rawSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.92,
  });
  const darkGripMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.25,
  });

  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.04, 0),
    new THREE.Vector3(-0.2, 0.04, 0),
    new THREE.Vector3(0.32, 0.05, 0),
    new THREE.Vector3(0.52, 0.14, 0),
    new THREE.Vector3(0.56, 0.28, 0),
    new THREE.Vector3(0.42, 0.34, 0),
  ]);
  const shaftGeo = new THREE.TubeGeometry(path, 32, 0.045, 10, false);
  const shaftMesh = new THREE.Mesh(shaftGeo, redPaintMat);
  shaftMesh.castShadow = true;
  group.add(shaftMesh);

  const gripGeo = new THREE.CylinderGeometry(0.054, 0.054, 0.44, 12);
  gripGeo.rotateZ(Math.PI / 2);
  const gripMesh = new THREE.Mesh(gripGeo, darkGripMat);
  gripMesh.position.set(-0.08, 0.04, 0);
  gripMesh.castShadow = true;
  group.add(gripMesh);

  const chiselGeo = new THREE.BoxGeometry(0.18, 0.022, 0.11);
  const chiselMesh = new THREE.Mesh(chiselGeo, rawSteelMat);
  chiselMesh.position.set(-0.68, 0.035, 0);
  chiselMesh.rotation.z = 0.14;
  chiselMesh.castShadow = true;
  group.add(chiselMesh);

  const leftProng = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.026, 0.042),
    rawSteelMat
  );
  leftProng.position.set(0.34, 0.34, 0.034);
  leftProng.rotation.z = -0.18;
  group.add(leftProng);

  const rightProng = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.026, 0.042),
    rawSteelMat
  );
  rightProng.position.set(0.34, 0.34, -0.034);
  rightProng.rotation.z = -0.18;
  group.add(rightProng);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Car & House Keys with Keyring & Fob (พวงกุญแจรถและกุญแจบ้าน 3D)
 */
export function createProcedural3DKeys(
  metalHex = 0xfbbf24,
  fobHex = 0x1e293b,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: metalHex,
    roughness: 0.18,
    metalness: 0.92,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.95,
  });
  const fobMat = new THREE.MeshStandardMaterial({
    color: fobHex,
    roughness: 0.4,
    metalness: 0.3,
  });
  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.3,
    emissive: 0xef4444,
    emissiveIntensity: 0.3,
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.022, 12, 28),
    chromeMat
  );
  ring.rotation.x = Math.PI * 0.35;
  ring.position.set(0, 0.22, -0.18);
  group.add(ring);

  const keyGroup = new THREE.Group();
  const keyBow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16),
    brassMat
  );
  keyBow.position.set(0, 0, -0.05);
  keyGroup.add(keyBow);

  const keyBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.025, 0.38),
    brassMat
  );
  keyBlade.position.set(0, 0, 0.2);
  keyGroup.add(keyBlade);

  for (let i = 0; i < 3; i++) {
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.025, 0.045),
      brassMat
    );
    tooth.position.set(0.045, 0, 0.16 + i * 0.08);
    keyGroup.add(tooth);
  }
  keyGroup.position.set(-0.14, 0.14, 0.04);
  keyGroup.rotation.set(0.2, -0.35, 0.1);
  group.add(keyGroup);

  const fobGroup = new THREE.Group();
  const fobBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.38),
    fobMat
  );
  fobGroup.add(fobBody);

  const lockBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.025, 14),
    buttonMat
  );
  lockBtn.position.set(0, 0.045, -0.04);
  fobGroup.add(lockBtn);

  fobGroup.position.set(0.16, 0.13, 0.08);
  fobGroup.rotation.set(0.18, 0.32, -0.08);
  group.add(fobGroup);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Smartphone / iPad Tablet (สมาร์ตโฟนและไอแพด 3D)
 */
export function createProcedural3DPhoneTablet(
  chassisHex = 0x1e293b,
  screenHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: chassisHex,
    roughness: 0.22,
    metalness: 0.84,
  });
  const screenMat = new THREE.MeshPhysicalMaterial({
    color: screenHex,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: screenHex,
    emissiveIntensity: 0.38,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.18,
    metalness: 0.25,
  });
  const lensRingMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.16,
    metalness: 0.92,
  });

  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.056, 0.78),
    bodyMat
  );
  chassis.castShadow = true;
  group.add(chassis);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.008, 0.73),
    bezelMat
  );
  bezel.position.y = 0.032;
  group.add(bezel);

  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(0.37, 0.004, 0.65),
    screenMat
  );
  screen.position.y = 0.038;
  group.add(screen);

  const speaker = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.004, 0.016),
    lensRingMat
  );
  speaker.position.set(0, 0.039, -0.335);
  group.add(speaker);

  const camIsland = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.016, 0.16),
    bezelMat
  );
  camIsland.position.set(-0.11, -0.035, -0.25);
  group.add(camIsland);

  const lensOffsets: [number, number][] = [
    [-0.035, -0.035],
    [-0.035, 0.035],
    [0.035, 0],
  ];
  for (const [lx, lz] of lensOffsets) {
    const lensRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.012, 16),
      lensRingMat
    );
    lensRing.position.set(-0.11 + lx, -0.044, -0.25 + lz);
    group.add(lensRing);
  }

  group.position.y = 0.2;
  group.rotation.set(0.32, -0.25, 0.12);
  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Cafe Drink Cup with Dome Lid & Straw (แก้วน้ำ/กาแฟพร้อมหลอดดูด 3D)
 */
export function createProcedural3DDrinkCup(
  cupHex = 0xf43f5e,
  sleeveHex = 0xd97706,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const cupMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.08,
  });
  const coffeeMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b1f10,
    roughness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: sleeveHex,
    roughness: 0.78,
  });
  const strawMat = new THREE.MeshStandardMaterial({
    color: cupHex,
    roughness: 0.24,
  });
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.17, 0.56, 28),
    cupMat
  );
  body.position.y = 0.28;
  body.castShadow = true;
  group.add(body);

  const coffeeSurface = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.228, 0.015, 24),
    coffeeMat
  );
  coffeeSurface.position.y = 0.556;
  group.add(coffeeSurface);

  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.204, 0.22, 28, 1, true),
    sleeveMat
  );
  sleeve.position.y = 0.29;
  group.add(sleeve);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.242, 0.022, 12, 32),
    cupMat
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.565;
  group.add(rim);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.236, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    domeMat
  );
  dome.position.y = 0.565;
  group.add(dome);

  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.45, 14),
    strawMat
  );
  straw.position.set(0.05, 0.68, 0);
  straw.rotation.z = -0.22;
  group.add(straw);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Detective Magnifying Glass (แว่นขยายสืบสวนทองเหลือง 3D)
 */
export function createProcedural3DMagnifyingGlass(
  rimHex = 0xd97706,
  glassHex = 0x38bdf8,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: rimHex,
    roughness: 0.18,
    metalness: 0.92,
  });
  const woodHandleMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.46,
    metalness: 0.12,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: glassHex,
    roughness: 0.04,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const magGroup = new THREE.Group();

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.032, 16, 36),
    brassMat
  );
  rim.position.set(0, 0.25, 0);
  rim.castShadow = true;
  magGroup.add(rim);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.228, 0.022, 28),
    lensMat
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 0.25, 0);
  magGroup.add(lens);

  const ferrule = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.048, 0.08, 16),
    brassMat
  );
  ferrule.position.set(0, -0.02, 0);
  magGroup.add(ferrule);

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.05, 0.36, 18),
    woodHandleMat
  );
  handle.position.set(0, -0.23, 0);
  handle.castShadow = true;
  magGroup.add(handle);

  const endCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 14, 14),
    brassMat
  );
  endCap.position.set(0, -0.41, 0);
  magGroup.add(endCap);

  magGroup.rotation.x = -Math.PI * 0.34;
  magGroup.position.set(0, 0.25, 0.04);
  group.add(magGroup);

  group.scale.setScalar(scale);
  return group;
}
