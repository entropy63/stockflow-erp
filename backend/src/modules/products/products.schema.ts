import { z } from 'zod';

const money = z.coerce.number().nonnegative();
const qty = z.coerce.number().nonnegative();

export const createProductSchema = z.object({
  sku: z.string().min(1).max(60),
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  unit: z.string().min(1).max(20).optional(),
  costPrice: money.optional(),
  sellPrice: money.optional(),
  reorderPoint: qty.optional(),
  categoryId: z.string().min(1).nullable().optional(),
});

export const updateProductSchema = z
  .object({
    sku: z.string().min(1).max(60),
    name: z.string().min(1).max(200),
    description: z.string().max(1000).nullable(),
    unit: z.string().min(1).max(20),
    costPrice: money,
    sellPrice: money,
    reorderPoint: qty,
    categoryId: z.string().min(1).nullable(),
    isActive: z.boolean(),
  })
  .partial();

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
  categoryId: z.string().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const idParamSchema = z.object({ id: z.string().min(1) });

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
