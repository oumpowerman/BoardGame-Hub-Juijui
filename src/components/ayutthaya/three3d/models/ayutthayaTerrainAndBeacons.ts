import * as THREE from 'three';
import { AyutthayaTerrainId } from '../../../../data/ayutthayaData';
import {
  AYU_HEX_WORLD_RADIUS,
  Ayutthaya3DShowcaseId,
  getNumberTokenTexture,
  getTerrainTopTexture,
} from './ayutthayaTexturesAndMeta';
import {
  create3DAyutthayaDie,
  create3DCanalRoad,
  create3DGoldenCitadel,
  create3DMonsoonStorm,
  create3DThaiVillage,
  create3DTradeJunkShip,
  getDieTargetEulerForValue,
} from './ayutthayaStructures';

/**
 * Adds biome-specific procedural 3D props around the perimeter of a hex tile
 * while leaving the central radius (r < 0.42) clear for the raised Number Token.
 */
function populateTerrainBiomeProps(
  group: THREE.Group,
  terrain: AyutthayaTerrainId,
  hexId: number
): void {
  const seedAngle = (hexId * 1.618) % (Math.PI * 2);
  const GROUND_Y = 0.21;

  if (terrain === 'rice') {
    const stalkMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.68,
      metalness: 0.08,
    });
    const barnWoodMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.7,
    });
    const barnRoofMat = new THREE.MeshStandardMaterial({
      color: 0xa16207,
      roughness: 0.58,
    });

    for (let i = 0; i < 6; i++) {
      const ang = seedAngle + (i / 6) * Math.PI * 2;
      const rad = 0.68 + (i % 2) * 0.11;
      const sheaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.22, 8),
        stalkMat
      );
      sheaf.position.set(
        Math.cos(ang) * rad,
        GROUND_Y + 0.11,
        Math.sin(ang) * rad
      );
      sheaf.castShadow = true;
      group.add(sheaf);
    }

    const bx = Math.cos(seedAngle + 0.5) * 0.68;
    const bz = Math.sin(seedAngle + 0.5) * 0.68;
    const barn = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.14, 0.16),
      barnWoodMat
    );
    barn.position.set(bx, GROUND_Y + 0.07, bz);
    barn.rotation.y = seedAngle;
    barn.castShadow = true;
    group.add(barn);

    const bRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.12, 4),
      barnRoofMat
    );
    bRoof.position.set(bx, GROUND_Y + 0.195, bz);
    bRoof.rotation.y = seedAngle + Math.PI / 4;
    bRoof.castShadow = true;
    group.add(bRoof);
    return;
  }

  if (terrain === 'teak') {
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3415,
      roughness: 0.85,
    });
    const leafDarkMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.66,
    });
    const leafBrightMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.6,
    });

    for (let i = 0; i < 6; i++) {
      const ang = seedAngle + (i / 6) * Math.PI * 2;
      const rad = i % 2 === 0 ? 0.66 : 0.78;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      const hScale = 0.88 + ((hexId + i) % 3) * 0.14;

      const trunkH = 0.22 * hScale;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.048, trunkH, 8),
        trunkMat
      );
      trunk.position.set(tx, GROUND_Y + trunkH * 0.5, tz);
      group.add(trunk);

      const canopy1 = new THREE.Mesh(
        new THREE.ConeGeometry(0.175 * hScale, 0.28 * hScale, 8),
        i % 2 === 0 ? leafDarkMat : leafBrightMat
      );
      canopy1.position.set(tx, GROUND_Y + trunkH * 0.75 + 0.13 * hScale, tz);
      canopy1.castShadow = true;
      group.add(canopy1);

      const canopy2 = new THREE.Mesh(
        new THREE.ConeGeometry(0.125 * hScale, 0.22 * hScale, 8),
        leafBrightMat
      );
      canopy2.position.set(tx, GROUND_Y + trunkH * 0.75 + 0.28 * hScale, tz);
      group.add(canopy2);
    }
    return;
  }

  if (terrain === 'silk') {
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.62,
    });
    const goldRodMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.85,
    });
    const silkMats = [
      new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        roughness: 0.34,
        metalness: 0.18,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xc026d3,
        roughness: 0.34,
        metalness: 0.18,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.3,
        metalness: 0.38,
      }),
    ];

    for (let i = 0; i < 4; i++) {
      const ang = seedAngle + (i / 4) * Math.PI * 2 + 0.2;
      const rad = 0.68;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;

      const frame = new THREE.Group();
      frame.position.set(sx, GROUND_Y, sz);
      frame.rotation.y = -ang;

      const p1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.29, 8),
        postMat
      );
      p1.position.set(-0.1, 0.145, 0);
      frame.add(p1);

      const p2 = p1.clone();
      p2.position.x = 0.1;
      frame.add(p2);

      const topBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8),
        goldRodMat
      );
      topBar.rotation.z = Math.PI / 2;
      topBar.position.y = 0.285;
      frame.add(topBar);

      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(0.185, 0.21, 0.032),
        silkMats[i % silkMats.length]
      );
      cloth.position.y = 0.175;
      cloth.castShadow = true;
      frame.add(cloth);

      group.add(frame);
    }
    return;
  }

  if (terrain === 'brick') {
    const clayMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.76,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.1,
    });

    for (let i = 0; i < 3; i++) {
      const ang = seedAngle + (i / 3) * Math.PI * 2;
      const kx = Math.cos(ang) * 0.68;
      const kz = Math.sin(ang) * 0.68;

      const kiln = new THREE.Mesh(
        new THREE.SphereGeometry(
          0.165,
          14,
          10,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.52
        ),
        clayMat
      );
      kiln.position.set(kx, GROUND_Y, kz);
      kiln.castShadow = true;
      group.add(kiln);

      const flue = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.055, 0.05, 10),
        clayMat
      );
      flue.position.set(kx, GROUND_Y + 0.17, kz);
      group.add(flue);

      const ember = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.075, 0.06),
        emberMat
      );
      ember.position.set(
        kx - Math.cos(ang) * 0.125,
        GROUND_Y + 0.038,
        kz - Math.sin(ang) * 0.125
      );
      ember.rotation.y = -ang;
      group.add(ember);

      const stack = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.095, 0.12),
        brickMat
      );
      stack.position.set(
        Math.cos(ang + 0.52) * 0.72,
        GROUND_Y + 0.048,
        Math.sin(ang + 0.52) * 0.72
      );
      stack.rotation.y = ang;
      stack.castShadow = true;
      group.add(stack);
    }
    return;
  }

  if (terrain === 'spices') {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.82,
      metalness: 0.18,
    });
    const tinMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.94,
    });
    const spiceUrnMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.38,
      metalness: 0.34,
    });

    for (let i = 0; i < 4; i++) {
      const ang = seedAngle + (i / 4) * Math.PI * 2;
      const mx = Math.cos(ang) * 0.68;
      const mz = Math.sin(ang) * 0.68;
      const h = 0.36 + (i % 2) * 0.16;

      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.24, h, 6), rockMat);
      peak.position.set(mx, GROUND_Y + h * 0.48, mz);
      peak.rotation.y = ang;
      peak.castShadow = true;
      group.add(peak);

      const ore = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.075, 0),
        i % 2 === 0 ? tinMat : spiceUrnMat
      );
      ore.position.set(
        Math.cos(ang + 0.42) * 0.72,
        GROUND_Y + 0.06,
        Math.sin(ang + 0.42) * 0.72
      );
      group.add(ore);
    }
    return;
  }

  const poolMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.1,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.6, 0.026, 24),
    poolMat
  );
  pool.position.y = GROUND_Y + 0.013;
  group.add(pool);

  const padMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.55,
  });
  const lotusMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xdb2777,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const reedMat = new THREE.MeshStandardMaterial({
    color: 0xca8a04,
    roughness: 0.75,
  });

  for (let i = 0; i < 4; i++) {
    const ang = seedAngle + (i / 4) * Math.PI * 2;
    const lx = Math.cos(ang) * 0.34;
    const lz = Math.sin(ang) * 0.34;
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.01, 12),
      padMat
    );
    pad.position.set(lx, GROUND_Y + 0.032, lz);
    group.add(pad);

    if (i % 2 === 0) {
      const lotus = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.036, 0),
        lotusMat
      );
      lotus.position.set(lx, GROUND_Y + 0.056, lz);
      group.add(lotus);
    }

    const reed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.018, 0.2, 6),
      reedMat
    );
    reed.position.set(
      Math.cos(ang + 0.4) * 0.64,
      GROUND_Y + 0.1,
      Math.sin(ang + 0.4) * 0.64
    );
    reed.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.12;
    group.add(reed);
  }
}

