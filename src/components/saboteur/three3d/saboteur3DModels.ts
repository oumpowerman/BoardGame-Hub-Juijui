import * as THREE from 'three';
import {
  SabDirection,
  SabDoorTeam,
  SabToolType,
  getSabCardDef,
} from '../../../data/saboteurCards';
import {
  SabPlacedTile,
  getOrientedPathGeometry,
} from '../../../utils/saboteurEngine';

export type Saboteur3DShowcaseItem =
  | 'pickaxe'
  | 'lantern'
  | 'cart'
  | 'jail'
  | 'crystal'
  | 'gold_chest'
  | 'rockfall';

export const SABOTEUR_3D_SHOWCASE_ITEMS: {
  id: Saboteur3DShowcaseItem;
  labelTh: string;
  descTh: string;
  emoji: string;
}[] = [
  {
    id: 'pickaxe',
    labelTh: 'อีเตอร์ขุดแร่ 3D (Pickaxe)',
    descTh: 'อุปกรณ์หลักสำหรับเจาะผนังหินในเหมือง หากถูกทุบพังจะวางไพ่อุโมงค์ไม่ได้',
    emoji: '⛏️',
  },
  {
    id: 'lantern',
    labelTh: 'ตะเกียงน้ำมันส่องทาง 3D (Lantern)',
    descTh: 'ตะเกียงทองเหลืองส่องสว่างในอุโมงค์มืด หากถูกทุบพังต้องซ่อมก่อนขุดต่อ',
    emoji: '🏮',
  },
  {
    id: 'cart',
    labelTh: 'รถรางขนแร่ทองคำ 3D (Minecart)',
    descTh: 'รถเข็นเหล็กล้อรางสำหรับขนหินและก้อนทองคำออกจากเหมืองลึก',
    emoji: '🛒',
  },
  {
    id: 'jail',
    labelTh: 'กรงขังเหล็กคนแคระ 3D (Dwarven Jail)',
    descTh: 'กรงเหล็ก Saboteur 2 ที่ขังคนแคระไม่ให้วางทางและอดส่วนแบ่งทองจนกว่าจะไขกุญแจ',
    emoji: '⛓️',
  },
  {
    id: 'gold_chest',
    labelTh: 'หีบขุมทองคำแท้ 3D (Gold Vault)',
    descTh: 'เป้าหมายสูงสุดที่ซ่อนอยู่ใน 1 ใน 3 การ์ดปลายเหมือง อัดแน่นด้วยก้อนทองคำเรืองแสง',
    emoji: '🪙',
  },
  {
    id: 'crystal',
    labelTh: 'ผลึกคริสตัลเรืองแสง 3D (Geologist Crystal)',
    descTh: 'แร่คริสตัลสีฟ้าไซแอนในอุโมงค์ที่ให้นักธรณีวิทยารับทองคำพิเศษตามจำนวนบนกระดาน',
    emoji: '💎',
  },
  {
    id: 'rockfall',
    labelTh: 'หินถล่ม & ระเบิดไดนาไมต์ 3D (Rockfall)',
    descTh: 'ก้อนหินยักษ์และแท่งระเบิดสำหรับถล่มช่องอุโมงค์ที่ขวางทางหรือตัดเส้นทางคู่แข่ง',
    emoji: '🪨',
  },
];

/**
 * 1) Procedural 3D Dwarven Pickaxe (อีเตอร์ขุดแร่ 3D):
 * Turned hickory wood handle, iron collar sleeve, and curved dual-pointed steel pick head.
 */
export function createProcedural3DPickaxe(
  broken = false,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.62,
    metalness: 0.1,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: broken ? 0x64748b : 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.9,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.85,
  });

  if (!broken) {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.046, 0.78, 14),
      woodMat
    );
    handle.position.y = 0.39;
    handle.castShadow = true;
    group.add(handle);
  } else {
    // Broken split handle halves
    const lowerHalf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.046, 0.38, 14),
      woodMat
    );
    lowerHalf.position.set(-0.06, 0.19, 0);
    lowerHalf.rotation.z = 0.25;
    group.add(lowerHalf);

    const upperHalf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.042, 0.38, 14),
      woodMat
    );
    upperHalf.position.set(0.08, 0.56, 0);
    upperHalf.rotation.z = -0.35;
    group.add(upperHalf);
  }

  // Iron socket collar at top of handle
  const collar = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.12, 0.11),
    brassMat
  );
  collar.position.set(broken ? 0.12 : 0, 0.68, 0);
  group.add(collar);

  // Curved Steel Pickaxe Head (Left & Right tapered spikes)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 0.58, 0),
    new THREE.Vector3(-0.16, 0.68, 0),
    new THREE.Vector3(0, 0.7, 0),
    new THREE.Vector3(0.16, 0.68, 0),
    new THREE.Vector3(0.36, 0.58, 0),
  ]);
  const headGeo = new THREE.TubeGeometry(curve, 24, 0.042, 10, false);
  const headMesh = new THREE.Mesh(headGeo, steelMat);
  if (broken) {
    headMesh.position.x = 0.12;
    headMesh.rotation.z = -0.32;
  }
  headMesh.castShadow = true;
  group.add(headMesh);

  // Sharp chisel tips on both ends
  const leftTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.042, 0.14, 10),
    steelMat
  );
  leftTip.position.set(-0.41, 0.54, 0);
  leftTip.rotation.z = Math.PI * 0.62;
  group.add(leftTip);

  const rightTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.042, 0.14, 10),
    steelMat
  );
  rightTip.position.set(0.41, 0.54, 0);
  rightTip.rotation.z = -Math.PI * 0.62;
  group.add(rightTip);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 2) Procedural 3D Miner's Oil Lantern (ตะเกียงน้ำมันส่องเหมือง 3D):
 * Brass oil reservoir base, glowing glass chimney globe, protective wire cage, and top bail handle.
 */
