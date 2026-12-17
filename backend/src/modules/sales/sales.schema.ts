import { z } from 'zod';

const pct = z.coerce.number().min(0).max(100);

const soLineSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().nonnegative(),
  discountPct: pct.optional(),
  taxRate: pct.optional(),
});

export const createSalesOrderSchema = z.object({
  customerId: z.string().min(1),
  notes: z.string().max(1000).optional(),
  lines: z.array(soLineSchema).min(1, 'At least one line is required'),
});

export const updateSalesOrderSchema = z.object({
  customerId: z.string().min(1).optional(),
  notes: z.string().max(1000).nullable().optional(),
  lines: z.array(soLineSchema).min(1).optional(),
});

export const shipSchema = z.object({
  warehouseId: z.string().min(1),
  shippedDate: z.coerce.date().optional(),
  notes: z.string().max(500).optional(),
  lines: z
    .array(
      z.object({
        salesOrderLineId: z.string().min(1),
        quantity: z.coerce.number().positive(),
      }),
    )
    .min(1, 'At least one line is required'),
});

// Invoicing pulls the shipped-but-not-yet-invoiced quantities automatically, so
// the body only carries invoice metadata.
export const createInvoiceSchema = z.object({
  dueDate: z.coerce.date().optional(),
  notes: z.string().max(500).optional(),
});

export const listSalesOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  status: z.string().optional(),
  customerId: z.string().optional(),
  search: z.string().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const idParamSchema = z.object({ id: z.string().min(1) });

export type CreateSalesOrderInput = z.infer<typeof createSalesOrderSchema>;
export type UpdateSalesOrderInput = z.infer<typeof updateSalesOrderSchema>;
export type ShipInput = z.infer<typeof shipSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
