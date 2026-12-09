import * as THREE from 'three';
import { getDieFaceTexture } from './ayutthayaTexturesAndMeta';

/**
 * Procedural 3D Ivory & Gold Ayutthaya Die.
 * BoxGeometry face order: [+X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5] (opposite faces sum to 7).
 */
export function create3DAyutthayaDie(
  size = 0.56,
  maxAnisotropy = 4
): THREE.Group {
  const group = new THREE.Group();
  const faceValues = [3, 4, 1, 6, 2, 5];
  const materials = faceValues.map(
    (v) =>
      new THREE.MeshPhysicalMaterial({
        map: getDieFaceTexture(v, maxAnisotropy),
        roughness: 0.22,
        metalness: 0.06,
        clearcoat: 0.82,
        clearcoatRoughness: 0.12,
      })
  );

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    materials
  );
  cube.castShadow = true;
  cube.receiveShadow = true;
  group.add(cube);

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.2,
    metalness: 0.92,
  });
  const cornerGeo = new THREE.SphereGeometry(size * 0.065, 10, 10);
  const h = size * 0.49;
  for (const sx of [-h, h]) {
    for (const sy of [-h, h]) {
      for (const sz of [-h, h]) {
        const stud = new THREE.Mesh(cornerGeo, goldTrimMat);
        stud.position.set(sx, sy, sz);
        group.add(stud);
      }
    }
  }

  return group;
}

/**
 * Exact Euler rotation (rx, rz) that places the given pip face (1..6) straight UP (+Y).
 */
export function getDieTargetEulerForValue(value: number): {
  rx: number;
  rz: number;
} {
  switch (value) {
    case 1:
      return { rx: 0, rz: 0 };
    case 6:
      return { rx: Math.PI, rz: 0 };
    case 2:
      return { rx: -Math.PI / 2, rz: 0 };
    case 5:
      return { rx: Math.PI / 2, rz: 0 };
    case 3:
      return { rx: 0, rz: Math.PI / 2 };
    case 4:
      return { rx: 0, rz: -Math.PI / 2 };
    default:
      return { rx: 0, rz: 0 };
  }
}

/**
 * Procedural 3D Thai Stilt House / Village (เรือนไทยทรงจั่วช่อฟ้า 3D)
 */
export function create3DThaiVillage(
  colorHex: string,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const teamColor = new THREE.Color(colorHex);

  const deckWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e1e,
    roughness: 0.72,
    metalness: 0.06,
  });
  const wallWoodMat = new THREE.MeshStandardMaterial({
    color: 0x452310,
    roughness: 0.65,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.34,
    metalness: 0.22,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.92,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.27, 0.06, 8),
    deckWoodMat
  );
  plinth.position.y = 0.03;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const stiltGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.14, 6);
  for (const [sx, sz] of [
    [-0.12, -0.09],
    [0.12, -0.09],
    [-0.12, 0.09],
    [0.12, 0.09],
  ]) {
    const stilt = new THREE.Mesh(stiltGeo, deckWoodMat);
    stilt.position.set(sx, 0.1, sz);
    group.add(stilt);
  }

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.036, 0.28),
    deckWoodMat
  );
  deck.position.y = 0.17;
  deck.castShadow = true;
  group.add(deck);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.022, 0.038),
      deckWoodMat
    );
    step.position.set(0, 0.055 + s * 0.038, 0.2 - s * 0.028);
    group.add(step);
  }

  const houseBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.175, 0.2),
    wallWoodMat
  );
  houseBody.position.y = 0.275;
  houseBody.castShadow = true;
  group.add(houseBody);

  const windowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.062, 0.212),
    windowGlowMat
  );
  windowStrip.position.y = 0.275;
  group.add(windowStrip);

  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.026, 0),
    windowGlowMat
  );
  lantern.position.set(0.12, 0.31, 0.145);
  group.add(lantern);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-0.19, 0);
  gableShape.lineTo(0.19, 0);
  gableShape.lineTo(0, 0.23);
  gableShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -0.175);
  roofGeo.rotateY(Math.PI / 2);

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.y = 0.355;
  roofMesh.castShadow = true;
  group.add(roofMesh);

  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.03, 0.032),
    goldMat
  );
  ridge.position.y = 0.585;
  group.add(ridge);

  const panlomGeo = new THREE.BoxGeometry(0.022, 0.28, 0.022);
  for (const sideX of [-0.185, 0.185]) {
    const pL = new THREE.Mesh(panlomGeo, goldMat);
    pL.position.set(sideX, 0.47, -0.095);
    pL.rotation.x = 0.68;
    group.add(pL);

    const pR = new THREE.Mesh(panlomGeo, goldMat);
    pR.position.set(sideX, 0.47, 0.095);
    pR.rotation.x = -0.68;
    group.add(pR);
  }

  const chofaGeo = new THREE.ConeGeometry(0.024, 0.12, 8);
  const chofaL = new THREE.Mesh(chofaGeo, goldMat);
  chofaL.position.set(-0.195, 0.635, 0);
  chofaL.rotation.z = 0.36;
  group.add(chofaL);

  const chofaR = new THREE.Mesh(chofaGeo, goldMat);
  chofaR.position.set(0.195, 0.635, 0);
  chofaR.rotation.z = -0.36;
  group.add(chofaR);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Ayutthaya Golden Chedi & Fortress Citadel (เมืองท่า / ป้อมเจดีย์ทอง 3D)
 */
