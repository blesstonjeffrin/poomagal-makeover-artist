import imageCompression from 'browser-image-compression';

export const ALLOWED_PRODUCT_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export type AllowedProductImageMime =
  (typeof ALLOWED_PRODUCT_IMAGE_MIMES)[number];

/** 1 MB — files below this threshold are preserved as-is. */
export const PRESERVE_ORIGINAL_BYTES = 1 * 1024 * 1024;
/** 4.5 MB — compression safety target so outputs stay comfortably below 5 MB. */
export const TARGET_COMPRESSED_BYTES = Math.round(4.5 * 1024 * 1024);
/** 5 MB (5,242,880 bytes) — strict Supabase Storage product-images limit. */
export const MAX_FINAL_UPLOAD_BYTES = 5 * 1024 * 1024;
/** 25 MB — safety ceiling for raw input files to prevent browser memory exhaustion. */
export const MAX_INPUT_SAFETY_BYTES = 25 * 1024 * 1024;
/** Dimensions above this trigger lightweight optimization even on 1–5 MB images. */
export const OVERSIZED_DIMENSION_PX = 2800;

export interface InspectedImageMetadata {
  originalFilename: string;
  originalSize: number;
  detectedMime: AllowedProductImageMime;
  width: number;
  height: number;
  isAnimatedGif: boolean;
  hasAlpha: boolean;
}