export function createProcedural3DMinerLantern(
  broken = false,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: broken ? 0x57534e : 0xd97706,
    roughness: 0.25,
    metalness: 0.88,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: broken ? 0x334155 : 0xfef08a,
    emissive: broken ? 0x000000 : 0xf59e0b,
    emissiveIntensity: broken ? 0 : 1.15,
    roughness: 0.15,
    transparent: true,
    opacity: broken ? 0.45 : 0.88,
  });

  // Oil Reservoir Base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.24, 0.12, 20),
    brassMat
  );
  base.position.y = 0.06;
  base.castShadow = true;
  group.add(base);

  // Glowing Glass Globe
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 20, 16),
    glassMat
  );
  globe.scale.set(1, 1.35, 1);
  globe.position.y = 0.3;
  group.add(globe);

  // Top Vent Cap & Bail Handle
  const topCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 0.12, 20),
    brassMat
  );
  topCap.position.y = 0.54;
  group.add(topCap);

  const wireRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.018, 10, 24, Math.PI),
    brassMat
  );
  wireRing.position.y = 0.54;
  group.add(wireRing);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 3) Procedural 3D Dwarven Ore Minecart (รถรางขนแร่ทองคำ 3D):
 * Trapezoidal riveted iron bucket, 4 flanged rail wheels on axles, and gold nuggets heaped inside.
 */
export function createProcedural3DMinecart(
  withGold = true,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.82,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.25,
    metalness: 0.92,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.18,
    metalness: 0.95,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
  });

  // Minecart Bucket Body
  const bucket = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.34, 0.42),
    ironMat
  );
  bucket.position.y = 0.28;
  bucket.castShadow = true;
  group.add(bucket);

  // Top Rim Reinforcement Band
  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.05, 0.46),
    wheelMat
  );
  rim.position.y = 0.44;
  group.add(rim);

  // 4 Flanged Steel Rail Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 18);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelOffsets: [number, number][] = [
    [-0.2, 0.22],
    [0.2, 0.22],
    [-0.2, -0.22],
    [0.2, -0.22],
  ];
  for (const [wx, wz] of wheelOffsets) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.position.set(wx, 0.11, wz);
    wheel.castShadow = true;
    group.add(wheel);
  }

  // Heaped Gold Nuggets inside Cart
  if (withGold) {
    const nuggetCoords: [number, number, number, number][] = [
      [-0.14, 0.47, 0.04, 0.11],
      [0.05, 0.49, -0.05, 0.13],
      [0.18, 0.46, 0.06, 0.1],
      [-0.02, 0.52, 0.08, 0.09],
    ];
    for (const [nx, ny, nz, r] of nuggetCoords) {
      const nugget = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 0),
        goldMat
      );
      nugget.position.set(nx, ny, nz);
      group.add(nugget);
    }
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * 4) Procedural 3D Iron Jail Cage (กรงขังเหล็ก Saboteur 2):
 * Stone floor plinth, 8 vertical iron bars, top ring frame, and brass padlock.
 */
export function createProcedural3DJailCage(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const barMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.32,
    metalness: 0.88,
  });
  const lockMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.9,
  });

  const baseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.06, 20),
    barMat
  );
  baseRing.position.y = 0.03;
  group.add(baseRing);

  const topRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.32, 0.06, 20),
    barMat
  );
  topRing.position.y = 0.56;
  group.add(topRing);

  const barGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.52, 10);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(Math.cos(angle) * 0.27, 0.29, Math.sin(angle) * 0.27);
    bar.castShadow = true;
    group.add(bar);
  }

  // Front Brass Padlock
  const padlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.13, 0.05),
    lockMat
  );
  padlock.position.set(0, 0.28, 0.29);
  group.add(padlock);

  group.scale.setScalar(scale);
  return group;
}

/**
 * 5) Procedural 3D Geologist Glowing Crystal Cluster (กลุ่มผลึกคริสตัลเรืองแสง 3D)
 */
