import * as THREE from 'three';
import {
  getCrossroadsTexture,
  getHazardStripeTexture,
  getHelipadDeckTexture,
  getParkingLotTexture,
} from './outbreak3DTextures';

export interface OutbreakBuildingBuildContext {
  exploded?: boolean;
  safeActive?: boolean;
  mineArmed?: boolean;
  isBlackout?: boolean;
  isPanic?: boolean;
}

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

export function buildCrossroadsStartModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const roadMat = new THREE.MeshStandardMaterial({
    map: getCrossroadsTexture(),
    roughness: 0.88,
    metalness: 0.04,
  });
  addBox(g, 1.56, 0.04, 1.56, 0, 0.02, 0, roadMat, false);

  // Traffic light mast on NE corner
  const poleMat = makeStd(0x475569, 0.35, 0.75);
  addCyl(g, 0.028, 0.036, 0.88, 8, 0.56, 0.44, -0.56, poleMat);
  addBox(g, 0.44, 0.035, 0.035, 0.36, 0.82, -0.56, poleMat);
  addBox(g, 0.11, 0.24, 0.09, 0.22, 0.74, -0.56, makeStd(0x1e293b, 0.5, 0.4));

  const lightOn = !ctx.isBlackout;
  const redEmissive = lightOn ? (ctx.isPanic ? 2.4 : 0.9) : 0.05;
  const amberEmissive = lightOn ? 1.1 : 0.04;
  addBox(g, 0.06, 0.05, 0.1, 0.22, 0.8, -0.56, makeStd(0xef4444, 0.25, 0.1, 0xef4444, redEmissive), false);
  addBox(g, 0.06, 0.05, 0.1, 0.22, 0.74, -0.56, makeStd(0xf59e0b, 0.25, 0.1, 0xf59e0b, amberEmissive), false);

  // Abandoned sedan stalled near SW corner
  const car = new THREE.Group();
  car.position.set(-0.34, 0.04, 0.28);
  car.rotation.y = 0.32;
  const carBodyMat = makeStd(0x64748b, 0.38, 0.62);
  const glassMat = makeStd(0x0f172a, 0.12, 0.85);
  addBox(car, 0.46, 0.13, 0.24, 0, 0.09, 0, carBodyMat);
  addBox(car, 0.24, 0.1, 0.21, -0.02, 0.19, 0, glassMat);
  const wheelMat = makeStd(0x111827, 0.9, 0.05);
  for (const wx of [-0.14, 0.14]) {
    for (const wz of [-0.12, 0.12]) {
      addBox(car, 0.09, 0.07, 0.04, wx, 0.035, wz, wheelMat, false);
    }
  }
  // Headlight glow
  addBox(car, 0.02, 0.04, 0.18, 0.23, 0.09, 0, makeStd(0xfef08a, 0.2, 0.1, 0xfde047, lightOn ? 1.3 : 0.1), false);
  g.add(car);

  // Traffic safety cones
  const coneMat = makeStd(0xf97316, 0.55, 0.05);
  for (const [cx, cz] of [
    [-0.52, -0.46],
    [0.48, 0.5],
  ]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 8), coneMat);
    cone.position.set(cx, 0.11, cz);
    cone.castShadow = true;
    g.add(cone);
  }
  return g;
}

