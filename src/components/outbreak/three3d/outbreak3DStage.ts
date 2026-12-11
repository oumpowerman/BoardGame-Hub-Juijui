import * as THREE from 'three';
import { dampAlpha } from '../../../utils/three3d/rendererCore';
import { getAsphaltGroundTexture, getHazardStripeTexture } from './outbreak3DTextures';

export type OutbreakAtmosphereMood = 'coop' | 'panic' | 'blackout';

export interface OutbreakStageRig {
  stageGroup: THREE.Group;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.PointLight;
  sirenLightA: THREE.PointLight;
  sirenLightB: THREE.PointLight;
  sirenBeacons: THREE.Object3D[];
  updateAtmosphere: (dt: number, elapsed: number, mood: OutbreakAtmosphereMood) => void;
}

const _tmpBg = new THREE.Color();
const _tmpKey = new THREE.Color();
const _tmpSky = new THREE.Color();
const _tmpGround = new THREE.Color();
const _tmpRim = new THREE.Color();

const MOOD_PRESETS: Record<
  OutbreakAtmosphereMood,
  {
    bg: number;
    fogDensity: number;
    skyColor: number;
    groundColor: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    rimColor: number;
    rimIntensity: number;
    sirenIntensity: number;
  }
> = {
  coop: {
    bg: 0x0e1726,
    fogDensity: 0.026,
    skyColor: 0x8bb8e8,
    groundColor: 0x262c38,
    hemiIntensity: 0.78,
    keyColor: 0xffe4be,
    keyIntensity: 1.5,
    rimColor: 0x38bdf8,
    rimIntensity: 0.9,
    sirenIntensity: 0.25,
  },
  panic: {
    bg: 0x1e0b11,
    fogDensity: 0.032,
    skyColor: 0xd97777,
    groundColor: 0x2a1016,
    hemiIntensity: 0.64,
    keyColor: 0xff9b7a,
    keyIntensity: 1.25,
    rimColor: 0xf43f5e,
    rimIntensity: 1.65,
    sirenIntensity: 2.35,
  },
  blackout: {
    bg: 0x06090f,
    fogDensity: 0.044,
    skyColor: 0x334155,
    groundColor: 0x0b0f17,
    hemiIntensity: 0.34,
    keyColor: 0x94a3b8,
    keyIntensity: 0.55,
    rimColor: 0xf59e0b,
    rimIntensity: 0.85,
    sirenIntensity: 1.4,
  },
};

