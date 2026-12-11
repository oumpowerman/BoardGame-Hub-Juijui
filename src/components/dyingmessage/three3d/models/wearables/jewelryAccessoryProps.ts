import * as THREE from 'three';
import { Evidence3DSubVariant } from '../propClassifier';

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
