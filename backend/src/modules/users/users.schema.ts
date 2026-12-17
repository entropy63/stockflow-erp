import { z } from 'zod';
import { Role } from '@prisma/client';

export const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  password: z.string().min(8).max(200),
  role: z.nativeEnum(Role),
});

export const updateUserSchema = z
  .object({
    name: z.string().min(1).max(120),
    password: z.string().min(8).max(200),
    role: z.nativeEnum(Role),
    isActive: z.boolean(),
  })
  .partial();

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
  role: z.nativeEnum(Role).optional(),
});

export const idParamSchema = z.object({ id: z.string().min(1) });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
