import * as THREE from 'three';
import {
  createDiePipTexture,
  createGameBoxArtTexture,
  createPlayingCardFaceTexture,
  createPlaymatSurfaceTexture,
} from './heroTabletopTextures';
import {
  createNormalizedRoundedScreenGeometry,
  createRoundedRectShape,
} from './heroTabletopPhoneModel';

export function buildBoardGameBox(options: {
  title: string;
  subtitle: string;
  baseHex: string;
  deepHex: string;
  accentHex: string;
  emblem: 'crown' | 'magnifying' | 'biohazard';
  size: [number, number, number];
  maxAnisotropy: number;
}): THREE.Group {
  const [w, h, d] = options.size;
  const group = new THREE.Group();

  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.96, h * 0.72, d * 0.96),
    new THREE.MeshStandardMaterial({
      color: 0xe6dac8,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  tray.position.y = -h * 0.14;
  tray.castShadow = true;
  tray.receiveShadow = true;
  group.add(tray);

  const lidSideMat = new THREE.MeshStandardMaterial({
    color: options.baseHex,
    roughness: 0.42,
    metalness: 0.08,
  });
  const lidArtMat = new THREE.MeshStandardMaterial({
    map: createGameBoxArtTexture({
      title: options.title,
      subtitle: options.subtitle,
      baseHex: options.baseHex,
      deepHex: options.deepHex,
      accentHex: options.accentHex,
      emblem: options.emblem,
      maxAnisotropy: options.maxAnisotropy,
    }),
    roughness: 0.3,
    metalness: 0.1,
  });
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.5, d), [
    lidSideMat,
    lidSideMat,
    lidArtMat,
    lidSideMat,
    lidSideMat,
    lidSideMat,
  ]);
  lid.position.y = h * 0.22;
  lid.castShadow = true;
  group.add(lid);

  const band = new THREE.Mesh(
    new THREE.BoxGeometry(w * 1.015, h * 0.13, d * 0.15),
    new THREE.MeshStandardMaterial({
      color: options.accentHex,
      roughness: 0.24,
      metalness: 0.78,
    })
  );
  band.position.set(0, h * 0.22, d * 0.34);
  group.add(band);

  return group;
}

export function buildRoundedDie(
  size: number,
  bodyHex: string,
  pipHex: string,
  maxAnisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  const faceValues: Array<1 | 2 | 3 | 4 | 5 | 6> = [3, 4, 6, 1, 5, 2];
  const faceMats = faceValues.map(
    (val) =>
      new THREE.MeshStandardMaterial({
        map: createDiePipTexture(val, bodyHex, pipHex, maxAnisotropy),
        roughness: 0.24,
        metalness: 0.06,
      })
  );

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    faceMats
  );
  cube.castShadow = true;
  group.add(cube);

  const cornerGeo = new THREE.SphereGeometry(size * 0.13, 10, 10);
  const cornerMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.22,
    metalness: 0.05,
  });
  const offset = size * 0.4;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(cornerGeo, cornerMat);
        corner.position.set(sx * offset, sy * offset, sz * offset);
        group.add(corner);
      }
    }
  }

  return group;
}

