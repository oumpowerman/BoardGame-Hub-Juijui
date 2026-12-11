import * as THREE from 'three';
import { Evidence3DSubVariant } from '../propClassifier';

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
