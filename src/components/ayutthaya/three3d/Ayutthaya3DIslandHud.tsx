import React from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { AyutthayaBoardInteractionMode } from '../AyutthayaHexMapSvg';
import type { Ayutthaya3DCameraView } from './Ayutthaya3DIslandBoard';

interface Ayutthaya3DIslandHudProps {
  interactionMode: AyutthayaBoardInteractionMode;
  cameraViewMode: Ayutthaya3DCameraView;
  canRollDice?: boolean;
  fullscreenBoard: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCamera: () => void;
}

export const Ayutthaya3DIslandHud: React.FC<Ayutthaya3DIslandHudProps> = ({
  interactionMode,
  cameraViewMode,
  canRollDice = false,
  fullscreenBoard,
  onZoomIn,
  onZoomOut,
  onResetCamera,
}) => {
  return (
    <>
      {(interactionMode !== 'none' || canRollDice) && (
        <div
          className={`pointer-events-none absolute left-3 z-10 ${
            fullscreenBoard ? 'bottom-14' : 'top-2.5'
          }`}
        >
          <span className="inline-block rounded-xl border border-amber-300 bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow-xl">
            {interactionMode === 'place_village' &&
              '👆 แตะแท่นสีทองเพื่อสร้างเรือนไทย 3D'}
            {interactionMode === 'place_canal' &&
              '👆 แตะแถบสีทองเพื่อขุดคลอง 3D'}
            {interactionMode === 'upgrade_citadel' &&
              '👆 แตะเรือนไทยที่มีวงแสงเพื่ออัปเกรดเป็นเจดีย์ทอง 3D'}
            {interactionMode === 'move_monsoon' &&
              '👆 แตะวงแสงสีฟ้าเพื่อย้ายพายุน้ำหลาก 3D'}
            {interactionMode === 'none' &&
              canRollDice &&
              '🎲 แตะถาดลูกเต๋า 3D ริมเกาะหรือกดปุ่มทอยเต๋าได้เลย!'}
          </span>
        </div>
      )}

      <div
        className={`pointer-events-none absolute inset-x-2.5 z-10 flex items-center justify-between gap-2 ${
          fullscreenBoard ? 'bottom-3' : 'bottom-2'
        }`}
      >
        <div
          className={`rounded-xl border border-[#D4AF37]/45 bg-[#091526]/95 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-amber-100 truncate ${
            fullscreenBoard ? 'ml-auto mr-2' : ''
          }`}
        >
          {interactionMode !== 'none'
            ? cameraViewMode === 'high'
              ? 'ลากเลื่อน · ถ่าง 2 นิ้วซูม · แตะเป้าเรืองแสงเพื่อยืนยัน'
              : 'หมุน 360° · ก้มเงย · ถ่าง 2 นิ้วซูม · แตะเป้าเรืองแสงเพื่อวาง'
            : cameraViewMode === 'high'
            ? '🏝️ มุมสูงวางง่าย: ลากเลื่อน · ถ่าง 2 นิ้วซูม · แตะช่องหรืออาคารส่อง 360°'
            : '🏝️ ลากหมุน 360° · ก้มเงย · ถ่าง 2 นิ้วซูม · แตะภูมิประเทศ อาคาร หรือลูกเต๋า'}
        </div>

        <div
          className="pointer-events-auto flex items-center gap-1 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onZoomIn}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#D4AF37]/50 bg-[#091526] text-amber-200 hover:bg-slate-800 flex items-center justify-center cursor-pointer shadow"
            title="ซูมเข้า"
            aria-label="ซูมเข้าเกาะ 3D"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#D4AF37]/50 bg-[#091526] text-amber-200 hover:bg-slate-800 flex items-center justify-center cursor-pointer shadow"
            title="ซูมออก"
            aria-label="ซูมออกเกาะ 3D"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            className="min-h-[40px] rounded-xl border border-[#D4AF37]/60 bg-[#091526] px-2.5 text-[11px] font-black text-amber-300 hover:bg-slate-800 flex items-center gap-1 cursor-pointer shadow whitespace-nowrap"
            title="รีเซ็ตมุมกล้อง 3D"
            aria-label="รีเซ็ตมุมกล้องเกาะ 3D"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">รีเซ็ต</span>
          </button>
        </div>
      </div>
    </>
  );
};