export function buildRescueParkingModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const lotMat = new THREE.MeshStandardMaterial({
    map: getParkingLotTexture(),
    roughness: 0.86,
    metalness: 0.05,
  });
  addBox(g, 1.56, 0.04, 1.56, 0, 0.02, 0, lotMat, false);

  // Rescue Escape SUV
  const suv = new THREE.Group();
  suv.position.set(-0.22, 0.04, -0.18);
  suv.rotation.y = -0.15;
  addBox(suv, 0.6, 0.18, 0.3, 0, 0.12, 0, makeStd(0x10b981, 0.32, 0.55));
  addBox(suv, 0.36, 0.14, 0.26, -0.05, 0.26, 0, makeStd(0x0f172a, 0.15, 0.8));
  addBox(suv, 0.3, 0.03, 0.24, -0.05, 0.34, 0, makeStd(0x334155, 0.5, 0.7));
  addBox(suv, 0.03, 0.05, 0.24, 0.3, 0.13, 0, makeStd(0xfef9c3, 0.2, 0.1, 0xfef08a, ctx.isBlackout ? 0.25 : 1.8), false);
  g.add(suv);

  // Exit boom gate + glowing EVAC gantry
  const gantryMat = makeStd(0x334155, 0.4, 0.7);
  addBox(g, 0.08, 0.62, 0.08, 0.5, 0.31, -0.45, gantryMat);
  addBox(g, 0.08, 0.62, 0.08, 0.5, 0.31, 0.45, gantryMat);
  addBox(g, 0.1, 0.16, 0.98, 0.5, 0.62, 0, makeStd(0x059669, 0.3, 0.2, 0x10b981, ctx.isBlackout ? 0.2 : 1.1));

  // Hazard boom bar
  const stripeMat = new THREE.MeshStandardMaterial({
    map: getHazardStripeTexture(),
    roughness: 0.55,
    metalness: 0.2,
  });
  const bar = addBox(g, 0.04, 0.05, 0.62, 0.5, 0.28, 0.1, stripeMat);
  bar.rotation.x = -0.35;
  return g;
}

export function buildMallRooftopModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const baseMat = makeStd(0x334155, 0.75, 0.12);
  addBox(g, 1.48, 0.38, 1.48, 0, 0.19, 0, baseMat);
  // Rooftop parapet trim
  addBox(g, 1.52, 0.06, 1.52, 0, 0.4, 0, makeStd(0x475569, 0.62, 0.22));

  // Helipad deck
  const padMat = new THREE.MeshStandardMaterial({
    map: getHelipadDeckTexture(),
    roughness: 0.78,
    metalness: 0.08,
  });
  addBox(g, 1.24, 0.03, 1.24, 0, 0.44, 0, padMat, false);

  // Corner landing beacon lights
  const beaconMat = makeStd(
    0x38bdf8,
    0.2,
    0.1,
    ctx.isPanic ? 0x10b981 : 0x38bdf8,
    ctx.isBlackout ? 0.35 : 1.6
  );
  for (const [bx, bz] of [
    [-0.58, -0.58],
    [0.58, -0.58],
    [-0.58, 0.58],
    [0.58, 0.58],
  ]) {
    addCyl(g, 0.04, 0.05, 0.08, 8, bx, 0.48, bz, beaconMat, false);
  }
  // Rooftop HVAC box tucked neatly at far rear-left corner so front rim is open for survivors
  addBox(g, 0.22, 0.12, 0.16, -0.56, 0.5, -0.56, makeStd(0x64748b, 0.45, 0.55));
  return g;
}

export function buildHighSchoolModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const wallMat = makeStd(0xd6c7b2, 0.82, 0.04);
  const roofMat = makeStd(0x7c2d12, 0.7, 0.1);
  const winGlow = ctx.isBlackout ? 0.04 : 0.75;
  const winMat = makeStd(0x38bdf8, 0.2, 0.4, 0xfef08a, winGlow);

  // Main classroom block + side wing
  addBox(g, 1.22, 0.54, 0.58, 0, 0.27, -0.18, wallMat);
  addBox(g, 1.28, 0.08, 0.64, 0, 0.58, -0.18, roofMat);

  // Central clock tower
  addBox(g, 0.34, 0.88, 0.34, 0, 0.44, -0.16, wallMat);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.28, 4), roofMat);
  spire.position.set(0, 1.02, -0.16);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  g.add(spire);

  // Clock dial
  addCyl(g, 0.09, 0.09, 0.03, 12, 0, 0.72, 0.02, makeStd(0xf8fafc, 0.3, 0.1, 0xfef9c3, winGlow)).rotation.x = Math.PI / 2;

  // Classroom windows
  for (const wx of [-0.42, -0.26, 0.26, 0.42]) {
    addBox(g, 0.1, 0.14, 0.02, wx, 0.36, 0.12, winMat, false);
  }
  // Entrance steps
  addBox(g, 0.36, 0.07, 0.24, 0, 0.035, 0.22, makeStd(0x94a3b8, 0.85, 0.05));
  // Small courtyard tree at rear-left corner that sways with the wind
  const treeGroup = new THREE.Group();
  treeGroup.position.set(-0.68, 0, -0.18);
  treeGroup.userData.windSwayPhase = 0.6;
  addCyl(treeGroup, 0.025, 0.035, 0.2, 6, 0, 0.1, 0, makeStd(0x5c4033, 0.9, 0.04));
  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.14, 0),
    makeStd(0x166534, 0.88, 0.03)
  );
  crown.position.y = 0.27;
  crown.castShadow = true;
  treeGroup.add(crown);
  g.add(treeGroup);
  return g;
}

