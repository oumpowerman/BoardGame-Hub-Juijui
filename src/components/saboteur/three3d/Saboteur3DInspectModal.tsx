import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getSabCardDef } from '../../../data/saboteurCards';
import { SabPlacedTile } from '../../../utils/saboteurEngine';
import { createBoardgameRenderer } from '../../../utils/three3d/rendererCore';
import { BaseModal } from '../../ui/BaseModal';
import {
  create3DMineTileBlock,
  create3DShowcasePropById,
  disposeThreeObject,
  SABOTEUR_3D_SHOWCASE_ITEMS,
  Saboteur3DShowcaseItem,
} from './saboteur3DModels';

export interface Saboteur3DInspectModalProps {
  isOpen: boolean;
  inspectedTile?: SabPlacedTile | null;
  inspectedCoordKey?: string;
  initialShowcaseItem?: Saboteur3DShowcaseItem;
  onClose: () => void;
}

type InspectTabId = 'tile' | Saboteur3DShowcaseItem;

const DEFAULT_YAW = 0.28;
const DEFAULT_PITCH = 0.24;
const DEFAULT_DIST = 2.55;
const MIN_DIST = 1.55;
const MAX_DIST = 3.65;
const MIN_PITCH = -0.45;
const MAX_PITCH = 0.95;

