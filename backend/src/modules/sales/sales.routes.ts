import { Router } from 'express';
import * as salesController from './sales.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createSalesOrderSchema,
  updateSalesOrderSchema,
  shipSchema,
  createInvoiceSchema,
  listSalesOrdersQuerySchema,
  idParamSchema,
} from './sales.schema';

export const salesRouter = Router();

salesRouter.use(authenticate);

salesRouter.get(
  '/',
  authorize('sales:read'),
  validate({ query: listSalesOrdersQuerySchema }),
  salesController.list,
);

salesRouter.get(
  '/:id',
  authorize('sales:read'),
  validate({ params: idParamSchema }),
  salesController.get,
);

salesRouter.post(
  '/',
  authorize('sales:write'),
  validate({ body: createSalesOrderSchema }),
  salesController.create,
);

salesRouter.patch(
  '/:id',
  authorize('sales:write'),
  validate({ params: idParamSchema, body: updateSalesOrderSchema }),
  salesController.update,
);

salesRouter.post(
  '/:id/confirm',
  authorize('sales:write'),
  validate({ params: idParamSchema }),
  salesController.confirm,
);

salesRouter.post(
  '/:id/cancel',
  authorize('sales:write'),
  validate({ params: idParamSchema }),
  salesController.cancel,
);

salesRouter.post(
  '/:id/shipments',
  authorize('sales:ship'),
  validate({ params: idParamSchema, body: shipSchema }),
  salesController.ship,
);

salesRouter.post(
  '/:id/invoices',
  authorize('sales:invoice'),
  validate({ params: idParamSchema, body: createInvoiceSchema }),
  salesController.invoice,
);
