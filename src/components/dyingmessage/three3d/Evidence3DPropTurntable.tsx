import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { DyingMessageEvidenceCard } from '../../../data/dyingMessageCards';
import {
  createBoardgameRenderer,
  dampAlpha,
  disposeObjectTree,
} from '../../../utils/three3d/rendererCore';
import {
  create3DPropForEvidenceCard,
  createProcedural3DCrowbar,
  createProcedural3DMagnifyingGlass,
  createProcedural3DNecklace,
  createProcedural3DShirt,
  resolveCard3DPropDescriptor,
} from './dyingMessage3DModels';
import { ShowcasePropId } from './dyingMessageShowcaseProps';

export interface Evidence3DPropTurntableProps {
  card: DyingMessageEvidenceCard;
  showcasePropId?: ShowcasePropId | null;
  showCrimeCrowbarPair?: boolean;
}

const DEFAULT_YAW = 0;
const DEFAULT_PITCH = 0.16;
const DEFAULT_ZOOM = 2.38;
const MIN_ZOOM = 1.48;
const MAX_ZOOM = 3.45;

/**
 * Interactive 360° 3D Turntable Viewer inside the Evidence / Showcase Inspect Modal:
 * Supports touch-none 1-finger full 360° yaw + pitch, 2-finger pinch zoom, mouse wheel zoom,
 * smooth damping, and 1-tap reset orientation without scrolling the modal behind it.
 */
export const Evidence3DPropTurntable: React.FC<
  Evidence3DPropTurntableProps
