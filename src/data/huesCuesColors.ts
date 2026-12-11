import { HuesCuesTile } from '../types/huesCues';

// Helper to convert HSL (h in [0, 360), s in [0, 100], l in [0, 100]) to Hex
function hslToHex(h: number, s: number, l: number): string {
  const normH = ((h % 360) + 360) % 360;
  const normL = l / 100;
  const a = (s * Math.min(normL, 1 - normL)) / 100;
  const f = (n: number) => {
    const k = (n + normH / 30) % 12;
    const color = normL - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * Math.min(1, Math.max(0, color)))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

/**
 * Computes WCAG 2.1 relative luminance for a hex color and returns a crisp
 * high-contrast foreground text color (#0F172A on light tiles, #FFFFFF on dark tiles)
 * so text over any swatch never needs smoky shadows or dark overlays that distort the hue.
 */
export function getContrastingTextColor(hex: string): '#0F172A' | '#FFFFFF' {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return '#0F172A';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const linearize = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance =
    0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
  return luminance > 0.36 ? '#0F172A' : '#FFFFFF';
}

// Generate 480 visually distinct color tiles (20 cols A-T, 24 rows 1-24)
export const COLS_COUNT = 20; // A to T
export const ROWS_COUNT = 24; // 1 to 24

export const COL_LETTERS = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
];

/**
 * Generates a 20×24 (480-tile) non-wrapping color spectrum:
 * - Hue advances strictly by 18° per column (0° to 342°), eliminating the
 *   0°/360° wraparound collision where Column A and Column T previously looked identical.
 * - Lightness transitions smoothly from airy pastels (row 1) to deep rich shades (row 24)
 *   with subtle perceptual luminance compensation (lifting deep blues/violets slightly and
 *   tempering bright yellows/cyans so every row step stays visibly distinct).
 * - Saturation follows a smooth bell curve (rich pastels -> vivid mid-tones -> deep jewel tones)
 *   with no modulo sawtooth discontinuities.
 */
export function generateHuesCuesBoard(): HuesCuesTile[][] {
  const board: HuesCuesTile[][] = [];

  for (let r = 0; r < ROWS_COUNT; r++) {
    const rowTiles: HuesCuesTile[] = [];
    const rowProgress = r / (ROWS_COUNT - 1); // 0.0 (top) -> 1.0 (bottom)
    // Smooth bell curve: 0 at ends, 1 in the center rows
    const midBell = Math.sin(rowProgress * Math.PI);

    for (let c = 0; c < COLS_COUNT; c++) {
      const colLetter = COL_LETTERS[c];
      const rowNum = r + 1;
      const id = `${colLetter}${rowNum}`;

      // Non-wrapping hue: 20 equal 18° steps (0°, 18°, 36°, ..., 342°).
      // Column A = 0° (pure red), Column T = 342° (crimson-rose) — never wraps onto 0°.
      const baseHue = (c / COLS_COUNT) * 360;

      // Subtle perceptual hue drift across value (warm highlights / cool shadows, ±2° max)
      // keeps each column strictly in its hue family while enriching shade nuance.
      const hue = (baseHue + (rowProgress - 0.5) * 4 + 360) % 360;

      // Perceptual luminance balance:
      // - Yellow/Cyan (~60° / ~180°) look brighter to human vision -> slight -1.8% in light rows
      // - Blue/Indigo (~240°) look darker to human vision -> slight +2.4% in dark rows
      const yellowLift = Math.cos(((baseHue - 60) * Math.PI) / 180);
      const blueLift = Math.cos(((baseHue - 240) * Math.PI) / 180);
      const perceptualOffset =
        -1.6 * Math.max(0, yellowLift) * (1 - rowProgress) +
        2.2 * Math.max(0, blueLift) * rowProgress;

      // Smooth lightness from 89.5% (row 1) down to 16.5% (row 24) (~3.17% per row)
      const lightness = Math.min(
        92,
        Math.max(14, 89.5 - rowProgress * 73 + perceptualOffset)
      );

      // Smooth saturation curve: 74% at pastel/deep edges, rising to 95% in vivid mid-rows
      const saturation = Math.min(96, Math.max(68, 74 + midBell * 21));

      const hex = hslToHex(hue, saturation, lightness);

      rowTiles.push({
        id,
        col: c,
        row: r,
        hex,
        name: `Color ${id}`,
      });
    }
    board.push(rowTiles);
  }

  return board;
}

