import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  Loader2,
  RotateCcw,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  type AppBrandingIconPayloadMap,
  sanitizeHexColor,
} from '../../types/appBranding';
import {
  type CropStudioSettings,
  type GeneratedIconBundleResult,
  type LoadedCropSourceImage,
  clampCropPan,
  drawCroppedSquareToCanvas,
  generateAllAppIconVariants,
} from '../../utils/appIconCanvasCropper';

interface AppIconCropperModalProps {
  isOpen: boolean;
  sourceImage: LoadedCropSourceImage | null;
  initialBackdropColor: string;
  isSaving?: boolean;
  onClose: () => void;
  onPickAnotherFile: () => void;
  onConfirmBundle: (bundle: GeneratedIconBundleResult, settings: CropStudioSettings) => Promise<void>;
}

const BACKDROP_PRESETS = [
  { label: 'ดำเอสเปรสโซ่', hex: '#1C1917' },
  { label: 'ครีมอบอุ่น', hex: '#FFFBEB' },
  { label: 'ขาวบริสุทธิ์', hex: '#FFFFFF' },
  { label: 'น้ำตาลอำพัน', hex: '#92400E' },
  { label: 'กรมท่า', hex: '#0F172A' },
  { label: 'ทองอ่อน', hex: '#FEF3C7' },
] as const;

