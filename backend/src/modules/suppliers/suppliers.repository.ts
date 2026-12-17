import { Prisma } from '@prisma/client';
import { prisma } from '../../db';

export interface SupplierFilters {
  search?: string;
  isActive?: boolean;
  skip: number;
  take: number;
}

function buildWhere(filters: SupplierFilters): Prisma.SupplierWhereInput {
  const where: Prisma.SupplierWhereInput = {};
  if (filters.isActive !== undefined) where.isActive = filters.isActive;
  if (filters.search) {
    where.name = { contains: filters.search, mode: 'insensitive' };
  }
  return where;
}

export function findMany(filters: SupplierFilters) {
  const where = buildWhere(filters);
  return prisma.$transaction([
    prisma.supplier.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { name: 'asc' },
    }),
    prisma.supplier.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.supplier.findUnique({ where: { id } });
}

export function create(data: Prisma.SupplierUncheckedCreateInput) {
  return prisma.supplier.create({ data });
}

export function update(id: string, data: Prisma.SupplierUncheckedUpdateInput) {
  return prisma.supplier.update({ where: { id }, data });
}
