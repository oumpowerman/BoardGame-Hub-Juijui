import * as THREE from 'three';

export type AuthCharacterId = 'mouse' | 'dwarf' | 'dice';

export type AuthCharacterPose =
  | 'walking'
  | 'typing_name'
  | 'covering_eyes'
  | 'turning_away'
  | 'startled'
  | 'celebrating';

export type AuthRimMood = 'pastel' | 'focus' | 'error' | 'success';

export interface AuthCharacterMeta {
  id: AuthCharacterId;
  thaiName: string;
  gameTitle: string;
  badgeTone: string;
  accentHex: string;
}

export const AUTH_CHARACTER_CATALOG: Record<
  AuthCharacterId,
  AuthCharacterMeta
> = {
  mouse: {
    id: 'mouse',
    thaiName: 'น้องหนูจอมโจรชีส',
    gameTitle: 'Cheese Thief',
    badgeTone: 'bg-[#FFF3E4] text-amber-900 border-[#F7D7B5]',
    accentHex: '#F59E0B',
  },
  dwarf: {
    id: 'dwarf',
    thaiName: 'คนแคระนักขุดทอง',
    gameTitle: 'Saboteur',
    badgeTone: 'bg-[#E6F9F1] text-emerald-900 border-[#B6E9D3]',
    accentHex: '#10B981',
  },
  dice: {
    id: 'dice',
    thaiName: 'ลูกเต๋าคู่หูพาสเทล',
    gameTitle: 'Tabletop Mascot',
    badgeTone: 'bg-[#F3EEFF] text-violet-900 border-[#D9C8FF]',
    accentHex: '#8B5CF6',
  },
};

export const AUTH_CHARACTER_ORDER: AuthCharacterId[] = [
  'mouse',
  'dwarf',
  'dice',
];

export interface ArticulatedCharacterRig {
  id: AuthCharacterId;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftEyeMesh: THREE.Mesh;
  rightEyeMesh: THREE.Mesh;
  propGroup: THREE.Group;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
    grad.addColorStop(0, 'rgba(71, 45, 24, 0.36)');
    grad.addColorStop(0.55, 'rgba(71, 45, 24, 0.16)');
    grad.addColorStop(1, 'rgba(71, 45, 24, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRimContactShadow(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(1.18, 0.62);
  const mat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  return mesh;
}

/**
 * 1. Cheese Thief Mouse (10-part composite PBR miniature with thief mask, ears, tail, and cheese wedge)
 */
export function buildMouseCharacterRig(): ArticulatedCharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = -0.025;
  root.add(bodyGroup);