export function createProcedural3DCrystalCluster(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.72,
    roughness: 0.12,
    metalness: 0.35,
  });

  const shards: {
    x: number;
    z: number;
    h: number;
    r: number;
    rx: number;
    rz: number;
  }[] = [
    { x: 0, z: 0, h: 0.38, r: 0.085, rx: 0.05, rz: -0.05 },
    { x: -0.1, z: 0.06, h: 0.26, r: 0.065, rx: 0.22, rz: 0.32 },
    { x: 0.1, z: -0.05, h: 0.28, r: 0.068, rx: -0.18, rz: -0.34 },
    { x: 0.04, z: 0.1, h: 0.21, r: 0.055, rx: 0.35, rz: -0.15 },
    { x: -0.07, z: -0.09, h: 0.22, r: 0.055, rx: -0.32, rz: 0.24 },
  ];

  for (const s of shards) {
    const geo = new THREE.ConeGeometry(s.r, s.h, 6);
    const mesh = new THREE.Mesh(geo, crystalMat);
    mesh.position.set(s.x, s.h * 0.45, s.z);
    mesh.rotation.set(s.rx, 0, s.rz);
    mesh.castShadow = true;
    group.add(mesh);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * 6) Procedural 3D Treasure Gold Chest & Nuggets (หีบสมบัติและก้อนทองคำ 3D)
 */
export function createProcedural3DGoldVault(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x713f12,
    roughness: 0.52,
    metalness: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.15,
    metalness: 0.96,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.48,
  });

  // Chest Base Box
  const chestBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.22, 0.34),
    woodMat
  );
  chestBase.position.y = 0.11;
  chestBase.castShadow = true;
  group.add(chestBase);

  // Golden Trim Bands
  const leftBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.23, 0.36),
    goldMat
  );
  leftBand.position.set(-0.18, 0.11, 0);
  group.add(leftBand);

  const rightBand = leftBand.clone();
  rightBand.position.x = 0.18;
  group.add(rightBand);

  // Mound of Sparkling 3D Gold Nuggets inside & around chest
  const nuggets: [number, number, number, number][] = [
    [0, 0.26, 0, 0.14],
    [-0.13, 0.24, 0.04, 0.11],
    [0.14, 0.24, -0.03, 0.11],
    [-0.06, 0.29, -0.06, 0.1],
    [0.07, 0.3, 0.06, 0.1],
  ];
  for (const [nx, ny, nz, r] of nuggets) {
    const n = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), goldMat);
    n.position.set(nx, ny, nz);
    n.castShadow = true;
    group.add(n);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * 7) Procedural 3D Rockfall Boulders & Dynamite Bundle (ก้อนหินถล่มและไดนาไมต์ 3D)
 */
export function createProcedural3DRockfallPile(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x57534e,
    roughness: 0.85,
    metalness: 0.08,
  });
  const tntMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.45,
  });

  const boulders: [number, number, number, number][] = [
    [0, 0.18, 0, 0.21],
    [-0.18, 0.13, 0.12, 0.15],
    [0.19, 0.14, -0.08, 0.16],
    [0.06, 0.11, 0.18, 0.12],
  ];
  for (const [bx, by, bz, r] of boulders) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rock.position.set(bx, by, bz);
    rock.rotation.set(bx * 3, by * 2, bz * 3);
    rock.castShadow = true;
    group.add(rock);
  }

  // Red Dynamite Stick wedged on top
  const tntStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.28, 12),
    tntMat
  );
  tntStick.position.set(0, 0.34, 0.06);
  tntStick.rotation.z = 0.45;
  group.add(tntStick);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Factory for the 360° 3D Dwarven Tool & Prop Inspector Turntable
 */
export function create3DShowcasePropById(
  itemId: Saboteur3DShowcaseItem,
  scale = 1
): THREE.Group {
  switch (itemId) {
    case 'pickaxe':
      return createProcedural3DPickaxe(false, scale);
    case 'lantern':
      return createProcedural3DMinerLantern(false, scale);
    case 'cart':
      return createProcedural3DMinecart(true, scale);
    case 'jail':
      return createProcedural3DJailCage(scale);
    case 'crystal':
      return createProcedural3DCrystalCluster(scale * 1.45);
    case 'gold_chest':
      return createProcedural3DGoldVault(scale * 1.25);
    case 'rockfall':
      return createProcedural3DRockfallPile(scale * 1.25);
  }
}

/**
 * Builds a single 3D Mine Tunnel Tile on the 9x5 Underground Grid:
 * - Carved basalt rock walls & sunken tunnel floor
 * - Wooden railroad ties & twin steel minecart rails along every open direction (N, E, S, W)
 * - Raised wooden bridge overpass for `isBridge` tiles
 * - Rock barrier & warning bar for `isDeadEnd` tiles
 * - Tall wooden mine entrance ladder & glowing lantern for `isStart` / `hasLadder` tiles
 * - Blue or Green metallic arched team door for `doorTeam` tiles
 * - Glowing cyan crystal cluster for `hasCrystal` tiles
 * - Unrevealed golden question-mark stone slab or revealed 3D Gold Chest for `isGoal` tiles
 */