export function buildConvenienceStoreModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeStd(0xe2e8f0, 0.76, 0.06);
  const glow = ctx.isBlackout ? 0.05 : 1.45;
  addBox(g, 1.18, 0.48, 0.76, 0, 0.24, -0.12, bodyMat);
  // Branded fascia strips (orange/green/red 24h style)
  addBox(g, 1.24, 0.09, 0.84, 0, 0.51, -0.1, makeStd(0xf97316, 0.4, 0.1, 0xf97316, glow * 0.55));
  addBox(g, 1.24, 0.05, 0.84, 0, 0.58, -0.1, makeStd(0x10b981, 0.4, 0.1, 0x10b981, glow * 0.55));
  // Bright glass storefront with subtle neon/fluorescent micro-flicker
  const storefront = addBox(
    g,
    0.94,
    0.28,
    0.04,
    0,
    0.18,
    0.27,
    makeStd(0xbaf7ff, 0.15, 0.35, 0xfef9c3, glow),
    false
  );
  storefront.userData.flickerPhase = 1.9;
  storefront.userData.flickerBase = glow;
  // Rooftop condenser
  addBox(g, 0.26, 0.14, 0.22, -0.32, 0.66, -0.18, makeStd(0x64748b, 0.45, 0.6));
  // Side vending machine
  addBox(g, 0.18, 0.3, 0.14, 0.66, 0.15, -0.04, makeStd(0xef4444, 0.35, 0.3, 0xfca5a5, glow * 0.3));
  return g;
}

export function buildClinicPharmacyModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const glow = ctx.isBlackout ? 0.05 : 1.4;
  addBox(g, 1.06, 0.54, 0.76, 0, 0.27, -0.1, makeStd(0xf1f5f9, 0.74, 0.05));
  addBox(g, 1.12, 0.09, 0.82, 0, 0.57, -0.1, makeStd(0x0d9488, 0.45, 0.15));
  // Glowing green pharmacy cross on roof
  const crossMat = makeStd(0x22c55e, 0.25, 0.1, 0x22c55e, glow);
  const crossH = addBox(g, 0.28, 0.09, 0.07, 0, 0.76, 0.18, crossMat);
  const crossV = addBox(g, 0.09, 0.28, 0.07, 0, 0.76, 0.18, crossMat);
  crossH.userData.flickerPhase = 0.7;
  crossH.userData.flickerBase = glow;
  crossV.userData.flickerPhase = 0.7;
  crossV.userData.flickerBase = glow;
  // Clinic glass entrance & canopy
  addBox(g, 0.48, 0.28, 0.04, 0, 0.16, 0.29, makeStd(0x99f6e4, 0.15, 0.4, 0x5eead4, glow * 0.45), false);
  addBox(g, 0.56, 0.05, 0.22, 0, 0.34, 0.36, makeStd(0x14b8a6, 0.45, 0.2));
  return g;
}

export function buildPoliceBoxModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.84, 0.58, 0.76, 0, 0.29, -0.08, makeStd(0xe2e8f0, 0.7, 0.08));
  addBox(g, 0.88, 0.14, 0.8, 0, 0.56, -0.08, makeStd(0x1d4ed8, 0.45, 0.25));
  addBox(g, 0.94, 0.06, 0.86, 0, 0.65, -0.08, makeStd(0x0f172a, 0.5, 0.45));
  // Red & Blue emergency siren beacons (animated via userData)
  const sirenGroup = new THREE.Group();
  sirenGroup.position.set(0, 0.73, -0.08);
  sirenGroup.userData.spinSpeed = ctx.isBlackout ? 0.5 : ctx.isPanic ? 7.5 : 3.2;
  addBox(sirenGroup, 0.16, 0.08, 0.09, -0.1, 0, 0, makeStd(0xef4444, 0.2, 0.1, 0xef4444, 1.9), false);
  addBox(sirenGroup, 0.16, 0.08, 0.09, 0.1, 0, 0, makeStd(0x3b82f6, 0.2, 0.1, 0x3b82f6, 1.9), false);
  g.add(sirenGroup);
  // Patrol concrete barrier in front
  const barrierMat = makeStd(0x94a3b8, 0.85, 0.06);
  addBox(g, 0.52, 0.16, 0.1, -0.22, 0.08, 0.44, barrierMat);
  addBox(g, 0.36, 0.16, 0.1, 0.32, 0.08, 0.44, barrierMat);
  return g;
}

