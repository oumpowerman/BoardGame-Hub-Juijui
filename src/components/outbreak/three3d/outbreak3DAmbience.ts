import * as THREE from 'three';
import { dampAlpha } from '../../../utils/three3d/rendererCore';
import { OutbreakAtmosphereMood } from './outbreak3DStage';

export interface OutbreakCityAmbienceRig {
  group: THREE.Group;
  leafMesh: THREE.InstancedMesh;
  dustMesh: THREE.InstancedMesh;
  windStreaks: THREE.Mesh[];
  swayingTrees: THREE.Group[];
  updateAmbience: (dt: number, elapsed: number, mood: OutbreakAtmosphereMood) => void;
}

interface ParticleSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  spin: number;
  scale: number;
}

interface StreakSeed {
  mesh: THREE.Mesh;
  baseY: number;
  baseZ: number;
  speed: number;
  phase: number;
  spanX: number;
}

const _dummy = new THREE.Object3D();
const _targetLeafColor = new THREE.Color();
const _targetLeafEmissive = new THREE.Color();
const _targetDustColor = new THREE.Color();
const _targetStreakColor = new THREE.Color();

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function createLeafGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.06);
  shape.quadraticCurveTo(0.045, 0, 0, 0.07);
  shape.quadraticCurveTo(-0.045, 0, 0, -0.06);
  return new THREE.ShapeGeometry(shape, 4);
}

function createPerimeterTree(scale: number, foliageHex: number): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4a3525,
    roughness: 0.92,
    metalness: 0.03,
  });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045 * scale, 0.075 * scale, 0.56 * scale, 7),
    trunkMat
  );
  trunk.position.y = 0.28 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  // Swaying upper canopy sub-group pivoted at trunk top
  const canopy = new THREE.Group();
  canopy.name = 'tree_canopy';
  canopy.position.y = 0.5 * scale;
  const leafMat = new THREE.MeshStandardMaterial({
    color: foliageHex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const lowerCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 * scale, 0), leafMat);
  lowerCrown.position.y = 0.12 * scale;
  lowerCrown.scale.set(1.1, 0.85, 1.05);
  lowerCrown.castShadow = true;
  canopy.add(lowerCrown);

  const upperCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21 * scale, 0), leafMat);
  upperCrown.position.set(0.05 * scale, 0.34 * scale, -0.03 * scale);
  upperCrown.castShadow = true;
  canopy.add(upperCrown);

  tree.add(canopy);
  return tree;
}

