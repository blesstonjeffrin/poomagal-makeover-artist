import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SEED_DATA_DIR = path.resolve(process.cwd(), 'data');
export const SEED_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

function isDirectoryWritable(dirPath: string): boolean {
  try {
    fs.mkdirSync(dirPath, {recursive: true});
    const probe = path.join(dirPath, `.write-test-${process.pid}`);
    fs.writeFileSync(probe, 'ok', 'utf8');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

const USE_TMP_RUNTIME =
  Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) ||
  !isDirectoryWritable(SEED_DATA_DIR);

export const RUNTIME_DATA_DIR = USE_TMP_RUNTIME
  ? path.join(os.tmpdir(), 'vilvah-data')
  : SEED_DATA_DIR;

export const RUNTIME_UPLOADS_DIR = USE_TMP_RUNTIME
  ? path.join(os.tmpdir(), 'vilvah-uploads')
  : SEED_UPLOADS_DIR;

fs.mkdirSync(RUNTIME_DATA_DIR, {recursive: true});
fs.mkdirSync(path.join(RUNTIME_UPLOADS_DIR, 'products'), {recursive: true});

/**
 * Resolves a JSON data file path that works identically in local development
 * (reading/writing directly to `data/`) and read-only serverless runtimes like
 * Vercel (copying any bundled seed file into `/tmp/vilvah-data/` on first read).
 */
export function resolveWritableDataFile(filename: string): string {
  const runtimePath = path.join(RUNTIME_DATA_DIR, filename);
  if (USE_TMP_RUNTIME && !fs.existsSync(runtimePath)) {
    const seedPath = path.join(SEED_DATA_DIR, filename);
    if (fs.existsSync(seedPath)) {
      try {
        fs.copyFileSync(seedPath, runtimePath);
      } catch {
        // Fallback cleanly to fresh initialization if seed copy fails
      }
    }
  }
  return runtimePath;
}
