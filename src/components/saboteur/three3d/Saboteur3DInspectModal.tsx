import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AnimatePresence, motion } from 'motion/react';
import { Box, Search, X } from 'lucide-react';
import { getSabCardDef } from '../../../data/saboteurCards';
import { SabPlacedTile } from '../../../utils/saboteurEngine';
import { createBoardgameRenderer } from '../../cheesethief/three3d/cheeseThiefModels';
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

export const Saboteur3DInspectModal: React.FC<Saboteur3DInspectModalProps> = ({
  isOpen,
  inspectedTile,
  inspectedCoordKey,
  initialShowcaseItem = 'pickaxe',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'tile' | Saboteur3DShowcaseItem>(
    inspectedTile ? 'tile' : initialShowcaseItem
  );
  const mountRef = useRef<HTMLDivElement | null>(null);
  const subjectHolderRef = useRef<THREE.Group | null>(null);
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
    if (inspectedTile) {
      setActiveTab('tile');
    } else if (initialShowcaseItem) {
      setActiveTab(initialShowcaseItem);
    }
  }, [inspectedTile, initialShowcaseItem, isOpen]);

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
      return;
    }

    const { renderer, scene, scheduleNextFrame, attachResizeObserver, dispose } =
      bundle;
    const width = Math.max(container.clientWidth || 460, 260);
    const height = Math.max(container.clientHeight || 240, 180);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 1.35, 2.45);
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

    const detachResize = attachResizeObserver(camera, 240, 160);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const st = dragRef.current;

      subjectHolder.rotation.y = elapsed * 0.55 + st.userYaw;
      subjectHolder.rotation.x = st.userPitch;
      subjectHolder.position.y = 0.04 + Math.sin(elapsed * 2.1) * 0.03;

      renderer.render(scene, camera);
      scheduleNextFrame(animate);
    };

    scheduleNextFrame(animate);

    return () => {
      detachResize();
      subjectHolderRef.current = null;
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

  if (!isOpen) return null;

  const tileCardDef = inspectedTile
    ? getSabCardDef(inspectedTile.cardId)
    : undefined;
  const activeShowcaseMeta = SABOTEUR_3D_SHOWCASE_ITEMS.find(
    (it) => it.id === (activeTab === 'tile' ? 'pickaxe' : activeTab)
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4 select-none"
      >
        <motion.div
          initial={{ scale: 0.92, y: 16 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.92, y: 16 }}
          onClick={(e) => e.stopPropagation()}
          className="max-w-2xl w-full rounded-3xl border-2 border-amber-500/60 bg-[#17120f] text-stone-100 p-5 sm:p-6 shadow-2xl space-y-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center shadow">
                <Box className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-mono font-bold text-amber-400">
                  SABOTEUR 2 · แท่นส่องโมเดลอุโมงค์และอุปกรณ์คนแคระ 3D (360°)
                </div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  {activeTab === 'tile' && inspectedTile
                    ? `ช่องอุโมงค์เหมือง (${inspectedCoordKey || `${inspectedTile.x},${inspectedTile.y}`})`
                    : activeShowcaseMeta?.labelTh}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3D Prop / Tile Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {inspectedTile && (
              <button
                type="button"
                onClick={() => setActiveTab('tile')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1 ${
                  activeTab === 'tile'
                    ? 'bg-amber-400 text-stone-950 shadow'
                    : 'bg-stone-800 hover:bg-stone-700 text-amber-200'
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
                onClick={() => setActiveTab(item.id)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1 ${
                  activeTab === item.id
                    ? 'bg-amber-400 text-stone-950 font-black shadow'
                    : 'bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300'
                }`}
              >
                <span>{item.emoji}</span>
                <span>{item.labelTh.split(' (')[0]}</span>
              </button>
            ))}
          </div>

          {/* 360° Interactive WebGL Turntable Viewport */}
          <div
            className="relative w-full h-60 sm:h-68 rounded-2xl overflow-hidden border-2 border-amber-500/45 bg-[#120d0a] cursor-grab active:cursor-grabbing"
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
                -0.35,
                0.75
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
            <div ref={mountRef} className="w-full h-full" />

            <div className="pointer-events-none absolute bottom-2.5 right-3 rounded-lg bg-stone-950/85 border border-amber-500/40 px-2.5 py-1 text-[11px] font-bold text-amber-300">
              ใช้นิ้วลากหมุนดูโมเดล 3D ได้รอบทิศทาง 360°
            </div>
          </div>

          {/* Details Card */}
          <div className="p-3.5 rounded-2xl bg-stone-900/90 border border-stone-800 space-y-1">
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
                        tileCardDef.hasCrystal ? ' · มีผลึกคริสตัลเรืองแสง (+1 ทองให้นักธรณีวิทยา)' : ''
                      }${
                        tileCardDef.doorTeam
                          ? ` · กั้นด้วยประตูทีม${tileCardDef.doorTeam === 'blue' ? 'น้ำเงิน' : 'เขียว'}`
                          : ''
                      }${tileCardDef.hasLadder ? ' · มีบันไดทางลัดเชื่อมจุดเริ่มต้น' : ''}`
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
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
