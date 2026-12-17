import type { RequestHandler } from 'express';
import { NotFoundError } from '../domain/errors';

// Reached only when no route matched. Forward a NotFoundError to the error
// handler so unmatched routes use the same response contract as everything else.
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError('Route', req.originalUrl));
};
