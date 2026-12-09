import * as THREE from 'three';
import {
  AYUTTHAYA_MERCHANT_COLORS,
  AYUTTHAYA_TRADE_PORTS,
  AyutthayaGameState,
  AyutthayaVertex,
} from '../../../data/ayutthayaData';
import { AyutthayaBoardInteractionMode } from '../AyutthayaHexMapSvg';
import {
  AYU_WORLD_SCALE,
  Ayutthaya3DShowcaseId,
  create3DAyutthayaHexTile,
  create3DCanalRoad,
  create3DEdgeTargetBeacon,
  create3DGoldenCitadel,
  create3DMonsoonHexTarget,
  create3DThaiVillage,
  create3DTradeJunkShip,
  create3DVertexTargetBeacon,
  disposeAyutthayaThreeObject,
  getPortAccentColor,
  getPortBadgeTexture,
} from './ayutthaya3DModels';

export interface BurstEffect {
  group: THREE.Group;
  age: number;
  maxAge: number;
}

export interface AyutthayaIslandSceneCtx {
  scene: THREE.Scene;
  maxAnisotropy: number;
  hexesGroup: THREE.Group;
  portsGroup: THREE.Group;
  buildingsGroup: THREE.Group;
  targetsGroup: THREE.Group;
  burstsGroup: THREE.Group;
  monsoonGroup: THREE.Group;
  dicePairGroup: THREE.Group;
  die1: THREE.Group;
  die2: THREE.Group;
  activeBursts: BurstEffect[];
}

export function clearGroupSafe(group: THREE.Group): void {
  while (group.children.length > 0) {
    const ch = group.children[0];
    group.remove(ch);
    disposeAyutthayaThreeObject(ch);
  }
}

export function rebuildHexTilesLayer(params: {
  ctx: AyutthayaIslandSceneCtx;
  gameState: AyutthayaGameState;
  lastRolledSum: number | null;
  interactionMode: AyutthayaBoardInteractionMode;
  monsoonState: {
    monsoonTargetX: number;
    monsoonTargetZ: number;
    monsoonInitialized: boolean;
  };
}): void {
  const { ctx, gameState, lastRolledSum, interactionMode, monsoonState } =
    params;
  clearGroupSafe(ctx.hexesGroup);

  for (const hex of gameState.hexes) {
    const wx = hex.cx * AYU_WORLD_SCALE;
    const wz = hex.cy * AYU_WORLD_SCALE;
    const isRolledMatch =
      lastRolledSum !== null &&
      hex.numberToken === lastRolledSum &&
      !hex.hasMonsoon;
    const isSelectableMonsoon =
      interactionMode === 'move_monsoon' && !hex.hasMonsoon;

    const tileObj = create3DAyutthayaHexTile({
      hexId: hex.id,
      terrain: hex.terrain,
      numberToken: hex.numberToken,
      isRolledMatch,
      isSelectableMonsoon,
      maxAnisotropy: ctx.maxAnisotropy,
    });
    tileObj.position.set(wx, 0, wz);

    const inspectType: Ayutthaya3DShowcaseId = hex.terrain;
    tileObj.traverse((o) => {
      o.userData = { ...o.userData, inspectLandmark: inspectType };
    });
    ctx.hexesGroup.add(tileObj);

    if (hex.hasMonsoon) {
      monsoonState.monsoonTargetX = wx + 0.35;
      monsoonState.monsoonTargetZ = wz - 0.3;
      if (!monsoonState.monsoonInitialized) {
        ctx.monsoonGroup.position.set(wx + 0.35, 0.28, wz - 0.3);
        monsoonState.monsoonInitialized = true;
      }
    }
  }
}

