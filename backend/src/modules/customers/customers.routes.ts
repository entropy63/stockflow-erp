import { Router } from 'express';
import * as customersController from './customers.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createCustomerSchema,
  updateCustomerSchema,
  listCustomersQuerySchema,
  idParamSchema,
} from './customers.schema';

export const customersRouter = Router();

customersRouter.use(authenticate);

customersRouter.get(
  '/',
  authorize('partner:read'),
  validate({ query: listCustomersQuerySchema }),
  customersController.list,
);

customersRouter.get(
  '/:id',
  authorize('partner:read'),
  validate({ params: idParamSchema }),
  customersController.get,
);

customersRouter.post(
  '/',
  authorize('partner:write'),
  validate({ body: createCustomerSchema }),
  customersController.create,
);

customersRouter.patch(
  '/:id',
  authorize('partner:write'),
  validate({ params: idParamSchema, body: updateCustomerSchema }),
  customersController.update,
);