  const furMat = new THREE.MeshStandardMaterial({
    color: 0xf6efe6,
    roughness: 0.72,
    metalness: 0.05,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xfde2d8,
    roughness: 0.78,
    metalness: 0.02,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    roughness: 0.6,
    metalness: 0.05,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.52,
    metalness: 0.12,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.18,
    metalness: 0.25,
  });
  const cheeseMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.38,
    metalness: 0.12,
  });

  // Legs
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.18, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.18, 0);

  const footGeo = new THREE.CapsuleGeometry(0.075, 0.11, 6, 12);
  const leftFoot = new THREE.Mesh(footGeo, earInnerMat);
  leftFoot.position.set(0, -0.08, 0.03);
  leftFoot.rotation.x = Math.PI / 2;
  leftLegPivot.add(leftFoot);

  const rightFoot = new THREE.Mesh(footGeo, earInnerMat);
  rightFoot.position.set(0, -0.08, 0.03);
  rightFoot.rotation.x = Math.PI / 2;
  rightLegPivot.add(rightFoot);

  bodyGroup.add(leftLegPivot, rightLegPivot);

  // Torso
  const torsoMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 20, 18),
    furMat
  );
  torsoMesh.scale.set(1, 1.12, 0.92);
  torsoMesh.position.set(0, 0.39, 0);
  bodyGroup.add(torsoMesh);

  const bellyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 16, 14),
    bellyMat
  );
  bellyMesh.scale.set(0.95, 1.05, 0.55);
  bellyMesh.position.set(0, 0.38, 0.18);
  bodyGroup.add(bellyMesh);

  // Pastel coral scarf / cape collar
  const scarfMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.048, 10, 24),
    capeMat
  );
  scarfMesh.rotation.x = Math.PI / 2;
  scarfMesh.position.set(0, 0.59, 0.01);
  bodyGroup.add(scarfMesh);

  // Curled tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.25, -0.24),
    new THREE.Vector3(0.14, 0.33, -0.38),
    new THREE.Vector3(0.24, 0.48, -0.32),
  ]);
  const tailMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tailCurve, 14, 0.032, 8, false),
    earInnerMat
  );
  bodyGroup.add(tailMesh);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.76, 0.02);
  bodyGroup.add(headGroup);

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 22, 18),
    furMat
  );
  headMesh.scale.set(1.06, 0.96, 1.02);
  headGroup.add(headMesh);

  // Big pastel mouse ears
  const earGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20);
  const innerEarGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.058, 18);

  const leftEar = new THREE.Group();
  leftEar.position.set(-0.23, 0.2, -0.02);
  leftEar.rotation.z = 0.35;
  leftEar.rotation.x = Math.PI / 2;
  leftEar.add(
    new THREE.Mesh(earGeo, furMat),
    new THREE.Mesh(innerEarGeo, earInnerMat)
  );

  const rightEar = new THREE.Group();
  rightEar.position.set(0.23, 0.2, -0.02);
  rightEar.rotation.z = -0.35;
  rightEar.rotation.x = Math.PI / 2;
  rightEar.add(
    new THREE.Mesh(earGeo, furMat),
    new THREE.Mesh(innerEarGeo, earInnerMat)
  );
  headGroup.add(leftEar, rightEar);

  // Nose & eyes
  const noseMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 12, 12),
    capeMat
  );
  noseMesh.position.set(0, -0.01, 0.27);
  headGroup.add(noseMesh);

  const eyeGeo = new THREE.SphereGeometry(0.042, 12, 12);
  const leftEyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
  leftEyeMesh.position.set(-0.1, 0.05, 0.24);
  const rightEyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
  rightEyeMesh.position.set(0.1, 0.05, 0.24);
  headGroup.add(leftEyeMesh, rightEyeMesh);

  // Mini cheese crown / beret on head
  const propGroup = new THREE.Group();
  const cheeseGeo = new THREE.CylinderGeometry(
    0.13,
    0.15,
    0.09,
    3,
    1,
    false,
    0,
    Math.PI * 1.6
  );
  const cheeseHat = new THREE.Mesh(cheeseGeo, cheeseMat);
  cheeseHat.position.set(0.02, 0.26, 0.02);
  cheeseHat.rotation.y = 0.4;
  propGroup.add(cheeseHat);
  headGroup.add(propGroup);

  // Articulated Arms (positioned so they can swing during walk OR reach up to cover eyes)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.27, 0.54, 0.06);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.27, 0.54, 0.06);

  const armGeo = new THREE.CapsuleGeometry(0.062, 0.18, 6, 10);
  const leftArmMesh = new THREE.Mesh(armGeo, furMat);
  leftArmMesh.position.set(0, -0.1, 0.04);
  const leftPawMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 12, 12),
    earInnerMat
  );
  leftPawMesh.position.set(0, -0.21, 0.06);
  leftArmPivot.add(leftArmMesh, leftPawMesh);

  const rightArmMesh = new THREE.Mesh(armGeo, furMat);
  rightArmMesh.position.set(0, -0.1, 0.04);
  const rightPawMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 12, 12),
    earInnerMat
  );
  rightPawMesh.position.set(0, -0.21, 0.06);
  rightArmPivot.add(rightArmMesh, rightPawMesh);

  bodyGroup.add(leftArmPivot, rightArmPivot);

  return {
    id: 'mouse',
    root,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    leftEyeMesh,
    rightEyeMesh,
    propGroup,
  };
}

/**
 * 2. Saboteur Miner Dwarf (11-part composite PBR miniature with golden helmet, headlamp, beard, tunic, and pickaxe)
 */
