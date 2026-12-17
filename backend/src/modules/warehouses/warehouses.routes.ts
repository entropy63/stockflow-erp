import { Router } from 'express';
import * as warehousesController from './warehouses.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createWarehouseSchema,
  updateWarehouseSchema,
  listWarehousesQuerySchema,
  idParamSchema,
} from './warehouses.schema';

export const warehousesRouter = Router();

warehousesRouter.use(authenticate);

warehousesRouter.get(
  '/',
  authorize('warehouse:read'),
  validate({ query: listWarehousesQuerySchema }),
  warehousesController.list,
);

warehousesRouter.get(
  '/:id',
  authorize('warehouse:read'),
  validate({ params: idParamSchema }),
  warehousesController.get,
);

warehousesRouter.post(
  '/',
  authorize('warehouse:write'),
  validate({ body: createWarehouseSchema }),
  warehousesController.create,
);

warehousesRouter.patch(
  '/:id',
  authorize('warehouse:write'),
  validate({ params: idParamSchema, body: updateWarehouseSchema }),
  warehousesController.update,
);