/**
 * Procedural 3D Hex Island Tile (1 of 19 Chao Phraya Hexes)
 */
export function create3DAyutthayaHexTile(options: {
  hexId: number;
  terrain: AyutthayaTerrainId;
  numberToken: number | null;
  isRolledMatch: boolean;
  isSelectableMonsoon: boolean;
  maxAnisotropy?: number;
}): THREE.Group {
  const group = new THREE.Group();
  const r = AYU_HEX_WORLD_RADIUS * 0.965;

  const bankMat = new THREE.MeshStandardMaterial({
    color: 0x5c422a,
    roughness: 0.86,
    metalness: 0.06,
  });
  const bankBase = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.035, 0.22, 6),
    bankMat
  );
  bankBase.position.y = 0.05;
  bankBase.receiveShadow = true;
  group.add(bankBase);

  const topTex = getTerrainTopTexture(
    options.terrain,
    options.maxAnisotropy ?? 4
  );
  const topSideMat = new THREE.MeshStandardMaterial({
    color: 0x735232,
    roughness: 0.78,
    metalness: 0.08,
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.72,
    metalness: 0.08,
    emissive: options.isRolledMatch
      ? 0xf59e0b
      : options.isSelectableMonsoon
      ? 0x0284c7
      : 0x000000,
    emissiveIntensity: options.isRolledMatch
      ? 0.3
      : options.isSelectableMonsoon
      ? 0.24
      : 0,
  });
  const topSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.94, r * 0.97, 0.06, 6),
    [topSideMat, topMat, topSideMat]
  );
  topSlab.position.y = 0.18;
  topSlab.receiveShadow = true;
  group.add(topSlab);

  populateTerrainBiomeProps(group, options.terrain, options.hexId);

  if (options.numberToken !== null) {
    const rimMat = new THREE.MeshStandardMaterial({
      color: options.isRolledMatch ? 0xfde047 : 0xd4af37,
      roughness: 0.25,
      metalness: 0.82,
      emissive: options.isRolledMatch ? 0xf59e0b : 0x000000,
      emissiveIntensity: options.isRolledMatch ? 0.55 : 0,
    });
    const tokenFaceMat = new THREE.MeshStandardMaterial({
      map: getNumberTokenTexture(
        options.numberToken,
        options.maxAnisotropy ?? 4
      ),
      roughness: 0.42,
      metalness: 0.06,
    });

    const medallion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.39, 0.08, 24),
      [rimMat, tokenFaceMat, rimMat]
    );
    medallion.position.y = 0.24;
    medallion.rotation.y = -Math.PI / 2;
    medallion.castShadow = true;
    medallion.receiveShadow = true;
    group.add(medallion);
  }

  if (options.isRolledMatch) {
    const harvestRing = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.82, 0.045, 8, 6),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.05,
        roughness: 0.2,
      })
    );
    harvestRing.rotation.x = Math.PI / 2;
    harvestRing.rotation.z = Math.PI / 6;
    harvestRing.position.y = 0.26;
    harvestRing.userData = { pulseRing: true };
    group.add(harvestRing);
  }

  return group;
}

