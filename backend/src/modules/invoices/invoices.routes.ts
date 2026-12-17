import { Router } from 'express';
import * as invoicesController from './invoices.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import { listInvoicesQuerySchema, idParamSchema } from './invoices.schema';

export const invoicesRouter = Router();

invoicesRouter.use(authenticate);

invoicesRouter.get(
  '/',
  authorize('sales:read'),
  validate({ query: listInvoicesQuerySchema }),
  invoicesController.list,
);

invoicesRouter.get(
  '/:id',
  authorize('sales:read'),
  validate({ params: idParamSchema }),
  invoicesController.get,
);

invoicesRouter.post(
  '/:id/pay',
  authorize('sales:invoice'),
  validate({ params: idParamSchema }),
  invoicesController.pay,
);

invoicesRouter.post(
  '/:id/void',
  authorize('sales:invoice'),
  validate({ params: idParamSchema }),
  invoicesController.voidInvoice,
);
