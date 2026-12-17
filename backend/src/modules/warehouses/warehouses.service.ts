import { NotFoundError } from '../../domain/errors';
import * as warehousesRepo from './warehouses.repository';
import type { WarehouseFilters } from './warehouses.repository';
import type { CreateWarehouseInput, UpdateWarehouseInput } from './warehouses.schema';

export async function listWarehouses(filters: WarehouseFilters) {
  const [warehouses, total] = await warehousesRepo.findMany(filters);
  return { warehouses, total };
}

export async function getWarehouse(id: string) {
  const warehouse = await warehousesRepo.findById(id);
  if (!warehouse) {
    throw new NotFoundError('Warehouse', id);
  }
  return warehouse;
}

export function createWarehouse(input: CreateWarehouseInput) {
  return warehousesRepo.create(input);
}

export async function updateWarehouse(id: string, input: UpdateWarehouseInput) {
  await getWarehouse(id);
  return warehousesRepo.update(id, input);
}
