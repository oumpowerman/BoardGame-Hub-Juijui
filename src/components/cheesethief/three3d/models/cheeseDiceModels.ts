import * as THREE from 'three';
import { createWoodGrainTexture } from '../../../../utils/three3d/rendererCore';

/**
 * Crisp ivory/wood die face texture with carved walnut pips for 1..6
 */
export function createDieFaceTexture(value: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Warm cream ivory wood body
    const bgGrad = ctx.createRadialGradient(
      size * 0.45,
      size * 0.4,
      16,
      size * 0.5,
      size * 0.5,
      size * 0.72
    );
    bgGrad.addColorStop(0, '#FFFDF7');
    bgGrad.addColorStop(0.75, '#F5E8CE');
    bgGrad.addColorStop(1, '#DFC79E');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle chamfered inner face border
    ctx.strokeStyle = 'rgba(138, 94, 48, 0.28)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(14, 14, size - 28, size - 28, 34);
    ctx.stroke();

    // Pip coordinates (normalized)
    const pipMap: Record<number, Array<[number, number]>> = {
      1: [[0.5, 0.5]],
      2: [
        [0.29, 0.29],
        [0.71, 0.71],
      ],
      3: [
        [0.28, 0.28],
        [0.5, 0.5],
        [0.72, 0.72],
      ],
      4: [
        [0.3, 0.3],
        [0.7, 0.3],
        [0.3, 0.7],
        [0.7, 0.7],
      ],
      5: [
        [0.29, 0.29],
        [0.71, 0.29],
        [0.5, 0.5],
        [0.29, 0.71],
        [0.71, 0.71],
      ],
      6: [
        [0.3, 0.26],
        [0.7, 0.26],
        [0.3, 0.5],
        [0.7, 0.5],
        [0.3, 0.74],
        [0.7, 0.74],
      ],
    };

    const pips = pipMap[value] || pipMap[1];
    const pipRadius = value === 1 ? 30 : 21;
    const pipColor = value === 1 ? '#B93829' : '#2D1A10';

    for (const [nx, ny] of pips) {
      const px = nx * size;
      const py = ny * size;

      // Soft recessed rim highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(px + 2, py + 2.5, pipRadius + 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Main carved pip
      ctx.fillStyle = pipColor;
      ctx.beginPath();
      ctx.arc(px, py, pipRadius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner specular dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(
        px - pipRadius * 0.28,
        py - pipRadius * 0.28,
        pipRadius * 0.25,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createPawPrintTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(84, 42, 24, 0.75)';
    // Main pad
    ctx.beginPath();
    ctx.ellipse(64, 78, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    // 4 cute mouse toes
    const toes: Array<[number, number, number]> = [
      [35, 50, -0.35],
      [54, 38, -0.1],
      [74, 38, 0.1],
      [93, 50, 0.35],
    ];
    for (const [tx, ty, rot] of toes) {
      ctx.beginPath();
      ctx.ellipse(tx, ty, 9, 12, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * BoxGeometry face order:
 * 0:+X(3), 1:-X(4), 2:+Y(1), 3:-Y(6), 4:+Z(2), 5:-Z(5)
 */
export function createWoodenDie(size = 0.76): THREE.Group {
  const group = new THREE.Group();
  const faceValues = [3, 4, 1, 6, 2, 5];
  const materials = faceValues.map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: createDieFaceTexture(v),
        roughness: 0.38,
        metalness: 0.04,
      })
  );

  const dieMesh = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    materials
  );
  dieMesh.castShadow = true;
  dieMesh.receiveShadow = true;
  group.add(dieMesh);

  // Subtle carved wooden corner frame rim for tactile boardgame depth
  const edgeGeo = new THREE.EdgesGeometry(
    new THREE.BoxGeometry(size * 1.003, size * 1.003, size * 1.003)
  );
  const edgeLine = new THREE.LineSegments(
    edgeGeo,
    new THREE.LineBasicMaterial({
      color: 0xb88b58,
      transparent: true,
      opacity: 0.35,
    })
  );
  group.add(edgeLine);

  return group;
}

/**
 * Exact target quaternion so `value` (1..6) sits flat pointing +Y (upward).
 */
export function getDieQuaternionForValue(
  value: number,
  yawRadians = 0.25
): THREE.Quaternion {
  const faceEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  switch (value) {
    case 1:
      faceEuler.set(0, 0, 0);
      break;
    case 2:
      faceEuler.set(-Math.PI / 2, 0, 0);
      break;
    case 3:
      faceEuler.set(0, 0, Math.PI / 2);
      break;
    case 4:
      faceEuler.set(0, 0, -Math.PI / 2);
      break;
    case 5:
      faceEuler.set(Math.PI / 2, 0, 0);
      break;
    case 6:
      faceEuler.set(Math.PI, 0, 0);
      break;
    default:
      faceEuler.set(0, 0, 0);
  }
  const qFace = new THREE.Quaternion().setFromEuler(faceEuler);
  const qYaw = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    yawRadians
  );
  return qYaw.multiply(qFace);
}

/**
 * Turned walnut wooden dice shaker cup (open at bottom when upside-down on table)
 */
export function createWoodenDiceCup(options?: {
  accentHex?: string;
  scale?: number;
}): THREE.Group {
  const group = new THREE.Group();
  const woodTex = createWoodGrainTexture('#6F4529', '#4A2B17', 256);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.45,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  // Ergonomic lathe profile (y=0 is wide open mouth resting on table, y=1.35 is rounded top base)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.68, 0.0),
    new THREE.Vector2(0.71, 0.06),
    new THREE.Vector2(0.64, 0.42),
    new THREE.Vector2(0.56, 0.92),
    new THREE.Vector2(0.51, 1.24),
    new THREE.Vector2(0.42, 1.33),
    new THREE.Vector2(0.0, 1.35),
  ];
  const cupGeo = new THREE.LatheGeometry(pts, 32);
  const cupMesh = new THREE.Mesh(cupGeo, woodMat);
  cupMesh.castShadow = true;
  cupMesh.receiveShadow = true;
  group.add(cupMesh);

  // Felt collar ring around mouth rim
  const feltMat = new THREE.MeshStandardMaterial({
    color: options?.accentHex ? new THREE.Color(options.accentHex) : 0x9e3026,
    roughness: 0.85,
    metalness: 0.02,
  });
  const rimRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.685, 0.042, 12, 32),
    feltMat
  );
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.04;
  rimRing.castShadow = true;
  group.add(rimRing);

  // Brass decorative band around middle
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.3,
    metalness: 0.78,
  });
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.595, 0.022, 10, 32),
    brassMat
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.68;
  group.add(band);

  // Optional colored player crest medallion on top
  if (options?.accentHex) {
    const crest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.05, 24),
      new THREE.MeshStandardMaterial({
        color: options.accentHex,
        roughness: 0.48,
        metalness: 0.05,
      })
    );
    crest.position.y = 1.35;
    group.add(crest);
  }

  if (options?.scale) {
    group.scale.setScalar(options.scale);
  }
  return group;
}