export const HUES_CUES_BOARD_TILES = generateHuesCuesBoard();

// Flattened map for quick lookup by ID e.g. "E12" -> HuesCuesTile
export const HUES_CUES_TILE_MAP: Record<string, HuesCuesTile> = {};
HUES_CUES_BOARD_TILES.forEach((row) => {
  row.forEach((tile) => {
    HUES_CUES_TILE_MAP[tile.id] = tile;
  });
});

// Four interior quadrants (1-tile margin so the 3x3 scoring frame always stays inside the grid)
export const HUES_CUES_CANDIDATE_QUADRANTS = [
  { rMin: 1, rMax: 10, cMin: 1, cMax: 9 },
  { rMin: 1, rMax: 10, cMin: 10, cMax: 18 },
  { rMin: 11, rMax: 22, cMin: 1, cMax: 9 },
  { rMin: 11, rMax: 22, cMin: 10, cMax: 18 },
] as const;

/**
 * Picks 4 distinct well-spaced candidate tiles (1 per quadrant) while excluding
 * any target tile IDs already played in the current room (`usedTileIds`).
 * If all tiles in a quadrant have been exhausted, that quadrant cleanly resets its pool.
 */
export function pickFourDistinctCandidateTiles(
  usedTileIds: readonly string[] = [],
  rng: () => number = Math.random
): string[] {
  const usedSet = new Set(usedTileIds);
  const pickedSet = new Set<string>();
  const candidates: string[] = [];

  for (const q of HUES_CUES_CANDIDATE_QUADRANTS) {
    const unusedInQuadrant: string[] = [];
    const allInQuadrant: string[] = [];

    for (let r = q.rMin; r <= q.rMax; r++) {
      for (let c = q.cMin; c <= q.cMax; c++) {
        const tile = HUES_CUES_BOARD_TILES[r]?.[c];
        if (!tile) continue;
        allInQuadrant.push(tile.id);
        if (!usedSet.has(tile.id) && !pickedSet.has(tile.id)) {
          unusedInQuadrant.push(tile.id);
        }
      }
    }

    const pool =
      unusedInQuadrant.length > 0
        ? unusedInQuadrant
        : allInQuadrant.filter((id) => !pickedSet.has(id));

    if (pool.length > 0) {
      const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
      const chosenId = pool[idx];
      pickedSet.add(chosenId);
      candidates.push(chosenId);
    }
  }

  return candidates.length > 0 ? candidates : ['E6', 'P6', 'E18', 'P18'];
}

/**
 * Appends a played target tile ID to the room's used-tile history without duplicates.
 * Automatically trims/resets only if the entire 396-tile interior pool has been played.
 */
export function appendUsedTargetTileId(
  existingUsedTileIds: readonly string[] = [],
  tileId?: string
): string[] {
  const validExisting = existingUsedTileIds.filter((id) =>
    Boolean(HUES_CUES_TILE_MAP[id])
  );
  const uniqueSet = new Set(validExisting);
  if (tileId && HUES_CUES_TILE_MAP[tileId]) {
    uniqueSet.add(tileId);
  }
  const result = Array.from(uniqueSet);
  // Keep Firestore room document compact if players somehow play all 396 interior tiles
  if (result.length >= 396 && tileId && HUES_CUES_TILE_MAP[tileId]) {
    return [tileId];
  }
  return result;
}

// Distinct 10-player marker palette (high-contrast tabletop pawn colors)
export interface HuesCuesPlayerMarkerPaletteItem {
  id: string;
  labelTh: string;
  bg: string;
  text: string;
  ring: string;
}

