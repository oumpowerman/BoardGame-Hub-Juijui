import * as THREE from 'three';

export const MOUSE_FIGURINE_PALETTE = [
  '#E07A5F', // warm terracotta clay
  '#5E8C61', // sage boardgame wood
  '#4F7CAC', // denim slate blue
  '#D49A6A', // honey biscuit
  '#9C6B98', // plum berry clay
  '#3D8B8B', // teal ceramic
  '#C85A53', // cozy crimson wood
  '#7A8B5C', // olive moss clay
];

export function getMouseColorForPlayer(playerId: string, index: number): string {
  let hash = index * 31;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) >>> 0;
  }
  return MOUSE_FIGURINE_PALETTE[hash % MOUSE_FIGURINE_PALETTE.length];
}

export interface MouseFigurineHandle {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  leftPaw: THREE.Mesh;
  rightPaw: THREE.Mesh;
  awakeEyes: THREE.Group;
  sleepyEyes: THREE.Group;
}

/**
 * Cute 12-part wooden/clay tabletop boardgame mouse figurine
 */
export function createCuteMouseFigurine(options?: {
  bodyColor?: string;
  isBandit?: boolean;
  sleeping?: boolean;
  scale?: number;
}): MouseFigurineHandle {
  const group = new THREE.Group();
  const bodyColor = options?.bodyColor || '#D98A6C';

  // Handcrafted wooden meeple plinth base
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.5, 0.1, 24),
    new THREE.MeshStandardMaterial({
      color: 0x7c4c28,
      roughness: 0.5,
      metalness: 0.06,
    })
  );
  plinth.position.y = 0.05;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.1;
  group.add(bodyGroup);

  const clayMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bodyColor),
    roughness: 0.62,
    metalness: 0.03,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    roughness: 0.68,
    metalness: 0.02,
  });
  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xf4a4b4,
    roughness: 0.55,
    metalness: 0.02,
  });
  const darkBeadMat = new THREE.MeshStandardMaterial({
    color: 0x1b1512,
    roughness: 0.16,
    metalness: 0.18,
  });

  // Plump pear-shaped clay body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 18), clayMat);
  torso.scale.set(0.96, 1.12, 0.94);
  torso.position.y = 0.42;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Soft cream tummy patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), creamMat);
  belly.scale.set(0.95, 1.05, 0.62);
  belly.position.set(0, 0.38, 0.25);
  bodyGroup.add(belly);

  // Cute stubby front paws (animatable to wave or lift cheese)
  const pawGeo = new THREE.SphereGeometry(0.11, 14, 12);
  const leftPaw = new THREE.Mesh(pawGeo, creamMat);
  leftPaw.scale.set(0.9, 0.85, 1.3);
  leftPaw.position.set(-0.27, 0.46, 0.27);
  leftPaw.castShadow = true;
  bodyGroup.add(leftPaw);

  const rightPaw = new THREE.Mesh(pawGeo, creamMat);
  rightPaw.scale.set(0.9, 0.85, 1.3);
  rightPaw.position.set(0.27, 0.46, 0.27);
  rightPaw.castShadow = true;
  bodyGroup.add(rightPaw);

  // Little feet resting on plinth
  const footGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const leftFoot = new THREE.Mesh(footGeo, pinkMat);
  leftFoot.scale.set(0.95, 0.55, 1.4);
  leftFoot.position.set(-0.18, 0.06, 0.2);
  bodyGroup.add(leftFoot);

  const rightFoot = new THREE.Mesh(footGeo, pinkMat);
  rightFoot.scale.set(0.95, 0.55, 1.4);
  rightFoot.position.set(0.18, 0.06, 0.2);
  bodyGroup.add(rightFoot);

  // Curled clay tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, -0.34),
    new THREE.Vector3(0.12, 0.16, -0.56),
    new THREE.Vector3(0.32, 0.28, -0.52),
    new THREE.Vector3(0.38, 0.42, -0.36),
  ]);
  const tail = new THREE.Mesh(
    new THREE.TubeGeometry(tailCurve, 18, 0.042, 8, false),
    pinkMat
  );
  tail.castShadow = true;
  bodyGroup.add(tail);

  // Articulated Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.94, 0.06);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 22, 18), clayMat);
  head.scale.set(1.06, 0.96, 1.0);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // Snout + pink button nose
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 16), creamMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.04, 0.34);
  headGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), pinkMat);
  nose.position.set(0, -0.03, 0.47);
  headGroup.add(nose);

  // Big round boardgame mouse ears
  const makeEar = (side: -1 | 1): THREE.Group => {
    const earG = new THREE.Group();
    earG.position.set(side * 0.29, 0.26, -0.04);
    earG.rotation.z = -side * 0.26;
    earG.rotation.y = side * 0.2;

    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.075, 22),
      clayMat
    );
    outer.rotation.x = Math.PI / 2;
    outer.castShadow = true;
    earG.add(outer);

    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.135, 0.082, 18),
      pinkMat
    );
    inner.rotation.x = Math.PI / 2;
    inner.position.z = 0.008;
    earG.add(inner);

    return earG;
  };

  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);
  headGroup.add(leftEar, rightEar);

  // Awake glossy bead eyes
  const awakeEyes = new THREE.Group();
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 14, 12),
      darkBeadMat
    );
    eye.position.set(side * 0.135, 0.055, 0.275);
    awakeEyes.add(eye);

    const sparkle = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    sparkle.position.set(side * 0.12, 0.074, 0.322);
    awakeEyes.add(sparkle);
  }
  headGroup.add(awakeEyes);

  // Sleepy closed eyes (curved arcs)
  const sleepyEyes = new THREE.Group();
  for (const side of [-1, 1] as const) {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.015, 8, 14, Math.PI),
      darkBeadMat
    );
    arc.position.set(side * 0.135, 0.05, 0.295);
    arc.rotation.z = Math.PI;
    sleepyEyes.add(arc);
  }
  headGroup.add(sleepyEyes);

  awakeEyes.visible = !options?.sleeping;
  sleepyEyes.visible = Boolean(options?.sleeping);

  // Delicate clay whiskers
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a22,
    roughness: 0.7,
  });
  for (const side of [-1, 1] as const) {
    for (const dy of [-0.015, 0.025]) {
      const whisker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6),
        whiskerMat
      );
      whisker.rotation.z = Math.PI / 2 + side * (dy > 0 ? 0.16 : -0.14);
      whisker.position.set(side * 0.22, -0.04 + dy, 0.33);
      headGroup.add(whisker);
    }
  }

  // Optional Bandit Thief Mask & Cap
  if (options?.isBandit) {
    const banditMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b26,
      roughness: 0.52,
      metalness: 0.12,
    });
    const maskBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.355, 0.348, 0.13, 24, 1, true),
      banditMat
    );
    maskBand.position.set(0, 0.06, 0.0);
    headGroup.add(maskBand);

    // Cute tiny thief beret/cap
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      banditMat
    );
    cap.position.set(0, 0.22, -0.02);
    cap.rotation.x = -0.15;
    headGroup.add(cap);
  }

  if (options?.scale) {
    group.scale.setScalar(options.scale);
  }

  return {
    group,
    bodyGroup,
    headGroup,
    leftEar,
    rightEar,
    leftPaw,
    rightPaw,
    awakeEyes,
    sleepyEyes,
  };
}

/**
 * Cute miniature wooden trickster hat for Fall Mouse verdict reveal
 */
export function attachFallMouseHat(headGroup: THREE.Group): void {
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.28, -0.02);

  const purpleMat = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    roughness: 0.45,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.3,
    metalness: 0.65,
  });

  const brim = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.045, 10, 24),
    goldMat
  );
  brim.rotation.x = Math.PI / 2;
  hatGroup.add(brim);

  for (const side of [-1, 1] as const) {
    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.32, 14),
      purpleMat
    );
    horn.position.set(side * 0.14, 0.14, 0);
    horn.rotation.z = -side * 0.55;
    hatGroup.add(horn);

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), goldMat);
    bell.position.set(side * 0.27, 0.25, 0);
    hatGroup.add(bell);
  }

  headGroup.add(hatGroup);
}
