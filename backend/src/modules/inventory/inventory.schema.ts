import { z } from 'zod';
import { AdjustmentReason } from '@prisma/client';

export const listBalancesQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  warehouseId: z.string().optional(),
  productId: z.string().optional(),
});

export const listMovementsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  warehouseId: z.string().optional(),
  productId: z.string().optional(),
});

// Adjustment lines carry a SIGNED quantity: + increases stock, − decreases it.
export const createAdjustmentSchema = z.object({
  warehouseId: z.string().min(1),
  reason: z.nativeEnum(AdjustmentReason),
  notes: z.string().max(500).optional(),
  lines: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().refine((v) => v !== 0, 'Quantity cannot be zero'),
      }),
    )
    .min(1, 'At least one line is required'),
});

// Transfer lines carry a POSITIVE quantity moved from → to.
export const createTransferSchema = z
  .object({
    fromWarehouseId: z.string().min(1),
    toWarehouseId: z.string().min(1),
    notes: z.string().max(500).optional(),
    lines: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.coerce.number().positive(),
        }),
      )
      .min(1, 'At least one line is required'),
  })
  .refine((v) => v.fromWarehouseId !== v.toWarehouseId, {
    message: 'Source and destination warehouses must differ',
    path: ['toWarehouseId'],
  });

export type CreateAdjustmentInput = z.infer<typeof createAdjustmentSchema>;
export type CreateTransferInput = z.infer<typeof createTransferSchema>;
