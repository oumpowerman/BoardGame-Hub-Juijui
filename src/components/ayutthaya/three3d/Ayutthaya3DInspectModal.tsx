import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AnimatePresence, motion } from 'motion/react';
import { Box, X } from 'lucide-react';
import { createBoardgameRenderer } from '../../cheesethief/three3d/cheeseThiefModels';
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

export const Ayutthaya3DInspectModal: React.FC<
  Ayutthaya3DInspectModalProps
> = ({ isOpen, initialItem = 'citadel', onClose }) => {
  const [activeId, setActiveId] = useState<Ayutthaya3DShowcaseId>(initialItem);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const subjectHolderRef = useRef<THREE.Group | null>(null);
  const maxAnisoRef = useRef<number>(1);
  const dragRef = useRef<{
    lastX: number | null;
    lastY: number | null;
    userYaw: number;
    userPitch: number;
  }>({
    lastX: null,
    lastY: null,
    userYaw: 0,
    userPitch: 0.22,
  });

  useEffect(() => {
    if (isOpen && initialItem) {
      setActiveId(initialItem);
    }
  }, [isOpen, initialItem]);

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
    const w = Math.max(container.clientWidth || 440, 260);
    const h = Math.max(container.clientHeight || 240, 180);

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 35);
    camera.position.set(0, 1.55, 2.85);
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

    const detachResize = attachResizeObserver(camera, 240, 160);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const st = dragRef.current;

      subjectHolder.rotation.y = elapsed * 0.55 + st.userYaw;
      subjectHolder.rotation.x = st.userPitch;
      subjectHolder.position.y = 0.04 + Math.sin(elapsed * 2.0) * 0.03;

      subjectHolder.traverse((child) => {
        if (child.userData?.spinPart) {
          const speed = (child.userData.speed as number) || 1.2;
          child.rotation.y += dt * speed;
        }
      });

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      subjectHolderRef.current = null;
      disposeAyutthayaThreeObject(subjectHolder);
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

  if (!isOpen) return null;

  const activeMeta =
    AYUTTHAYA_3D_SHOWCASE_ITEMS.find((it) => it.id === activeId) ??
    AYUTTHAYA_3D_SHOWCASE_ITEMS[0];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-4 select-none"
      >
        <motion.div
          initial={{ scale: 0.92, y: 16 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.92, y: 16 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl space-y-4 rounded-3xl border-2 border-[#D4AF37]/70 bg-[#0B172A] p-5 text-[#F5EFE0] shadow-2xl sm:p-6"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow">
                <Box className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-300 truncate">
                  หอศิลป์สถาปัตยกรรมอโยธยา 3D · หมุนชม 360°
                </div>
                <h3 className="text-base sm:text-lg font-black text-white truncate">
                  {activeMeta.emoji} {activeMeta.labelTh}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
              aria-label="ปิดหน้าต่างส่องโมเดล 3D"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Landmark Selector Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {AYUTTHAYA_3D_SHOWCASE_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={`min-h-[38px] cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 ${
                  activeId === item.id
                    ? 'bg-amber-400 text-slate-950 font-black shadow'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>{item.emoji}</span>
                <span>{item.labelTh.replace(' 3D', '')}</span>
              </button>
            ))}
          </div>

          {/* 360° Interactive WebGL Turntable */}
          <div
            className="relative h-56 sm:h-64 w-full overflow-hidden rounded-2xl border-2 border-[#D4AF37]/50 bg-[#0c1b33] cursor-grab active:cursor-grabbing touch-none"
            onPointerDown={(e) => {
              dragRef.current.lastX = e.clientX;
              dragRef.current.lastY = e.clientY;
            }}
            onPointerMove={(e) => {
              const st = dragRef.current;
              if (st.lastX === null || st.lastY === null) return;
              const dx = e.clientX - st.lastX;
              const dy = e.clientY - st.lastY;
              st.lastX = e.clientX;
              st.lastY = e.clientY;
              st.userYaw += dx * 0.012;
              st.userPitch = THREE.MathUtils.clamp(
                st.userPitch + dy * 0.008,
                -0.3,
                0.72
              );
            }}
            onPointerUp={() => {
              dragRef.current.lastX = null;
              dragRef.current.lastY = null;
            }}
            onPointerCancel={() => {
              dragRef.current.lastX = null;
              dragRef.current.lastY = null;
            }}
          >
            <div ref={mountRef} className="h-full w-full" />
            <div className="pointer-events-none absolute bottom-2.5 right-3 rounded-lg border border-amber-400/45 bg-slate-950/90 px-2.5 py-1 text-[11px] font-bold text-amber-200">
              ลากนิ้วเพื่อหมุนดูโมเดล 3D ได้รอบทิศทาง 360°
            </div>
          </div>

          {/* Landmark Info & Rules */}
          <div className="space-y-1 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
            <div className="text-xs font-bold text-amber-300">
              {activeMeta.subtitleTh}
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-200">
              {activeMeta.descTh}
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
