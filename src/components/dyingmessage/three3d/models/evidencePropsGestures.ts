import * as THREE from 'three';
import { Evidence3DSubVariant } from './propClassifier';
import {
  createPropClearcoatMat,
  createPropEmissiveMat,
  createPropStandardMat,
} from './evidencePropsMaterialHelpers';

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

  const mainMat = createPropStandardMat(bodyHex, 0.35, 0.4);
  const glowMat = createPropEmissiveMat(accentHex, 0.28, 0.2);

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

  const handMat = createPropStandardMat(handHex, 0.32, 0.35);
  const glowMat = createPropEmissiveMat(accentHex, 0.35);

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

  const maskMat = createPropClearcoatMat(faceHex, 0.22, 0.25, 0.85);
  const featureMat = createPropEmissiveMat(accentHex, 0.35);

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
