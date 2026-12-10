import * as THREE from 'three';
import { DyingMessageEvidenceCard } from '../../../../data/dyingMessageCards';
import {
  Evidence3DPropDescriptor,
  Evidence3DSubVariant,
  resolveCard3DPropDescriptor,
} from './propClassifier';
import {
  createProcedural3DBeltAccessory,
  createProcedural3DCapHat,
  createProcedural3DGlasses,
  createProcedural3DHairStyle,
  createProcedural3DNecklace,
  createProcedural3DPantsBottoms,
  createProcedural3DPhysiqueFeature,
  createProcedural3DRingEarring,
  createProcedural3DShirt,
  createProcedural3DShoes,
  createProcedural3DWatchBracelet,
} from './evidencePropsWearables';
import {
  createProcedural3DCrowbar,
  createProcedural3DDrinkCup,
  createProcedural3DKeys,
  createProcedural3DMagnifyingGlass,
  createProcedural3DPhoneTablet,
  createProcedural3DSnackStationery,
  createProcedural3DTableSeating,
} from './evidencePropsItems';
import { createBespokeAvatarVibe3DModel } from './evidencePropsAvatarVibe';
import { applyCardBespoke3DDiorama } from './evidenceCardBespokeDiorama';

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

  const leatherMat = new THREE.MeshStandardMaterial({
    color: leatherHex,
    roughness: 0.58,
    metalness: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: claspHex,
    roughness: 0.2,
    metalness: 0.9,
  });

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

  const whiteMat = new THREE.MeshStandardMaterial({
    color: caseHex,
    roughness: 0.2,
    metalness: 0.15,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.5,
  });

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

  const bottleMat = new THREE.MeshStandardMaterial({
    color: bottleHex,
    roughness: 0.25,
    metalness: 0.2,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: capHex,
    roughness: 0.3,
  });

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

/**
 * Procedural 3D Suspect Posture & Body Language Bust (หุ่นจำลองภาษากายและท่านั่ง 3D)
 */
export function createProcedural3DGestureBust(
  bodyHex = 0xf59e0b,
  accentHex = 0xa855f7,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'posture_crossed_arms'
): THREE.Group {
  const group = new THREE.Group();

  const mainMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.35,
    metalness: 0.4,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.2,
    emissive: accentHex,
    emissiveIntensity: 0.28,
  });

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.23, 0.34, 20),
    mainMat
  );
  torso.position.y = 0.18;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), mainMat);
  head.position.y = 0.48;
  head.castShadow = true;
  group.add(head);

  const armGeo = new THREE.CapsuleGeometry(0.048, 0.24, 8, 12);

  if (subVariant === 'posture_crossed_arms') {
    const leftArm = new THREE.Mesh(armGeo, glowMat);
    leftArm.rotation.z = Math.PI / 2 - 0.25;
    leftArm.position.set(0, 0.24, 0.18);
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, glowMat);
    rightArm.rotation.z = -Math.PI / 2 + 0.25;
    rightArm.position.set(0, 0.2, 0.19);
    group.add(rightArm);
  } else if (
    subVariant === 'posture_chin_rest' ||
    subVariant === 'posture_rub_eyes' ||
    subVariant === 'posture_hand_neck'
  ) {
    const arm = new THREE.Mesh(armGeo, glowMat);
    arm.position.set(
      0.14,
      0.34,
      subVariant === 'posture_hand_neck' ? -0.14 : 0.15
    );
    arm.rotation.z = 0.4;
    group.add(arm);
  } else if (subVariant === 'posture_stretch_yawn') {
    const leftArm = new THREE.Mesh(armGeo, glowMat);
    leftArm.position.set(-0.22, 0.46, 0);
    leftArm.rotation.z = 0.45;
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, glowMat);
    rightArm.position.set(0.22, 0.46, 0);
    rightArm.rotation.z = -0.45;
    group.add(rightArm);
  } else if (
    subVariant === 'posture_lean_back' ||
    subVariant === 'posture_lean_forward'
  ) {
    const tilt = subVariant === 'posture_lean_back' ? -0.28 : 0.28;
    torso.rotation.x = tilt;
    head.position.z = subVariant === 'posture_lean_back' ? -0.1 : 0.1;
  } else if (
    subVariant === 'posture_cross_legged' ||
    subVariant === 'posture_feet_flat'
  ) {
    const leg1 = new THREE.Mesh(armGeo, glowMat);
    leg1.position.set(-0.1, 0.12, 0.16);
    leg1.rotation.z = subVariant === 'posture_cross_legged' ? -0.55 : 0;
    group.add(leg1);

    const leg2 = new THREE.Mesh(armGeo, glowMat);
    leg2.position.set(0.1, 0.12, 0.16);
    group.add(leg2);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Hand Action & Gesture Models (มือชี้นิ้ว / ประสานมือ / เคาะโต๊ะ / ปรบมือ 3D)
 */
export function createProcedural3DHandAction(
  handHex = 0x06b6d4,
  accentHex = 0xfbbf24,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'hand_pointing'
): THREE.Group {
  const group = new THREE.Group();

  const handMat = new THREE.MeshStandardMaterial({
    color: handHex,
    roughness: 0.32,
    metalness: 0.35,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.35,
  });

  const palm = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.26, 0.1),
    handMat
  );
  palm.position.y = 0.22;
  group.add(palm);

  if (subVariant === 'hand_pointing' || subVariant === 'hand_finger_tap') {
    const indexFinger = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.038, 0.24, 8, 12),
      glowMat
    );
    indexFinger.position.set(-0.06, 0.45, 0);
    group.add(indexFinger);

    const rippleRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.018, 10, 24),
      glowMat
    );
    rippleRing.rotation.x = Math.PI / 2;
    rippleRing.position.set(-0.06, 0.56, 0);
    group.add(rippleRing);
  } else if (
    subVariant === 'hand_clapping' ||
    subVariant === 'hand_interlocked'
  ) {
    palm.position.x = -0.1;
    const secondPalm = palm.clone();
    secondPalm.material = glowMat;
    secondPalm.position.set(0.1, 0.22, 0.04);
    secondPalm.rotation.y = -0.35;
    group.add(secondPalm);
  } else {
    for (let i = -1.5; i <= 1.5; i += 1) {
      const finger = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.026, 0.16, 8, 10),
        glowMat
      );
      finger.position.set(i * 0.055, 0.42, 0);
      group.add(finger);
    }
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Expression Mask & Gaze Sculpture (หน้ากากอารมณ์ยิ้ม / หน้านิ่ง / สบตาตรง / แก้มแดง 3D)
 */
