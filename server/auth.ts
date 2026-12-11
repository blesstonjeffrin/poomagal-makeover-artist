import crypto from 'node:crypto';
import type {NextFunction, Request, Response} from 'express';

export const ADMIN_SESSION_COOKIE = 'poomagal_admin_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

interface SessionRecord {
  createdAt: number;
  expiresAt: number;
}

interface RateLimitRecord {
  failures: number;
  resetAt: number;
}

const activeSessions = new Map<string, SessionRecord>();
const loginFailures = new Map<string, RateLimitRecord>();

function getConfiguredAdminPassword(): string {
  const configured = process.env.ADMIN_PASSWORD;
  if (typeof configured === 'string' && configured.length > 0) {
    return configured;
  }
  return '1234';
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function verifyAdminPassword(candidate: unknown): boolean {
  if (typeof candidate !== 'string' || candidate.length === 0) {
    return false;
  }
  const expectedHash = sha256Buffer(getConfiguredAdminPassword());
  const candidateHash = sha256Buffer(candidate);
  return crypto.timingSafeEqual(expectedHash, candidateHash);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'local';
}

export function checkLoginRateLimit(req: Request): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry) {
    return {allowed: true, retryAfterSeconds: 0};
  }
  if (now >= entry.resetAt) {
    loginFailures.delete(ip);
    return {allowed: true, retryAfterSeconds: 0};
  }
  if (entry.failures >= MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return {allowed: true, retryAfterSeconds: 0};
}

export function recordFailedLogin(req: Request): {
  remainingAttempts: number;
  lockedOut: boolean;
} {
  const ip = getClientIp(req);
  const now = Date.now();
  const existing = loginFailures.get(ip);
  if (!existing || now >= existing.resetAt) {
    loginFailures.set(ip, {failures: 1, resetAt: now + RATE_LIMIT_WINDOW_MS});
    return {remainingAttempts: MAX_FAILED_ATTEMPTS - 1, lockedOut: false};
  }
  existing.failures += 1;
  loginFailures.set(ip, existing);
  return {
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - existing.failures),
    lockedOut: existing.failures >= MAX_FAILED_ATTEMPTS,
  };
}

export function clearLoginFailures(req: Request): void {
  loginFailures.delete(getClientIp(req));
}

export function createAdminSession(res: Response, req: Request): void {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  activeSessions.set(token, {
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });

  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps && process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function getAdminSession(req: Request): SessionRecord | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[ADMIN_SESSION_COOKIE];
  if (!token) return null;

  const session = activeSessions.get(token);
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  return session;
}

export function destroyAdminSession(req: Request, res: Response): void {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[ADMIN_SESSION_COOKIE];
  if (token) {
    activeSessions.delete(token);
  }
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = getAdminSession(req);
  if (!session) {
    res.status(401).json({
      ok: false,
      error: 'Admin authentication required.',
    });
    return;
  }
  next();
}
