import * as THREE from 'three';
import {
  OUTBREAK_TILES,
  OutbreakBoardTile,
  OutbreakGameState,
  OutbreakPlayerState,
} from '../../../data/outbreakData';
import { disposeObjectTree } from '../../../utils/three3d/rendererCore';
import {
  createImpactBurstRing,
  createMutantTankMiniature,
  createSurvivorMiniature,
  createThreatBillboard,
  createZombieMiniature,
} from './outbreak3DActorsAndFx';
import {
  buildOutbreakLocationModel,
  createFogOfWarTileGroup,
  createTileObstacleOverlays,
} from './outbreak3DBuildingsDistrict';
import { OutbreakStageRig } from './outbreak3DStage';
import { createTileCoordPlaqueTexture } from './outbreak3DTextures';

export const TILE_PITCH = 1.92;
const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export function getTileWorldPos(
  row: number,
  col: number,
  rows: number,
  cols: number
): { x: number; z: number } {
  return {
    x: (col - (cols - 1) / 2) * TILE_PITCH,
    z: (row - (rows - 1) / 2) * TILE_PITCH,
  };
}

export function getDefaultCameraDistance(rows: number, cols: number): number {
  const span = Math.max(rows, cols);
  return span <= 4 ? 11.4 : 13.8;
}

export interface SurvivorActorEntry {
  group: THREE.Group;
  targetX: number;
  targetZ: number;
  signature: string;
}

export interface ActiveBurstEntry {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
}

export interface Outbreak3DSceneContext {
  camera: THREE.PerspectiveCamera;
  stageRig: OutbreakStageRig;
  tilesLayer: THREE.Group;
  survivorsLayer: THREE.Group;
  zombiesLayer: THREE.Group;
  fxLayer: THREE.Group;
  helicopterGroup: THREE.Group;
  tileHitboxes: THREE.Mesh[];
  tileGroupsByIndex: Map<
    number,
    { group: THREE.Group; sig: string; revealScale: number }
  >;
  survivorActors: Map<string, SurvivorActorEntry>;
  activeBursts: ActiveBurstEntry[];
  raycaster: THREE.Raycaster;
  pointerNdc: THREE.Vector2;
  lastEventIdSeen: string;
  overheadBlend: number;
}

export function spawnBurstAtTile(
  ctx: Outbreak3DSceneContext,
  st: OutbreakGameState,
  tileIndex: number,
  colorHex: number,
  duration = 1.1
): void {
  const tile = st.tiles[tileIndex];
  if (!tile) return;
  const pos = getTileWorldPos(tile.row, tile.col, st.gridRows, st.gridCols);
  const ring = createImpactBurstRing(colorHex);
  ring.position.set(pos.x, 0.12, pos.z);
  ctx.fxLayer.add(ring);
  ctx.activeBursts.push({ mesh: ring, age: 0, duration });
}

