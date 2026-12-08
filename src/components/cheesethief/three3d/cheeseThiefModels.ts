import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const MOUSE_FIGURINE_PALETTE = [
  '#E07A5F', // warm terracotta clay
  '#5E8C61', // sage boardgame wood
  '#4F7CAC', // denim slate blue
  '#D49A6A', // honey biscuit
  '#9C6B98', // plum berry clay
  '#3D8B8B', // teal ceramic
  '#C85A53', // cozy crimson wood
  '#7A8B5C', // olive moss clay
];

export function getMouseColorForPlayer(playerId: string, index: number): string {
  let hash = index * 31;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) >>> 0;
  }
  return MOUSE_FIGURINE_PALETTE[hash % MOUSE_FIGURINE_PALETTE.length];
}

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = false;
    return false;
  }
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa OffScreen/i.test(
        gpu
      );
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}

export function isSoftwareWebGL(_renderer?: THREE.WebGLRenderer): boolean {
  return detectSoftwareWebGL();
}

/** Frame-rate independent exponential smoothing alpha for Vector3.lerp / Quaternion.slerp */
export function dampAlpha(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * Math.max(0, Math.min(dt, 0.1)));
}

/** Smooth non-cusp bounce curve in [0, 1] (zero velocity at ground contact) */
export function smoothBounce(phase: number): number {
  return (1 - Math.cos(phase * 2)) * 0.5;
}

export interface SafeRendererBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  envTarget: THREE.WebGLRenderTarget;
  isSoftGl: boolean;
  scheduleNextFrame: (loop: () => void) => void;
  setPaused: (paused: boolean) => void;
  attachResizeObserver: (
    camera: THREE.PerspectiveCamera,
    minWidth: number,
    minHeight: number,
    onDidResize?: () => void
  ) => () => void;
  cancelLoop: () => void;
  dispose: () => void;
}

export function createBoardgameRenderer(
  container: HTMLElement,
  options?: { backgroundColor?: number; nightMood?: boolean }
): SafeRendererBundle {
  const width = Math.max(container.clientWidth || 320, 160);
  const height = Math.max(container.clientHeight || 280, 160);
  const isSoftGl = detectSoftwareWebGL();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftGl,
    alpha: false,
    powerPreference: 'high-performance',
  });

  renderer.setSize(width, height, false);
  renderer.setPixelRatio(
    isSoftGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options?.nightMood ? 0.96 : 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !isSoftGl;
  if (!isSoftGl) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const bgHex =
    options?.backgroundColor ?? (options?.nightMood ? 0x161224 : 0x261911);
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, options?.nightMood ? 0.048 : 0.032);

  // Studio-grade neutral IBL reflection environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmrem.dispose();

  // Warm tabletop cafe lighting rig
  const hemiLight = new THREE.HemisphereLight(
    options?.nightMood ? 0xb7c6f5 : 0xffeedb,
    0x3c2415,
    options?.nightMood ? 0.58 : 0.78
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    options?.nightMood ? 0xffe4b8 : 0xfff2dc,
    options?.nightMood ? 1.25 : 1.55
  );
  keyLight.position.set(3.8, 7.2, 4.5);
  if (!isSoftGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 5.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
  }
  scene.add(keyLight);

  // Cozy table lantern rim light
  const lanternRim = new THREE.PointLight(
    options?.nightMood ? 0xffb347 : 0xffc87a,
    options?.nightMood ? 1.5 : 1.05,
    14,
    1.7
  );
  lanternRim.position.set(-2.8, 3.2, -2.4);
  scene.add(lanternRim);

  let rafId = 0;
  let softTimerId = 0;
  let disposed = false;
  let paused = false;
  let scheduledLoop: (() => void) | null = null;
  let pendingWhilePaused = false;

  const afterDraw = (cb: () => void) => {
    if (disposed || paused) return;
    try {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed || paused) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            softTimerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            softTimerId = window.setTimeout(() => {
              if (!disposed && !paused) cb();
            }, 80);
          }
        };
        softTimerId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback for WebGL1 contexts
    }
    softTimerId = window.setTimeout(() => {
      if (!disposed && !paused) rafId = window.requestAnimationFrame(cb);
    }, 80);
  };

  const scheduleNextFrame = (loop: () => void) => {
    if (disposed) return;
    scheduledLoop = loop;
    if (paused) {
      pendingWhilePaused = true;
      return;
    }
    pendingWhilePaused = false;
    if (isSoftGl) {
      afterDraw(loop);
    } else {
      rafId = window.requestAnimationFrame(loop);
    }
  };

  const cancelLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (softTimerId) {
      window.clearTimeout(softTimerId);
      softTimerId = 0;
    }
  };

  const setPaused = (nextPaused: boolean) => {
    if (disposed || paused === nextPaused) return;
    paused = nextPaused;
    if (paused) {
      cancelLoop();
      pendingWhilePaused = Boolean(scheduledLoop);
    } else if (pendingWhilePaused && scheduledLoop) {
      const loopToResume = scheduledLoop;
      pendingWhilePaused = false;
      scheduleNextFrame(loopToResume);
    }
  };

  const attachResizeObserver = (
    camera: THREE.PerspectiveCamera,
    minWidth: number,
    minHeight: number,
    onDidResize?: () => void
  ) => {
    let lastW = Math.max(container.clientWidth || minWidth, minWidth);
    let lastH = Math.max(container.clientHeight || minHeight, minHeight);

    const observer = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(container.clientWidth, minWidth);
      const h = Math.max(container.clientHeight, minHeight);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (!paused) {
        onDidResize?.();
        renderer.render(scene, camera);
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scheduledLoop = null;
    cancelLoop();
    disposeObjectTree(scene);
    envTarget.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return {
    renderer,
    scene,
    envTarget,
    isSoftGl,
    scheduleNextFrame,
    setPaused,
    attachResizeObserver,
    cancelLoop,
    dispose,
  };
}

export function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    const matList = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
      ? [mesh.material]
      : [];
    for (const mat of matList) {
      materials.add(mat);
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map) textures.add(std.map);
      if (std.roughnessMap) textures.add(std.roughnessMap);
      if (std.normalMap) textures.add(std.normalMap);
      if (std.alphaMap) textures.add(std.alphaMap);
    }
  });

  textures.forEach((t) => {
    if (!t.userData?.sharedTexture) {
      t.dispose();
    }
  });
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