export function createProcedural3DExpressionMask(
  faceHex = 0xfacc15,
  accentHex = 0xef4444,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'expression_smile'
): THREE.Group {
  const group = new THREE.Group();

  const maskMat = new THREE.MeshPhysicalMaterial({
    color: faceHex,
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 0.85,
  });
  const featureMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.35,
  });

  const maskDisc = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 28, 24),
    maskMat
  );
  maskDisc.scale.set(1, 1.08, 0.55);
  maskDisc.position.y = 0.32;
  group.add(maskDisc);

  const eyeGeo = new THREE.SphereGeometry(0.045, 14, 14);
  const leftEye = new THREE.Mesh(eyeGeo, featureMat);
  leftEye.position.set(
    subVariant === 'expression_shifty_gaze' ? -0.14 : -0.1,
    0.38,
    0.15
  );
  group.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, featureMat);
  rightEye.position.set(
    subVariant === 'expression_shifty_gaze' ? 0.06 : 0.1,
    0.38,
    0.15
  );
  group.add(rightEye);

  if (subVariant === 'expression_poker' || subVariant === 'expression_bite_lip') {
    const flatMouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.035, 0.04),
      featureMat
    );
    flatMouth.position.set(0, 0.22, 0.15);
    group.add(flatMouth);
  } else {
    const smileArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.024, 10, 24, Math.PI),
      featureMat
    );
    smileArc.rotation.z = Math.PI;
    smileArc.position.set(0, 0.26, 0.15);
    group.add(smileArc);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Voice, Role & Decision Timer Props (โทรโข่ง / นาฬิกาทราย / สายฟ้า / มงกุฎ / โล่ / ตาชั่ง 3D)
 */
