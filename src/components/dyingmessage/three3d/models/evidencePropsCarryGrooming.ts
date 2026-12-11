import * as THREE from 'three';
import { Evidence3DSubVariant } from './propClassifier';
import {
  createPropEmissiveMat,
  createPropStandardMat,
} from './evidencePropsMaterialHelpers';

/**
 * Procedural 3D Bag / Backpack / Canvas Tote / Crossbody Sling / Leather Wallet
 */
export function createProcedural3DBagWallet(
  leatherHex = 0x7c2d12,
  claspHex = 0xfbbf24,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'wallet_leather'
): THREE.Group {
  const group = new THREE.Group();

  const leatherMat = createPropStandardMat(leatherHex, 0.58, 0.15);
  const goldMat = createPropStandardMat(claspHex, 0.2, 0.9);

  if (subVariant === 'bag_backpack') {
    const packBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 0.24, 12, 20),
      leatherMat
    );
    packBody.scale.set(1.1, 1, 0.72);
    packBody.position.y = 0.28;
    group.add(packBody);

    const frontPocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.22, 0.12),
      goldMat
    );
    frontPocket.position.set(0, 0.19, 0.14);
    group.add(frontPocket);
  } else if (subVariant === 'bag_canvas_tote') {
    const toteBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.44, 0.14),
      leatherMat
    );
    toteBody.position.y = 0.22;
    group.add(toteBody);

    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.022, 10, 24, Math.PI),
      goldMat
    );
    strap.position.set(0, 0.44, 0);
    group.add(strap);
  } else if (subVariant === 'bag_crossbody_sling') {
    const slingBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.14, 0.28, 10, 18),
      leatherMat
    );
    slingBody.rotation.z = 0.55;
    slingBody.position.y = 0.26;
    group.add(slingBody);

    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.022, 10, 28),
      goldMat
    );
    strap.rotation.z = 0.55;
    strap.position.y = 0.26;
    group.add(strap);
  } else {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.34, 0.16),
      leatherMat
    );
    body.position.y = 0.18;
    body.castShadow = true;
    group.add(body);

    const clasp = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.08, 0.04),
      goldMat
    );
    clasp.position.set(0, 0.22, 0.09);
    group.add(clasp);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Wireless Earbuds Case & Wired Headset
 */
export function createProcedural3DEarphones(
  caseHex = 0xf8fafc,
  accentHex = 0x38bdf8,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'earbuds_wireless_case'
): THREE.Group {
  const group = new THREE.Group();

  const whiteMat = createPropStandardMat(caseHex, 0.2, 0.15);
  const ledMat = createPropEmissiveMat(accentHex, 0.5);

  if (subVariant === 'earphones_wired') {
    const headband = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.028, 12, 28, Math.PI),
      ledMat
    );
    headband.position.y = 0.28;
    group.add(headband);

    const cupGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 18);
    cupGeo.rotateZ(Math.PI / 2);
    const leftCup = new THREE.Mesh(cupGeo, whiteMat);
    leftCup.position.set(-0.24, 0.24, 0);
    group.add(leftCup);

    const rightCup = leftCup.clone();
    rightCup.position.x = 0.24;
    group.add(rightCup);
  } else {
    const chargingCase = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 0.16, 10, 20),
      whiteMat
    );
    chargingCase.position.set(-0.14, 0.24, 0);
    chargingCase.castShadow = true;
    group.add(chargingCase);

    const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), ledMat);
    led.position.set(-0.14, 0.24, 0.18);
    group.add(led);

    const budHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 14),
      whiteMat
    );
    budHead.position.set(0.2, 0.34, 0.06);
    group.add(budHead);

    const budStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.22, 12),
      whiteMat
    );
    budStem.position.set(0.2, 0.22, 0.06);
    group.add(budStem);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Sanitizer Spray, Inhaler Yadom, Tissue Pack, Handheld Fan, Glasses Case & Cloth
 */
export function createProcedural3DMaskGrooming(
  bottleHex = 0x10b981,
  capHex = 0xf8fafc,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'groom_sanitizer_spray'
): THREE.Group {
  const group = new THREE.Group();

  const bottleMat = createPropStandardMat(bottleHex, 0.25, 0.2);
  const capMat = createPropStandardMat(capHex, 0.3);

  if (subVariant === 'groom_handheld_fan') {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.28, 16),
      bottleMat
    );
    handle.position.y = 0.14;
    group.add(handle);

    const cage = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.025, 12, 28),
      bottleMat
    );
    cage.position.y = 0.44;
    group.add(cage);

    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.15, 0.015),
        capMat
      );
      blade.position.y = 0.44;
      blade.rotation.z = (i * Math.PI * 2) / 3;
      group.add(blade);
    }
  } else if (subVariant === 'groom_tissue_pack') {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.18, 0.28),
      capMat
    );
    pack.position.y = 0.1;
    group.add(pack);

    const sheet = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.24, 5),
      bottleMat
    );
    sheet.position.y = 0.26;
    group.add(sheet);
  } else if (
    subVariant === 'groom_glasses_case' ||
    subVariant === 'groom_cleaning_cloth'
  ) {
    const caseBox = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 0.36, 10, 18),
      bottleMat
    );
    caseBox.rotation.z = Math.PI / 2;
    caseBox.position.y = 0.16;
    group.add(caseBox);

    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.02, 0.32),
      capMat
    );
    cloth.position.set(0.06, 0.04, 0.12);
    cloth.rotation.y = 0.35;
    group.add(cloth);
  } else if (subVariant === 'groom_yadom_lipbalm') {
    const tube1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.36, 18),
      bottleMat
    );
    tube1.position.set(-0.1, 0.18, 0);
    group.add(tube1);

    const tube2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.28, 18),
      capMat
    );
    tube2.position.set(0.12, 0.14, 0.06);
    group.add(tube2);
  } else {
    const cylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.44, 20),
      bottleMat
    );
    cylinder.position.y = 0.22;
    cylinder.castShadow = true;
    group.add(cylinder);

    const sprayHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.16),
      capMat
    );
    sprayHead.position.set(0, 0.5, 0.02);
    group.add(sprayHead);
  }

  group.scale.setScalar(scale);
  return group;
}
