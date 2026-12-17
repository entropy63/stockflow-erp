import { NotFoundError } from '../../domain/errors';
import * as suppliersRepo from './suppliers.repository';
import type { SupplierFilters } from './suppliers.repository';
import type { CreateSupplierInput, UpdateSupplierInput } from './suppliers.schema';

export async function listSuppliers(filters: SupplierFilters) {
  const [suppliers, total] = await suppliersRepo.findMany(filters);
  return { suppliers, total };
}

export async function getSupplier(id: string) {
  const supplier = await suppliersRepo.findById(id);
  if (!supplier) {
    throw new NotFoundError('Supplier', id);
  }
  return supplier;
}

export function createSupplier(input: CreateSupplierInput) {
  return suppliersRepo.create(input);
}

export async function updateSupplier(id: string, input: UpdateSupplierInput) {
  await getSupplier(id);
  return suppliersRepo.update(id, input);
}
