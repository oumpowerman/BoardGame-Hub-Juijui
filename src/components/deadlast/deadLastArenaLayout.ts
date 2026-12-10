export interface DeadLastArenaSeatCoord {
  index: number;
  xPct: number;
  yPct: number;
  svgX: number;
  svgY: number;
}

export interface DeadLastArenaLayout {
  isPortrait: boolean;
  isShortLandscape: boolean;
  isCompactSeat: boolean;
  centerYPct: number;
  centerSvgY: number;
  rxPct: number;
  ryPct: number;
  seatWidthPx: number;
  vaultMaxWidthPx: number;
  coords: DeadLastArenaSeatCoord[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Computes responsive elliptical seat layout for 4–12 Dead Last players across
 * portrait phones, portrait tablets, short landscape phones, iPads, and desktops.
 * Keeps every seat strictly inside viewport bounds and clear of top HUD & center vault.
 */
export function computeDeadLastArenaLayout(
  playerCount: number,
  viewportWidth: number,
  viewportHeight: number
): DeadLastArenaLayout {
  const safeW = Math.max(Number.isFinite(viewportWidth) ? viewportWidth : 1024, 320);
  const safeH = Math.max(Number.isFinite(viewportHeight) ? viewportHeight : 768, 320);
  const count = Math.max(1, Math.min(playerCount, 12));

  const isPortrait = safeW < safeH;
  const isShortLandscape = !isPortrait && safeH < 520;

  let seatWidthPx: number;
  let isCompactSeat = false;

  if (safeW < 480) {
    seatWidthPx = count >= 10 ? 92 : count >= 7 ? 102 : 114;
    isCompactSeat = count >= 7 || isPortrait;
  } else if (safeW < 768) {
    seatWidthPx = count >= 10 ? 114 : count >= 7 ? 126 : 140;
    isCompactSeat = count >= 8 || isShortLandscape;
  } else if (safeW < 1080) {
    seatWidthPx = count >= 10 ? 132 : count >= 7 ? 146 : 162;
    isCompactSeat = count >= 10 || isShortLandscape;
  } else {
    seatWidthPx = count >= 10 ? 142 : count >= 7 ? 156 : 172;
    isCompactSeat = isShortLandscape;
  }

  const seatHeightPx = isCompactSeat ? 76 : 94;
  const topHudPx = isShortLandscape ? 54 : 66;
  const bottomTickerPx = isShortLandscape ? 38 : 48;

  const halfWidthPct = (seatWidthPx / safeW) * 50 + 2;
  const topClearPct = ((topHudPx + seatHeightPx * 0.5) / safeH) * 100 + 1;
  const bottomClearPct = ((bottomTickerPx + seatHeightPx * 0.5) / safeH) * 100 + 1;

  const centerYPct = clamp(
    (topClearPct + (100 - bottomClearPct)) * 0.5,
    46,
    57
  );

  const maxRxPct = Math.max(24, 50 - halfWidthPct);
  const maxRyPct = Math.max(
    20,
    Math.min(centerYPct - topClearPct, 100 - bottomClearPct - centerYPct)
  );

  const desiredRx = isPortrait
    ? count >= 9
      ? 39
      : 36.5
    : count >= 9
    ? 41.5
    : 38.5;

  const desiredRy = isPortrait
    ? count >= 9
      ? 36.5
      : 33.5
    : count >= 9
    ? 34
    : 31.5;

  const rxPct = clamp(desiredRx, 22, maxRxPct);
  const ryPct = clamp(desiredRy, 18, maxRyPct);

  // Size center vault card so it stays inside the seat ring without colliding horizontally
  const innerHorizontalSpacePx = (rxPct / 100) * safeW * 2 - seatWidthPx - 20;
  const vaultMaxWidthPx = Math.round(
    clamp(
      innerHorizontalSpacePx,
      isPortrait ? 168 : 210,
      isCompactSeat ? 300 : 390
    )
  );

  const coords: DeadLastArenaSeatCoord[] = Array.from({ length: count }, (_, index) => {
    const angleRad = ((index / count) * 360 - 90) * (Math.PI / 180);
    const xPct = 50 + rxPct * Math.cos(angleRad);
    const yPct = centerYPct + ryPct * Math.sin(angleRad);
    return {
      index,
      xPct,
      yPct,
      svgX: xPct * 10,
      svgY: yPct * 10,
    };
  });

  return {
    isPortrait,
    isShortLandscape,
    isCompactSeat,
    centerYPct,
    centerSvgY: centerYPct * 10,
    rxPct,
    ryPct,
    seatWidthPx,
    vaultMaxWidthPx,
    coords,
  };
}