export function buildDwarfCharacterRig(): ArticulatedCharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = -0.02;
  root.add(bodyGroup);

  const tunicMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    roughness: 0.62,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.75,
    metalness: 0.1,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfde2d8,
    roughness: 0.65,
    metalness: 0.04,
  });
  const beardMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.82,
    metalness: 0.04,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.72,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.3,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.2,
    metalness: 0.2,
  });

  // Legs
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.18, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.18, 0);

  const bootGeo = new THREE.BoxGeometry(0.14, 0.14, 0.2);
  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  leftBoot.position.set(0, -0.09, 0.02);
  leftLegPivot.add(leftBoot);

  const rightBoot = new THREE.Mesh(bootGeo, bootMat);
  rightBoot.position.set(0, -0.09, 0.02);
  rightLegPivot.add(rightBoot);
  bodyGroup.add(leftLegPivot, rightLegPivot);

  // Tunic body & belt
  const torsoMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.38, 18),
    tunicMat
  );
  torsoMesh.position.set(0, 0.39, 0);
  bodyGroup.add(torsoMesh);

  const beltMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.275, 0.275, 0.07, 18),
    bootMat
  );
  beltMesh.position.set(0, 0.3, 0);
  bodyGroup.add(beltMesh);

  const buckleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.09, 0.05),
    helmetMat
  );
  buckleMesh.position.set(0, 0.3, 0.26);
  bodyGroup.add(buckleMesh);

  // Mini pickaxe strapped diagonally across the Dwarf's back (visible when turning away!)
  const pickaxeGroup = new THREE.Group();
  pickaxeGroup.position.set(0, 0.42, -0.27);
  pickaxeGroup.rotation.z = -0.65;
  const pickHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.42, 8),
    bootMat
  );
  const pickHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.055, 0.055),
    helmetMat
  );
  pickHead.position.set(0, 0.17, 0);
  pickaxeGroup.add(pickHandle, pickHead);
  bodyGroup.add(pickaxeGroup);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.73, 0);
  bodyGroup.add(headGroup);

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 20, 16),
    skinMat
  );
  headGroup.add(headMesh);

  // Fluffy dwarf beard
  const beardMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.3, 14),
    beardMat
  );
  beardMesh.rotation.x = Math.PI;
  beardMesh.position.set(0, -0.14, 0.14);
  headGroup.add(beardMesh);

  // Round dwarf nose & eyes
  const noseMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.058, 12, 12),
    skinMat
  );
  noseMesh.position.set(0, 0.0, 0.24);
  headGroup.add(noseMesh);

  const eyeGeo = new THREE.SphereGeometry(0.038, 12, 12);
  const leftEyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
  leftEyeMesh.position.set(-0.09, 0.06, 0.22);
  const rightEyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
  rightEyeMesh.position.set(0.09, 0.06, 0.22);
  headGroup.add(leftEyeMesh, rightEyeMesh);

  // Miner Golden Helmet + Glowing Headlamp
  const propGroup = new THREE.Group();
  const domeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.255, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  domeMesh.position.set(0, 0.06, 0);
  const brimMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.245, 0.035, 10, 24),
    helmetMat
  );
  brimMesh.rotation.x = Math.PI / 2;
  brimMesh.position.set(0, 0.08, 0);

  const lampRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16),
    helmetMat
  );
  lampRing.rotation.x = Math.PI / 2;
  lampRing.position.set(0, 0.18, 0.23);

  const lampLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.056, 12, 12),
    lampMat
  );
  lampLens.position.set(0, 0.18, 0.26);

  propGroup.add(domeMesh, brimMesh, lampRing, lampLens);
  headGroup.add(propGroup);

  // Arms
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.28, 0.53, 0.05);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.28, 0.53, 0.05);

  const sleeveGeo = new THREE.CapsuleGeometry(0.068, 0.16, 6, 10);
  const leftSleeve = new THREE.Mesh(sleeveGeo, tunicMat);
  leftSleeve.position.set(0, -0.09, 0.03);
  const leftHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 12),
    skinMat
  );
  leftHand.position.set(0, -0.2, 0.05);
  leftArmPivot.add(leftSleeve, leftHand);

  const rightSleeve = new THREE.Mesh(sleeveGeo, tunicMat);
  rightSleeve.position.set(0, -0.09, 0.03);
  const rightHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 12),
    skinMat
  );
  rightHand.position.set(0, -0.2, 0.05);
  rightArmPivot.add(rightSleeve, rightHand);

  bodyGroup.add(leftArmPivot, rightArmPivot);

  return {
    id: 'dwarf',
    root,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    leftEyeMesh,
    rightEyeMesh,
    propGroup,
  };
}

/**
 * 3. Pastel Dice Companion Mascot (9-part composite PBR miniature with pastel lavender-cream cube head, gold crown, pips, and bouncy limbs)
 */
