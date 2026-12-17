import { z } from 'zod';

export const createWarehouseSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(200),
  address: z.string().max(500).nullable().optional(),
});

export const updateWarehouseSchema = z
  .object({
    code: z.string().min(1).max(20),
    name: z.string().min(1).max(200),
    address: z.string().max(500).nullable(),
    isActive: z.boolean(),
  })
  .partial();

export const listWarehousesQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const idParamSchema = z.object({ id: z.string().min(1) });

export type CreateWarehouseInput = z.infer<typeof createWarehouseSchema>;
export type UpdateWarehouseInput = z.infer<typeof updateWarehouseSchema>;