/**
 * Procedural honey-oak or walnut wood grain texture (no external URLs)
 */
export function createWoodGrainTexture(
  baseHex = '#B87C4C',
  grainHex = '#8D5830',
  size = 256
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle board planks & curved wood rings
    ctx.strokeStyle = grainHex;
    for (let i = 0; i < 42; i++) {
      ctx.globalAlpha = 0.08 + (i % 5) * 0.03;
      ctx.lineWidth = 1.2 + (i % 3) * 0.9;
      ctx.beginPath();
      const yBase = (i / 42) * size;
      ctx.moveTo(0, yBase);
      for (let x = 0; x <= size; x += 24) {
        const wave = Math.sin(x * 0.025 + i * 0.7) * 5.5;
        ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }

    // Fine warm speckle grain
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = '#FFFFFF';
    for (let k = 0; k < 220; k++) {
      const rx = (k * 73) % size;
      const ry = (k * 137) % size;
      ctx.fillRect(rx, ry, 8, 1.5);
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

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
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size * 1.003, size * 1.003, size * 1.003));
  const edgeLine = new THREE.LineSegments(
    edgeGeo,
    new THREE.LineBasicMaterial({ color: 0xb88b58, transparent: true, opacity: 0.35 })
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

export interface TabletopStageHandle {
  group: THREE.Group;
  plateGroup: THREE.Group;
  crumbsAndPawsGroup: THREE.Group;
}

/**
 * Warm honey-oak wooden round boardgame table + ceramic cheese plate + crumbs/paw trail
 */
export function createTabletopStage(): TabletopStageHandle {
  const group = new THREE.Group();

  const woodTex = createWoodGrainTexture('#BC8250', '#8A562C', 512);
  woodTex.repeat.set(2, 2);

  // Main wooden tabletop surface (top sits at y = 0)
  const tableMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.56,
    metalness: 0.04,
  });
  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(4.8, 4.95, 0.38, 56),
    tableMat
  );
  tableTop.position.y = -0.19;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  // Raised dark walnut outer rim
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x5c361c,
    roughness: 0.44,
    metalness: 0.08,
  });
  const outerRim = new THREE.Mesh(
    new THREE.TorusGeometry(4.82, 0.16, 14, 64),
    rimMat
  );
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.y = 0.02;
  outerRim.receiveShadow = true;
  group.add(outerRim);

  // Subtle decorative inlaid boardgame circle on the table
  const inlayMat = new THREE.MeshStandardMaterial({
    color: 0x8f5d32,
    roughness: 0.65,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const inlayRing = new THREE.Mesh(
    new THREE.RingGeometry(1.72, 1.8, 56),
    inlayMat
  );
  inlayRing.rotation.x = -Math.PI / 2;
  inlayRing.position.y = 0.004;
  inlayRing.receiveShadow = true;
  group.add(inlayRing);

  // Center cream ceramic cheese plate (bottom-to-top LatheGeometry winding so all normals face outward)
  const plateGroup = new THREE.Group();
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xfaf4e8,
    roughness: 0.24,
    metalness: 0.04,
  });
  const platePts = [
    new THREE.Vector2(0.0, 0.012),
    new THREE.Vector2(0.88, 0.012),
    new THREE.Vector2(0.96, 0.018),
    new THREE.Vector2(1.19, 0.075),
    new THREE.Vector2(1.24, 0.125),
    new THREE.Vector2(1.2, 0.135),
    new THREE.Vector2(1.13, 0.105),
    new THREE.Vector2(0.93, 0.052),
    new THREE.Vector2(0.0, 0.052),
  ];
  const plateMesh = new THREE.Mesh(
    new THREE.LatheGeometry(platePts, 48),
    ceramicMat
  );
  plateMesh.receiveShadow = true;
  plateMesh.castShadow = true;
  plateGroup.add(plateMesh);

  // Gold plate accent rim
  const goldRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.21, 0.018, 10, 48),
    new THREE.MeshStandardMaterial({
      color: 0xdcb152,
      roughness: 0.28,
      metalness: 0.82,
    })
  );
  goldRim.rotation.x = Math.PI / 2;
  goldRim.position.y = 0.132;
  plateGroup.add(goldRim);

  group.add(plateGroup);

  // Crumbs & Paw Prints Trail (shown when cheese is stolen)
  const crumbsAndPawsGroup = new THREE.Group();
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xf4bd3b,
    roughness: 0.55,
  });
  const crumbPositions: Array<[number, number, number, number]> = [
    [0.24, 0.078, 0.18, 0.055],
    [-0.31, 0.074, -0.14, 0.048],
    [0.08, 0.072, -0.26, 0.042],
    [-0.12, 0.076, 0.34, 0.05],
    [0.52, 0.072, 0.45, 0.04],
    [1.12, 0.032, 0.88, 0.038],
  ];
  for (const [cx, cy, cz, cr] of crumbPositions) {
    const crumb = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 0), crumbMat);
    crumb.position.set(cx, cy, cz);
    crumb.rotation.set(cx * 3, cy * 5, cz * 2);
    crumbsAndPawsGroup.add(crumb);
  }

  const pawTex = createPawPrintTexture();
  const pawMat = new THREE.MeshBasicMaterial({
    map: pawTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const pawSteps: Array<[number, number, number]> = [
    [0.45, 0.82, -0.55],
    [0.88, 1.18, -0.45],
    [1.36, 1.56, -0.52],
    [1.82, 1.98, -0.48],
  ];
  for (const [px, pz, rotY] of pawSteps) {
    const paw = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), pawMat);
    paw.rotation.x = -Math.PI / 2;
    paw.rotation.z = rotY;
    paw.position.set(px, 0.015, pz);
    crumbsAndPawsGroup.add(paw);
  }

  crumbsAndPawsGroup.visible = false;
  group.add(crumbsAndPawsGroup);

  return { group, plateGroup, crumbsAndPawsGroup };
}

