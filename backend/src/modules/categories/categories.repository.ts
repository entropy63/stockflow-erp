import { Prisma } from '@prisma/client';
import { prisma } from '../../db';

export interface CategoryFilters {
  search?: string;
  skip: number;
  take: number;
}

function buildWhere(filters: CategoryFilters): Prisma.CategoryWhereInput {
  const where: Prisma.CategoryWhereInput = {};
  if (filters.search) {
    where.name = { contains: filters.search, mode: 'insensitive' };
  }
  return where;
}

export function findMany(filters: CategoryFilters) {
  const where = buildWhere(filters);
  return prisma.$transaction([
    prisma.category.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: true } } },
    }),
    prisma.category.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.category.findUnique({ where: { id } });
}

export function create(data: Prisma.CategoryCreateInput) {
  return prisma.category.create({ data });
}

export function update(id: string, data: Prisma.CategoryUpdateInput) {
  return prisma.category.update({ where: { id }, data });
}

export function remove(id: string) {
  return prisma.category.delete({ where: { id } });
}