export function buildDiceCharacterRig(): ArticulatedCharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = -0.035;
  root.add(bodyGroup);

  const cubeMat = new THREE.MeshStandardMaterial({
    color: 0xf5f0ff,
    roughness: 0.35,
    metalness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xc4b5fd,
    roughness: 0.45,
    metalness: 0.15,
  });
  const limbMat = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    roughness: 0.5,
    metalness: 0.08,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.78,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b4b,
    roughness: 0.18,
    metalness: 0.25,
  });

  // Legs
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.2, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.2, 0);

  const shoeGeo = new THREE.CapsuleGeometry(0.075, 0.11, 6, 12);
  const leftShoe = new THREE.Mesh(shoeGeo, limbMat);
  leftShoe.position.set(0, -0.09, 0.03);
  leftShoe.rotation.x = Math.PI / 2;
  leftLegPivot.add(leftShoe);

  const rightShoe = new THREE.Mesh(shoeGeo, limbMat);
  rightShoe.position.set(0, -0.09, 0.03);
  rightShoe.rotation.x = Math.PI / 2;
  rightLegPivot.add(rightShoe);
  bodyGroup.add(leftLegPivot, rightLegPivot);

  // Lower cushion pedestal
  const baseBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, 0.22, 16),
    trimMat
  );
  baseBody.position.set(0, 0.3, 0);
  bodyGroup.add(baseBody);

  // Cube Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.66, 0);
  bodyGroup.add(headGroup);

  const cubeCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.46, 0.46),
    cubeMat
  );
  headGroup.add(cubeCore);

  // Pastel lavender frame bevel border on front face
  const frontFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.48, 0.42),
    trimMat
  );
  headGroup.add(frontFrame);

  // Expressive eyes & rosy cheeks on front face
  const eyeGeo = new THREE.SphereGeometry(0.044, 12, 12);
  const leftEyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
  leftEyeMesh.position.set(-0.11, 0.04, 0.24);
  const rightEyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
  rightEyeMesh.position.set(0.11, 0.04, 0.24);

  const cheekGeo = new THREE.SphereGeometry(0.036, 10, 10);
  const leftCheek = new THREE.Mesh(cheekGeo, limbMat);
  leftCheek.position.set(-0.16, -0.05, 0.235);
  const rightCheek = new THREE.Mesh(cheekGeo, limbMat);
  rightCheek.position.set(0.16, -0.05, 0.235);

  // Side dice pips
  const pipGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12);
  const topPip = new THREE.Mesh(pipGeo, limbMat);
  topPip.position.set(0, 0.24, 0);
  const leftPip1 = new THREE.Mesh(pipGeo, trimMat);
  leftPip1.rotation.z = Math.PI / 2;
  leftPip1.position.set(-0.245, 0.09, -0.08);
  const leftPip2 = new THREE.Mesh(pipGeo, trimMat);
  leftPip2.rotation.z = Math.PI / 2;
  leftPip2.position.set(-0.245, -0.09, 0.08);

  // Back-face dice pips (3 diagonal pips visible when turning away!)
  const backPip1 = new THREE.Mesh(pipGeo, limbMat);
  backPip1.rotation.x = Math.PI / 2;
  backPip1.position.set(-0.1, 0.1, -0.245);
  const backPip2 = new THREE.Mesh(pipGeo, limbMat);
  backPip2.rotation.x = Math.PI / 2;
  backPip2.position.set(0, 0, -0.245);
  const backPip3 = new THREE.Mesh(pipGeo, limbMat);
  backPip3.rotation.x = Math.PI / 2;
  backPip3.position.set(0.1, -0.1, -0.245);

  headGroup.add(
    leftEyeMesh,
    rightEyeMesh,
    leftCheek,
    rightCheek,
    topPip,
    leftPip1,
    leftPip2,
    backPip1,
    backPip2,
    backPip3
  );

  // Golden Mini Crown prop on top of the dice
  const propGroup = new THREE.Group();
  const crownBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.11, 0.1, 6),
    crownMat
  );
  crownBase.position.set(0, 0.29, 0);
  propGroup.add(crownBase);
  headGroup.add(propGroup);

  // Arms
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.27, 0.56, 0.06);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.27, 0.56, 0.06);

  const armGeo = new THREE.CapsuleGeometry(0.058, 0.17, 6, 10);
  const leftArm = new THREE.Mesh(armGeo, trimMat);
  leftArm.position.set(0, -0.09, 0.04);
  const leftMitten = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 12, 12),
    limbMat
  );
  leftMitten.position.set(0, -0.2, 0.06);
  leftArmPivot.add(leftArm, leftMitten);

  const rightArm = new THREE.Mesh(armGeo, trimMat);
  rightArm.position.set(0, -0.09, 0.04);
  const rightMitten = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 12, 12),
    limbMat
  );
  rightMitten.position.set(0, -0.2, 0.06);
  rightArmPivot.add(rightArm, rightMitten);

  bodyGroup.add(leftArmPivot, rightArmPivot);

  return {
    id: 'dice',
    root,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    leftEyeMesh,
    rightEyeMesh,
    propGroup,
  };
}
