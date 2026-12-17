import { Router } from 'express';
import * as purchasingController from './purchasing.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createPurchaseOrderSchema,
  updatePurchaseOrderSchema,
  receiveSchema,
  listPurchaseOrdersQuerySchema,
  idParamSchema,
} from './purchasing.schema';

export const purchasingRouter = Router();

purchasingRouter.use(authenticate);

purchasingRouter.get(
  '/',
  authorize('purchase:read'),
  validate({ query: listPurchaseOrdersQuerySchema }),
  purchasingController.list,
);

purchasingRouter.get(
  '/:id',
  authorize('purchase:read'),
  validate({ params: idParamSchema }),
  purchasingController.get,
);

purchasingRouter.post(
  '/',
  authorize('purchase:write'),
  validate({ body: createPurchaseOrderSchema }),
  purchasingController.create,
);

purchasingRouter.patch(
  '/:id',
  authorize('purchase:write'),
  validate({ params: idParamSchema, body: updatePurchaseOrderSchema }),
  purchasingController.update,
);

purchasingRouter.post(
  '/:id/submit',
  authorize('purchase:write'),
  validate({ params: idParamSchema }),
  purchasingController.submit,
);

purchasingRouter.post(
  '/:id/approve',
  authorize('purchase:approve'),
  validate({ params: idParamSchema }),
  purchasingController.approve,
);

purchasingRouter.post(
  '/:id/cancel',
  authorize('purchase:write'),
  validate({ params: idParamSchema }),
  purchasingController.cancel,
);

purchasingRouter.post(
  '/:id/receipts',
  authorize('purchase:receive'),
  validate({ params: idParamSchema, body: receiveSchema }),
  purchasingController.receive,
);
