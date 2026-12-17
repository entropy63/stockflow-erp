import { NotFoundError } from '../../domain/errors';
import * as productsRepo from './products.repository';
import type { ProductFilters } from './products.repository';
import type { CreateProductInput, UpdateProductInput } from './products.schema';

export async function listProducts(filters: ProductFilters) {
  const [products, total] = await productsRepo.findMany(filters);
  return { products, total };
}

export async function getProduct(id: string) {
  const product = await productsRepo.findById(id);
  if (!product) {
    throw new NotFoundError('Product', id);
  }
  return product;
}

export function createProduct(input: CreateProductInput) {
  return productsRepo.create({
    sku: input.sku,
    name: input.name,
    description: input.description,
    unit: input.unit,
    costPrice: input.costPrice,
    sellPrice: input.sellPrice,
    reorderPoint: input.reorderPoint,
    categoryId: input.categoryId ?? null,
  });
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  await getProduct(id);
  // Only copy keys the caller actually sent, so a PATCH never nulls a field by
  // omission. categoryId is allowed to be explicitly null (detach).
  const data: Parameters<typeof productsRepo.update>[1] = {};
  if (input.sku !== undefined) data.sku = input.sku;
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description;
  if (input.unit !== undefined) data.unit = input.unit;
  if (input.costPrice !== undefined) data.costPrice = input.costPrice;
  if (input.sellPrice !== undefined) data.sellPrice = input.sellPrice;
  if (input.reorderPoint !== undefined) data.reorderPoint = input.reorderPoint;
  if (input.categoryId !== undefined) data.categoryId = input.categoryId;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  return productsRepo.update(id, data);
}
