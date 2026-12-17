import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().min(1).max(120),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(120),
});

export const listCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
});

export const idParamSchema = z.object({ id: z.string().min(1) });
