import * as THREE from 'three';
import {
  createCuteMouseFigurine,
  MouseFigurineHandle,
} from '../cheesethief/three3d/models/mouseModels';
import { createSwissCheeseWedge } from '../cheesethief/three3d/models/cheeseDiceModels';

export interface NavbarMouseRig {
  root: THREE.Group;
  figurine: MouseFigurineHandle;
  carryMount: THREE.Group;
  contactShadow: THREE.Mesh;
}

export interface NavbarCheeseRig {
  root: THREE.Group;
  wedge: THREE.Group;
  contactShadow: THREE.Mesh;
}

export interface NavbarDropperRig {
  root: THREE.Group;
  clawPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  cheeseMount: THREE.Group;
}

/**
 * Procedural radial soft shadow disc for grounding tiny 3D actors onto the navbar ledge.
 */
export function createSoftGroundShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      4,
      size * 0.5,
      size * 0.5,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(28, 20, 12, 0.46)');
    grad.addColorStop(0.55, 'rgba(28, 20, 12, 0.18)');
    grad.addColorStop(1, 'rgba(28, 20, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGroundShadowDisc(
  shadowTex: THREE.CanvasTexture,
  radiusX: number,
  radiusZ: number
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.008;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Miniature bandit mouse figurine rigged for navbar patrols, paw-lifting, and overhead cheese carrying.
 */
export function createNavbarMouseRig(
  shadowTex: THREE.CanvasTexture
): NavbarMouseRig {
  const root = new THREE.Group();

  const figurine = createCuteMouseFigurine({
    bodyColor: '#D9825B',
    isBandit: true,
    sleeping: false,
    scale: 1,
  });

  // Hide the tall wooden game plinth slightly into a low felt patrol pad so paws feel closer to the bar ledge
  const plinth = figurine.group.children[0] as THREE.Mesh | undefined;
  if (plinth && plinth.isMesh) {
    plinth.scale.set(0.88, 0.45, 0.88);
    plinth.position.y = 0.022;
  }
  figurine.bodyGroup.position.y = 0.045;

  // Add a subtle scarlet bandit neckerchief accent for crisp silhouette readability at navbar scale
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xc83e37,
    roughness: 0.58,
    metalness: 0.04,
  });
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.048, 10, 22),
    scarfMat
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.78, 0.04);
  figurine.bodyGroup.add(scarf);

  const scarfKnot = new THREE.Mesh(
    new THREE.ConeGeometry(0.065, 0.16, 10),
    scarfMat
  );
  scarfKnot.position.set(0.16, 0.72, -0.22);
  scarfKnot.rotation.set(-0.65, 0, -0.35);
  figurine.bodyGroup.add(scarfKnot);

  // Mount point above head/paws where stolen Swiss cheese rides smoothly during escape
  const carryMount = new THREE.Group();
  carryMount.position.set(0, 1.38, 0.16);
  figurine.bodyGroup.add(carryMount);

  root.add(figurine.group);

  const contactShadow = createGroundShadowDisc(shadowTex, 0.46, 0.36);
  root.add(contactShadow);

  return {
    root,
    figurine,
    carryMount,
    contactShadow,
  };
}

/**
 * Golden Swiss cheese wedge prop with grounded ledge shadow.
 */
export function createNavbarCheeseRig(
  shadowTex: THREE.CanvasTexture
): NavbarCheeseRig {
  const root = new THREE.Group();

  const wedge = createSwissCheeseWedge(0.58);
  wedge.position.y = 0.02;
  root.add(wedge);

  const contactShadow = createGroundShadowDisc(shadowTex, 0.44, 0.34);
  root.add(contactShadow);

  return {
    root,
    wedge,
    contactShadow,
  };
}

/**
 * Miniature brass & walnut mechanical serving claw that drops cheese onto the navbar ledge and retracts.
 */
export function createNavbarDropperRig(): NavbarDropperRig {
  const root = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd8aa53,
    roughness: 0.26,
    metalness: 0.82,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x5c361d,
    roughness: 0.48,
    metalness: 0.08,
  });
  const feltPadMat = new THREE.MeshStandardMaterial({
    color: 0xfff3de,
    roughness: 0.86,
    metalness: 0.02,
  });

  // Telescoping brass rod descending from above the top bar
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 2.2, 16),
    brassMat
  );
  rod.position.y = 1.48;
  root.add(rod);

  // Turned walnut hub housing the hinged pincers
  const clawPivot = new THREE.Group();
  clawPivot.position.y = 0.38;
  root.add(clawPivot);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.15, 0.16, 20),
    walnutMat
  );
  clawPivot.add(hub);

  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.026, 10, 22),
    brassMat
  );
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 0.06;
  clawPivot.add(collarRing);

  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.11, -0.02, 0);

    const upperStrut = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.24, 0.07),
      brassMat
    );
    upperStrut.position.set(side * 0.12, -0.1, 0);
    upperStrut.rotation.z = side * 0.55;
    arm.add(upperStrut);

    const lowerJaw = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.22, 0.075),
      walnutMat
    );
    lowerJaw.position.set(side * 0.18, -0.28, 0);
    lowerJaw.rotation.z = -side * 0.35;
    arm.add(lowerJaw);

    const tipPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 12, 10),
      feltPadMat
    );
    tipPad.position.set(side * 0.12, -0.37, 0);
    arm.add(tipPad);

    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  clawPivot.add(leftArm, rightArm);

  const cheeseMount = new THREE.Group();
  cheeseMount.position.set(0, -0.22, 0);
  clawPivot.add(cheeseMount);

  return {
    root,
    clawPivot,
    leftArm,
    rightArm,
    cheeseMount,
  };
}