export function create3DMineTileBlock(
  tile: SabPlacedTile,
  options: {
    tileSize: number;
    isTorchConnected: boolean;
    isHighlighted: boolean;
    privateHint?: 'gold' | 'stone';
  }
): THREE.Group {
  const group = new THREE.Group();
  const s = options.tileSize;

  const rockBlockMat = new THREE.MeshStandardMaterial({
    color: options.isHighlighted
      ? 0x451a03
      : options.isTorchConnected
      ? 0x29201b
      : 0x181310,
    roughness: 0.78,
    metalness: 0.1,
  });

  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(s * 0.94, 0.14, s * 0.94),
    rockBlockMat
  );
  floorSlab.position.y = 0.07;
  floorSlab.receiveShadow = true;
  floorSlab.castShadow = true;
  group.add(floorSlab);

  // Corner rock pillars to give each tunnel tile a carved 3D dungeon-cavern silhouette
  const pillarWallMat = new THREE.MeshStandardMaterial({
    color: options.isTorchConnected ? 0x3b2d25 : 0x211a16,
    roughness: 0.85,
    metalness: 0.08,
  });
  const cornerDist = s * 0.34;
  const cornerGeo = new THREE.BoxGeometry(s * 0.24, 0.26, s * 0.24);
  const corners: [number, number][] = [
    [-cornerDist, -cornerDist],
    [cornerDist, -cornerDist],
    [-cornerDist, cornerDist],
    [cornerDist, cornerDist],
  ];
  for (const [cx, cz] of corners) {
    const cMesh = new THREE.Mesh(cornerGeo, pillarWallMat);
    cMesh.position.set(cx, 0.2, cz);
    cMesh.castShadow = true;
    cMesh.receiveShadow = true;
    group.add(cMesh);
  }

  // Case A: Unrevealed Goal Card at right end of the mine (x = 8, y = 0 / 2 / 4)
  if (tile.isGoal && !tile.revealed) {
    const isHintGold = options.privateHint === 'gold';
    const isHintStone = options.privateHint === 'stone';

    const vaultMat = new THREE.MeshStandardMaterial({
      color: isHintGold ? 0xd97706 : isHintStone ? 0x475569 : 0x78350f,
      roughness: isHintGold ? 0.28 : 0.42,
      metalness: isHintGold ? 0.78 : 0.52,
      emissive: isHintGold ? 0xb45309 : 0x000000,
      emissiveIntensity: isHintGold ? 0.35 : 0,
    });
    const trimGoldMat = new THREE.MeshStandardMaterial({
      color: isHintStone ? 0x94a3b8 : 0xfbbf24,
      roughness: 0.2,
      metalness: 0.92,
      emissive: isHintGold ? 0xf59e0b : isHintStone ? 0x334155 : 0xd97706,
      emissiveIntensity: isHintGold ? 0.72 : isHintStone ? 0.15 : 0.35,
    });

    const vaultLid = new THREE.Mesh(
      new THREE.BoxGeometry(s * 0.78, 0.22, s * 0.78),
      vaultMat
    );
    vaultLid.position.y = 0.22;
    vaultLid.castShadow = true;
    group.add(vaultLid);

    const emblemRing = new THREE.Mesh(
      new THREE.TorusGeometry(s * 0.23, 0.034, 12, 24),
      trimGoldMat
    );
    emblemRing.rotation.x = Math.PI / 2;
    emblemRing.position.y = 0.34;
    group.add(emblemRing);

    if (isHintGold) {
      // Private gold hint emblem floating clearly on the player's own phone
      const miniGold = createProcedural3DGoldVault(0.54);
      miniGold.position.y = 0.34;
      group.add(miniGold);
    } else if (isHintStone) {
      // Private stone hint emblem (gray rocks, no dynamite)
      const rockHintMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.82,
        metalness: 0.1,
      });
      const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), rockHintMat);
      r1.position.set(-0.05, 0.4, 0.02);
      group.add(r1);
      const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), rockHintMat);
      r2.position.set(0.08, 0.38, -0.04);
      group.add(r2);
    } else {
      const centerGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        trimGoldMat
      );
      centerGem.position.y = 0.38;
      group.add(centerGem);
    }

    return group;
  }

  const geo = getOrientedPathGeometry(tile.cardId, tile.rotated);
  if (!geo) return group;

  const { def, openDirs } = geo;

  // Materials for 3D Minecart Rails & Wooden Sleepers
  const railMat = new THREE.MeshStandardMaterial({
    color: options.isTorchConnected ? 0xe2e8f0 : 0x64748b,
    roughness: 0.25,
    metalness: 0.88,
  });
  const tieWoodMat = new THREE.MeshStandardMaterial({
    color: options.isTorchConnected ? 0x92400e : 0x451a03,
    roughness: 0.65,
  });
  const gravelFloorMat = new THREE.MeshStandardMaterial({
    color: options.isTorchConnected ? 0xb48a5a : 0x574638,
    roughness: 0.8,
  });

  // Center junction hub floor
  const hubPad = new THREE.Mesh(
    new THREE.CylinderGeometry(s * 0.22, s * 0.24, 0.03, 16),
    gravelFloorMat
  );
  hubPad.position.y = 0.15;
  group.add(hubPad);

  // Build 3D Rail Tracks extending toward each open direction (N, E, S, W)
  const dirVectors: Record<
    SabDirection,
    { dx: number; dz: number; rotY: number }
  > = {
    N: { dx: 0, dz: -1, rotY: 0 },
    S: { dx: 0, dz: 1, rotY: 0 },
    E: { dx: 1, dz: 0, rotY: Math.PI / 2 },
    W: { dx: -1, dz: 0, rotY: Math.PI / 2 },
  };

  const armLen = def.isDeadEnd ? s * 0.28 : s * 0.46;

  openDirs.forEach((dir) => {
    const v = dirVectors[dir];
    const armGroup = new THREE.Group();
    armGroup.position.set(
      v.dx * (armLen * 0.5),
      0.15,
      v.dz * (armLen * 0.5)
    );
    armGroup.rotation.y = v.rotY;

    // Gravel roadbed
    const roadbed = new THREE.Mesh(
      new THREE.BoxGeometry(s * 0.28, 0.02, armLen),
      gravelFloorMat
    );
    armGroup.add(roadbed);

    // Twin Steel Rails
    const leftRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.032, armLen),
      railMat
    );
    leftRail.position.set(-s * 0.075, 0.02, 0);
    armGroup.add(leftRail);

    const rightRail = leftRail.clone();
    rightRail.position.x = s * 0.075;
    armGroup.add(rightRail);

    // Wooden sleepers (ties)
    for (const tz of [-armLen * 0.32, 0, armLen * 0.32]) {
      const sleeper = new THREE.Mesh(
        new THREE.BoxGeometry(s * 0.24, 0.024, 0.042),
        tieWoodMat
      );
      sleeper.position.set(0, 0.01, tz);
      armGroup.add(sleeper);
    }

    group.add(armGroup);
  });

  // Closed directions get a carved rock wall barrier along the tile edge
  (['N', 'E', 'S', 'W'] as SabDirection[]).forEach((dir) => {
    if (openDirs.has(dir)) return;
    const v = dirVectors[dir];
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(s * 0.36, 0.22, s * 0.14),
      pillarWallMat
    );
    wall.position.set(v.dx * (s * 0.38), 0.18, v.dz * (s * 0.38));
    wall.rotation.y = v.rotY;
    wall.castShadow = true;
    group.add(wall);
  });

  // Special Feature 1: Dead-End Cave-In Barrier (`isDeadEnd`)
  if (def.isDeadEnd) {
    const rubble = createProcedural3DRockfallPile(0.62);
    rubble.position.y = 0.15;
    group.add(rubble);
  }

  // Special Feature 2: 2-Level Overpass Wooden Bridge (`isBridge`)
  if (def.isBridge) {
    const bridgeDeck = new THREE.Mesh(
      new THREE.BoxGeometry(s * 0.3, 0.045, s * 0.76),
      tieWoodMat
    );
    bridgeDeck.position.y = 0.31;
    bridgeDeck.castShadow = true;
    group.add(bridgeDeck);
  }

  // Special Feature 3: Start Ladder or Shortcut Tunnel Ladder (`isStart` / `hasLadder`)
  if (tile.isStart || def.hasLadder) {
    const ladderGroup = new THREE.Group();
    const ladderMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.35,
      metalness: 0.4,
    });

    const leftPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.62, 10),
      ladderMat
    );
    leftPole.position.set(-0.1, 0.42, 0);
    ladderGroup.add(leftPole);

    const rightPole = leftPole.clone();
    rightPole.position.x = 0.1;
    ladderGroup.add(rightPole);

    for (let r = 0; r < 5; r++) {
      const rung = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.21, 8),
        ladderMat
      );
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.2 + r * 0.11, 0);
      ladderGroup.add(rung);
    }
    ladderGroup.rotation.x = -0.18;
    group.add(ladderGroup);

    // Warm torch lantern beside the ladder
    const miniLantern = createProcedural3DMinerLantern(false, 0.48);
    miniLantern.position.set(0.24, 0.15, 0.18);
    group.add(miniLantern);
  }

  // Special Feature 4: Blue or Green Team Door Gate (`doorTeam`)
  if (def.doorTeam) {
    const doorGroup = create3DTeamDoorGate(def.doorTeam, s);
    doorGroup.position.y = 0.15;
    group.add(doorGroup);
  }

  // Special Feature 5: Geologist Glowing Cyan Crystal Cluster (`hasCrystal`)
  if (def.hasCrystal) {
    const crystal = createProcedural3DCrystalCluster(0.72);
    crystal.position.set(0.18, 0.15, -0.16);
    group.add(crystal);
  }

  // Special Feature 6: Revealed Goal Card (3D Gold Chest Vault vs Empty Stone Chamber)
  if (tile.isGoal && tile.revealed) {
    if (tile.cardId === 'goal_gold') {
      const goldChest = createProcedural3DGoldVault(0.85);
      goldChest.position.y = 0.16;
      group.add(goldChest);
    } else {
      const stoneBoulders = createProcedural3DRockfallPile(0.68);
      stoneBoulders.position.y = 0.15;
      group.add(stoneBoulders);
    }
  }

  return group;
}

