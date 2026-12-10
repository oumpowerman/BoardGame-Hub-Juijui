import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeDeadLastArenaLayout } from './deadLastArenaLayout';

describe('computeDeadLastArenaLayout', () => {
  it('keeps all 4–12 player seats strictly inside viewport edges in portrait phone & tablet', () => {
    for (const [w, h] of [
      [390, 844],
      [768, 1024],
    ]) {
      for (const count of [4, 6, 8, 12]) {
        const layout = computeDeadLastArenaLayout(count, w, h);
        assert.equal(layout.isPortrait, true);
        assert.equal(layout.coords.length, count);

        const halfSeatPct = (layout.seatWidthPx / w) * 50;
        for (const c of layout.coords) {
          assert.ok(
            c.xPct - halfSeatPct >= 0,
            `Left edge overflow for ${count}p on ${w}x${h}: x=${c.xPct}, half=${halfSeatPct}`
          );
          assert.ok(
            c.xPct + halfSeatPct <= 100,
            `Right edge overflow for ${count}p on ${w}x${h}: x=${c.xPct}, half=${halfSeatPct}`
          );
          assert.ok(c.yPct >= 8 && c.yPct <= 94, `Vertical out of bounds: y=${c.yPct}`);
        }
      }
    }
  });

  it('adapts smoothly for short mobile landscape, iPad landscape, and desktop viewports', () => {
    for (const [w, h] of [
      [844, 390],
      [1180, 820],
      [1440, 900],
    ]) {
      for (const count of [4, 8, 12]) {
        const layout = computeDeadLastArenaLayout(count, w, h);
        assert.equal(layout.isPortrait, false);
        assert.equal(layout.coords.length, count);
        assert.ok(layout.vaultMaxWidthPx >= 168 && layout.vaultMaxWidthPx <= 390);
        const halfSeatPct = (layout.seatWidthPx / w) * 50;
        for (const c of layout.coords) {
          assert.ok(c.xPct - halfSeatPct >= 0);
          assert.ok(c.xPct + halfSeatPct <= 100);
        }
      }
    }
  });

  it('shrinks seat width as player count increases from 4 to 12', () => {
    const four = computeDeadLastArenaLayout(4, 1180, 820);
    const twelve = computeDeadLastArenaLayout(12, 1180, 820);
    assert.ok(twelve.seatWidthPx < four.seatWidthPx);
  });
});
