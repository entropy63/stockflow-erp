import { Router } from 'express';
import * as suppliersController from './suppliers.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createSupplierSchema,
  updateSupplierSchema,
  listSuppliersQuerySchema,
  idParamSchema,
} from './suppliers.schema';

export const suppliersRouter = Router();

suppliersRouter.use(authenticate);

suppliersRouter.get(
  '/',
  authorize('partner:read'),
  validate({ query: listSuppliersQuerySchema }),
  suppliersController.list,
);

suppliersRouter.get(
  '/:id',
  authorize('partner:read'),
  validate({ params: idParamSchema }),
  suppliersController.get,
);

suppliersRouter.post(
  '/',
  authorize('partner:write'),
  validate({ body: createSupplierSchema }),
  suppliersController.create,
);

suppliersRouter.patch(
  '/:id',
  authorize('partner:write'),
  validate({ params: idParamSchema, body: updateSupplierSchema }),
  suppliersController.update,
);