/**
 * Interactive 3D Glowing Placement Pedestal for valid Village / Citadel Vertices
 */
export function create3DVertexTargetBeacon(isUpgrade: boolean): THREE.Group {
  const group = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color: isUpgrade ? 0xfef08a : 0xfbbf24,
    emissive: isUpgrade ? 0xf59e0b : 0xd97706,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(isUpgrade ? 0.34 : 0.25, 0.036, 10, 24),
    mat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = isUpgrade ? 0.32 : 0.24;
  ring.userData = { pulseRing: true };
  group.add(ring);

  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mat);
  diamond.position.y = isUpgrade ? 0.82 : 0.56;
  diamond.userData = { floatMarker: true, baseY: isUpgrade ? 0.82 : 0.56 };
  group.add(diamond);

  const hitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.52, 10, 8),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  hitbox.position.y = 0.42;
  group.add(hitbox);

  return group;
}

/**
 * Interactive 3D Glowing Target Strip for valid Canal Edges
 */
export function create3DEdgeTargetBeacon(length: number): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });

  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(length * 0.72, 0.5), 0.08, 0.16),
    mat
  );
  bar.position.y = 0.25;
  group.add(bar);

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), mat);
  orb.position.y = 0.46;
  orb.userData = { floatMarker: true, baseY: 0.46 };
  group.add(orb);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(length * 0.94, 0.72), 0.62, 0.48),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  hitbox.position.y = 0.34;
  group.add(hitbox);

  return group;
}