export function buildGasStationModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const isBoom = Boolean(ctx.exploded);
  const pillarMat = makeStd(isBoom ? 0x27272a : 0xd4d4d8, 0.55, 0.45);
  const canopyMat = makeStd(isBoom ? 0x18181b : 0xdc2626, 0.45, 0.2);

  // Canopy columns + roof
  for (const [px, pz] of [
    [-0.44, -0.26],
    [0.44, -0.26],
    [-0.44, 0.26],
    [0.44, 0.26],
  ]) {
    addCyl(g, 0.045, 0.05, 0.54, 8, px, 0.27, pz, pillarMat);
  }
  const roof = addBox(g, 1.24, 0.12, 0.88, 0, 0.58, 0, canopyMat);
  if (isBoom) {
    roof.rotation.z = 0.22;
    roof.position.y = 0.44;
    // Glowing scorched crater + fire ember core
    addCyl(g, 0.38, 0.44, 0.04, 14, 0, 0.02, 0, makeStd(0x09090b, 0.95, 0.02), false);
    const ember = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18, 0),
      makeStd(0xf97316, 0.3, 0.05, 0xea580c, 2.2)
    );
    ember.position.set(0, 0.16, 0);
    ember.userData.pulseEmber = true;
    g.add(ember);
  } else {
    // Glowing canopy trim + twin fuel pumps
    addBox(g, 1.26, 0.04, 0.9, 0, 0.64, 0, makeStd(0xfacc15, 0.35, 0.2, 0xfacc15, ctx.isBlackout ? 0.08 : 0.9), false);
    const pumpMat = makeStd(0xe2e8f0, 0.45, 0.3);
    addBox(g, 0.14, 0.28, 0.12, -0.18, 0.14, 0, pumpMat);
    addBox(g, 0.14, 0.28, 0.12, 0.18, 0.14, 0, pumpMat);
    // Cylindrical fuel storage tank at rear
    const tank = addCyl(g, 0.16, 0.16, 0.54, 12, 0, 0.18, -0.54, makeStd(0xf59e0b, 0.4, 0.55));
    tank.rotation.z = Math.PI / 2;
  }
  return g;
}

export function buildGeneralHospitalModel(ctx: OutbreakBuildingBuildContext): THREE.Group {
  const g = new THREE.Group();
  const wallMat = makeStd(0xe2e8f0, 0.72, 0.06);
  const accentMat = makeStd(0x3b82f6, 0.45, 0.2);
  const glow = ctx.isBlackout ? 0.08 : 1.5;

  // Main tall tower + lower ER wing
  addBox(g, 0.88, 0.94, 0.68, -0.12, 0.47, -0.14, wallMat);
  addBox(g, 0.52, 0.46, 0.56, 0.42, 0.23, 0.02, wallMat);
  addBox(g, 0.94, 0.07, 0.74, -0.12, 0.96, -0.14, accentMat);

  // Red medical cross emblem on front facade
  const crossMat = makeStd(0xef4444, 0.25, 0.1, 0xef4444, glow);
  addBox(g, 0.3, 0.09, 0.05, -0.12, 0.72, 0.22, crossMat, false);
  addBox(g, 0.09, 0.3, 0.05, -0.12, 0.72, 0.22, crossMat, false);

  // Ambulance bay canopy
  addBox(g, 0.48, 0.05, 0.28, 0.42, 0.24, 0.36, accentMat);
  addBox(g, 0.72, 0.14, 0.03, -0.12, 0.38, 0.21, makeStd(0x93c5fd, 0.18, 0.5, 0xbae6fd, glow * 0.45), false);
  return g;
}
