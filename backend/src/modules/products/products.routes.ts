import { Router } from 'express';
import * as productsController from './products.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema,
  idParamSchema,
} from './products.schema';

export const productsRouter = Router();

productsRouter.use(authenticate);

productsRouter.get(
  '/',
  authorize('product:read'),
  validate({ query: listProductsQuerySchema }),
  productsController.list,
);

productsRouter.get(
  '/:id',
  authorize('product:read'),
  validate({ params: idParamSchema }),
  productsController.get,
);

productsRouter.post(
  '/',
  authorize('product:write'),
  validate({ body: createProductSchema }),
  productsController.create,
);

productsRouter.patch(
  '/:id',
  authorize('product:write'),
  validate({ params: idParamSchema, body: updateProductSchema }),
  productsController.update,
);