export function create3DGoldenCitadel(
  colorHex: string,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const teamColor = new THREE.Color(colorHex);

  const fortressMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.32,
    metalness: 0.28,
  });
  const brickBaseMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.76,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.14,
    metalness: 0.94,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
  });
  const whiteStuccoMat = new THREE.MeshStandardMaterial({
    color: 0xf8f3e6,
    roughness: 0.46,
    metalness: 0.08,
  });

  const lowerTerrace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.37, 0.12, 8),
    brickBaseMat
  );
  lowerTerrace.position.y = 0.06;
  lowerTerrace.castShadow = true;
  lowerTerrace.receiveShadow = true;
  group.add(lowerTerrace);

  const wallTier = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.305, 0.16, 8),
    fortressMat
  );
  wallTier.position.y = 0.2;
  wallTier.castShadow = true;
  group.add(wallTier);

  const semaGeo = new THREE.ConeGeometry(0.034, 0.075, 4);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const sema = new THREE.Mesh(semaGeo, whiteStuccoMat);
    sema.position.set(Math.cos(ang) * 0.27, 0.31, Math.sin(ang) * 0.27);
    sema.rotation.y = -ang;
    group.add(sema);
  }

  const turretGeo = new THREE.BoxGeometry(0.095, 0.22, 0.095);
  const turretCapGeo = new THREE.ConeGeometry(0.075, 0.095, 4);
  const offsets: [number, number][] = [
    [-0.21, -0.21],
    [0.21, -0.21],
    [-0.21, 0.21],
    [0.21, 0.21],
  ];
  for (const [tx, tz] of offsets) {
    const t = new THREE.Mesh(turretGeo, whiteStuccoMat);
    t.position.set(tx, 0.19, tz);
    t.castShadow = true;
    group.add(t);

    const cap = new THREE.Mesh(turretCapGeo, fortressMat);
    cap.position.set(tx, 0.345, tz);
    cap.rotation.y = Math.PI / 4;
    group.add(cap);

    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      goldMat
    );
    finial.position.set(tx, 0.4, tz);
    group.add(finial);
  }

  const chediPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.21, 0.0),
    new THREE.Vector2(0.195, 0.05),
    new THREE.Vector2(0.16, 0.09),
    new THREE.Vector2(0.18, 0.12),
    new THREE.Vector2(0.15, 0.145),
    new THREE.Vector2(0.175, 0.22),
    new THREE.Vector2(0.14, 0.31),
    new THREE.Vector2(0.088, 0.36),
    new THREE.Vector2(0.094, 0.41),
    new THREE.Vector2(0.06, 0.48),
    new THREE.Vector2(0.038, 0.6),
    new THREE.Vector2(0.016, 0.72),
    new THREE.Vector2(0.0, 0.8),
  ];
  const chediGeo = new THREE.LatheGeometry(chediPoints, 32);
  const chediMesh = new THREE.Mesh(chediGeo, goldMat);
  chediMesh.position.y = 0.275;
  chediMesh.castShadow = true;
  group.add(chediMesh);

  const haloBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.295, 0.022, 10, 32),
    goldMat
  );
  haloBand.rotation.x = Math.PI / 2;
  haloBand.position.y = 0.285;
  group.add(haloBand);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Canal / Causeway Road with sculpted Thai long-tail boat (คลองและเรือหางยาว 3D)
 */
