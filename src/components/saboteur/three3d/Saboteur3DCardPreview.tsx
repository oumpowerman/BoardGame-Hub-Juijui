import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createBoardgameRenderer } from '../../../utils/three3d/rendererCore';
import {
  create3DModelForSabCard,
  create3DPrivateGoalRevealModel,
  disposeThreeObject,
} from './saboteur3DModels';

export interface Saboteur3DCardPreviewProps {
  /** Card ID to render (path tunnel or dwarven action prop) */
  cardId?: string | null;
  /** Whether a path card is rotated 180 degrees */
  rotated?: boolean;
  /** Alternatively render a private Goal Map Reveal (3D Gold Vault vs Stone Boulders) */
  privateGoalReveal?: { isGold: boolean } | null;
  /** Interactive drag-to-spin 360° (enabled on inspect/reveal modals, disabled on tiny compact strip if desired) */
  interactiveSpin?: boolean;
  /** Custom height/size class */
  className?: string;
  /** Optional fallback element if WebGL is unavailable */
  fallback?: React.ReactNode;
}

export const Saboteur3DCardPreview: React.FC<Saboteur3DCardPreviewProps> = ({
  cardId = null,
  rotated = false,
  privateGoalReveal = null,
  interactiveSpin = true,
  className = 'w-full h-36',
  fallback = null,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const spinRef = useRef<{
    lastX: number | null;
    lastY: number | null;
    isDragging: boolean;
    resumeAutoAt: number;
    targetYaw: number;
    currentYaw: number;
    targetPitch: number;
    currentPitch: number;
    targetRotYOffset: number;
    currentRotYOffset: number;
  }>({
    lastX: null,
    lastY: null,
    isDragging: false,
    resumeAutoAt: 0,
    targetYaw: 0.25,
    currentYaw: 0.25,
    targetPitch: 0.2,
    currentPitch: 0.2,
    targetRotYOffset: rotated ? Math.PI : 0,
    currentRotYOffset: rotated ? Math.PI : 0,
  });

  const holderRef = useRef<THREE.Group | null>(null);

  // Smoothly animate 180° flip without rebuilding geometry
  useEffect(() => {
    spinRef.current.targetRotYOffset = rotated ? Math.PI : 0;
  }, [rotated]);

  // Initialize lightweight WebGL mini-turntable once per mount
  useEffect(() => {
    if (webglFailed) return;
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x140f0c,
        nightMood: true,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const {
      renderer,
      scene,
      scheduleNextFrame,
      attachResizeObserver,
      dispose,
    } = bundle;
    const w = Math.max(container.clientWidth || 180, 96);
    const h = Math.max(container.clientHeight || 140, 96);

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 25);
    camera.position.set(0, 1.38, 2.25);
    camera.lookAt(0, 0.22, 0);

    // Pedestal base
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.94, 0.1, 28),
      new THREE.MeshStandardMaterial({
        color: 0x261d18,
        roughness: 0.58,
        metalness: 0.28,
      })
    );
    pedBase.position.y = -0.05;
    pedBase.receiveShadow = true;
    scene.add(pedBase);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.022, 10, 36),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.72,
        roughness: 0.2,
      })
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.01;
    scene.add(pedRing);

    const holder = new THREE.Group();
    scene.add(holder);
    holderRef.current = holder;

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 96, 96);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const st = spinRef.current;

      if (!st.isDragging && performance.now() >= st.resumeAutoAt) {
        st.targetYaw += dt * 0.55;
      }

      const dampAlpha = 1 - Math.exp(-10 * dt);
      st.currentYaw += (st.targetYaw - st.currentYaw) * dampAlpha;
      st.currentPitch += (st.targetPitch - st.currentPitch) * dampAlpha;
      st.currentRotYOffset = THREE.MathUtils.damp(
        st.currentRotYOffset,
        st.targetRotYOffset,
        10,
        dt
      );

      holder.rotation.y = st.currentYaw + st.currentRotYOffset;
      holder.rotation.x = st.currentPitch;
      holder.position.y = 0.03 + Math.sin(elapsed * 2.2) * 0.026;

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      if (holderRef.current) {
        while (holderRef.current.children.length > 0) {
          const ch = holderRef.current.children[0];
          holderRef.current.remove(ch);
          disposeThreeObject(ch);
        }
        holderRef.current = null;
      }
      dispose();
    };
  }, [webglFailed]);

  // Swap 3D subject cleanly whenever cardId or privateGoalReveal changes (180° flip handled smoothly via rotYOffset)
  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;

    while (holder.children.length > 0) {
      const child = holder.children[0];
      holder.remove(child);
      disposeThreeObject(child);
    }

    if (privateGoalReveal) {
      const model = create3DPrivateGoalRevealModel(
        privateGoalReveal.isGold,
        1.12
      );
      holder.add(model);
    } else if (cardId) {
      const model = create3DModelForSabCard(cardId, false, 1.08);
      holder.add(model);
    }
  }, [cardId, privateGoalReveal]);

  if (webglFailed) {
    return <>{fallback}</>;
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-amber-500/45 bg-[#140f0c] select-none ${
        interactiveSpin ? 'touch-none cursor-grab active:cursor-grabbing' : ''
      } ${className}`}
      onPointerDown={(e) => {
        if (!interactiveSpin) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        spinRef.current.lastX = e.clientX;
        spinRef.current.lastY = e.clientY;
        spinRef.current.isDragging = true;
      }}
      onPointerMove={(e) => {
        if (!interactiveSpin) return;
        const st = spinRef.current;
        if (st.lastX === null || st.lastY === null) return;
        const dx = e.clientX - st.lastX;
        const dy = e.clientY - st.lastY;
        st.lastX = e.clientX;
        st.lastY = e.clientY;
        st.targetYaw += dx * 0.015;
        st.targetPitch = THREE.MathUtils.clamp(
          st.targetPitch + dy * 0.009,
          -0.3,
          0.75
        );
      }}
      onPointerUp={() => {
        spinRef.current.lastX = null;
        spinRef.current.lastY = null;
        spinRef.current.isDragging = false;
        spinRef.current.resumeAutoAt = performance.now() + 1200;
      }}
      onPointerCancel={() => {
        spinRef.current.lastX = null;
        spinRef.current.lastY = null;
        spinRef.current.isDragging = false;
        spinRef.current.resumeAutoAt = performance.now() + 1200;
      }}
    >
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
};
