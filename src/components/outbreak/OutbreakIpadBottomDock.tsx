import React from 'react';
import { motion } from 'motion/react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Grid2X2,
  Layers,
  RotateCcw,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Outbreak3DCameraMode } from './three3d/OutbreakIpad3DCityBoard';

interface OutbreakIpadBottomDockProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  viewMode: '3d' | '2d';
  webglFailed: boolean;
  onToggleViewMode: () => void;
  cameraMode: Outbreak3DCameraMode;
  onToggleCameraMode: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCamera: () => void;
  isRosterOpen: boolean;
  onToggleRoster: () => void;
  playerCount: number;
}

export const OutbreakIpadBottomDock: React.FC<OutbreakIpadBottomDockProps> = ({
  isCollapsed,
  onToggleCollapse,
  viewMode,
  webglFailed,
  onToggleViewMode,
  cameraMode,
  onToggleCameraMode,
  onZoomIn,
  onZoomOut,
  onResetCamera,
  isRosterOpen,
  onToggleRoster,
  playerCount,
}) => {
  return (
    <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={isCollapsed ? 'แสดงแถบควบคุม' : 'ซ่อนแถบควบคุม'}
        title="กดเพื่อซ่อน/แสดงแถบควบคุม (ปุ่ม H)"
        className="pointer-events-auto mb-1.5 h-8 px-3 rounded-t-xl rounded-b-lg bg-[#0E1624]/92 hover:bg-[#172338] border border-slate-600/80 text-slate-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
      >
        {isCollapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>แสดงแผงควบคุม</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
            <span>ซ่อนแผงควบคุม</span>
          </>
        )}
      </button>

      {/* Unified Collapsible Control Dock (solid dark rgba, zero backdrop-blur over WebGL) */}
      <motion.div
        initial={false}
        animate={{
          y: isCollapsed ? 96 : 0,
          opacity: isCollapsed ? 0 : 1,
        }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`${
          isCollapsed ? 'pointer-events-none' : 'pointer-events-auto'
        } flex items-center gap-1.5 sm:gap-2 px-2.5 py-2 rounded-2xl bg-[#0D1522]/94 border border-slate-600/85 shadow-2xl overflow-x-auto max-w-[94vw]`}
      >
        {/* 3D <-> 2D View Switch */}
        <button
          type="button"
          disabled={webglFailed && viewMode === '2d'}
          onClick={onToggleViewMode}
          title={
            webglFailed
              ? 'อุปกรณ์ไม่รองรับ WebGL (ใช้โหมดเรดาร์ 2D)'
              : 'สลับมุมมองเมือง 3D และเรดาร์ 2D'
          }
          className={`min-h-[40px] px-3 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            viewMode === '3d'
              ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
              : 'bg-sky-500/20 border-sky-400/70 text-sky-200'
          } disabled:opacity-50`}
        >
          {viewMode === '3d' ? (
            <>
              <Grid2X2 className="w-3.5 h-3.5" />
              <span>สลับ 2D เรดาร์</span>
            </>
          ) : (
            <>
              <Box className="w-3.5 h-3.5" />
              <span>สลับ 3D เมืองร้าง</span>
            </>
          )}
        </button>

        {/* 3D Camera Controls */}
        {viewMode === '3d' && (
          <>
            <div className="w-px h-6 bg-slate-700 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={onToggleCameraMode}
              title="สลับมุมกล้องไดโอรามา 3/4 และมุมสูง"
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                cameraMode === 'overhead'
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                  : 'bg-[#162234] hover:bg-[#1E2E46] border-slate-600/80 text-slate-100'
              }`}
            >
              {cameraMode === 'overhead' ? (
                <>
                  <Compass className="w-3.5 h-3.5" />
                  <span>ไดโอรามา 3/4</span>
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5" />
                  <span>มุมสูง</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onZoomIn}
              aria-label="ซูมเข้า"
              title="ซูมเข้า"
              className="w-10 h-10 rounded-xl bg-[#162234] hover:bg-[#1E2E46] border border-slate-600/80 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onZoomOut}
              aria-label="ซูมออก"
              title="ซูมออก"
              className="w-10 h-10 rounded-xl bg-[#162234] hover:bg-[#1E2E46] border border-slate-600/80 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onResetCamera}
              aria-label="รีเซ็ตมุมกล้อง"
              title="รีเซ็ตมุมกล้อง"
              className="w-10 h-10 rounded-xl bg-[#162234] hover:bg-[#1E2E46] border border-slate-600/80 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </>
        )}

        <div className="w-px h-6 bg-slate-700 shrink-0" aria-hidden="true" />

        {/* Collapsible Roster & Activity Drawer Toggle */}
        <button
          type="button"
          onClick={onToggleRoster}
          className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
            isRosterOpen
              ? 'bg-amber-500/20 border-amber-400/75 text-amber-200'
              : 'bg-[#162234] hover:bg-[#1E2E46] border-slate-600/80 text-slate-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>รายชื่อ ({playerCount})</span>
        </button>
      </motion.div>
    </div>
  );
};
