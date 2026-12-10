import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDeadLast3DCameraFraming,
  computeDeadLast3DSeatPositions,
} from './useDeadLastOrbitGestures';

describe('computeDeadLast3DCameraFraming & computeDeadLast3DSeatPositions', () => {
  it('keeps all 4–12 player seats within portrait and landscape camera frustums', () => {
    const viewports: Array<[number, number]> = [
      [390, 844], // Portrait Phone
      [768, 1024], // Portrait iPad
      [844, 390], // Short Mobile Landscape
      [1180, 820], // iPad Landscape
      [1440, 900], // Desktop
    ];

    for (const [w, h] of viewports) {
      const aspect = w / h;
      for (let players = 4; players <= 12; players += 1) {
        const framing = computeDeadLast3DCameraFraming(
          aspect,
          players,
          'dl_collusion'
        );
        assert.equal(framing.isPortrait, aspect < 1);
        assert.ok(
          framing.defaultDistance >= framing.minDistance &&
            framing.defaultDistance <= framing.maxDistance,
          `Distance ${framing.defaultDistance} out of range for ${w}x${h} (${players}p)`
        );

        const halfTan = Math.tan((framing.fov * 0.5 * Math.PI) / 180);
        const visibleHalfWidth =
          framing.defaultDistance * halfTan * Math.max(aspect, 0.42);

        assert.ok(
          visibleHalfWidth >= framing.seatRingRadius + 0.7 * framing.seatScale,
          `Horizontal frustum (${visibleHalfWidth.toFixed(
            2
          )}) too narrow for ring (${framing.seatRingRadius}) at ${w}x${h} (${players}p)`
        );
      }
    }
  });

  it('prevents adjacent 3D seat plinth collisions from 4 to 12 players', () => {
    const basePlinthWidth = 1.42; // World units width of a seat plinth at scale 1.0
    for (let players = 4; players <= 12; players += 1) {
      const framing = computeDeadLast3DCameraFraming(
        1180 / 820,
        players,
        'dl_collusion'
      );
      const coords = computeDeadLast3DSeatPositions(
        players,
        framing.seatRingRadius
      );
      assert.equal(coords.length, players);

      const p0 = coords[0];
      const p1 = coords[1];
      const chordDist = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      const effectivePlinthWidth = basePlinthWidth * framing.seatScale;

      assert.ok(
        chordDist > effectivePlinthWidth * 1.12,
        `Adjacent seats too close (${chordDist.toFixed(
          2
        )} <= ${effectivePlinthWidth.toFixed(2)}) for ${players} players`
      );
    }
  });

  it('adapts camera pitch and distance smoothly across showdown and game over phases', () => {
    const collusion = computeDeadLast3DCameraFraming(
      1180 / 820,
      8,
      'dl_collusion'
    );
    const showdown = computeDeadLast3DCameraFraming(
      1180 / 820,
      8,
      'dl_showdown'
    );
    const gameOver = computeDeadLast3DCameraFraming(
      1180 / 820,
      8,
      'dl_game_over'
    );

    assert.ok(showdown.defaultDistance < collusion.defaultDistance);
    assert.ok(showdown.defaultPitch < collusion.defaultPitch);
    assert.ok(gameOver.defaultDistance < collusion.defaultDistance);
  });
});
