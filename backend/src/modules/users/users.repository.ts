import { Prisma, type Role } from '@prisma/client';
import { prisma } from '../../db';

// Repository: the only layer that talks to prisma.user. Services depend on
// these functions, not on Prisma directly.

export interface UserFilters {
  search?: string;
  role?: Role;
  skip: number;
  take: number;
}

function buildWhere(filters: UserFilters): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {};
  if (filters.role) {
    where.role = filters.role;
  }
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { email: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  return where;
}

export function findMany(filters: UserFilters) {
  const where = buildWhere(filters);
  return prisma.$transaction([
    prisma.user.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}

export function create(data: Prisma.UserCreateInput) {
  return prisma.user.create({ data });
}

export function update(id: string, data: Prisma.UserUpdateInput) {
  return prisma.user.update({ where: { id }, data });
}
