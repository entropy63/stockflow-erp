import type { Role } from '@prisma/client';

// Augment Express's Request so `req.user` is available and typed after the
// `authenticate` middleware runs.
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: Role;
      };
    }
  }
}

export {};
