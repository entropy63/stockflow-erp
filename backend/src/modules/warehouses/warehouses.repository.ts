import { Prisma } from '@prisma/client';
import { prisma } from '../../db';

export interface WarehouseFilters {
  search?: string;
  isActive?: boolean;
  skip: number;
  take: number;
}

function buildWhere(filters: WarehouseFilters): Prisma.WarehouseWhereInput {
  const where: Prisma.WarehouseWhereInput = {};
  if (filters.isActive !== undefined) where.isActive = filters.isActive;
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { code: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  return where;
}

export function findMany(filters: WarehouseFilters) {
  const where = buildWhere(filters);
  return prisma.$transaction([
    prisma.warehouse.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { code: 'asc' },
    }),
    prisma.warehouse.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.warehouse.findUnique({ where: { id } });
}

export function create(data: Prisma.WarehouseUncheckedCreateInput) {
  return prisma.warehouse.create({ data });
}

export function update(id: string, data: Prisma.WarehouseUncheckedUpdateInput) {
  return prisma.warehouse.update({ where: { id }, data });
}
