import { Router } from 'express';
import * as inventoryController from './inventory.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  listBalancesQuerySchema,
  listMovementsQuerySchema,
  createAdjustmentSchema,
  createTransferSchema,
} from './inventory.schema';

export const inventoryRouter = Router();

inventoryRouter.use(authenticate);

inventoryRouter.get(
  '/balances',
  authorize('inventory:read'),
  validate({ query: listBalancesQuerySchema }),
  inventoryController.listBalances,
);

inventoryRouter.get(
  '/movements',
  authorize('inventory:read'),
  validate({ query: listMovementsQuerySchema }),
  inventoryController.listMovements,
);

inventoryRouter.post(
  '/adjustments',
  authorize('inventory:adjust'),
  validate({ body: createAdjustmentSchema }),
  inventoryController.createAdjustment,
);

inventoryRouter.post(
  '/transfers',
  authorize('inventory:transfer'),
  validate({ body: createTransferSchema }),
  inventoryController.createTransfer,
);