export function rebuildCoastalPortsLayer(
  ctx: AyutthayaIslandSceneCtx,
  gameState: AyutthayaGameState
): void {
  clearGroupSafe(ctx.portsGroup);

  const portMap = new Map<string, AyutthayaVertex[]>();
  for (const v of gameState.vertices) {
    if (!v.portId) continue;
    portMap.set(v.portId, [...(portMap.get(v.portId) ?? []), v]);
  }

  const dockWoodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a21,
    roughness: 0.72,
  });

  for (const [portId, verts] of portMap.entries()) {
    const cfg = AYUTTHAYA_TRADE_PORTS.find((p) => p.id === portId);
    if (!cfg || verts.length === 0) continue;

    const avgX =
      (verts.reduce((acc, v) => acc + v.x, 0) / verts.length) * AYU_WORLD_SCALE;
    const avgZ =
      (verts.reduce((acc, v) => acc + v.y, 0) / verts.length) * AYU_WORLD_SCALE;
    const dist = Math.hypot(avgX, avgZ) || 1;
    const nx = avgX / dist;
    const nz = avgZ / dist;

    const shipX = avgX + nx * 1.05;
    const shipZ = avgZ + nz * 1.05;

    const ship = create3DTradeJunkShip(
      cfg.ratio,
      getPortAccentColor(cfg.resource),
      0.92
    );
    const shipHitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.9, 10),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    );
    shipHitbox.position.y = 0.45;
    ship.add(shipHitbox);

    ship.position.set(shipX, 0.04, shipZ);
    ship.rotation.y = Math.atan2(-nz, nx);
    ship.userData = { isPortShip: true, inspectLandmark: 'junk_ship' };
    ship.traverse((o) => {
      o.userData = { ...o.userData, inspectLandmark: 'junk_ship' };
    });
    ctx.portsGroup.add(ship);

    for (const v of verts) {
      const vx = v.x * AYU_WORLD_SCALE;
      const vz = v.y * AYU_WORLD_SCALE;
      const dx = shipX - vx;
      const dz = shipZ - vz;
      const len = Math.hypot(dx, dz);
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(len * 0.72, 0.04, 0.08),
        dockWoodMat
      );
      pier.position.set((vx + shipX) / 2, 0.08, (vz + shipZ) / 2);
      pier.rotation.y = -Math.atan2(dz, dx);
      ctx.portsGroup.add(pier);
    }

    const badgeTex = getPortBadgeTexture(
      cfg.labelShort,
      cfg.ratio,
      ctx.maxAnisotropy
    );
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.44),
      new THREE.MeshBasicMaterial({
        map: badgeTex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    badge.position.set(avgX + nx * 1.48, 0.56, avgZ + nz * 1.48);
    badge.rotation.x = -Math.PI / 3;
    badge.userData = { inspectLandmark: 'junk_ship' };
    ctx.portsGroup.add(badge);
  }
}

export function rebuildBuildingsAndBurstsLayer(
  ctx: AyutthayaIslandSceneCtx,
  gameState: AyutthayaGameState,
  prevBuiltSig: Map<string, string>
): { nextMap: Map<string, string>; latestBuiltCoord: { x: number; z: number } | null } {
  clearGroupSafe(ctx.buildingsGroup);

  const nextMap = new Map<string, string>();
  let latestBuiltCoord: { x: number; z: number } | null = null;
  const spawnBurstAt = (wx: number, wz: number) => {
    const burstGroup = new THREE.Group();
    burstGroup.position.set(wx, 0.22, wz);
    const sparkMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
    });
    const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
    for (let i = 0; i < 8; i++) {
      burstGroup.add(new THREE.Mesh(sparkGeo, sparkMat));
    }
    ctx.burstsGroup.add(burstGroup);
    ctx.activeBursts.push({ group: burstGroup, age: 0, maxAge: 0.95 });
  };

  const getPlayerHex = (ownerId: string | null) => {
    if (!ownerId) return AYUTTHAYA_MERCHANT_COLORS[0].hexFill;
    const idx = gameState.merchants[ownerId]?.colorIndex ?? 0;
    return (
      AYUTTHAYA_MERCHANT_COLORS[idx % AYUTTHAYA_MERCHANT_COLORS.length]
        ?.hexFill ?? AYUTTHAYA_MERCHANT_COLORS[0].hexFill
    );
  };

  for (const edge of gameState.edges) {
    if (!edge.ownerId) continue;
    const x1 = edge.x1 * AYU_WORLD_SCALE;
    const z1 = edge.y1 * AYU_WORLD_SCALE;
    const x2 = edge.x2 * AYU_WORLD_SCALE;
    const z2 = edge.y2 * AYU_WORLD_SCALE;
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ang = -Math.atan2(z2 - z1, x2 - x1);

    const canal = create3DCanalRoad(getPlayerHex(edge.ownerId), len);
    canal.position.set(mx, 0.17, mz);
    canal.rotation.y = ang;
    canal.traverse((o) => {
      o.userData = { ...o.userData, inspectLandmark: 'canal' };
    });
    ctx.buildingsGroup.add(canal);

    const key = `e_${edge.id}`;
    nextMap.set(key, edge.ownerId);
    if (prevBuiltSig.size > 0 && prevBuiltSig.get(key) !== edge.ownerId) {
      spawnBurstAt(mx, mz);
      latestBuiltCoord = { x: mx, z: mz };
    }
  }

  for (const v of gameState.vertices) {
    if (!v.building || !v.ownerId) continue;
    const wx = v.x * AYU_WORLD_SCALE;
    const wz = v.y * AYU_WORLD_SCALE;
    const colorHex = getPlayerHex(v.ownerId);

    const isCitadel = v.building === 'citadel';
    const struct = isCitadel
      ? create3DGoldenCitadel(colorHex, 1.05)
      : create3DThaiVillage(colorHex, 1.08);
    struct.position.set(wx, 0.2, wz);
    struct.rotation.y = (v.id * 1.1) % (Math.PI * 2);
    struct.traverse((o) => {
      o.userData = {
        ...o.userData,
        inspectLandmark: isCitadel ? 'citadel' : 'village',
      };
    });
    ctx.buildingsGroup.add(struct);

    const key = `v_${v.id}`;
    const sig = `${v.ownerId}_${v.building}`;
    nextMap.set(key, sig);
    if (prevBuiltSig.size > 0 && prevBuiltSig.get(key) !== sig) {
      spawnBurstAt(wx, wz);
      latestBuiltCoord = { x: wx, z: wz };
    }
  }

  return { nextMap, latestBuiltCoord };
}