export const AppIconCropperModal: React.FC<AppIconCropperModalProps> = ({
  isOpen,
  sourceImage,
  initialBackdropColor,
  isSaving = false,
  onClose,
  onPickAnotherFile,
  onConfirmBundle,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [backdropColor, setBackdropColor] = useState<string>(() =>
    sanitizeHexColor(initialBackdropColor, '#1C1917')
  );
  const [fillStandardBackdrop, setFillStandardBackdrop] = useState<boolean>(true);
  const [maskableSafeInsetPct, setMaskableSafeInsetPct] = useState<number>(12);
  const [showSafeZoneGuide, setShowSafeZoneGuide] = useState<boolean>(true);
  const [previewBundle, setPreviewBundle] = useState<{
    icons: AppBrandingIconPayloadMap | null;
    dataUrls: Partial<Record<'64' | '180' | '192' | '512' | 'maskable-512', string>>;
    byteSizes: Partial<Record<'64' | '180' | '192' | '512' | 'maskable-512', number>>;
  }>({ icons: null, dataUrls: {}, byteSizes: {} });
  const [cropError, setCropError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  // Reset crop state whenever a new source image opens
  useEffect(() => {
    if (!isOpen || !sourceImage) return;
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setBackdropColor(sanitizeHexColor(initialBackdropColor, '#1C1917'));
    setFillStandardBackdrop(true);
    setMaskableSafeInsetPct(12);
    setShowSafeZoneGuide(true);
    setCropError(null);
  }, [isOpen, sourceImage, initialBackdropColor]);

  // Paint live interactive crop canvas
  useEffect(() => {
    if (!isOpen || !sourceImage || !stageCanvasRef.current) return;
    const canvas = stageCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCroppedSquareToCanvas(
      ctx,
      sourceImage,
      canvas.width,
      {
        zoom,
        panX,
        panY,
        backdropColor,
        fillStandardBackdrop,
        maskableSafeInsetPct,
      },
      {
        opaqueBackdrop: false,
        insetRatio: 0,
      }
    );
  }, [
    isOpen,
    sourceImage,
    zoom,
    panX,
    panY,
    backdropColor,
    fillStandardBackdrop,
    maskableSafeInsetPct,
  ]);

  // Debounced live multi-size preview PNG generation (displays exact pixel results & KB)
  useEffect(() => {
    if (!isOpen || !sourceImage) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void generateAllAppIconVariants(sourceImage, {
        zoom,
        panX,
        panY,
        backdropColor,
        fillStandardBackdrop,
        maskableSafeInsetPct,
      })
        .then((res) => {
          if (!active) return;
          setPreviewBundle({
            icons: res.icons,
            dataUrls: {
              '64': res.variants['64'].previewDataUrl,
              '180': res.variants['180'].previewDataUrl,
              '192': res.variants['192'].previewDataUrl,
              '512': res.variants['512'].previewDataUrl,
              'maskable-512': res.variants['maskable-512'].previewDataUrl,
            },
            byteSizes: {
              '64': res.variants['64'].bytes,
              '180': res.variants['180'].bytes,
              '192': res.variants['192'].bytes,
              '512': res.variants['512'].bytes,
              'maskable-512': res.variants['maskable-512'].bytes,
            },
          });
        })
        .catch(() => {
          // Ignore transient preview errors while adjusting sliders
        });
    }, 90);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    isOpen,
    sourceImage,
    zoom,
    panX,
    panY,
    backdropColor,
    fillStandardBackdrop,
    maskableSafeInsetPct,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sourceImage) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: panX,
      startPanY: panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !sourceImage) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const boxSize = Math.max(160, rect.width);
    const dx = (e.clientX - drag.startX) / boxSize;
    const dy = (e.clientY - drag.startY) / boxSize;
    const clamped = clampCropPan(
      drag.startPanX + dx,
      drag.startPanY + dy,
      zoom,
      sourceImage.naturalWidth,
      sourceImage.naturalHeight
    );
    setPanX(clamped.panX);
    setPanY(clamped.panY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!sourceImage) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => {
      const nextZoom = Math.max(1, Math.min(3, Number((prev + delta).toFixed(2))));
      const clamped = clampCropPan(
        panX,
        panY,
        nextZoom,
        sourceImage.naturalWidth,
        sourceImage.naturalHeight
      );
      setPanX(clamped.panX);
      setPanY(clamped.panY);
      return nextZoom;
    });
  };

  const handleAdjustZoom = (nextZoomRaw: number) => {
    const nextZoom = Math.max(1, Math.min(3, Number(nextZoomRaw.toFixed(2))));
    setZoom(nextZoom);
    if (sourceImage) {
      const clamped = clampCropPan(
        panX,
        panY,
        nextZoom,
        sourceImage.naturalWidth,
        sourceImage.naturalHeight
      );
      setPanX(clamped.panX);
      setPanY(clamped.panY);
    }
  };

  const handleResetCrop = () => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
  };

  const handleConfirm = async () => {
    if (!sourceImage || isGenerating || isSaving) return;
    setCropError(null);
    setIsGenerating(true);
    try {
      const settings: CropStudioSettings = {
        zoom,
        panX,
        panY,
        backdropColor,
        fillStandardBackdrop,
        maskableSafeInsetPct,
      };
      const bundle = await generateAllAppIconVariants(sourceImage, settings);
      await onConfirmBundle(bundle, settings);
    } catch (err) {
      setCropError(
        err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ไอคอนได้'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const busy = isGenerating || isSaving;

  return (
    <BaseModal
      isOpen={isOpen && Boolean(sourceImage)}
      onClose={busy ? () => {} : onClose}
      maxWidth="2xl"
      title="ครอป & จัดขอบปลอดภัยไอคอนแอป (PWA Icon Studio)"
      subtitle={
        sourceImage
          ? `ต้นฉบับ: ${sourceImage.fileName} (${sourceImage.naturalWidth}×${sourceImage.naturalHeight} px)`
          : undefined
      }
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onPickAnotherFile}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            <span>เลือกรูปใหม่</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleConfirm()}
              className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{busy ? 'กำลังย่อพิกเซล & บันทึก...' : 'บันทึก & ใช้งานทันที'}</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {cropError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
            {cropError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Left: Interactive Crop Viewport */}
          <div className="md:col-span-6 space-y-2.5">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheelZoom}
              className="relative aspect-square w-full max-w-[320px] mx-auto rounded-2xl overflow-hidden border border-slate-300 select-none touch-none cursor-grab active:cursor-grabbing shadow-inner"
              style={{
                backgroundColor: '#E2E8F0',
                backgroundImage:
                  'linear-gradient(45deg, #F1F5F9 25%, transparent 25%), linear-gradient(-45deg, #F1F5F9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #F1F5F9 75%), linear-gradient(-45deg, transparent 75%, #F1F5F9 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              }}
            >
              <canvas
                ref={stageCanvasRef}
                width={512}
                height={512}
                className="w-full h-full block"
              />

              {/* Maskable Safe-Zone Guide Ring */}
              {showSafeZoneGuide && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <div
                    className="rounded-full border-2 border-dashed border-amber-400 shadow-[0_0_0_9999px_rgba(15,23,42,0.28)]"
                    style={{
                      width: `${100 - maskableSafeInsetPct * 2}%`,
                      height: `${100 - maskableSafeInsetPct * 2}%`,
                    }}
                  />
                  <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-900/80 text-[10px] font-mono tabular-nums text-amber-200 whitespace-nowrap">
                    Safe Zone {Math.round(100 - maskableSafeInsetPct * 2)}%
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 max-w-[320px] mx-auto text-[11px] text-slate-600">
              <span>ลากรูปเพื่อจัดตำแหน่ง · เลื่อนเมาส์เพื่อซูม</span>
              <button
                type="button"
                onClick={handleResetCrop}
                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-950 px-2 py-1 rounded hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>จัดกึ่งกลาง</span>
              </button>
            </div>
          </div>

          {/* Right: Zoom, Safe-Zone & Backdrop Controls */}
          <div className="md:col-span-6 space-y-4">
            {/* Zoom Control */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">ระดับการซูมภาพ</span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {zoom.toFixed(2)}×
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="ซูมออก"
                  onClick={() => handleAdjustZoom(zoom - 0.15)}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => handleAdjustZoom(Number(e.target.value))}
                  aria-label="ตัวปรับระดับการซูม"
                  className="flex-1 accent-slate-900 cursor-pointer"
                />
                <button
                  type="button"
                  aria-label="ซูมเข้า"
                  onClick={() => handleAdjustZoom(zoom + 0.15)}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Maskable Safe-Zone Inset Control */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
                  <span>ขอบปลอดภัย Maskable 512px</span>
                </label>
                <span className="font-mono tabular-nums font-bold text-amber-800">
                  เว้นขอบ {maskableSafeInsetPct}%
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={22}
                step={1}
                value={maskableSafeInsetPct}
                onChange={(e) => setMaskableSafeInsetPct(Number(e.target.value))}
                aria-label="ระยะขอบปลอดภัย Maskable"
                className="w-full accent-amber-700 cursor-pointer"
              />
              <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSafeZoneGuide}
                  onChange={(e) => setShowSafeZoneGuide(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900"
                />
                <span>แสดงเส้นวงกลม Safe Zone บนหน้าครอป</span>
              </label>
            </div>

            {/* Backdrop Color Picker */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  สีพื้นหลัง (iOS & Maskable Padding)
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-600">
                  {backdropColor}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {BACKDROP_PRESETS.map((preset) => {
                  const active = backdropColor === preset.hex;
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.label}
                      aria-label={`เลือกสีพื้นหลัง ${preset.label}`}
                      onClick={() => setBackdropColor(preset.hex)}
                      className={`w-8 h-8 rounded-lg border cursor-pointer ${
                        active
                          ? 'ring-2 ring-slate-900 ring-offset-1 border-slate-900'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                  );
                })}
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="color"
                    value={backdropColor}
                    onChange={(e) =>
                      setBackdropColor(sanitizeHexColor(e.target.value, '#1C1917'))
                    }
                    className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                    aria-label="เลือกสีพื้นหลังแบบกำหนดเอง"
                  />
                  <span>กำหนดเอง</span>
                </label>
              </div>

              <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={fillStandardBackdrop}
                  onChange={(e) => setFillStandardBackdrop(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900"
                />
                <span>เติมสีพื้นหลังให้ไอคอน 64 / 192 / 512 px ด้วย</span>
              </label>
            </div>
          </div>
        </div>

        {/* Exact Pixel Dimension Preview Strip */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">
              ผลลัพธ์ PNG ขนาดพิกเซลจริงที่จะสร้าง
            </span>
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              64 · 180 · 192 · 512 · Maskable 512 px
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                {
                  key: '64',
                  title: 'แท็บเว็บ & แอป',
                  px: '64×64 px',
                  shapeClass: 'rounded-lg',
                },
                {
                  key: '180',
                  title: 'iOS Home Screen',
                  px: '180×180 px',
                  shapeClass: 'rounded-[14px]',
                },
                {
                  key: '192',
                  title: 'PWA Install',
                  px: '192×192 px',
                  shapeClass: 'rounded-xl',
                },
                {
                  key: 'maskable-512',
                  title: 'Android Circle',
                  px: '512×512 px',
                  shapeClass: 'rounded-full',
                },
              ] as const
            ).map((item) => {
              const url = previewBundle.dataUrls[item.key];
              const bytes = previewBundle.byteSizes[item.key] || 0;
              return (
                <div
                  key={item.key}
                  className="flex items-center gap-2.5 p-2 rounded-lg bg-white border border-slate-200"
                >
                  <div
                    className={`w-10 h-10 shrink-0 overflow-hidden border border-slate-200 bg-slate-100 ${item.shapeClass}`}
                  >
                    {url && (
                      <img
                        src={url}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-800 truncate">
                      {item.title}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-500">
                      {item.px}
                      {bytes > 0 ? ` · ${Math.max(1, Math.round(bytes / 1024))} KB` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </BaseModal>
  );
};