export function createProcedural3DVoiceTimer(
  primaryHex = 0xf59e0b,
  accentHex = 0x38bdf8,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'voice_megaphone_loud'
): THREE.Group {
  const group = new THREE.Group();

  const mainMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.22,
    metalness: 0.78,
  });
  const subMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.25,
    emissive: accentHex,
    emissiveIntensity: 0.35,
  });

  if (subVariant === 'voice_megaphone_loud') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.48, 24, 1, true),
      mainMat
    );
    cone.rotation.z = -Math.PI / 2;
    cone.position.set(0.05, 0.28, 0);
    group.add(cone);

    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.18, 0.06),
      subMat
    );
    grip.position.set(-0.08, 0.14, 0);
    group.add(grip);
  } else if (subVariant === 'timer_hourglass_slow') {
    const topBulb = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.24, 20),
      subMat
    );
    topBulb.rotation.x = Math.PI;
    topBulb.position.y = 0.4;
    group.add(topBulb);

    const botBulb = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.24, 20),
      mainMat
    );
    botBulb.position.y = 0.16;
    group.add(botBulb);
  } else if (
    subVariant === 'role_crown_leader' ||
    subVariant === 'avatar_crown_host'
  ) {
    const crownBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.22, 0.18, 8),
      mainMat
    );
    crownBase.position.y = 0.2;
    group.add(crownBase);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, 0.16, 8),
        subMat
      );
      spike.position.set(Math.cos(ang) * 0.22, 0.36, Math.sin(ang) * 0.22);
      group.add(spike);
    }
  } else if (subVariant === 'role_shield_defense') {
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.18, 0.08, 6),
      mainMat
    );
    shield.rotation.x = Math.PI / 2;
    shield.position.y = 0.28;
    group.add(shield);

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.12, 0),
      subMat
    );
    core.position.set(0, 0.28, 0.05);
    group.add(core);
  } else {
    const bolt1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.34, 0.08),
      mainMat
    );
    bolt1.position.set(-0.04, 0.36, 0);
    bolt1.rotation.z = -0.38;
    group.add(bolt1);

    const bolt2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.34, 0.08),
      subMat
    );
    bolt2.position.set(0.05, 0.18, 0.02);
    bolt2.rotation.z = -0.38;
    group.add(bolt2);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Avatar & Vibe Emblem Token (โทเคนอวตารและสไตล์ผู้เล่นทั้ง 50 แบบ 3D)
 */
export function createProcedural3DAvatarBadge(
  primaryHex = 0x8b5cf6,
  goldHex = 0xfbbf24,
  scale = 1,
  subVariant: Evidence3DSubVariant = 'avatar_frame_glow'
): THREE.Group {
  const group = new THREE.Group();

  const shieldMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    roughness: 0.22,
    metalness: 0.68,
    clearcoat: 0.85,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: goldHex,
    roughness: 0.16,
    metalness: 0.94,
    emissive: goldHex,
    emissiveIntensity: 0.22,
  });

  if (subVariant === 'avatar_trophy_elo') {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.12, 0.32, 20),
      goldMat
    );
    cup.position.y = 0.36;
    group.add(cup);

    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.14, 0.26),
      shieldMat
    );
    ped.position.y = 0.08;
    group.add(ped);
  } else if (subVariant === 'avatar_robot_cyborg') {
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.34, 0.32),
      shieldMat
    );
    head.position.y = 0.26;
    group.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.09, 0.06),
      goldMat
    );
    visor.position.set(0, 0.29, 0.16);
    group.add(visor);

    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10),
      goldMat
    );
    antenna.position.y = 0.5;
    group.add(antenna);
  } else if (subVariant === 'avatar_dice_cube') {
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.36, 0.36),
      shieldMat
    );
    cube.position.y = 0.28;
    cube.rotation.set(0.45, 0.6, 0.25);
    group.add(cube);

    const pip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), goldMat);
    pip.position.set(0, 0.28, 0.22);
    group.add(pip);
  } else if (subVariant === 'avatar_gamepad_pro') {
    const padBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.22, 0.12),
      shieldMat
    );
    padBody.position.y = 0.26;
    group.add(padBody);

    const stick1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.06, 14),
      goldMat
    );
    stick1.rotation.x = Math.PI / 2;
    stick1.position.set(-0.12, 0.26, 0.08);
    group.add(stick1);

    const stick2 = stick1.clone();
    stick2.position.x = 0.12;
    group.add(stick2);
  } else if (subVariant === 'avatar_nameplate_tag') {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.24, 0.08),
      shieldMat
    );
    plate.position.y = 0.26;
    group.add(plate);

    const borderBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.05, 0.1),
      goldMat
    );
    borderBar.position.y = 0.26;
    group.add(borderBar);
  } else {
    const badgeGroup = new THREE.Group();
    badgeGroup.position.y = 0.28;
    badgeGroup.rotation.x = -Math.PI * 0.14;

    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.23, 0.065, 6),
      shieldMat
    );
    shield.rotation.x = Math.PI / 2;
    shield.castShadow = true;
    badgeGroup.add(shield);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.265, 0.028, 12, 6),
      goldMat
    );
    rim.rotation.z = Math.PI / 6;
    badgeGroup.add(rim);

    const coreGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      goldMat
    );
    coreGem.scale.set(1, 1, 0.65);
    coreGem.position.set(0, 0, 0.055);
    badgeGroup.add(coreGem);

    if (subVariant === 'avatar_cat_ears' || subVariant === 'avatar_villain_horn') {
      const earGeo = new THREE.ConeGeometry(0.09, 0.18, 12);
      const leftEar = new THREE.Mesh(earGeo, goldMat);
      leftEar.position.set(-0.16, 0.26, 0);
      leftEar.rotation.z = 0.35;
      badgeGroup.add(leftEar);

      const rightEar = new THREE.Mesh(earGeo, goldMat);
      rightEar.position.set(0.16, 0.26, 0);
      rightEar.rotation.z = -0.35;
      badgeGroup.add(rightEar);
    }

    group.add(badgeGroup);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Creates a floating 3D Holographic Card Emblem Medallion bearing the card's emoji & ID accent
 * so every single one of the 200 cards has an unmistakable per-card 3D signature.
 */