export interface OptimizedImageResult {
  file: File;
  previewUrl: string;
  originalFilename: string;
  finalFilename: string;
  originalSize: number;
  optimizedSize: number;
  savedBytes: number;
  reductionPercent: number;
  width: number;
  height: number;
  optimizedWidth: number;
  optimizedHeight: number;
  originalMime: AllowedProductImageMime;
  finalMime: AllowedProductImageMime;
  wasCompressed: boolean;
  actionTaken: 'preserved' | 'light-optimized' | 'compressed';
  statusMessage: string;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function mimeToFormatLabel(mime: string): string {
  switch (mime) {
    case 'image/webp':
      return 'WEBP';
    case 'image/jpeg':
      return 'JPEG';
    case 'image/png':
      return 'PNG';
    case 'image/gif':
      return 'GIF';
    default:
      return mime.replace('image/', '').toUpperCase() || 'IMAGE';
  }
}

export function mimeToExtension(mime: AllowedProductImageMime): string {
  switch (mime) {
    case 'image/webp':
      return 'webp';
    case 'image/png':
      return 'png';
    case 'image/gif':
      return 'gif';
    case 'image/jpeg':
    default:
      return 'jpg';
  }
}

function replaceFilenameExtension(
  filename: string,
  mime: AllowedProductImageMime
): string {
  const ext = mimeToExtension(mime);
  const dotIdx = filename.lastIndexOf('.');
  const base = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
  const sanitizedBase =
    base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') ||
    'jewellery-photo';
  return `${sanitizedBase}.${ext}`;
}

function bytesStartWith(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

/**
 * Inspect magic bytes directly from the file header so spoofed extensions or MIME types
 * (e.g. HTML/SVG/text renamed to `.jpg`) are reliably rejected.
 */
export async function detectImageMimeFromMagicBytes(
  file: Blob
): Promise<AllowedProductImageMime | null> {
  const headerBuf = await file.slice(0, 64).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);
  if (bytes.length < 4) return null;

  // Reject SVG / XML / HTML payloads explicitly
  const textSample = new TextDecoder('utf-8', {fatal: false})
    .decode(bytes)
    .trimStart()
    .toLowerCase();
  if (
    textSample.startsWith('<svg') ||
    textSample.startsWith('<?xml') ||
    textSample.startsWith('<!doctype') ||
    textSample.startsWith('<html') ||
    textSample.startsWith('<script')
  ) {
    throw new Error(
      'SVG or markup files are not allowed. Please upload a genuine JPG, PNG, WEBP, or GIF photograph.'
    );
  }

  // JPEG: FF D8 FF
  if (bytesStartWith(bytes, [0xff, 0xd8, 0xff])) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytesStartWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes.length >= 12 &&
    bytesStartWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  // GIF: "GIF87a" or "GIF89a"
  if (
    bytesStartWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    bytesStartWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    return 'image/gif';
  }

  return null;
}

/**
 * Counts Graphic Control Extension blocks (0x21 0xF9 0x04) to identify animated GIFs.
 * Reads at most the first 2 MB of the GIF for fast non-blocking inspection.
 */
export async function isAnimatedGifFile(file: Blob): Promise<boolean> {
  const sampleSize = Math.min(file.size, 2 * 1024 * 1024);
  const buf = await file.slice(0, sampleSize).arrayBuffer();
  const bytes = new Uint8Array(buf);
  let gceCount = 0;
  for (let i = 0; i < bytes.length - 3; i += 1) {
    if (
      bytes[i] === 0x21 &&
      bytes[i + 1] === 0xf9 &&
      bytes[i + 2] === 0x04
    ) {
      gceCount += 1;
      if (gceCount > 1) return true;
    }
  }
  return false;
}

/**
 * Decodes genuine raster dimensions in browser memory without mutating the file.
 */
export async function readImageDimensions(
  file: Blob
): Promise<{width: number; height: number; hasAlpha: boolean}> {
  if (typeof window === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Image dimension decoding is only supported in the browser.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(
          new Error(
            'Unable to decode this image file. It may be corrupted or an unsupported format.'
          )
        );
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('Image has zero dimensions or could not be decoded.');
    }

    let hasAlpha = false;
    if (file.type === 'image/png' || file.type === 'image/webp') {
      try {
        const sampleW = Math.min(width, 128);
        const sampleH = Math.min(height, 128);
        const canvas = document.createElement('canvas');
        canvas.width = sampleW;
        canvas.height = sampleH;
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        if (ctx) {
          ctx.drawImage(img, 0, 0, sampleW, sampleH);
          const {data} = ctx.getImageData(0, 0, sampleW, sampleH);
          for (let i = 3; i < data.length; i += 4) {
            if (data[i] < 252) {
              hasAlpha = true;
              break;
            }
          }
        }
      } catch {
        // Non-fatal fallback; WebP still supports alpha when needed.
      }
    }

    return {width, height, hasAlpha};
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function inspectProductImageFile(
  file: File
): Promise<InspectedImageMetadata> {
  if (!file || file.size === 0) {
    throw new Error(`"${file?.name || 'File'}" is empty.`);
  }

  if (file.size > MAX_INPUT_SAFETY_BYTES) {
    throw new Error(
      `"${file.name}" is ${formatBytes(file.size)}, which exceeds the ${formatBytes(MAX_INPUT_SAFETY_BYTES)} input safety limit. Please export a smaller file first.`
    );
  }

  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    throw new Error(
      `"${file.name}": SVG images are not supported in product-images storage. Please upload JPG, PNG, or WEBP.`
    );
  }

  const detectedMime = await detectImageMimeFromMagicBytes(file);
  if (!detectedMime) {
    throw new Error(
      `"${file.name}" is not a valid JPG, PNG, WEBP, or GIF image.`
    );
  }

  const isAnimatedGif =
    detectedMime === 'image/gif' ? await isAnimatedGifFile(file) : false;

  const normalizedBlob =
    file.type === detectedMime ? file : file.slice(0, file.size, detectedMime);
  const {width, height, hasAlpha} = await readImageDimensions(normalizedBlob);

  return {
    originalFilename: file.name,
    originalSize: file.size,
    detectedMime,
    width,
    height,
    isAnimatedGif,
    hasAlpha,
  };
}

function checkCanvasWebpSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    return canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
}

interface CompressionPass {
  maxWidthOrHeight: number;
  initialQuality: number;
  maxSizeMB: number;
}

const COMPRESSION_LADDER: CompressionPass[] = [
  {maxWidthOrHeight: 2000, initialQuality: 0.88, maxSizeMB: 4.4},
  {maxWidthOrHeight: 1600, initialQuality: 0.84, maxSizeMB: 4.1},
  {maxWidthOrHeight: 1400, initialQuality: 0.78, maxSizeMB: 3.6},
  {maxWidthOrHeight: 1200, initialQuality: 0.72, maxSizeMB: 3.0},
];

/**
 * Automatically inspects, validates, and optimizes an admin product image before
 * uploading to Supabase Storage (`product-images` bucket, strict 5 MB cap).
 */