export const HUES_CUES_PLAYER_MARKER_PALETTE: readonly HuesCuesPlayerMarkerPaletteItem[] =
  [
    {
      id: 'obsidian',
      labelTh: 'ดำออบซิเดียน',
      bg: '#111827',
      text: '#FFFFFF',
      ring: '#FBBF24',
    },
    {
      id: 'crimson',
      labelTh: 'แดงทับทิม',
      bg: '#E11D48',
      text: '#FFFFFF',
      ring: '#FFFFFF',
    },
    {
      id: 'cobalt',
      labelTh: 'น้ำเงินโคบอลต์',
      bg: '#2563EB',
      text: '#FFFFFF',
      ring: '#FFFFFF',
    },
    {
      id: 'amber',
      labelTh: 'เหลืองอำพัน',
      bg: '#F59E0B',
      text: '#0F172A',
      ring: '#0F172A',
    },
    {
      id: 'emerald',
      labelTh: 'เขียวมรกต',
      bg: '#059669',
      text: '#FFFFFF',
      ring: '#FFFFFF',
    },
    {
      id: 'violet',
      labelTh: 'ม่วงอเมทิสต์',
      bg: '#7C3AED',
      text: '#FFFFFF',
      ring: '#FFFFFF',
    },
    {
      id: 'cyan',
      labelTh: 'ฟ้าเทอร์ควอยซ์',
      bg: '#0891B2',
      text: '#FFFFFF',
      ring: '#FFFFFF',
    },
    {
      id: 'tangerine',
      labelTh: 'ส้มเพลิง',
      bg: '#EA580C',
      text: '#FFFFFF',
      ring: '#FFFFFF',
    },
    {
      id: 'fuchsia',
      labelTh: 'ชมพูบานเย็น',
      bg: '#DB2777',
      text: '#FFFFFF',
      ring: '#FFFFFF',
    },
    {
      id: 'ivory',
      labelTh: 'ขาวงาช้าง',
      bg: '#FFFFFF',
      text: '#0F172A',
      ring: '#0F172A',
    },
  ];

export interface HuesCuesPlayerMarker extends HuesCuesPlayerMarkerPaletteItem {
  seatIndex: number;
  badgeLabel: string;
}

function getGraphemeChars(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return ['?'];
  // Avoid splitting Thai combining marks awkwardly by grabbing readable base chars when Intl.Segmenter exists
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('th', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(trimmed), (s) => s.segment);
  }
  return Array.from(trimmed);
}

/**
 * Deterministically assigns every player in a room a unique, non-repeating marker color
 * (up to 10 seated players) plus a collision-resistant 1-2 character badge label so tokens
 * on the iPad board never share a color or look identical.
 */
export function buildHuesCuesPlayerMarkerMap(
  players: ReadonlyArray<{ id: string; name: string; joinedAt?: string }>
): Record<string, HuesCuesPlayerMarker> {
  const sorted = [...players].sort((a, b) => {
    const timeCmp = (a.joinedAt || '').localeCompare(b.joinedAt || '');
    if (timeCmp !== 0) return timeCmp;
    return a.id.localeCompare(b.id);
  });

  // Detect colliding first graphemes across players
  const firstCharCounts: Record<string, number> = {};
  const graphemesById: Record<string, string[]> = {};

  for (const p of sorted) {
    const chars = getGraphemeChars(p.name || '?');
    graphemesById[p.id] = chars;
    const firstKey = (chars[0] || '?').toUpperCase();
    firstCharCounts[firstKey] = (firstCharCounts[firstKey] || 0) + 1;
  }

  const usedLabels = new Set<string>();
  const map: Record<string, HuesCuesPlayerMarker> = {};

  sorted.forEach((p, idx) => {
    const paletteItem =
      HUES_CUES_PLAYER_MARKER_PALETTE[
        idx % HUES_CUES_PLAYER_MARKER_PALETTE.length
      ];
    const chars = graphemesById[p.id] || ['?'];
    const first = (chars[0] || '?').toUpperCase();
    let badgeLabel = first;

    if ((firstCharCounts[first] || 0) > 1) {
      const twoChar =
        chars.length >= 2
          ? `${chars[0]}${chars[1]}`.toUpperCase()
          : `${first}${idx + 1}`;
      badgeLabel = usedLabels.has(twoChar) ? `${first}${idx + 1}` : twoChar;
    }

    usedLabels.add(badgeLabel);

    map[p.id] = {
      ...paletteItem,
      seatIndex: idx,
      badgeLabel,
    };
  });

  return map;
}

// Calculate distance between two tiles for scoring (Chebyshev distance on grid)
export function calculateTileDistance(tileId1: string, tileId2: string): number {
  const t1 = HUES_CUES_TILE_MAP[tileId1];
  const t2 = HUES_CUES_TILE_MAP[tileId2];
  if (!t1 || !t2) return 999;

  const colDiff = Math.abs(t1.col - t2.col);
  const rowDiff = Math.abs(t1.row - t2.row);
  return Math.max(colDiff, rowDiff);
}