export interface MouseFigurineHandle {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  leftPaw: THREE.Mesh;
  rightPaw: THREE.Mesh;
  awakeEyes: THREE.Group;
  sleepyEyes: THREE.Group;
}

/**
 * Cute 12-part wooden/clay tabletop boardgame mouse figurine
 */
export function createCuteMouseFigurine(options?: {
  bodyColor?: string;
  isBandit?: boolean;
  sleeping?: boolean;
  scale?: number;
}): MouseFigurineHandle {
  const group = new THREE.Group();
  const bodyColor = options?.bodyColor || '#D98A6C';

  // Handcrafted wooden meeple plinth base
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.5, 0.1, 24),
    new THREE.MeshStandardMaterial({
      color: 0x7c4c28,
      roughness: 0.5,
      metalness: 0.06,
    })
  );
  plinth.position.y = 0.05;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.1;
  group.add(bodyGroup);

  const clayMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bodyColor),
    roughness: 0.62,
    metalness: 0.03,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    roughness: 0.68,
    metalness: 0.02,
  });
  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xf4a4b4,
    roughness: 0.55,
    metalness: 0.02,
  });
  const darkBeadMat = new THREE.MeshStandardMaterial({
    color: 0x1b1512,
    roughness: 0.16,
    metalness: 0.18,
  });

  // Plump pear-shaped clay body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 18), clayMat);
  torso.scale.set(0.96, 1.12, 0.94);
  torso.position.y = 0.42;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Soft cream tummy patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), creamMat);
  belly.scale.set(0.95, 1.05, 0.62);
  belly.position.set(0, 0.38, 0.25);
  bodyGroup.add(belly);

  // Cute stubby front paws (animatable to wave or lift cheese)
  const pawGeo = new THREE.SphereGeometry(0.11, 14, 12);
  const leftPaw = new THREE.Mesh(pawGeo, creamMat);
  leftPaw.scale.set(0.9, 0.85, 1.3);
  leftPaw.position.set(-0.27, 0.46, 0.27);
  leftPaw.castShadow = true;
  bodyGroup.add(leftPaw);

  const rightPaw = new THREE.Mesh(pawGeo, creamMat);
  rightPaw.scale.set(0.9, 0.85, 1.3);
  rightPaw.position.set(0.27, 0.46, 0.27);
  rightPaw.castShadow = true;
  bodyGroup.add(rightPaw);

  // Little feet resting on plinth
  const footGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const leftFoot = new THREE.Mesh(footGeo, pinkMat);
  leftFoot.scale.set(0.95, 0.55, 1.4);
  leftFoot.position.set(-0.18, 0.06, 0.2);
  bodyGroup.add(leftFoot);

  const rightFoot = new THREE.Mesh(footGeo, pinkMat);
  rightFoot.scale.set(0.95, 0.55, 1.4);
  rightFoot.position.set(0.18, 0.06, 0.2);
  bodyGroup.add(rightFoot);

  // Curled clay tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, -0.34),
    new THREE.Vector3(0.12, 0.16, -0.56),
    new THREE.Vector3(0.32, 0.28, -0.52),
    new THREE.Vector3(0.38, 0.42, -0.36),
  ]);
  const tail = new THREE.Mesh(
    new THREE.TubeGeometry(tailCurve, 18, 0.042, 8, false),
    pinkMat
  );
  tail.castShadow = true;
  bodyGroup.add(tail);

  // Articulated Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.94, 0.06);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 22, 18), clayMat);
  head.scale.set(1.06, 0.96, 1.0);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // Snout + pink button nose
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 16), creamMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.04, 0.34);
  headGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), pinkMat);
  nose.position.set(0, -0.03, 0.47);
  headGroup.add(nose);

  // Big round boardgame mouse ears
  const makeEar = (side: -1 | 1): THREE.Group => {
    const earG = new THREE.Group();
    earG.position.set(side * 0.29, 0.26, -0.04);
    earG.rotation.z = -side * 0.26;
    earG.rotation.y = side * 0.2;

    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.075, 22),
      clayMat
    );
    outer.rotation.x = Math.PI / 2;
    outer.castShadow = true;
    earG.add(outer);

    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.135, 0.082, 18),
      pinkMat
    );
    inner.rotation.x = Math.PI / 2;
    inner.position.z = 0.008;
    earG.add(inner);

    return earG;
  };

  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);
  headGroup.add(leftEar, rightEar);

  // Awake glossy bead eyes
  const awakeEyes = new THREE.Group();
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 14, 12),
      darkBeadMat
    );
    eye.position.set(side * 0.135, 0.055, 0.275);
    awakeEyes.add(eye);

    const sparkle = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    sparkle.position.set(side * 0.12, 0.074, 0.322);
    awakeEyes.add(sparkle);
  }
  headGroup.add(awakeEyes);

  // Sleepy closed eyes (curved arcs)
  const sleepyEyes = new THREE.Group();
  for (const side of [-1, 1] as const) {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.015, 8, 14, Math.PI),
      darkBeadMat
    );
    arc.position.set(side * 0.135, 0.05, 0.295);
    arc.rotation.z = Math.PI;
    sleepyEyes.add(arc);
  }
  headGroup.add(sleepyEyes);

  awakeEyes.visible = !options?.sleeping;
  sleepyEyes.visible = Boolean(options?.sleeping);

  // Delicate clay whiskers
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a22,
    roughness: 0.7,
  });
  for (const side of [-1, 1] as const) {
    for (const dy of [-0.015, 0.025]) {
      const whisker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6),
        whiskerMat
      );
      whisker.rotation.z = Math.PI / 2 + side * (dy > 0 ? 0.16 : -0.14);
      whisker.position.set(side * 0.22, -0.04 + dy, 0.33);
      headGroup.add(whisker);
    }
  }

  // Optional Bandit Thief Mask & Cap
  if (options?.isBandit) {
    const banditMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b26,
      roughness: 0.52,
      metalness: 0.12,
    });
    const maskBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.355, 0.348, 0.13, 24, 1, true),
      banditMat
    );
    maskBand.position.set(0, 0.06, 0.0);
    headGroup.add(maskBand);

    // Cute tiny thief beret/cap
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      banditMat
    );
    cap.position.set(0, 0.22, -0.02);
    cap.rotation.x = -0.15;
    headGroup.add(cap);
  }

  if (options?.scale) {
    group.scale.setScalar(options.scale);
  }

  return {
    group,
    bodyGroup,
    headGroup,
    leftEar,
    rightEar,
    leftPaw,
    rightPaw,
    awakeEyes,
    sleepyEyes,
  };
}