export function rebuildPlacementTargetsLayer(params: {
  ctx: AyutthayaIslandSceneCtx;
  gameState: AyutthayaGameState;
  interactionMode: AyutthayaBoardInteractionMode;
  validVertexSet: Set<number>;
  validEdgeSet: Set<number>;
}): void {
  const { ctx, gameState, interactionMode, validVertexSet, validEdgeSet } =
    params;
  clearGroupSafe(ctx.targetsGroup);

  if (
    interactionMode === 'place_village' ||
    interactionMode === 'upgrade_citadel'
  ) {
    const isUpgrade = interactionMode === 'upgrade_citadel';
    for (const v of gameState.vertices) {
      if (!validVertexSet.has(v.id)) continue;
      const beacon = create3DVertexTargetBeacon(isUpgrade);
      beacon.position.set(v.x * AYU_WORLD_SCALE, 0, v.y * AYU_WORLD_SCALE);
      beacon.traverse((o) => {
        o.userData = {
          ...o.userData,
          targetType: 'vertex',
          vertexId: v.id,
        };
      });
      ctx.targetsGroup.add(beacon);
    }
  } else if (interactionMode === 'place_canal') {
    for (const e of gameState.edges) {
      if (!validEdgeSet.has(e.id)) continue;
      const x1 = e.x1 * AYU_WORLD_SCALE;
      const z1 = e.y1 * AYU_WORLD_SCALE;
      const x2 = e.x2 * AYU_WORLD_SCALE;
      const z2 = e.y2 * AYU_WORLD_SCALE;
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = -Math.atan2(z2 - z1, x2 - x1);

      const beacon = create3DEdgeTargetBeacon(len);
      beacon.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
      beacon.rotation.y = ang;
      beacon.traverse((o) => {
        o.userData = {
          ...o.userData,
          targetType: 'edge',
          edgeId: e.id,
        };
      });
      ctx.targetsGroup.add(beacon);
    }
  } else if (interactionMode === 'move_monsoon') {
    for (const h of gameState.hexes) {
      if (h.hasMonsoon) continue;
      const beacon = create3DMonsoonHexTarget();
      beacon.position.set(h.cx * AYU_WORLD_SCALE, 0, h.cy * AYU_WORLD_SCALE);
      beacon.traverse((o) => {
        o.userData = {
          ...o.userData,
          targetType: 'hex',
          hexId: h.id,
        };
      });
      ctx.targetsGroup.add(beacon);
    }
  }
}