export function buildPlayingCard(options: {
  suit: 'spade' | 'heart' | 'diamond' | 'club';
  rank: string;
  accentHex: string;
  backTexture: THREE.CanvasTexture;
  maxAnisotropy: number;
}): THREE.Group {
  const group = new THREE.Group();
  const w = 0.56;
  const h = 0.84;

  const shape = createRoundedRectShape(w, h, 0.06);
  const cardGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.005,
    bevelThickness: 0.005,
  });
  cardGeo.center();

  const body = new THREE.Mesh(
    cardGeo,
    new THREE.MeshStandardMaterial({
      color: 0xf7f2e8,
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  body.castShadow = true;
  group.add(body);

  const faceGeo = createNormalizedRoundedScreenGeometry(
    w * 0.96,
    h * 0.96,
    0.055
  );
  const frontPlane = new THREE.Mesh(
    faceGeo,
    new THREE.MeshStandardMaterial({
      map: createPlayingCardFaceTexture(options),
      roughness: 0.32,
      metalness: 0.04,
    })
  );
  frontPlane.position.z = 0.017;
  group.add(frontPlane);

  const backPlane = new THREE.Mesh(
    faceGeo,
    new THREE.MeshStandardMaterial({
      map: options.backTexture,
      roughness: 0.36,
      metalness: 0.1,
    })
  );
  backPlane.position.z = -0.017;
  backPlane.rotation.y = Math.PI;
  group.add(backPlane);

  return group;
}

export function buildWoodenPawn(colorHex: number): THREE.Group {
  const group = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.18, 0),
    new THREE.Vector2(0.18, 0.06),
    new THREE.Vector2(0.12, 0.11),
    new THREE.Vector2(0.08, 0.32),
    new THREE.Vector2(0.14, 0.35),
    new THREE.Vector2(0.06, 0.38),
    new THREE.Vector2(0.13, 0.49),
    new THREE.Vector2(0.1, 0.56),
    new THREE.Vector2(0, 0.59),
  ];
  const pawnMesh = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 22),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.32,
      metalness: 0.08,
    })
  );
  pawnMesh.castShadow = true;
  group.add(pawnMesh);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.018, 8, 22),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.24,
      metalness: 0.86,
    })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.35;
  group.add(collar);

  const felt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.182, 0.185, 0.02, 22),
    new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  felt.position.y = 0.01;
  group.add(felt);

  return group;
}

export function buildMiniHourglass(): THREE.Group {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.22,
    metalness: 0.86,
  });

  const capGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.04, 20);
  const topCap = new THREE.Mesh(capGeo, brassMat);
  topCap.position.y = 0.26;
  const botCap = new THREE.Mesh(capGeo, brassMat);
  botCap.position.y = -0.26;
  group.add(topCap, botCap);

  const pillarGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.52, 8);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const pillar = new THREE.Mesh(pillarGeo, brassMat);
    pillar.position.set(Math.cos(angle) * 0.15, 0, Math.sin(angle) * 0.15);
    group.add(pillar);
  }

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.45,
  });
  const topBulb = new THREE.Mesh(
    new THREE.ConeGeometry(0.135, 0.24, 18),
    glassMat
  );
  topBulb.rotation.x = Math.PI;
  topBulb.position.y = 0.12;
  const botBulb = new THREE.Mesh(
    new THREE.ConeGeometry(0.135, 0.24, 18),
    glassMat
  );
  botBulb.position.y = -0.12;
  group.add(topBulb, botBulb);

  const sandPile = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.14, 16),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.65,
      metalness: 0.05,
    })
  );
  sandPile.position.y = -0.17;
  group.add(sandPile);

  return group;
}

export function buildGameToken(bodyHex: number, inlayHex: number): THREE.Group {
  const group = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.06, 24),
    new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: 0.26,
      metalness: 0.76,
    })
  );
  disc.castShadow = true;
  group.add(disc);

  const inlay = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.066, 24),
    new THREE.MeshStandardMaterial({
      color: inlayHex,
      roughness: 0.44,
      metalness: 0.12,
    })
  );
  group.add(inlay);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.205, 0.015, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.22,
      metalness: 0.88,
    })
  );
  rim.rotation.x = Math.PI / 2;
  group.add(rim);

  return group;
}

export function buildPlaymatStage(maxAnisotropy: number): THREE.Group {
  const group = new THREE.Group();

  const walnutBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.96, 2.04, 0.1, 48),
    new THREE.MeshStandardMaterial({
      color: 0x5c361e,
      roughness: 0.56,
      metalness: 0.05,
    })
  );
  walnutBase.position.y = -0.06;
  walnutBase.receiveShadow = true;
  group.add(walnutBase);

  const matTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.84, 1.86, 0.04, 48),
    new THREE.MeshStandardMaterial({
      map: createPlaymatSurfaceTexture(maxAnisotropy),
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  matTop.position.y = 0.01;
  matTop.receiveShadow = true;
  group.add(matTop);

  const brassTrim = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.02, 10, 48),
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.26,
      metalness: 0.82,
    })
  );
  brassTrim.rotation.x = Math.PI / 2;
  brassTrim.position.y = 0.01;
  group.add(brassTrim);

  return group;
}