function create3DTeamDoorGate(
  team: SabDoorTeam,
  tileSize: number
): THREE.Group {
  const group = new THREE.Group();
  const isBlue = team === 'blue';
  const colorHex = isBlue ? 0x2563eb : 0x10b981;

  const doorMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.72,
  });

  const archFrame = new THREE.Mesh(
    new THREE.TorusGeometry(tileSize * 0.22, 0.038, 12, 24, Math.PI),
    doorMat
  );
  archFrame.position.y = 0.18;
  archFrame.castShadow = true;
  group.add(archFrame);

  const gatePanel = new THREE.Mesh(
    new THREE.BoxGeometry(tileSize * 0.36, 0.32, 0.055),
    doorMat
  );
  gatePanel.position.y = 0.16;
  group.add(gatePanel);

  return group;
}

/**
 * Safely disposes all geometries and materials inside a Three.js subtree
 * to prevent GPU memory leaks during frequent mobile card/grid updates.
 */
export function disposeThreeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

/**
 * Procedural 3D Dwarf Mining Helmet with glowing headlamp
 */
export function createProcedural3DMinerHelmet(
  colorHex: number,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.32,
    metalness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.88,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.15,
    roughness: 0.15,
  });

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    shellMat
  );
  dome.position.y = 0.12;
  dome.castShadow = true;
  group.add(dome);

  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.29, 0.04, 20),
    shellMat
  );
  brim.position.y = 0.12;
  group.add(brim);

  const lampHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.065, 0.08, 14),
    brassMat
  );
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 0.24, 0.22);
  group.add(lampHousing);

  const lampLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 12, 10),
    lampGlowMat
  );
  lampLens.position.set(0, 0.24, 0.255);
  group.add(lampLens);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Ornate Golden Jail Key (ปลดกรงขัง)
 */
