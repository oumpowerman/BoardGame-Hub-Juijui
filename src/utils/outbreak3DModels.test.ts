import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  OUTBREAK_CHARACTER_IDS,
  OUTBREAK_TILES,
  OutbreakTileTypeId,
} from '../data/outbreakData';
import { disposeObjectTree } from './three3d/rendererCore';

// Minimal mock DOM canvas for procedural textures running in Node.js test runtime
function installMockCanvasForNode(): () => void {
  const prevDoc = (globalThis as Record<string, unknown>).document;
  if (typeof prevDoc !== 'undefined') return () => {};

  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    roundRect() {},
    fill() {},
    stroke() {},
    fillText() {},
  };

  (globalThis as Record<string, unknown>).document = {
    createElement: () => ({
      width: 256,
      height: 256,
      getContext: () => mockCtx,
    }),
  };

  return () => {
    delete (globalThis as Record<string, unknown>).document;
  };
}

function countMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) count += 1;
  });
  return count;
}

test('Outbreak 3D Buildings: all 18 locations build composite multi-part models and dispose cleanly', async () => {
  const restoreDom = installMockCanvasForNode();
  try {
    const {
      buildOutbreakLocationModel,
      createFogOfWarTileGroup,
      createTileObstacleOverlays,
    } = await import('../components/outbreak/three3d/outbreak3DBuildingsDistrict');

    const allTileIds = Object.keys(OUTBREAK_TILES) as OutbreakTileTypeId[];
    assert.equal(allTileIds.length, 18, 'Expected all 18 Outbreak location types');

    for (const typeId of allTileIds) {
      const coopGroup = buildOutbreakLocationModel(typeId, {
        isPanic: false,
        isBlackout: false,
        safeActive: true,
        mineArmed: true,
      });
      const meshCount = countMeshes(coopGroup);
      assert.ok(
        meshCount >= 3,
        `Location "${typeId}" must be a composite multi-part 3D model (got ${meshCount} meshes)`
      );
      disposeObjectTree(coopGroup);

      const panicBlackoutGroup = buildOutbreakLocationModel(typeId, {
        isPanic: true,
        isBlackout: true,
        exploded: typeId === 'gas_station',
      });
      assert.ok(countMeshes(panicBlackoutGroup) >= 3);
      disposeObjectTree(panicBlackoutGroup);
    }

    const fog = createFogOfWarTileGroup();
    assert.ok(countMeshes(fog) >= 4, 'Fog of War tile must contain layered cloud puffs');
    disposeObjectTree(fog);

    const obstacles = createTileObstacleOverlays({
      isLocked: true,
      rubbleBlocked: true,
      trapCharges: 2,
    });
    assert.ok(countMeshes(obstacles) >= 6, 'Obstacles must include lock, rubble, and spikes');
    disposeObjectTree(obstacles);
  } finally {
    restoreDom();
  }
});

test('Outbreak 3D Actors & FX: all 8 survivors, zombies, Mutant Tank, helicopter, and burst FX build cleanly', async () => {
  const restoreDom = installMockCanvasForNode();
  try {
    const {
      createImpactBurstRing,
      createMutantTankMiniature,
      createRescueHelicopterModel,
      createSurvivorMiniature,
      createThreatBillboard,
      createZombieMiniature,
    } = await import('../components/outbreak/three3d/outbreak3DActorsAndFx');

    assert.equal(OUTBREAK_CHARACTER_IDS.length, 8);
    for (const charId of OUTBREAK_CHARACTER_IDS) {
      const activePawn = createSurvivorMiniature({
        characterId: charId,
        isActiveTurn: true,
        bittenThisRound: true,
      });
      assert.ok(
        countMeshes(activePawn) >= 6,
        `Survivor "${charId}" must be a composite miniature`
      );
      disposeObjectTree(activePawn);
    }

    const zombie = createZombieMiniature(2);
    assert.ok(countMeshes(zombie) >= 5);
    disposeObjectTree(zombie);

    const tank = createMutantTankMiniature(3);
    assert.ok(countMeshes(tank) >= 8, 'Tank boss must include body, arms, and 3 HP pips');
    disposeObjectTree(tank);

    const heli = createRescueHelicopterModel();
    assert.ok(countMeshes(heli) >= 10, 'Rescue helicopter must be a multi-part model');
    disposeObjectTree(heli);

    const badge = createThreatBillboard(3, 3);
    assert.ok(badge instanceof THREE.Sprite);
    badge.material.dispose();

    const ring = createImpactBurstRing(0xf97316);
    assert.ok(ring instanceof THREE.Mesh);
    ring.geometry.dispose();
    (ring.material as THREE.Material).dispose();
  } finally {
    restoreDom();
  }
});
