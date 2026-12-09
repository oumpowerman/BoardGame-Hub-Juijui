import * as THREE from 'three';
import {
  createProcedural3DCrowbar,
  createProcedural3DNecklace,
  createProcedural3DShirt,
} from '../dyingMessage3DModels';
import { ShowcasePropId } from '../dyingMessageShowcaseProps';

/**
 * Attaches an invisible zero-draw hitbox and userData tags so small 3D props
 * are effortless to tap on iPad touchscreens.
 */
export function attachShowcaseInteractive(
  target: THREE.Object3D,
  showcaseId: ShowcasePropId,
  hitboxDims: [number, number, number],
  hitboxOffsetY = 0.32
) {
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(hitboxDims[0], hitboxDims[1], hitboxDims[2]),
    new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
    })
  );
  hitbox.position.y = hitboxOffsetY;
  target.add(hitbox);

  target.traverse((obj) => {
    obj.userData = {
      interactiveType: 'dm_showcase_prop',
      showcaseId,
    };
  });
}

function createShowcaseHalo(colorHex: number, radius = 0.56): {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
} {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.055, radius, 36),
    mat
  );
  mesh.rotation.x = -Math.PI / 2;
  return { mesh, mat };
}

export interface LobbyShowcaseCenterpieceHandle {
  group: THREE.Group;
  updateAnimation: (elapsed: number) => void;
}

/**
 * Builds the interactive 3D Crime Scene Centerpiece (Crowbar, Necklace, Shirt)
 * with glowing base rings for Lobby and Night phases.
 */
export function createLobbyShowcaseCenterpiece(): LobbyShowcaseCenterpieceHandle {
  const group = new THREE.Group();

  const heroCrowbar = createProcedural3DCrowbar(1.45);
  heroCrowbar.position.set(-1.5, 0.24, 0.15);
  heroCrowbar.rotation.set(0.25, 0.35, -0.15);
  attachShowcaseInteractive(heroCrowbar, 'crowbar', [1.35, 1.15, 1.1], 0.25);
  group.add(heroCrowbar);
  const crowbarHalo = createShowcaseHalo(0xf43f5e, 0.58);
  crowbarHalo.mesh.position.set(-1.5, 0.036, 0.15);
  group.add(crowbarHalo.mesh);

  const heroNecklace = createProcedural3DNecklace(0xfbbf24, 0x38bdf8, 1.35);
  heroNecklace.position.set(0, 0.22, -0.1);
  attachShowcaseInteractive(heroNecklace, 'necklace', [1.1, 1.1, 1.1], 0.25);
  group.add(heroNecklace);
  const necklaceHalo = createShowcaseHalo(0xfbbf24, 0.56);
  necklaceHalo.mesh.position.set(0, 0.036, -0.1);
  group.add(necklaceHalo.mesh);

  const heroShirt = createProcedural3DShirt(0x0284c7, 0xf8fafc, 1.25);
  heroShirt.position.set(1.52, 0.42, 0.1);
  heroShirt.rotation.y = -0.35;
  attachShowcaseInteractive(heroShirt, 'shirt', [1.25, 1.25, 1.1], 0.12);
  group.add(heroShirt);
  const shirtHalo = createShowcaseHalo(0x38bdf8, 0.58);
  shirtHalo.mesh.position.set(1.52, 0.036, 0.1);
  group.add(shirtHalo.mesh);

  const updateAnimation = (elapsed: number) => {
    heroCrowbar.rotation.y = 0.35 + Math.sin(elapsed * 1.3) * 0.25;
    heroCrowbar.position.y = 0.24 + Math.sin(elapsed * 2.1) * 0.05;

    heroNecklace.rotation.y = elapsed * 0.65;
    heroNecklace.position.y = 0.22 + Math.cos(elapsed * 2.3) * 0.05;

    heroShirt.rotation.y = -0.35 + Math.sin(elapsed * 1.5) * 0.28;
    heroShirt.position.y = 0.42 + Math.sin(elapsed * 2.0 + 1) * 0.05;

    crowbarHalo.mat.opacity = 0.32 + Math.sin(elapsed * 2.8) * 0.16;
    necklaceHalo.mat.opacity = 0.32 + Math.sin(elapsed * 2.8 + 1.2) * 0.16;
    shirtHalo.mat.opacity = 0.32 + Math.sin(elapsed * 2.8 + 2.4) * 0.16;
  };

  return { group, updateAnimation };
}