/**
 * Beveled golden Swiss cheese wedge with carved dimple holes
 */
export function createSwissCheeseWedge(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(-0.72, -0.45);
  shape.lineTo(0.84, 0.0);
  shape.lineTo(-0.56, 0.56);
  shape.quadraticCurveTo(-0.76, 0.08, -0.72, -0.45);

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 16,
  });
  extrudeGeo.rotateX(-Math.PI / 2);
  extrudeGeo.center();

  const cheeseMat = new THREE.MeshStandardMaterial({
    color: 0xf7be38,
    roughness: 0.42,
    metalness: 0.04,
    emissive: 0x3b2200,
    emissiveIntensity: 0.14,
  });

  const wedge = new THREE.Mesh(extrudeGeo, cheeseMat);
  wedge.position.y = 0.34;
  wedge.castShadow = true;
  wedge.receiveShadow = true;
  group.add(wedge);

  // Sculpted deeper cheddar Swiss holes
  const holeMat = new THREE.MeshStandardMaterial({
    color: 0xc97f10,
    roughness: 0.72,
    metalness: 0.02,
  });

  const holeSpecs: Array<[number, number, number, number]> = [
    [-0.18, 0.64, 0.08, 0.11],
    [0.24, 0.63, -0.04, 0.08],
    [-0.42, 0.63, -0.18, 0.09],
    [0.05, 0.32, 0.25, 0.1],
    [-0.36, 0.28, 0.32, 0.08],
    [0.34, 0.31, -0.18, 0.09],
    [-0.16, 0.36, -0.28, 0.11],
  ];

  for (const [hx, hy, hz, hr] of holeSpecs) {
    const hole = new THREE.Mesh(new THREE.SphereGeometry(hr, 14, 14), holeMat);
    hole.position.set(hx, hy, hz);
    hole.scale.set(1, 0.65, 1);
    group.add(hole);
  }

  group.scale.setScalar(scale);
  return group;
}
