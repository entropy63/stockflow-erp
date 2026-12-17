import { Router } from 'express';
import { healthRouter } from './modules/health/health.routes';
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/users.routes';
import { categoriesRouter } from './modules/categories/categories.routes';
import { productsRouter } from './modules/products/products.routes';
import { suppliersRouter } from './modules/suppliers/suppliers.routes';
import { customersRouter } from './modules/customers/customers.routes';
import { warehousesRouter } from './modules/warehouses/warehouses.routes';
import { inventoryRouter } from './modules/inventory/inventory.routes';
import { purchasingRouter } from './modules/purchasing/purchasing.routes';
import { salesRouter } from './modules/sales/sales.routes';
import { invoicesRouter } from './modules/invoices/invoices.routes';
import { reportingRouter } from './modules/reporting/reporting.routes';

// Aggregates every feature module under /api.
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/categories', categoriesRouter);
apiRouter.use('/products', productsRouter);
apiRouter.use('/suppliers', suppliersRouter);
apiRouter.use('/customers', customersRouter);
apiRouter.use('/warehouses', warehousesRouter);
apiRouter.use('/inventory', inventoryRouter);
apiRouter.use('/purchase-orders', purchasingRouter);
apiRouter.use('/sales-orders', salesRouter);
apiRouter.use('/invoices', invoicesRouter);
apiRouter.use('/reports', reportingRouter);
