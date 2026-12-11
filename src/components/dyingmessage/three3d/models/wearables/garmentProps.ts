import * as THREE from 'three';
import { Evidence3DSubVariant } from '../propClassifier';
import {
  createPatternFabricTexture,
  FabricPatternType,
} from './fabricPatternTexture';

/**
 * Procedural 3D Shirt / Jacket / Collar / Blazer / Jersey Garment
 */
export function createProcedural3DShirt(
  primaryHex = 0x0284c7,
  accentHex = 0xf8fafc,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'tshirt_short',
  patternType: FabricPatternType = 'solid'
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