export function create3DCanalRoad(
  colorHex: string,
  length: number
): THREE.Group {
  const group = new THREE.Group();
  const teamColor = new THREE.Color(colorHex);

  const bankMat = new THREE.MeshStandardMaterial({
    color: 0x452815,
    roughness: 0.7,
    metalness: 0.08,
  });
  const channelMat = new THREE.MeshPhysicalMaterial({
    color: teamColor,
    roughness: 0.16,
    metalness: 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    emissive: teamColor,
    emissiveIntensity: 0.22,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.88,
  });

  const usableLen = Math.max(length * 0.78, 0.55);

  const embankment = new THREE.Mesh(
    new THREE.BoxGeometry(usableLen, 0.08, 0.23),
    bankMat
  );
  embankment.position.y = 0.04;
  embankment.castShadow = true;
  embankment.receiveShadow = true;
  group.add(embankment);

  const channel = new THREE.Mesh(
    new THREE.BoxGeometry(usableLen * 0.94, 0.022, 0.145),
    channelMat
  );
  channel.position.y = 0.086;
  group.add(channel);

  const boatShape = new THREE.Shape();
  boatShape.moveTo(-0.15, 0);
  boatShape.quadraticCurveTo(-0.08, 0.048, 0, 0.05);
  boatShape.quadraticCurveTo(0.08, 0.048, 0.16, 0);
  boatShape.quadraticCurveTo(0.08, -0.048, 0, -0.05);
  boatShape.quadraticCurveTo(-0.08, -0.048, -0.15, 0);
  boatShape.closePath();

  const boatHullGeo = new THREE.ExtrudeGeometry(boatShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  boatHullGeo.rotateX(-Math.PI / 2);
  const boatHull = new THREE.Mesh(boatHullGeo, bankMat);
  boatHull.position.y = 0.102;
  boatHull.castShadow = true;
  group.add(boatHull);

  const boatCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.045, 0.125, 12, 1, false, 0, Math.PI),
    goldTrimMat
  );
  boatCanopy.rotation.z = Math.PI / 2;
  boatCanopy.position.y = 0.145;
  group.add(boatCanopy);

  return group;
}

/**
 * Procedural 3D Foreign Trade Junk Ship (เรือสำเภาค้าขาย 3D) for the 9 Coastal Ports
 */
