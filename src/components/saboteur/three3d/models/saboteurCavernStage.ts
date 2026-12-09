import * as THREE from 'three';
import {
  Saboteur3DShowcaseItem,
  createProcedural3DCrystalCluster,
  createProcedural3DGoldVault,
  createProcedural3DJailCage,
  createProcedural3DMinecart,
  createProcedural3DMinerLantern,
  createProcedural3DPickaxe,
} from '../saboteur3DModels';

function attachPerimeterPropInteractive(
  target: THREE.Object3D,
  showcaseItem: Saboteur3DShowcaseItem,
  hitboxDims: [number, number, number],
  hitboxOffsetY = 0.36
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
      interactiveShowcaseItem: showcaseItem,
    };
  });
}

function createPerimeterHalo(colorHex: number, radius = 0.56): {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
} {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.055, radius, 32),
    mat
  );
  mesh.rotation.x = -Math.PI / 2;
  return { mesh, mat };
}

export interface SaboteurCavernStageHandle {
  group: THREE.Group;
  interactiveProps: THREE.Object3D[];
  updateAnimation: (elapsed: number) => void;
}

/**
 * Builds the 3D Basalt Underground Cavern Base Table and 6 interactive
 * Dwarven Perimeter Showcase Props with zero-draw touch hitboxes and pulsing halos.
 */
export function createSaboteurIpadCavernStage(): SaboteurCavernStageHandle {
  const group = new THREE.Group();

  const basaltFloorMat = new THREE.MeshStandardMaterial({
    color: 0x16110e,
    roughness: 0.88,
    metalness: 0.08,
  });
  const timberFrameMat = new THREE.MeshStandardMaterial({
    color: 0x5c3415,
    roughness: 0.65,
    metalness: 0.12,
  });

  const cavernSlab = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.36, 7.2),
    basaltFloorMat
  );
  cavernSlab.position.y = -0.18;
  cavernSlab.receiveShadow = true;
  group.add(cavernSlab);

  const topBeam = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.24, 0.24),
    timberFrameMat
  );
  topBeam.position.set(0, 0.12, -3.45);
  group.add(topBeam);

  const bottomBeam = topBeam.clone();
  bottomBeam.position.z = 3.45;
  group.add(bottomBeam);

  const interactiveProps: THREE.Object3D[] = [];
  const halos: THREE.MeshBasicMaterial[] = [];

  const registerProp = (
    prop: THREE.Object3D,
    id: Saboteur3DShowcaseItem,
    pos: [number, number, number],
    hitboxDims: [number, number, number],
    haloColor: number,
    haloRadius = 0.56
  ) => {
    prop.position.set(pos[0], pos[1], pos[2]);
    attachPerimeterPropInteractive(prop, id, hitboxDims);
    group.add(prop);
    interactiveProps.push(prop);

    const halo = createPerimeterHalo(haloColor, haloRadius);
    halo.mesh.position.set(pos[0], 0.025, pos[2]);
    group.add(halo.mesh);
    halos.push(halo.mat);
  };

  const rimPickaxe = createProcedural3DPickaxe(false, 0.98);
  rimPickaxe.rotation.set(0.2, 0.5, -0.35);
  registerProp(rimPickaxe, 'pickaxe', [-5.15, 0.08, -2.55], [1.15, 1.1, 1.1], 0xf59e0b);

  const rimLantern = createProcedural3DMinerLantern(false, 0.98);
  registerProp(rimLantern, 'lantern', [-5.15, 0.04, 2.5], [1.05, 1.1, 1.05], 0xfbbf24);

  const rimCart = createProcedural3DMinecart(true, 0.98);
  rimCart.rotation.y = -0.45;
  registerProp(rimCart, 'cart', [5.1, 0.04, 2.5], [1.2, 1.05, 1.2], 0xf59e0b, 0.62);

  const rimJail = createProcedural3DJailCage(0.9);
  registerProp(rimJail, 'jail', [5.1, 0.04, -2.55], [1.15, 1.15, 1.15], 0xf43f5e);

  const rimCrystal = createProcedural3DCrystalCluster(1.12);
  registerProp(rimCrystal, 'crystal', [-5.25, 0.04, 0], [1.1, 1.15, 1.1], 0x22d3ee);

  const rimGoldVault = createProcedural3DGoldVault(0.98);
  rimGoldVault.rotation.y = -Math.PI / 2;
  registerProp(rimGoldVault, 'gold_chest', [5.25, 0.04, 0], [1.2, 1.1, 1.2], 0xfacc15, 0.62);

  const updateAnimation = (elapsed: number) => {
    rimPickaxe.rotation.y = 0.5 + Math.sin(elapsed * 1.5) * 0.2;
    rimCrystal.rotation.y = elapsed * 0.5;
    rimCart.position.z = 2.5 + Math.sin(elapsed * 1.8) * 0.1;

    for (let i = 0; i < halos.length; i++) {
      halos[i].opacity = 0.26 + Math.sin(elapsed * 2.6 + i * 0.9) * 0.15;
    }
  };

  return { group, interactiveProps, updateAnimation };
}
