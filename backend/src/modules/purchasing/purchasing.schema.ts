import { z } from 'zod';

const pct = z.coerce.number().min(0).max(100);

const poLineSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().nonnegative(),
  discountPct: pct.optional(),
  taxRate: pct.optional(),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().min(1),
  expectedDate: z.coerce.date().optional(),
  notes: z.string().max(1000).optional(),
  lines: z.array(poLineSchema).min(1, 'At least one line is required'),
});

// A draft PO can be edited wholesale: header fields plus a full replacement of
// its lines. Non-draft POs reject edits in the service.
export const updatePurchaseOrderSchema = z.object({
  supplierId: z.string().min(1).optional(),
  expectedDate: z.coerce.date().nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  lines: z.array(poLineSchema).min(1).optional(),
});

export const receiveSchema = z.object({
  warehouseId: z.string().min(1),
  receivedDate: z.coerce.date().optional(),
  notes: z.string().max(500).optional(),
  lines: z
    .array(
      z.object({
        purchaseOrderLineId: z.string().min(1),
        quantity: z.coerce.number().positive(),
      }),
    )
    .min(1, 'At least one line is required'),
});

export const listPurchaseOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  status: z.string().optional(),
  supplierId: z.string().optional(),
  search: z.string().max(100).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const idParamSchema = z.object({ id: z.string().min(1) });

export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;
export type ReceiveInput = z.infer<typeof receiveSchema>;