export function createProcedural3DGoldenKey(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.94,
    emissive: 0xd97706,
    emissiveIntensity: 0.32,
  });

  const bow = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.032, 12, 24),
    goldMat
  );
  bow.position.set(-0.26, 0.32, 0);
  bow.castShadow = true;
  group.add(bow);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.52, 12),
    goldMat
  );
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0.12, 0.32, 0);
  shaft.castShadow = true;
  group.add(shaft);

  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.035), goldMat);
  tooth1.position.set(0.24, 0.24, 0);
  group.add(tooth1);

  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.095, 0.035), goldMat);
  tooth2.position.set(0.33, 0.26, 0);
  group.add(tooth2);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Procedural 3D Brass Magnifying Lens & Treasure Scroll (Map / Inspect)
 */
export function createProcedural3DMagnifierMap(
  isGoldMap: boolean,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    roughness: 0.62,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: isGoldMap ? 0xfef08a : 0x67e8f9,
    emissive: isGoldMap ? 0xf59e0b : 0x06b6d4,
    emissiveIntensity: 0.55,
    roughness: 0.1,
    transparent: true,
    opacity: 0.78,
  });

  // Parchment scroll base for Map card
  if (isGoldMap) {
    const scrollMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.78,
    });
    const scroll = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.035, 0.42),
      scrollMat
    );
    scroll.position.y = 0.04;
    scroll.receiveShadow = true;
    group.add(scroll);

    const rollL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.44, 14),
      scrollMat
    );
    rollL.rotation.x = Math.PI / 2;
    rollL.position.set(-0.29, 0.055, 0);
    group.add(rollL);

    const rollR = rollL.clone();
    rollR.position.x = 0.29;
    group.add(rollR);
  }

  // Angled Magnifying Glass hovering above
  const glassGroup = new THREE.Group();
  glassGroup.position.set(0.04, 0.34, 0.02);
  glassGroup.rotation.set(0.28, -0.35, -0.25);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.028, 12, 28),
    brassMat
  );
  rim.castShadow = true;
  glassGroup.add(rim);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.025, 22),
    lensMat
  );
  lens.rotation.x = Math.PI / 2;
  glassGroup.add(lens);

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.032, 0.28, 12),
    woodMat
  );
  handle.position.set(0, -0.31, 0);
  glassGroup.add(handle);

  group.add(glassGroup);
  group.scale.setScalar(scale);
  return group;
}