/**
 * Interactive 3D Target Halo for moving the Monsoon Storm onto a hex
 */
export function create3DMonsoonHexTarget(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.042, 10, 28),
    mat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.34;
  ring.userData = { pulseRing: true };
  group.add(ring);

  const hitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(
      AYU_HEX_WORLD_RADIUS * 0.94,
      AYU_HEX_WORLD_RADIUS * 0.94,
      0.72,
      6
    ),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  hitbox.position.y = 0.36;
  group.add(hitbox);

  return group;
}

/**
 * Factory for the 360° Ayutthaya Landmark Inspector Modal
 */
export function create3DAyutthayaShowcaseModel(
  id: Ayutthaya3DShowcaseId,
  maxAnisotropy = 4
): THREE.Group {
  switch (id) {
    case 'village':
      return create3DThaiVillage('#F59E0B', 1.85);
    case 'citadel':
      return create3DGoldenCitadel('#E11D48', 1.55);
    case 'canal':
      return create3DCanalRoad('#10B981', 1.5);
    case 'junk_ship':
      return create3DTradeJunkShip(2, '#F59E0B', 1.55);
    case 'monsoon':
      return create3DMonsoonStorm(1.45);
    case 'dice': {
      const pair = new THREE.Group();
      const d1 = create3DAyutthayaDie(0.56, maxAnisotropy);
      d1.position.set(-0.38, 0.3, 0.06);
      d1.rotation.set(0, 0.35, 0);
      pair.add(d1);

      const d2 = create3DAyutthayaDie(0.56, maxAnisotropy);
      const rot = getDieTargetEulerForValue(6);
      d2.position.set(0.38, 0.3, -0.06);
      d2.rotation.set(rot.rx, -0.4, rot.rz);
      pair.add(d2);
      return pair;
    }
    case 'rice':
    case 'teak':
    case 'silk':
    case 'brick':
    case 'spices':
    case 'floodplain': {
      const sampleNumbers: Record<AyutthayaTerrainId, number | null> = {
        rice: 6,
        teak: 5,
        silk: 9,
        brick: 8,
        spices: 10,
        floodplain: null,
      };
      const tile = create3DAyutthayaHexTile({
        hexId: id.length * 3,
        terrain: id,
        numberToken: sampleNumbers[id],
        isRolledMatch: false,
        isSelectableMonsoon: false,
        maxAnisotropy,
      });
      tile.scale.setScalar(0.88);
      return tile;
    }
  }
}
