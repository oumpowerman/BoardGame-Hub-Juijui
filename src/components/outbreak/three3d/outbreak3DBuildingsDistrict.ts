import * as THREE from 'three';
import { OutbreakTileTypeId } from '../../../data/outbreakData';
import {
  buildClinicPharmacyModel,
  buildConvenienceStoreModel,
  buildCrossroadsStartModel,
  buildGasStationModel,
  buildGeneralHospitalModel,
  buildHighSchoolModel,
  buildMallRooftopModel,
  buildPoliceBoxModel,
  buildRescueParkingModel,
  OutbreakBuildingBuildContext,
} from './outbreak3DBuildingsCore';
import { getLocationPlacementProfile } from './outbreak3DPlacementProfiles';
import { getHazardStripeTexture } from './outbreak3DTextures';

function makeStd(
  color: number,
  roughness = 0.72,
  metalness = 0.08,
  emissive?: number,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: emissive ?? 0x000000,
    emissiveIntensity,
  });
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Group,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildFreshMarketModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const metalMat = makeStd(0x64748b, 0.45, 0.6);
  for (const [px, pz] of [
    [-0.5, -0.34],
    [0.5, -0.34],
    [-0.5, 0.34],
    [0.5, 0.34],
  ]) {
    addCyl(g, 0.03, 0.03, 0.48, 6, px, 0.24, pz, metalMat);
  }
  const roof = addBox(g, 1.26, 0.07, 0.94, 0, 0.52, 0, makeStd(0x2563eb, 0.6, 0.25));
  roof.rotation.x = 0.08;
  // Market wooden stalls + produce crates
  const woodMat = makeStd(0x92400e, 0.85, 0.04);
  addBox(g, 0.42, 0.18, 0.26, -0.26, 0.09, -0.05, woodMat);
  addBox(g, 0.42, 0.18, 0.26, 0.26, 0.09, 0.08, woodMat);
  addBox(g, 0.14, 0.09, 0.14, -0.3, 0.22, -0.05, makeStd(0x22c55e, 0.75, 0.05));
  addBox(g, 0.14, 0.09, 0.14, -0.14, 0.22, -0.05, makeStd(0xf97316, 0.75, 0.05));
  addBox(g, 0.18, 0.08, 0.14, 0.24, 0.22, 0.08, makeStd(0xfef08a, 0.4, 0.05, 0xfef08a, ctx.isBlackout ? 0.04 : 0.4));
  return g;
}

function buildArcadeShopModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const glow = ctx.isBlackout ? 0.08 : 1.75;
  addBox(g, 1.08, 0.62, 0.76, 0, 0.31, -0.08, makeStd(0x1e1b4b, 0.58, 0.2));
  // Neon arcade marquee sign with subtle cyberpunk flicker
  const marqueeA = addBox(
    g,
    0.96,
    0.16,
    0.08,
    0,
    0.56,
    0.32,
    makeStd(0xd946ef, 0.25, 0.15, 0xe879f9, glow),
    false
  );
  marqueeA.userData.flickerPhase = 3.1;
  marqueeA.userData.flickerBase = glow;
  const marqueeB = addBox(
    g,
    0.74,
    0.06,
    0.09,
    0,
    0.42,
    0.31,
    makeStd(0x06b6d4, 0.25, 0.15, 0x22d3ee, glow),
    false
  );
  marqueeB.userData.flickerPhase = 4.4;
  marqueeB.userData.flickerBase = glow;
  // Steel security shutter (highlights cyan-emerald when safe shield still available)
  const shutterMat = makeStd(
    ctx.safeActive ? 0x64748b : 0x334155,
    0.35,
    0.82,
    ctx.safeActive ? 0x10b981 : 0x000000,
    ctx.safeActive ? 0.35 : 0
  );
  addBox(g, 0.76, 0.32, 0.05, 0, 0.16, 0.31, shutterMat);
  return g;
}

function buildHardwareStoreModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 1.18, 0.52, 0.76, 0, 0.26, -0.14, makeStd(0x475569, 0.74, 0.28));
  addBox(g, 1.24, 0.12, 0.14, 0, 0.54, 0.22, makeStd(0xea580c, 0.45, 0.15, 0xf97316, ctx.isBlackout ? 0.05 : 0.6));
  // Steel pipe & timber yard stacks
  const steelMat = makeStd(0x94a3b8, 0.28, 0.85);
  for (let i = 0; i < 3; i++) {
    const pipe = addCyl(g, 0.035, 0.035, 0.48, 8, -0.26, 0.06 + i * 0.06, 0.4, steelMat);
    pipe.rotation.z = Math.PI / 2;
  }
  addBox(g, 0.34, 0.14, 0.2, 0.28, 0.07, 0.4, makeStd(0xb45309, 0.86, 0.04));
  return g;
}

function buildSubwayStationModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const glow = ctx.isBlackout ? 0.08 : 1.3;
  // Concrete entrance surround & dark tunnel shaft
  addBox(g, 1.22, 0.12, 0.94, 0, 0.06, 0, makeStd(0x475569, 0.82, 0.08));
  addBox(g, 0.76, 0.05, 0.54, 0, 0.11, 0.06, makeStd(0x020617, 0.95, 0.02), false);
  // Curved glass & steel metro canopy
  const canopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.44, 0.84, 12, 1, false, 0, Math.PI),
    makeStd(0x0ea5e9, 0.2, 0.55, 0x38bdf8, glow * 0.35)
  );
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.set(0, 0.14, -0.06);
  canopy.castShadow = true;
  g.add(canopy);
  // Glowing Metro totem sign
  addCyl(g, 0.03, 0.03, 0.66, 8, 0.52, 0.33, 0.34, makeStd(0x94a3b8, 0.3, 0.8));
  addBox(g, 0.18, 0.18, 0.06, 0.52, 0.64, 0.34, makeStd(0x0284c7, 0.25, 0.15, 0x38bdf8, glow));
  return g;
}

function buildBroadcastTowerModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  // Base control shack
  addBox(g, 0.66, 0.32, 0.54, -0.24, 0.16, 0.18, makeStd(0x334155, 0.72, 0.22));
  // Tapered lattice communications mast
  const mastMat = makeStd(0xdc2626, 0.42, 0.65);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.2, 1.38, 4), mastMat);
  mast.position.set(0.18, 0.69, -0.14);
  mast.castShadow = true;
  g.add(mast);
  // Mid dish platforms
  addCyl(g, 0.18, 0.18, 0.04, 12, 0.18, 0.92, -0.14, makeStd(0x94a3b8, 0.35, 0.75));
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.09, 12), makeStd(0xf8fafc, 0.35, 0.4));
  dish.position.set(0.32, 0.96, -0.06);
  dish.rotation.z = -1.1;
  g.add(dish);
  // Aviation red warning light at tower tip
  const tipBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 10),
    makeStd(0xef4444, 0.2, 0.1, 0xef4444, ctx.isBlackout ? 0.5 : 2.3)
  );
  tipBeacon.position.set(0.18, 1.42, -0.14);
  tipBeacon.userData.pulseEmber = true;
  g.add(tipBeacon);
  return g;
}

function buildChurchModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = makeStd(0xcbd5e1, 0.85, 0.04);
  const roofMat = makeStd(0x334155, 0.72, 0.14);
  // Main sanctuary nave + pitched roof
  addBox(g, 0.76, 0.46, 0.96, 0, 0.23, 0.04, stoneMat);
  const naveRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.98, 3), roofMat);
  naveRoof.rotation.x = Math.PI / 2;
  naveRoof.position.set(0, 0.6, 0.04);
  naveRoof.castShadow = true;
  g.add(naveRoof);
  // Bell steeple + golden cross
  addBox(g, 0.34, 0.86, 0.34, 0, 0.43, -0.34, stoneMat);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4), roofMat);
  spire.position.set(0, 1.07, -0.34);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  g.add(spire);
  const goldMat = makeStd(0xfbbf24, 0.25, 0.88, 0xf59e0b, ctx.isBlackout ? 0.15 : 0.7);
  addBox(g, 0.04, 0.22, 0.04, 0, 1.36, -0.34, goldMat);
  addBox(g, 0.14, 0.04, 0.04, 0, 1.4, -0.34, goldMat);
  // Warm stained-glass sanctuary window
  addBox(g, 0.2, 0.24, 0.03, 0, 0.26, 0.53, makeStd(0xfde68a, 0.2, 0.2, 0xf59e0b, ctx.isBlackout ? 0.15 : 1.15), false);
  // Sanctuary cypress tree swaying in the wind
  const cypress = new THREE.Group();
  cypress.position.set(0.56, 0, -0.26);
  cypress.userData.windSwayPhase = 2.2;
  addCyl(cypress, 0.022, 0.03, 0.16, 6, 0, 0.08, 0, makeStd(0x4b3621, 0.9, 0.04));
  const foliage = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.44, 7), makeStd(0x14532d, 0.88, 0.03));
  foliage.position.y = 0.34;
  foliage.castShadow = true;
  cypress.add(foliage);
  g.add(cypress);
  return g;
}

function buildMilitaryCheckpointModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const sandbagMat = makeStd(0xa1885d, 0.92, 0.02);
  const camoMat = makeStd(0x3f6212, 0.78, 0.15);
  // Sandbag bunker walls
  addBox(g, 0.78, 0.2, 0.18, -0.22, 0.1, 0.28, sandbagMat);
  addBox(g, 0.18, 0.2, 0.56, -0.52, 0.1, 0, sandbagMat);
  // Watchtower cabin
  addBox(g, 0.42, 0.62, 0.42, 0.34, 0.31, -0.28, camoMat);
  addBox(g, 0.5, 0.06, 0.5, 0.34, 0.64, -0.28, makeStd(0x365314, 0.7, 0.2));
  // Striped checkpoint drop bar
  const barMat = new THREE.MeshStandardMaterial({
    map: getHazardStripeTexture(),
    roughness: 0.55,
    metalness: 0.25,
  });
  addBox(g, 0.78, 0.06, 0.06, -0.05, 0.26, -0.1, barMat);
  // Armed mine indicator beacon if trap not yet triggered
  if (ctx.mineArmed) {
    addCyl(g, 0.1, 0.12, 0.05, 10, -0.1, 0.03, -0.38, makeStd(0xdc2626, 0.35, 0.5, 0xef4444, 1.4), false);
  }
  return g;
}

function buildRiverBridgeModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  // Dark water river channel running underneath with subtle shimmer animation
  const waterMat = makeStd(0x0c4a6e, 0.18, 0.55, 0x0369a1, ctx.isBlackout ? 0.06 : 0.3);
  const water = addBox(g, 1.54, 0.03, 0.76, 0, 0.015, 0, waterMat, false);
  water.userData.waterShimmer = true;
  water.userData.waterBase = ctx.isBlackout ? 0.06 : 0.3;
  // Elevated bridge road deck
  addBox(g, 0.78, 0.09, 1.52, 0, 0.22, 0, makeStd(0x334155, 0.8, 0.12));
  // Twin red-rust steel side arches
  const steelMat = makeStd(0xb91c1c, 0.42, 0.68);
  for (const sx of [-0.38, 0.38]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 8, 16, Math.PI), steelMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(sx, 0.24, 0);
    arch.castShadow = true;
    g.add(arch);
  }
  return g;
}

function buildAbandonedAlleyHouseModel(_ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const woodMat = makeStd(0x574233, 0.92, 0.04);
  const roofMat = makeStd(0x3f3f46, 0.85, 0.18);
  addBox(g, 0.78, 0.44, 0.68, -0.06, 0.22, -0.04, woodMat);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.82, 3), roofMat);
  roof.rotation.z = Math.PI / 2;
  roof.position.set(-0.06, 0.58, -0.04);
  roof.castShadow = true;
  g.add(roof);
  // Crooked brick chimney
  const chim = addBox(g, 0.12, 0.34, 0.12, 0.18, 0.66, -0.18, makeStd(0x7f1d1d, 0.88, 0.05));
  chim.rotation.z = -0.09;
  // Overgrown shadow bush swaying gently in the wind
  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), makeStd(0x14532d, 0.92, 0.02));
  bush.position.set(0.42, 0.16, 0.22);
  bush.userData.windSwayPhase = 1.4;
  g.add(bush);
  return g;
}

function buildRawLocationModel(
  typeId: OutbreakTileTypeId,
  ctx: OutbreakBuildingBuildContext
): THREE.Group {
  switch (typeId) {
    case 'crossroads_start':
      return buildCrossroadsStartModel(ctx);
    case 'rescue_parking':
      return buildRescueParkingModel(ctx);
    case 'mall_rooftop':
      return buildMallRooftopModel(ctx);
    case 'high_school':
      return buildHighSchoolModel(ctx);
    case 'convenience_store':
      return buildConvenienceStoreModel(ctx);
    case 'clinic_pharmacy':
      return buildClinicPharmacyModel(ctx);
    case 'police_box':
      return buildPoliceBoxModel(ctx);
    case 'gas_station':
      return buildGasStationModel(ctx);
    case 'general_hospital':
      return buildGeneralHospitalModel(ctx);
    case 'fresh_market':
      return buildFreshMarketModel(ctx);
    case 'arcade_shop':
      return buildArcadeShopModel(ctx);
    case 'hardware_store':
      return buildHardwareStoreModel(ctx);
    case 'subway_station':
      return buildSubwayStationModel(ctx);
    case 'broadcast_tower':
      return buildBroadcastTowerModel(ctx);
    case 'church':
      return buildChurchModel(ctx);
    case 'military_checkpoint':
      return buildMilitaryCheckpointModel(ctx);
    case 'river_bridge':
      return buildRiverBridgeModel(ctx);
    case 'abandoned_alley_house':
      return buildAbandonedAlleyHouseModel(ctx);
  }
}