function createSingleTool3D(
  tool: SabToolType,
  broken: boolean,
  scale = 1
): THREE.Group {
  if (tool === 'pickaxe') return createProcedural3DPickaxe(broken, scale);
  if (tool === 'lantern') return createProcedural3DMinerLantern(broken, scale);
  const cart = createProcedural3DMinecart(!broken, scale);
  if (broken) {
    cart.rotation.z = 0.28;
    cart.position.y = 0.06;
  }
  return cart;
}

/**
 * Builds a procedural 3D preview model for ANY Saboteur 2 card (Path or Action)
 * for mobile hand previews and long-press card inspection.
 */
export function create3DModelForSabCard(
  cardId: string,
  rotated = false,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const def = getSabCardDef(cardId);

  if (!def) {
    group.add(createProcedural3DPickaxe(false, scale));
    return group;
  }

  if (def.kind === 'path') {
    const dummyTile: SabPlacedTile = {
      x: 0,
      y: 0,
      cardId,
      rotated,
    };
    const tileBlock = create3DMineTileBlock(dummyTile, {
      tileSize: 1.05,
      isTorchConnected: true,
      isHighlighted: false,
    });
    tileBlock.scale.setScalar(scale);
    group.add(tileBlock);
    return group;
  }

  switch (def.actionType) {
    case 'break_tool': {
      const tool = def.tools?.[0] || 'pickaxe';
      const model = createSingleTool3D(tool, true, 1.05 * scale);
      group.add(model);

      // Crimson sabotage warning ring under broken tool
      const crackRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.42 * scale, 0.024 * scale, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 0.8,
        })
      );
      crackRing.rotation.x = Math.PI / 2;
      crackRing.position.y = 0.02;
      group.add(crackRing);
      break;
    }

    case 'fix_tool': {
      const tools = def.tools && def.tools.length > 0 ? def.tools : ['pickaxe' as SabToolType];
      if (tools.length === 1) {
        group.add(createSingleTool3D(tools[0], false, 1.05 * scale));
      } else {
        const left = createSingleTool3D(tools[0], false, 0.8 * scale);
        left.position.set(-0.28 * scale, 0, 0);
        group.add(left);
        const right = createSingleTool3D(tools[1], false, 0.8 * scale);
        right.position.set(0.28 * scale, 0, 0);
        group.add(right);
      }

      const healRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.46 * scale, 0.024 * scale, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 0.78,
        })
      );
      healRing.rotation.x = Math.PI / 2;
      healRing.position.y = 0.02;
      group.add(healRing);
      break;
    }

    case 'jail':
      group.add(createProcedural3DJailCage(1.1 * scale));
      break;

    case 'free_jail':
      group.add(createProcedural3DGoldenKey(1.15 * scale));
      break;

    case 'rockfall':
      group.add(createProcedural3DRockfallPile(1.22 * scale));
      break;

    case 'map':
      group.add(createProcedural3DMagnifierMap(true, 1.15 * scale));
      break;

    case 'inspect':
      group.add(createProcedural3DMagnifierMap(false, 1.15 * scale));
      break;

    case 'theft': {
      group.add(createProcedural3DGoldVault(1.12 * scale));
      const thiefRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.45 * scale, 0.026 * scale, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0xa855f7,
          emissive: 0x7e22ce,
          emissiveIntensity: 0.8,
        })
      );
      thiefRing.rotation.x = Math.PI / 2;
      thiefRing.position.y = 0.02;
      group.add(thiefRing);
      break;
    }

    case 'hands_off': {
      const vault = createProcedural3DGoldVault(0.95 * scale);
      vault.position.z = -0.06 * scale;
      group.add(vault);

      const shieldMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.85,
      });
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22 * scale, 0.16 * scale, 0.05 * scale, 6),
        shieldMat
      );
      shield.rotation.x = Math.PI / 2;
      shield.position.set(0, 0.25 * scale, 0.26 * scale);
      group.add(shield);
      break;
    }

    case 'swap_hats': {
      const blueHat = createProcedural3DMinerHelmet(0x2563eb, 0.88 * scale);
      blueHat.position.set(-0.24 * scale, 0.04, 0.05);
      blueHat.rotation.y = 0.45;
      group.add(blueHat);

      const greenHat = createProcedural3DMinerHelmet(0x10b981, 0.88 * scale);
      greenHat.position.set(0.24 * scale, 0.04, -0.05);
      greenHat.rotation.y = -0.45;
      group.add(greenHat);
      break;
    }

    case 'swap_hands': {
      const cardMatA = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.3,
        metalness: 0.45,
      });
      const cardMatB = new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        roughness: 0.3,
        metalness: 0.45,
      });
      const cardGeo = new THREE.BoxGeometry(0.32 * scale, 0.44 * scale, 0.03 * scale);
      const cA = new THREE.Mesh(cardGeo, cardMatA);
      cA.position.set(-0.18 * scale, 0.28 * scale, 0.06 * scale);
      cA.rotation.set(-0.12, 0.25, 0.18);
      group.add(cA);

      const cB = new THREE.Mesh(cardGeo, cardMatB);
      cB.position.set(0.18 * scale, 0.28 * scale, -0.06 * scale);
      cB.rotation.set(0.12, -0.25, -0.18);
      group.add(cB);
      break;
    }
  }

  return group;
}

