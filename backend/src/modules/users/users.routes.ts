import { Router } from 'express';
import * as usersController from './users.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createUserSchema,
  updateUserSchema,
  listUsersQuerySchema,
  idParamSchema,
} from './users.schema';

export const usersRouter = Router();

// Every user route requires a valid token first.
usersRouter.use(authenticate);

usersRouter.get(
  '/',
  authorize('user:read'),
  validate({ query: listUsersQuerySchema }),
  usersController.list,
);

usersRouter.get(
  '/:id',
  authorize('user:read'),
  validate({ params: idParamSchema }),
  usersController.get,
);

usersRouter.post(
  '/',
  authorize('user:write'),
  validate({ body: createUserSchema }),
  usersController.create,
);

usersRouter.patch(
  '/:id',
  authorize('user:write'),
  validate({ params: idParamSchema, body: updateUserSchema }),
  usersController.update,
);
