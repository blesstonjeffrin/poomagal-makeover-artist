import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {RUNTIME_UPLOADS_DIR} from './runtimePaths';

export const UPLOADS_ROOT = RUNTIME_UPLOADS_DIR;
export const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'products');

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per photo
const MAX_FILES_PER_REQUEST = 8;

fs.mkdirSync(PRODUCT_UPLOADS_DIR, {recursive: true});

interface UploadedImageInput {
  filename?: string;
  mimeType?: string;
  dataBase64: string;
}

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // GIF87a or GIF89a
  const header6 = buf.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return 'gif';
  }
  return null;
}

export function saveUploadedProductImages(files: UploadedImageInput[]): string[] {
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('Please choose at least one image to upload.');
  }
  if (files.length > MAX_FILES_PER_REQUEST) {
    throw new Error(`You can upload up to ${MAX_FILES_PER_REQUEST} photos at a time.`);
  }

  const savedUrls: string[] = [];

  for (const item of files) {
    if (!item || typeof item.dataBase64 !== 'string') {
      throw new Error('Invalid image payload received.');
    }

    const rawBase64 = item.dataBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    const buf = Buffer.from(rawBase64, 'base64');

    if (buf.length === 0 || buf.length > MAX_FILE_BYTES) {
      throw new Error('Each product photo must be a valid image under 5 MB.');
    }

    const ext = detectImageExtension(buf);
    if (!ext) {
      throw new Error('Only JPG, PNG, WEBP, and GIF jewellery images are supported.');
    }

    const safeFilename = `${crypto.randomUUID()}.${ext}`;
    const destPath = path.join(PRODUCT_UPLOADS_DIR, safeFilename);
    fs.writeFileSync(destPath, buf);
    savedUrls.push(`/uploads/products/${safeFilename}`);
  }

  return savedUrls;
}

export function deleteUploadedProductImage(urlPath: string): void {
  if (typeof urlPath !== 'string' || !urlPath.startsWith('/uploads/products/')) {
    return;
  }
  const filename = path.basename(urlPath);
  if (!/^[a-f0-9-]+\.(jpg|png|webp|gif)$/i.test(filename)) {
    return;
  }
  const target = path.join(PRODUCT_UPLOADS_DIR, filename);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
  }
}
