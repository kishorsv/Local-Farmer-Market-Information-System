/**
 * Client-side browser image compressor using HTML5 Canvas.
 * Resizes large mobile camera photos (max 1280px) and encodes to WebP (with JPEG fallback)
 * to save 60-85% upload bandwidth on rural/mobile connections before hitting backend or AI APIs.
 */

export interface CompressedImageResult {
  file: File;
  base64: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '');
    };
    reader.onerror = () => reject(new Error('Failed to encode compressed image.'));
    reader.readAsDataURL(blob);
  });
}

export async function compressImageFile(
  file: File,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? 1280;
  const quality = options.quality ?? 0.8;

  // Fallback gracefully if running in an environment without Canvas image decoding
  try {
    const img = await loadImageElement(file);
    const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    let mimeType = 'image/webp';
    let ext = '.webp';

    // Some older mobile browsers fall back to PNG if WebP encoding is unsupported
    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      mimeType = 'image/jpeg';
      ext = '.jpg';
    }

    if (!blob || blob.size >= file.size) {
      const rawBase64 = await blobToBase64(file);
      return {
        file,
        base64: rawBase64,
        mimeType: file.type || 'image/jpeg',
        originalBytes: file.size,
        compressedBytes: file.size,
      };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'crop_photo';
    const compressedFile = new File([blob], `${baseName}${ext}`, {
      type: mimeType,
      lastModified: Date.now(),
    });
    const base64 = await blobToBase64(blob);

    return {
      file: compressedFile,
      base64,
      mimeType,
      originalBytes: file.size,
      compressedBytes: blob.size,
    };
  } catch {
    const rawBase64 = await blobToBase64(file);
    return {
      file,
      base64: rawBase64,
      mimeType: file.type || 'image/jpeg',
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }
}