export function buildOutbreakLocationModel(
  typeId: OutbreakTileTypeId,
  ctx: OutbreakBuildingBuildContext = {}
): THREE.Group {
  const wrapper = new THREE.Group();
  const profile = getLocationPlacementProfile(typeId, true);
  const rawModel = buildRawLocationModel(typeId, ctx);

  rawModel.scale.setScalar(profile.buildingScale);
  rawModel.position.z = profile.buildingOffsetZ;
  wrapper.add(rawModel);

  // Subtle front sidewalk plaza apron where survivors stand visibly in front of rear buildings
  if (profile.showFrontApron) {
    const apronMat = makeStd(0x2a3444, 0.88, 0.08);
    const apron = addBox(wrapper, 1.54, 0.022, 0.56, 0, 0.024, 0.28, apronMat, false);
    apron.name = 'front_plaza_apron';
    // Subtle front curb edge line
    addBox(wrapper, 1.5, 0.012, 0.025, 0, 0.036, 0.54, makeStd(0x475569, 0.72, 0.15), false);
  }

  return wrapper;
}

export function createFogOfWarTileGroup(): THREE.Group {
  const g = new THREE.Group();
  g.userData.isFogCluster = true;
  const fogMat = new THREE.MeshStandardMaterial({
    color: 0x3b495e,
    roughness: 0.95,
    metalness: 0.02,
    transparent: true,
    opacity: 0.82,
  });
  const puffOffsets: Array<[number, number, number, number]> = [
    [0, 0.34, 0, 0.44],
    [-0.36, 0.26, -0.22, 0.34],
    [0.34, 0.28, -0.18, 0.32],
    [-0.24, 0.24, 0.26, 0.3],
    [0.28, 0.25, 0.24, 0.31],
  ];
  puffOffsets.forEach(([px, py, pz, rad], idx) => {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), fogMat);
    puff.position.set(px, py, pz);
    puff.scale.set(1.15, 0.65, 1.1);
    puff.userData.fogBobPhase = idx * 1.15;
    puff.userData.fogBaseX = px;
    puff.userData.fogBaseY = py;
    puff.userData.fogBaseZ = pz;
    puff.userData.fogOrbitRadius = 0.045 + (idx % 3) * 0.016;
    g.add(puff);
  });
  return g;
}

export function createTileObstacleOverlays(opts: {
  isLocked: boolean;
  rubbleBlocked: boolean;
  trapCharges: number;
}): THREE.Group {
  const g = new THREE.Group();
  if (opts.isLocked) {
    const lockMat = makeStd(0xf59e0b, 0.35, 0.78, 0xf59e0b, 0.55);
    addBox(g, 0.26, 0.2, 0.08, 0.56, 0.26, 0.58, lockMat);
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12, Math.PI), lockMat);
    shackle.position.set(0.56, 0.36, 0.58);
    g.add(shackle);
  }
  if (opts.rubbleBlocked) {
    const rockMat = makeStd(0x78716c, 0.92, 0.05);
    for (const [rx, ry, rz, s] of [
      [-0.48, 0.1, 0.5, 0.15],
      [-0.32, 0.08, 0.56, 0.12],
      [-0.4, 0.16, 0.44, 0.11],
    ]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
      rock.position.set(rx, ry, rz);
      rock.castShadow = true;
      g.add(rock);
    }
  }
  if (opts.trapCharges > 0) {
    const trapMat = makeStd(0x38bdf8, 0.3, 0.75, 0x0ea5e9, 0.65);
    addBox(g, 0.44, 0.06, 0.14, 0, 0.05, 0.62, trapMat);
    for (const sx of [-0.14, 0, 0.14]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), trapMat);
      spike.position.set(sx, 0.12, 0.62);
      g.add(spike);
    }
  }
  return g;
}
