import { Router } from 'express';
import * as categoriesController from './categories.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createCategorySchema,
  updateCategorySchema,
  listCategoriesQuerySchema,
  idParamSchema,
} from './categories.schema';

export const categoriesRouter = Router();

categoriesRouter.use(authenticate);

categoriesRouter.get(
  '/',
  authorize('product:read'),
  validate({ query: listCategoriesQuerySchema }),
  categoriesController.list,
);

categoriesRouter.get(
  '/:id',
  authorize('product:read'),
  validate({ params: idParamSchema }),
  categoriesController.get,
);

categoriesRouter.post(
  '/',
  authorize('product:write'),
  validate({ body: createCategorySchema }),
  categoriesController.create,
);

categoriesRouter.patch(
  '/:id',
  authorize('product:write'),
  validate({ params: idParamSchema, body: updateCategorySchema }),
  categoriesController.update,
);

categoriesRouter.delete(
  '/:id',
  authorize('product:write'),
  validate({ params: idParamSchema }),
  categoriesController.remove,
);
