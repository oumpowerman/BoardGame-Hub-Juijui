import * as THREE from 'three';
import { DyingMessageEvidenceCard } from '../../../../data/dyingMessageCards';
import {
  Evidence3DPropDescriptor,
  resolveCard3DPropDescriptor,
} from './propClassifier';
import {
  createProcedural3DCapHat,
  createProcedural3DGlasses,
  createProcedural3DNecklace,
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
} from './evidencePropsItems';

/**
 * Procedural 3D Bag / Briefcase / Wallet (กระเป๋าพกพา 3D)
 */
export function createProcedural3DBagWallet(
  leatherHex = 0x7c2d12,
  claspHex = 0xfbbf24,
  scale = 1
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

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.38, 0.18),
    leatherMat
  );
  body.position.y = 0.19;
  body.castShadow = true;
  group.add(body);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.025, 10, 24, Math.PI),
    leatherMat
  );
  handle.position.set(0, 0.38, 0);
  group.add(handle);

  const clasp1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.08, 0.04),
    goldMat
  );
  clasp1.position.set(-0.14, 0.25, 0.095);
  group.add(clasp1);

  const clasp2 = clasp1.clone();
  clasp2.position.x = 0.14;
  group.add(clasp2);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Wireless Earphones & Charging Case (หูฟังไร้สาย 3D)
 */
export function createProcedural3DEarphones(
  caseHex = 0xf8fafc,
  accentHex = 0x38bdf8,
  scale = 1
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
    emissiveIntensity: 0.6,
  });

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

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Sanitizer Spray / Inhaler Tube (ขวดสเปรย์ & ยาดม 3D)
 */
export function createProcedural3DMaskGrooming(
  bottleHex = 0x10b981,
  capHex = 0xf8fafc,
  scale = 1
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

  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.44, 20),
    bottleMat
  );
  cylinder.position.y = 0.22;
  cylinder.castShadow = true;
  group.add(cylinder);

  const nozzleNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 0.1, 16),
    capMat
  );
  nozzleNeck.position.y = 0.48;
  group.add(nozzleNeck);

  const sprayHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.09, 0.16),
    capMat
  );
  sprayHead.position.set(0, 0.56, 0.03);
  group.add(sprayHead);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Suspect Gesture Bust / Pointing Figurine (หุ่นจำลองภาษากาย 3D)
 */
export function createProcedural3DGestureBust(
  bodyHex = 0xf59e0b,
  accentHex = 0xa855f7,
  scale = 1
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
    emissiveIntensity: 0.25,
  });

  const shoulders = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, 0.32, 20),
    mainMat
  );
  shoulders.position.y = 0.16;
  shoulders.castShadow = true;
  group.add(shoulders);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 20), mainMat);
  head.position.y = 0.47;
  head.castShadow = true;
  group.add(head);

  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.02, 10, 28),
    glowMat
  );
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.y = 0.48;
  group.add(haloRing);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Avatar Star Emblem Badge (ตราสัญลักษณ์อวตาร 3D)
 */
export function createProcedural3DAvatarBadge(
  primaryHex = 0x8b5cf6,
  goldHex = 0xfbbf24,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const shieldMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    roughness: 0.22,
    metalness: 0.68,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: goldHex,
    roughness: 0.16,
    metalness: 0.94,
  });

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

  group.add(badgeGroup);
  group.scale.setScalar(scale);
  return group;
}

/**
 * Master Factory: Builds the 3D prop model corresponding to any Dying Message card.
 */
export function create3DPropForEvidenceCard(
  card: DyingMessageEvidenceCard,
  scale = 1
): { group: THREE.Group; descriptor: Evidence3DPropDescriptor } {
  const descriptor = resolveCard3DPropDescriptor(card);
  let group: THREE.Group;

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
        scale
      );
      break;
    case 'glasses':
      group = createProcedural3DGlasses(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'keys':
      group = createProcedural3DKeys(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'phone_tablet':
      group = createProcedural3DPhoneTablet(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'drink_cup':
      group = createProcedural3DDrinkCup(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'cap_hat':
      group = createProcedural3DCapHat(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'watch_bracelet':
      group = createProcedural3DWatchBracelet(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'ring_earring':
      group = createProcedural3DRingEarring(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'shoes':
      group = createProcedural3DShoes(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'bag_wallet':
      group = createProcedural3DBagWallet(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'earphones':
      group = createProcedural3DEarphones(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'mask_grooming':
      group = createProcedural3DMaskGrooming(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'magnifying_glass':
      group = createProcedural3DMagnifyingGlass(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    case 'gesture_hand':
      group = createProcedural3DGestureBust(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
    default:
      group = createProcedural3DAvatarBadge(
        descriptor.primaryColorHex,
        descriptor.accentColorHex,
        scale
      );
      break;
  }

  return { group, descriptor };
}
