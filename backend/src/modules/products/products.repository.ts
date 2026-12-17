import { Prisma } from '@prisma/client';
import { prisma } from '../../db';

export interface ProductFilters {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  skip: number;
  take: number;
}

function buildWhere(filters: ProductFilters): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  if (filters.categoryId) where.categoryId = filters.categoryId;
  if (filters.isActive !== undefined) where.isActive = filters.isActive;
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { sku: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  return where;
}

export function findMany(filters: ProductFilters) {
  const where = buildWhere(filters);
  return prisma.$transaction([
    prisma.product.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { name: 'asc' },
      include: { category: true },
    }),
    prisma.product.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: { category: true },
  });
}

export function create(data: Prisma.ProductUncheckedCreateInput) {
  return prisma.product.create({ data, include: { category: true } });
}

export function update(id: string, data: Prisma.ProductUncheckedUpdateInput) {
  return prisma.product.update({ where: { id }, data, include: { category: true } });
}
