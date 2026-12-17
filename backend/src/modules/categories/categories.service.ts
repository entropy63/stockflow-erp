import { NotFoundError } from '../../domain/errors';
import * as categoriesRepo from './categories.repository';
import type { CategoryFilters } from './categories.repository';

export async function listCategories(filters: CategoryFilters) {
  const [categories, total] = await categoriesRepo.findMany(filters);
  return { categories, total };
}

export async function getCategory(id: string) {
  const category = await categoriesRepo.findById(id);
  if (!category) {
    throw new NotFoundError('Category', id);
  }
  return category;
}

export function createCategory(input: { name: string }) {
  return categoriesRepo.create({ name: input.name });
}

export async function updateCategory(id: string, input: { name: string }) {
  await getCategory(id);
  return categoriesRepo.update(id, { name: input.name });
}

export async function deleteCategory(id: string) {
  await getCategory(id);
  // Products keep a nullable categoryId, so deleting a category detaches its
  // products rather than cascading. Prisma sets the FK to null via onDelete
  // default (SetNull is implicit for optional relations) — see schema.
  return categoriesRepo.remove(id);
}