export const Saboteur3DInspectModal: React.FC<Saboteur3DInspectModalProps> = ({
  isOpen,
  inspectedTile,
  inspectedCoordKey,
  initialShowcaseItem = 'pickaxe',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<InspectTabId>(
    inspectedTile ? 'tile' : initialShowcaseItem
  );
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const subjectHolderRef = useRef<THREE.Group | null>(null);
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

  useEffect(() => {
    if (!isOpen) return;
    setWebglFailed(false);
    if (inspectedTile) {
      setActiveTab('tile');
    } else if (initialShowcaseItem) {
      setActiveTab(initialShowcaseItem);
    }
    resetOrbit();
  }, [inspectedTile, initialShowcaseItem, isOpen, resetOrbit]);

  const tabOrder = useMemo<InspectTabId[]>(() => {
    const showcaseIds = SABOTEUR_3D_SHOWCASE_ITEMS.map((item) => item.id);
    return inspectedTile ? ['tile', ...showcaseIds] : showcaseIds;
  }, [inspectedTile]);

  const cycleTab = useCallback(
    (step: -1 | 1) => {
      const idx = tabOrder.indexOf(activeTab);
      const nextIdx =
        idx < 0 ? 0 : (idx + step + tabOrder.length) % tabOrder.length;
      setActiveTab(tabOrder[nextIdx]);
      resetOrbit();
    },
    [activeTab, tabOrder, resetOrbit]
  );

  useEffect(() => {
    if (!isOpen) return;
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

    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 460, 240);
    const height = Math.max(container.clientHeight || 260, 180);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 1.35, DEFAULT_DIST);
    camera.lookAt(0, 0.25, 0);

    // Stone Pedestal Base
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x29201b,
      roughness: 0.55,
      metalness: 0.3,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.12, 36),
      pedMat
    );
    pedBase.position.y = -0.06;
    pedBase.receiveShadow = true;
    scene.add(pedBase);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.93, 0.024, 12, 48),
      ringMat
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
        st.targetYaw += dt * 0.48;
      }

      const dampAlpha = 1 - Math.exp(-10 * dt);
      st.currentYaw += (st.targetYaw - st.currentYaw) * dampAlpha;
      st.currentPitch += (st.targetPitch - st.currentPitch) * dampAlpha;
      st.currentDist += (st.targetDist - st.currentDist) * dampAlpha;

      subjectHolder.rotation.y = st.currentYaw;
      subjectHolder.rotation.x = st.currentPitch;
      subjectHolder.position.y = 0.04 + Math.sin(elapsed * 2.1) * 0.028;

      const camY = 0.5 + st.currentDist * 0.34;
      camera.position.set(0, camY, st.currentDist);
      camera.lookAt(0, 0.24, 0);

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
          disposeThreeObject(child);
        }
        subjectHolderRef.current = null;
      }
      dispose();
    };
  }, [isOpen]);

  // Swap inspected tile/prop mesh in-place on tab changes without tearing down WebGL
  useEffect(() => {
    if (!isOpen) return;
    const holder = subjectHolderRef.current;
    if (!holder) return;

    while (holder.children.length > 0) {
      const child = holder.children[0];
      holder.remove(child);
      disposeThreeObject(child);
    }

    if (activeTab === 'tile' && inspectedTile) {
      const tileModel = create3DMineTileBlock(inspectedTile, {
        tileSize: 1.25,
        isTorchConnected: true,
        isHighlighted: false,
      });
      holder.add(tileModel);
    } else {
      const showcaseId: Saboteur3DShowcaseItem =
        activeTab === 'tile' ? 'pickaxe' : activeTab;
      const propModel = create3DShowcasePropById(showcaseId, 1.32);
      holder.add(propModel);
    }
  }, [isOpen, activeTab, inspectedTile]);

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
      st.targetDist + Math.sign(e.deltaY) * 0.22,
      MIN_DIST,
      MAX_DIST
    );
    st.resumeAutoAt = performance.now() + 1200;
  };

  const tileCardDef = inspectedTile
    ? getSabCardDef(inspectedTile.cardId)
    : undefined;
  const activeShowcaseMeta = SABOTEUR_3D_SHOWCASE_ITEMS.find(
    (it) => it.id === (activeTab === 'tile' ? 'pickaxe' : activeTab)
  );

  const modalTitle =
    activeTab === 'tile' && inspectedTile
      ? `ช่องอุโมงค์เหมือง (${inspectedCoordKey || `${inspectedTile.x},${inspectedTile.y}`})`
      : activeShowcaseMeta?.labelTh || 'ส่องโมเดลอุปกรณ์คนแคระ 3D';

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={modalTitle}
      subtitle="SABOTEUR 2 · แท่นส่องโมเดล 3D รอบทิศทาง 360°"
      headerLeading={
        <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shadow shrink-0">
          <Box className="w-5 h-5" />
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => cycleTab(-1)}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-800 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              aria-label="โมเดลก่อนหน้า"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">ก่อนหน้า</span>
            </button>
            <button
              type="button"
              onClick={() => cycleTab(1)}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-800 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              aria-label="โมเดลถัดไป"
            >
              <span className="hidden sm:inline">ถัดไป</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black cursor-pointer"
          >
            ปิดหน้าต่างส่อง 3D
          </button>
        </div>
      }
    >
      <div className="space-y-3.5 select-none">
        {/* 3D Prop / Tile Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {inspectedTile && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('tile');
                resetOrbit();
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1 ${
                activeTab === 'tile'
                  ? 'bg-amber-500 text-stone-950 shadow'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              ช่องเหมือง ({inspectedCoordKey})
            </button>
          )}
          {SABOTEUR_3D_SHOWCASE_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                resetOrbit();
              }}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1 ${
                activeTab === item.id
                  ? 'bg-amber-500 text-stone-950 font-black shadow'
                  : 'bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-700'
              }`}
            >
              <span>{item.emoji}</span>
              <span>{item.labelTh.split(' (')[0]}</span>
            </button>
          ))}
        </div>

        {/* 360° Interactive WebGL Turntable Viewport */}
        <div
          className="relative w-full h-60 sm:h-72 rounded-2xl overflow-hidden border-2 border-amber-500/60 bg-[#120d0a] touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onWheel={handleWheel}
        >
          {webglFailed ? (
            <div className="w-full h-full flex items-center justify-center text-xs font-bold text-amber-200 px-4 text-center">
              ไม่สามารถเปิด WebGL 3D ได้บนอุปกรณ์นี้
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-full" />
          )}

          {/* Solid Top-Right Zoom & Reset Controls (no backdrop-blur over WebGL) */}
          <div
            className="absolute top-2.5 right-2.5 flex items-center gap-1"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => zoomBy(-0.32)}
              className="w-9 h-9 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-500/50 text-amber-300 flex items-center justify-center cursor-pointer"
              aria-label="ซูมเข้าโมเดล 3D"
              title="ซูมเข้า"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(0.32)}
              className="w-9 h-9 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-500/50 text-amber-300 flex items-center justify-center cursor-pointer"
              aria-label="ซูมออกโมเดล 3D"
              title="ซูมออก"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetOrbit}
              className="w-9 h-9 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-500/50 text-amber-300 flex items-center justify-center cursor-pointer"
              aria-label="รีเซ็ตมุมกล้อง 3D"
              title="รีเซ็ตมุมมอง"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="pointer-events-none absolute bottom-2.5 right-3 rounded-lg bg-stone-950/90 border border-amber-500/45 px-2.5 py-1 text-[11px] font-bold text-amber-300">
            ลากหมุน 360° · ก้มเงย · ถ่าง 2 นิ้วซูม
          </div>
        </div>

        {/* Details Card */}
        <div className="p-3.5 rounded-2xl bg-stone-900 border border-stone-800 space-y-1">
          {activeTab === 'tile' && inspectedTile ? (
            <>
              <div className="text-sm font-black text-amber-300">
                {inspectedTile.isGoal && !inspectedTile.revealed
                  ? 'การ์ดเป้าหมายปลายเหมือง (ยังไม่ได้ขุดเปิด)'
                  : tileCardDef?.nameTh || 'บล็อกอุโมงค์เหมือง 3D'}
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                {inspectedTile.isGoal && !inspectedTile.revealed
                  ? 'ขุดรางรถไฟให้เชื่อมจากบันไดจุดเริ่มต้นมาถึงช่องนี้เพื่อพลิกเปิดดูว่าเป็นหีบขุมทองคำ 3D หรือหินเปล่า!'
                  : tileCardDef?.kind === 'path'
                  ? `ทิศทางรางเปิด: ${tileCardDef.openDirs.join(', ')}${
                      tileCardDef.hasCrystal
                        ? ' · มีผลึกคริสตัลเรืองแสง (+1 ทองให้นักธรณีวิทยา)'
                        : ''
                    }${
                      tileCardDef.doorTeam
                        ? ` · กั้นด้วยประตูทีม${
                            tileCardDef.doorTeam === 'blue' ? 'น้ำเงิน' : 'เขียว'
                          }`
                        : ''
                    }${
                      tileCardDef.hasLadder
                        ? ' · มีบันไดทางลัดเชื่อมจุดเริ่มต้น'
                        : ''
                    }`
                  : 'โมเดลอุโมงค์เหมือง 3D พร้อมรางรถไฟและหมอนไม้'}
              </p>
            </>
          ) : (
            <>
              <div className="text-sm font-black text-amber-300">
                {activeShowcaseMeta?.emoji} {activeShowcaseMeta?.labelTh}
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                {activeShowcaseMeta?.descTh}
              </p>
            </>
          )}
        </div>
      </div>
    </BaseModal>
  );
};
