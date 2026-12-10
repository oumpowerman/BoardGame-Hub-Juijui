import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DM_ORBIT_DEFAULT_DISTANCE,
  DM_ORBIT_DEFAULT_PITCH,
  computeDyingMessageCameraFraming,
} from './useDyingMessageOrbitGestures';

function visibleHalfWidthAtCenter(
  fovDeg: number,
  aspect: number,
  distance: number
): number {
  return distance * Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5)) * aspect;
}

describe('computeDyingMessageCameraFraming', () => {
  it('preserves standard tabletop framing on landscape viewports (iPad & desktop)', () => {
    const ipadLandscape = computeDyingMessageCameraFraming(1180 / 772, 1);
    assert.equal(ipadLandscape.isPortrait, false);
    assert.equal(ipadLandscape.fov, 40);
    assert.equal(ipadLandscape.defaultDistance, DM_ORBIT_DEFAULT_DISTANCE);
    assert.equal(ipadLandscape.defaultPitch, DM_ORBIT_DEFAULT_PITCH);
    assert.ok(
      visibleHalfWidthAtCenter(
        ipadLandscape.fov,
        1180 / 772,
        ipadLandscape.defaultDistance
      ) >= 3.05
    );

    const phoneLandscape = computeDyingMessageCameraFraming(844 / 342, 1);
    assert.equal(phoneLandscape.isPortrait, false);
    assert.equal(phoneLandscape.fov, 40);
    assert.equal(phoneLandscape.defaultDistance, DM_ORBIT_DEFAULT_DISTANCE);
  });

  it('pulls camera back and widens FOV smoothly on portrait phones and tablets so all 3 cards fit', () => {
    const phoneAspect = 390 / 796;
    const phonePortrait = computeDyingMessageCameraFraming(phoneAspect, 1);
    assert.equal(phonePortrait.isPortrait, true);
    assert.ok(phonePortrait.fov > 40 && phonePortrait.fov <= 52);
    assert.ok(phonePortrait.defaultDistance > DM_ORBIT_DEFAULT_DISTANCE);
    assert.ok(phonePortrait.maxDistance > phonePortrait.defaultDistance);
    // 3 evidence cards span ±2.76 units horizontally (outer edges)
    assert.ok(
      visibleHalfWidthAtCenter(
        phonePortrait.fov,
        phoneAspect,
        phonePortrait.defaultDistance
      ) >= 2.9
    );

    const ipadAspect = 768 / 976;
    const ipadPortrait = computeDyingMessageCameraFraming(ipadAspect, 1);
    assert.equal(ipadPortrait.isPortrait, true);
    assert.ok(ipadPortrait.defaultDistance > DM_ORBIT_DEFAULT_DISTANCE);
    assert.ok(
      visibleHalfWidthAtCenter(
        ipadPortrait.fov,
        ipadAspect,
        ipadPortrait.defaultDistance
      ) >= 3.0
    );
  });

  it('expands camera distance for multi-row Game Over evidence spreads in both orientations', () => {
    const landscapeSingle = computeDyingMessageCameraFraming(16 / 10, 1);
    const landscapeMulti = computeDyingMessageCameraFraming(16 / 10, 3);
    assert.ok(landscapeMulti.defaultDistance > landscapeSingle.defaultDistance);
    assert.ok(landscapeMulti.maxDistance > landscapeMulti.defaultDistance);

    const portraitMulti = computeDyingMessageCameraFraming(768 / 976, 3);
    assert.ok(portraitMulti.defaultDistance > DM_ORBIT_DEFAULT_DISTANCE);
    assert.ok(
      visibleHalfWidthAtCenter(
        portraitMulti.fov,
        768 / 976,
        portraitMulti.defaultDistance
      ) >= 2.65
    );
  });
});