export function syncOutbreak3DSceneLayers(
  ctx: Outbreak3DSceneContext,
  st: OutbreakGameState,
  onTriggerFocusTile: (tileIndex: number, durationMs?: number) => void
): void {
  const isPanic = st.stage === 'panic';
  const isBlackout = st.blackoutActive;

  // 1. Collect living unescaped survivors per tile
  const livingByTile = new Map<number, OutbreakPlayerState[]>();
  Object.values(st.players).forEach((p) => {
    if (p.isAlphaZombie || p.escaped || p.hp <= 0) return;
    const arr = livingByTile.get(p.tileIndex) || [];
    arr.push(p);
    livingByTile.set(p.tileIndex, arr);
  });

  // 2. Diff-rebuild tile plinths, Fog of War clouds, 18 buildings, and obstacle overlays
  const seenTileIndices = new Set<number>();
  st.tiles.forEach((tile: OutbreakBoardTile) => {
    seenTileIndices.add(tile.index);
    const occupants = livingByTile.get(tile.index) || [];
    const isContested = (tile.zombies > 0 || tile.tankHp > 0) && occupants.length > 0;
    const isLocked = tile.lockedUntilDay >= st.day;
    const safeActive =
      Boolean(OUTBREAK_TILES[tile.typeId].safeOneRoundMaxTwo) && tile.safeUsedOnDay === 0;
    const mineArmed =
      Boolean(OUTBREAK_TILES[tile.typeId].mineTrap) && !tile.mineTriggered;

    const sig = [
      tile.typeId,
      tile.revealed ? 1 : 0,
      tile.exploded ? 1 : 0,
      isLocked ? 1 : 0,
      tile.rubbleBlocked ? 1 : 0,
      tile.trapCharges,
      isContested ? 1 : 0,
      safeActive ? 1 : 0,
      mineArmed ? 1 : 0,
      isPanic ? 1 : 0,
      isBlackout ? 1 : 0,
    ].join(':');

    const existing = ctx.tileGroupsByIndex.get(tile.index);
    if (existing && existing.sig === sig) {
      return;
    }

    const wasUnrevealed = Boolean(existing && existing.sig.split(':')[1] === '0');
    if (existing) {
      ctx.tilesLayer.remove(existing.group);
      disposeObjectTree(existing.group);
    }

    const tileGroup = new THREE.Group();
    const pos = getTileWorldPos(tile.row, tile.col, st.gridRows, st.gridCols);
    tileGroup.position.set(pos.x, 0, pos.z);

    const def = OUTBREAK_TILES[tile.typeId];
    const accentHex = !tile.revealed
      ? '#475569'
      : isContested
      ? '#f43f5e'
      : def.isEscape
      ? '#10b981'
      : def.isStart
      ? '#f59e0b'
      : '#38bdf8';

    const slabColor = !tile.revealed
      ? 0x162030
      : isContested
      ? 0x3b121c
      : def.isEscape
      ? 0x112b28
      : 0x222c3c;

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(1.74, 0.08, 1.74),
      new THREE.MeshStandardMaterial({
        color: slabColor,
        roughness: 0.84,
        metalness: 0.1,
      })
    );
    slab.position.y = -0.02;
    slab.receiveShadow = true;
    tileGroup.add(slab);

    if (isContested || (tile.revealed && (def.isEscape || def.isStart))) {
      const trimMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentHex),
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: isContested ? 1.15 : 0.45,
        roughness: 0.35,
      });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.035, 1.78), trimMat);
      frame.position.y = -0.055;
      tileGroup.add(frame);
    }

    const coordLabel = `${ROW_LETTERS[tile.row] ?? tile.row}${tile.col + 1}`;
    const plaqueTex = createTileCoordPlaqueTexture(
      coordLabel,
      tile.revealed ? def.nameTh : 'เขตหมอก',
      accentHex,
      tile.revealed
    );
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.48, 0.36),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    plaque.rotation.x = -Math.PI / 2;
    plaque.position.set(0, 0.032, 0.72);
    tileGroup.add(plaque);

    const contentGroup = new THREE.Group();
    contentGroup.name = 'tile_content';
    if (!tile.revealed) {
      contentGroup.add(createFogOfWarTileGroup());
    } else {
      contentGroup.add(
        buildOutbreakLocationModel(tile.typeId, {
          exploded: tile.exploded,
          safeActive,
          mineArmed,
          isBlackout,
          isPanic,
        })
      );
    }
    tileGroup.add(contentGroup);

    if (isLocked || tile.rubbleBlocked || tile.trapCharges > 0) {
      tileGroup.add(
        createTileObstacleOverlays({
          isLocked,
          rubbleBlocked: tile.rubbleBlocked,
          trapCharges: tile.trapCharges,
        })
      );
    }

    const revealScale = wasUnrevealed && tile.revealed ? 0.15 : 1;
    contentGroup.scale.setScalar(revealScale);
    if (wasUnrevealed && tile.revealed) {
      spawnBurstAtTile(ctx, st, tile.index, 0x38bdf8, 0.9);
    }

    ctx.tilesLayer.add(tileGroup);
    ctx.tileGroupsByIndex.set(tile.index, {
      group: tileGroup,
      sig,
      revealScale,
    });
  });

  for (const [idx, entry] of ctx.tileGroupsByIndex.entries()) {
    if (!seenTileIndices.has(idx)) {
      ctx.tilesLayer.remove(entry.group);
      disposeObjectTree(entry.group);
      ctx.tileGroupsByIndex.delete(idx);
    }
  }

  // 3. Simplified invisible raycast hitboxes per tile
  if (ctx.tileHitboxes.length !== st.tiles.length) {
    ctx.tileHitboxes.forEach((h) => {
      ctx.tilesLayer.remove(h);
      h.geometry.dispose();
      (h.material as THREE.Material).dispose();
    });
    ctx.tileHitboxes = [];
    st.tiles.forEach((tile) => {
      const pos = getTileWorldPos(tile.row, tile.col, st.gridRows, st.gridCols);
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(1.78, 1.1, 1.78),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(pos.x, 0.45, pos.z);
      hitbox.userData.tileIndex = tile.index;
      ctx.tilesLayer.add(hitbox);
      ctx.tileHitboxes.push(hitbox);
    });
  }

  // 4. Smoothly positioned Survivor Miniatures
  const activeSurvivorIds = new Set<string>();
  livingByTile.forEach((occupants, tileIndex) => {
    const tile = st.tiles[tileIndex];
    if (!tile) return;
    const basePos = getTileWorldPos(tile.row, tile.col, st.gridRows, st.gridCols);
    occupants.forEach((p, slotIdx) => {
      activeSurvivorIds.add(p.id);
      const angle =
        occupants.length === 1
          ? Math.PI * 0.35
          : (slotIdx / occupants.length) * Math.PI * 1.15 - Math.PI * 0.1;
      const radius = occupants.length === 1 ? 0.42 : 0.5;
      const tx = basePos.x + Math.cos(angle) * radius;
      const tz = basePos.z + Math.sin(angle) * radius * 0.72 + 0.16;

      const isActiveTurn = st.subPhase === 'action' && st.activePlayerId === p.id;
      const sig = `${p.characterId}:${isActiveTurn ? 1 : 0}:${
        p.bittenThisRound ? 1 : 0
      }`;
      const existing = ctx.survivorActors.get(p.id);

      if (!existing || existing.signature !== sig) {
        const prevPos = existing ? existing.group.position.clone() : null;
        if (existing) {
          ctx.survivorsLayer.remove(existing.group);
          disposeObjectTree(existing.group);
        }
        const mesh = createSurvivorMiniature({
          characterId: p.characterId,
          isActiveTurn,
          bittenThisRound: p.bittenThisRound,
        });
        mesh.position.set(prevPos ? prevPos.x : tx, 0.04, prevPos ? prevPos.z : tz);
        ctx.survivorsLayer.add(mesh);
        ctx.survivorActors.set(p.id, {
          group: mesh,
          targetX: tx,
          targetZ: tz,
          signature: sig,
        });
      } else {
        existing.targetX = tx;
        existing.targetZ = tz;
      }
    });
  });

  for (const [pid, entry] of ctx.survivorActors.entries()) {
    if (!activeSurvivorIds.has(pid)) {
      ctx.survivorsLayer.remove(entry.group);
      disposeObjectTree(entry.group);
      ctx.survivorActors.delete(pid);
    }
  }

  // 5. Zombie Horde & Mutant Tank miniatures + threat badges
  while (ctx.zombiesLayer.children.length > 0) {
    const ch = ctx.zombiesLayer.children[0];
    ctx.zombiesLayer.remove(ch);
    disposeObjectTree(ch);
  }

  st.tiles.forEach((tile) => {
    if (tile.zombies <= 0 && tile.tankHp <= 0) return;
    const basePos = getTileWorldPos(tile.row, tile.col, st.gridRows, st.gridCols);
    const visualZombies = Math.min(4, tile.zombies);
    for (let z = 0; z < visualZombies; z++) {
      const zModel = createZombieMiniature(tile.index * 5 + z);
      const angle = Math.PI + (z - (visualZombies - 1) / 2) * 0.62;
      zModel.position.set(
        basePos.x + Math.cos(angle) * 0.56,
        0.04,
        basePos.z + Math.sin(angle) * 0.44 - 0.12
      );
      zModel.rotation.y = Math.atan2(
        basePos.x - zModel.position.x,
        basePos.z - zModel.position.z
      );
      ctx.zombiesLayer.add(zModel);
    }
    if (tile.tankHp > 0) {
      const tank = createMutantTankMiniature(tile.tankHp);
      tank.position.set(basePos.x + 0.46, 0.04, basePos.z - 0.32);
      ctx.zombiesLayer.add(tank);
    }
    const badge = createThreatBillboard(tile.zombies, tile.tankHp);
    badge.position.set(basePos.x + 0.52, 0.96, basePos.z - 0.46);
    ctx.zombiesLayer.add(badge);
  });

  // 6. Rescue Helicopter hover / landing over Mall Rooftop
  const rooftopTile = st.tiles.find((t) => t.typeId === 'mall_rooftop');
  const heliVisible =
    Boolean(rooftopTile && rooftopTile.revealed) && st.helicopterArrivesDay !== null;
  ctx.helicopterGroup.visible = heliVisible;
  if (heliVisible && rooftopTile) {
    const rPos = getTileWorldPos(
      rooftopTile.row,
      rooftopTile.col,
      st.gridRows,
      st.gridCols
    );
    const landed = isPanic && st.day >= (st.helicopterArrivesDay ?? 99);
    ctx.helicopterGroup.userData.targetX = rPos.x;
    ctx.helicopterGroup.userData.targetY = landed ? 0.46 : 2.15;
    ctx.helicopterGroup.userData.targetZ = rPos.z;
    ctx.helicopterGroup.userData.landed = landed;
  }

  // 7. Event-driven burst FX (Explosion / Gunshot)
  if (st.lastEventId && st.lastEventId !== ctx.lastEventIdSeen) {
    ctx.lastEventIdSeen = st.lastEventId;
    if (st.lastEventType === 'explosion') {
      const gasTile = st.tiles.find((t) => t.exploded);
      const idx = gasTile?.index ?? 0;
      spawnBurstAtTile(ctx, st, idx, 0xf97316, 1.4);
      onTriggerFocusTile(idx, 2400);
    } else if (st.lastEventType === 'gunshot' && st.defenseTiles[0]) {
      spawnBurstAtTile(ctx, st, st.defenseTiles[0].tileIndex, 0xfef08a, 0.95);
    }
  }
}
