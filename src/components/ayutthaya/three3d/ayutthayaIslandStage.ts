import * as THREE from 'three';
import {
  create3DAyutthayaDie,
  create3DMonsoonStorm,
  getRiverWaterTexture,
} from './ayutthaya3DModels';

export interface AyutthayaIslandStageObjects {
  riverWaterTex: THREE.CanvasTexture;
  coastRipple: THREE.Mesh;
  hexesGroup: THREE.Group;
  portsGroup: THREE.Group;
  buildingsGroup: THREE.Group;
  targetsGroup: THREE.Group;
  burstsGroup: THREE.Group;
  monsoonGroup: THREE.Group;
  dicePairGroup: THREE.Group;
  diceReadyHalo: THREE.Mesh;
  diceReadyHaloMat: THREE.MeshStandardMaterial;
  die1: THREE.Group;
  die2: THREE.Group;
}

/**
 * Builds the Chao Phraya river stage, sunset lighting rig, monsoon storm with touch hitbox,
 * and interactive golden dice tray with pulsing roll-ready halo for Ayutthaya3DIslandBoard.
 */
export function createAyutthayaIslandStage(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftGl: boolean
): AyutthayaIslandStageObjects {
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  scene.background = new THREE.Color(0x0c1c36);
  scene.fog = new THREE.FogExp2(0x0c1c36, 0.022);
  renderer.toneMappingExposure = 1.12;

  const sunsetSun = new THREE.DirectionalLight(0xffcb80, 1.45);
  sunsetSun.position.set(8.5, 9.5, 6.2);
  if (!isSoftGl) {
    sunsetSun.castShadow = true;
    sunsetSun.shadow.mapSize.set(1024, 1024);
    sunsetSun.shadow.camera.near = 2;
    sunsetSun.shadow.camera.far = 32;
    const d = 9.2;
    sunsetSun.shadow.camera.left = -d;
    sunsetSun.shadow.camera.right = d;
    sunsetSun.shadow.camera.top = d;
    sunsetSun.shadow.camera.bottom = -d;
    sunsetSun.shadow.bias = -0.0005;
    sunsetSun.shadow.normalBias = 0.025;
  }
  scene.add(sunsetSun);

  const sunsetRim = new THREE.PointLight(0xffa94d, 1.55, 22, 1.4);
  sunsetRim.position.set(-7.5, 4.2, -5.5);
  scene.add(sunsetRim);

  const riverWaterTex = getRiverWaterTexture(maxAnisotropy);
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: riverWaterTex,
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.34,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
  });
  const riverPlane = new THREE.Mesh(
    new THREE.CircleGeometry(36, 56),
    waterMat
  );
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.y = 0;
  riverPlane.receiveShadow = true;
  scene.add(riverPlane);

  const compassRingMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.24,
    metalness: 0.88,
    emissive: 0x92400e,
    emissiveIntensity: 0.25,
  });
  const compassRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.95, 0.045, 10, 72),
    compassRingMat
  );
  compassRing.rotation.x = Math.PI / 2;
  compassRing.position.y = 0.04;
  scene.add(compassRing);

  const coastRippleMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.32,
    roughness: 0.2,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const coastRipple = new THREE.Mesh(
    new THREE.TorusGeometry(5.65, 0.055, 8, 64),
    coastRippleMat
  );
  coastRipple.rotation.x = Math.PI / 2;
  coastRipple.position.y = 0.032;
  scene.add(coastRipple);

  const hexesGroup = new THREE.Group();
  const portsGroup = new THREE.Group();
  const buildingsGroup = new THREE.Group();
  const targetsGroup = new THREE.Group();
  const burstsGroup = new THREE.Group();
  scene.add(hexesGroup, portsGroup, buildingsGroup, targetsGroup, burstsGroup);

  // Monsoon Storm with generous zero-draw touch hitbox
  const monsoonGroup = create3DMonsoonStorm(1.12);
  const monsoonHitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 1.35, 12),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  monsoonHitbox.position.y = 0.65;
  monsoonGroup.add(monsoonHitbox);
  monsoonGroup.position.set(0, 0.25, 0);
  monsoonGroup.traverse((o) => {
    o.userData = { ...o.userData, inspectLandmark: 'monsoon' };
  });
  scene.add(monsoonGroup);

  // Interactive 3D Dice Tray (clickable to roll in roll_phase, inspect otherwise)
  const dicePairGroup = new THREE.Group();
  dicePairGroup.position.set(0, 0, 5.15);

  const diceTrayBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.28, 0.18, 32),
    new THREE.MeshStandardMaterial({
      color: 0x172a46,
      roughness: 0.45,
      metalness: 0.25,
    })
  );
  diceTrayBase.position.y = 0.03;
  diceTrayBase.receiveShadow = true;
  dicePairGroup.add(diceTrayBase);

  const diceTrayRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.045, 12, 36),
    compassRingMat
  );
  diceTrayRim.rotation.x = Math.PI / 2;
  diceTrayRim.position.y = 0.13;
  dicePairGroup.add(diceTrayRim);

  const diceReadyHaloMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.1,
    roughness: 0.2,
    transparent: true,
    opacity: 0.92,
  });
  const diceReadyHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.36, 0.055, 10, 40),
    diceReadyHaloMat
  );
  diceReadyHalo.rotation.x = Math.PI / 2;
  diceReadyHalo.position.y = 0.14;
  diceReadyHalo.visible = false;
  dicePairGroup.add(diceReadyHalo);

  const die1 = create3DAyutthayaDie(0.56, maxAnisotropy);
  die1.position.set(-0.46, 0.4, 0.04);
  dicePairGroup.add(die1);

  const die2 = create3DAyutthayaDie(0.56, maxAnisotropy);
  die2.position.set(0.46, 0.4, -0.04);
  dicePairGroup.add(die2);

  const diceHitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.42, 1.15, 14),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  diceHitbox.position.y = 0.55;
  dicePairGroup.add(diceHitbox);

  dicePairGroup.traverse((o) => {
    o.userData = { ...o.userData, inspectLandmark: 'dice', isDiceTray: true };
  });
  dicePairGroup.visible = false;
  scene.add(dicePairGroup);

  return {
    riverWaterTex,
    coastRipple,
    hexesGroup,
    portsGroup,
    buildingsGroup,
    targetsGroup,
    burstsGroup,
    monsoonGroup,
    dicePairGroup,
    diceReadyHalo,
    diceReadyHaloMat,
    die1,
    die2,
  };
}
