import {
  APP_ICON_VARIANTS,
  APP_ICON_VARIANT_SPECS,
  type AppBrandingIconPayloadMap,
  type AppIconVariant,
  sanitizeHexColor,
  validateExactPngBase64,
} from '../types/appBranding';

export interface LoadedCropSourceImage {
  image: HTMLImageElement;
  naturalWidth: number;
  naturalHeight: number;
  fileName: string;
  dispose: () => void;
}

export interface CropStudioSettings {
  zoom: number; // 1.0 - 3.0
  panX: number; // normalized fraction relative to crop viewport size (-1..1)
  panY: number; // normalized fraction relative to crop viewport size (-1..1)
  backdropColor: string; // #RRGGBB
  fillStandardBackdrop: boolean;
  maskableSafeInsetPct: number; // 6 - 24 (%)
}

export interface GeneratedIconVariantInfo {
  variant: AppIconVariant;
  width: number;
  height: number;
  bytes: number;
  previewDataUrl: string;
}

export interface GeneratedIconBundleResult {
  icons: AppBrandingIconPayloadMap;
  variants: Record<AppIconVariant, GeneratedIconVariantInfo>;
}

const MAX_SOURCE_FILE_BYTES = 12 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

export function clampCropPan(
  panX: number,
  panY: number,
  zoom: number,
  naturalWidth: number,
  naturalHeight: number
): { panX: number; panY: number } {
  const safeZoom = Math.max(1, Math.min(3.5, zoom));
  const aspect =
    naturalWidth > 0 && naturalHeight > 0 ? naturalWidth / naturalHeight : 1;
  // Cover scale fills square 1x1; wider images have extra X room, taller have extra Y room
  const baseWidthNorm = aspect >= 1 ? aspect : 1;
  const baseHeightNorm = aspect >= 1 ? 1 : 1 / aspect;
  const maxOffsetX = Math.max(0.15, (baseWidthNorm * safeZoom - 1) / 2 + 0.12);
  const maxOffsetY = Math.max(0.15, (baseHeightNorm * safeZoom - 1) / 2 + 0.12);

  return {
    panX: Math.max(-maxOffsetX, Math.min(maxOffsetX, panX)),
    panY: Math.max(-maxOffsetY, Math.min(maxOffsetY, panY)),
  };
}

export async function loadImageFileForCrop(
  file: File
): Promise<LoadedCropSourceImage> {
  if (!file) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพ');
  }
  const lowerName = file.name.toLowerCase();
  const isAllowedExt = /\.(png|jpe?g|webp|svg)$/i.test(lowerName);
  if (!ALLOWED_IMAGE_MIME.has(file.type) && !isAllowedExt) {
    throw new Error('รองรับเฉพาะไฟล์ PNG, JPG, WebP หรือ SVG เท่านั้น');
  }
  if (file.size > MAX_SOURCE_FILE_BYTES) {
    throw new Error('ไฟล์ต้นฉบับต้องมีขนาดไม่เกิน 12 MB');
  }

  const isSvg = file.type === 'image/svg+xml' || lowerName.endsWith('.svg');
  if (isSvg) {
    const svgText = await file.text();
    const rasterCanvas = await rasterizeSvgToHighResCanvas(svgText);
    const pngUrl = rasterCanvas.toDataURL('image/png');
    const img = await loadHtmlImage(pngUrl);
    return {
      image: img,
      naturalWidth: rasterCanvas.width,
      naturalHeight: rasterCanvas.height,
      fileName: file.name,
      dispose: () => {},
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('ไม่สามารถอ่านขนาดของรูปภาพนี้ได้');
    }
    return {
      image: img,
      naturalWidth: width,
      naturalHeight: height,
      fileName: file.name,
      dispose: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err instanceof Error
      ? err
      : new Error('ไม่สามารถโหลดไฟล์รูปภาพได้ กรุณาลองไฟล์อื่น');
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('ไฟล์รูปภาพเสียหายหรือไม่รองรับในเบราว์เซอร์นี้'));
    img.src = src;
  });
}