/**
 * Cute miniature wooden trickster hat for Fall Mouse verdict reveal
 */
export function attachFallMouseHat(headGroup: THREE.Group): void {
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.28, -0.02);

  const purpleMat = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    roughness: 0.45,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.3,
    metalness: 0.65,
  });

  const brim = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.045, 10, 24),
    goldMat
  );
  brim.rotation.x = Math.PI / 2;
  hatGroup.add(brim);

  for (const side of [-1, 1] as const) {
    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.32, 14),
      purpleMat
    );
    horn.position.set(side * 0.14, 0.14, 0);
    horn.rotation.z = -side * 0.55;
    hatGroup.add(horn);

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), goldMat);
    bell.position.set(side * 0.27, 0.25, 0);
    hatGroup.add(bell);
  }

  headGroup.add(hatGroup);
}

export interface TabletopLanternHandle {
  group: THREE.Group;
  flameLight: THREE.PointLight;
  glassMat: THREE.MeshStandardMaterial;
}

/**
 * Miniature handcrafted brass & warm amber glass oil lantern prop for iPad table rim
 */
export function createTabletopOilLantern(scale = 1): TabletopLanternHandle {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9963e,
    roughness: 0.32,
    metalness: 0.82,
  });

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.3, 0.14, 24),
    brassMat
  );
  base.position.y = 0.07;
  base.castShadow = true;
  group.add(base);

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffa834,
    emissiveIntensity: 1.3,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.86,
  });
  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.19, 0.42, 20),
    glassMat
  );
  chimney.position.y = 0.34;
  group.add(chimney);

  // Brass cap + handle ring
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.18, 24),
    brassMat
  );
  cap.position.y = 0.62;
  cap.castShadow = true;
  group.add(cap);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.018, 8, 20),
    brassMat
  );
  handle.position.y = 0.75;
  group.add(handle);

  // 3 thin protective cage struts
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.46, 6),
      brassMat
    );
    rib.position.set(Math.cos(a) * 0.21, 0.35, Math.sin(a) * 0.21);
    group.add(rib);
  }

  const flameLight = new THREE.PointLight(0xffb44c, 1.4, 8.5, 1.8);
  flameLight.position.set(0, 0.38, 0);
  group.add(flameLight);

  group.scale.setScalar(scale);
  return { group, flameLight, glassMat };
}

