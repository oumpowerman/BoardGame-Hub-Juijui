import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  getDieQuaternionForValue,
  getMouseColorForPlayer,
  MOUSE_FIGURINE_PALETTE,
} from '../components/cheesethief/three3d/cheeseThiefModels';

describe('Cheese Thief 3D die orientation & palette helpers', () => {
  it('rotates every die face 1..6 cleanly to point upward (+Y)', () => {
    // Matches BoxGeometry face order in createWoodenDie:
    // +X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5
    const localNormalByValue: Record<number, THREE.Vector3> = {
      1: new THREE.Vector3(0, 1, 0),
      2: new THREE.Vector3(0, 0, 1),
      3: new THREE.Vector3(1, 0, 0),
      4: new THREE.Vector3(-1, 0, 0),
      5: new THREE.Vector3(0, 0, -1),
      6: new THREE.Vector3(0, -1, 0),
    };

    for (let value = 1; value <= 6; value++) {
      const q = getDieQuaternionForValue(value, 0.42);
      const rotated = localNormalByValue[value].clone().applyQuaternion(q);
      assert.ok(
        Math.abs(rotated.x) < 1e-6 &&
          Math.abs(rotated.y - 1) < 1e-6 &&
          Math.abs(rotated.z) < 1e-6,
        `Face ${value} should point strictly +Y, got (${rotated.x.toFixed(3)}, ${rotated.y.toFixed(3)}, ${rotated.z.toFixed(3)})`
      );
    }
  });

  it('maps player IDs deterministically to valid palette hex colors', () => {
    const c1 = getMouseColorForPlayer('player-alpha', 0);
    const c2 = getMouseColorForPlayer('player-alpha', 0);
    assert.equal(c1, c2);
    assert.ok(MOUSE_FIGURINE_PALETTE.includes(c1));
  });
});
