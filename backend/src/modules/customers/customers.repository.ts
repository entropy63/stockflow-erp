import { Prisma } from '@prisma/client';
import { prisma } from '../../db';

export interface CustomerFilters {
  search?: string;
  isActive?: boolean;
  skip: number;
  take: number;
}

function buildWhere(filters: CustomerFilters): Prisma.CustomerWhereInput {
  const where: Prisma.CustomerWhereInput = {};
  if (filters.isActive !== undefined) where.isActive = filters.isActive;
  if (filters.search) {
    where.name = { contains: filters.search, mode: 'insensitive' };
  }
  return where;
}

export function findMany(filters: CustomerFilters) {
  const where = buildWhere(filters);
  return prisma.$transaction([
    prisma.customer.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { name: 'asc' },
    }),
    prisma.customer.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.customer.findUnique({ where: { id } });
}

export function create(data: Prisma.CustomerUncheckedCreateInput) {
  return prisma.customer.create({ data });
}

export function update(id: string, data: Prisma.CustomerUncheckedUpdateInput) {
  return prisma.customer.update({ where: { id }, data });
}
