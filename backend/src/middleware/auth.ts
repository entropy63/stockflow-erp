import type { RequestHandler } from 'express';
import { UnauthorizedError, ForbiddenError } from '../domain/errors';
import { verifyToken } from '../lib/token';
import { AUTH_COOKIE, readCookie } from '../lib/cookies';
import { can, type Permission } from '../domain/permissions';
import { prisma } from '../db';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Authenticates the request and attaches `req.user`.
//
// The token comes from the httpOnly session cookie (browser) or a Bearer header
// (scripts / API clients). Either way the user is re-loaded from the database on
// every request, so deactivating a user or changing their role takes effect
// immediately instead of when their token expires.
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : undefined;
  const cookie = readCookie(req, AUTH_COOKIE);
  const token = bearer ?? cookie;
  if (!token) {
    throw new UnauthorizedError('Not signed in');
  }

  // Cookie-authenticated writes must carry this header. Browsers won't add a
  // custom header on a cross-site form post, so this backs up SameSite=Strict
  // as CSRF protection.
  if (!bearer && !SAFE_METHODS.has(req.method) && req.headers['x-requested-with'] !== 'stockflow') {
    throw new ForbiddenError('Missing X-Requested-With header');
  }

  let userId: string;
  try {
    userId = verifyToken(token).sub;
  } catch {
    throw new UnauthorizedError('Invalid or expired session');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) {
    throw new UnauthorizedError('This account is no longer active');
  }

  req.user = { id: user.id, email: user.email, role: user.role };
  next();
};

// Guards a route behind one or more permissions. The user must hold ALL of them.
// Must run after `authenticate`.
export function authorize(...required: Permission[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const missing = required.filter((p) => !can(req.user!.role, p));
    if (missing.length > 0) {
      throw new ForbiddenError(`Missing permission: ${missing.join(', ')}`);
    }
    next();
  };
}