export interface GoldenMotesHandle {
  points: THREE.Points;
  update: (elapsed: number, nightMode?: boolean) => void;
}

/**
 * Soft glowing 3D golden dust motes / fireflies floating above the tabletop
 */
export function createGoldenDustMotes(
  count = 64,
  radius = 4.6,
  height = 3.2
): GoldenMotesHandle {
  const spriteSize = 64;
  const canvas = document.createElement('canvas');
  canvas.width = spriteSize;
  canvas.height = spriteSize;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(
      spriteSize / 2,
      spriteSize / 2,
      2,
      spriteSize / 2,
      spriteSize / 2,
      spriteSize / 2
    );
    g.addColorStop(0, 'rgba(255, 248, 210, 1)');
    g.addColorStop(0.4, 'rgba(253, 210, 96, 0.72)');
    g.addColorStop(1, 'rgba(253, 186, 48, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, spriteSize, spriteSize);
  }
  const spriteTex = new THREE.CanvasTexture(canvas);
  spriteTex.colorSpace = THREE.SRGBColorSpace;

  const positions = new Float32Array(count * 3);
  const baseCoords = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(((i * 37) % 100) / 100) * radius;
    const theta = ((i * 137.5) * Math.PI) / 180;
    const x = Math.cos(theta) * r;
    const y = 0.25 + (((i * 29) % 100) / 100) * height;
    const z = Math.sin(theta) * r;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    baseCoords[i * 3] = x;
    baseCoords[i * 3 + 1] = y;
    baseCoords[i * 3 + 2] = z;

    seeds[i * 2] = theta;
    seeds[i * 2 + 1] = 0.4 + ((i * 19) % 10) * 0.08;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    map: spriteTex,
    size: 0.22,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffe08a,
  });

  const points = new THREE.Points(geo, mat);

  const update = (elapsed: number, nightMode = false) => {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const baseX = baseCoords[i * 3];
      const baseY = baseCoords[i * 3 + 1];
      const baseZ = baseCoords[i * 3 + 2];
      const basePhase = seeds[i * 2];
      const speed = seeds[i * 2 + 1];
      posAttr.setXYZ(
        i,
        baseX + Math.sin(elapsed * speed * 0.65 + basePhase) * 0.26,
        baseY + Math.sin(elapsed * speed * 0.9 + basePhase) * 0.24,
        baseZ + Math.cos(elapsed * speed * 0.65 + basePhase) * 0.26
      );
    }
    posAttr.needsUpdate = true;
    mat.color.setHex(nightMode ? 0xffe999 : 0xffd275);
    mat.opacity = (nightMode ? 0.8 : 0.62) + Math.sin(elapsed * 2.1) * 0.1;
  };

  return { points, update };
}

