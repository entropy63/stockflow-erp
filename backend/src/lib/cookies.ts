import type { CookieOptions, Request } from 'express';
import { env } from '../env';

// Name of the httpOnly cookie that carries the session JWT. Page scripts can't
// read it, so an XSS bug can't steal the token the way it could from
// localStorage.
export const AUTH_COOKIE = 'sf_session';

export function authCookieOptions(maxAgeMs?: number): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    // Strict: the browser never sends it on requests started by other sites,
    // which blocks cross-site request forgery.
    sameSite: 'strict',
    path: '/',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

// Minimal Cookie header parser (avoids an extra dependency).
export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}
