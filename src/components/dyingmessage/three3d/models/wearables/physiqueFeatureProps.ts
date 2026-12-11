import * as THREE from 'three';
import { Evidence3DSubVariant } from '../propClassifier';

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
      new THREE.SphereGeometry(
        0.23,
        20,
        16,
        0,
        Math.PI,
        Math.PI * 0.45,
        Math.PI * 0.55
      ),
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