export function createOutbreakCityStage(
  scene: THREE.Scene,
  isSoftGl: boolean,
  boardWidth: number,
  boardDepth: number
): OutbreakStageRig {
  // Replace default rendererCore lights with Outbreak's dynamic 3-mood lighting rig
  const toRemove: THREE.Object3D[] = [];
  scene.children.forEach((child) => {
    if (child instanceof THREE.Light) {
      toRemove.push(child);
    }
  });
  toRemove.forEach((l) => scene.remove(l));

  const init = MOOD_PRESETS.coop;
  scene.background = new THREE.Color(init.bg);
  scene.fog = new THREE.FogExp2(init.bg, init.fogDensity);

  const hemiLight = new THREE.HemisphereLight(
    init.skyColor,
    init.groundColor,
    init.hemiIntensity
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(init.keyColor, init.keyIntensity);
  keyLight.position.set(6.5, 11.5, 7.2);
  if (!isSoftGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 32;
    const bound = Math.max(boardWidth, boardDepth) * 0.72 + 2.5;
    keyLight.shadow.camera.left = -bound;
    keyLight.shadow.camera.right = bound;
    keyLight.shadow.camera.top = bound;
    keyLight.shadow.camera.bottom = -bound;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.022;
  }
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(init.rimColor, init.rimIntensity, 24, 1.5);
  rimLight.position.set(-boardWidth * 0.65, 5.2, -boardDepth * 0.65);
  scene.add(rimLight);

  const sirenLightA = new THREE.PointLight(0xef4444, init.sirenIntensity, 16, 1.6);
  sirenLightA.position.set(boardWidth * 0.56, 2.6, -boardDepth * 0.56);
  scene.add(sirenLightA);

  const sirenLightB = new THREE.PointLight(0x3b82f6, init.sirenIntensity * 0.8, 16, 1.6);
  sirenLightB.position.set(-boardWidth * 0.56, 2.6, boardDepth * 0.56);
  scene.add(sirenLightB);

  const stageGroup = new THREE.Group();
  const sirenBeacons: THREE.Object3D[] = [];

  // Extended urban asphalt expanse fading cleanly into horizon fog
  const groundMat = new THREE.MeshStandardMaterial({
    map: getAsphaltGroundTexture(),
    roughness: 0.9,
    metalness: 0.06,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.1;
  ground.receiveShadow = true;
  stageGroup.add(ground);

  // Raised city district plinth slab beneath the playable grid
  const padW = boardWidth + 0.9;
  const padD = boardDepth + 0.9;
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(padW, 0.14, padD),
    new THREE.MeshStandardMaterial({ color: 0x161d28, roughness: 0.85, metalness: 0.12 })
  );
  plinth.position.y = -0.07;
  plinth.receiveShadow = true;
  stageGroup.add(plinth);

  // Quarantine perimeter hazard curb
  const curbMat = new THREE.MeshStandardMaterial({
    map: getHazardStripeTexture(),
    roughness: 0.6,
    metalness: 0.2,
  });
  const halfW = padW / 2 + 0.1;
  const halfD = padD / 2 + 0.1;
  const northBar = new THREE.Mesh(new THREE.BoxGeometry(padW + 0.36, 0.12, 0.16), curbMat);
  northBar.position.set(0, -0.02, -halfD);
  const southBar = northBar.clone();
  southBar.position.z = halfD;
  const westBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, padD + 0.36), curbMat);
  westBar.position.set(-halfW, -0.02, 0);
  const eastBar = westBar.clone();
  eastBar.position.x = halfW;
  stageGroup.add(northBar, southBar, westBar, eastBar);

  // 4 Corner Quarantine Watchtower Floodlight Posts
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
  const beaconRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  for (const [cx, cz] of [
    [-halfW - 0.35, -halfD - 0.35],
    [halfW + 0.35, -halfD - 0.35],
    [-halfW - 0.35, halfD + 0.35],
    [halfW + 0.35, halfD + 0.35],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.2, 8), towerMat);
    post.position.set(cx, 1.0, cz);
    post.castShadow = true;
    stageGroup.add(post);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.24), towerMat);
    head.position.set(cx, 2.12, cz);
    stageGroup.add(head);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), beaconRedMat);
    beacon.position.set(cx, 2.28, cz);
    stageGroup.add(beacon);
    sirenBeacons.push(beacon);
  }

  // Distant Outer City Skyline Silhouettes (beyond quarantine perimeter, blending into fog)
  const skylineMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.9,
    metalness: 0.08,
  });
  const skylineRingRadius = Math.max(halfW, halfD) + 4.8;
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + 0.15;
    const dist = skylineRingRadius + (i % 3) * 1.9;
    const w = 1.4 + (i % 4) * 0.45;
    const d = 1.3 + ((i + 1) % 3) * 0.5;
    const h = 1.8 + ((i * 7) % 5) * 0.95;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skylineMat);
    tower.position.set(Math.cos(angle) * dist, h / 2 - 0.1, Math.sin(angle) * dist);
    tower.rotation.y = -angle;
    stageGroup.add(tower);
  }

  scene.add(stageGroup);

  const updateAtmosphere = (
    dt: number,
    elapsed: number,
    mood: OutbreakAtmosphereMood
  ) => {
    const target = MOOD_PRESETS[mood];
    const alpha = dampAlpha(2.4, dt);

    _tmpBg.setHex(target.bg);
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(_tmpBg, alpha);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(_tmpBg, alpha);
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, target.fogDensity, alpha);
    }

    _tmpSky.setHex(target.skyColor);
    _tmpGround.setHex(target.groundColor);
    hemiLight.color.lerp(_tmpSky, alpha);
    hemiLight.groundColor.lerp(_tmpGround, alpha);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, target.hemiIntensity, alpha);

    _tmpKey.setHex(target.keyColor);
    keyLight.color.lerp(_tmpKey, alpha);
    keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, target.keyIntensity, alpha);

    _tmpRim.setHex(target.rimColor);
    rimLight.color.lerp(_tmpRim, alpha);
    rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, target.rimIntensity, alpha);

    // Subtle alternating siren pulse in Panic / Blackout
    const pulseA = 0.55 + 0.45 * Math.sin(elapsed * (mood === 'panic' ? 6.5 : 2.2));
    const pulseB = 0.55 + 0.45 * Math.sin(elapsed * (mood === 'panic' ? 6.5 : 2.2) + Math.PI);
    sirenLightA.intensity = THREE.MathUtils.lerp(
      sirenLightA.intensity,
      target.sirenIntensity * pulseA,
      dampAlpha(8, dt)
    );
    sirenLightB.intensity = THREE.MathUtils.lerp(
      sirenLightB.intensity,
      target.sirenIntensity * 0.85 * pulseB,
      dampAlpha(8, dt)
    );

    const beaconScale = mood === 'panic' ? 0.92 + 0.22 * pulseA : 1;
    for (const b of sirenBeacons) {
      b.scale.setScalar(beaconScale);
    }
  };

  return {
    stageGroup,
    hemiLight,
    keyLight,
    rimLight,
    sirenLightA,
    sirenLightB,
    sirenBeacons,
    updateAtmosphere,
  };
}
