export interface CompressedSlipImage {
  dataUrl: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
}

const MAX_DIMENSION_PX = 1280;
const JPEG_QUALITY = 0.82;
const SMALL_FILE_THRESHOLD_BYTES = 350 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ไฟล์รูปสลิปเสียหายหรือไม่รองรับ'));
    img.src = src;
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.floor((base64.length * 3) / 4);
}

/**
 * Compresses large mobile banking slip screenshots on the client (max 1280px, JPEG 0.82)
 * so uploads stay ~150-300 KB (well under Vercel's 4.5 MB request limit) while keeping
 * PromptPay / bank QR codes crisp enough for SlipOK scanning.
 */
export async function compressSlipImageFile(
  file: File
): Promise<CompressedSlipImage> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const originalBytes = file.size || estimateDataUrlBytes(rawDataUrl);

  // Skip canvas re-encoding if already small and standard image type
  if (
    originalBytes <= SMALL_FILE_THRESHOLD_BYTES &&
    /^image\/(jpeg|jpg|png|webp)$/i.test(file.type)
  ) {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type === 'image/jpg' ? 'image/jpeg' : file.type || 'image/jpeg',
      originalBytes,
      compressedBytes: originalBytes,
    };
  }

  try {
    const img = await loadImageElement(rawDataUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('ไม่พบขนาดรูปภาพ');
    }

    const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        dataUrl: rawDataUrl,
        mimeType: file.type || 'image/jpeg',
        originalBytes,
        compressedBytes: originalBytes,
      };
    }

    // White background preserves QR contrast when converting transparent PNGs
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const compressedDataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    const compressedBytes = estimateDataUrlBytes(compressedDataUrl);

    if (compressedBytes < originalBytes || originalBytes > 2.5 * 1024 * 1024) {
      return {
        dataUrl: compressedDataUrl,
        mimeType: 'image/jpeg',
        originalBytes,
        compressedBytes,
      };
    }

    return {
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/jpeg',
      originalBytes,
      compressedBytes: originalBytes,
    };
  } catch {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/jpeg',
      originalBytes,
      compressedBytes: originalBytes,
    };
  }
}
