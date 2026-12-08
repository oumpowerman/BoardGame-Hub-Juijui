import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { DyingMessageEvidenceCard } from '../../../data/dyingMessageCards';
import {
  createBoardgameRenderer,
  disposeObjectTree,
} from '../../cheesethief/three3d/cheeseThiefModels';
import {
  create3DPropForEvidenceCard,
  createProcedural3DCrowbar,
  resolveCard3DPropDescriptor,
} from './dyingMessage3DModels';

export interface Evidence3DPropTurntableProps {
  card: DyingMessageEvidenceCard;
  showCrimeCrowbarPair?: boolean;
}

/**
 * Interactive 360° 3D Turntable Viewer inside the Evidence Inspect Modal on iPad:
 * Renders the high-detail procedural 3D model for the inspected card (e.g. Necklace, Shirt,
 * Crowbar, Glasses, Keys, Phone, Cup, Cap, Watch) on a spotlighted forensic pedestal
 * so players can drag with their finger to inspect the 3D object from every angle.
 */
export const Evidence3DPropTurntable: React.FC<
  Evidence3DPropTurntableProps
> = ({ card, showCrimeCrowbarPair = false }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const subjectHolderRef = useRef<THREE.Group | null>(null);
  const latestCardRef = useRef(card);
  latestCardRef.current = card;
  const dragStateRef = useRef<{
    lastX: number | null;
    lastY: number | null;
    userYaw: number;
    userPitch: number;
  }>({
    lastX: null,
    lastY: null,
    userYaw: 0,
    userPitch: 0.15,
  });

  const descriptor = resolveCard3DPropDescriptor(card);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x0f172a,
        nightMood: true,
      });
    } catch {
      return;
    }

    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 440, 260);
    const height = Math.max(container.clientHeight || 220, 180);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 1.15, 2.35);
    camera.lookAt(0, 0.28, 0);

    // Forensic Turntable Pedestal Disc
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.3,
      metalness: 0.75,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.96, 0.1, 36),
      pedMat
    );
    pedBase.position.y = -0.05;
    pedBase.receiveShadow = true;
    scene.add(pedBase);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.022, 12, 48),
      ringMat
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.01;
    scene.add(pedRing);

    const subjectHolder = new THREE.Group();
    scene.add(subjectHolder);
    subjectHolderRef.current = subjectHolder;

    const detachResize = attachResizeObserver(camera, 240, 160);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const st = dragStateRef.current;

      subjectHolder.rotation.y = elapsed * 0.55 + st.userYaw;
      subjectHolder.rotation.x = st.userPitch;
      subjectHolder.position.y = 0.06 + Math.sin(elapsed * 2.2) * 0.035;

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      subjectHolderRef.current = null;
      dispose();
    };
  }, []);

  // Swap 3D prop subject in-place whenever the inspected card changes without rebuilding WebGL
  useEffect(() => {
    const holder = subjectHolderRef.current;
    if (!holder) return;

    while (holder.children.length > 0) {
      const child = holder.children[0];
      holder.remove(child);
      disposeObjectTree(child);
    }

    const activeCard = latestCardRef.current;
    const { group: propModel, descriptor: activeDesc } =
      create3DPropForEvidenceCard(activeCard, 1.38);
    holder.add(propModel);

    if (showCrimeCrowbarPair && activeDesc.archetype !== 'crowbar') {
      const miniCrowbar = createProcedural3DCrowbar(0.68);
      miniCrowbar.position.set(0.55, 0.04, 0.25);
      miniCrowbar.rotation.y = -0.4;
      holder.add(miniCrowbar);
    }
  }, [card.id, showCrimeCrowbarPair]);

  return (
    <div
      className="relative w-full h-52 sm:h-60 rounded-2xl overflow-hidden border-2 border-sky-400/50 bg-[#0f172a] shadow-inner cursor-grab active:cursor-grabbing select-none"
      onPointerDown={(e) => {
        dragStateRef.current.lastX = e.clientX;
        dragStateRef.current.lastY = e.clientY;
      }}
      onPointerMove={(e) => {
        const st = dragStateRef.current;
        if (st.lastX === null || st.lastY === null) return;
        const dx = e.clientX - st.lastX;
        const dy = e.clientY - st.lastY;
        st.lastX = e.clientX;
        st.lastY = e.clientY;
        st.userYaw += dx * 0.012;
        st.userPitch = THREE.MathUtils.clamp(
          st.userPitch + dy * 0.008,
          -0.45,
          0.65
        );
      }}
      onPointerUp={() => {
        dragStateRef.current.lastX = null;
        dragStateRef.current.lastY = null;
      }}
      onPointerCancel={() => {
        dragStateRef.current.lastX = null;
        dragStateRef.current.lastY = null;
      }}
    >
      <div ref={mountRef} className="w-full h-full" />

      <div className="pointer-events-none absolute top-2.5 left-3 rounded-xl bg-slate-950/85 border border-sky-400/40 px-2.5 py-1 text-[11px] font-black text-sky-200">
        🧊 โมเดล 3D: {descriptor.labelTh}
      </div>

      <div className="pointer-events-none absolute bottom-2 right-3 rounded-lg bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
        ใช้นิ้วลากหมุนดูโมเดล 3D ได้ 360°
      </div>
    </div>
  );
};
