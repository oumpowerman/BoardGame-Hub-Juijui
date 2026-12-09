import * as THREE from 'three';
import { SabDirection, SabDoorTeam } from '../../../../data/saboteurCards';
import {
  SabPlacedTile,
  getOrientedPathGeometry,
} from '../../../../utils/saboteurEngine';
import {
  createProcedural3DCrystalCluster,
  createProcedural3DGoldVault,
  createProcedural3DMinerLantern,
  createProcedural3DRockfallPile,
} from './saboteurProps';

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
      const miniGold = createProcedural3DGoldVault(0.54);
      miniGold.position.y = 0.34;
      group.add(miniGold);
    } else if (isHintStone) {
      const rockHintMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.82,
        metalness: 0.1,
      });
      const r1 = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.11, 0),
        rockHintMat
      );
      r1.position.set(-0.05, 0.4, 0.02);
      group.add(r1);
      const r2 = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.085, 0),
        rockHintMat
      );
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

    const goalHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(s * 0.96, 0.62, s * 0.96),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    );
    goalHitbox.position.y = 0.31;
    group.add(goalHitbox);

    return group;
  }

  const geo = getOrientedPathGeometry(tile.cardId, tile.rotated);
  if (!geo) return group;

  const { def, openDirs } = geo;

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

  const hubPad = new THREE.Mesh(
    new THREE.CylinderGeometry(s * 0.22, s * 0.24, 0.03, 16),
    gravelFloorMat
  );
  hubPad.position.y = 0.15;
  group.add(hubPad);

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

    const roadbed = new THREE.Mesh(
      new THREE.BoxGeometry(s * 0.28, 0.02, armLen),
      gravelFloorMat
    );
    armGroup.add(roadbed);

    const leftRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.032, armLen),
      railMat
    );
    leftRail.position.set(-s * 0.075, 0.02, 0);
    armGroup.add(leftRail);

    const rightRail = leftRail.clone();
    rightRail.position.x = s * 0.075;
    armGroup.add(rightRail);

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

  if (def.isDeadEnd) {
    const rubble = createProcedural3DRockfallPile(0.62);
    rubble.position.y = 0.15;
    group.add(rubble);
  }

  if (def.isBridge) {
    const bridgeDeck = new THREE.Mesh(
      new THREE.BoxGeometry(s * 0.3, 0.045, s * 0.76),
      tieWoodMat
    );
    bridgeDeck.position.y = 0.31;
    bridgeDeck.castShadow = true;
    group.add(bridgeDeck);
  }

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

    const miniLantern = createProcedural3DMinerLantern(false, 0.48);
    miniLantern.position.set(0.24, 0.15, 0.18);
    group.add(miniLantern);
  }

  if (def.doorTeam) {
    const doorGroup = create3DTeamDoorGate(def.doorTeam, s);
    doorGroup.position.y = 0.15;
    group.add(doorGroup);
  }

  if (def.hasCrystal) {
    const crystal = createProcedural3DCrystalCluster(0.72);
    crystal.position.set(0.18, 0.15, -0.16);
    group.add(crystal);
  }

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

  const tileHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(s * 0.96, 0.52, s * 0.96),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  tileHitbox.position.y = 0.26;
  group.add(tileHitbox);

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

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(s * 0.38, 0.026, 8, 24),
    frameMat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.09;
  group.add(ring);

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

  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(s * 0.13, 0),
    frameMat
  );
  beacon.position.y = 0.28;
  beacon.userData = { floatMarker: true, baseY: 0.28 };
  group.add(beacon);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(s * 0.96, 0.48, s * 0.96),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  hitbox.position.y = 0.24;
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

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(s * 0.96, 0.72, s * 0.96),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  hitbox.position.y = 0.36;
  group.add(hitbox);

  return group;
}
