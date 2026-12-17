import { Prisma, type SalesOrderStatus } from '@prisma/client';
import { prisma } from '../../db';

export interface SalesOrderFilters {
  status?: SalesOrderStatus;
  customerId?: string;
  search?: string;
  from?: Date;
  to?: Date;
  skip: number;
  take: number;
}

const detailInclude = {
  customer: true,
  createdBy: { select: { id: true, name: true, email: true } },
  lines: { include: { product: true } },
  shipments: {
    include: { warehouse: true, lines: true },
    orderBy: { createdAt: 'desc' as const },
  },
  invoices: {
    include: { lines: true },
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.SalesOrderInclude;

export function findMany(filters: SalesOrderFilters) {
  const where: Prisma.SalesOrderWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.customerId) where.customerId = filters.customerId;
  // Free-text search on the document number or the partner's name.
  if (filters.search) {
    where.OR = [
      { number: { contains: filters.search, mode: 'insensitive' } },
      { customer: { name: { contains: filters.search, mode: 'insensitive' } } },
    ];
  }
  if (filters.from || filters.to) {
    where.createdAt = { gte: filters.from, lte: filters.to };
  }

  return prisma.$transaction([
    prisma.salesOrder.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: true,
        _count: { select: { lines: true, shipments: true, invoices: true } },
      },
    }),
    prisma.salesOrder.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.salesOrder.findUnique({
    where: { id },
    include: detailInclude,
  });
}
