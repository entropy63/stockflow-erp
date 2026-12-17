import { z } from 'zod';

const contactFields = {
  email: z.string().email().nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  taxNumber: z.string().max(60).nullable().optional(),
};

export const createSupplierSchema = z.object({
  name: z.string().min(1).max(200),
  ...contactFields,
});

export const updateSupplierSchema = z
  .object({
    name: z.string().min(1).max(200),
    ...contactFields,
    isActive: z.boolean(),
  })
  .partial();

export const listSuppliersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const idParamSchema = z.object({ id: z.string().min(1) });

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
