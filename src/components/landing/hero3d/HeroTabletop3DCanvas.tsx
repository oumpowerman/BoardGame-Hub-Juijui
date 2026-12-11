import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  dampAlpha,
  detectSoftwareWebGL,
  disposeObjectTree,
} from '../../../utils/three3d/rendererCore';
import { createHeroTabletop3DWorld } from './heroTabletopModels';
import {
  HERO_MORPH_CYCLE_SEC,
  applyTabletopPhysicsImpulse,
  updateHeroTabletopTimeline,
} from './heroTabletopTimeline';

interface HeroTabletop3DCanvasProps {
  onWebGLError: () => void;
}

const CLICK_DRAG_THRESHOLD_PX = 8;

// Pre-allocated camera lookAt scratch vector (zero GC in loop)
const _camLookTarget = new THREE.Vector3(0, -0.14, 0);

export const HeroTabletop3DCanvas: React.FC<HeroTabletop3DCanvasProps> = ({
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const controlsRef = useRef({
    dragYaw: 0,
    dragPitch: 0,
    isDragging: false,
    tapActionRequested: false,
  });

  const pointerRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    travel: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    travel: 0,
  });

  const callbacksRef = useRef({ onWebGLError });
  callbacksRef.current = { onWebGLError };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let envTarget: THREE.WebGLRenderTarget | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    let rafId = 0;
    let softTimerId = 0;
    let disposed = false;
    let inViewport = true;
    let tabVisible =
      typeof document !== 'undefined' ? !document.hidden : true;

    try {
      const isSoftGl = detectSoftwareWebGL();
      const width = Math.max(container.clientWidth || 320, 160);
      const height = Math.max(container.clientHeight || 245, 160);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setSize(width, height, false);
      renderer.setPixelRatio(
        isSoftGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      renderer.shadowMap.enabled = !isSoftGl;
      if (!isSoftGl) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.touchAction = 'pan-y';
      container.appendChild(canvas);

      scene = new THREE.Scene();

      // Studio neutral IBL reflection environment
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();

      // 3-point warm tabletop lighting rig
      const hemi = new THREE.HemisphereLight(0xfffbeb, 0x78350f, 0.98);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.55);
      keyLight.position.set(3.4, 5.8, 4.8);
      if (!isSoftGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 16;
        const d = 3.2;
        keyLight.shadow.camera.left = -d;
        keyLight.shadow.camera.right = d;
        keyLight.shadow.camera.top = d;
        keyLight.shadow.camera.bottom = -d;
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.normalBias = 0.02;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xfde68a, 0.9);
      rimLight.position.set(-3.4, 2.8, -3.5);
      scene.add(rimLight);

      // Pulled-back initial framing so full circular playmat sits cleanly inside frame from second 1
      const initialAspect = width / height;
      const narrowDistBoost = initialAspect < 1.45 ? (1.45 - initialAspect) * 1.4 : 0;
      const camera = new THREE.PerspectiveCamera(34, initialAspect, 0.1, 45);
      camera.position.set(0, 2.08, 7.25 + narrowDistBoost);
      camera.lookAt(_camLookTarget);

      const maxAnisotropy = Math.min(
        4,
        renderer.capabilities.getMaxAnisotropy()
      );
      const world = createHeroTabletop3DWorld(maxAnisotropy);
      scene.add(world.stageGroup);

      if (!isSoftGl) {
        renderer.compile(scene, camera);
      }

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        if (rafId) cancelAnimationFrame(rafId);
        if (softTimerId) clearTimeout(softTimerId);
        callbacksRef.current.onWebGLError();
      };
      const handleContextRestored = () => {
        if (!disposed && renderer && scene) {
          renderer.render(scene, camera);
        }
      };
      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);

      let currentAspect = initialAspect;
      const updateSize = () => {
        if (!renderer || !container) return;
        const w = Math.max(container.clientWidth, 160);
        const h = Math.max(container.clientHeight, 160);
        currentAspect = w / h;
        camera.aspect = currentAspect;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (scene) renderer.render(scene, camera);
      };

      resizeObserver = new ResizeObserver(updateSize);
      resizeObserver.observe(container);

      let lastTs = performance.now();
      let cycleTime = 0.2;
      let prevCycleTime = 0.2;
      let totalElapsed = 0.2;
      let smoothYaw = 0;
      let smoothPitch = 0;
      let smoothCamFocus = 0;

      const scheduleNext = () => {
        if (disposed || !inViewport || !tabVisible || !renderer) return;
        if (isSoftGl) {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          if (typeof gl.fenceSync === 'function') {
            const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
            const poll = () => {
              if (disposed || !inViewport || !tabVisible) {
                if (sync) gl.deleteSync(sync);
                return;
              }
              const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
              if (status === gl.UNSIGNALED) {
                softTimerId = window.setTimeout(poll, 5);
              } else {
                if (sync) gl.deleteSync(sync);
                softTimerId = window.setTimeout(() => {
                  if (!disposed && inViewport && tabVisible) tick();
                }, 80);
              }
            };
            softTimerId = window.setTimeout(poll, 5);
            return;
          }
          softTimerId = window.setTimeout(() => {
            if (!disposed && inViewport && tabVisible) tick();
          }, 80);
        } else {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      const tick = () => {
        if (disposed || !renderer || !scene) return;
        const now = performance.now();
        const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;

        prevCycleTime = cycleTime;

        if (controlsRef.current.tapActionRequested) {
          controlsRef.current.tapActionRequested = false;
          if (cycleTime >= 4.2 && cycleTime < 7.8) {
            // If showing phone, scatter back out into live bouncing props
            cycleTime = 7.8;
          } else {
            // Give a physical collision pop and begin smooth swirl into phone
            applyTabletopPhysicsImpulse(world, 1.35, 2.25);
            cycleTime = 2.65;
          }
        } else {
          cycleTime = (cycleTime + dt) % HERO_MORPH_CYCLE_SEC;
        }
        totalElapsed += dt;

        if (!controlsRef.current.isDragging) {
          const decay = dampAlpha(4.8, dt);
          controlsRef.current.dragYaw = THREE.MathUtils.lerp(
            controlsRef.current.dragYaw,
            0,
            decay
          );
          controlsRef.current.dragPitch = THREE.MathUtils.lerp(
            controlsRef.current.dragPitch,
            0,
            decay
          );
        }

        const follow = dampAlpha(12, dt);
        smoothYaw = THREE.MathUtils.lerp(
          smoothYaw,
          controlsRef.current.dragYaw,
          follow
        );
        smoothPitch = THREE.MathUtils.lerp(
          smoothPitch,
          controlsRef.current.dragPitch,
          follow
        );

        world.stageGroup.rotation.y = smoothYaw;
        world.stageGroup.rotation.x = smoothPitch;

        const { phoneFocusFactor } = updateHeroTabletopTimeline(
          world,
          cycleTime,
          prevCycleTime,
          totalElapsed,
          dt
        );

        // Smooth camera zoom between full-tabletop framing and crisp phone reveal
        smoothCamFocus = THREE.MathUtils.lerp(
          smoothCamFocus,
          phoneFocusFactor,
          dampAlpha(5.2, dt)
        );
        const aspectBoost =
          currentAspect < 1.45 ? (1.45 - currentAspect) * 1.4 : 0;
        const spreadY = 2.08;
        const spreadZ = 7.25 + aspectBoost;
        const phoneY = 0.72;
        const phoneZ = 5.95 + aspectBoost * 0.55;

        camera.position.set(
          0,
          THREE.MathUtils.lerp(spreadY, phoneY, smoothCamFocus),
          THREE.MathUtils.lerp(spreadZ, phoneZ, smoothCamFocus)
        );
        _camLookTarget.set(
          0,
          THREE.MathUtils.lerp(-0.14, 0.0, smoothCamFocus),
          0
        );
        camera.lookAt(_camLookTarget);

        renderer.render(scene, camera);
        scheduleNext();
      };

      const pauseOrResume = () => {
        if (disposed) return;
        if (inViewport && tabVisible) {
          lastTs = performance.now();
          if (rafId) cancelAnimationFrame(rafId);
          if (softTimerId) clearTimeout(softTimerId);
          tick();
        } else {
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
          if (softTimerId) {
            clearTimeout(softTimerId);
            softTimerId = 0;
          }
        }
      };

      intersectionObserver = new IntersectionObserver(
        (entries) => {
          inViewport = entries.some((entry) => entry.isIntersecting);
          pauseOrResume();
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(container);

      const handleVisibility = () => {
        tabVisible = !document.hidden;
        pauseOrResume();
      };
      document.addEventListener('visibilitychange', handleVisibility);

      tick();

      return () => {
        disposed = true;
        document.removeEventListener('visibilitychange', handleVisibility);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        if (rafId) cancelAnimationFrame(rafId);
        if (softTimerId) clearTimeout(softTimerId);
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        if (scene) disposeObjectTree(scene);
        envTarget?.dispose();
        renderer?.dispose();
        if (canvas.parentNode === container) {
          container.removeChild(canvas);
        }
      };
    } catch {
      callbacksRef.current.onWebGLError();
    }
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      travel: 0,
    };
    controlsRef.current.isDragging = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerRef.current.active) return;
    const dx = e.clientX - pointerRef.current.lastX;
    const dy = e.clientY - pointerRef.current.lastY;
    pointerRef.current.lastX = e.clientX;
    pointerRef.current.lastY = e.clientY;
    pointerRef.current.travel += Math.hypot(dx, dy);

    controlsRef.current.dragYaw = THREE.MathUtils.clamp(
      controlsRef.current.dragYaw + dx * 0.01,
      -1.6,
      1.6
    );
    controlsRef.current.dragPitch = THREE.MathUtils.clamp(
      controlsRef.current.dragPitch + dy * 0.004,
      -0.25,
      0.28
    );
  };

  const handlePointerUp = () => {
    if (!pointerRef.current.active) return;
    const wasTap = pointerRef.current.travel < CLICK_DRAG_THRESHOLD_PX;
    pointerRef.current.active = false;
    controlsRef.current.isDragging = false;
    if (wasTap) {
      controlsRef.current.tapActionRequested = true;
    }
  };

  return (
    <div
      ref={mountRef}
      role="img"
      aria-label="อนิเมชั่น 3 มิติ อุปกรณ์บอร์ดเกมรวมตัวเป็นมือถือ Boardgame ฮับ"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="w-full h-full select-none cursor-grab active:cursor-grabbing"
    />
  );
};
