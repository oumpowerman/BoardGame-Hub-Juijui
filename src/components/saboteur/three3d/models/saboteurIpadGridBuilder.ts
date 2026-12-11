import * as THREE from 'three';
import {
  SAB_GRID_MAX_X,
  SAB_GRID_MAX_Y,
  SAB_GRID_MIN_X,
  SAB_GRID_MIN_Y,
  SabBoardMap,
  coordKey,
} from '../../../../utils/saboteurEngine';
import {
  create3DMineTileBlock,
  create3DTargetBeacon,
  create3DValidPlacementPedestal,
  createProcedural3DRockfallPile,
  disposeThreeObject,
} from '../saboteur3DModels';

export interface RebuildIpad3DGridInput {
  tilesGroup: THREE.Group;
  beaconsGroup: THREE.Group;
  board: SabBoardMap;
  connectedTileSet: Set<string>;
  validPlacementCoords: { x: number; y: number }[];
  validCoordSet: Set<string>;
  selectedPathCardId: string | null;
  selectedPathRotated: boolean;
  selectableRockfallMode: boolean;
  previewCoord: { x: number; y: number } | null;
  highlightCoord?: string;
}

export interface RebuildIpad3DGridOutput {
  hasHighlightPos: boolean;
  highlightWorldPos: THREE.Vector3;
  effectType: 'dig' | 'rockfall';
}