/**
 * Procedural 3D model for Private Map Goal Reveal on mobile:
 * Radiant 3D Gold Treasure Vault vs. Empty Gray Stone Chamber Boulders.
 */
export function create3DPrivateGoalRevealModel(
  isGold: boolean,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  if (isGold) {
    const chest = createProcedural3DGoldVault(1.25 * scale);
    group.add(chest);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.5 * scale, 0.025 * scale, 12, 32),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.02;
    group.add(halo);
  } else {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.88,
      metalness: 0.08,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.92,
      metalness: 0.05,
    });
    const rocks: [number, number, number, number, boolean][] = [
      [0, 0.22, 0, 0.26, false],
      [-0.22, 0.15, 0.14, 0.17, true],
      [0.23, 0.16, -0.1, 0.18, false],
      [0.08, 0.12, 0.22, 0.14, true],
      [-0.14, 0.13, -0.18, 0.13, false],
    ];
    for (const [rx, ry, rz, r, dark] of rocks) {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * scale, 0),
        dark ? darkStoneMat : stoneMat
      );
      m.position.set(rx * scale, ry * scale, rz * scale);
      m.rotation.set(rx * 2.4, ry * 1.9, rz * 2.2);
      m.castShadow = true;
      group.add(m);
    }
  }

  return group;
}

/**
 * Glowing Golden 3D Placement Pedestal on valid empty grid coordinates
 * with subtle translucent preview of the selected path card's open arms!
 */
export function create3DValidPlacementPedestal(
  tileSize: number,
  previewCardId?: string | null,
  rotated = false
): THREE.Group {
  const group = new THREE.Group();
  const s = tileSize;

  const padMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    transparent: true,
    opacity: 0.34,
  });
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(s * 0.88, 0.06, s * 0.88),
    padMat
  );
  pad.position.y = 0.04;
  group.add(pad);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });

  // Glowing golden perimeter ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(s * 0.38, 0.026, 8, 24),
    frameMat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.09;
  group.add(ring);

  // Subtle ghost rail indicator matching selected card's oriented open directions
  if (previewCardId) {
    const oriented = getOrientedPathGeometry(previewCardId, rotated);
    if (oriented) {
      const ghostRailMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.72,
      });
      const dirVectors: Record<
        SabDirection,
        { dx: number; dz: number; rotY: number }
      > = {
        N: { dx: 0, dz: -1, rotY: 0 },
        S: { dx: 0, dz: 1, rotY: 0 },
        E: { dx: 1, dz: 0, rotY: Math.PI / 2 },
        W: { dx: -1, dz: 0, rotY: Math.PI / 2 },
      };
      const armLen = oriented.def.isDeadEnd ? s * 0.24 : s * 0.42;
      oriented.openDirs.forEach((dir) => {
        const v = dirVectors[dir];
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(s * 0.14, 0.032, armLen),
          ghostRailMat
        );
        bar.position.set(v.dx * (armLen * 0.5), 0.11, v.dz * (armLen * 0.5));
        bar.rotation.y = v.rotY;
        group.add(bar);
      });
    }
  }

  // Hovering golden beacon diamond in center (animated via userData.floatMarker)
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(s * 0.13, 0),
    frameMat
  );
  beacon.position.y = 0.28;
  beacon.userData = { floatMarker: true, baseY: 0.28 };
  group.add(beacon);

  // Invisible generous touch hitbox covering full cell for forgiving finger taps
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(s * 0.96, 0.42, s * 0.96),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.21;
  group.add(hitbox);

  return group;
}

/**
 * Hovering 3D Target Beacon for Rockfall (orange) or Map Goal Peek (amber)
 */
export function create3DTargetBeacon(
  kind: 'rockfall' | 'map',
  tileSize: number
): THREE.Group {
  const group = new THREE.Group();
  const s = tileSize;
  const isRock = kind === 'rockfall';

  const beaconMat = new THREE.MeshStandardMaterial({
    color: isRock ? 0xfb923c : 0xfde047,
    emissive: isRock ? 0xea580c : 0xf59e0b,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(s * 0.45, 0.032, 10, 28),
    beaconMat
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.36;
  halo.userData = { pulseRing: true };
  group.add(halo);

  const marker = new THREE.Mesh(
    isRock
      ? new THREE.DodecahedronGeometry(s * 0.14, 0)
      : new THREE.OctahedronGeometry(s * 0.15, 0),
    beaconMat
  );
  marker.position.y = 0.56;
  marker.userData = { floatMarker: true, baseY: 0.56 };
  group.add(marker);

  // Invisible touch hitbox above tile so tapping the tile or beacon always hits cleanly
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(s * 0.96, 0.72, s * 0.96),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.36;
  group.add(hitbox);

  return group;
}