function createCardEmblemMedallion(
  descriptor: Evidence3DPropDescriptor
): THREE.Mesh {
  let tex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const pColor = `#${descriptor.primaryColorHex.toString(16).padStart(6, '0')}`;
      const aColor = `#${descriptor.accentColorHex.toString(16).padStart(6, '0')}`;

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(64, 64, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = aColor;
      ctx.lineWidth = 8;
      ctx.stroke();

      ctx.strokeStyle = pColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(64, 64, 48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '56px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(descriptor.emblemEmoji || '🔍', 64, 66);

      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
    }
  }

  const discMat = new THREE.MeshStandardMaterial({
    ...(tex ? { map: tex } : { color: descriptor.primaryColorHex }),
    roughness: 0.22,
    metalness: 0.35,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: descriptor.accentColorHex,
    roughness: 0.2,
    metalness: 0.85,
  });

  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.024, 24),
    [rimMat, discMat, discMat]
  );
  coin.rotation.x = Math.PI / 2;
  coin.position.set(0.32, 0.44, 0.16);
  coin.rotation.y = -0.35;
  return coin;
}

/**
 * Master Factory: Builds the 3D prop model corresponding to any of the 200 Dying Message cards.
 */
export function create3DPropForEvidenceCard(
  card: DyingMessageEvidenceCard,
  scale = 1
): { group: THREE.Group; descriptor: Evidence3DPropDescriptor } {
  const descriptor = resolveCard3DPropDescriptor(card);
  let group: THREE.Group;

  if (card.category === 'avatar_vibe' || card.id.startsWith('ava_')) {
    group = createBespokeAvatarVibe3DModel(
      card.id,
      descriptor.primaryColorHex,
      descriptor.accentColorHex,
      scale
    );
  } else {
    switch (descriptor.archetype) {
      case 'crowbar':
        group = createProcedural3DCrowbar(scale);
        break;
      case 'necklace':
        group = createProcedural3DNecklace(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale
        );
        break;
      case 'shirt':
        group = createProcedural3DShirt(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant,
          descriptor.patternType
        );
        break;
      case 'pants_bottoms':
        group = createProcedural3DPantsBottoms(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'glasses':
        group = createProcedural3DGlasses(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'cap_hat':
        group = createProcedural3DCapHat(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale
        );
        break;
      case 'hair_style':
        group = createProcedural3DHairStyle(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'watch_bracelet':
        group = createProcedural3DWatchBracelet(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'ring_earring':
        group = createProcedural3DRingEarring(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'shoes':
        group = createProcedural3DShoes(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'belt_accessory':
        group = createProcedural3DBeltAccessory(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'physique_feature':
        group = createProcedural3DPhysiqueFeature(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'keys':
        group = createProcedural3DKeys(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'phone_tablet':
        group = createProcedural3DPhoneTablet(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'drink_cup':
        group = createProcedural3DDrinkCup(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'table_seating':
        group = createProcedural3DTableSeating(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'snack_stationery':
        group = createProcedural3DSnackStationery(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'bag_wallet':
        group = createProcedural3DBagWallet(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'earphones':
        group = createProcedural3DEarphones(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'mask_grooming':
        group = createProcedural3DMaskGrooming(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'magnifying_glass':
        group = createProcedural3DMagnifyingGlass(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale
        );
        break;
      case 'posture_bust':
        group = createProcedural3DGestureBust(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'hand_action':
        group = createProcedural3DHandAction(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'expression_mask':
        group = createProcedural3DExpressionMask(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      case 'voice_timer':
        group = createProcedural3DVoiceTimer(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
      default:
        group = createProcedural3DAvatarBadge(
          descriptor.primaryColorHex,
          descriptor.accentColorHex,
          scale,
          descriptor.subVariant
        );
        break;
    }

    applyCardBespoke3DDiorama(group, descriptor);
  }

  const medallion = createCardEmblemMedallion(descriptor);
  if (medallion) {
    group.add(medallion);
  }

  group.userData = {
    cardId: descriptor.cardId,
    archetype: descriptor.archetype,
    subVariant: descriptor.subVariant,
    labelTh: descriptor.labelTh,
  };

  return { group, descriptor };
}