async function rasterizeSvgToHighResCanvas(
  rawSvg: string
): Promise<HTMLCanvasElement> {
  let normalizedSvg = rawSvg.trim();
  if (!normalizedSvg.toLowerCase().includes('<svg')) {
    throw new Error('ไฟล์ SVG ไม่ถูกต้อง');
  }
  // Ensure explicit high-resolution intrinsic size so Chrome/Safari rasterizes SVG crisply at 1024px
  normalizedSvg = normalizedSvg.replace(
    /<svg\b([^>]*)>/i,
    (_full, attrs: string) => {
      const cleaned = attrs
        .replace(/\swidth\s*=\s*(['"])[^'"]*\1/gi, '')
        .replace(/\sheight\s*=\s*(['"])[^'"]*\1/gi, '');
      return `<svg${cleaned} width="1024" height="1024">`;
    }
  );
  const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    normalizedSvg
  )}`;
  const img = await loadHtmlImage(encoded);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับ HTML5 Canvas');
  }
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.drawImage(img, 0, 0, 1024, 1024);
  return canvas;
}

export function drawCroppedSquareToCanvas(
  ctx: CanvasRenderingContext2D,
  source: LoadedCropSourceImage,
  size: number,
  settings: CropStudioSettings,
  options: {
    opaqueBackdrop: boolean;
    insetRatio?: number;
  }
): void {
  const safeBackdrop = sanitizeHexColor(settings.backdropColor, '#1C1917');
  const safeZoom = Math.max(1, Math.min(3.5, settings.zoom));
  const clampedPan = clampCropPan(
    settings.panX,
    settings.panY,
    safeZoom,
    source.naturalWidth,
    source.naturalHeight
  );

  ctx.clearRect(0, 0, size, size);
  if (options.opaqueBackdrop || settings.fillStandardBackdrop) {
    ctx.fillStyle = safeBackdrop;
    ctx.fillRect(0, 0, size, size);
  }

  const insetPx = Math.max(0, Math.min(0.3, options.insetRatio || 0)) * size;
  const innerSize = size - insetPx * 2;
  const baseScale = Math.max(
    innerSize / source.naturalWidth,
    innerSize / source.naturalHeight
  );
  const drawWidth = source.naturalWidth * baseScale * safeZoom;
  const drawHeight = source.naturalHeight * baseScale * safeZoom;

  const centerX = size / 2 + clampedPan.panX * innerSize;
  const centerY = size / 2 + clampedPan.panY * innerSize;

  ctx.save();
  ctx.beginPath();
  ctx.rect(insetPx, insetPx, innerSize, innerSize);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    source.image,
    centerX - drawWidth / 2,
    centerY - drawHeight / 2,
    drawWidth,
    drawHeight
  );
  ctx.restore();
}

function downsampleCanvasStepwise(
  sourceCanvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number
): HTMLCanvasElement {
  let currentCanvas = sourceCanvas;
  let currentWidth = sourceCanvas.width;
  let currentHeight = sourceCanvas.height;

  while (currentWidth * 0.5 >= targetWidth && currentHeight * 0.5 >= targetHeight) {
    const nextWidth = Math.max(targetWidth, Math.floor(currentWidth * 0.5));
    const nextHeight = Math.max(targetHeight, Math.floor(currentHeight * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextWidth;
    stepCanvas.height = nextHeight;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(currentCanvas, 0, 0, nextWidth, nextHeight);
    currentCanvas = stepCanvas;
    currentWidth = nextWidth;
    currentHeight = nextHeight;
  }

  if (currentWidth === targetWidth && currentHeight === targetHeight) {
    return currentCanvas;
  }

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = targetWidth;
  finalCanvas.height = targetHeight;
  const finalCtx = finalCanvas.getContext('2d');
  if (!finalCtx) {
    throw new Error('ไม่สามารถสร้าง Canvas ขนาดปลายทางได้');
  }
  finalCtx.imageSmoothingEnabled = true;
  finalCtx.imageSmoothingQuality = 'high';
  finalCtx.drawImage(currentCanvas, 0, 0, targetWidth, targetHeight);
  return finalCanvas;
}

export async function generateAllAppIconVariants(
  source: LoadedCropSourceImage,
  settings: CropStudioSettings
): Promise<GeneratedIconBundleResult> {
  const masterSize = 1024;
  const icons = {} as AppBrandingIconPayloadMap;
  const variants = {} as Record<AppIconVariant, GeneratedIconVariantInfo>;

  const safeInsetRatio =
    Math.max(4, Math.min(24, settings.maskableSafeInsetPct)) / 100;

  // Build master 1024px canvases per composition type to downsample crisply
  const buildMasterCanvas = (opaqueBackdrop: boolean, insetRatio: number) => {
    const c = document.createElement('canvas');
    c.width = masterSize;
    c.height = masterSize;
    const ctx = c.getContext('2d');
    if (!ctx) {
      throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผล Canvas 2D');
    }
    drawCroppedSquareToCanvas(ctx, source, masterSize, settings, {
      opaqueBackdrop,
      insetRatio,
    });
    return c;
  };

  const standardMaster = buildMasterCanvas(false, 0);
  const opaqueMaster = buildMasterCanvas(true, 0);
  const maskableMaster = buildMasterCanvas(true, safeInsetRatio);

  for (const variant of APP_ICON_VARIANTS) {
    const spec = APP_ICON_VARIANT_SPECS[variant];
    const master =
      variant === 'maskable-512'
        ? maskableMaster
        : spec.opaque
        ? opaqueMaster
        : standardMaster;

    const resizedCanvas = downsampleCanvasStepwise(
      master,
      spec.width,
      spec.height
    );
    const dataUrl = resizedCanvas.toDataURL('image/png');
    const validated = validateExactPngBase64(
      dataUrl,
      spec.width,
      spec.height,
      spec.maxBytes
    );
    if (!validated.ok) {
      throw new Error(`ไม่สามารถสร้างไฟล์ ${spec.labelTh}: ${validated.error}`);
    }

    icons[variant] = validated.data.cleanBase64;
    variants[variant] = {
      variant,
      width: validated.data.width,
      height: validated.data.height,
      bytes: validated.data.byteLength,
      previewDataUrl: dataUrl,
    };
  }

  return { icons, variants };
}
