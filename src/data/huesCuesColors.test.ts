import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HUES_CUES_BOARD_TILES,
  COLS_COUNT,
  ROWS_COUNT,
  pickFourDistinctCandidateTiles,
  appendUsedTargetTileId,
  buildHuesCuesPlayerMarkerMap,
  HUES_CUES_CANDIDATE_QUADRANTS,
} from './huesCuesColors';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

test('Hues & Cues 20x24 board produces 480 unique, visually distinct colors with no Col A / Col T wraparound', () => {
  const flatTiles = HUES_CUES_BOARD_TILES.flat();
  assert.equal(HUES_CUES_BOARD_TILES.length, ROWS_COUNT);
  assert.equal(HUES_CUES_BOARD_TILES[0].length, COLS_COUNT);
  assert.equal(flatTiles.length, 480);

  // 1. All 480 hex values must be strictly unique
  const uniqueHexes = new Set(flatTiles.map((t) => t.hex));
  assert.equal(uniqueHexes.size, 480, 'Expected 480 unique hex colors');

  // 2. Column A (col 0) and Column T (col 19) must be clearly distinct on every row
  for (let r = 0; r < ROWS_COUNT; r++) {
    const colA = HUES_CUES_BOARD_TILES[r][0];
    const colT = HUES_CUES_BOARD_TILES[r][COLS_COUNT - 1];
    const dist = rgbDistance(colA.hex, colT.hex);
    assert.ok(
      dist >= 12,
      `Row ${r + 1}: Col A (${colA.hex}) and Col T (${colT.hex}) are too close (dist=${dist.toFixed(2)})`
    );
  }

  // 3. No two tiles anywhere on the 480-tile board should be near-duplicates
  let minPairDist = Infinity;
  let closestPair = '';
  for (let i = 0; i < flatTiles.length; i++) {
    for (let j = i + 1; j < flatTiles.length; j++) {
      const dist = rgbDistance(flatTiles[i].hex, flatTiles[j].hex);
      if (dist < minPairDist) {
        minPairDist = dist;
        closestPair = `${flatTiles[i].id}(${flatTiles[i].hex}) vs ${flatTiles[j].id}(${flatTiles[j].hex})`;
      }
    }
  }
  assert.ok(
    minPairDist >= 7,
    `Closest pair ${closestPair} has RGB distance ${minPairDist.toFixed(2)} (< 7)`
  );
});

test('pickFourDistinctCandidateTiles never repeats previously used target tiles across rounds until quadrant pool exhausts', () => {
  let used: string[] = [];
  const drawnSecrets = new Set<string>();

  // Simulate 90 consecutive rounds in the same room (full top-quadrant size)
  for (let round = 0; round < 90; round++) {
    const candidates = pickFourDistinctCandidateTiles(used);
    assert.equal(candidates.length, 4);
    assert.equal(new Set(candidates).size, 4, 'All 4 candidates in a round must be distinct');

    for (const cid of candidates) {
      assert.equal(
        used.includes(cid),
        false,
        `Round ${round + 1}: candidate ${cid} repeated a previously used target`
      );
    }

    const chosen = candidates[round % 4];
    assert.equal(drawnSecrets.has(chosen), false);
    drawnSecrets.add(chosen);
    used = appendUsedTargetTileId(used, chosen);
  }

  // Verify graceful fallback when an entire quadrant is marked used
  const q0 = HUES_CUES_CANDIDATE_QUADRANTS[0];
  const allQ0Ids: string[] = [];
  for (let r = q0.rMin; r <= q0.rMax; r++) {
    for (let c = q0.cMin; c <= q0.cMax; c++) {
      allQ0Ids.push(HUES_CUES_BOARD_TILES[r][c].id);
    }
  }
  const fallbackCandidates = pickFourDistinctCandidateTiles(allQ0Ids);
  assert.equal(fallbackCandidates.length, 4);
  assert.equal(new Set(fallbackCandidates).size, 4);
});

test('buildHuesCuesPlayerMarkerMap assigns 10 unique colors and resolves colliding initials deterministically', () => {
  const players = [
    { id: 'u1', name: 'ต้น', joinedAt: '2026-01-01T00:00:01Z' },
    { id: 'u2', name: 'ตูน', joinedAt: '2026-01-01T00:00:02Z' },
    { id: 'u3', name: 'Alice', joinedAt: '2026-01-01T00:00:03Z' },
    { id: 'u4', name: 'Alex', joinedAt: '2026-01-01T00:00:04Z' },
    { id: 'u5', name: 'บีม', joinedAt: '2026-01-01T00:00:05Z' },
    { id: 'u6', name: 'ปอนด์', joinedAt: '2026-01-01T00:00:06Z' },
    { id: 'u7', name: 'มายด์', joinedAt: '2026-01-01T00:00:07Z' },
    { id: 'u8', name: 'เจมส์', joinedAt: '2026-01-01T00:00:08Z' },
    { id: 'u9', name: 'นนท์', joinedAt: '2026-01-01T00:00:09Z' },
    { id: 'u10', name: 'แพรว', joinedAt: '2026-01-01T00:00:10Z' },
  ];

  // Reversed input order must yield identical deterministic assignments across devices
  const mapA = buildHuesCuesPlayerMarkerMap(players);
  const mapB = buildHuesCuesPlayerMarkerMap([...players].reverse());

  const colors = new Set<string>();
  const labels = new Set<string>();
  for (const p of players) {
    assert.equal(mapA[p.id].bg, mapB[p.id].bg);
    assert.equal(mapA[p.id].badgeLabel, mapB[p.id].badgeLabel);
    colors.add(mapA[p.id].bg);
    labels.add(mapA[p.id].badgeLabel);
  }

  assert.equal(colors.size, 10, 'All 10 players must have unique marker colors');
  assert.equal(labels.size, 10, 'All 10 players must have unique marker labels');
});
