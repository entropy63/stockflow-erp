import { TooManyRequestsError } from '../domain/errors';

// In-memory brute-force protection for /auth/login. Failed attempts are
// counted per email and per IP address inside a sliding window; once either
// passes its limit, further attempts get 429 until the window expires.
// (Single-process only. With several API instances, move this to Redis.)

const WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES_PER_EMAIL = 5;
export const MAX_FAILURES_PER_IP = 20;

const failures = new Map<string, number[]>();

function recent(key: string, now: number): number[] {
  const list = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length) failures.set(key, list);
  else failures.delete(key);
  return list;
}

function keys(email: string, ip: string) {
  return { emailKey: `email:${email.toLowerCase()}`, ipKey: `ip:${ip}` };
}

export function assertLoginAllowed(email: string, ip: string, now = Date.now()): void {
  const { emailKey, ipKey } = keys(email, ip);
  const byEmail = recent(emailKey, now);
  const byIp = recent(ipKey, now);
  const blocked =
    byEmail.length >= MAX_FAILURES_PER_EMAIL ? byEmail : byIp.length >= MAX_FAILURES_PER_IP ? byIp : null;
  if (blocked) {
    const retryAfter = Math.max(1, Math.ceil((blocked[0] + WINDOW_MS - now) / 1000));
    throw new TooManyRequestsError(
      `Too many failed sign-in attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
      retryAfter,
    );
  }
}

export function recordLoginFailure(email: string, ip: string, now = Date.now()): void {
  const { emailKey, ipKey } = keys(email, ip);
  for (const key of [emailKey, ipKey]) {
    failures.set(key, [...recent(key, now), now]);
  }
}

export function recordLoginSuccess(email: string): void {
  failures.delete(keys(email, '').emailKey);
}

// For tests.
export function resetLoginThrottle(): void {
  failures.clear();
}