export function rebuildSaboteurIpad3DGrid(
  input: RebuildIpad3DGridInput
): RebuildIpad3DGridOutput {
  const {
    tilesGroup,
    beaconsGroup,
    board,
    connectedTileSet,
    validPlacementCoords,
    validCoordSet,
    selectedPathCardId,
    selectedPathRotated,
    selectableRockfallMode,
    previewCoord,
    highlightCoord,
  } = input;

  while (tilesGroup.children.length > 0) {
    const child = tilesGroup.children[0];
    tilesGroup.remove(child);
    disposeThreeObject(child);
  }
  while (beaconsGroup.children.length > 0) {
    const child = beaconsGroup.children[0];
    beaconsGroup.remove(child);
    disposeThreeObject(child);
  }

  let minX = SAB_GRID_MIN_X;
  let maxX = SAB_GRID_MAX_X;
  let minY = SAB_GRID_MIN_Y;
  let maxY = SAB_GRID_MAX_Y;

  for (const t of Object.values(board)) {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  }
  for (const c of validPlacementCoords) {
    if (c.x < minX) minX = c.x;
    if (c.x > maxX) maxX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.y > maxY) maxY = c.y;
  }
  if (previewCoord) {
    if (previewCoord.x < minX) minX = previewCoord.x;
    if (previewCoord.x > maxX) maxX = previewCoord.x;
    if (previewCoord.y < minY) minY = previewCoord.y;
    if (previewCoord.y > maxY) maxY = previewCoord.y;
  }

  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const tileSize = Math.min(9.2 / cols, 5.4 / rows, 1.02);

  const emptyBedMat = new THREE.MeshStandardMaterial({
    color: 0x1e1713,
    roughness: 0.9,
  });
  const highlightRingMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
  });
  const previewConfirmRingMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const rockPreviewRingMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xea580c,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  let hasHighlightPos = false;
  const highlightWorldPos = new THREE.Vector3(0, 0, 0);
  let effectType: 'dig' | 'rockfall' = 'dig';
  const previewKey = previewCoord
    ? coordKey(previewCoord.x, previewCoord.y)
    : null;

  for (let gy = minY; gy <= maxY; gy++) {
    for (let gx = minX; gx <= maxX; gx++) {
      const key = coordKey(gx, gy);
      const tile = board[key];
      const worldX = (gx - (minX + maxX) / 2) * tileSize;
      const worldZ = (gy - (minY + maxY) / 2) * tileSize;
      const isHighlighted = highlightCoord === key;
      const isPreviewTarget = previewKey === key;

      if (isHighlighted) {
        hasHighlightPos = true;
        highlightWorldPos.set(worldX, 0.15, worldZ);
        effectType = tile ? 'dig' : 'rockfall';
      }

      if (tile) {
        const isTorchConnected =
          connectedTileSet.has(key) || Boolean(tile.isGoal && !tile.revealed);
        const isRockfallTarget =
          selectableRockfallMode && !tile.isStart && !tile.isGoal;

        const tileBlock = create3DMineTileBlock(tile, {
          tileSize,
          isTorchConnected,
          isHighlighted: isHighlighted || (isRockfallTarget && isPreviewTarget),
        });
        tileBlock.position.set(worldX, 0, worldZ);
        tileBlock.traverse((o) => {
          if (isRockfallTarget) {
            o.userData = { interactiveAction: 'rockfall', x: gx, y: gy };
          } else {
            o.userData = { interactiveTile: tile, coordKey: key };
          }
        });
        tilesGroup.add(tileBlock);

        if (isRockfallTarget) {
          const beacon = create3DTargetBeacon('rockfall', tileSize);
          beacon.position.set(worldX, 0, worldZ);
          if (isPreviewTarget) {
            const confirmHalo = new THREE.Mesh(
              new THREE.TorusGeometry(tileSize * 0.5, 0.045, 10, 32),
              rockPreviewRingMat
            );
            confirmHalo.rotation.x = Math.PI / 2;
            confirmHalo.position.y = 0.42;
            confirmHalo.userData = { pulseRing: true };
            beacon.add(confirmHalo);
          }
          beacon.traverse((o) => {
            o.userData = {
              ...o.userData,
              interactiveAction: 'rockfall',
              x: gx,
              y: gy,
            };
          });
          beaconsGroup.add(beacon);
        }

        if (isHighlighted) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(tileSize * 0.48, 0.03, 10, 28),
            highlightRingMat
          );
          ring.rotation.x = Math.PI / 2;
          ring.position.set(worldX, 0.25, worldZ);
          tilesGroup.add(ring);
        }
      } else {
        const socket = new THREE.Mesh(
          new THREE.BoxGeometry(tileSize * 0.88, 0.04, tileSize * 0.88),
          emptyBedMat
        );
        socket.position.set(worldX, 0.02, worldZ);
        socket.receiveShadow = true;
        tilesGroup.add(socket);

        if (validCoordSet.has(key)) {
          if (isPreviewTarget && selectedPathCardId) {
            const previewGroup = new THREE.Group();
            previewGroup.position.set(worldX, 0, worldZ);

            const ghostTile = create3DMineTileBlock(
              {
                x: gx,
                y: gy,
                cardId: selectedPathCardId,
                rotated: selectedPathRotated,
                revealed: true,
              },
              {
                tileSize: tileSize * 0.96,
                isTorchConnected: true,
                isHighlighted: true,
              }
            );
            ghostTile.position.y = 0.06;
            ghostTile.traverse((o) => {
              if ((o as THREE.Mesh).isMesh) {
                const m = (o as THREE.Mesh).material;
                if (m && !Array.isArray(m)) {
                  const cloned = m.clone();
                  cloned.transparent = true;
                  cloned.opacity = 0.86;
                  (o as THREE.Mesh).material = cloned;
                }
              }
            });
            previewGroup.add(ghostTile);

            const confirmRing = new THREE.Mesh(
              new THREE.TorusGeometry(tileSize * 0.49, 0.04, 10, 32),
              previewConfirmRingMat
            );
            confirmRing.rotation.x = Math.PI / 2;
            confirmRing.position.y = 0.14;
            confirmRing.userData = { pulseRing: true };
            previewGroup.add(confirmRing);

            previewGroup.traverse((o) => {
              o.userData = {
                ...o.userData,
                interactiveAction: 'place_path',
                x: gx,
                y: gy,
              };
            });
            beaconsGroup.add(previewGroup);
          } else {
            const pedestal = create3DValidPlacementPedestal(
              tileSize,
              selectedPathCardId,
              selectedPathRotated
            );
            pedestal.position.set(worldX, 0, worldZ);
            pedestal.traverse((o) => {
              o.userData = {
                ...o.userData,
                interactiveAction: 'place_path',
                x: gx,
                y: gy,
              };
            });
            beaconsGroup.add(pedestal);
          }
        }

        if (isHighlighted) {
          const rubble = createProcedural3DRockfallPile(0.72);
          rubble.position.set(worldX, 0.05, worldZ);
          tilesGroup.add(rubble);
        }
      }
    }
  }

  return {
    hasHighlightPos,
    highlightWorldPos,
    effectType,
  };
}
