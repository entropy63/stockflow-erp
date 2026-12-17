import { Router } from 'express';
import * as reportingController from './reporting.controller';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import { salesSummaryQuerySchema } from './reporting.schema';

export const reportingRouter = Router();

reportingRouter.use(authenticate);

reportingRouter.get('/dashboard', authorize('report:read'), reportingController.dashboard);
reportingRouter.get('/low-stock', authorize('report:read'), reportingController.lowStock);
reportingRouter.get('/inventory-valuation', authorize('report:read'), reportingController.valuation);
reportingRouter.get(
  '/sales-summary',
  authorize('report:read'),
  validate({ query: salesSummaryQuerySchema }),
  reportingController.salesSummary,
);
