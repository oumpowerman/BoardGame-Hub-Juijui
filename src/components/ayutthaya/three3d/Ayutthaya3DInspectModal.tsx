import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { createBoardgameRenderer } from '../../../utils/three3d/rendererCore';
import { BaseModal } from '../../ui/BaseModal';
import {
  AYUTTHAYA_3D_SHOWCASE_ITEMS,
  Ayutthaya3DShowcaseId,
  create3DAyutthayaShowcaseModel,
  disposeAyutthayaThreeObject,
} from './ayutthaya3DModels';

export interface Ayutthaya3DInspectModalProps {
  isOpen: boolean;
  initialItem?: Ayutthaya3DShowcaseId;
  onClose: () => void;
}

const DEFAULT_YAW = 0.25;
const DEFAULT_PITCH = 0.24;
const DEFAULT_DIST = 2.85;
const MIN_DIST = 1.75;
const MAX_DIST = 4.15;
const MIN_PITCH = -0.42;
const MAX_PITCH = 0.92;

export const Ayutthaya3DInspectModal: React.FC<
  Ayutthaya3DInspectModalProps
> = ({ isOpen, initialItem = 'citadel', onClose }) => {
  const [activeId, setActiveId] = useState<Ayutthaya3DShowcaseId>(initialItem);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const subjectHolderRef = useRef<THREE.Group | null>(null);
  const maxAnisoRef = useRef<number>(1);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchPrevDistRef = useRef<number | null>(null);

  const orbitRef = useRef<{
    targetYaw: number;
    currentYaw: number;
    targetPitch: number;
    currentPitch: number;
    targetDist: number;
    currentDist: number;
    isDragging: boolean;
    resumeAutoAt: number;
  }>({
    targetYaw: DEFAULT_YAW,
    currentYaw: DEFAULT_YAW,
    targetPitch: DEFAULT_PITCH,
    currentPitch: DEFAULT_PITCH,
    targetDist: DEFAULT_DIST,
    currentDist: DEFAULT_DIST,
    isDragging: false,
    resumeAutoAt: 0,
  });

  const resetOrbit = useCallback(() => {
    const st = orbitRef.current;
    st.targetYaw = DEFAULT_YAW;
    st.targetPitch = DEFAULT_PITCH;
    st.targetDist = DEFAULT_DIST;
    st.resumeAutoAt = performance.now() + 900;
  }, []);

  const zoomBy = useCallback((delta: number) => {
    const st = orbitRef.current;
    st.targetDist = THREE.MathUtils.clamp(
      st.targetDist + delta,
      MIN_DIST,
      MAX_DIST
    );
    st.resumeAutoAt = performance.now() + 1200;
  }, []);

  const cycleItem = useCallback(
    (step: -1 | 1) => {
      const idx = AYUTTHAYA_3D_SHOWCASE_ITEMS.findIndex(
        (it) => it.id === activeId
      );
      const nextIdx =
        idx < 0
          ? 0
          : (idx + step + AYUTTHAYA_3D_SHOWCASE_ITEMS.length) %
            AYUTTHAYA_3D_SHOWCASE_ITEMS.length;
      setActiveId(AYUTTHAYA_3D_SHOWCASE_ITEMS[nextIdx].id);
      resetOrbit();
    },
    [activeId, resetOrbit]
  );

  useEffect(() => {
    if (!isOpen) return;
    setWebglFailed(false);
    if (initialItem) {
      setActiveId(initialItem);
    }
    resetOrbit();
  }, [isOpen, initialItem, resetOrbit]);

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    let bundle: ReturnType<typeof createBoardgameRenderer>;
    try {
      bundle = createBoardgameRenderer(container, {
        backgroundColor: 0x0c1b33,
        nightMood: false,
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
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    maxAnisoRef.current = maxAniso;
    const w = Math.max(container.clientWidth || 440, 240);
    const h = Math.max(container.clientHeight || 260, 180);

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 35);
    camera.position.set(0, 1.55, DEFAULT_DIST);
    camera.lookAt(0, 0.35, 0);

    // Gilded Ayutthaya Stone Pedestal
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.22, 0.14, 36),
      new THREE.MeshStandardMaterial({
        color: 0x162a48,
        roughness: 0.52,
        metalness: 0.25,
      })
    );
    pedBase.position.y = -0.07;
    pedBase.receiveShadow = true;
    scene.add(pedBase);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.028, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.9,
      })
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.01;
    scene.add(pedRing);

    const subjectHolder = new THREE.Group();
    scene.add(subjectHolder);
    subjectHolderRef.current = subjectHolder;

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const detachResize = attachResizeObserver(camera, 240, 160);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const st = orbitRef.current;

      if (!st.isDragging && performance.now() >= st.resumeAutoAt) {
        st.targetYaw += dt * 0.46;
      }

      const dampAlpha = 1 - Math.exp(-10 * dt);
      st.currentYaw += (st.targetYaw - st.currentYaw) * dampAlpha;
      st.currentPitch += (st.targetPitch - st.currentPitch) * dampAlpha;
      st.currentDist += (st.targetDist - st.currentDist) * dampAlpha;

      subjectHolder.rotation.y = st.currentYaw;
      subjectHolder.rotation.x = st.currentPitch;
      subjectHolder.position.y = 0.04 + Math.sin(elapsed * 2.0) * 0.028;

      subjectHolder.traverse((child) => {
        if (child.userData?.spinPart) {
          const speed = (child.userData.speed as number) || 1.2;
          child.rotation.y += dt * speed;
        }
      });

      const camY = 0.56 + st.currentDist * 0.35;
      camera.position.set(0, camY, st.currentDist);
      camera.lookAt(0, 0.34, 0);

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
      if (subjectHolderRef.current) {
        while (subjectHolderRef.current.children.length > 0) {
          const child = subjectHolderRef.current.children[0];
          subjectHolderRef.current.remove(child);
          disposeAyutthayaThreeObject(child);
        }
        subjectHolderRef.current = null;
      }
      dispose();
    };
  }, [isOpen]);

  // Swap 3D showcase model in-place when activeId changes without rebuilding WebGL
  useEffect(() => {
    if (!isOpen) return;
    const holder = subjectHolderRef.current;
    if (!holder) return;

    while (holder.children.length > 0) {
      const child = holder.children[0];
      holder.remove(child);
      disposeAyutthayaThreeObject(child);
    }

    const model = create3DAyutthayaShowcaseModel(activeId, maxAnisoRef.current);
    holder.add(model);
  }, [isOpen, activeId]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    orbitRef.current.isDragging = true;

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values()) as Array<{
        x: number;
        y: number;
      }>;
      pinchPrevDistRef.current = Math.hypot(
        pts[0].x - pts[1].x,
        pts[0].y - pts[1].y
      );
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const st = orbitRef.current;
    if (pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values()) as Array<{
        x: number;
        y: number;
      }>;
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchPrevDistRef.current !== null) {
        const delta = pinchPrevDistRef.current - dist;
        st.targetDist = THREE.MathUtils.clamp(
          st.targetDist + delta * 0.008,
          MIN_DIST,
          MAX_DIST
        );
      }
      pinchPrevDistRef.current = dist;
      return;
    }

    st.targetYaw += dx * 0.013;
    st.targetPitch = THREE.MathUtils.clamp(
      st.targetPitch + dy * 0.009,
      MIN_PITCH,
      MAX_PITCH
    );
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (pointersRef.current.size < 2) {
      pinchPrevDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      orbitRef.current.isDragging = false;
      orbitRef.current.resumeAutoAt = performance.now() + 1200;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const st = orbitRef.current;
    st.targetDist = THREE.MathUtils.clamp(
      st.targetDist + Math.sign(e.deltaY) * 0.25,
      MIN_DIST,
      MAX_DIST
    );
    st.resumeAutoAt = performance.now() + 1200;
  };

  const activeMeta =
    AYUTTHAYA_3D_SHOWCASE_ITEMS.find((it) => it.id === activeId) ??
    AYUTTHAYA_3D_SHOWCASE_ITEMS[0];

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={`${activeMeta.emoji} ${activeMeta.labelTh}`}
      subtitle="หอศิลป์สถาปัตยกรรมและภูมิประเทศอโยธยา 3D · 360°"
      headerLeading={
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow">
          <Box className="h-5 w-5" />
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => cycleItem(-1)}
              className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-stone-300 bg-stone-100 px-2.5 text-xs font-black text-stone-800 hover:bg-stone-200"
              aria-label="โมเดลก่อนหน้า"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">ก่อนหน้า</span>
            </button>
            <button
              type="button"
              onClick={() => cycleItem(1)}
              className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-stone-300 bg-stone-100 px-2.5 text-xs font-black text-stone-800 hover:bg-stone-200"
              aria-label="โมเดลถัดไป"
            >
              <span className="hidden sm:inline">ถัดไป</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] cursor-pointer rounded-xl bg-amber-500 px-4 text-xs font-black text-slate-950 hover:bg-amber-400"
          >
            ปิดหน้าต่างส่อง 3D
          </button>
        </div>
      }
    >
      <div className="space-y-3.5 select-none">
        {/* Landmark & Terrain Selector Buttons (All 12 Models) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {AYUTTHAYA_3D_SHOWCASE_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveId(item.id);
                resetOrbit();
              }}
              className={`min-h-[36px] cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 ${
                activeId === item.id
                  ? 'bg-amber-500 text-slate-950 font-black shadow'
                  : 'border border-stone-300 bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <span>{item.emoji}</span>
              <span>{item.labelTh.replace(' 3D', '')}</span>
            </button>
          ))}
        </div>

        {/* 360° Interactive WebGL Turntable */}
        <div
          className="relative h-60 sm:h-72 w-full overflow-hidden rounded-2xl border-2 border-[#D4AF37]/65 bg-[#0c1b33] cursor-grab active:cursor-grabbing touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onWheel={handleWheel}
        >
          {webglFailed ? (
            <div className="flex h-full w-full items-center justify-center px-4 text-center text-xs font-bold text-amber-200">
              ไม่สามารถเปิด WebGL 3D ได้บนอุปกรณ์นี้
            </div>
          ) : (
            <div ref={mountRef} className="h-full w-full" />
          )}

          {/* Solid Top-Right Zoom & Reset Controls (no backdrop-blur over WebGL) */}
          <div
            className="absolute top-2.5 right-2.5 flex items-center gap-1"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => zoomBy(-0.36)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#D4AF37]/55 bg-[#091526] text-amber-300 hover:bg-slate-800"
              aria-label="ซูมเข้าโมเดล 3D"
              title="ซูมเข้า"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(0.36)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#D4AF37]/55 bg-[#091526] text-amber-300 hover:bg-slate-800"
              aria-label="ซูมออกโมเดล 3D"
              title="ซูมออก"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={resetOrbit}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#D4AF37]/55 bg-[#091526] text-amber-300 hover:bg-slate-800"
              aria-label="รีเซ็ตมุมกล้อง 3D"
              title="รีเซ็ตมุมมอง"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="pointer-events-none absolute bottom-2.5 right-3 rounded-lg border border-amber-400/45 bg-[#091526]/95 px-2.5 py-1 text-[11px] font-bold text-amber-200">
            ลากหมุน 360° · ก้มเงย · ถ่าง 2 นิ้วซูม
          </div>
        </div>

        {/* Landmark & Terrain Info Card */}
        <div className="space-y-1 rounded-2xl border border-slate-800 bg-[#0B172A] p-3.5">
          <div className="text-xs font-bold text-amber-300">
            {activeMeta.subtitleTh}
          </div>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-200">
            {activeMeta.descTh}
          </p>
        </div>
      </div>
    </BaseModal>
  );
};