/**
 * Volumetric translucent sunrise / spotlight cone shaft (pure procedural gradient)
 */
export function createVolumetricBeamCone(options?: {
  topRadius?: number;
  bottomRadius?: number;
  height?: number;
  colorHex?: number;
  opacity?: number;
}): { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial } {
  const topR = options?.topRadius ?? 0.65;
  const botR = options?.bottomRadius ?? 2.35;
  const h = options?.height ?? 6.2;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  const beamTex = new THREE.CanvasTexture(canvas);
  beamTex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.CylinderGeometry(topR, botR, h, 32, 1, true);
  const material = new THREE.MeshBasicMaterial({
    color: options?.colorHex ?? 0xffdf88,
    alphaMap: beamTex,
    transparent: true,
    opacity: options?.opacity ?? 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = h * 0.5;
  return { mesh, material };
}

export interface ClockHourPegHandle {
  hour: number;
  group: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
}

/**
 * 6 brass-and-enamel 1:00..6:00 AM tabletop hour markers around the central cheese plate
 */
export function createClockHourPegs(radius = 1.62): {
  group: THREE.Group;
  pegs: ClockHourPegHandle[];
} {
  const group = new THREE.Group();
  const pegs: ClockHourPegHandle[] = [];

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    roughness: 0.34,
    metalness: 0.78,
  });

  for (let h = 1; h <= 6; h++) {
    const deg = (h - 1) * 60 - 60;
    const rad = (deg * Math.PI) / 180;
    const x = Math.cos(rad) * radius;
    const z = Math.sin(rad) * radius;

    const pegGroup = new THREE.Group();
    pegGroup.position.set(x, 0, z);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.2, 0.06, 20),
      brassMat
    );
    ring.position.y = 0.03;
    ring.receiveShadow = true;
    pegGroup.add(ring);

    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x3b2d47,
      emissive: 0xffc83d,
      emissiveIntensity: 0.12,
      roughness: 0.32,
      metalness: 0.12,
    });
    const gem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.07, 18),
      glowMat
    );
    gem.position.y = 0.04;
    pegGroup.add(gem);

    group.add(pegGroup);
    pegs.push({ hour: h, group: pegGroup, glowMat });
  }

  return { group, pegs };
}