export async function optimizeProductImage(
  file: File,
  options?: {
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  }
): Promise<OptimizedImageResult> {
  const reportProgress = (pct: number) => {
    options?.onProgress?.(Math.max(0, Math.min(100, Math.round(pct))));
  };

  if (options?.signal?.aborted) {
    throw new Error('Image optimization canceled.');
  }

  reportProgress(5);
  const meta = await inspectProductImageFile(file);
  reportProgress(15);

  if (options?.signal?.aborted) {
    throw new Error('Image optimization canceled.');
  }

  if (meta.isAnimatedGif && meta.originalSize > MAX_FINAL_UPLOAD_BYTES) {
    throw new Error(
      `"${meta.originalFilename}" (${formatBytes(meta.originalSize)}) is an animated GIF larger than 5 MB. Animated GIFs cannot be auto-compressed without losing animation. Please use an animated GIF under 5 MB or convert to a static photo.`
    );
  }

  // Rule 1: < 1 MB -> preserve original untouched (normalized MIME file wrapper if needed)
  if (meta.originalSize < PRESERVE_ORIGINAL_BYTES) {
    const preservedFile =
      file.type === meta.detectedMime
        ? file
        : new File([file], replaceFilenameExtension(meta.originalFilename, meta.detectedMime), {
            type: meta.detectedMime,
            lastModified: file.lastModified,
          });
    reportProgress(100);
    return {
      file: preservedFile,
      previewUrl: URL.createObjectURL(preservedFile),
      originalFilename: meta.originalFilename,
      finalFilename: preservedFile.name,
      originalSize: meta.originalSize,
      optimizedSize: preservedFile.size,
      savedBytes: 0,
      reductionPercent: 0,
      width: meta.width,
      height: meta.height,
      optimizedWidth: meta.width,
      optimizedHeight: meta.height,
      originalMime: meta.detectedMime,
      finalMime: meta.detectedMime,
      wasCompressed: false,
      actionTaken: 'preserved',
      statusMessage: 'Original image under 1 MB preserved and ready to upload.',
    };
  }

  // Rule 2: 1–5 MB -> preserve unless dimensions exceed OVERSIZED_DIMENSION_PX (e.g. 6000x4000)
  const needsLightResize =
    !meta.isAnimatedGif &&
    (meta.width > OVERSIZED_DIMENSION_PX ||
      meta.height > OVERSIZED_DIMENSION_PX);

  if (meta.originalSize <= MAX_FINAL_UPLOAD_BYTES && !needsLightResize) {
    const preservedFile =
      file.type === meta.detectedMime
        ? file
        : new File([file], replaceFilenameExtension(meta.originalFilename, meta.detectedMime), {
            type: meta.detectedMime,
            lastModified: file.lastModified,
          });
    reportProgress(100);
    return {
      file: preservedFile,
      previewUrl: URL.createObjectURL(preservedFile),
      originalFilename: meta.originalFilename,
      finalFilename: preservedFile.name,
      originalSize: meta.originalSize,
      optimizedSize: preservedFile.size,
      savedBytes: 0,
      reductionPercent: 0,
      width: meta.width,
      height: meta.height,
      optimizedWidth: meta.width,
      optimizedHeight: meta.height,
      originalMime: meta.detectedMime,
      finalMime: meta.detectedMime,
      wasCompressed: false,
      actionTaken: 'preserved',
      statusMessage: 'Image is already under 5 MB and ready to upload.',
    };
  }

  // Choose output MIME: prefer WebP (supports both photo detail & PNG alpha transparency),
  // falling back cleanly if browser canvas lacks WebP encoding.
  const webpSupported = checkCanvasWebpSupport();
  const targetMime: AllowedProductImageMime = webpSupported
    ? 'image/webp'
    : meta.hasAlpha
    ? 'image/png'
    : 'image/jpeg';

  // Ensure file has accurate MIME before handing to browser-image-compression
  const inputFile =
    file.type === meta.detectedMime
      ? file
      : new File([file], replaceFilenameExtension(meta.originalFilename, meta.detectedMime), {
          type: meta.detectedMime,
          lastModified: file.lastModified,
        });

  // Rule 2b: Lightweight optimization for 1–5 MB excessively oversized dimensions
  if (meta.originalSize <= MAX_FINAL_UPLOAD_BYTES && needsLightResize) {
    const lightBlob = await imageCompression(inputFile, {
      maxWidthOrHeight: 2000,
      initialQuality: 0.9,
      maxSizeMB: 4.5,
      fileType: targetMime,
      useWebWorker: true,
      preserveExif: false,
      signal: options?.signal,
      onProgress: (p) => reportProgress(15 + p * 0.75),
    });

    const verifiedMime =
      (await detectImageMimeFromMagicBytes(lightBlob)) ?? targetMime;
    const candidateFile = new File(
      [lightBlob],
      replaceFilenameExtension(meta.originalFilename, verifiedMime),
      {type: verifiedMime, lastModified: Date.now()}
    );

    if (candidateFile.size < meta.originalSize && candidateFile.size <= MAX_FINAL_UPLOAD_BYTES) {
      const dims = await readImageDimensions(candidateFile);
      const savedBytes = Math.max(0, meta.originalSize - candidateFile.size);
      const reductionPercent =
        meta.originalSize > 0
          ? Math.round((savedBytes / meta.originalSize) * 100)
          : 0;
      reportProgress(100);
      return {
        file: candidateFile,
        previewUrl: URL.createObjectURL(candidateFile),
        originalFilename: meta.originalFilename,
        finalFilename: candidateFile.name,
        originalSize: meta.originalSize,
        optimizedSize: candidateFile.size,
        savedBytes,
        reductionPercent,
        width: meta.width,
        height: meta.height,
        optimizedWidth: dims.width,
        optimizedHeight: dims.height,
        originalMime: meta.detectedMime,
        finalMime: verifiedMime,
        wasCompressed: true,
        actionTaken: 'light-optimized',
        statusMessage: 'Image optimized successfully and is ready to upload.',
      };
    }

    // If light optimization grew size, preserve original
    reportProgress(100);
    return {
      file: inputFile,
      previewUrl: URL.createObjectURL(inputFile),
      originalFilename: meta.originalFilename,
      finalFilename: inputFile.name,
      originalSize: meta.originalSize,
      optimizedSize: inputFile.size,
      savedBytes: 0,
      reductionPercent: 0,
      width: meta.width,
      height: meta.height,
      optimizedWidth: meta.width,
      optimizedHeight: meta.height,
      originalMime: meta.detectedMime,
      finalMime: meta.detectedMime,
      wasCompressed: false,
      actionTaken: 'preserved',
      statusMessage: 'Image is already optimal and ready to upload.',
    };
  }

  // Rule 3: > 5 MB -> Progressive compression ladder targeting <= 4.5 MB (hard max 5 MB)
  let bestBlob: Blob | null = null;
  let bestMime: AllowedProductImageMime = targetMime;

  for (let i = 0; i < COMPRESSION_LADDER.length; i += 1) {
    if (options?.signal?.aborted) {
      throw new Error('Image optimization canceled.');
    }
    const pass = COMPRESSION_LADDER[i];
    const passSlice = 75 / COMPRESSION_LADDER.length;
    const passStart = 15 + i * passSlice;

    const compressedBlob = await imageCompression(inputFile, {
      maxWidthOrHeight: pass.maxWidthOrHeight,
      initialQuality: pass.initialQuality,
      maxSizeMB: pass.maxSizeMB,
      fileType: targetMime,
      useWebWorker: true,
      preserveExif: false,
      signal: options?.signal,
      onProgress: (p) => reportProgress(passStart + (p / 100) * passSlice),
    });

    const verifiedMime =
      (await detectImageMimeFromMagicBytes(compressedBlob)) ?? targetMime;

    if (!bestBlob || compressedBlob.size < bestBlob.size) {
      bestBlob = compressedBlob;
      bestMime = verifiedMime;
    }

    if (compressedBlob.size <= TARGET_COMPRESSED_BYTES) {
      break;
    }
  }

  if (!bestBlob || bestBlob.size > MAX_FINAL_UPLOAD_BYTES) {
    throw new Error(
      `"${meta.originalFilename}" could not be compressed below 5 MB while preserving jewellery detail. Please crop or resize it slightly and try again.`
    );
  }

  const finalFilename = replaceFilenameExtension(meta.originalFilename, bestMime);
  const optimizedFile = new File([bestBlob], finalFilename, {
    type: bestMime,
    lastModified: Date.now(),
  });

  const dims = await readImageDimensions(optimizedFile);
  const savedBytes = Math.max(0, meta.originalSize - optimizedFile.size);
  const reductionPercent =
    meta.originalSize > 0
      ? Math.round((savedBytes / meta.originalSize) * 100)
      : 0;

  reportProgress(100);
  return {
    file: optimizedFile,
    previewUrl: URL.createObjectURL(optimizedFile),
    originalFilename: meta.originalFilename,
    finalFilename,
    originalSize: meta.originalSize,
    optimizedSize: optimizedFile.size,
    savedBytes,
    reductionPercent,
    width: meta.width,
    height: meta.height,
    optimizedWidth: dims.width,
    optimizedHeight: dims.height,
    originalMime: meta.detectedMime,
    finalMime: bestMime,
    wasCompressed: true,
    actionTaken: 'compressed',
    statusMessage: 'Image optimized successfully and is ready to upload.',
  };
}