export function create3DTradeJunkShip(
  ratio: 2 | 3,
  accentHex = '#F59E0B',
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x5c2e14,
    roughness: 0.58,
    metalness: 0.1,
  });
  const redLacquerMat = new THREE.MeshPhysicalMaterial({
    color: 0x991b1b,
    roughness: 0.3,
    metalness: 0.15,
    clearcoat: 0.6,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x8c562c,
    roughness: 0.68,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: ratio === 2 ? new THREE.Color(accentHex) : 0xfef3c7,
    roughness: 0.52,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.18,
    metalness: 0.92,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.2,
  });

  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.34, -0.1);
  hullShape.quadraticCurveTo(0.04, -0.155, 0.38, -0.02);
  hullShape.lineTo(0.42, 0);
  hullShape.lineTo(0.38, 0.02);
  hullShape.quadraticCurveTo(0.04, 0.155, -0.34, 0.1);
  hullShape.quadraticCurveTo(-0.39, 0, -0.34, -0.1);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.01;
  hull.castShadow = true;
  group.add(hull);

  const hullTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.024, 0.255),
    goldMat
  );
  hullTrim.position.set(-0.02, 0.15, 0);
  group.add(hullTrim);

  const stern = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.15, 0.22),
    redLacquerMat
  );
  stern.position.set(-0.22, 0.22, 0);
  stern.castShadow = true;
  group.add(stern);

  const sternRoof = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.03, 0.25),
    goldMat
  );
  sternRoof.position.set(-0.22, 0.305, 0);
  group.add(sternRoof);

  for (const lz of [-0.075, 0.075]) {
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 10, 10),
      lanternMat
    );
    lantern.position.set(-0.34, 0.24, lz);
    group.add(lantern);
  }

  const prowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.12, 0),
    new THREE.Vector3(0.45, 0.2, 0),
    new THREE.Vector3(0.5, 0.28, 0),
  ]);
  const prowFinial = new THREE.Mesh(
    new THREE.TubeGeometry(prowCurve, 12, 0.022, 8, false),
    goldMat
  );
  group.add(prowFinial);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.024, 0.74, 10),
    deckMat
  );
  mast.position.set(0.04, 0.48, 0);
  group.add(mast);

  const sailArc = new THREE.Shape();
  sailArc.moveTo(-0.02, -0.19);
  sailArc.quadraticCurveTo(0.09, 0, -0.02, 0.19);
  sailArc.lineTo(-0.042, 0.185);
  sailArc.quadraticCurveTo(0.064, 0, -0.042, -0.185);
  sailArc.closePath();

  const sailGeo = new THREE.ExtrudeGeometry(sailArc, {
    depth: 0.44,
    bevelEnabled: false,
  });
  sailGeo.rotateX(-Math.PI / 2);
  const mainSail = new THREE.Mesh(sailGeo, sailMat);
  mainSail.position.set(0.07, 0.28, 0);
  mainSail.rotation.y = 0.22;
  mainSail.castShadow = true;
  group.add(mainSail);

  for (const by of [0.35, 0.48, 0.61]) {
    const batten = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.4, 8),
      goldMat
    );
    batten.rotation.x = Math.PI / 2;
    batten.rotation.z = 0.22;
    batten.position.set(0.11, by, 0);
    group.add(batten);
  }

  const flag = new THREE.Mesh(
    new THREE.ConeGeometry(0.042, 0.16, 4),
    goldMat
  );
  flag.rotation.z = Math.PI / 2;
  flag.position.set(-0.04, 0.83, 0);
  group.add(flag);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Swirling Monsoon Storm Vortex (พายุน้ำหลาก 3D)
 */
export function create3DMonsoonStorm(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.12,
  });
  const vortexMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.68,
    roughness: 0.2,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerVortexMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.25,
    roughness: 0.15,
  });

  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.37, 0.032, 12, 32),
    vortexMat
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.05;
  baseRing.userData = { spinPart: true, speed: 2.2 };
  group.add(baseRing);

  const funnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.09, 0.56, 20, 1, true),
    vortexMat
  );
  funnel.position.y = 0.34;
  funnel.userData = { spinPart: true, speed: -3.2 };
  group.add(funnel);

  const innerFunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.05, 0.52, 16, 1, true),
    innerVortexMat
  );
  innerFunnel.position.y = 0.34;
  innerFunnel.userData = { spinPart: true, speed: 4.4 };
  group.add(innerFunnel);

  const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), boltMat);
  bolt.scale.set(0.65, 1.8, 0.65);
  bolt.position.y = 0.36;
  group.add(bolt);

  const cloudGroup = new THREE.Group();
  cloudGroup.position.y = 0.68;
  cloudGroup.userData = { spinPart: true, speed: 0.8 };
  const puffs: [number, number, number, number][] = [
    [0, 0.06, 0, 0.23],
    [-0.18, 0, 0.09, 0.18],
    [0.19, 0.02, -0.06, 0.19],
    [0.05, 0, 0.18, 0.16],
    [-0.1, 0.02, -0.17, 0.17],
  ];
  for (const [px, py, pz, r] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), cloudMat);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    cloudGroup.add(puff);
  }
  group.add(cloudGroup);

  group.scale.setScalar(scale);
  return group;
}