export function createOutbreakCityAmbience(
  boardWidth: number,
  boardDepth: number
): OutbreakCityAmbienceRig {
  const group = new THREE.Group();
  group.name = 'outbreak_city_ambience';

  const halfSpanX = boardWidth * 0.62 + 1.8;
  const halfSpanZ = boardDepth * 0.62 + 1.8;

  // 1. Instanced Windblown Leaves (shifts into glowing embers during Panic)
  const leafCount = 48;
  const leafGeo = createLeafGeometry();
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x84a955,
    roughness: 0.75,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leafMesh.frustumCulled = false;

  const leafSeeds: ParticleSeed[] = [];
  for (let i = 0; i < leafCount; i++) {
    const r1 = seededRand(i + 1);
    const r2 = seededRand(i + 41);
    const r3 = seededRand(i + 97);
    const r4 = seededRand(i + 151);
    const seed: ParticleSeed = {
      x: (r1 * 2 - 1) * halfSpanX,
      y: 0.25 + r2 * 2.2,
      z: (r3 * 2 - 1) * halfSpanZ,
      speed: 0.55 + r4 * 0.75,
      phase: r1 * Math.PI * 2,
      spin: 1.4 + r2 * 2.4,
      scale: 0.75 + r3 * 0.65,
    };
    leafSeeds.push(seed);
    _dummy.position.set(seed.x, seed.y, seed.z);
    _dummy.rotation.set(seed.phase, seed.phase * 0.7, seed.phase * 0.4);
    _dummy.scale.setScalar(seed.scale);
    _dummy.updateMatrix();
    leafMesh.setMatrixAt(i, _dummy.matrix);
  }
  leafMesh.instanceMatrix.needsUpdate = true;
  group.add(leafMesh);

  // 2. Instanced Atmospheric Dust & Mist Motes
  const dustCount = 56;
  const dustGeo = new THREE.OctahedronGeometry(0.024, 0);
  const dustMat = new THREE.MeshBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
  dustMesh.frustumCulled = false;

  const dustSeeds: ParticleSeed[] = [];
  for (let i = 0; i < dustCount; i++) {
    const r1 = seededRand(i + 211);
    const r2 = seededRand(i + 263);
    const r3 = seededRand(i + 307);
    const r4 = seededRand(i + 359);
    const seed: ParticleSeed = {
      x: (r1 * 2 - 1) * halfSpanX,
      y: 0.2 + r2 * 2.5,
      z: (r3 * 2 - 1) * halfSpanZ,
      speed: 0.22 + r4 * 0.32,
      phase: r2 * Math.PI * 2,
      spin: 0.6 + r3 * 1.1,
      scale: 0.6 + r4 * 0.85,
    };
    dustSeeds.push(seed);
    _dummy.position.set(seed.x, seed.y, seed.z);
    _dummy.rotation.set(0, seed.phase, 0);
    _dummy.scale.setScalar(seed.scale);
    _dummy.updateMatrix();
    dustMesh.setMatrixAt(i, _dummy.matrix);
  }
  dustMesh.instanceMatrix.needsUpdate = true;
  group.add(dustMesh);

  // 3. Sweeping Translucent Wind Gust Ribbons gliding over streets
  const windStreaks: THREE.Mesh[] = [];
  const streakSeeds: StreakSeed[] = [];
  const streakGeo = new THREE.PlaneGeometry(1.75, 0.048);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(streakGeo, mat);
    const baseY = 0.52 + (i % 3) * 0.48;
    const baseZ = ((i / 5) - 0.5) * boardDepth * 0.95;
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -0.22;
    mesh.position.set(0, baseY, baseZ);
    group.add(mesh);
    windStreaks.push(mesh);
    streakSeeds.push({
      mesh,
      baseY,
      baseZ,
      speed: 1.45 + (i % 3) * 0.45,
      phase: i * 1.18,
      spanX: halfSpanX + 1.4,
    });
  }

  // 4. Wind-Swaying Perimeter Roadside Trees outside the quarantine hazard curb
  const swayingTrees: THREE.Group[] = [];
  const curbHalfW = boardWidth / 2 + 1.12;
  const curbHalfD = boardDepth / 2 + 1.12;
  const treeCoords: Array<[number, number, number, number]> = [
    [-curbHalfW - 0.45, -curbHalfD * 0.55, 1.05, 0x1e4620],
    [-curbHalfW - 0.52, curbHalfD * 0.15, 0.92, 0x265828],
    [-curbHalfW - 0.38, curbHalfD * 0.72, 1.1, 0x1a3f22],
    [curbHalfW + 0.45, -curbHalfD * 0.62, 1.02, 0x234f24],
    [curbHalfW + 0.5, curbHalfD * 0.1, 0.88, 0x1b4322],
    [curbHalfW + 0.42, curbHalfD * 0.68, 1.08, 0x2a5c2c],
    [-curbHalfW * 0.48, -curbHalfD - 0.48, 0.96, 0x1f4924],
    [curbHalfW * 0.45, -curbHalfD - 0.5, 1.04, 0x255326],
    [-curbHalfW * 0.42, curbHalfD + 0.5, 0.9, 0x1d4521],
    [curbHalfW * 0.46, curbHalfD + 0.48, 0.98, 0x245227],
  ];
  treeCoords.forEach(([tx, tz, sc, hex], idx) => {
    const t = createPerimeterTree(sc, hex);
    t.position.set(tx, -0.08, tz);
    t.userData.swayPhase = idx * 0.83;
    group.add(t);
    swayingTrees.push(t);
  });

  const updateAmbience = (
    dt: number,
    elapsed: number,
    mood: OutbreakAtmosphereMood
  ) => {
    const windSpeedMult = mood === 'panic' ? 1.85 : mood === 'blackout' ? 0.65 : 1.0;
    const gustWave = 1 + 0.35 * Math.sin(elapsed * 0.85);
    const colorAlpha = dampAlpha(2.2, dt);

    // Smoothly transition leaf tint into glowing embers during Panic
    if (mood === 'panic') {
      _targetLeafColor.setHex(0xfb923c);
      _targetLeafEmissive.setHex(0xea580c);
      _targetDustColor.setHex(0xfca5a5);
      _targetStreakColor.setHex(0xfda4af);
      leafMat.emissiveIntensity = THREE.MathUtils.lerp(leafMat.emissiveIntensity, 1.35, colorAlpha);
    } else if (mood === 'blackout') {
      _targetLeafColor.setHex(0x64748b);
      _targetLeafEmissive.setHex(0x1e293b);
      _targetDustColor.setHex(0x94a3b8);
      _targetStreakColor.setHex(0x64748b);
      leafMat.emissiveIntensity = THREE.MathUtils.lerp(leafMat.emissiveIntensity, 0.1, colorAlpha);
    } else {
      _targetLeafColor.setHex(0x84a955);
      _targetLeafEmissive.setHex(0x000000);
      _targetDustColor.setHex(0xcbd5e1);
      _targetStreakColor.setHex(0xbae6fd);
      leafMat.emissiveIntensity = THREE.MathUtils.lerp(leafMat.emissiveIntensity, 0, colorAlpha);
    }
    leafMat.color.lerp(_targetLeafColor, colorAlpha);
    leafMat.emissive.lerp(_targetLeafEmissive, colorAlpha);
    dustMat.color.lerp(_targetDustColor, colorAlpha);

    // Update drifting leaves / embers
    for (let i = 0; i < leafSeeds.length; i++) {
      const s = leafSeeds[i];
      const step = s.speed * windSpeedMult * gustWave * dt;
      s.x += step;
      s.z += step * 0.34 + Math.sin(elapsed * 1.6 + s.phase) * 0.14 * dt;
      s.y += (mood === 'panic' ? 0.18 : -0.06) * dt + Math.sin(elapsed * 2.1 + s.phase) * 0.2 * dt;

      if (s.x > halfSpanX) s.x = -halfSpanX;
      if (s.z > halfSpanZ) s.z = -halfSpanZ;
      if (s.z < -halfSpanZ) s.z = halfSpanZ;
      if (s.y < 0.18) s.y = 2.35;
      if (s.y > 2.5) s.y = 0.22;

      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(
        elapsed * s.spin + s.phase,
        elapsed * s.spin * 0.7 + s.phase,
        Math.sin(elapsed * 2.4 + s.phase) * 0.8
      );
      _dummy.scale.setScalar(s.scale);
      _dummy.updateMatrix();
      leafMesh.setMatrixAt(i, _dummy.matrix);
    }
    leafMesh.instanceMatrix.needsUpdate = true;

    // Update ambient dust motes
    for (let i = 0; i < dustSeeds.length; i++) {
      const s = dustSeeds[i];
      s.x += s.speed * windSpeedMult * dt;
      s.z += s.speed * 0.25 * windSpeedMult * dt;
      if (s.x > halfSpanX) s.x = -halfSpanX;
      if (s.z > halfSpanZ) s.z = -halfSpanZ;

      const bobY = s.y + Math.sin(elapsed * 1.15 + s.phase) * 0.14;
      _dummy.position.set(s.x, bobY, s.z);
      _dummy.rotation.set(0, elapsed * s.spin, 0);
      _dummy.scale.setScalar(s.scale);
      _dummy.updateMatrix();
      dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    dustMesh.instanceMatrix.needsUpdate = true;

    // Update sweeping wind-gust ribbons
    for (let i = 0; i < streakSeeds.length; i++) {
      const st = streakSeeds[i];
      const cycle = ((elapsed * st.speed * windSpeedMult + st.phase) % 4.6) / 4.6;
      const px = (cycle * 2 - 1) * st.spanX;
      const pz = st.baseZ + Math.sin(cycle * Math.PI * 2 + st.phase) * 0.35;
      st.mesh.position.set(px, st.baseY + Math.sin(elapsed * 1.8 + st.phase) * 0.08, pz);
      const mat = st.mesh.material as THREE.MeshBasicMaterial;
      mat.color.lerp(_targetStreakColor, colorAlpha);
      const fadeEnvelope = Math.sin(cycle * Math.PI);
      mat.opacity = fadeEnvelope * (mood === 'panic' ? 0.22 : mood === 'blackout' ? 0.09 : 0.15);
    }

    // Sway perimeter roadside tree canopies in sync with wind gusts
    const swayAmp = mood === 'panic' ? 0.14 : mood === 'blackout' ? 0.05 : 0.085;
    for (let i = 0; i < swayingTrees.length; i++) {
      const t = swayingTrees[i];
      const phase = Number(t.userData.swayPhase ?? 0);
      const canopy = t.getObjectByName('tree_canopy');
      if (canopy) {
        canopy.rotation.z = -Math.abs(Math.sin(elapsed * 1.65 + phase)) * swayAmp - swayAmp * 0.35;
        canopy.rotation.x = Math.cos(elapsed * 1.25 + phase) * swayAmp * 0.55;
      }
    }
  };

  return {
    group,
    leafMesh,
    dustMesh,
    windStreaks,
    swayingTrees,
    updateAmbience,
  };
}
