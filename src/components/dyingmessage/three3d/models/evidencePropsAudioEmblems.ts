import * as THREE from 'three';
import { Evidence3DSubVariant } from './propClassifier';
import {
  createPropClearcoatMat,
  createPropEmissiveMat,
  createPropStandardMat,
} from './evidencePropsMaterialHelpers';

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

  const mainMat = createPropStandardMat(primaryHex, 0.22, 0.78);
  const subMat = createPropEmissiveMat(accentHex, 0.35, 0.25);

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

  const shieldMat = createPropClearcoatMat(primaryHex, 0.22, 0.68, 0.85);
  const goldMat = createPropEmissiveMat(goldHex, 0.22, 0.16, 0.94);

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
