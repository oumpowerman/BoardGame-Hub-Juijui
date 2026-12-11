import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  detectSoftwareWebGL,
  disposeObjectTree,
} from '../../utils/three3d/rendererCore';
import {
  createNavbarCheeseRig,
  createNavbarDropperRig,
  createNavbarMouseRig,
  createSoftGroundShadowTexture,
} from './navbarHeistModels';
import {
  CAMERA_TARGET_Y,
  CAMERA_Y,
  createNavbarHeistSimulation,
  FRUSTUM_HEIGHT,
  NavbarAnchorTelemetry,
  NavbarHoveredZone,
} from './navbarHeistSimulation';

import type { NavbarContactSnapshot } from './navbarDomPhysics';

export type { NavbarAnchorTelemetry, NavbarHoveredZone };

export interface NavbarHeistController {
  updateTelemetry: (next: NavbarAnchorTelemetry) => void;
  setReducedMotion: (reduced: boolean) => void;
  setPaused: (paused: boolean) => void;
  tryInteractAtClientPoint: (
    clientX: number,
    clientY: number,
    barRect: DOMRect
  ) => boolean;
  dispose: () => void;
}

export function createNavbarHeistController(
  container: HTMLElement,
  initialTelemetry: NavbarAnchorTelemetry,
  options?: {
    reducedMotion?: boolean;
    onContactFrame?: (
      contact: NavbarContactSnapshot,
      dt: number,
      reducedMotion: boolean
    ) => void;
  }
): NavbarHeistController {
  const isSoftGl = detectSoftwareWebGL();
  let telemetry: NavbarAnchorTelemetry = { ...initialTelemetry };
  let reducedMotion = Boolean(options?.reducedMotion);
  let externalPaused = false;
  let contextLost = false;
  let disposed = false;

  const initW = Math.max(container.clientWidth || telemetry.barWidth || 360, 160);
  const initH = Math.max(container.clientHeight || telemetry.barHeight || 48, 36);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftGl,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setSize(initW, initH, false);
  renderer.setPixelRatio(
    isSoftGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.pointerEvents = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const halfH = FRUSTUM_HEIGHT * 0.5;
  const initAspect = initW / Math.max(initH, 1);
  const camera = new THREE.OrthographicCamera(
    -halfH * initAspect,
    halfH * initAspect,
    halfH,
    -halfH,
    0.1,
    30
  );
  camera.position.set(0, CAMERA_Y, 10);
  camera.lookAt(0, CAMERA_TARGET_Y, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmrem.dispose();

  const hemiLight = new THREE.HemisphereLight(0xfff4e2, 0x6f4a2e, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
  keyLight.position.set(3.2, 6.5, 5.4);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffcf88, 0.72);
  rimLight.position.set(-4.5, 2.8, -3.5);
  scene.add(rimLight);

  const shadowTex = createSoftGroundShadowTexture();
  const mouseRig = createNavbarMouseRig(shadowTex);
  const cheeseRig = createNavbarCheeseRig(shadowTex);
  const dropperRig = createNavbarDropperRig();

  scene.add(mouseRig.root, cheeseRig.root, dropperRig.root);

  if (!isSoftGl) {
    renderer.compile(scene, camera);
  }

  const simulation = createNavbarHeistSimulation({
    scene,
    mouseRig,
    cheeseRig,
    dropperRig,
    initialTelemetry: telemetry,
  });

  const syncCameraSize = () => {
    const w = Math.max(container.clientWidth || telemetry.barWidth, 160);
    const h = Math.max(container.clientHeight || telemetry.barHeight, 36);
    telemetry.barWidth = w;
    telemetry.barHeight = h;

    const aspect = w / h;
    const hHalf = FRUSTUM_HEIGHT * 0.5;
    camera.left = -hHalf * aspect;
    camera.right = hHalf * aspect;
    camera.top = hHalf;
    camera.bottom = -hHalf;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };

  let rafId = 0;
  let softTimerId = 0;
  let lastTime = performance.now();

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

  const afterDraw = (cb: () => void) => {
    if (disposed || externalPaused || contextLost || reducedMotion) return;
    try {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed || externalPaused || contextLost || reducedMotion) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            softTimerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            softTimerId = window.setTimeout(() => {
              if (!disposed && !externalPaused && !contextLost && !reducedMotion) {
                cb();
              }
            }, 80);
          }
        };
        softTimerId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback for WebGL1
    }
    softTimerId = window.setTimeout(() => {
      if (!disposed && !externalPaused && !contextLost && !reducedMotion) {
        rafId = window.requestAnimationFrame(cb);
      }
    }, 80);
  };

  const renderFrame = (dt: number) => {
    if (disposed || contextLost) return;
    const contact = simulation.step(dt, telemetry, reducedMotion);
    options?.onContactFrame?.(contact, dt, reducedMotion);
    renderer.render(scene, camera);
  };

  const scheduleNext = () => {
    if (disposed || externalPaused || contextLost || reducedMotion) return;
    const loop = () => {
      if (disposed || externalPaused || contextLost || reducedMotion) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) * 0.001, 0.06);
      lastTime = now;

      renderFrame(dt);
      if (isSoftGl) {
        afterDraw(loop);
      } else {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    if (isSoftGl) {
      afterDraw(loop);
    } else {
      rafId = window.requestAnimationFrame(loop);
    }
  };

  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    syncCameraSize();
    if (reducedMotion || externalPaused) {
      renderFrame(0);
    }
  });
  resizeObserver.observe(container);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    cancelLoop();
  };

  const handleContextRestored = () => {
    contextLost = false;
    if (!reducedMotion && !externalPaused && !disposed) {
      lastTime = performance.now();
      scheduleNext();
    }
  };

  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener(
    'webglcontextrestored',
    handleContextRestored
  );

  renderFrame(0.016);
  if (!reducedMotion && !externalPaused) {
    scheduleNext();
  }

  return {
    updateTelemetry: (next) => {
      const sizeChanged =
        Math.abs(next.barWidth - telemetry.barWidth) > 1 ||
        Math.abs(next.barHeight - telemetry.barHeight) > 1;
      telemetry = { ...next };
      if (sizeChanged) {
        syncCameraSize();
      }
    },
    setReducedMotion: (nextReduced) => {
      if (reducedMotion === nextReduced) return;
      reducedMotion = nextReduced;
      cancelLoop();
      if (reducedMotion) {
        renderFrame(0);
      } else if (!externalPaused && !contextLost) {
        lastTime = performance.now();
        scheduleNext();
      }
    },
    setPaused: (paused) => {
      if (externalPaused === paused) return;
      externalPaused = paused;
      if (paused) {
        cancelLoop();
      } else if (!reducedMotion && !contextLost) {
        lastTime = performance.now();
        scheduleNext();
      }
    },
    tryInteractAtClientPoint: (clientX, clientY, barRect) =>
      simulation.tryInteractAtClientPoint(
        clientX,
        clientY,
        barRect,
        telemetry,
        reducedMotion
      ),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      cancelLoop();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      disposeObjectTree(scene);
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
