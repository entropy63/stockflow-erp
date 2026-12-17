import { z } from 'zod';

export const listInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  status: z.string().optional(),
  salesOrderId: z.string().optional(),
});

export const idParamSchema = z.object({ id: z.string().min(1) });
