import type { RequestHandler } from 'express';
import { UnauthorizedError, ForbiddenError } from '../domain/errors';
import { verifyToken } from '../lib/token';
import { can, type Permission } from '../domain/permissions';

// Verifies the Bearer token and attaches `req.user`. Throwing here is caught by
// Express 5's async/sync error forwarding and mapped to 401 by the middleware.
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or malformed Authorization header');
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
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