> = ({ card, showcasePropId = null, showCrimeCrowbarPair = false }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const subjectHolderRef = useRef<THREE.Group | null>(null);
  const latestCardRef = useRef(card);
  latestCardRef.current = card;

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(DEFAULT_ZOOM);

  const orbitRef = useRef({
    targetYaw: DEFAULT_YAW,
    targetPitch: DEFAULT_PITCH,
    targetZoom: DEFAULT_ZOOM,
    currentYaw: DEFAULT_YAW,
    currentPitch: DEFAULT_PITCH,
    currentZoom: DEFAULT_ZOOM,
    autoYaw: 0,
    isDragging: false,
    lastInteractMs: 0,
  });

  const descriptor = resolveCard3DPropDescriptor(card);
  const badgeLabel =
    showcasePropId === 'crowbar'
      ? 'ชแลงเหล็กหลักฐาน'
      : showcasePropId === 'necklace'
      ? 'สร้อยคอทองจี้ไพลิน'
      : showcasePropId === 'shirt'
      ? 'เสื้อเชิ้ตพยาน'
      : showcasePropId === 'magnifier'
      ? 'แว่นขยายนิติเวช'
      : descriptor.labelTh;

  const handleResetView = (e: React.MouseEvent) => {
    e.stopPropagation();
    const st = orbitRef.current;
    st.targetYaw = DEFAULT_YAW;
    st.targetPitch = DEFAULT_PITCH;
    st.targetZoom = DEFAULT_ZOOM;
    st.autoYaw = 0;
  };

  const handleStepZoom = (delta: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const st = orbitRef.current;
    st.targetZoom = THREE.MathUtils.clamp(
      st.targetZoom + delta,
      MIN_ZOOM,
      MAX_ZOOM
    );
  };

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
    camera.position.set(0, 1.15, DEFAULT_ZOOM);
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
      const st = orbitRef.current;

      const idleEnough =
        !st.isDragging && performance.now() - st.lastInteractMs > 1200;
      if (idleEnough) {
        st.autoYaw += dt * 0.55;
      }

      const alpha = dampAlpha(10.5, dt);
      st.currentYaw = THREE.MathUtils.lerp(
        st.currentYaw,
        st.targetYaw + st.autoYaw,
        alpha
      );
      st.currentPitch = THREE.MathUtils.lerp(
        st.currentPitch,
        st.targetPitch,
        alpha
      );
      st.currentZoom = THREE.MathUtils.lerp(
        st.currentZoom,
        st.targetZoom,
        alpha
      );

      subjectHolder.rotation.y = st.currentYaw;
      subjectHolder.rotation.x = st.currentPitch;
      subjectHolder.position.y = 0.08 + Math.sin(elapsed * 2.2) * 0.032;

      camera.position.set(0, st.currentZoom * 0.48, st.currentZoom);
      camera.lookAt(0, 0.26, 0);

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

  // Swap 3D prop subject in-place whenever the inspected card/showcase changes
  useEffect(() => {
    const holder = subjectHolderRef.current;
    if (!holder) return;

    while (holder.children.length > 0) {
      const child = holder.children[0];
      holder.remove(child);
      disposeObjectTree(child);
    }

    // Reset orientation slightly for each new prop while keeping smooth damping
    orbitRef.current.targetYaw = DEFAULT_YAW;
    orbitRef.current.targetPitch = DEFAULT_PITCH;
    orbitRef.current.targetZoom = DEFAULT_ZOOM;
    orbitRef.current.autoYaw = 0;

    if (showcasePropId === 'crowbar') {
      const m = createProcedural3DCrowbar(1.52);
      m.position.set(0, 0.24, 0);
      m.rotation.set(0.18, 0.2, -0.1);
      holder.add(m);
      return;
    }
    if (showcasePropId === 'necklace') {
      const m = createProcedural3DNecklace(0xfbbf24, 0x38bdf8, 1.48);
      m.position.set(0, 0.22, 0);
      holder.add(m);
      return;
    }
    if (showcasePropId === 'shirt') {
      const m = createProcedural3DShirt(0x0284c7, 0xf8fafc, 1.38);
      m.position.set(0, 0.34, 0);
      holder.add(m);
      return;
    }
    if (showcasePropId === 'magnifier') {
      const m = createProcedural3DMagnifyingGlass(0xd97706, 0x38bdf8, 1.32);
      m.position.set(0, 0.22, 0);
      m.rotation.set(0.32, 0.35, 0);
      holder.add(m);
      return;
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
  }, [card.id, showcasePropId, showCrimeCrowbarPair]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    orbitRef.current.isDragging = true;
    orbitRef.current.lastInteractMs = performance.now();

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchStartDistRef.current = Math.hypot(
        pts[0].x - pts[1].x,
        pts[0].y - pts[1].y
      );
      pinchStartZoomRef.current = orbitRef.current.targetZoom;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    orbitRef.current.lastInteractMs = performance.now();

    if (pointersRef.current.size === 2 && pinchStartDistRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (dist > 10) {
        const scale = pinchStartDistRef.current / dist;
        orbitRef.current.targetZoom = THREE.MathUtils.clamp(
          pinchStartZoomRef.current * scale,
          MIN_ZOOM,
          MAX_ZOOM
        );
      }
      return;
    }

    if (pointersRef.current.size === 1) {
      orbitRef.current.targetYaw += dx * 0.014;
      orbitRef.current.targetPitch = THREE.MathUtils.clamp(
        orbitRef.current.targetPitch + dy * 0.01,
        -0.75,
        0.85
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      orbitRef.current.isDragging = false;
      orbitRef.current.lastInteractMs = performance.now();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.stopPropagation();
    orbitRef.current.targetZoom = THREE.MathUtils.clamp(
      orbitRef.current.targetZoom + e.deltaY * 0.002,
      MIN_ZOOM,
      MAX_ZOOM
    );
  };

  return (
    <div
      className="relative w-full h-52 sm:h-60 rounded-2xl overflow-hidden border-2 border-sky-400/50 bg-[#0f172a] shadow-inner cursor-grab active:cursor-grabbing select-none touch-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
    >
      <div ref={mountRef} className="w-full h-full" />

      <div className="pointer-events-none absolute top-2.5 left-3 rounded-xl bg-slate-950/85 border border-sky-400/40 px-2.5 py-1 text-[11px] font-black text-sky-200">
        🧊 โมเดล 3D: {badgeLabel}
      </div>

      {/* Compact Zoom & Reset Controls */}
      <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => handleStepZoom(-0.35, e)}
          aria-label="ซูมเข้าโมเดล 3D"
          title="ซูมเข้า"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950/85 border border-sky-400/40 text-sky-200 hover:bg-slate-800 cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => handleStepZoom(0.35, e)}
          aria-label="ซูมออกโมเดล 3D"
          title="ซูมออก"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950/85 border border-sky-400/40 text-sky-200 hover:bg-slate-800 cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleResetView}
          aria-label="รีเซ็ตมุมมองโมเดล 3D"
          title="รีเซ็ตมุมมอง"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950/85 border border-amber-400/45 text-amber-300 hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-2 right-3 rounded-lg bg-slate-950/82 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
        ลากหมุนได้ 360° · ก้มเงย · จีบ 2 นิ้วซูมได้
      </div>
    </div>
  );
};
