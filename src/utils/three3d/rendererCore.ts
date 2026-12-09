import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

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
